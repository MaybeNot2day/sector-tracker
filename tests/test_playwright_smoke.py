from __future__ import annotations

import base64
import json
import math
import os
import re
import shutil
import socket
import subprocess
import sys
import time
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any, cast
from urllib.error import URLError
from urllib.parse import parse_qs, unquote, urlparse
from urllib.request import urlopen

import pytest

if TYPE_CHECKING:
    from playwright.sync_api import Browser, BrowserContext, Locator, Page


E2E_ENABLED = bool(os.environ.get("RUN_PLAYWRIGHT") or os.environ.get("BOARD_E2E_BASE_URL"))

if E2E_ENABLED:
    try:
        from playwright.sync_api import (
            Error as PlaywrightError,
        )
        from playwright.sync_api import expect, sync_playwright
    except ModuleNotFoundError:
        if os.environ.get("CI"):
            pytest.fail("CI browser smoke tests require the 'playwright' package")
        pytest.skip(
            "Python Playwright smoke tests require the 'playwright' package",
            allow_module_level=True,
        )

pytestmark = [
    pytest.mark.e2e,
    pytest.mark.skipif(
        not E2E_ENABLED,
        reason="browser smoke tests are opt-in; set RUN_PLAYWRIGHT=1 or BOARD_E2E_BASE_URL",
    ),
]

TAPE_SYMBOL = "ZEC"


@pytest.fixture(scope="session")
def base_url(tmp_path_factory: pytest.TempPathFactory) -> Iterator[str]:
    configured = os.environ.get("BOARD_E2E_BASE_URL")
    if configured:
        yield configured.rstrip("/")
        return

    port = _free_port()
    python = Path(".venv/bin/python")
    executable = str(python) if python.exists() else sys.executable
    isolated = tmp_path_factory.mktemp("browser-server")
    seed = Path("config/watchlists.yaml").resolve()
    watchlists = isolated / "watchlists.yaml"
    shutil.copyfile(seed, watchlists)
    env = {
        **os.environ,
        "ENABLE_BACKGROUND_TASKS": "false",
        "RUN_PLAYWRIGHT": "1",
        "DATABASE_PATH": str(isolated / "board.db"),
        "DATABASE_SEED_PATH": str(isolated / "no-database-seed.db"),
        "WATCHLIST_PATH": str(watchlists),
        "WATCHLIST_SEED_PATH": str(seed),
        "READ_USERNAME": "",
        "READ_PASSWORD": "",
        "EDIT_TOKEN": "",
        "ALLOW_UNSAFE_EDITS": "true",
    }
    log_path = isolated / "uvicorn.log"
    with log_path.open("w", encoding="utf-8") as log_file:
        process = subprocess.Popen(
            [
                executable,
                "-m",
                "uvicorn",
                "app.main:app",
                "--host",
                "127.0.0.1",
                "--port",
                str(port),
            ],
            stdout=log_file,
            stderr=subprocess.STDOUT,
            text=True,
            env=env,
        )
    url = f"http://127.0.0.1:{port}"
    try:
        _wait_for_health(url, process, log_path)
        yield f"{url}/legacy"
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)


@pytest.fixture(scope="module")
def browser() -> Iterator[Browser]:
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch()
        except PlaywrightError as exc:
            if os.environ.get("CI"):
                pytest.fail(f"CI Playwright Chromium launch failed: {exc}")
            pytest.skip(
                "Playwright Chromium is not installed; run `python -m playwright install chromium` "
                f"to enable these smoke tests ({exc})"
            )
        try:
            yield browser
        finally:
            browser.close()


# Silences the live WebSocket so route stubs fully control the data the page
# sees; shared by the default page fixture and multi-context (multi-user)
# tests that build their own pages.
_QUIET_WS_SCRIPT = """
(() => {
  class QuietWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    constructor(url) {
      this.url = url;
      this.listeners = new Map();
      window.__lastQuietWebSocket = this;
      this.readyState = QuietWebSocket.CLOSED;
    }
    addEventListener(type, listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(listener);
    }
    removeEventListener(type, listener) {
      const listeners = this.listeners.get(type) || [];
      this.listeners.set(type, listeners.filter((item) => item !== listener));
    }
    emit(type, event = {}) {
      (this.listeners.get(type) || []).forEach((listener) => listener(event));
    }
    send() {}
    close() {
      this.readyState = QuietWebSocket.CLOSED;
      this.emit("close");
    }
  }
  window.WebSocket = QuietWebSocket;
})();
"""


def _emit_board_quotes(page: Page, payload: dict[str, Any]) -> None:
    page.evaluate(
        """(payload) => window.__lastQuietWebSocket.emit("message", {
          data: JSON.stringify({ type: "quotes", data: payload }),
        })""",
        payload,
    )


def _refresh_news(page: Page) -> None:
    # Exercise the public stream interface, never module-private functions.
    page.evaluate(
        """async () => {
          const payload = await (await fetch("/api/news")).json();
          window.__lastQuietWebSocket.emit("message", {
            data: JSON.stringify({ type: "news", data: payload }),
          });
        }"""
    )


@pytest.fixture()
def page(browser: Browser) -> Iterator[Page]:
    page = browser.new_page(viewport={"width": 1440, "height": 1100})
    page_errors: list[str] = []
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.add_init_script(_QUIET_WS_SCRIPT)
    _stub_board_apis(page)
    try:
        yield page
    finally:
        try:
            page.close()
        finally:
            if page_errors:
                pytest.fail("Unexpected pageerror events:\n" + "\n".join(page_errors))


def test_daily_board_loads_without_page_errors_and_renders_core_sections(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)

    expect(page.locator("#daily-view")).to_be_visible()
    # The permanent SYSTEM strip collapses once the feed is live; its
    # telemetry rides on the LIVE pill (title + click popover) instead.
    expect(page.locator("#status-strip")).to_be_hidden()
    expect(page.locator("#live-badge")).to_have_attribute("data-freshness", "fresh")
    expect(page.locator("#live-freshness")).to_contain_text("Updated")
    telemetry_pop = page.locator("#telemetry-pop")
    expect(telemetry_pop).to_be_hidden()
    page.locator("#live-badge").click()
    expect(telemetry_pop).to_be_visible()
    expect(telemetry_pop).to_contain_text("Quoted")
    expect(telemetry_pop).to_contain_text("3/3")
    page.keyboard.press("Escape")
    expect(telemetry_pop).to_be_hidden()
    expect(page.locator("#daily-board").get_by_role("heading", name="Benchmarks")).to_be_visible()
    expect(
        page.locator("#daily-board").get_by_role("heading", name="Dominant Themes")
    ).to_be_visible()
    expect(page.locator("#daily-board").get_by_role("heading", name="SOFR")).to_be_visible()
    sofr_panel = page.locator("#daily-board .sofr-panel")
    expect(sofr_panel.locator(".regime-cell")).to_have_count(7)
    expect(sofr_panel).to_contain_text("3.63%")
    expect(sofr_panel).to_contain_text("$2.92T")
    expect(sofr_panel.locator(".sofr-footer a")).to_have_attribute(
        "href", "https://www.newyorkfed.org/markets/reference-rates/sofr"
    )
    sofr_macro = page.locator("#macro-strip .macro-item").filter(has_text="SOFR")
    expect(sofr_macro.locator("strong")).to_have_text("3.63%")
    expect(sofr_macro.locator("em")).to_have_text("+1.00bp")
    expect(sofr_macro.locator("em")).to_have_class("change-negative")

    benchmark_cards = page.locator("#daily-board .benchmark-card")
    expect(benchmark_cards.nth(0)).to_be_visible()
    assert benchmark_cards.count() >= 1

    theme_rows = page.locator("#daily-board .theme-table tbody tr")
    expect(theme_rows.nth(0)).to_be_visible()
    assert theme_rows.count() >= 1

    # The compact ribbon keeps today's already-released CPI visible with its
    # actual/forecast print, followed by upcoming events; clicking expands
    # the full calendar table.
    catalyst_strip = page.locator("#catalyst-strip")
    expect(catalyst_strip).to_be_visible()
    expect(catalyst_strip.locator(".catalyst-item")).to_have_count(3)
    expect(catalyst_strip.locator(".catalyst-released")).to_have_count(1)
    expect(catalyst_strip).to_contain_text("Act")
    expect(catalyst_strip).to_contain_text("Tomorrow · 08:30 ET")
    expect(catalyst_strip).to_contain_text("US Retail Sales")
    expect(catalyst_strip).to_contain_text("TSLA earnings")
    catalyst_strip.locator(".catalyst-more").click()
    expect(page.locator("#catalyst-drawer")).to_be_visible()
    expect(page.locator("#catalyst-drawer tbody tr")).to_have_count(3)
    page.keyboard.press("Escape")
    expect(page.locator("#catalyst-drawer")).to_be_hidden()

    # Fringe Corner: Hermes' $10k paper book — equity heading from the
    # portfolio block, Kelly-sized notionals, direction chip, marked P&L,
    # target + distance-to-go, a missing price rendering as an em dash, the
    # in-row thesis and stale marker, and the compact closed footer.
    fringe_heading = (
        page.locator("#daily-board .analytics-panel")
        .filter(has=page.get_by_role("heading", name="Fringe Corner"))
        .locator(".panel-heading > span")
    )
    expect(fringe_heading).to_have_text("equity $10,247 (+2.47%) · 3 open · 2 closed")
    fringe_rows = page.locator("#daily-board .fringe-row")
    expect(fringe_rows).to_have_count(3)
    expect(fringe_rows.nth(0).locator(".fringe-chip")).to_have_text("LONG")
    expect(fringe_rows.nth(0).locator(".fringe-pnl")).to_have_text("+4.16%")
    expect(fringe_rows.nth(0).locator(".fringe-ticker")).to_have_text("CIFR")
    expect(fringe_rows.nth(0).locator(".fringe-target")).to_have_text("12.00")
    expect(fringe_rows.nth(0).locator(".fringe-togo")).to_have_text("+36.83%")
    expect(fringe_rows.nth(0).locator(".fringe-size")).to_have_text("$1,750")
    expect(fringe_rows.nth(0).locator(".fringe-pnl")).to_have_attribute(
        "title", "+$72.80 on the position"
    )
    expect(fringe_rows.nth(1).locator(".fringe-chip")).to_have_text("SHORT")
    expect(fringe_rows.nth(1).locator(".fringe-pnl")).to_have_text("—")
    expect(fringe_rows.nth(1).locator(".fringe-entry")).to_have_text("—")
    expect(fringe_rows.nth(0)).to_contain_text("Miner with HPC optionality")
    expect(fringe_rows.nth(2).locator(".fringe-stale")).to_have_text("not refreshed")
    numeric_column_offsets = page.locator("#daily-board .fringe-table").evaluate(
        """table => {
          const textRight = element => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getBoundingClientRect().right;
          };
          const headers = Array.from(table.querySelectorAll('th.fringe-num'));
          const cells = Array.from(table.querySelectorAll('tbody tr:first-child td.fringe-num'));
          return headers.map((header, index) =>
            Math.abs(textRight(header) - textRight(cells[index]))
          );
        }"""
    )
    assert max(numeric_column_offsets) <= 1
    closed_rows = page.locator("#daily-board .fringe-closed-row")
    expect(closed_rows).to_have_count(2)
    expect(closed_rows.nth(0)).to_contain_text("NVDA")
    expect(closed_rows.nth(0)).to_contain_text("160.20 \u2192 173.10")
    expect(closed_rows.nth(0)).to_contain_text("+8.05%")
    expect(closed_rows.nth(0).locator(".fringe-closed-usd")).to_have_text("+$201")


def test_fringe_tab_renders_portfolio_curve_and_history(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)

    page.locator("#fringe-tab").click()
    expect(page.locator("#fringe-view")).to_be_visible()
    expect(page.locator("#daily-view")).to_be_hidden()
    board = page.locator("#fringe-board")

    # Stat cards derive from summary.portfolio and stats.
    expect(board.get_by_role("heading", name="Paper Book")).to_be_visible()
    cells = board.locator(".regime-cell")
    expect(cells.filter(has_text="Equity")).to_contain_text("$10,247")
    expect(cells.filter(has_text="Equity")).to_contain_text("+2.47% since inception")
    expect(cells.filter(has=page.get_by_text("Realized", exact=True))).to_contain_text("+$171")
    expect(cells.filter(has_text="Invested")).to_contain_text("$2,450")
    expect(cells.filter(has_text="Win rate")).to_contain_text("50%")
    expect(cells.filter(has_text="Sharpe")).to_contain_text("1.85")
    expect(cells.filter(has_text="Max drawdown")).to_contain_text("1.2%")

    # Equity curve renders as an inline SVG with baseline and live dot.
    expect(board.locator(".equity-chart")).to_be_visible()
    expect(board.locator(".equity-axis")).to_contain_text("now $10,247")
    # A $9.97k-$10.25k book fills the plot instead of hugging a $0 axis.
    _expect_line_fills_chart(board.locator(".equity-chart"))

    # Open positions reuse the blotter table; history lists every close.
    expect(board.locator(".fringe-table .fringe-row")).to_have_count(3)
    history = board.locator(".trade-table .trade-row")
    expect(history).to_have_count(2)
    expect(history.nth(0)).to_contain_text("NVDA")
    expect(history.nth(0)).to_contain_text("+$201")
    expect(history.nth(0)).to_contain_text("18d")

    # The close reason opens the full idea underneath its row.
    expander = history.nth(0).locator(".trade-expand")
    detail = board.locator(".trade-detail").nth(0)
    expect(detail).to_be_hidden()
    expander.click()
    expect(expander).to_have_attribute("aria-expanded", "true")
    expect(detail).to_be_visible()
    expect(detail).to_contain_text("Blackwell ramp")
    expect(detail).to_contain_text("$170")
    expect(detail).to_contain_text("worst -1.40%")
    expander.click()
    expect(detail).to_be_hidden()

    # Deep link restores the tab.
    page.goto(f"{base_url}/#view=fringe", wait_until="domcontentloaded")
    expect(page.locator("#fringe-view")).to_be_visible()
    expect(page.locator("#fringe-tab")).to_have_attribute("aria-selected", "true")


def test_ai_view_filters_models_and_renders_token_index(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)

    page.locator("#ai-tab").click()
    expect(page.locator("#ai-view")).to_be_visible()
    expect(page.locator("#daily-view")).to_be_hidden()
    expect(page.locator("#ai-models-summary .ai-metric")).to_have_count(5)
    expect(page.locator("#ai-models-board tbody tr")).to_have_count(2)
    expect(page.locator("#ai-data-status")).to_contain_text("2 text models")
    first_model = page.locator("#ai-models-board tbody tr").first
    expect(first_model).to_contain_text("Model A")

    page.locator("#ai-provider-filter").select_option("Closed Inc")
    expect(page.locator("#ai-models-board tbody tr")).to_have_count(1)
    expect(first_model).to_contain_text("Model B")
    page.locator("#ai-provider-filter").select_option("all")

    context_sort = page.locator('button[data-ai-sort="context"]')
    context_sort.click()
    expect(first_model).to_contain_text("Model A")
    expect(context_sort.locator("xpath=..")).to_have_attribute("aria-sort", "descending")
    context_sort.click()
    expect(first_model).to_contain_text("Model B")
    expect(context_sort.locator("xpath=..")).to_have_attribute("aria-sort", "ascending")

    page.locator("#ai-model-search").fill("Closed")
    expect(page.locator("#ai-models-board tbody tr")).to_have_count(1)
    expect(page.locator("#ai-models-board tbody tr")).to_contain_text("Model B")
    page.locator("#ai-model-search").fill("")
    page.get_by_role("button", name="Open-weight", exact=True).click()
    expect(page.locator("#ai-models-board tbody tr")).to_have_count(1)
    expect(page.locator("#ai-models-board tbody tr")).to_contain_text("Model A")

    page.locator("#ai-token-index-tab").click()
    expect(page.locator("#ai-token-index-panel")).to_be_visible()
    expect(page.locator("#ai-models-panel")).to_be_hidden()
    expect(page.locator("#ai-index-board .ai-metric")).to_have_count(8)
    frontier_metric = page.locator("#ai-index-board .ai-metric").nth(1)
    expect(frontier_metric).to_contain_text("Frontier price")
    expect(frontier_metric).to_contain_text("$3.2")
    proprietary_metric = page.locator("#ai-index-board .ai-metric").nth(2)
    expect(proprietary_metric).to_contain_text("Proprietary price")
    expect(proprietary_metric).to_contain_text("$3")
    china_metric = page.locator("#ai-index-board .ai-metric").nth(3)
    expect(china_metric).to_contain_text("China price index")
    expect(china_metric).to_contain_text("$1.8")
    expect(page.locator("#ai-index-board .series-main")).to_be_visible()
    expect(page.locator("#ai-index-board .series-frontier")).to_be_visible()
    expect(page.locator("#ai-index-board .series-china")).to_be_visible()
    chart_box = page.locator("#ai-index-board .ai-index-chart").bounding_box()
    assert chart_box is not None
    assert chart_box["height"] >= 300
    expect(page.locator("#ai-index-board tbody tr")).to_have_count(2)
    expect(page.locator("#ai-index-board")).to_contain_text("OpenRouter market proxy")

    page.locator("#ai-capex-tab").click()
    expect(page.locator("#ai-capex-panel")).to_be_visible()
    expect(page.locator("#ai-token-index-panel")).to_be_hidden()
    expect(page.locator("#ai-capex-board .ai-metric")).to_have_count(4)
    expect(page.locator("#ai-capex-board rect.series-main")).to_have_count(2)
    capex_chart_box = page.locator("#ai-capex-board .viz").bounding_box()
    assert capex_chart_box is not None
    assert capex_chart_box["height"] >= 200
    assert capex_chart_box["width"] / capex_chart_box["height"] >= 1.6
    expect(page.locator("#ai-capex-board tbody tr")).to_have_count(2)
    expect(page.locator("#ai-capex-board")).to_contain_text("AI infrastructure proxy")
    expect(page.locator("#ai-source-link")).to_have_text("Yahoo Finance source")

    page.locator("#ai-neoclouds-tab").click()
    expect(page.locator("#ai-neoclouds-panel")).to_be_visible()
    expect(page.locator("#ai-capex-panel")).to_be_hidden()
    expect(page.locator("#ai-source-link")).to_have_text("SEC EDGAR source")
    expect(page.locator("#ai-neoclouds-board .ai-metric")).to_have_count(5)

    def neocloud_view(view: str) -> None:
        page.locator(f'#ai-neoclouds-board button[data-neocloud-view="{view}"]').click()
        expect(page.locator(f'[data-neocloud-panel="{view}"]')).to_be_visible()

    # Capital raised is the default view; every view explains how to read it.
    expect(page.locator('[data-neocloud-panel="capital"]')).to_be_visible()
    expect(page.locator('[data-neocloud-panel="debt"]')).to_be_hidden()
    expect(page.locator("#ai-neoclouds-board .bar-debt")).to_have_count(2)
    capital_help = page.locator('[data-neocloud-panel="capital"] .ai-neocloud-help')
    capital_help.locator("summary").click()
    expect(capital_help.locator("li").first).to_be_visible()
    # An opened reading guide survives the board re-render on section switches.
    page.locator("#ai-capex-tab").click()
    page.locator("#ai-neoclouds-tab").click()
    expect(capital_help.locator("li").first).to_be_visible()
    # Hovering a quarter shows every series' value, the stacked total and coverage.
    capital_chart = page.locator('[data-neocloud-panel="capital"] .viz')
    chart_box = capital_chart.bounding_box()
    assert chart_box is not None
    capital_chart.hover(position={"x": chart_box["width"] * 0.8, "y": chart_box["height"] / 2})
    tooltip = capital_chart.locator(".viz-tip")
    expect(tooltip).to_be_visible()
    expect(tooltip.locator(".viz-tip-title")).to_have_text("2026-Q2")
    expect(tooltip).to_contain_text("Equity deals announced")
    expect(tooltip.locator(".viz-tip-total")).to_contain_text("$3.3B")
    expect(tooltip).to_contain_text("Listed issuers reported")
    page.mouse.move(0, 0)
    expect(tooltip).to_be_hidden()

    # A balance the issuer stopped tagging is flagged with its last reported date;
    # net debt derives from it, so it carries the same marker.
    neocloud_view("balance")
    stale_cells = page.locator("#ai-neoclouds-board td.ai-neocloud-stale")
    expect(stale_cells).to_have_text(["$3.1B*", "$500M*"])
    for index in range(2):
        expect(stale_cells.nth(index)).to_have_attribute("title", "Last tagged 2026-03-31")

    neocloud_view("ledger")
    ledger = page.locator("#ai-neocloud-ledger tr")
    expect(ledger).to_have_count(2)
    page.locator('#ai-neoclouds-board button[data-neocloud-filter="debt"]').click()
    expect(ledger).to_have_count(1)
    expect(ledger.first).to_contain_text("Loan facility")
    expect(ledger.first).to_contain_text("Secured · GPUs, Contracts")
    expect(ledger.first).to_contain_text("2031-09-01 · 5.1y")
    expect(ledger.first).to_contain_text("SOFR + 5.5%")
    expect(ledger.first.locator("a")).to_have_attribute(
        "href", "https://www.sec.gov/Archives/edgar/data/1769628/000176962826000001/loan.htm"
    )
    page.locator('#ai-neoclouds-board button[data-neocloud-filter="contract"]').click()
    expect(ledger).to_have_count(1)
    expect(ledger.first).to_contain_text("€2B")
    page.locator('#ai-neoclouds-board button[data-neocloud-filter="all"]').click()

    # Sector wall: each source is its own segment.
    neocloud_view("debt")
    for segment in ("reported", "reported_split", "after_report", "deals"):
        expect(page.locator(f"#ai-neoclouds-board rect.wall-{segment}")).to_have_count(1)
    debt_rows = page.locator("#ai-neoclouds-board .ai-neocloud-debt tbody tr")
    expect(debt_rows).to_have_count(2)
    wall_box = page.locator("#ai-neocloud-debt-section .viz").bounding_box()
    assert wall_box is not None
    # The chart keeps its drawing proportions instead of stretching to the row.
    assert abs(wall_box["width"] / wall_box["height"] - 760 / 320) < 0.1
    # Drilling into one issuer redraws its wall and scopes the ledger to it.
    page.locator('#ai-neoclouds-board button[data-neocloud-company="CRWV"]').click()
    expect(page.locator("#ai-neoclouds-board rect.wall-deals")).to_have_count(0)
    expect(page.locator(".ai-neocloud-detail-block")).to_contain_text(
        "Principal maturities as reported in 10-Q 2026-06-30"
    )
    expect(page.locator(".ai-neocloud-schedule tbody tr")).to_have_count(2)
    page.locator(".ai-neocloud-ledger-link").click()
    expect(page.locator('[data-neocloud-panel="ledger"]')).to_be_visible()
    expect(ledger).to_have_count(1)
    # Section, sub-view, ledger filter and issuer survive a reload via the URL.
    page.locator('#ai-neoclouds-board button[data-neocloud-filter="debt"]').click()
    page.reload(wait_until="domcontentloaded")
    expect(page.locator("#ai-neoclouds-tab")).to_have_attribute("aria-selected", "true")
    expect(page.locator('[data-neocloud-panel="ledger"]')).to_be_visible()
    expect(
        page.locator('#ai-neoclouds-board button[data-neocloud-filter="debt"]')
    ).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#ai-neocloud-ledger-scope")).to_have_text(" · CoreWeave")
    expect(ledger).to_have_count(1)
    page.locator('#ai-neoclouds-board button[data-neocloud-filter="all"]').click()
    neocloud_view("debt")
    page.locator(".ai-neocloud-reset").click()
    expect(page.locator(".ai-neocloud-detail-block")).to_have_count(0)
    neocloud_view("ledger")
    expect(ledger).to_have_count(2)

    page.locator("#ai-hardware-tab").click()
    expect(page.locator("#ai-hardware-panel")).to_be_visible()
    expect(page.locator("#ai-capex-panel")).to_be_hidden()
    expect(page.locator("#ai-hardware-board .ai-metric")).to_have_count(4)
    expect(page.locator("#ai-hardware-board tbody tr")).to_have_count(2)
    gpu_select = page.locator("#ai-hardware-gpu")
    gpu_select.focus()
    gpu_select.dispatch_event("change")
    expect(page.locator("#ai-hardware-gpu")).to_be_focused()
    expect(page.locator("#ai-hardware-cost")).to_have_text("$8,640.00")
    page.locator("#ai-hardware-count").fill("0")
    expect(page.locator("#ai-hardware-cost")).to_have_text("—")
    expect(page.locator("#ai-hardware-cost-note")).to_contain_text("allowed range")
    page.locator("#ai-hardware-count").fill("4")
    page.locator("#ai-hardware-hours").fill("12")
    page.locator("#ai-hardware-days").fill("10")
    expect(page.locator("#ai-hardware-cost")).to_have_text("$720.00")
    expect(page.locator("#ai-source-link")).to_have_text("ComputePrices source")

    # Warm-cache section switches must restore the visible section's status.
    page.locator("#ai-capex-tab").click()
    expect(page.locator("#ai-data-status")).to_contain_text("Company statements")
    page.locator("#ai-hardware-tab").click()
    expect(page.locator("#ai-data-status")).to_contain_text("ComputePrices")

    # PCPartPicker street-price charts now live with the other hardware data.
    # Images stay same-origin and category selection updates the visible cards.
    chips = page.locator("#ai-hardware-panel #components-tabs button")
    expect(chips).to_have_count(2)
    expect(chips.first).to_have_text("Memory")
    memory_cards = page.locator("#ai-hardware-panel .component-card")
    expect(memory_cards).to_have_count(2)
    expect(memory_cards.first.locator("strong")).to_have_text("DDR5-6000 2x32GB")
    image_src = memory_cards.first.locator("img").get_attribute("src")
    assert image_src is not None and image_src.startswith("/api/component-image?src=")
    chips.nth(1).click()
    expect(page.locator("#ai-hardware-panel .component-card")).to_have_count(1)
    expect(page.locator("#ai-hardware-panel .component-card strong")).to_have_text(
        "Ryzen 7 Zen 4 (AM5)"
    )

    # Global refresh force-refreshes both Hardware data sources.
    with (
        page.expect_request("**/api/ai/hardware"),
        page.expect_request("**/api/component-trends"),
    ):
        page.locator("#refresh-button").click()

    page.goto(f"{base_url}/#view=ai", wait_until="domcontentloaded")
    expect(page.locator("#ai-view")).to_be_visible()
    expect(page.locator("#ai-tab")).to_have_attribute("aria-selected", "true")
    page.set_viewport_size({"width": 1920, "height": 900})
    header_layout = page.locator(".app-header").evaluate(
        """header => {
          const tabs = header.querySelector('.view-tabs');
          const actions = header.querySelector('.topbar-actions');
          const tabBox = tabs.getBoundingClientRect();
          const actionBox = actions.getBoundingClientRect();
          return {
            separateRows: tabBox.top >= actionBox.bottom - 1,
            tabsFit: tabs.scrollWidth <= tabs.clientWidth,
          };
        }"""
    )
    assert header_layout == {"separateRows": True, "tabsFit": True}


