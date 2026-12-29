#!/usr/bin/env python3
"""Auto-upload dated vault reports to the market board.

Watches an Obsidian vault directory for files named `YYYY-MM-DD <Title>.md`
(the naming convention Hermes cron jobs use) and POSTs new or changed ones
to the board's /api/reports endpoint. Designed to run under a macOS
LaunchAgent: WatchPaths triggers a pass instantly when a report file drops,
and a StartInterval sweep catches in-place edits that don't touch the
directory entry.

Stdlib only and Python 3.9 compatible so it runs on macOS system python3.

Config lives in ~/.config/sector-tracker/uploader.env (KEY=VALUE lines):

    BOARD_URL=https://your-board.example
    EDIT_TOKEN=...
    VAULT_DIR=/home/you/hermes-research                 # optional
    MAX_AGE_DAYS=30                                     # optional
    REPORT_TITLES=Biotech Pharma Brief                  # optional, comma-separated
    NOTIFY_TARGET=slack:#market-briefs                  # optional, comma-separated

NOTIFY_TARGET announces each landed batch through the Hermes gateway
(`hermes send --to <target>`): "New briefs on the dashboard: ... <BOARD_URL>".
Any `hermes send` target works (slack:#channel, telegram, discord:#ops).

Only files whose <Title> is in REPORT_TITLES upload (case-insensitive); this
keeps ad-hoc research notes in the vault off the board. Unset, it defaults to
the known cron job titles. Set REPORT_TITLES=* to upload every dated file.

Modes:
    (default)   one pass: upload new/changed dated files, update state
    --baseline  record current file hashes WITHOUT uploading (install step)
    --dry-run   show what would upload, change nothing
"""

from __future__ import annotations

import argparse
import hashlib
import http.client
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, cast

# The installer copies this same stdlib-only module beside standalone scripts.
try:
    from app.fringe_grammar import iter_fringe_actions
except ModuleNotFoundError as exc:
    if exc.name != "app":
        raise
    from fringe_grammar import iter_fringe_actions  # type: ignore[no-redef,import-not-found]
CONFIG_PATH = Path.home() / ".config/sector-tracker/uploader.env"
STATE_PATH = Path.home() / ".local/state/sector-tracker/vault-uploads.json"
DATED_NAME = re.compile(r"^(\d{4}-\d{2}-\d{2}) (.+)\.md$")
# Vault-writing cron jobs; extend via REPORT_TITLES instead of editing this.
DEFAULT_REPORT_TITLES = (
    "Biotech Pharma Brief, AI Semis Morning Brief, Macro Tape Brief, US Asia Close, "
    "Fringe Corner, Fringe Weekly Review"
)
HERMES_BIN = Path.home() / ".local/bin/hermes"
NOTIFY_TIMEOUT = 20
# A file whose mtime is this fresh may still be mid-write; settle briefly.
SETTLE_SECONDS = 3.0
REQUEST_TIMEOUT = 20


def load_config(path: Path = CONFIG_PATH) -> dict[str, str]:
    config: dict[str, str] = {}
    if not path.exists():
        return config
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip()
        # Tolerate shell-style quoting (EDIT_TOKEN='abc') pasted from .env files.
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        config[key.strip()] = value
    return config


def parse_report_name(filename: str) -> tuple[str, str] | None:
    """`2026-07-10 Biotech Pharma Brief.md` -> ("2026-07-10", "Biotech Pharma Brief")."""
    match = DATED_NAME.match(filename)
    if not match:
        return None
    date_text, title = match.group(1), match.group(2).strip()
    if not title:
        return None
    try:
        datetime.strptime(date_text, "%Y-%m-%d")
    except ValueError:
        return None
    return date_text, title


def within_age(date_text: str, max_age_days: int, today: date | None = None) -> bool:
    """Only recent reports upload; ancient notes touched by vault tooling stay put."""
    parsed = datetime.strptime(date_text, "%Y-%m-%d").date()
    reference = today or date.today()
    if parsed > reference + timedelta(days=2):  # tolerate small clock/timezone skew
        return False
    return reference - parsed <= timedelta(days=max_age_days)


