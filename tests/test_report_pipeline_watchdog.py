"""Behavioral tests for the Hermes report delivery watchdog."""

from __future__ import annotations

import importlib.util
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest

_SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
_UPLOADER_SPEC = importlib.util.spec_from_file_location(
    "vault_report_uploader", _SCRIPTS / "vault_report_uploader.py"
)
assert _UPLOADER_SPEC is not None and _UPLOADER_SPEC.loader is not None
uploader = importlib.util.module_from_spec(_UPLOADER_SPEC)
sys.modules["vault_report_uploader"] = uploader
_UPLOADER_SPEC.loader.exec_module(uploader)

_WATCHDOG_SPEC = importlib.util.spec_from_file_location(
    "report_pipeline_watchdog", _SCRIPTS / "report_pipeline_watchdog.py"
)
assert _WATCHDOG_SPEC is not None and _WATCHDOG_SPEC.loader is not None
watchdog = importlib.util.module_from_spec(_WATCHDOG_SPEC)
sys.modules["report_pipeline_watchdog"] = watchdog
_WATCHDOG_SPEC.loader.exec_module(watchdog)

DATE_TEXT = "2026-07-22"
NOW = datetime(2026, 7, 22, 12, 30, tzinfo=UTC)  # Wednesday 14:30 Berlin


def _body(title: str, date_text: str = DATE_TEXT) -> str:
    frontmatter = (
        f"---\ndate: {date_text}\ntype: research\n"
        "tags: [daily-brief, market-brief]\nstatus: draft\n---\n"
    )
    sections = {
        "AI Semis Morning Brief": (
            "## AI Semis Morning Brief\nMarket analysis.\n"
            "---FEED-STATUS---\n## Feed Status\n| Feed | Status |\n"
        ),
        "Biotech Pharma Brief": (
            "## Biotech Pharma Brief\nQuiet but complete.\n"
            "---FEED-STATUS---\n## Feed Status\n| Feed | Status |\n"
        ),
        "US Asia Close": (
            "## Executive Tape Read\nAnalysis.\n## Today's Calendar\n"
            "| Time | Event |\n---FEED-STATUS---\n## Feed Status\n"
        ),
        "Macro Tape Brief": "## Macro Tape Brief\nAnalysis.\n## Feed Status\n",
        "Fringe Corner": (
            "## Fringe Corner\n"
            "- HOLD LONG AMD - thesis intact [horizon: 2w]\n"
            "## Rationale\nEvidence.\n"
        ),
    }
    return frontmatter + sections[title]


def _write_due_reports(
    vault: Path, titles: list[str], date_text: str = DATE_TEXT
) -> dict[str, str]:
    bodies = {title: _body(title, date_text) for title in titles}
    for title, body in bodies.items():
        (vault / f"{date_text} {title}.md").write_text(body, encoding="utf-8")
    return bodies


def _dashboard_stub(
    bodies: dict[str, str], calls: list[str], date_text: str = DATE_TEXT
) -> Callable[[str], dict[str, Any]]:
    ids = {title: index for index, title in enumerate(bodies, start=1)}

    def get_json(url: str) -> dict[str, Any]:
        calls.append(url)
        if url.endswith("/api/reports?limit=20"):
            return {
                "reports": [
                    {"id": ids[title], "title": title, "date": date_text} for title in bodies
                ]
            }
        if url.endswith("/api/fringe"):
            return {
                "summary": {"open_count": 1},
                "open": [{"ticker": "AMD", "last_mentioned": date_text}],
            }
        report_id = int(url.rsplit("/", 1)[-1])
        title = next(title for title, item_id in ids.items() if item_id == report_id)
        return {"body": bodies[title]}

    return get_json