def test_ai_charts_keep_missing_prices_as_gaps_and_mute_partial_coverage(
    page: Page, base_url: str
) -> None:
    # Production shapes: a day without China/Frontier prices, capex quarters
    # only 1 or 4 of 8 issuers reported, and a neocloud quarter 6 of 9 listed
    # issuers reported (the best quarter had 8).
    index = json.loads(json.dumps(AI_TOKEN_INDEX_PAYLOAD))
    first, last = index["series"]
    index["series"] = [
        {**first, "date": "2026-08-16"},
        {**first, "china_price": None, "frontier_price": None},
        last,
    ]
    capex = json.loads(json.dumps(AI_CAPEX_PAYLOAD))
    capex["summary"]["companies"] = 8
    capex["series"] = [
        {"period": "2025-Q1", "total_capex": 25_000_000_000, "company_count": 1},
        {"period": "2025-Q2", "total_capex": 61_000_000_000, "company_count": 4},
        {"period": "2025-Q3", "total_capex": 112_000_000_000, "company_count": 8},
        {"period": "2025-Q4", "total_capex": 121_000_000_000, "company_count": 8},
        {"period": "2026-Q1", "total_capex": 63_000_000_000, "company_count": 4},
    ]
    neoclouds = json.loads(json.dumps(AI_NEOCLOUDS_PAYLOAD))
    neoclouds["summary"]["listed_companies"] = 9
    q1, q2 = neoclouds["series"]
    neoclouds["series"] = [
        {**q1, "period": "2025-Q4", "company_count": 8},
        {**q1, "company_count": 8},
        {**q2, "company_count": 6},
    ]
    page.route("**/api/ai/token-index", lambda route: _fulfill_json(route, index))
    page.route("**/api/ai/capex", lambda route: _fulfill_json(route, capex))
    page.route("**/api/ai/neoclouds", lambda route: _fulfill_json(route, neoclouds))
    _goto_board(page, base_url)
    page.locator("#ai-tab").click()

    # A missing price is a gap: the tooltip omits it instead of reading $0.00.
    page.locator("#ai-token-index-tab").click()
    index_chart = page.locator("#ai-index-board .viz")
    expect(index_chart.locator("path.series-main")).to_have_count(1)
    box = index_chart.bounding_box()
    assert box is not None
    index_chart.hover(position={"x": box["width"] / 2 + 15, "y": box["height"] / 2})
    tooltip = index_chart.locator(".viz-tip")
    expect(tooltip.locator(".viz-tip-title")).to_have_text("2026-08-17")
    expect(tooltip).to_contain_text("Broad")
    expect(tooltip).not_to_contain_text("China")
    expect(tooltip).not_to_contain_text("Frontier")

    # Quarters short of all 8 issuers are muted, not drawn as complete totals.
    page.locator("#ai-capex-tab").click()
    expect(page.locator("#ai-capex-board rect.series-main")).to_have_count(2)
    partial = page.locator("#ai-capex-board rect.series-partial")
    expect(partial).to_have_count(3)
    _hover_bar(page.locator("#ai-capex-board .viz"), partial.first)
    capex_tip = page.locator("#ai-capex-board .viz-tip")
    expect(capex_tip.locator(".viz-tip-title")).to_have_text("2025-Q1")
    expect(capex_tip).to_contain_text("1 of 8")

    # Coverage counts against all 9 listed issuers: 6 of 9 is below the bar.
    page.locator("#ai-neoclouds-tab").click()
    _hover_bar(
        page.locator('[data-neocloud-panel="capital"] .viz'),
        page.locator("#ai-neoclouds-board rect.bar-debt").last,
    )
    neocloud_tip = page.locator('[data-neocloud-panel="capital"] .viz-tip')
    expect(neocloud_tip.locator(".viz-tip-title")).to_have_text("2026-Q2")
    expect(neocloud_tip).to_contain_text("6 of 9")
    expect(neocloud_tip).not_to_contain_text("Listed capex")


def _hover_bar(chart: Locator, bar: Locator) -> None:
    # Bars sit under the chart's hover overlay, so point at the bar's slot.
    x = float(bar.get_attribute("x") or 0) + float(bar.get_attribute("width") or 0) / 2
    chart.hover(position={"x": x, "y": 20})


def test_ai_status_line_flags_cached_openrouter_data(page: Page, base_url: str) -> None:
    models = {**AI_MODELS_PAYLOAD, "stale": True}
    index = {**AI_TOKEN_INDEX_PAYLOAD, "stale": True}
    page.route("**/api/ai/models", lambda route: _fulfill_json(route, models))
    page.route("**/api/ai/token-index", lambda route: _fulfill_json(route, index))
    _goto_board(page, base_url)
    page.locator("#ai-tab").click()
    status = page.locator("#ai-data-status")
    stale = re.compile(r"\bstale\b")
    expect(status).to_contain_text("Cached OpenRouter")
    expect(status).to_have_class(stale)
    page.locator("#ai-token-index-tab").click()
    expect(status).to_contain_text("Cached OpenRouter")
    expect(status).to_have_class(stale)
    page.locator("#ai-capex-tab").click()
    expect(status).to_contain_text("Company statements")
    expect(status).not_to_have_class(stale)


def test_options_panel_explains_device_locked_token(page: Page, base_url: str) -> None:
    page.route(
        "**/api/options/**",
        lambda route: _fulfill_json(route, {"detail": "marketdata_device_locked"}, status=503),
    )
    _goto_board(page, base_url)
    page.locator('.benchmark-card[data-symbol="SPY"]').click()
    panel = page.locator("[data-options-panel]")
    expect(panel).to_contain_text("Snapshot unavailable")
    expect(panel).to_contain_text("locked to another device")


def test_phone_touch_tooltip_stays_and_tab_groups_scroll(browser: Browser, base_url: str) -> None:
    context = browser.new_context(
        viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True
    )
    page = context.new_page()
    page_errors: list[str] = []
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.add_init_script(_QUIET_WS_SCRIPT)
    _stub_board_apis(page)
    try:
        page.goto(f"{base_url}/#view=ai&ai=neoclouds", wait_until="domcontentloaded")
        expect(page.locator("#ai-neoclouds-panel")).to_be_visible()

        # A tab group wider than the phone scrolls sideways instead of clipping
        # its last tabs (Hardware, Contracts).
        page.locator('#ai-neoclouds-board button[data-neocloud-view="ledger"]').click()
        for selector in (
            "#ai-section-tabs",
            '#ai-neoclouds-board [aria-label="Neocloud section"]',
        ):
            tabs = page.locator(selector)
            assert tabs.evaluate("tabs => tabs.scrollWidth > tabs.clientWidth")
            box = tabs.bounding_box()
            assert box is not None
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            page.mouse.wheel(400, 0)
            page.wait_for_function("tabs => tabs.scrollLeft > 0", arg=tabs.element_handle())

        # A tap keeps the tooltip up (the finger lifting is not a hover-out),
        # inside the chart even with the wall's long segment labels, until the
        # next tap elsewhere.
        page.locator('#ai-neoclouds-board button[data-neocloud-view="debt"]').click()
        chart = page.locator("#ai-neocloud-debt-section .viz")
        chart_box = chart.bounding_box()
        assert chart_box is not None
        bar = chart.locator("rect.wall-reported_split")
        x = float(bar.get_attribute("x") or 0) + float(bar.get_attribute("width") or 0) / 2
        chart.tap(position={"x": x, "y": 20})
        tooltip = chart.locator(".viz-tip")
        assert tooltip.is_visible()
        expect(tooltip).to_contain_text("Total")
        tip_box = tooltip.bounding_box()
        assert tip_box is not None
        assert tip_box["x"] >= chart_box["x"]
        assert tip_box["x"] + tip_box["width"] <= chart_box["x"] + chart_box["width"]
        assert tooltip.evaluate("tip => tip.scrollWidth <= tip.clientWidth")
        page.locator('[data-neocloud-panel="debt"] .ai-neocloud-head h3').tap()
        expect(tooltip).to_be_hidden()
    finally:
        context.close()
    if page_errors:
        pytest.fail("Unexpected pageerror events:\n" + "\n".join(page_errors))


