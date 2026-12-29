import React, { useEffect, useRef, useState } from "react";
import { DESK_LIST, LAUNCHABLE_PANELS, type DeskId } from "../layout/presets";
import { PANEL_TITLES, useBoard } from "../state/BoardContext";
import { fmtRelativeAgo, toneClass } from "../utils/format";

interface TopBarProps {
  desk: DeskId;
  onSelectDesk: (desk: DeskId) => void;
  onResetDesk: () => void;
  onOpenPalette: () => void;
}

export function TopBar({
  desk,
  onSelectDesk,
  onResetDesk,
  onOpenPalette,
}: TopBarProps): React.ReactElement {
  const {
    macroTape,
    freshness,
    lastUpdatedAt,
    staleCount,
    wsConnected,
    uiVersionChanged,
    theme,
    toggleTheme,
    openPanel,
  } = useBoard();
  const [menuOpen, setMenuOpen] = useState<"panels" | "telemetry" | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setMenuOpen(null);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, []);

  const editionDate = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const freshLabel =
    freshness === "fresh"
      ? `LIVE · ${fmtRelativeAgo(lastUpdatedAt)}`
      : freshness === "partial"
        ? `PARTIAL (${staleCount})`
        : freshness === "stale"
          ? "STALE"
          : freshness === "error"
            ? "OFFLINE"
            : "CONNECTING";

  return (
    <header className="topbar" ref={barRef}>
      <div className="masthead">
        <span className="masthead-title">Cross-Asset Broadsheet</span>
        <span className="masthead-edition">{editionDate}</span>
      </div>

      <nav className="desk-tabs" aria-label="Workspace desks">
        {DESK_LIST.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`desk-tab ${desk === item.id ? "active" : ""}`}
            onClick={() => onSelectDesk(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="macro-ribbon" aria-label="Macro tape">
        {macroTape.map((item) => {
          const chg = item.change_pct ?? item.change_abs ?? null;
          const displayVal = item.unit === "yield" ? `${item.last.toFixed(2)}%` : item.last.toFixed(2);
          const toneRaw = item.invert_tone && chg !== null ? -chg : chg;
          return (
            <span key={item.symbol} className="macro-chip">
              <span className="macro-chip-label">{item.label}</span>
              <strong>{displayVal}</strong>
              {chg !== null && (
                <span className={toneClass(toneRaw)}>
                  {item.change_pct !== null && item.change_pct !== undefined
                    ? `${chg > 0 ? "+" : ""}${chg.toFixed(1)}%`
                    : `${chg > 0 ? "+" : ""}${chg.toFixed(2)}`}
                </span>
              )}
            </span>
          );
        })}
      </div>

      <div className="topbar-actions">
        {uiVersionChanged && (
          <button
            type="button"
            className="tool-btn active"
            onClick={() => window.location.reload()}
          >
            New edition ↻
          </button>
        )}

        <button type="button" className="tool-btn" onClick={onOpenPalette}>
          ⌘K Search
        </button>

        <div className="popover-anchor">
          <button
            type="button"
            className={`tool-btn ${menuOpen === "panels" ? "active" : ""}`}
            onClick={() => setMenuOpen((m) => (m === "panels" ? null : "panels"))}
          >
            + Panel
          </button>
          {menuOpen === "panels" && (
            <div className="dropdown-panel">
              {LAUNCHABLE_PANELS.map((panelId) => (
                <div key={panelId} className="dropdown-row">
                  <button
                    type="button"
                    className="dropdown-open-btn"
                    onClick={() => {
                      openPanel(panelId);
                      setMenuOpen(null);
                    }}
                  >
                    {PANEL_TITLES[panelId]}
                  </button>
                  <button
                    type="button"
                    className="dropdown-float-btn"
                    onClick={() => {
                      openPanel(panelId, undefined, undefined, true);
                      setMenuOpen(null);
                    }}
                  >
                    Float
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="tool-btn" onClick={onResetDesk} title="Reset current desk layout">
          Reset
        </button>

        <button type="button" className="tool-btn" onClick={toggleTheme}>
          {theme === "paper" ? "Dark" : "Paper"}
        </button>

        <a href="/legacy" className="tool-btn" title="Open previous UI">
          Legacy
        </a>

        <div className="popover-anchor">
          <button
            type="button"
            className="fresh-pill"
            onClick={() => setMenuOpen((m) => (m === "telemetry" ? null : "telemetry"))}
          >
            <span className={`fresh-dot ${freshness}`} />
            <span>{freshLabel}</span>
          </button>
          {menuOpen === "telemetry" && (
            <div className="dropdown-panel telemetry-card">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Feed Telemetry</div>
              <div className="telemetry-kv">
                <span className="ink2">Status</span>
                <strong>{freshness.toUpperCase()}</strong>
              </div>
              <div className="telemetry-kv">
                <span className="ink2">WebSocket</span>
                <span>{wsConnected ? "connected" : "reconnecting"}</span>
              </div>
              <div className="telemetry-kv">
                <span className="ink2">Stale quotes</span>
                <span>{staleCount}</span>
              </div>
              <div className="telemetry-kv">
                <span className="ink2">Last update</span>
                <span>{lastUpdatedAt ? `${fmtRelativeAgo(lastUpdatedAt)} ago` : "—"}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