def parse_title_allowlist(value: str) -> set[str] | None:
    """`"A, B"` -> {"a", "b"} casefolded; `"*"` disables filtering (None)."""
    titles = {part.strip().casefold() for part in value.split(",")}
    titles.discard("")
    return None if "*" in titles else titles


def scan_vault(
    vault: Path, max_age_days: int, allowed_titles: set[str] | None = None
) -> list[tuple[Path, str, str]]:
    """Dated report files in the vault root -> [(path, date, title)], name-sorted.

    `allowed_titles` (casefolded) limits results to known cron report titles;
    None means no title filter.
    """
    found: list[tuple[Path, str, str]] = []
    for entry in sorted(vault.iterdir()):
        if not entry.is_file():
            continue
        parsed = parse_report_name(entry.name)
        if parsed is None:
            continue
        date_text, title = parsed
        if not within_age(date_text, max_age_days):
            continue
        if allowed_titles is not None and title.casefold() not in allowed_titles:
            continue
        found.append((entry, date_text, title))
    return found


def content_hash(body: str) -> str:
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


KNOWN_REPORT_TITLES = {
    "ai semis morning brief",
    "biotech pharma brief",
    "macro tape brief",
    "us asia close",
    "fringe corner",
}

REPORT_CONTRACT_EFFECTIVE_DATE = date(2026, 7, 22)
# First run of the research-vetted Fringe prompt; older briefs predate the section.
DUE_DILIGENCE_EFFECTIVE_DATE = date(2026, 7, 31)


def _report_section(report: str, title: str) -> str | None:
    """Body of the first `## <title>` section; None when the heading is absent."""
    lines = report.splitlines()
    heading = re.compile(rf"\s{{0,3}}##\s+{re.escape(title)}\s*#*\s*", re.IGNORECASE)
    start = next((i + 1 for i, line in enumerate(lines) if heading.fullmatch(line)), None)
    if start is None:
        return None
    body = lines[start:]
    end = next(
        (j for j, line in enumerate(body) if re.match(r"^\s{0,3}#{1,2}\s+", line)),
        len(body),
    )
    return "\n".join(body[:end])


def _due_diligence_violation(report: str) -> str | None:
    """Every OPEN must carry a CONFIRMED, source-linked due-diligence block."""
    tickers = list(
        dict.fromkeys(
            ticker for action, _, ticker, _ in iter_fringe_actions(report) if action == "open"
        )
    )
    if not tickers:
        return None
    diligence = _report_section(report, "Due Diligence")
    if diligence is None:
        return "OPEN ideas require a '## Due Diligence' section"
    blocks: dict[str, list[str]] = {}
    current: list[str] | None = None
    for line in diligence.splitlines():
        heading_match = re.match(r"^\s{0,3}###\s+(.*?)\s*#*\s*$", line)
        if heading_match:
            current = blocks.setdefault(heading_match.group(1), [])
        if current is not None:
            current.append(line)
    for ticker in tickers:
        heading = next(
            (name for name in blocks if re.match(rf"{re.escape(ticker)}(?![A-Z0-9.\-=])", name)),
            None,
        )
        if heading is None:
            return f"OPEN {ticker} has no due-diligence block"
        verdict = heading[len(ticker) :].strip().lstrip("—–:-").strip()
        if verdict.casefold() != "confirmed":
            return f"OPEN {ticker} due-diligence verdict is not CONFIRMED"
        if not re.search(r"https?://[^\s<>)]+", "\n".join(blocks[heading]), re.IGNORECASE):
            return f"due-diligence for OPEN {ticker} cites no source link"
    return None