def test_closed_news_panel_is_inert_until_opened(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    panel = page.locator("#news-panel")
    close = page.locator("#news-close")

    expect(panel).to_have_attribute("aria-hidden", "true")
    expect(panel).to_have_attribute("inert", "")
    page.evaluate(
        """() => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        }"""
    )
    page.keyboard.press("Tab")
    focused_id = cast(str, page.evaluate("() => document.activeElement?.id || ''"))
    assert focused_id != "news-close"
    close_was_focused = cast(
        bool,
        page.evaluate(
            """() => {
              const close = document.querySelector('#news-close');
              close.focus();
              return document.activeElement === close;
            }"""
        ),
    )
    assert close_was_focused is False

    page.locator("#news-toggle").click()

    expect(panel).to_have_attribute("aria-hidden", "false")
    assert panel.get_attribute("inert") is None
    expect(close).to_be_focused()

    page.keyboard.press("Escape")
    expect(panel).to_have_attribute("aria-hidden", "true")
    expect(panel).to_have_attribute("inert", "")
    expect(page.locator("#news-toggle")).to_be_focused()


def test_theme_toggle_persists_light_mode(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    root = page.locator("html")
    toggle = page.locator("#theme-toggle")

    expect(root).to_have_attribute("data-theme", "dark")
    expect(toggle).to_have_attribute("aria-label", "Switch to light theme")
    page.locator('.benchmark-card[data-symbol="SPY"]').click()
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    _expect_chart_canvas_content(page)
    dark_chart = page.locator("#chart").screenshot()
    toggle.evaluate("(element) => element.click()")

    expect(root).to_have_attribute("data-theme", "light")
    expect(toggle).to_have_attribute("aria-pressed", "true")
    expect(toggle).to_have_attribute("aria-label", "Switch to dark theme")
    page.wait_for_timeout(50)
    light_chart = page.locator("#chart").screenshot()
    assert light_chart != dark_chart, "live chart canvas did not repaint for the light theme"
    page.keyboard.press("Escape")
    colors = page.evaluate(
        """() => {
          const panel = document.querySelector('.analytics-panel');
          return {
            scheme: getComputedStyle(document.documentElement).colorScheme,
            body: getComputedStyle(document.body).backgroundColor,
            panel: getComputedStyle(panel).backgroundColor,
            text: getComputedStyle(document.body).color,
            stored: localStorage.getItem('board-theme'),
          };
        }"""
    )
    assert colors == {
        "scheme": "light",
        "body": "rgb(245, 242, 236)",
        "panel": "rgb(255, 255, 255)",
        "text": "rgb(36, 33, 27)",
        "stored": "light",
    }

    page.reload(wait_until="domcontentloaded")
    expect(page.locator("html")).to_have_attribute("data-theme", "light")
    expect(page.locator("#theme-toggle")).to_have_attribute("aria-label", "Switch to dark theme")

    page.locator("#theme-toggle").click()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    expect(page.locator("#theme-toggle")).to_have_attribute("aria-pressed", "false")


def test_daily_board_hides_fringe_panel_when_book_is_empty(page: Page, base_url: str) -> None:
    # Routes registered later win in Playwright, so this overrides only the
    # fixture's /api/fringe stub; every other endpoint keeps its data.
    page.route(
        "**/api/fringe",
        lambda route: _fulfill_json(route, {"as_of": _iso(), "open": [], "closed": []}),
    )
    _goto_board(page, base_url)

    # No empty shell: the panel does not exist at all, and the rest of the
    # daily board renders unchanged.
    expect(page.locator("#daily-board .benchmark-card").nth(0)).to_be_visible()
    expect(page.locator("#daily-board").get_by_role("heading", name="Fringe Corner")).to_have_count(
        0
    )
    expect(page.locator("#daily-board .fringe-row")).to_have_count(0)


def test_markets_tabs_render_rows_and_open_canvas_chart(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    page.locator("#markets-tab").click()
    expect(page.locator("#markets-view")).to_be_visible()

    for category in ("tradfi", "crypto", "commodities"):
        button = page.locator(f'.category-tabs button[data-category="{category}"]')
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        _wait_for_visible_market_row(page)
        assert _visible_market_row_count(page) >= 1, (
            f"{category} should render at least one visible row"
        )

    page.locator('.category-tabs button[data-category="tradfi"]').click()
    market_row = page.locator("#board .group-panel:not(.tape-panel) .asset-row").nth(0)
    expect(market_row).to_be_visible()
    market_row.click()

    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    _expect_chart_canvas_content(page)


def test_equity_chart_renders_options_snapshot_and_controls(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    page.locator('.benchmark-card[data-symbol="SPY"]').click()

    panel = page.locator("[data-options-panel]")
    expect(panel).to_be_visible()
    expect(panel).to_contain_text("GEX Snapshot")
    expect(panel).to_contain_text("MarketData.app")
    expect(panel.locator(".options-metric").filter(has_text="ATM IV")).to_contain_text("21.0%")
    net_gex = panel.locator(".options-metric").filter(has_text="Net GEX")
    expect(net_gex).to_contain_text("+$100.00M")
    expect(panel.locator(".options-profile-chart.gex")).to_be_visible()

    panel.locator("[data-options-expiration]").select_option("2026-08-14")
    expect(panel.locator("[data-options-expiration]")).to_have_value("2026-08-14")
    expect(net_gex).to_contain_text("+$200.00M")

    panel.locator('[data-options-mode="oi"]').click()
    expect(panel.locator('[data-options-mode="oi"]')).to_have_attribute("aria-pressed", "true")
    expect(panel.locator(".options-profile-chart.oi")).to_be_visible()
    # OI mode draws one call and one put bar per stubbed strike (3 strikes).
    oi_bars = panel.locator(".options-profile-chart.oi .options-profile-bars")
    expect(oi_bars).to_have_count(3)
    expect(oi_bars.locator("rect.call")).to_have_count(3)
    expect(oi_bars.locator("rect.put")).to_have_count(3)


def test_market_map_toggle_renders_treemap_and_opens_charts(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    page.locator("#markets-tab").click()
    expect(page.locator("#markets-view")).to_be_visible()

    toggle = page.locator("#market-map-toggle")
    toggle.click()
    expect(toggle).to_have_attribute("aria-pressed", "true")
    expect(toggle).to_have_text("Grouped")
    expect(page.locator("#board .market-map")).to_be_visible()
    legend = page.locator("#market-map-legend")
    expect(legend).to_be_visible()
    expect(legend).to_contain_text("Area traded value square-root scale")
    expect(legend).to_contain_text("Color 1D move")
    tiles = page.locator("#board .map-tile")
    assert tiles.count() >= 1
    expect(page.locator("#board .map-group-label").first).to_be_visible()
    # Row panels are gone while the map owns the board.
    expect(page.locator("#board .group-panel:not(.tape-panel)")).to_have_count(0)

    spy = page.locator('#board .map-tile[data-symbol="SPY"]')
    expect(spy).to_be_visible()
    spy.evaluate("(tile) => { tile.dataset.identityProbe = 'preserved'; }")
    _emit_board_quotes(page, json.loads(json.dumps(BOARD_PAYLOAD)))
    expect(spy).to_have_attribute("data-identity-probe", "preserved")
    spy.click()
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    page.keyboard.press("Escape")

    # Back to grouped rows; the map container is removed.
    toggle.click()
    expect(page.locator("#board .market-map")).to_have_count(0)
    expect(legend).to_be_hidden()
    _wait_for_visible_market_row(page)

    # Deep link restores the map layout (query param forces a real reload —
    # a hash-only goto is a same-document navigation and never re-boots).
    page.goto(f"{base_url}/?deep=map#view=markets&layout=map", wait_until="domcontentloaded")
    expect(page.locator("#board .market-map")).to_be_visible()
    expect(page.locator("#market-map-toggle")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#market-map-legend")).to_be_visible()


def test_market_map_relayouts_at_full_width_after_hidden_boot_render(
    page: Page, base_url: str
) -> None:
    # A refresh landing on the Daily view with the map layout persisted must
    # NOT render the treemap into the hidden markets panel (ticks defer while
    # a view is hidden); entering Markets renders it at the real width.
    page.goto(f"{base_url}/?deep=hidden-map#layout=map", wait_until="domcontentloaded")
    expect(page.locator("#daily-view")).to_be_visible()
    expect(page.locator("#daily-board .analytics-panel").first).to_be_visible()
    expect(page.locator("#board .market-map")).to_have_count(0)

    page.locator("#markets-tab").click()
    expect(page.locator("#markets-view")).to_be_visible()
    expect(page.locator("#board .market-map")).to_be_visible()
    board_width = page.locator("#board").evaluate("(el) => el.clientWidth")
    max_tile_right = page.locator("#board .market-map").evaluate(
        """(host) => Math.max(
            ...Array.from(host.querySelectorAll(".map-group")).map(
                (group) => group.offsetLeft + group.offsetWidth
            )
        )"""
    )
    assert board_width > 400, f"viewport too narrow for a meaningful check: {board_width}"
    assert max_tile_right > board_width * 0.9, (
        f"treemap stuck at hidden-boot width: tiles end at {max_tile_right}px "
        f"inside a {board_width}px board"
    )


def test_crypto_panels_swap_open_column_for_rolling_24h(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    page.locator("#markets-tab").click()
    expect(page.locator("#markets-view")).to_be_visible()

    # TradFi keeps the original layout: pct = quote change, open = change since open.
    page.locator('.category-tabs button[data-category="tradfi"]').click()
    tradfi_panel = page.locator('#board .group-panel[data-group="QA_EQUITY"]')
    expect(tradfi_panel.locator('.group-title button[data-sort-key="open"]')).to_have_text(
        "\u0394Open"
    )
    spy_row = tradfi_panel.locator('.asset-row[data-symbol="SPY"]')
    expect(spy_row.locator('[data-cell="pct"]')).to_have_text("+1.18%")
    expect(spy_row.locator('[data-cell="open"]')).to_have_text("+0.80%")

    # Crypto relabels the open column to the rolling 24h move and swaps the bindings:
    # pct = summary.open_change_pct (UTC day), open = quote change_pct (Hyperliquid 24h).
    page.locator('.category-tabs button[data-category="crypto"]').click()
    crypto_panel = page.locator('#board .group-panel[data-group="QA_CRYPTO"]')
    open_button = crypto_panel.locator('.group-title button[data-sort-key="open"]')
    expect(open_button).to_have_text("24h %")
    expect(open_button).to_have_attribute("title", re.compile(r"[Rr]olling 24h"))
    expect(crypto_panel.locator('.group-title button[data-sort-key="pct"]')).to_have_attribute(
        "title", re.compile(r"UTC midnight")
    )

    btc_row = crypto_panel.locator('.asset-row[data-symbol="BTC"]')
    expect(btc_row.locator('[data-cell="pct"]')).to_have_text("-1.25%")
    expect(btc_row.locator('[data-cell="open"]')).to_have_text("+2.16%")
    eth_row = crypto_panel.locator('.asset-row[data-symbol="ETH"]')
    expect(eth_row.locator('[data-cell="pct"]')).to_have_text("+3.40%")
    expect(eth_row.locator('[data-cell="open"]')).to_have_text("-1.92%")

    tape_pct = page.locator('#crypto-tape .tape-panel .group-title button[data-sort-key="pct"]')
    expect(tape_pct.first).to_have_text("24h %")

    # Sorting the relabeled column follows the displayed rolling-24h values (desc on
    # first click): BTC (+2.16%) must jump ahead of the configured-first ETH (-1.92%).
    rows = crypto_panel.locator(".asset-row")
    expect(rows.nth(0)).to_have_attribute("data-symbol", "ETH")
    open_button.click()
    expect(open_button).to_have_attribute("aria-pressed", "true")
    expect(rows.nth(0)).to_have_attribute("data-symbol", "BTC")
    expect(rows.nth(1)).to_have_attribute("data-symbol", "ETH")


def test_crypto_tape_reconciles_in_place_and_delegates_actions(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)
    page.locator("#markets-tab").click()
    page.locator('.category-tabs button[data-category="crypto"]').click()

    panel = page.locator('#crypto-tape .tape-panel[data-basket="L1"]')
    row = panel.locator(f'.asset-row[data-symbol="{TAPE_SYMBOL}"]')
    expect(panel).to_be_visible()
    expect(row).to_be_visible()
    expect(row.locator(".last-cell")).to_have_text("48.20")

    pager = panel.locator(".tape-pager")
    expect(pager.locator("span")).to_have_text("1\u201315 of 17")
    expect(pager.get_by_role("button", name="Previous page")).to_be_disabled()
    expect(pager.get_by_role("button", name="Next page")).to_be_enabled()

    # Sort clicks are delegated by the persistent tape root and reorder keyed rows.
    volume_sort = panel.locator('.group-title button[data-sort-key="volume"]')
    volume_sort.click()
    expect(volume_sort).to_have_attribute("aria-label", re.compile("ascending"))
    expect(panel.locator(".asset-row").first).to_have_attribute("data-symbol", "QA00")
    volume_sort.click()
    expect(volume_sort).to_have_attribute("aria-label", re.compile("descending"))
    expect(panel.locator(".asset-row").first).to_have_attribute("data-symbol", "SOL")

    row.focus()
    page.evaluate(
        """() => {
          window.__tapePanelBeforeRefresh = document.querySelector(
            '#crypto-tape .tape-panel[data-basket="L1"]'
          );
          window.__tapeRowBeforeRefresh = document.querySelector(
            '#crypto-tape .asset-row[data-symbol="ZEC"]'
          );
        }"""
    )
    updated = json.loads(json.dumps(BOARD_PAYLOAD))
    updated["crypto_tape"][0]["last"] = 49.7
    _emit_board_quotes(page, updated)
    expect(row.locator(".last-cell")).to_have_text("49.70")
    identity = page.evaluate(
        """() => ({
          panel: window.__tapePanelBeforeRefresh === document.querySelector(
            '#crypto-tape .tape-panel[data-basket="L1"]'
          ),
          row: window.__tapeRowBeforeRefresh === document.querySelector(
            '#crypto-tape .asset-row[data-symbol="ZEC"]'
          ),
          focused: document.activeElement === window.__tapeRowBeforeRefresh,
        })"""
    )
    assert identity == {"panel": True, "row": True, "focused": True}

    # Pager and row actions continue to work through the one delegated listener.
    pager.get_by_role("button", name="Next page").click()
    expect(pager.locator("span")).to_have_text("16\u201317 of 17")
    expect(pager.get_by_role("button", name="Next page")).to_be_disabled()
    pager.get_by_role("button", name="Previous page").click()
    expect(row).to_be_visible()
    row.click()
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    expect(page.locator("#chart-title")).to_have_text(TAPE_SYMBOL)


def test_market_search_debounces_and_enter_flushes_before_focus(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)
    page.locator("#markets-tab").click()
    page.locator('.category-tabs button[data-category="tradfi"]').click()
    search = page.locator("#market-search")
    spy_row = page.locator('#board .asset-row[data-symbol="SPY"]')
    expect(spy_row).to_be_visible()

    search.fill("does-not-exist")
    # The input event does not synchronously rebuild the board or URL.
    expect(spy_row).to_be_visible()
    assert "q=does-not-exist" not in page.url
    page.wait_for_timeout(160)
    expect(spy_row).to_have_count(0)
    assert "q=does-not-exist" in page.url

    page.locator("#market-filter-clear").click()
    expect(page.locator('#board .asset-row[data-symbol="SPY"]')).to_be_visible()
    assert "q=" not in page.url

    search.fill("SPY")
    search.press("Enter")
    expect(page.locator('#board .asset-row[data-symbol="SPY"]')).to_be_focused()
    assert "q=SPY" in page.url
    # No stale debounce callback may undo the Enter-flushed state.
    page.wait_for_timeout(160)
    expect(page.locator('#board .asset-row[data-symbol="SPY"]')).to_be_focused()


def test_unchanged_news_keeps_nodes_and_refreshes_age_text(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)
    item = page.locator("#news-list .news-item")
    channel = page.locator("#news-channels .news-channel-chip")
    age = item.locator("time")
    expect(item).to_have_count(1)
    expect(channel).to_have_count(1)
    expect(age).to_have_attribute("data-news-timestamp", NEWS_PAYLOAD["items"][0]["timestamp"])
    page.evaluate(
        """() => {
          window.__newsItemBeforeRefresh = document.querySelector('#news-list .news-item');
          window.__newsChannelBeforeRefresh = document.querySelector(
            '#news-channels .news-channel-chip'
          );
          document.querySelector('#news-list time').textContent = 'stale age';
        }"""
    )

    _refresh_news(page)
    identity = page.evaluate(
        """() => ({
          item: window.__newsItemBeforeRefresh === document.querySelector('#news-list .news-item'),
          channel: window.__newsChannelBeforeRefresh === document.querySelector(
            '#news-channels .news-channel-chip'
          ),
          age: document.querySelector('#news-list time').textContent,
        })"""
    )
    assert identity["item"] is True
    assert identity["channel"] is True
    assert identity["age"] != "stale age"


def test_news_relevance_deduplication_and_symbol_focus(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)
    payload = {
        "status": "ok",
        "updated_at": _iso(),
        "failed_channels": [],
        "channels": ["alpha", "beta"],
        "items": [
            {
                "id": "alpha/5",
                "channel": "alpha",
                "channel_title": "Alpha",
                "timestamp": _iso(),
                "link": "https://example.com/alpha/5",
                "text": "BTC jumps after spot ETF inflows accelerate",
            },
            {
                "id": "beta/4",
                "channel": "beta",
                "channel_title": "Beta",
                "timestamp": _iso(),
                "link": "https://example.com/beta/4",
                "text": "BREAKING: BTC jumps after spot ETF inflows accelerate",
            },
            {
                "id": "alpha/3",
                "channel": "alpha",
                "channel_title": "Alpha",
                "timestamp": _iso(),
                "link": "https://example.com/alpha/3",
                "text": "Fed watches CPI as Treasury yields rise",
            },
            {
                "id": "alpha/2",
                "channel": "alpha",
                "channel_title": "Alpha",
                "timestamp": _iso(),
                "link": "https://example.com/alpha/2",
                "text": "SPY reaches a fresh session high",
            },
            {
                "id": "beta/1",
                "channel": "beta",
                "channel_title": "Beta",
                "timestamp": _iso(),
                "link": "https://example.com/beta/1",
                "text": "Local company opens a new office",
            },
        ],
    }
    page.route("**/api/news", lambda route: _fulfill_json(route, payload))
    _refresh_news(page)
    page.locator("#news-toggle").click()

    rows = page.locator("#news-list .news-item")
    expect(rows).to_have_count(4)
    expect(page.locator("#news-result-count")).to_have_text("4/5")
    expect(rows.filter(has_text="BTC jumps")).to_have_count(1)

    search = page.locator("#news-search")
    search.fill("inflows")
    expect(rows).to_have_count(1)
    expect(page.locator("#news-result-count")).to_have_text("1/5")
    search.fill("")

    page.locator('button[data-news-filter="macro"]').click()
    expect(rows).to_have_count(1)
    expect(rows).to_contain_text("Fed watches CPI")

    page.locator('button[data-news-filter="universe"]').click()
    expect(rows).to_have_count(2)
    expect(rows.filter(has_text="BTC")).to_have_count(1)
    expect(rows.filter(has_text="SPY")).to_have_count(1)
    focus_filter = page.locator('button[data-news-filter="focus"]')
    expect(focus_filter).to_be_disabled()

    page.locator("#news-close").click()
    page.locator('.benchmark-card[data-symbol="SPY"]').click()
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    page.locator("#modal-close").click()

    focus_chip = page.locator("#focus-chip")
    expect(focus_chip).to_be_visible()
    expect(focus_chip).to_have_text("FocusSPY")
    assert "focus=SPY" in page.url
    assert "chart=" not in page.url

    focus_chip.click()
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    page.locator("#modal-close").click()
    page.locator("#news-toggle").click()
    expect(focus_filter).to_be_enabled()
    focus_filter.click()
    expect(rows).to_have_count(1)
    expect(rows).to_contain_text("SPY reaches")

    page.locator("#news-close").click()
    page.reload(wait_until="domcontentloaded")
    expect(page.locator("#focus-chip")).to_be_visible()
    expect(page.locator("#focus-chip")).to_contain_text("SPY")


def test_news_semantic_map_tiles_and_cluster_drilldown(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)
    feed_items = [
        {
            "id": "alpha/1",
            "channel": "alpha",
            "channel_title": "Alpha",
            "timestamp": "2026-08-20T12:00:00+00:00",
            "link": "https://example.com/alpha/1",
            "text": "Fed cuts interest rates by 25bp",
        },
        {
            "id": "beta/1",
            "channel": "beta",
            "channel_title": "Beta",
            "timestamp": "2026-08-20T12:01:00+00:00",
            "link": "https://example.com/beta/1",
            "text": "Fed cuts interest rates by 25bp",
        },
        {
            "id": "alpha/2",
            "channel": "alpha",
            "channel_title": "Alpha",
            "timestamp": "2026-08-20T12:02:00+00:00",
            "link": "https://example.com/alpha/2",
            "text": "Nvidia reports record quarterly revenue",
        },
        {
            "id": "beta/2",
            "channel": "beta",
            "channel_title": "Beta",
            "timestamp": "2026-08-20T12:01:30+00:00",
            "link": "https://example.com/beta/2",
            "text": "Treasury yields move after auction",
        },
    ]
    feed_payload = {
        "updated_at": _iso(),
        "failed_channels": [],
        "channels": ["alpha", "beta"],
        "items": feed_items,
    }
    map_payload = {
        "generated_at": _iso(),
        "singletons": 1,
        "clusters": [
            {
                "id": "abcdef012345",
                "label": "FED / Cuts",
                "item_ids": ["alpha/1", "beta/1"],
                "count": 100,
                "channels": 2,
                "first_seen": "2026-08-20T12:00:00+00:00",
                "latest_seen": "2026-08-20T12:01:00+00:00",
                "sample": "Fed cuts interest rates by 25bp",
            },
            {
                "id": "fedcba654321",
                "label": "Treasury / Yields",
                "item_ids": ["beta/2"],
                "count": 10,
                "channels": 1,
                "first_seen": "2026-08-20T12:01:30+00:00",
                "latest_seen": "2026-08-20T12:01:30+00:00",
                "sample": "Treasury yields move after auction",
            },
            {
                "id": "123456abcdef",
                "label": "Nvidia Reports Record Quarterly Revenue",
                "item_ids": ["alpha/2"],
                "count": 1,
                "channels": 1,
                "first_seen": "2026-08-20T12:02:00+00:00",
                "latest_seen": "2026-08-20T12:02:00+00:00",
                "sample": "Nvidia reports record quarterly revenue",
            },
        ],
    }
    page.route("**/api/news", lambda route: _fulfill_json(route, feed_payload))
    page.route("**/api/news/map", lambda route: _fulfill_json(route, map_payload))
    _refresh_news(page)
    page.locator("#news-toggle").click()
    page.locator('button[data-news-view="map"]').click()

    tiles = page.locator(".news-map-tile")
    expect(page.locator("#news-map-modal")).to_be_visible()
    expect(tiles).to_have_count(3)
    expect(tiles.filter(has_text="FED / Cuts")).to_have_count(1)
    expect(tiles.filter(has_text="FED / Cuts")).to_contain_text("100 stories")
    # The modal is fullscreen: tiles must be large enough to click comfortably.
    first_tile = tiles.filter(has_text="FED / Cuts").first
    box = first_tile.bounding_box()
    assert box is not None
    assert box["width"] >= 200 and box["height"] >= 80
    singleton_tile = tiles.filter(has_text="Nvidia Reports Record Quarterly Revenue").first
    singleton_box = singleton_tile.bounding_box()
    assert singleton_box is not None
    area_ratio = (box["width"] * box["height"]) / (
        singleton_box["width"] * singleton_box["height"]
    )
    assert area_ratio == pytest.approx(math.log1p(100) / math.log1p(1), rel=0.02)

    first_tile.click()
    expect(page.locator("#news-cluster-title")).to_have_text("FED / Cuts")
    expect(page.locator(".news-map-story")).to_have_count(2)
    expect(page.locator(".news-map-story").nth(0)).to_have_attribute(
        "href", "https://example.com/alpha/1"
    )
    page.locator("#news-cluster-close").click()
    expect(page.locator("#news-cluster-panel")).to_be_hidden()

    # Both Tab directions stay in the shared modal lifecycle.
    close = page.locator("#news-map-close")
    close.focus()
    page.keyboard.press("Shift+Tab")
    expect(tiles.last).to_be_focused()
    page.keyboard.press("Tab")
    expect(close).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator("#news-map-modal")).to_be_hidden()
    trigger = page.locator('button[data-news-view="map"]')
    expect(trigger).to_be_focused()
    expect(page.locator("#news-list")).to_be_visible()
    trigger.click()
    expect(close).to_be_focused()
    close.click()
    expect(page.locator("#news-map-modal")).to_be_hidden()
    expect(trigger).to_be_focused()


def test_news_refresh_keeps_reading_position_when_items_prepend(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)

    def news_payload(extra: int) -> dict[str, Any]:
        posts = [
            {
                "id": f"qa_channel/{200 - index}",
                "channel": "qa_channel",
                "channel_title": "QA Channel",
                "text": f"Post number {200 - index} with enough text to give every row height.",
                "timestamp": _iso(),
                "link": f"https://t.me/qa_channel/{200 - index}",
            }
            for index in range(-extra, 24)
        ]
        return {"status": "ok", "channels": ["qa_channel"], "items": posts, "updated_at": _iso()}

    state = {"extra": 0}
    page.route(
        "**/api/news",
        lambda route: _fulfill_json(route, news_payload(state["extra"])),
    )
    page.locator("#news-toggle").click()
    _refresh_news(page)
    expect(page.locator("#news-list .news-item")).to_have_count(24)

    # Read something below the fold, then let three new posts land.
    anchored = page.evaluate(
        """() => {
          const list = document.querySelector('#news-list');
          const target = list.querySelectorAll('.news-item')[6];
          list.scrollTop = target.getBoundingClientRect().top
            - list.getBoundingClientRect().top + list.scrollTop;
          const offset = target.getBoundingClientRect().top - list.getBoundingClientRect().top;
          return { id: target.dataset.newsId, offset };
        }"""
    )
    state["extra"] = 3
    _refresh_news(page)
    expect(page.locator("#news-list .news-item")).to_have_count(27)

    after = page.evaluate(
        f"""() => {{
          const list = document.querySelector('#news-list');
          const item = list.querySelector('[data-news-id="{anchored["id"]}"]');
          return item.getBoundingClientRect().top - list.getBoundingClientRect().top;
        }}"""
    )
    # The item under the reader's eyes must not move when posts prepend.
    assert abs(after - anchored["offset"]) <= 2


def test_daily_board_rebuild_preserves_page_scroll(page: Page, base_url: str) -> None:
    page.set_viewport_size({"width": 1440, "height": 700})
    _goto_board(page, base_url)
    expect(page.locator("#daily-view")).to_be_visible()
    expect(page.locator("#daily-board .regime-call-value")).to_have_text("RISK-ON / BROAD")

    before = page.evaluate(
        """() => {
          const scroller = document.scrollingElement;
          scroller.scrollTop = 400;
          window.__dailyPanelsBeforeRefresh = Array.from(
            document.querySelectorAll('#daily-board [data-panel]')
          );
          return scroller.scrollTop;
        }"""
    )
    assert before > 0

    # A new public quote tick with unchanged panel data must keep every node
    # and the reader's actual page position, without touching module state.
    updated = json.loads(json.dumps(BOARD_PAYLOAD))
    updated["overview"]["as_of"] = _iso(1)
    _emit_board_quotes(page, updated)
    unchanged = page.evaluate(
        """() => ({
          scroll: document.scrollingElement.scrollTop,
          panelsKept: window.__dailyPanelsBeforeRefresh.every(panel =>
            document.querySelector(
              '#daily-board [data-panel="' + panel.dataset.panel + '"]'
            ) === panel
          ),
        })"""
    )
    assert unchanged == {"scroll": before, "panelsKept": True}

    # A subsequent tick changes the visible regime while unrelated panels
    # keep their DOM identity and scrolling remains undisturbed.
    updated["overview"]["as_of"] = _iso(2)
    updated["overview"]["regime"]["label"] = "SMOKE-REGIME"
    _emit_board_quotes(page, updated)
    expect(page.locator("#daily-board .regime-call-value")).to_have_text("SMOKE-REGIME")
    changed = page.evaluate(
        """() => ({
          scroll: document.scrollingElement.scrollTop,
          unaffectedPanelsKept: window.__dailyPanelsBeforeRefresh
            .filter(panel => panel.dataset.panel !== 'regime')
            .every(panel => document.querySelector(
              '#daily-board [data-panel="' + panel.dataset.panel + '"]'
            ) === panel),
        })"""
    )
    assert changed == {"scroll": before, "unaffectedPanelsKept": True}


@pytest.mark.parametrize("selector", [".fringe-scroll"])
def test_daily_board_inner_panels_chain_upward_wheel_to_page(
    page: Page, base_url: str, selector: str
) -> None:
    _goto_board(page, base_url)
    expect(page.locator("#daily-view")).to_be_visible()

    page.evaluate("() => window.scrollTo(0, document.scrollingElement.scrollHeight)")
    target = page.locator(f"#daily-board {selector}")
    target.hover()
    before = page.evaluate("() => window.scrollY")
    page.mouse.wheel(0, -300)
    page.wait_for_timeout(100)

    assert page.evaluate("() => window.scrollY") < before


def test_tape_deep_link_restores_crypto_chart_when_tape_row_exists(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url, f"#view=markets&cat=crypto&chart={TAPE_SYMBOL}")
    expect(page.locator("#markets-view")).to_be_visible()

    tape_row = page.locator(f'#crypto-tape .asset-row[data-symbol="{TAPE_SYMBOL}"]')
    try:
        expect(tape_row).to_be_visible(timeout=3_000)
    except AssertionError:
        pytest.skip(f"crypto tape row {TAPE_SYMBOL} is not available in this run")

    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    expect(page.locator("#chart-title")).to_have_text(TAPE_SYMBOL)
    _expect_chart_canvas_content(page)


def test_editor_failed_save_preserves_typed_asset_fields(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)

    page.locator("#editor-open").click()
    expect(page.locator("#editor-modal")).to_have_attribute("aria-hidden", "false")
    page.locator("#asset-group option").nth(0).wait_for(state="attached")

    symbol = "NO_SUCH_SMOKE_SYMBOL"
    name = "Typed Smoke Name"
    page.locator("#asset-group").select_option("QA_EQUITY")
    page.locator("#asset-symbol").fill(symbol)
    page.locator("#asset-name").fill(name)
    page.locator('#asset-form button[type="submit"]').click()

    expect(page.locator("#editor-status")).to_contain_text("Symbol not recognized")
    expect(page.locator("#asset-symbol")).to_have_value(symbol)
    expect(page.locator("#asset-name")).to_have_value(name)

    page.locator("#editor-close").click()
    expect(page.locator("#editor-modal")).to_have_attribute("aria-hidden", "true")


def test_editor_successful_mutations_reset_saved_fields(page: Page, base_url: str) -> None:
    config = json.loads(json.dumps(WATCHLIST_PAYLOAD))

    def groups(route: Any) -> None:
        if route.request.method == "POST":
            name = route.request.post_data_json["name"]
            config["groups"].append({"name": name, "category": "tradfi", "assets": []})
        _fulfill_json(route, config)

    def assets(route: Any) -> None:
        asset = route.request.post_data_json
        next(group for group in config["groups"] if group["name"] == "QA_EQUITY")[
            "assets"
        ].append(asset)
        _fulfill_json(route, config)

    page.route("**/api/groups", groups)
    page.route("**/api/groups/*/assets", assets)
    _goto_board(page, base_url)
    page.locator("#editor-open").click()
    expect(page.locator("#editor-list .editor-group").first).to_be_visible()
    expect(page.locator("#editor-status")).to_have_text("")
    page.locator("#group-name").fill("Saved group")
    page.locator('#group-form button[type="submit"]').click()
    expect(page.locator("#group-name")).to_have_value("")
    expect(page.locator("#editor-list")).to_contain_text("Saved group")
    page.locator("#asset-group").select_option("QA_EQUITY")
    page.locator("#asset-symbol").fill("NVDA")
    page.locator("#asset-exchange").fill("NASDAQ")
    page.locator("#asset-name").fill("Saved asset")
    page.locator('#asset-form button[type="submit"]').click()
    expect(page.locator("#asset-symbol")).to_have_value("")
    expect(page.locator("#asset-exchange")).to_have_value("")
    expect(page.locator("#asset-name")).to_have_value("")
    expect(page.locator("#editor-list")).to_contain_text("NVDA")
    expect(page.locator("#editor-status")).not_to_contain_text("not saved")


def test_cached_first_paint_and_socket_open_do_not_claim_fresh_quotes(
    page: Page, base_url: str
) -> None:
    cached = json.loads(json.dumps(BOARD_PAYLOAD))
    page.add_init_script(
        "localStorage.setItem('board-cache-v1', JSON.stringify({"
        f"at: Date.now(), payload: {json.dumps(cached)}"
        "}));"
    )
    # Hold HTTP so only the saved board can paint before a real stream frame.
    page.route("**/api/quotes", lambda route: None)
    _goto_board(page, base_url)
    expect(page.locator("#daily-board .benchmark-card").first).to_be_visible()
    expect(page.locator("#live-badge")).to_have_attribute("data-freshness", "cached")
    page.evaluate(
        """() => {
          const socket = window.__lastQuietWebSocket;
          socket.readyState = WebSocket.OPEN;
          socket.emit("open");
        }"""
    )
    expect(page.locator("#connection-state")).to_have_attribute("data-transport", "live")
    expect(page.locator("#live-badge")).to_have_attribute("data-freshness", "cached")
    expect(page.locator("#status-strip")).to_be_visible()

    stale = json.loads(json.dumps(BOARD_PAYLOAD))
    for group in stale["groups"]:
        for asset in group["assets"]:
            asset["quote"]["is_stale"] = True
    _emit_board_quotes(page, stale)
    expect(page.locator("#live-badge")).to_have_attribute("data-freshness", "stale")
    page.evaluate(
        """() => window.__lastQuietWebSocket.emit("message", {
          data: JSON.stringify({ type: "heartbeat" }),
        })"""
    )
    expect(page.locator("#live-badge")).to_have_attribute("data-freshness", "stale")
    expect(page.locator("#status-strip")).to_be_visible()

    fresh = json.loads(json.dumps(BOARD_PAYLOAD))
    timestamp = datetime.now(UTC).isoformat()
    for group in fresh["groups"]:
        for asset in group["assets"]:
            asset["quote"]["timestamp"] = timestamp
    _emit_board_quotes(page, fresh)
    expect(page.locator("#live-badge")).to_have_attribute("data-freshness", "fresh")
    expect(page.locator("#status-strip")).to_be_hidden()
    # The computation stamp remains old; the displayed quote update is not
    # the unchanged board timestamp.
    expected_time = page.evaluate(
        """(stamp) => new Date(stamp).toLocaleTimeString([], {
          timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", second: "2-digit",
        })""",
        timestamp,
    )
    expect(page.locator("#live-freshness")).to_contain_text(expected_time)


def test_repeated_quote_moves_restart_cell_flash(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    page.locator("#markets-tab").click()
    cell = page.locator('#board .asset-row[data-symbol="SPY"] .last-cell')
    for last in (633.0, 634.0):
        updated = json.loads(json.dumps(BOARD_PAYLOAD))
        updated["groups"][0]["assets"][0]["quote"] = _quote("SPY", last, 625.0)
        _emit_board_quotes(page, updated)
        expect(cell).to_have_class(re.compile(r"\bflash-up\b"))
    expect(cell).not_to_have_class(re.compile(r"\bflash-(up|down)\b"))
    expect(cell).to_have_text("634.00")


def test_visible_zombie_websocket_triggers_poll_and_close(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    page.evaluate(
        """() => {
          const socket = window.__lastQuietWebSocket;
          socket.readyState = WebSocket.OPEN;
          socket.emit("open");
          const realNow = Date.now;
          Date.now = () => realNow() + 31000;
          document.dispatchEvent(new Event("visibilitychange"));
          Date.now = realNow;
        }"""
    )
    page.wait_for_function("window.__lastQuietWebSocket.readyState === WebSocket.CLOSED")
    expect(page.locator("#feed-mode")).to_have_text("Poll 10s")
    # Zombie detection resumes an HTTP quote request rather than waiting for
    # a dead socket; the resulting board remains usable.
    expect(page.locator("#daily-board .benchmark-card").first).to_be_visible()


def test_reports_modal_lists_reports_and_renders_escaped_markdown_reader(
    page: Page, base_url: str
) -> None:
    _goto_board(page, base_url)

    page.locator("#reports-open").click()
    expect(page.locator("#reports-modal")).to_have_attribute("aria-hidden", "false")

    cards = page.locator("#reports-list .report-card")
    expect(cards).to_have_count(3)
    expect(page.locator("#reports-list .reports-date")).to_have_count(2)
    expect(page.locator("#reports-list .reports-date").first).to_contain_text("Jul 9, 2026")
    expect(cards.first).to_contain_text("Hermes Daily Flows")
    expect(cards.first).to_contain_text("Position sizing check")
    # Exact landing time: created_at 14:00Z renders 16:00 CEST; same display
    # day as the report date, so no day prefix.
    expect(cards.first.locator(".report-stamp")).to_have_text("16:00")
    expect(cards.first.locator(".report-stamp")).to_have_attribute(
        "title", "Landed 2026-07-09 04:00:00 PM CEST"
    )
    # Back button belongs to the reader; in list view it stays hidden.
    expect(page.locator("#reports-back")).to_be_hidden()

    cards.first.click()
    expect(page.locator("#reports-list")).to_be_hidden()
    reader = page.locator("#report-reader")
    expect(reader).to_be_visible()
    body = reader.locator(".report-body")
    expect(reader.locator(".report-head h2")).to_be_focused()
    expect(reader.locator(".report-head p")).to_have_text(
        "Thu, Jul 9, 2026 · hermes-daily-flows · landed 2026-07-09 04:00:00 PM CEST"
    )
    expect(body.locator("h2")).to_have_text("Flow Summary")
    expect(body.locator("table th").first).to_have_text("Asset")
    expect(body.locator("table td").first).to_have_text("ZEC")
    expect(body.locator("strong").first).to_have_text("oversized")
    # YAML frontmatter never reaches the reader.
    expect(body).not_to_contain_text("frontmatter-must-not-render")
    # Raw HTML in a report body must be escaped: visible as text, never a live element.
    expect(body).to_contain_text("<script>alert(1)</script>")
    expect(body.locator("script")).to_have_count(0)
    # Hard-wrapped list items keep their indented continuation inside the same <li>,
    # never spilling into a paragraph after the list.
    wrapped_bullet = "Funding across majors normalized under twelve percent."
    expect(body.locator("li").filter(has_text=wrapped_bullet)).to_have_count(1)
    expect(body.locator("p").filter(has_text="normalized under twelve percent")).to_have_count(0)
    wrapped_ordered = "Rotate stale hedges toward liquid perps."
    expect(body.locator("ol li").filter(has_text=wrapped_ordered)).to_have_count(1)
    expect(body.locator("p").filter(has_text="toward liquid perps")).to_have_count(0)
    # Hard-wrapped paragraph lines are soft breaks: one flowing <p>, no forced <br>.
    flowed = body.locator("p").filter(has_text="two-sided across assets with funding normalizing")
    expect(flowed).to_have_count(1)
    expect(flowed.locator("br")).to_have_count(0)
    # A trailing double space is a Markdown hard break and keeps its <br>.
    expect(body.locator("p").filter(has_text="Hard break stays").locator("br")).to_have_count(1)
    # Indented bullets nest as a sublist inside the parent <li>.
    parent_item = body.locator("ul > li").filter(has_text="Integration tools")
    expect(parent_item.locator("ul > li")).to_have_count(2)
    expect(parent_item.locator("ul > li").first).to_have_text("Valetudo firmware")
    # ~~text~~ renders as <del>, ![[embeds]]/[[Target|Alias]] collapse to plain text.
    expect(body.locator("del")).to_have_text("stale claim")
    expect(body).to_contain_text("chart alias and Chart Note")
    expect(body).not_to_contain_text("[[")
    # Bare source URLs autolink; the wrapping paren stays outside the anchor.
    autolink = body.locator('a[href="https://example.com/oil-prices-jump"]')
    expect(autolink).to_have_text("https://example.com/oil-prices-jump")
    expect(autolink).to_have_attribute("target", "_blank")
    expect(body.locator("p").filter(has_text="Sources: Al Jazeera")).to_contain_text(
        "(https://example.com/oil-prices-jump)"
    )
    # ```chart fences render as inline SVG figures: the bar chart colors by
    # sign, the two-series line chart draws a legend with last values, the
    # malformed spec falls back to a plain code block, and language fences
    # stay untouched code.
    charts = body.locator(".report-chart")
    expect(charts).to_have_count(3)
    bar_chart = charts.first
    expect(bar_chart.locator("figcaption")).to_have_text("Crypto ETF flows, $M")
    expect(bar_chart.locator("rect.chart-bar")).to_have_count(5)
    expect(bar_chart.locator("rect.chart-bar.negative")).to_have_count(2)
    expect(bar_chart.locator("text").filter(has_text="Mon")).to_have_count(1)
    # The bar legend swatch takes the latest bar's sign color, like the bar.
    swatch_matches_bar = bar_chart.evaluate(
        """figure => {
          const swatch = figure.querySelector('.report-chart-legend .viz-swatch');
          const bars = figure.querySelectorAll('rect.chart-bar');
          return getComputedStyle(swatch).backgroundColor
            === getComputedStyle(bars[bars.length - 1]).fill;
        }"""
    )
    assert swatch_matches_bar
    line_chart = charts.nth(1)
    expect(line_chart.locator("path.chart-line")).to_have_count(2)
    legend = line_chart.locator(".report-chart-legend span")
    expect(legend).to_have_count(2)
    expect(legend.first).to_have_text("SPY 2 %")
    expect(legend.nth(1)).to_have_text("QQQ 2.6 %")
    expect(body.locator("pre code").filter(has_text="not, numbers, at, all")).to_have_count(1)
    # Fractional ticks land exactly on zero: a zero gridline, never a "-0" label.
    drift_chart = charts.nth(2)
    expect(drift_chart.locator("line.viz-zero")).to_have_count(1)
    negative_zero = re.compile(r"^-0$")
    expect(drift_chart.locator("text.viz-axis").filter(has_text=negative_zero)).to_have_count(0)
    expect(
        body.locator("pre code").filter(has_text="fence with language stays code")
    ).to_have_count(1)

    # Cross-report hash links navigate the reader in place: no reload, no new
    # tab, back button still returns to the list.
    body.locator('a[href="#report=6"]').click()
    expect(reader.locator(".report-head h2")).to_have_text("Levels Watch")
    expect(reader.locator(".report-body h2")).to_have_text("Levels")

    page.locator("#reports-back").click()
    expect(cards.first).to_be_focused()
    expect(page.locator("#report-reader")).to_be_hidden()
    expect(page.locator("#reports-back")).to_be_hidden()
    expect(page.locator("#reports-list .report-card")).to_have_count(3)


def test_report_deep_link_opens_reader_on_boot(page: Page, base_url: str) -> None:
    _stub_board_apis(page)
    page.goto(f"{base_url}/?deep=1#report=6", wait_until="domcontentloaded")
    expect(page.locator("#reports-modal")).to_have_attribute("aria-hidden", "false")
    reader = page.locator("#report-reader")
    expect(reader).to_be_visible()
    expect(reader.locator(".report-head h2")).to_have_text("Levels Watch")
    # Back still reaches the full list.
    page.locator("#reports-back").click()
    expect(page.locator("#reports-list .report-card")).to_have_count(3)


def test_report_reader_pushes_history_and_browser_back_restores_library(
    page: Page, base_url: str
) -> None:
    _goto_board(page, base_url)
    page.locator("#reports-open").click()
    page.locator("#reports-list .report-card").first.click()
    expect(page.locator("#report-reader .report-head h2")).to_have_text("Hermes Daily Flows")
    expect(page).to_have_url(re.compile(r"#report=7$"))

    page.go_back()

    expect(page.locator("#report-reader")).to_be_hidden()
    expect(page.locator("#reports-list")).to_be_visible()
    expect(page.locator("#reports-list .report-card")).to_have_count(3)
    expect(page).not_to_have_url(re.compile(r"[?&#]report="))


def test_report_library_filters_and_pages_the_archive(page: Page, base_url: str) -> None:
    _goto_board(page, base_url)
    page.locator("#reports-open").click()

    # Facet chips: All + one per distinct slug, All active by default.
    chips = page.locator("#reports-list .report-filter")
    expect(chips).to_have_count(3)
    expect(chips.first).to_have_text("All")
    expect(chips.first).to_have_class(re.compile("active"))
    expect(page.locator("#reports-list .report-card")).to_have_count(3)

    # Paging: the archive holds one older page; loading it appends and the
    # button disappears once exhausted.
    load_more = page.locator("#reports-load-more")
    expect(load_more).to_be_visible()
    load_more.click()
    expect(page.locator("#reports-list .report-card")).to_have_count(4)
    expect(page.locator("#reports-list .report-card").nth(3)).to_contain_text("Archive flows")
    expect(page.locator("#reports-load-more")).to_have_count(0)

    # Facet filter narrows to one brief's history and stays on one page.
    page.locator('#reports-list .report-filter[data-slug="levels-watch"]').click()
    expect(page.locator("#reports-list .report-card")).to_have_count(1)
    expect(page.locator("#reports-list .report-card").first).to_contain_text("Levels Watch")
    expect(page.locator('#reports-list .report-filter[data-slug="levels-watch"]')).to_have_class(
        re.compile("active")
    )
    expect(page.locator("#reports-load-more")).to_have_count(0)

    # Back to the full archive.
    page.locator('#reports-list .report-filter[data-slug=""]').click()
    expect(page.locator("#reports-list .report-card")).to_have_count(3)
    expect(page.locator("#reports-load-more")).to_be_visible()


@pytest.mark.parametrize(
    ("width", "height"),
    [(390, 844), (768, 900), (800, 900), (1440, 1100)],
)
def test_viewport_portals_and_modals_never_expand_the_document(
    page: Page,
    base_url: str,
    width: int,
    height: int,
) -> None:
    page.set_viewport_size({"width": width, "height": height})
    _goto_board(page, base_url)

    help_button = page.locator(".help-tip").first
    help_button.focus()
    tooltip = page.get_by_role("tooltip")
    expect(tooltip).to_be_visible()
    expect(help_button).to_have_attribute("aria-describedby", "help-tooltip")
    tooltip_box = tooltip.bounding_box()
    assert tooltip_box is not None
    assert tooltip_box["x"] >= 0
    assert tooltip_box["x"] + tooltip_box["width"] <= width
    assert tooltip_box["y"] >= 0
    assert tooltip_box["y"] + tooltip_box["height"] <= height
    assert page.evaluate("() => document.documentElement.scrollWidth") == width

    page.keyboard.press("Escape")
    expect(tooltip).to_be_hidden()
    expect(help_button).not_to_have_attribute("aria-describedby", "help-tooltip")

    page.locator("#news-toggle").click()
    expect(page.locator("#news-close")).to_be_focused()
    assert page.evaluate("() => document.documentElement.scrollWidth") == width
    header_box = page.locator(".app-header").bounding_box()
    assert header_box is not None
    assert header_box["x"] >= 0
    assert header_box["x"] + header_box["width"] <= width
    page.keyboard.press("Escape")

    page.locator("#editor-open").click()
    shell_box = page.locator(".editor-shell").bounding_box()
    modal_header_box = page.locator("#editor-modal .modal-header").bounding_box()
    assert shell_box is not None
    assert modal_header_box is not None
    assert abs(modal_header_box["y"] - shell_box["y"]) <= 2
    assert shell_box["x"] >= 0
    assert shell_box["x"] + shell_box["width"] <= width
    assert page.evaluate("() => document.documentElement.scrollWidth") == width
    page.locator("#editor-close").click()

    page.locator("#markets-tab").click()
    page.locator("#market-map-toggle").click()
    expect(page.locator("#market-map-legend")).to_be_visible()
    assert page.evaluate("() => document.documentElement.scrollWidth") == width


def test_tablet_market_toolbar_and_category_group_fit_viewport(
    page: Page,
    base_url: str,
) -> None:
    page.set_viewport_size({"width": 800, "height": 900})
    _goto_board(page, base_url)
    page.locator("#markets-tab").click()

    category_group = page.get_by_role("group", name="Market category")
    expect(category_group).to_be_visible()
    crypto = category_group.get_by_role("button", name="Crypto")
    crypto.click()
    expect(crypto).to_have_attribute("aria-pressed", "true")
    expect(category_group.get_by_role("button", name="TradFi")).to_have_attribute(
        "aria-pressed", "false"
    )
    expect(page.get_by_role("button", name="Refresh market data")).to_be_visible()

    tools_box = page.locator("#markets-view .market-tools").bounding_box()
    filter_box = page.locator("#market-filter-status").bounding_box()
    assert tools_box is not None
    assert filter_box is not None
    assert tools_box["x"] >= 0
    assert tools_box["x"] + tools_box["width"] <= 800
    assert filter_box["x"] + filter_box["width"] <= 800
    assert page.evaluate("() => document.documentElement.scrollWidth") == 800


def test_mobile_fringe_cards_prioritize_full_thesis_and_touch_targets(
    page: Page,
    base_url: str,
) -> None:
    page.set_viewport_size({"width": 390, "height": 844})
    _goto_board(page, base_url)

    thesis = page.locator(".fringe-row").first.locator(".fringe-thesis")
    thesis_box = thesis.bounding_box()
    assert thesis_box is not None
    assert thesis_box["width"] >= 220
    assert thesis.evaluate("(node) => getComputedStyle(node).whiteSpace") == "normal"
    expect(thesis).to_have_text("Miner with HPC optionality; base building above 8.")
    expect(page.locator(".fringe-row").first.locator(".fringe-entry")).to_be_hidden()
    expect(page.locator(".fringe-row").first.locator(".fringe-last")).to_be_hidden()

    page.locator("#markets-tab").click()
    category_buttons = page.locator("#markets-view .category-tabs button")
    for index in range(category_buttons.count()):
        box = category_buttons.nth(index).bounding_box()
        assert box is not None
        assert box["height"] >= 44
    for control_id in (
        "theme-toggle",
        "news-toggle",
        "reports-open",
        "refresh-button",
        "editor-open",
    ):
        box = page.locator(f"#{control_id}").bounding_box()
        assert box is not None
        assert box["width"] >= 44
        assert box["height"] >= 44
    assert page.evaluate("() => document.documentElement.scrollWidth") == 390


def test_benchmark_table_renders_one_actionable_row_per_symbol(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)
    table = page.locator("#daily-board .benchmark-table")
    expect(table).to_have_count(1)
    expect(table.locator("thead th")).to_have_count(6)
    rows = table.locator("tbody tr.benchmark-card")
    expect(rows).to_have_count(2)
    expect(rows.nth(0).locator("td")).to_have_count(6)
    # Rows stay keyboard-activatable chart openers, and numeric columns keep
    # the mono right-aligned layout the table replaced the card wall for.
    expect(rows.nth(0)).to_have_attribute("role", "button")
    expect(rows.nth(0)).to_have_attribute("tabindex", "0")
    alignments = table.evaluate(
        """table => Array.from(table.querySelectorAll('tbody tr:first-child td.num'))
          .map(cell => getComputedStyle(cell).textAlign)"""
    )
    assert alignments and set(alignments) == {"right"}


def _goto_board(page: Page, base_url: str, fragment: str = "") -> None:
    page.goto(f"{base_url.rstrip('/')}/{fragment}", wait_until="domcontentloaded")
    expect(page.locator("#status-copy")).to_contain_text("Quoted", timeout=10_000)


def _expect_line_fills_chart(chart: Locator) -> None:
    """The data line spans a real share of the plot, so the y-domain follows
    the data instead of stretching down to 0."""
    expect(chart.locator("path.viz-line")).to_have_count(1)
    share = chart.evaluate(
        "chart => chart.querySelector('path.viz-line').getBBox().height / chart.clientHeight"
    )
    assert share > 0.25


def _expect_chart_canvas_content(page: Page) -> None:
    page.wait_for_function(
        """
        () => Array.from(document.querySelectorAll('#chart canvas')).some((canvas) => {
          if (canvas.width < 50 || canvas.height < 50) return false;
          const context = canvas.getContext('2d');
          if (!context) return false;
          const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
          for (let index = 3; index < data.length; index += 4) {
            if (data[index] !== 0) return true;
          }
          return false;
        })
        """,
        timeout=10_000,
    )


def _wait_for_visible_market_row(page: Page) -> None:
    page.wait_for_function(
        """
        () => Array.from(document.querySelectorAll('#markets-view .asset-row')).some((row) => {
          const style = window.getComputedStyle(row);
          const rect = row.getBoundingClientRect();
          return style.visibility !== 'hidden'
            && style.display !== 'none'
            && rect.width > 0
            && rect.height > 0;
        })
        """,
        timeout=10_000,
    )


def _visible_market_row_count(page: Page) -> int:
    return cast(
        int,
        page.locator("#markets-view .asset-row").evaluate_all(
            """
        (rows) => rows.filter((row) => {
          const style = window.getComputedStyle(row);
          const rect = row.getBoundingClientRect();
          return style.visibility !== 'hidden'
            && style.display !== 'none'
            && rect.width > 0
            && rect.height > 0;
        }).length
        """
        ),
    )


def test_watch_tab_builds_persistent_interactive_chart_wall(page: Page, base_url: str) -> None:
    page.goto(f"{base_url}/#view=watch", wait_until="domcontentloaded")
    expect(page.locator("#watch-view")).to_be_visible()
    expect(page.locator("#watch-grid .empty-state")).to_be_visible()
    expect(page.locator(".watch-tile")).to_have_count(0)

    # Add two symbols; each tile builds a real lightweight-charts instance
    # (painted canvas, not the 300x150 default of an unrendered chart).
    for symbol in ("SPY", "BTC"):
        page.locator("#watch-add").fill(symbol)
        page.locator("#watch-add").press("Enter")
    tiles = page.locator(".watch-tile")
    expect(tiles).to_have_count(2)
    expect(tiles.first.locator("header strong")).to_have_text("SPY")
    expect(page.locator('[data-watch-symbol="SPY"] .watch-chart canvas').first).to_be_visible()
    painted = page.locator('[data-watch-symbol="SPY"] .watch-chart').evaluate(
        """(host) => Math.max(
            0, ...Array.from(host.querySelectorAll("canvas")).map((c) => c.width)
        )"""
    )
    assert painted > 310, f"chart canvas never painted (stuck at default: {painted})"

    # Duplicate additions do not change membership.
    page.locator("#watch-add").fill("SPY")
    page.locator("#watch-add").press("Enter")
    expect(page.locator("#watch-status")).to_contain_text("already on the grid")
    expect(tiles).to_have_count(2)

    # Interval flips rebuild tiles and persist. 15m deliberately requests one
    # trading day so fitContent opens at a useful intraday scale, not a week.
    history_urls: list[str] = []
    page.on(
        "request",
        lambda request: (
            history_urls.append(request.url) if "/api/history/" in request.url else None
        ),
    )
    for timeframe in ("15m", "1d"):
        page.locator(f'#watch-intervals button[data-interval="{timeframe}"]').click()
        expect(
            page.locator(f'#watch-intervals button[data-interval="{timeframe}"]')
        ).to_have_attribute("aria-pressed", "true")
        expect(page.locator(".watch-tile")).to_have_count(2)
        expect(page.locator('[data-watch-symbol="SPY"] .watch-chart canvas').first).to_be_visible()
        expect(page.locator(".watch-error")).to_have_count(0)
        if timeframe == "15m":
            assert any(
                parse_qs(urlparse(url).query).get("interval") == ["15m"]
                and parse_qs(urlparse(url).query).get("range") == ["1d"]
                for url in history_urls
            )

    # Symbols and timeframe survive a reload (localStorage), charts rebuild.
    page.goto(f"{base_url}/?wr=1#view=watch", wait_until="domcontentloaded")
    expect(page.locator(".watch-tile")).to_have_count(2)
    expect(page.locator('#watch-intervals button[data-interval="1d"]')).to_have_attribute(
        "aria-pressed", "true"
    )
    expect(page.locator('[data-watch-symbol="BTC"] .watch-chart canvas').first).to_be_visible()

    # Tile header opens the full chart modal; the header star toggles watch
    # membership from the Markets-side flow (row -> modal -> star).
    page.locator('[data-watch-symbol="SPY"] .watch-open').click()
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")
    star = page.locator("#chart-watch-toggle")
    expect(star).to_have_attribute("aria-pressed", "true")
    star.click()
    expect(star).to_have_attribute("aria-pressed", "false")
    page.keyboard.press("Escape")
    expect(page.locator(".watch-tile")).to_have_count(1)

    # Browse picker: sector chips toggle symbols in and reflect grid state.
    page.locator("#watch-browse").click()
    picker = page.locator("#watch-picker")
    expect(picker).to_be_visible()
    expect(picker.locator('.watch-pick[data-symbol="BTC"]')).to_have_attribute(
        "aria-pressed", "true"
    )
    picker.locator('.watch-pick[data-symbol="SPY"]').click()
    expect(page.locator(".watch-tile")).to_have_count(2)
    expect(picker.locator('.watch-pick[data-symbol="SPY"]')).to_have_attribute(
        "aria-pressed", "true"
    )

    # Tile remove still works and the grid drops back down.
    page.locator('[data-watch-symbol="SPY"] .watch-remove').click()
    expect(page.locator(".watch-tile")).to_have_count(1)


def test_watch_live_labels_preserve_chart_and_list_star_targets_list(
    page: Page, base_url: str
) -> None:
    page.goto(f"{base_url}/#view=watch", wait_until="domcontentloaded")
    for symbol in ("SPY", TAPE_SYMBOL):
        page.locator("#watch-add").fill(symbol)
        page.locator("#watch-add").press("Enter")
    host = page.locator('[data-watch-symbol="SPY"] .watch-chart')
    expect(host.locator("canvas").first).to_be_visible()
    host.evaluate("(host) => { window.__watchCanvas = host.querySelector('canvas'); }")
    updated = json.loads(json.dumps(BOARD_PAYLOAD))
    asset = updated["groups"][0]["assets"][0]
    assert asset["symbol"] == "SPY"
    asset["quote"] = _quote("SPY", 650.0, 625.0)
    updated["crypto_tape"][0]["last"] = 51.0
    updated["crypto_tape"][0]["change_pct"] = 6.25
    _emit_board_quotes(page, updated)
    label = page.locator('[data-watch-symbol="SPY"] .watch-quote')
    expect(label).to_contain_text("650.00")
    expect(label).to_contain_text("+4.00%")
    tape_label = page.locator(f'[data-watch-symbol="{TAPE_SYMBOL}"] .watch-quote')
    expect(tape_label).to_contain_text("51.00")
    expect(tape_label).to_contain_text("+6.25%")
    assert host.evaluate("(host) => host.querySelector('canvas') === window.__watchCanvas")

    # The grid already contains SPY; a new list does not. The modal's star
    # must describe, inspect and mutate only the current target.
    page.locator('#watch-mode button[data-mode="lists"]').click()
    page.locator("#watch-list-new").click()
    _dialog_prompt(page, "Focus list")
    page.locator("#markets-tab").click()
    page.locator('#board .asset-row[data-symbol="SPY"]').click()
    star = page.locator("#chart-watch-toggle")
    expect(star).to_have_attribute("aria-pressed", "false")
    expect(star).to_have_attribute("aria-label", re.compile(r'list "Focus list"'))
    star.click()
    expect(star).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    page.locator("#watch-tab").click()
    expect(page.locator('.watch-list-table tr[data-list-symbol="SPY"]')).to_be_visible()
    page.locator('.watch-list-open[data-symbol="SPY"]').click()
    expect(star).to_have_attribute("aria-pressed", "true")
    star.click()
    expect(star).to_have_attribute("aria-pressed", "false")
    page.keyboard.press("Escape")
    expect(page.locator(".watch-list-table tbody tr")).to_have_count(0)
    page.locator('#watch-mode button[data-mode="charts"]').click()
    expect(page.locator('[data-watch-symbol="SPY"]')).to_be_visible()


def test_watch_pending_chart_is_discarded_on_lists_switch(page: Page, base_url: str) -> None:
    pending: list[Any] = []
    page.route("**/api/history/**", lambda route: pending.append(route))
    page.goto(f"{base_url}/#view=watch", wait_until="domcontentloaded")
    with page.expect_request("**/api/history/SPY?**"):
        page.locator("#watch-add").fill("SPY")
        page.locator("#watch-add").press("Enter")
    # The library loads alongside history, so waiting for it does not require
    # releasing the delayed response. Function syntax also respects CSP.
    page.wait_for_function("() => Boolean(window.LightweightCharts)")
    page.evaluate(
        """() => {
          const createChart = window.LightweightCharts.createChart;
          window.__detachedWatchCreates = 0;
          window.LightweightCharts.createChart = (host, options) => {
            if (!host.isConnected) window.__detachedWatchCreates += 1;
            return createChart(host, options);
          };
        }"""
    )
    page.locator('#watch-mode button[data-mode="lists"]').click()
    expect(page.locator(".watch-tile")).to_have_count(0)
    with page.expect_response("**/api/history/SPY?**") as history_response:
        _fulfill_json(pending[0], _history_payload("SPY"))
    history_response.value.finished()
    # A frame barrier lets the response's promise/microtasks finish before
    # asserting that no removed host was handed to the real chart library.
    page.evaluate(
        "() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))"
    )
    assert page.evaluate("window.__detachedWatchCreates") == 0
    expect(page.locator("#watch-grid canvas")).to_have_count(0)
    page.unroute("**/api/history/**")
    page.locator('#watch-mode button[data-mode="charts"]').click()
    expect(page.locator('[data-watch-symbol="SPY"] .watch-chart canvas').first).to_be_visible()


def test_watch_grid_accepts_fiftieth_symbol_and_refuses_fifty_first(
    page: Page, base_url: str
) -> None:
    symbols = [f"QA{index}" for index in range(49)]
    page.add_init_script(
        f"localStorage.setItem('watch-symbols-v1', {json.dumps(json.dumps(symbols))});"
    )
    # Boundary behavior does not need fifty heavyweight chart canvases.
    page.route("**/api/history/**", lambda route: _fulfill_json(route, {"bars": []}))
    page.goto(f"{base_url}/#view=watch", wait_until="domcontentloaded")
    expect(page.locator(".watch-tile")).to_have_count(49)
    page.locator("#watch-add").fill("QA49")
    page.locator("#watch-add").press("Enter")
    expect(page.locator(".watch-tile")).to_have_count(50)
    page.locator("#watch-add").fill("QA50")
    page.locator("#watch-add").press("Enter")
    expect(page.locator(".watch-tile")).to_have_count(50)
    expect(page.locator('[data-watch-symbol="QA50"]')).to_have_count(0)
    expect(page.locator("#watch-status")).not_to_have_text("")
    page.locator('[data-watch-symbol="QA0"] .watch-remove').click()
    page.locator("#watch-add").press("Enter")
    expect(page.locator('[data-watch-symbol="QA50"]')).to_be_visible()
    expect(page.locator(".watch-tile")).to_have_count(50)


def _dialog_prompt(page: Page, value: str) -> None:
    """Drive the in-app board dialog: type into its input and submit."""
    expect(page.locator("#board-dialog")).to_have_attribute("aria-hidden", "false")
    page.locator("#board-dialog-input").fill(value)
    page.locator("#board-dialog-ok").click()
    expect(page.locator("#board-dialog")).to_have_attribute("aria-hidden", "true")


def test_watch_lists_mode_manages_named_screener_lists(page: Page, base_url: str) -> None:
    page.goto(f"{base_url}/#view=watch", wait_until="domcontentloaded")
    expect(page.locator("#watch-view")).to_be_visible()

    # Lists mode swaps the chart controls for list management.
    page.locator('#watch-mode button[data-mode="lists"]').click()
    expect(page.locator("#watch-intervals")).to_be_hidden()
    expect(page.locator("#watch-grid")).to_be_hidden()
    expect(page.locator("#watch-list-controls")).to_be_visible()
    expect(page.locator("#watch-list-board .empty-state")).to_contain_text("Create your first list")

    # Create a named list through the in-app dialog (not the browser prompt).
    page.locator("#watch-list-new").click()
    _dialog_prompt(page, "Crypto")
    expect(page.locator("#watch-list-tabs button")).to_have_count(1)
    expect(page.locator("#watch-list-tabs button.active")).to_contain_text("Crypto")

    # A board symbol rides the live payload; an off-board one uses the lookup.
    for symbol in ("SPY", "TSLA"):
        page.locator("#watch-add").fill(symbol)
        page.locator("#watch-add").press("Enter")
    rows = page.locator(".watch-list-table tbody tr")
    expect(rows).to_have_count(2)
    expect(rows.first.locator(".watch-list-open strong")).to_have_text("SPY")
    lookup_row = page.locator('.watch-list-table tr[data-list-symbol="TSLA"]')
    expect(lookup_row.locator("td.num").first).to_contain_text("100.00")
    expect(lookup_row.locator("td.num.positive").first).to_contain_text("+5.26%")
    expect(lookup_row.locator(".watch-list-type")).to_have_text("EQ")
    # Metric columns exist: volume is derived, funding/OI dashes for equities.
    expect(lookup_row.locator("td.num.dim").first).to_contain_text("$")
    expect(lookup_row.locator('td[title="Perp funding, hourly rate"]')).to_have_text("—")
    # Logos ride the same-origin proxy for both board and lookup symbols.
    expect(rows.first.locator("img.asset-logo")).to_have_attribute(
        "src", "/api/symbol-logo/SPY?kind=stock"
    )

    # Duplicates are refused with a status message naming the list.
    page.locator("#watch-add").fill("TSLA")
    page.locator("#watch-add").press("Enter")
    expect(page.locator("#watch-status")).to_contain_text('already in "Crypto"')
    expect(rows).to_have_count(2)

    # A second list starts empty; switching tabs swaps the table.
    page.locator("#watch-list-new").click()
    _dialog_prompt(page, "Stocks")
    expect(page.locator("#watch-list-tabs button")).to_have_count(2)
    expect(page.locator("#watch-list-board .empty-state")).to_contain_text('"Stocks" is empty')
    page.locator('#watch-list-tabs button:has-text("Crypto")').click()
    expect(page.locator(".watch-list-table tbody tr")).to_have_count(2)

    # Rename pre-fills the current name and updates the active tab label.
    page.locator("#watch-list-rename").click()
    expect(page.locator("#board-dialog-input")).to_have_value("Crypto")
    _dialog_prompt(page, "Perps")
    expect(page.locator("#watch-list-tabs button.active")).to_contain_text("Perps")

    # Escape cancels a dialog without touching the lists.
    page.locator("#watch-list-new").click()
    expect(page.locator("#board-dialog")).to_have_attribute("aria-hidden", "false")
    page.keyboard.press("Escape")
    expect(page.locator("#board-dialog")).to_have_attribute("aria-hidden", "true")
    expect(page.locator("#watch-list-tabs button")).to_have_count(2)

    # Row remove drops the symbol from the open list only.
    page.locator('.watch-list-table tr[data-list-symbol="SPY"] .watch-list-remove').click()
    expect(page.locator(".watch-list-table tbody tr")).to_have_count(1)

    # Mode, lists, and membership survive a reload (localStorage).
    page.goto(f"{base_url}/?wl=1#view=watch", wait_until="domcontentloaded")
    expect(page.locator('#watch-mode button[data-mode="lists"]')).to_have_attribute(
        "aria-pressed", "true"
    )
    expect(page.locator("#watch-list-tabs button")).to_have_count(2)
    expect(page.locator("#watch-list-tabs button.active")).to_contain_text("Perps")
    expect(page.locator(".watch-list-table tbody tr")).to_have_count(1)

    # Deleting the open list confirms in-app and falls back to the next list.
    page.locator("#watch-list-delete").click()
    expect(page.locator("#board-dialog-message")).to_contain_text("1 symbol will be removed")
    page.locator("#board-dialog-ok").click()
    expect(page.locator("#watch-list-tabs button")).to_have_count(1)
    expect(page.locator("#watch-list-tabs button.active")).to_contain_text("Stocks")

    # Charts mode is untouched by list membership.
    page.locator('#watch-mode button[data-mode="charts"]').click()
    expect(page.locator("#watch-grid .empty-state")).to_be_visible()
    expect(page.locator(".watch-tile")).to_have_count(0)


def test_watch_lists_are_private_per_browser_and_persist(browser: Browser, base_url: str) -> None:
    """Lists live in the visitor's own browser (localStorage), never on the
    server: a second visitor starts blank, builds their own lists, and each
    visitor's next visit restores exactly their own lists."""

    def open_watch_lists(context: BrowserContext) -> Page:
        page = context.new_page()
        page.add_init_script(_QUIET_WS_SCRIPT)
        _stub_board_apis(page)
        page.goto(f"{base_url}/#view=watch", wait_until="domcontentloaded")
        page.locator('#watch-mode button[data-mode="lists"]').click()
        return page

    user_a = browser.new_context(viewport={"width": 1440, "height": 1100})
    user_b = browser.new_context(viewport={"width": 1440, "height": 1100})
    try:
        page_a = open_watch_lists(user_a)
        page_a.locator("#watch-list-new").click()
        _dialog_prompt(page_a, "A Crypto")
        page_a.locator("#watch-add").fill("SPY")
        page_a.locator("#watch-add").press("Enter")
        expect(page_a.locator(".watch-list-table tbody tr")).to_have_count(1)

        # A different browser (user B) sees no trace of user A's lists.
        page_b = open_watch_lists(user_b)
        expect(page_b.locator("#watch-list-board .empty-state")).to_contain_text(
            "Create your first list"
        )
        expect(page_b.locator("#watch-list-tabs button")).to_have_count(0)

        # B builds their own list without affecting A.
        page_b.locator("#watch-list-new").click()
        _dialog_prompt(page_b, "B Stocks")
        page_b.locator("#watch-add").fill("TSLA")
        page_b.locator("#watch-add").press("Enter")
        expect(page_b.locator(".watch-list-table tbody tr")).to_have_count(1)

        # Each visitor's next visit restores exactly their own lists.
        page_a.goto(f"{base_url}/?revisit=1#view=watch", wait_until="domcontentloaded")
        expect(page_a.locator("#watch-list-tabs button.active")).to_contain_text("A Crypto")
        expect(page_a.locator('.watch-list-table tr[data-list-symbol="SPY"]')).to_have_count(1)
        expect(page_a.locator('.watch-list-table tr[data-list-symbol="TSLA"]')).to_have_count(0)

        page_b.goto(f"{base_url}/?revisit=1#view=watch", wait_until="domcontentloaded")
        expect(page_b.locator("#watch-list-tabs button.active")).to_contain_text("B Stocks")
        expect(page_b.locator('.watch-list-table tr[data-list-symbol="TSLA"]')).to_have_count(1)
        expect(page_b.locator('.watch-list-table tr[data-list-symbol="SPY"]')).to_have_count(0)
    finally:
        user_a.close()
        user_b.close()


def test_trends_tab_renders_group_bands_and_links_to_markets(page: Page, base_url: str) -> None:
    page.goto(f"{base_url}/#view=trends", wait_until="domcontentloaded")
    expect(page.locator("#trends-view")).to_be_visible()
    # Component-price charts belong exclusively to AI > Hardware.
    expect(page.locator("#trends-view #components-grid")).to_have_count(0)
    expect(page.locator("#trends-view .component-card")).to_have_count(0)

    cards = page.locator(".trend-card")
    expect(cards).to_have_count(2)
    # Categories order tradfi before crypto regardless of payload order.
    expect(cards.first.locator("header strong")).to_have_text("MAG7")
    expect(cards.first.locator("header em")).to_have_text("+9.50%")
    expect(cards.first.locator("header em")).to_have_class("positive")
    expect(cards.nth(1).locator("header strong")).to_have_text("PERPS BASKET")
    expect(cards.nth(1).locator("header em")).to_have_text("-3.60%")
    # Band area + average line render as SVG primitives.
    expect(cards.first.locator("svg path.viz-band")).to_have_count(1)
    expect(cards.first.locator("svg path.viz-line")).to_have_count(1)
    # The band card scales to the data, not to a 0 baseline that flattens it.
    _expect_line_fills_chart(cards.first.locator(".trend-chart"))
    expect(cards.first.locator("footer")).to_contain_text("7 members · tradfi")

    # Range flip refetches the window and keeps the grid populated.
    page.locator('#trends-range button[data-days="30"]').click()
    expect(page.locator('#trends-range button[data-days="30"]')).to_have_attribute(
        "aria-pressed", "true"
    )
    expect(page.locator(".trend-card")).to_have_count(2)

    # A card is a cross-link: it opens Markets filtered to the group.
    page.locator(".trend-card").first.click()
    expect(page.locator("#markets-view")).to_be_visible()
    expect(page.locator("#market-filter-status")).to_contain_text("MAG7")


def test_earnings_tab_renders_week_calendar_with_ranked_reports(
    page: Page,
    base_url: str,
) -> None:
    page.goto(f"{base_url}/#view=earnings", wait_until="domcontentloaded")
    expect(page.locator("#earnings-view")).to_be_visible()
    expect(page.locator("#earnings-week")).to_have_text(
        "Week 2026-08-17 – 2026-08-21 CEST · ranking fallback"
    )

    days = page.locator(".earnings-day")
    expect(days).to_have_count(5)
    monday = days.nth(0)
    expect(monday.locator(".earnings-date strong")).to_have_text("17")
    expect(monday.locator(".earnings-date span")).to_have_text("MON")
    expect(monday.locator(".earnings-head span").nth(0)).to_have_text("TIME CEST")

    rows = monday.locator(".earnings-row:not(.earnings-head)")
    expect(rows).to_have_count(3)
    held = rows.nth(0)
    expect(held).to_have_class(re.compile(r"\bearnings-held\b"))
    expect(held.locator("strong")).to_have_text("WMT")
    expect(held.locator(".held-chip")).to_have_text("HELD")
    # A long company name truncates; the chip itself is never clipped.
    chip_inside = held.locator(".earnings-name").evaluate(
        """name => {
          const chip = name.querySelector('.held-chip').getBoundingClientRect();
          return chip.width > 0 && chip.right <= name.getBoundingClientRect().right + 0.5;
        }"""
    )
    assert chip_inside
    expect(held.locator(".earnings-eps")).to_have_text("0.75")
    expect(held.locator(".earnings-impl")).to_have_text("±4.2%")
    expect(held.locator(".earnings-marks .beat")).to_have_count(3)
    expect(held.locator(".earnings-marks .miss")).to_have_count(1)
    expect(held.locator(".earnings-session")).to_have_text("12:00")
    expect(held.locator(".earnings-session")).to_have_attribute(
        "title", re.compile(r"2026-08-17 12:00 CEST.+Before market open")
    )
    expect(held.locator(".session-icon.session-bmo")).to_have_count(1)

    fabrinet = rows.nth(1)
    expect(fabrinet.locator(".earnings-impl")).to_have_text("—")
    expect(fabrinet.locator(".earnings-marks .unknown")).to_have_count(1)
    expect(fabrinet.locator(".earnings-session")).to_have_text("TUE 04:00")
    expect(fabrinet.locator(".earnings-session")).to_have_attribute(
        "title", re.compile(r"2026-08-18 04:00 CEST.+After market close")
    )
    expect(fabrinet.locator(".session-icon.session-amc")).to_have_count(1)

    # Untrusted names render as text, never as markup.
    galt = rows.nth(2)
    expect(galt.locator(".earnings-name")).to_contain_text("Galectin Therapeutics <script>")
    expect(galt.locator(".earnings-marks .unknown")).to_have_count(4)
    expect(galt.locator(".earnings-session")).to_have_text("TNS")
    expect(galt.locator(".session-icon.session-tns")).to_have_count(1)

    expect(monday.locator(".earnings-more")).to_have_text("+99 more reports")
    expect(days.nth(1).locator(".empty-state")).to_have_text("No reports")
    expect(days.nth(4).locator(".earnings-more")).to_have_text("+1 more report")

    # The tab is reachable from the top nav as well.
    page.locator("#daily-tab").click()
    expect(page.locator("#earnings-view")).to_be_hidden()
    page.locator("#earnings-tab").click()
    expect(page.locator("#earnings-view")).to_be_visible()
    expect(page.locator(".earnings-day")).to_have_count(5)


def test_dialog_stack_closes_one_layer_per_escape_and_restores_focus(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)
    page.locator("#reports-open").click()
    expect(page.locator("#reports-modal")).to_have_attribute("aria-hidden", "false")
    expect(page.locator("#reports-close")).to_be_focused()

    page.locator('.benchmark-card[data-symbol="SPY"]').evaluate("(element) => element.click()")
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "false")

    page.keyboard.press("Escape")
    expect(page.locator("#chart-modal")).to_have_attribute("aria-hidden", "true")
    expect(page.locator("#reports-modal")).to_have_attribute("aria-hidden", "false")
    expect(page.locator("#reports-close")).to_be_focused()
    expect(page.locator("body")).to_have_class(re.compile(r"\bmodal-open\b"))

    page.keyboard.press("Escape")
    expect(page.locator("#reports-modal")).to_have_attribute("aria-hidden", "true")
    expect(page.locator("#reports-open")).to_be_focused()
    expect(page.locator("body")).not_to_have_class(re.compile(r"\bmodal-open\b"))


def test_storage_denial_does_not_break_boot_or_news_filters(page: Page, base_url: str) -> None:
    page.add_init_script(
        """
        Object.defineProperty(window, "localStorage", {
          configurable: true,
          get() { throw new DOMException("storage denied", "SecurityError"); },
        });
        """
    )

    _goto_board(page, base_url)
    expect(page.locator("#daily-view")).to_be_visible()
    page.locator("#news-toggle").click()
    expect(page.locator("#news-panel")).to_have_attribute("aria-hidden", "false")
    channel = page.locator("#news-channels button[data-channel]").first
    expect(channel).to_be_visible()
    channel.click()
    expect(channel).to_have_attribute("aria-pressed", "false")


def test_malformed_websocket_frame_is_dropped_without_breaking_live_view(
    page: Page,
    base_url: str,
) -> None:
    _goto_board(page, base_url)

    emitted = page.evaluate(
        """
        () => {
          if (!window.__lastQuietWebSocket) return false;
          window.__lastQuietWebSocket.emit("message", { data: "{" });
          return true;
        }
        """
    )

    assert emitted is True
    expect(page.locator("#daily-view")).to_be_visible()
    # The strip only surfaces while connecting or on error; a dropped frame
    # must leave the live board collapsed-strip state untouched.
    expect(page.locator("#status-strip")).to_be_hidden()
    expect(page.locator("#status-strip")).not_to_have_class(re.compile(r"\berror\b"))
    expect(page.locator("#live-badge")).to_have_attribute("data-freshness", "fresh")


def test_trends_late_response_cannot_replace_newer_range_and_offline_keeps_grid(
    page: Page,
    base_url: str,
) -> None:
    page.goto(f"{base_url}/#view=trends", wait_until="domcontentloaded")
    expect(page.locator(".trend-card")).to_have_count(2)
    page.evaluate(
        """
        () => {
          window.__baseFetch = window.fetch.bind(window);
          window.__trendResolvers = {};
          window.fetch = (input, init) => {
            const url = new URL(String(input), window.location.origin);
            if (url.pathname !== "/api/trends") return window.__baseFetch(input, init);
            const days = url.searchParams.get("days");
            return new Promise((resolve) => {
              window.__trendResolvers[days] = (payload) => resolve(
                new Response(JSON.stringify(payload), {
                  status: 200,
                  headers: { "Content-Type": "application/json" },
                })
              );
            });
          };
        }
        """
    )

    page.locator('#trends-range button[data-days="30"]').click()
    page.wait_for_function("() => Boolean(window.__trendResolvers['30'])")
    page.locator('#trends-range button[data-days="180"]').click()
    page.wait_for_function("() => Boolean(window.__trendResolvers['180'])")

    latest = json.loads(json.dumps(TRENDS_PAYLOAD))
    latest["days"] = 180
    latest["groups"][1]["name"] = "LATEST_180"
    stale = json.loads(json.dumps(TRENDS_PAYLOAD))
    stale["days"] = 30
    stale["groups"][1]["name"] = "STALE_30"
    page.evaluate("(payload) => window.__trendResolvers['180'](payload)", latest)
    expect(page.locator(".trend-card").first.locator("header strong")).to_have_text("LATEST 180")
    page.evaluate("(payload) => window.__trendResolvers['30'](payload)", stale)
    page.wait_for_timeout(50)
    expect(page.locator(".trend-card").first.locator("header strong")).to_have_text("LATEST 180")

    page.evaluate(
        """
        () => {
          window.fetch = (input, init) => {
            const url = new URL(String(input), window.location.origin);
            if (url.pathname === "/api/trends") return Promise.reject(new Error("offline"));
            return window.__baseFetch(input, init);
          };
        }
        """
    )
    page.locator('#trends-range button[data-days="90"]').click()
    expect(page.locator('#trends-grid > .trends-note[role="status"]')).to_contain_text(
        "showing cached data"
    )
    expect(page.locator(".trend-card").first.locator("header strong")).to_have_text("LATEST 180")


def test_watch_distinguishes_network_failure_from_empty_history(
    page: Page,
    base_url: str,
) -> None:
    def history(route: Any) -> None:
        symbol = unquote(urlparse(route.request.url).path.rsplit("/", 1)[1]).upper()
        if symbol == "SPY":
            route.fulfill(status=503, content_type="application/json", body='{"detail":"down"}')
        else:
            _fulfill_json(route, {"bars": []})

    page.route("**/api/history/**", history)
    page.goto(f"{base_url}/#view=watch", wait_until="domcontentloaded")
    for symbol in ("SPY", "QQQ"):
        page.locator("#watch-add").fill(symbol)
        page.locator("#watch-add").press("Enter")

    expect(page.locator('[data-watch-symbol="SPY"] .watch-error')).to_contain_text(
        "Chart data unavailable"
    )
    expect(page.locator('[data-watch-symbol="QQQ"] .watch-error')).to_contain_text(
        "No history for this symbol"
    )


def test_untrusted_external_urls_never_become_clickable_links(
    page: Page,
    base_url: str,
) -> None:
    key_dates = json.loads(json.dumps(KEY_DATES_PAYLOAD))
    key_dates["key_dates"][0]["release"]["series_url"] = "javascript:alert(1)"
    news = json.loads(json.dumps(NEWS_PAYLOAD))
    for item in news["items"]:
        item["link"] = "javascript:alert(1)"
    components = json.loads(json.dumps(COMPONENT_TRENDS_PAYLOAD))
    components["categories"][0]["url"] = "data:text/html,unsafe"
    page.route("**/api/key-dates", lambda route: _fulfill_json(route, key_dates))
    page.route("**/api/news", lambda route: _fulfill_json(route, news))
    page.route("**/api/component-trends", lambda route: _fulfill_json(route, components))

    _goto_board(page, base_url)
    # Key dates now surface only on the catalyst ribbon, which renders plain
    # text: the poisoned series_url must never materialize as an anchor.
    catalyst_strip = page.locator("#catalyst-strip")
    expect(catalyst_strip).to_be_visible()
    expect(catalyst_strip.locator(".catalyst-item").first).to_be_visible()
    expect(catalyst_strip.locator("a")).to_have_count(0)

    page.locator("#news-toggle").click()
    unsafe_news = page.locator("#news-list .news-item").first
    expect(unsafe_news).to_be_visible()
    assert unsafe_news.get_attribute("href") == "#"

    page.locator("#ai-tab").click()
    page.locator("#ai-hardware-tab").click()
    unsafe_component = page.locator("#ai-hardware-panel .component-card").first
    expect(unsafe_component).to_be_visible()
    assert unsafe_component.evaluate("(element) => element.tagName") == "DIV"


AI_MODELS_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-08-19T09:00:00Z",
    "source": {"name": "OpenRouter", "url": "https://openrouter.ai/api/v1/models"},
    "summary": {
        "models": 2,
        "providers": 2,
        "open_weight": 1,
        "free": 0,
        "median_blended_price": 2.0,
    },
    "models": [
        {
            "id": "open/model-a",
            "name": "Open Labs: Model A",
            "provider": "Open Labs",
            "input_price_per_million": 1.0,
            "output_price_per_million": 3.0,
            "blended_price_per_million": 1.5,
            "context_length": 128000,
            "intelligence_index": 42.0,
            "is_open_weight": True,
            "is_free": False,
        },
        {
            "id": "closed/model-b",
            "name": "Closed Inc: Model B",
            "provider": "Closed Inc",
            "input_price_per_million": 2.0,
            "output_price_per_million": 4.0,
            "blended_price_per_million": 2.5,
            "context_length": 64000,
            "intelligence_index": None,
            "is_open_weight": False,
            "is_free": False,
        },
    ],
}

AI_TOKEN_INDEX_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-08-18",
    "source": {
        "name": "OpenRouter Rankings",
        "url": "https://openrouter.ai/rankings",
        "attribution": "Source: OpenRouter (openrouter.ai/rankings), as of 2026-08-18.",
    },
    "methodology": {
        "description": "Observed prompt and completion tokens are priced separately.",
        "open_weight_proxy": True,
    },
    "latest": {
        "date": "2026-08-18",
        "index_price": 2.0,
        "open_price": 1.5,
        "proprietary_price": 3.0,
        "frontier_price": 3.2,
        "china_price": 1.8,
        "total_tokens": 600,
        "priced_tokens": 600,
        "coverage_pct": 100.0,
        "open_share_pct": 66.67,
        "model_count": 2,
    },
    "series": [
        {
            "date": "2026-08-17",
            "index_price": 2.2,
            "open_price": 1.7,
            "proprietary_price": 3.1,
            "frontier_price": 3.4,
            "china_price": 2.0,
        },
        {
            "date": "2026-08-18",
            "index_price": 2.0,
            "open_price": 1.5,
            "proprietary_price": 3.0,
            "frontier_price": 3.2,
            "china_price": 1.8,
        },
    ],
    "top_models": [
        {
            "id": "open/model-a",
            "name": "Open Labs: Model A",
            "tokens": 400,
            "usage_share_pct": 66.67,
            "effective_price": 1.5,
        },
        {
            "id": "closed/model-b",
            "name": "Closed Inc: Model B",
            "tokens": 200,
            "usage_share_pct": 33.33,
            "effective_price": 3.0,
        },
    ],
}


AI_CAPEX_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-06-30",
    "source": {"name": "Yahoo Finance company statements", "url": "https://finance.yahoo.com/"},
    "methodology": {
        "description": (
            "Quarterly capital expenditure from company cash-flow statements. "
            "This is an AI infrastructure proxy."
        )
    },
    "summary": {
        "companies": 2,
        "latest_reported_capex": 55_000_000_000,
        "ttm_capex": 180_000_000_000,
        "latest_period": "2026-06-30",
    },
    "series": [
        {"period": "2026-Q1", "total_capex": 48_000_000_000, "company_count": 2},
        {"period": "2026-Q2", "total_capex": 55_000_000_000, "company_count": 2},
    ],
    "companies": [
        {
            "symbol": "MSFT",
            "name": "Microsoft",
            "period_end": "2026-06-30",
            "latest_capex": 35_000_000_000,
            "ttm_capex": 110_000_000_000,
            "qoq_pct": 12.5,
            "yoy_pct": 42.0,
            "capex_to_revenue_pct": 30.0,
        },
        {
            "symbol": "AMZN",
            "name": "Amazon",
            "period_end": "2026-06-30",
            "latest_capex": 20_000_000_000,
            "ttm_capex": 70_000_000_000,
            "qoq_pct": -3.2,
            "yoy_pct": 18.0,
            "capex_to_revenue_pct": 14.0,
        },
    ],
}


def _wall_year(year: int, **amounts: int) -> dict[str, int]:
    segments = ("reported", "reported_split", "after_report", "deals", "deals_amortizing")
    return {"year": year, **{segment: amounts.get(segment, 0) for segment in segments}}


AI_NEOCLOUDS_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-06-30",
    "source": {"name": "SEC EDGAR", "url": "https://www.sec.gov/edgar/search/"},
    "methodology": {"description": "SEC filings ledger."},
    "summary": {
        "listed_companies": 1,
        "private_companies": 1,
        "total_debt": 3_100_000_000,
        "total_cash": 2_600_000_000,
        "total_leases": 24_000_000,
        "total_backlog": 0,
        "ttm_capex": 2_200_000_000,
        "ttm_net_financing": 6_000_000_000,
        "private_raised_12m": 730_000_000,
        "announced_debt_12m": 2_600_000_000,
        "announced_equity_12m": 730_000_000,
        "deals_12m": 2,
    },
    "series": [
        {
            "period": "2026-Q1",
            "capex": 1_000_000_000,
            "net_financing": 2_000_000_000,
            "announced_debt": 1_500_000_000,
            "announced_equity": 0,
            "company_count": 1,
        },
        {
            "period": "2026-Q2",
            "capex": 1_200_000_000,
            "net_financing": 4_000_000_000,
            "announced_debt": 2_600_000_000,
            "announced_equity": 730_000_000,
            "company_count": 1,
        },
    ],
    "companies": [
        {
            "key": "WULF",
            "name": "TeraWulf",
            "segment": "AI data centers",
            "period_end": "2026-06-30",
            "cash": 2_600_000_000,
            "debt": 3_100_000_000,
            "net_debt": 500_000_000,
            "leases": 24_000_000,
            "backlog": None,
            "revenue_ttm": 165_000_000,
            "capex_ttm": 2_200_000_000,
            "interest_ttm": 196_000_000,
            "net_financing_ttm": 6_000_000_000,
            "capex_to_revenue": 13.5,
            "stale": {"debt": "2026-03-31"},
        }
    ],
    "debt": {
        "instruments": 2,
        "face": 4_600_000_000,
        "secured_share": 0.565,
        "reported_companies": 1,
        "due_through_year": 2028,
        "due_through": 4_400_000_000,
        "undated": {"amount": 0, "count": 0},
        "unallocated": 0,
        "companies": [
            {
                "key": "CRWV",
                "name": "CoreWeave",
                "basis": "reported",
                "schedule": {
                    "as_of": "2026-06-30",
                    "form": "10-Q",
                    "url": (
                        "https://www.sec.gov/Archives/edgar/data/1769628/"
                        "0001769628-26-000366/crwv-20260630.htm"
                    ),
                    "fiscal_year_end": "--12-31",
                    "total": 13_900_000_000,
                    "buckets": [
                        {"label": "2026 remainder", "year": 2026, "open": False,
                         "amount": 4_400_000_000},
                        {"label": "2031+", "year": 2031, "open": True, "amount": 9_500_000_000},
                    ],
                },
                "balance_sheet_debt": 35_551_000_000,
                "instruments": 1,
                "face": 2_600_000_000,
                "secured_share": 1.0,
                "avg_tenor_years": 5.1,
                "next_maturity": "2031-09-01",
                "next_maturity_amount": 2_600_000_000,
                "after_report": {"count": 1, "amount": 2_600_000_000},
                "undated": {"count": 0, "amount": 0},
                "unallocated": None,
                "due_through": 4_400_000_000,
                "wall": [
                    _wall_year(2026, reported=4_400_000_000),
                    _wall_year(2031, reported_split=9_500_000_000, after_report=2_600_000_000),
                ],
            },
            {
                "key": "NBIS",
                "name": "Nebius",
                "basis": "deals",
                "schedule": None,
                "balance_sheet_debt": 4_103_000_000,
                "instruments": 1,
                "face": 2_000_000_000,
                "secured_share": 0.0,
                "avg_tenor_years": 7.0,
                "next_maturity": "2033",
                "next_maturity_amount": 2_000_000_000,
                "after_report": {"count": 0, "amount": 0},
                "undated": {"count": 0, "amount": 0},
                "unallocated": None,
                "due_through": 0,
                "wall": [
                    _wall_year(2033, deals=2_000_000_000),
                ],
            },
        ],
        "maturity_wall": [
            _wall_year(2026, reported=4_400_000_000),
            _wall_year(2031, reported_split=9_500_000_000, after_report=2_600_000_000),
            _wall_year(2033, deals=2_000_000_000),
        ],
    },
    "private_companies": [
        {
            "key": "FLUIDSTACK",
            "name": "Fluidstack",
            "segment": "GPU cloud",
            "raised": 730_000_000,
            "raised_12m": 730_000_000,
            "rounds": 1,
            "last_date": "2026-06-30",
            "last_amount": 730_000_000,
            "last_kind": "Private round",
            "ipo_filed": None,
        }
    ],
    "events": [
        {
            "date": "2026-08-10",
            "company": "CRWV",
            "company_name": "CoreWeave",
            "form": "8-K",
            "kind": "Loan facility",
            "category": "debt",
            "amount": 2_600_000_000,
            "currency": "USD",
            "summary": "CoreWeave entered into a delayed draw term loan facility.",
            "url": "https://www.sec.gov/Archives/edgar/data/1769628/000176962826000001/loan.htm",
            "filings": 1,
            "maturity": "2031-09-01",
            "tenor_years": 5.1,
            "secured": True,
            "collateral": ["GPUs", "Contracts"],
            "amendment": False,
            "rate": "SOFR + 5.5%",
        },
        {
            "date": "2026-06-18",
            "company": "NBIS",
            "company_name": "Nebius",
            "form": "6-K",
            "kind": "Contract",
            "category": "contract",
            "amount": 2_000_000_000,
            "currency": "EUR",
            "summary": "Commercial agreement with a hyperscale customer.",
            "url": "https://www.sec.gov/Archives/edgar/data/1513845/000151384526000002/k.htm",
            "filings": 1,
        },
    ],
}


AI_HARDWARE_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-08-20",
    "source": {
        "name": "ComputePrices public GPU pages",
        "url": "https://computeprices.com/gpu",
        "mode": "public_page",
        "attribution": "Cloud GPU prices normalized to USD per GPU-hour by ComputePrices.",
    },
    "summary": {
        "models": 1,
        "detailed_models": 1,
        "offers": 2,
        "providers": 2,
        "lowest_price": 1.5,
    },
    "models": [
        {
            "slug": "h100",
            "name": "H100 SXM",
            "vram_gb": 80,
            "architecture": "Hopper",
            "average_price": 2.0,
            "min_price": 1.5,
            "max_price": 2.5,
            "provider_count": 2,
            "offers": [
                {
                    "provider": "Lambda",
                    "provider_slug": "lambda",
                    "gpu": "H100 SXM",
                    "gpu_slug": "h100",
                    "gpu_count": 1,
                    "price_per_hour_usd": 1.5,
                    "total_hourly_usd": 1.5,
                    "pricing_type": "on_demand",
                    "commitment_months": None,
                    "config": "1×",
                    "source_url": "https://lambda.test/pricing",
                    "updated_at": "2026-08-20",
                },
                {
                    "provider": "Runpod",
                    "provider_slug": "runpod",
                    "gpu": "H100 SXM",
                    "gpu_slug": "h100",
                    "gpu_count": 1,
                    "price_per_hour_usd": 2.5,
                    "total_hourly_usd": 2.5,
                    "pricing_type": "reserved",
                    "commitment_months": 12,
                    "config": "8×",
                    "source_url": "https://runpod.test/pricing",
                    "updated_at": "2026-08-19",
                },
            ],
        }
    ],
}


def _lookup_payload(symbols: list[str]) -> dict[str, Any]:
    """Deterministic /api/quotes/lookup stub: BTC quotes as a perp, rest equities."""
    quotes: dict[str, Any] = {}
    assets: dict[str, Any] = {}
    for index, symbol in enumerate(symbols):
        crypto = symbol == "BTC"
        quotes[symbol] = {
            "symbol": symbol,
            "asset_type": "crypto_perp" if crypto else "equity",
            "provider": "hyperliquid" if crypto else "yahoo",
            "last": 64250.0 if crypto else 100.0 + index,
            "previous_close": 60000.0 if crypto else 95.0,
            "change_abs": 4250.0 if crypto else 5.0,
            "change_pct": 7.08 if crypto else 5.26,
            "timestamp": "2026-08-26T12:00:00+00:00",
            "is_stale": False,
            "volume": 1_500.0 if crypto else 2_500_000.0,
            "funding_rate": 0.0000125 if crypto else None,
            "open_interest_usd": 5_000_000_000.0 if crypto else None,
        }
        assets[symbol] = {
            "type": "crypto_perp" if crypto else "equity",
            "source": "hyperliquid" if crypto else "yahoo",
            "name": None,
        }
    return {"quotes": quotes, "assets": assets}


def _stub_board_apis(page: Page) -> None:
    quote_requests = 0

    def handle(route: Any) -> None:
        nonlocal quote_requests
        request = route.request
        parsed = urlparse(request.url)
        path = parsed.path
        if path == "/api/quotes":
            quote_requests += 1
            payload = json.loads(json.dumps(BOARD_PAYLOAD))
            if quote_requests >= 2:
                payload["crypto_tape"][0]["last"] = 49.7
            _fulfill_json(route, payload)
        elif path == "/api/crypto-etf-flows":
            _fulfill_json(route, CRYPTO_ETF_FLOWS)
        elif path == "/api/snapshots":
            _fulfill_json(route, SNAPSHOTS_PAYLOAD)
        elif path == "/api/news":
            _fulfill_json(route, NEWS_PAYLOAD)
        elif path == "/api/key-dates":
            _fulfill_json(route, KEY_DATES_PAYLOAD)
        elif path == "/api/fringe":
            _fulfill_json(route, FRINGE_PAYLOAD)
        elif path == "/api/groups" and request.method == "GET":
            _fulfill_json(route, WATCHLIST_PAYLOAD)
        elif (
            path.startswith("/api/groups/")
            and path.endswith("/assets")
            and request.method == "POST"
        ):
            _fulfill_json(route, {"detail": "symbol_not_found"}, status=422)
        elif path.startswith("/api/options/"):
            symbol = unquote(path.rsplit("/", 1)[1]).upper()
            params = parse_qs(parsed.query)
            expiration = params.get("expiration", ["2026-08-07"])[0]
            _fulfill_json(route, _options_payload(symbol, expiration))
        elif path.startswith("/api/history/"):
            symbol = unquote(path.rsplit("/", 1)[1]).upper()
            _fulfill_json(route, _history_payload(symbol))
        elif path.startswith("/api/profile/"):
            symbol = unquote(path.rsplit("/", 1)[1]).upper()
            _fulfill_json(route, _profile_payload(symbol))
        elif path.startswith("/api/reports/"):
            report_id = int(path.rsplit("/", 1)[-1])
            _fulfill_json(route, REPORT_DETAILS.get(report_id, REPORT_DETAIL_PAYLOAD))
        elif path == "/api/trends":
            days = int(parse_qs(parsed.query).get("days", ["90"])[0])
            _fulfill_json(route, {**TRENDS_PAYLOAD, "days": days})
        elif path == "/api/earnings":
            _fulfill_json(route, EARNINGS_PAYLOAD)
        elif path == "/api/component-trends":
            _fulfill_json(route, COMPONENT_TRENDS_PAYLOAD)
        elif path == "/api/quotes/lookup":
            raw = parse_qs(parsed.query).get("symbols", [""])[0]
            symbols = [item.strip().upper() for item in raw.split(",") if item.strip()]
            _fulfill_json(route, _lookup_payload(symbols))
        elif path == "/api/ai/models":
            _fulfill_json(route, AI_MODELS_PAYLOAD)
        elif path == "/api/ai/token-index":
            _fulfill_json(route, AI_TOKEN_INDEX_PAYLOAD)
        elif path == "/api/ai/capex":
            _fulfill_json(route, AI_CAPEX_PAYLOAD)
        elif path == "/api/ai/neoclouds":
            _fulfill_json(route, AI_NEOCLOUDS_PAYLOAD)
        elif path == "/api/ai/hardware":
            _fulfill_json(route, AI_HARDWARE_PAYLOAD)
        elif path == "/api/component-image":
            route.fulfill(status=200, content_type="image/png", body=_PNG_1PX)
        elif path.startswith("/api/symbol-logo/"):
            route.fulfill(status=200, content_type="image/png", body=_PNG_1PX)
        elif path == "/api/reports":
            _fulfill_json(route, _reports_page(parsed.query))
        else:
            route.continue_()

    page.route("**/api/**", handle)


# Earnings week fixture: a held row with implied move and mixed beat/miss
# history, a plain row with a data gap, an unknown-session row, an overflow
# count, and an empty Friday.
EARNINGS_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-08-14T15:00:00Z",
    "week_start": "2026-08-17",
    "week_end": "2026-08-21",
    "ranking_fallback": True,
    "days": [
        {
            "date": "2026-08-17",
            "weekday": "MON",
            "reports": [
                {
                    "symbol": "WMT",
                    "name": "Walmart Inc. Common Stock (NYSE Listed)",
                    "session": "bmo",
                    "eps_estimate": 0.75,
                    "implied_move_pct": 4.2,
                    "last4q": [True, True, False, True],
                    "held": True,
                    "release_at": "2026-08-17T10:00:00Z",
                },
                {
                    "symbol": "FN",
                    "name": "Fabrinet",
                    "session": "amc",
                    "eps_estimate": 3.93,
                    "implied_move_pct": None,
                    "last4q": [True, None, False, True],
                    "held": False,
                    "release_at": "2026-08-18T02:00:00Z",
                },
                {
                    "symbol": "GALT",
                    "name": "Galectin Therapeutics <script>",
                    "session": "tns",
                    "eps_estimate": -0.09,
                    "implied_move_pct": None,
                    "last4q": [],
                    "held": False,
                    "release_at": None,
                },
            ],
            "more": 99,
            "total": 102,
        },
        {"date": "2026-08-18", "weekday": "TUE", "reports": [], "more": 0, "total": 0},
        {"date": "2026-08-19", "weekday": "WED", "reports": [], "more": 0, "total": 0},
        {"date": "2026-08-20", "weekday": "THU", "reports": [], "more": 0, "total": 0},
        {
            "date": "2026-08-21",
            "weekday": "FRI",
            "reports": [
                {
                    "symbol": "UI",
                    "name": "Ubiquiti Inc.",
                    "session": "bmo",
                    "eps_estimate": 4.15,
                    "implied_move_pct": None,
                    "last4q": [False, True, True, True],
                    "held": False,
                    "release_at": "2026-08-21T10:00:00Z",
                }
            ],
            "more": 1,
            "total": 2,
        },
    ],
}


# Two-group trends fixture: a tradfi band that finishes +9.5% (avg 109.5 vs
# the 100 index base) and a crypto band, enough to pin ordering and the
# markets cross-link without exercising real bar history.
TRENDS_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-07-09T14:00:00Z",
    "days": 90,
    "groups": [
        {
            "name": "PERPS BASKET",
            "category": "crypto",
            "members": 3,
            "series": [
                {"date": "2026-06-09", "min": 100.0, "max": 100.0, "avg": 100.0},
                {"date": "2026-06-23", "min": 84.0, "max": 121.0, "avg": 101.2},
                {"date": "2026-07-09", "min": 62.0, "max": 140.0, "avg": 96.4},
            ],
        },
        {
            "name": "MAG7",
            "category": "tradfi",
            "members": 7,
            "series": [
                {"date": "2026-06-09", "min": 100.0, "max": 100.0, "avg": 100.0},
                {"date": "2026-06-23", "min": 97.4, "max": 111.0, "avg": 104.1},
                {"date": "2026-07-09", "min": 100.41, "max": 118.59, "avg": 109.5},
            ],
        },
    ],
}

