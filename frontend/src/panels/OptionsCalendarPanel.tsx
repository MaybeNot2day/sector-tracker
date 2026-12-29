import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import type { OptionsCalendarPayload } from "../types";
import { fmtCountdown, fmtLocalClock } from "../utils/format";

export function OptionsCalendarPanel(): React.ReactElement {
  const [data, setData] = useState<OptionsCalendarPayload | null>(null);
  const [enabled, setEnabled] = useState<Record<string, boolean>>({
    opex: true,
    vix: true,
    cme_btc: true,
  });

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<OptionsCalendarPayload>("/api/options-calendar?months=12", ac.signal)
      .then((res) => setData(res))
      .catch(() => setData(null));
    return () => ac.abort();
  }, []);

  const toggle = (k: string) => setEnabled((prev) => ({ ...prev, [k]: !prev[k] }));
  const events = (data?.events ?? []).filter((e) => enabled[e.kind]);

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>US Options Calendar</strong>
        <span className="panel-toolbar-spacer" />
        {(
          [
            { k: "opex", label: "OpEx" },
            { k: "vix", label: "VIX" },
            { k: "cme_btc", label: "CME BTC" },
          ] as const
        ).map(({ k, label }) => (
          <button
            key={k}
            type="button"
            className={`pill-btn ${enabled[k] ? "active" : ""}`}
            onClick={() => toggle(k)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="panel-body">
        {data && (
          <div style={{ padding: "6px 8px", borderBottom: "1px solid var(--rule)", fontSize: 10, color: "var(--ink-2)" }}>
            <div><strong>VIX expiries:</strong> {data.rules.vix}</div>
            <div style={{ marginTop: 2 }}><strong>CME Bitcoin:</strong> {data.rules.cme_btc}</div>
          </div>
        )}

        <table className="bs-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>What ends</th>
              <th className="num">Ends</th>
              <th className="num">Time left</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => (
              <tr key={ev.id} className={ev.is_major ? "major-row" : ""}>
                <td>
                  {new Date(`${ev.date}T00:00:00Z`).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </td>
                <td>
                  {ev.title}
                  {ev.note && <span className="sub-line">{ev.note}</span>}
                </td>
                <td className="num muted">{fmtLocalClock(ev.ends_utc)}</td>
                <td className="num">{fmtCountdown(ev.ends_utc)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel-footer">
        <span>{events.length} scheduled settlements</span>
        <span>Deterministic NYSE / CME rules</span>
      </div>
    </div>
  );
}