def validate_report_body(title: str, date_text: str, body: str) -> str | None:
    """Gate every current Fringe OPEN, plus the known cron frontmatter contracts."""
    title_key = title.casefold()
    report_date = date.fromisoformat(date_text)
    if report_date >= DUE_DILIGENCE_EFFECTIVE_DATE:
        violation = _due_diligence_violation(body)
        if violation:
            return violation
    if title_key not in KNOWN_REPORT_TITLES or report_date < REPORT_CONTRACT_EFFECTIVE_DATE:
        return None
    if not body.startswith("---\n"):
        return "missing YAML frontmatter"
    frontmatter_end = body.find("\n---\n", 4)
    if frontmatter_end < 0:
        return "unterminated YAML frontmatter"
    frontmatter = {line.strip() for line in body[4:frontmatter_end].splitlines() if line.strip()}
    for required in (f"date: {date_text}", "type: research", "status: draft"):
        if required not in frontmatter:
            return f"frontmatter missing {required!r}"
    if not any(line.startswith("tags:") for line in frontmatter):
        return "frontmatter missing 'tags:'"

    report = body[frontmatter_end + 5 :]
    required_markers = {
        "ai semis morning brief": ("---FEED-STATUS---", "Feed Status"),
        "biotech pharma brief": ("---FEED-STATUS---", "Feed Status"),
        "macro tape brief": ("Feed Status",),
        "us asia close": (
            "Executive Tape Read",
            "Today's Calendar",
            "---FEED-STATUS---",
            "Feed Status",
        ),
        "fringe corner": ("## Fringe Corner", "## Rationale"),
    }
    for marker in required_markers[title_key]:
        if marker not in report:
            return f"report missing {marker!r}"
    if (
        title_key
        in {
            "ai semis morning brief",
            "biotech pharma brief",
            "us asia close",
        }
        and report.count("---FEED-STATUS---") != 1
    ):
        return "report must contain exactly one FEED-STATUS delimiter"
    return None


def load_state(path: Path = STATE_PATH) -> dict[str, str]:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {str(k): str(v) for k, v in raw.items()} if isinstance(raw, dict) else {}


def prune_state(
    state: dict[str, str],
    max_age_days: int,
    today: date | None = None,
) -> dict[str, str]:
    """Drop hashes for dated reports outside the active upload window."""
    reference = today or date.today()
    kept: dict[str, str] = {}
    for filename, digest in state.items():
        parsed = parse_report_name(filename)
        if parsed is not None:
            report_date = datetime.strptime(parsed[0], "%Y-%m-%d").date()
            if reference - report_date > timedelta(days=max_age_days):
                continue
        kept[filename] = digest
    return kept