# Smallest valid PNG (1x1 transparent): the component-image proxy stub body.
_PNG_1PX = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
)

COMPONENT_TRENDS_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-07-09T14:00:00Z",
    "source": "https://pcpartpicker.com/trends/",
    "categories": [
        {
            "slug": "memory",
            "label": "Memory",
            "url": "https://pcpartpicker.com/trends/price/memory/",
            "charts": [
                {
                    "title": "DDR5-6000 2x32GB",
                    "image": "https://cdna.pcpartpicker.com/static/forever/images/trends/a.png",
                },
                {
                    "title": "DDR4-3200 2x16GB",
                    "image": "https://cdna.pcpartpicker.com/static/forever/images/trends/b.png",
                },
            ],
        },
        {
            "slug": "cpu",
            "label": "CPUs",
            "url": "https://pcpartpicker.com/trends/price/cpu/",
            "charts": [
                {
                    "title": "Ryzen 7 Zen 4 (AM5)",
                    "image": "https://cdna.pcpartpicker.com/static/forever/images/trends/c.png",
                }
            ],
        },
    ],
}


def _fulfill_json(route: Any, payload: dict[str, Any], *, status: int = 200) -> None:
    route.fulfill(status=status, content_type="application/json", body=json.dumps(payload))


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def _wait_for_health(url: str, process: subprocess.Popen[str], log_path: Path) -> None:
    deadline = time.monotonic() + 15
    health_url = f"{url}/api/health"
    while time.monotonic() < deadline:
        if process.poll() is not None:
            output = log_path.read_text(encoding="utf-8")
            pytest.fail(f"uvicorn exited before serving health check:\n{output}")
        try:
            with urlopen(health_url, timeout=0.5) as response:
                if response.status == 200:
                    return
        except URLError:
            time.sleep(0.1)
    pytest.fail(
        f"uvicorn did not answer {health_url} within 15s:\n"
        + log_path.read_text(encoding="utf-8")
    )