def test_audit_accepts_complete_end_to_end_delivery(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    vault = tmp_path / "vault"
    vault.mkdir()
    titles = [stage.title for stage in watchdog.STAGES]
    bodies = _write_due_reports(vault, titles)
    upload_state = {
        f"{DATE_TEXT} {title}.md": uploader.content_hash(body) for title, body in bodies.items()
    }
    calls: list[str] = []
    monkeypatch.setattr(
        watchdog,
        "load_config",
        lambda: {
            "BOARD_URL": "https://board.test",
            "VAULT_DIR": str(vault),
        },
    )
    monkeypatch.setattr(watchdog, "load_state", lambda: upload_state)
    monkeypatch.setattr(
        watchdog,
        "_run_uploader",
        lambda: pytest.fail("uploader should not run for matching hashes"),
    )
    monkeypatch.setattr(watchdog, "_get_json", _dashboard_stub(bodies, calls))

    assert watchdog.audit_pipeline(NOW) == []
    assert calls[0].endswith("/api/reports?limit=20")
    assert calls[-1].endswith("/api/fringe")


def test_audit_uses_newest_report_when_listing_contains_prior_days(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    vault = tmp_path / "vault"
    vault.mkdir()
    titles = [stage.title for stage in watchdog.STAGES]
    bodies = _write_due_reports(vault, titles)
    upload_state = {
        f"{DATE_TEXT} {title}.md": uploader.content_hash(body) for title, body in bodies.items()
    }
    calls: list[str] = []
    get_json = _dashboard_stub(bodies, calls)

    def listing_with_prior_day(url: str) -> dict[str, Any]:
        payload = get_json(url)
        if url.endswith("/api/reports?limit=20"):
            payload["reports"] = [
                *payload["reports"],
                *[
                    {"id": 100 + index, "title": title, "date": "2026-07-21"}
                    for index, title in enumerate(titles)
                ],
            ]
        return payload

    monkeypatch.setattr(
        watchdog,
        "load_config",
        lambda: {"BOARD_URL": "https://board.test", "VAULT_DIR": str(vault)},
    )
    monkeypatch.setattr(watchdog, "load_state", lambda: upload_state)
    monkeypatch.setattr(watchdog, "_get_json", listing_with_prior_day)

    assert watchdog.audit_pipeline(NOW) == []


def test_audit_repairs_an_unuploaded_valid_report(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    vault = tmp_path / "vault"
    vault.mkdir()
    titles = ["AI Semis Morning Brief", "Biotech Pharma Brief"]
    bodies = _write_due_reports(vault, titles)
    upload_state: dict[str, str] = {}
    repairs: list[bool] = []

    def repair() -> None:
        repairs.append(True)
        upload_state.update(
            {
                f"{DATE_TEXT} {title}.md": uploader.content_hash(body)
                for title, body in bodies.items()
            }
        )
        return None

    monkeypatch.setattr(
        watchdog,
        "load_config",
        lambda: {
            "BOARD_URL": "https://board.test",
            "VAULT_DIR": str(vault),
        },
    )
    monkeypatch.setattr(watchdog, "load_state", lambda: upload_state)
    monkeypatch.setattr(watchdog, "_run_uploader", repair)
    monkeypatch.setattr(watchdog, "_get_json", _dashboard_stub(bodies, []))

    early = datetime(2026, 7, 22, 7, 30, tzinfo=UTC)
    assert watchdog.audit_pipeline(early) == []
    assert repairs == [True]


def test_audit_reports_missing_due_file_without_suppressing_other_checks(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    vault = tmp_path / "vault"
    vault.mkdir()
    bodies = _write_due_reports(vault, ["AI Semis Morning Brief"])
    upload_state = {
        f"{DATE_TEXT} AI Semis Morning Brief.md": uploader.content_hash(
            bodies["AI Semis Morning Brief"]
        )
    }
    monkeypatch.setattr(
        watchdog,
        "load_config",
        lambda: {
            "BOARD_URL": "https://board.test",
            "VAULT_DIR": str(vault),
        },
    )
    monkeypatch.setattr(watchdog, "load_state", lambda: upload_state)
    monkeypatch.setattr(watchdog, "_get_json", _dashboard_stub(bodies, []))

    early = datetime(2026, 7, 22, 7, 30, tzinfo=UTC)
    issues = watchdog.audit_pipeline(early)

    assert any(
        issue.startswith("Biotech Pharma Brief: vault file missing/unreadable") for issue in issues
    )
    assert "Biotech Pharma Brief: absent from dashboard report listing" in issues


def test_alerts_are_edge_triggered_and_send_recovery(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    state_path = tmp_path / "watchdog.json"
    sent: list[tuple[str, str, str]] = []

    def send(target: str, subject: str, message: str) -> None:
        sent.append((target, subject, message))
        return None

    monkeypatch.setattr(watchdog, "_send_alert", send)
    issues = ["Macro Tape Brief: vault file missing"]

    assert watchdog.reconcile_alerts(issues, DATE_TEXT, "telegram", state_path) is None
    assert watchdog.reconcile_alerts(issues, DATE_TEXT, "telegram", state_path) is None
    assert watchdog.reconcile_alerts([], DATE_TEXT, "telegram", state_path) is None

    assert len(sent) == 2
    assert sent[0][1] == "[Sector Tracker pipeline]"
    assert sent[1][1] == "[Sector Tracker pipeline recovered]"


@pytest.mark.parametrize("listing", [{"reports": []}, None, {"reports": "invalid"}])
def test_empty_listing_flags_absent_reports_but_fetch_failure_is_distinct(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, listing: dict[str, Any] | None
) -> None:
    titles = ["AI Semis Morning Brief", "Biotech Pharma Brief"]
    bodies = _write_due_reports(tmp_path, titles)
    monkeypatch.setattr(
        watchdog, "load_config",
        lambda: {"BOARD_URL": "https://board.test", "VAULT_DIR": str(tmp_path)},
    )
    monkeypatch.setattr(
        watchdog, "load_state",
        lambda: {
            f"{DATE_TEXT} {title}.md": uploader.content_hash(body)
            for title, body in bodies.items()
        },
    )

    def get_json(url: str) -> dict[str, Any]:
        if listing is None:
            raise OSError("connection refused")
        return listing

    monkeypatch.setattr(watchdog, "_get_json", get_json)
    issues = watchdog.audit_pipeline(datetime(2026, 7, 22, 7, 30, tzinfo=UTC))
    if listing == {"reports": []}:
        assert issues == sorted(
            f"{title}: absent from dashboard report listing" for title in titles
        )
    else:
        assert len(issues) == 1
        assert issues[0].startswith("dashboard report listing unavailable")


def test_dashboard_fetch_uses_machine_read_credentials(monkeypatch: pytest.MonkeyPatch) -> None:
    import io

    monkeypatch.setattr(watchdog, "load_config", lambda: {"EDIT_TOKEN": "machine-secret"})

    def fake_open(request: Any, *, timeout: float) -> Any:
        assert request.get_header("X-edit-token") == "machine-secret"
        return io.BytesIO(b'{"reports": []}')

    monkeypatch.setattr(watchdog, "open_board_request", fake_open)
    assert watchdog._get_json("https://board.test/api/reports") == {"reports": []}