def save_state(state: dict[str, str], path: Path = STATE_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Unique tmp name: concurrent manual + scheduled runs must not interleave
    # writes into one shared .tmp file. (A full flock pass is deliberately out
    # of scope; systemd/launchd already serialize the scheduled runs.)
    with tempfile.NamedTemporaryFile("w", dir=path.parent, encoding="utf-8", delete=False) as tmp:
        tmp.write(json.dumps(state, indent=1, sort_keys=True))
    os.replace(tmp.name, path)


def _is_secure_board_url(base_url: str) -> bool:
    parsed = urllib.parse.urlparse(base_url)
    return parsed.scheme == "https" or (
        parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "::1", "localhost"}
    )


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Refuse redirects on authenticated requests so X-Edit-Token cannot leak."""

    def redirect_request(
        self,
        req: urllib.request.Request,
        fp: Any,
        code: int,
        msg: str,
        headers: http.client.HTTPMessage,
        newurl: str,
    ) -> urllib.request.Request | None:
        raise urllib.error.HTTPError(
            req.full_url,
            code,
            "redirects are disallowed for authenticated board requests",
            headers,
            fp,
        )


def open_board_request(request: urllib.request.Request, *, timeout: float) -> Any:
    """Execute a board HTTP request without following redirects."""
    opener = urllib.request.build_opener(_NoRedirectHandler())
    return opener.open(request, timeout=timeout)


def post_report(base_url: str, token: str, title: str, date_text: str, body: str) -> dict[str, Any]:
    if not _is_secure_board_url(base_url):
        raise ValueError("BOARD_URL must use HTTPS (HTTP is allowed only for localhost)")
    payload = json.dumps({"title": title, "date": date_text, "body": body}).encode("utf-8")
    request = urllib.request.Request(
        base_url.rstrip("/") + "/api/reports",
        data=payload,
        headers={"Content-Type": "application/json", "X-Edit-Token": token},
        method="POST",
    )
    with open_board_request(request, timeout=REQUEST_TIMEOUT) as response:
        return cast(dict[str, Any], json.loads(response.read().decode("utf-8")))


def notify_new_reports(targets: str, base_url: str, titles: list[str]) -> None:
    """Announce a landed batch via the Hermes gateway; never fails the pass."""
    plural = "s" if len(titles) != 1 else ""
    message = f"New brief{plural} on the dashboard: {', '.join(titles)} \u2192 {base_url}"
    for target in (part.strip() for part in targets.split(",")):
        if not target:
            continue
        try:
            result = subprocess.run(
                [str(HERMES_BIN), "send", "--to", target, "--quiet", message],
                capture_output=True,
                text=True,
                timeout=NOTIFY_TIMEOUT,
                check=False,
            )
        except (OSError, subprocess.TimeoutExpired) as exc:
            log(f"notify failed for {target}: {exc}")
            continue
        if result.returncode != 0:
            detail = (result.stderr or result.stdout).strip()
            log(f"notify failed for {target}: {detail or f'exit {result.returncode}'}")
        else:
            log(f"notified {target}: {len(titles)} brief{plural}")


def run(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", action="store_true", help="record hashes, upload nothing")
    parser.add_argument("--dry-run", action="store_true", help="log actions, change nothing")
    args = parser.parse_args(argv)

    config = load_config()
    base_url = config.get("BOARD_URL", "")
    token = config.get("EDIT_TOKEN", "")
    vault = Path(config.get("VAULT_DIR") or Path.home() / "hermes-research")
    try:
        max_age_days = int(config.get("MAX_AGE_DAYS", "30"))
    except ValueError:
        log(f"invalid MAX_AGE_DAYS in {CONFIG_PATH}; falling back to 30")
        max_age_days = 30
    allowed_titles = parse_title_allowlist(config.get("REPORT_TITLES", DEFAULT_REPORT_TITLES))

    if not base_url or not token:
        log(f"missing BOARD_URL/EDIT_TOKEN in {CONFIG_PATH}; nothing to do")
        return 2
    if not _is_secure_board_url(base_url):
        log("BOARD_URL must use HTTPS (HTTP is allowed only for localhost)")
        return 2
    if not vault.is_dir():
        log(f"vault directory not found: {vault}")
        return 2

    state = load_state()
    state = prune_state(state, max_age_days)
    reports = scan_vault(vault, max_age_days, allowed_titles)
    uploaded = failed = 0
    landed_titles: list[str] = []

    for path, date_text, title in reports:
        try:
            before = path.stat()
            age = max(0.0, time.time() - before.st_mtime)
            settle_remaining = max(0.0, SETTLE_SECONDS - age)
            if settle_remaining:
                # A burst ages while the first file settles; later files
                # normally need no additional sleep.
                time.sleep(settle_remaining)
            body = path.read_text(encoding="utf-8")
            after = path.stat()
            if (after.st_mtime_ns, after.st_size) != (before.st_mtime_ns, before.st_size):
                log(f"defer {path.name}: file changed while being read")
                continue
        except (OSError, UnicodeError) as exc:
            log(f"skip {path.name}: unreadable ({exc})")
            continue
        if not body.strip():
            continue  # empty shells re-check on the next pass
        digest = content_hash(body)
        if state.get(path.name) == digest:
            continue
        validation_error = validate_report_body(title, date_text, body)
        if validation_error:
            failed += 1
            log(f"skip invalid {path.name}: {validation_error}")
            continue
        if args.baseline:
            state[path.name] = digest
            log(f"baseline {path.name}")
            continue
        if args.dry_run:
            log(f"would upload {path.name} ({date_text} · {title})")
            continue
        try:
            result = post_report(base_url, token, title, date_text, body)
        except (
            urllib.error.URLError,
            OSError,
            ValueError,
            http.client.HTTPException,
        ) as exc:
            failed += 1
            log(f"upload failed {path.name}: {exc}")
            continue  # hash stays unrecorded -> retried on the next pass
        state[path.name] = digest
        uploaded += 1
        landed_titles.append(title)
        log(f"uploaded {path.name} -> id={result.get('id')} slug={result.get('slug')}")

    if not args.dry_run:
        save_state(state)
    notify_target = config.get("NOTIFY_TARGET", "").strip()
    if landed_titles and notify_target and not args.dry_run:
        notify_new_reports(notify_target, base_url, landed_titles)
    log(f"pass done: {len(reports)} candidates, {uploaded} uploaded, {failed} failed")
    return 1 if failed else 0


def log(message: str) -> None:
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{stamp}] {message}", file=sys.stderr)


if __name__ == "__main__":
    sys.exit(run())