def _iso(offset_minutes: int = 0) -> str:
    return (
        datetime(2026, 7, 9, 14, 30, tzinfo=UTC) + timedelta(minutes=offset_minutes)
    ).isoformat()


def _quote(
    symbol: str, last: float, previous_close: float, *, provider: str = "yahoo"
) -> dict[str, Any]:
    change = last - previous_close
    return {
        "symbol": symbol,
        "provider": provider,
        "last": last,
        "previous_close": previous_close,
        "change_abs": round(change, 4),
        "change_pct": round((change / previous_close) * 100, 6),
        "timestamp": _iso(),
        "is_stale": False,
        "currency": "USD",
        "display_last": last,
        "display_previous_close": previous_close,
        "display_change_abs": round(change, 4),
        "display_change_pct": round((change / previous_close) * 100, 6),
        "display_currency": "USD",
    }


def _summary(start: float, *, open_change_pct: float = 0.8) -> dict[str, Any]:
    return {
        "sparkline": [start + index * 0.35 for index in range(32)],
        "rvol": 1.7,
        "open_change_pct": open_change_pct,
        "performance": {"1D": 1.2, "1W": 2.4, "1M": 5.1, "3M": 9.5, "YTD": 13.0, "1Y": 18.2},
        "range_52w": {
            "low": start * 0.72,
            "high": start * 1.26,
            "current": start * 1.04,
            "position_pct": 62,
            "off_low_pct": 44,
            "off_high_pct": -17,
        },
    }


def _asset(
    group: str,
    symbol: str,
    asset_type: str,
    source: str,
    name: str,
    last: float,
    previous_close: float,
    *,
    exchange: str = "US",
    open_change_pct: float = 0.8,
) -> dict[str, Any]:
    return {
        "symbol": symbol,
        "type": asset_type,
        "source": source,
        "exchange": exchange,
        "name": name,
        "groupLabel": group,
        "quote": _quote(symbol, last, previous_close, provider=source),
        "summary": _summary(previous_close, open_change_pct=open_change_pct),
    }


def _theme(name: str, rank: int, score: int, change_1d: float, change_5d: float) -> dict[str, Any]:
    return {
        "name": name,
        "rank": rank,
        "score": score,
        "count": 2,
        "change_1d": change_1d,
        "change_5d": change_5d,
        "acceleration": round(change_1d - change_5d / 5, 2),
        "status": "DOMINANT" if score >= 75 else "STRONG",
    }


def _history_payload(symbol: str) -> dict[str, Any]:
    start = datetime(2026, 4, 1, tzinfo=UTC)
    bars = []
    base = 100.0 + (sum(ord(char) for char in symbol) % 25)
    for index in range(90):
        close = base + index * 0.45 + (index % 5) * 0.12
        bars.append(
            {
                "timestamp": (start + timedelta(days=index)).isoformat(),
                "open": round(close - 0.25, 4),
                "high": round(close + 0.9, 4),
                "low": round(close - 0.8, 4),
                "close": round(close, 4),
                "volume": 1_000_000 + index * 2_500,
            }
        )
    return {"symbol": symbol, "interval": "1d", "range": "1y", "bars": bars}


def _options_payload(symbol: str, expiration: str) -> dict[str, Any]:
    net_gex = 200_000_000.0 if expiration == "2026-08-14" else 100_000_000.0
    return {
        "status": "ok",
        "source": "marketdata",
        "methodology": "dealer_gamma_proxy",
        "symbol": symbol,
        "spot": 100.0,
        "expiration": expiration,
        "expirations": ["2026-08-07", "2026-08-14"],
        "updated_at": _iso(),
        "is_stale": False,
        "metrics": {
            "atm_iv": 0.21,
            "put_call_oi": 0.8,
            "net_gex": net_gex,
            "call_wall": 105.0,
            "put_wall": 95.0,
            "max_pain": 100.0,
            "call_oi": 710,
            "put_oi": 560,
        },
        "strikes": [
            {
                "strike": 95.0,
                "call_oi": 10,
                "put_oi": 400,
                "call_gex": 1_000.0,
                "put_gex": -40_000.0,
                "net_gex": -39_000.0,
            },
            {
                "strike": 100.0,
                "call_oi": 200,
                "put_oi": 150,
                "call_gex": 40_000.0,
                "put_gex": -30_000.0,
                "net_gex": 10_000.0,
            },
            {
                "strike": 105.0,
                "call_oi": 500,
                "put_oi": 10,
                "call_gex": 50_000.0,
                "put_gex": -1_000.0,
                "net_gex": 49_000.0,
            },
        ],
        "quality": {"contracts": 6, "greeks_coverage_pct": 100.0},
    }


def _profile_payload(symbol: str) -> dict[str, Any]:
    return {
        "symbol": symbol,
        "name": f"{symbol} Smoke Profile",
        "asset_type": "equity",
        "sector": "Technology",
        "industry": "Test Data",
        "exchange": "US",
        "description": "Deterministic profile data used by the browser smoke suite.",
        "metrics": [{"label": "Market Cap", "value": "$1.2T"}],
    }


TRADFI_ASSET = _asset("QA_EQUITY", "SPY", "etf", "yahoo", "S&P 500 ETF", 632.4, 625.0)
CRYPTO_ASSET = _asset(
    "QA_CRYPTO",
    "BTC",
    "crypto_perp",
    "hyperliquid",
    "Bitcoin Perp",
    118_500.0,
    116_000.0,
    # Rolling 24h (quote change_pct -> +2.16%) vs UTC-day move (-1.25%): kept far
    # apart so a regression back to the old pct/open bindings fails loudly.
    open_change_pct=-1.25,
)
CRYPTO_ASSET_ETH = _asset(
    "QA_CRYPTO",
    "ETH",
    "crypto_perp",
    "hyperliquid",
    "Ether Perp",
    3_580.0,
    3_650.0,
    # Opposite ordering vs BTC on the two metrics (-1.92% rolling vs +3.40% UTC-day)
    # so sorting the 24h column by the wrong field visibly reorders the panel.
    open_change_pct=3.4,
)
COMMODITY_ASSET = _asset(
    "QA_COMMODITIES", "GC=F", "future", "yahoo", "Gold Futures", 3_350.0, 3_320.0
)
THEMES = [
    _theme("QA_EQUITY", 1, 82, 1.18, 3.4),
    _theme("QA_CRYPTO", 2, 71, 2.05, 5.7),
    _theme("QA_COMMODITIES", 3, 66, 0.9, 2.1),
]

WATCHLIST_PAYLOAD: dict[str, Any] = {
    "groups": [
        {
            "name": "QA_EQUITY",
            "category": "tradfi",
            "assets": [
                {
                    "symbol": "SPY",
                    "type": "etf",
                    "source": "yahoo",
                    "exchange": "US",
                    "name": "S&P 500 ETF",
                }
            ],
        },
        {
            "name": "QA_CRYPTO",
            "category": "crypto",
            "assets": [
                {
                    "symbol": "BTC",
                    "type": "crypto_perp",
                    "source": "hyperliquid",
                    "exchange": None,
                    "name": "Bitcoin Perp",
                },
                {
                    "symbol": "ETH",
                    "type": "crypto_perp",
                    "source": "hyperliquid",
                    "exchange": None,
                    "name": "Ether Perp",
                },
            ],
        },
        {
            "name": "QA_COMMODITIES",
            "category": "commodities",
            "assets": [
                {
                    "symbol": "GC=F",
                    "type": "future",
                    "source": "yahoo",
                    "exchange": "CME",
                    "name": "Gold Futures",
                }
            ],
        },
    ]
}

BOARD_PAYLOAD: dict[str, Any] = {
    "groups": [
        {"name": "QA_EQUITY", "category": "tradfi", "assets": [TRADFI_ASSET]},
        {"name": "QA_CRYPTO", "category": "crypto", "assets": [CRYPTO_ASSET_ETH, CRYPTO_ASSET]},
        {"name": "QA_COMMODITIES", "category": "commodities", "assets": [COMMODITY_ASSET]},
    ],
    "crypto_tape": [
        {
            "symbol": TAPE_SYMBOL,
            "last": 48.2,
            "change_pct": 3.4,
            "funding_rate": 0.000012,
            "open_interest_usd": 42_000_000,
            "day_volume_usd": 9_100_000,
            "basket": "L1",
        },
        {
            "symbol": "SOL",
            "last": 168.3,
            "change_pct": 1.2,
            "funding_rate": -0.000004,
            "open_interest_usd": 55_000_000,
            "day_volume_usd": 14_300_000,
            "basket": "L1",
        },
    ],
    "overview": {
        "as_of": _iso(),
        "regime": {
            "label": "RISK-ON / BROAD",
            "tone": "positive",
            "vix": {"level": 14.2, "state": "Calm", "change_pct": -2.1, "tone": "positive"},
            "dominant": THEMES[0],
            "emerging": THEMES[1],
            "fading": THEMES[2],
        },
        "universe": {
            "total": 3,
            "quoted": 3,
            "history_count": 3,
            "above_20dma_pct": 66.7,
            "above_50dma_pct": 66.7,
            "above_200dma_pct": 100.0,
            "highs_20d": 1,
            "lows_20d": 0,
            "highs_52w": 1,
            "lows_52w": 0,
            "up_3pct": 1,
            "down_3pct": 0,
            "advancers": 3,
            "decliners": 0,
        },
        "benchmarks": [
            {
                "symbol": "SPY",
                "name": "S&P 500 ETF",
                "type": "etf",
                "change_1d": 1.18,
                "change_5d": 3.4,
                "distance_50dma": 4.2,
                "atr_extension": 1.1,
            },
            {
                "symbol": "GC=F",
                "name": "Gold Futures",
                "type": "future",
                "change_1d": 0.9,
                "change_5d": 2.1,
                "distance_50dma": 2.6,
                "atr_extension": 0.7,
            },
        ],
        "themes": THEMES,
        "rotation": {"climbers": [THEMES[0], THEMES[1]], "fallers": [THEMES[2]]},
        "crypto_breadth": {
            "total": 2,
            "median_change": 2.3,
            "advance_pct": 100.0,
            "up_3pct": 1,
            "down_3pct": 0,
            "up_10pct": 0,
            "down_10pct": 0,
            "volume_usd": 23_400_000,
            "positive_funding_pct": 50.0,
        },
        "sofr": {
            "as_of": "2026-08-20T12:00:00Z",
            "source": {
                "name": "Federal Reserve Bank of New York",
                "url": "https://www.newyorkfed.org/markets/reference-rates/sofr",
            },
            "latest": {
                "effective_date": "2026-08-20",
                "rate": 3.63,
                "percentile_1": 3.58,
                "percentile_25": 3.60,
                "percentile_75": 3.68,
                "percentile_99": 3.71,
                "volume_billions": 2922.0,
                "revision_indicator": "",
                "change_bp": 1.0,
            },
            "series": [
                {"date": "2026-08-17", "rate": 3.66, "volume_billions": 3068.0},
                {"date": "2026-08-18", "rate": 3.65, "volume_billions": 3010.0},
                {"date": "2026-08-19", "rate": 3.62, "volume_billions": 2923.0},
                {"date": "2026-08-20", "rate": 3.63, "volume_billions": 2922.0},
            ],
            "stale": False,
        },
    },
    "macro": [
        {"label": "VIX", "value": 14.2, "change_pct": -2.1, "invert_tone": True},
        {"label": "DXY", "value": 98.4, "change_pct": 0.2},
        {
            "symbol": "SOFR",
            "label": "SOFR",
            "unit": "yield",
            "last": 3.63,
            "change_abs": 0.01,
            "change_pct": None,
            "invert_tone": True,
            "is_stale": False,
        },
    ],
}
BOARD_PAYLOAD["crypto_tape"].extend(
    [
        {
            "symbol": f"QA{index:02d}",
            "last": 1.0 + index,
            "change_pct": float(index) / 10,
            "funding_rate": 0.000001,
            "open_interest_usd": 100_000 + index,
            "day_volume_usd": 1_000_000 + index,
            "basket": "L1",
        }
        for index in range(15)
    ]
)


CRYPTO_ETF_FLOWS: dict[str, Any] = {
    "status": "ok",
    "source": "farside",
    "updated_at": _iso(),
    "assets": [
        {
            "asset": "BTC",
            "name": "Bitcoin ETFs",
            "latest_date": "2026-07-08",
            "latest_flow_usd": 125_000_000,
            "five_day_flow_usd": 420_000_000,
            "ten_day_flow_usd": 710_000_000,
            "leaders": [{"ticker": "IBIT", "flow_usd": 90_000_000}],
            "laggards": [{"ticker": "GBTC", "flow_usd": -12_000_000}],
        }
    ],
}

SNAPSHOTS_PAYLOAD: dict[str, Any] = {
    "snapshots": [
        {
            "date": "2026-07-07",
            "universe": {"above_50dma_pct": 55.0},
            "themes": [{"name": "QA_EQUITY", "score": 76}],
        },
        {
            "date": "2026-07-08",
            "universe": {"above_50dma_pct": 61.0},
            "themes": [{"name": "QA_EQUITY", "score": 79}],
        },
    ]
}

NEWS_PAYLOAD: dict[str, Any] = {
    "status": "ok",
    "updated_at": _iso(),
    "channels": ["qa_news"],
    "items": [
        {
            "id": "qa-news-1",
            "channel": "qa_news",
            "channel_title": "QA News",
            "timestamp": _iso(),
            "link": "https://example.com/qa-news-1",
            "text": "Deterministic market news fixture.",
        }
    ],
}

# as_of pins the relative-day labels; release objects exercise the economic
# calendar enrichment: released with surprise + high importance, pending
# (actual null), and unmatched (release null — the common non-macro case).
# The pending print carries a runtime-computed future time_utc so the
# countdown chip renders deterministically ("in 1h 3Xm").
_COUNTDOWN_AT = (datetime.now(UTC) + timedelta(minutes=95)).strftime("%Y-%m-%dT%H:%M:%SZ")

KEY_DATES_PAYLOAD: dict[str, Any] = {
    "as_of": "2026-07-09",
    "key_dates": [
        {
            "date": "2026-07-09",
            "time": "14:30 CET",
            "time_utc": "2026-07-09T12:30:00Z",
            "title": "US June CPI (M-o-M)",
            "category": "MACRO",
            "release": {
                "time_utc": "2026-07-09T12:30:00Z",
                "period": "Jun",
                "actual": "-0.2%",
                "forecast": "-0.1%",
                "previous": "1%",
                "surprise": -0.1,
                "importance": 1,
                "comment": "Consumer Price Index measures the change in prices "
                "paid by consumers for a representative basket of goods.",
                "matched_title": "Consumer Price Index MoM",
                "country": "US",
                "source": "U.S. Bureau of Labor Statistics",
                "series_url": "https://www.tradingview.com/symbols/ECONOMICS-USCPI/",
            },
        },
        {
            "date": "2026-07-10",
            "time": "08:30 ET",
            "time_utc": _COUNTDOWN_AT,
            "title": "US Retail Sales",
            "category": "MACRO",
            "release": {
                "time_utc": "2026-07-10T12:30:00Z",
                "period": "Jun",
                "actual": None,
                "forecast": "0.3%",
                "previous": "0.4%",
                "surprise": None,
                "importance": 0,
                "comment": None,
                "matched_title": "Retail Sales MoM",
            },
        },
        {
            "date": "2026-07-14",
            "time": None,
            "time_utc": None,
            "title": "TSLA earnings",
            "category": "EARNINGS",
            "release": None,
        },
    ],
}

# Hermes book: an open long marking to market, an open short the providers
# cannot price yet (null price → em dash), a stale idea the newest report
# skipped, and two closed ideas for the footer list. The summary deliberately
# disagrees with the rows: the heading must derive from the rendered table
# (the server figure averages closes no longer shown).
FRINGE_PAYLOAD: dict[str, Any] = {
    "as_of": _iso(),
    # overall_pnl_pct stays poisoned: the heading must build from the
    # portfolio block and rendered rows, never that legacy figure.
    "summary": {
        "overall_pnl_pct": 99.99,
        "open_count": 12,
        "closed_count": 34,
        "portfolio": {
            "starting_capital": 10000.0,
            "equity": 10247.02,
            "return_pct": 2.47,
            "realized_usd": 171.3,
            "unrealized_usd": 75.72,
            "invested_notional": 2450.0,
            "exposure_pct": 23.9,
        },
    },
    "equity_curve": [
        {"date": "2026-06-15", "equity": 10000.0},
        {"date": "2026-07-02", "equity": 9970.05},
        {"date": "2026-07-08", "equity": 10171.3},
        {"date": "2026-07-09", "equity": 10247.02},
    ],
    "stats": {
        "trade_count": 2,
        "win_rate_pct": 50.0,
        "profit_factor": 6.72,
        "avg_win_usd": 201.25,
        "avg_loss_usd": -29.95,
        "best": {"ticker": "NVDA", "realized_usd": 201.25, "realized_pct": 8.05},
        "worst": {"ticker": "GME", "realized_usd": -29.95, "realized_pct": -5.99},
        "avg_hold_days": 13.0,
        "max_drawdown_pct": 1.2,
        "sharpe_ratio": 1.85,
    },
    "open": [
        {
            "id": 3,
            "ticker": "CIFR",
            "direction": "long",
            "thesis": "Miner with HPC optionality; base building above 8.",
            "horizon": "2w",
            "target": "$12",
            "target_price": 12.0,
            "to_target_pct": 36.83,
            "opened": "2026-07-08",
            "last_mentioned": "2026-07-09",
            "stale": False,
            "entry_price": 8.42,
            "last": 8.77,
            "unrealized_pct": 4.16,
            "confidence": 60.0,
            "stop": "$7.40",
            "stop_price": 7.4,
            "size_notional": 1750.0,
            "unrealized_usd": 72.8,
            "source_slug": "fringe-corner",
        },
        {
            "id": 4,
            "ticker": "PRIV",
            "direction": "short",
            "thesis": "Illiquid name no provider can price yet.",
            "horizon": None,
            "target": None,
            "target_price": None,
            "to_target_pct": None,
            "opened": "2026-07-09",
            "last_mentioned": "2026-07-09",
            "stale": False,
            "entry_price": None,
            "last": None,
            "unrealized_pct": None,
            "confidence": None,
            "stop": None,
            "stop_price": None,
            "size_notional": 500.0,
            "unrealized_usd": None,
            "source_slug": "fringe-corner",
        },
        {
            "id": 2,
            "ticker": "XLU",
            "direction": "short",
            "thesis": "Defensive bid fading as yields back up.",
            "horizon": "1m",
            "target": "78.50",
            "target_price": 78.5,
            "to_target_pct": 2.97,
            "opened": "2026-07-01",
            "last_mentioned": "2026-07-05",
            "stale": True,
            "entry_price": 82.1,
            "last": 80.9,
            "unrealized_pct": 1.46,
            "confidence": None,
            "stop": None,
            "stop_price": None,
            "size_notional": 200.0,
            "unrealized_usd": 2.92,
            "source_slug": "fringe-corner",
        },
    ],
    "closed": [
        {
            "id": 1,
            "ticker": "NVDA",
            "direction": "long",
            "thesis": "Blackwell ramp",
            "target": "$170",
            "opened": "2026-06-20",
            "closed": "2026-07-08",
            "entry_price": 160.2,
            "exit_price": 173.1,
            "realized_pct": 8.05,
            "size_notional": 2500.0,
            "realized_usd": 201.25,
            "close_reason": "Target hit into earnings",
            "mae_pct": -1.4,
            "mfe_pct": 9.2,
        },
        {
            "id": 0,
            "ticker": "GME",
            "direction": "short",
            "thesis": "Squeeze exhaustion",
            "target": None,
            "opened": "2026-06-15",
            "closed": "2026-07-02",
            "entry_price": 28.4,
            "exit_price": 30.1,
            "realized_pct": -5.99,
            "size_notional": 500.0,
            "realized_usd": -29.95,
            "close_reason": "Stopped on renewed retail flow",
        },
    ],
}

REPORTS_ARCHIVE: list[dict[str, Any]] = [
    {
        "id": 7,
        "slug": "hermes-daily-flows",
        "date": "2026-07-09",
        "title": "Hermes Daily Flows",
        "created_at": "2026-07-09T14:00:00+00:00",
        "preview": "Position sizing check and net flows",
    },
    {
        "id": 6,
        "slug": "levels-watch",
        "date": "2026-07-09",
        "title": "Levels Watch",
        "created_at": "2026-07-09T06:00:00+00:00",
        "preview": "Key levels for the session",
    },
    {
        "id": 5,
        "slug": "hermes-daily-flows",
        "date": "2026-07-08",
        "title": "Hermes Daily Flows",
        "created_at": "2026-07-08T14:00:00+00:00",
        "preview": "Prior session flows",
    },
    {
        "id": 4,
        "slug": "hermes-daily-flows",
        "date": "2026-07-07",
        "title": "Hermes Daily Flows",
        "created_at": "2026-07-07T14:00:00+00:00",
        "preview": "Archive flows",
    },
]

REPORTS_FACETS: list[dict[str, str]] = [
    {"slug": "hermes-daily-flows", "title": "Hermes Daily Flows"},
    {"slug": "levels-watch", "title": "Levels Watch"},
]

# The UI asks for limit=60; the stub pages by 3 so "Load older reports" is
# exercisable with a four-item archive.
_STUB_PAGE_SIZE = 3


def _reports_page(query: str) -> dict[str, Any]:
    params = parse_qs(query)
    slug = params.get("slug", [None])[0]
    pool = [item for item in REPORTS_ARCHIVE if not slug or item["slug"] == slug]
    before_id = params.get("before_id", [None])[0]
    if before_id is not None:
        matching = next(
            (index for index, item in enumerate(pool) if item["id"] == int(before_id)),
            len(pool) - 1,
        )
        offset = matching + 1
    else:
        offset = int(params.get("offset", ["0"])[0])
    page = pool[offset : offset + _STUB_PAGE_SIZE]
    has_more = offset + _STUB_PAGE_SIZE < len(pool)
    cursor_item = page[-1] if has_more and page else None
    return {
        "reports": page,
        "has_more": has_more,
        "latest_update": max(
            (item["created_at"] for item in pool),
            default=None,
        ),
        "next_cursor": (
            {
                "date": cursor_item["date"],
                "created_at": cursor_item["created_at"],
                "id": cursor_item["id"],
            }
            if cursor_item is not None
            else None
        ),
        "filters": REPORTS_FACETS,
    }


REPORT_BODY_MARKDOWN = "\n".join(
    [
        "---",
        "tags: [hermes]",
        "secret: frontmatter-must-not-render",
        "---",
        "## Flow Summary",
        "",
        "Position is **oversized** relative to plan.",
        "",
        "Overnight tape was two-sided across",
        "assets with funding normalizing.",
        "",
        "Hard break stays  ",
        "on its own line.",
        "",
        "Sources: Al Jazeera (https://example.com/oil-prices-jump), desk color.",
        "",
        "| Asset | Change |",
        "| --- | --- |",
        "| ZEC | +4.2% |",
        "",
        "- Funding across majors",
        "  normalized under twelve percent.",
        "- Basis steady",
        "- Integration tools",
        "  - Valetudo firmware",
        "  - node client",
        "",
        "1. Rotate stale hedges",
        "   toward liquid perps.",
        "",
        "~~stale claim~~ replaced by ![[chart alias.png|chart alias]] and [[Chart Note]].",
        "",
        "Coverage: [Levels Watch](#report=6) and",
        "[board link](https://dashboard.example/#report=6).",
        "",
        "```chart",
        "type: bar",
        "title: Crypto ETF flows, $M",
        "labels: Mon, Tue, Wed, Thu, Fri",
        "series: Net flow: 120, -45, 300, 210, -80",
        "```",
        "",
        "```chart",
        "type: line",
        "title: SPY vs QQQ, 5d %",
        "unit: %",
        "series: SPY: 0.2, 0.8, 1.4, 1.1, 2.0,",
        "series: QQQ: -0.3, 0.5, 1.9, 1.6, 2.6",
        "```",
        "",
        "```chart",
        "type: line",
        "title: Basis drift, %",
        "series: -0.25, -0.1, 0.1",
        "```",
        "",
        "```chart",
        "series: not, numbers, at, all",
        "```",
        "",
        "```python",
        "print('fence with language stays code')",
        "```",
        "",
        "<script>alert(1)</script>",
    ]
)

REPORT_DETAIL_PAYLOAD: dict[str, Any] = {
    "id": 7,
    "slug": "hermes-daily-flows",
    "date": "2026-07-09",
    "title": "Hermes Daily Flows",
    "created_at": "2026-07-09T14:00:00+00:00",
    "body": REPORT_BODY_MARKDOWN,
}

REPORT_DETAILS: dict[int, dict[str, Any]] = {
    7: REPORT_DETAIL_PAYLOAD,
    6: {
        "id": 6,
        "slug": "levels-watch",
        "date": "2026-07-09",
        "title": "Levels Watch",
        "created_at": "2026-07-09T06:00:00+00:00",
        "body": "## Levels\nSupport at 100.",
    },
}
