import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { fmtShortDate } from "../utils/format";

interface ReleaseInfo {
  actual?: number | string | null;
  forecast?: number | string | null;
  previous?: number | string | null;
  unit?: string | null;
  importance?: number | null;
  country?: string | null;
}

interface KeyDateItem {
  id: number | string;
  date: string;
  time?: string | null;
  title: string;
  category?: string;
  release?: ReleaseInfo | null;
}

interface KeyDatesResponse {
  key_dates?: KeyDateItem[];
}

export function CatalystsPanel(): React.ReactElement {
  const [items, setItems] = useState<KeyDateItem[]>([]);
  const [filter, setFilter] = useState<"all" | "today" | "macro">("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<KeyDatesResponse>("/api/key-dates?days=90&limit=200", ac.signal)
      .then((res) => setItems(Array.isArray(res.key_dates) ? res.key_dates : []))
      .catch((err) => {
        if (!ac.signal.aborted) setError(String(err));
      });
    return () => ac.abort();
  }, []);

  const todayIso = new Date().toISOString().slice(0, 10);
  const filtered = items.filter((item) => {
    if (filter === "today") return item.date === todayIso;
    if (filter === "macro") return (item.category ?? "").toUpperCase() === "MACRO" || Boolean(item.release);
    return true;
  });

  const formatReleaseVal = (val: number | string | null | undefined, unit?: string | null) => {
    if (val === null || val === undefined || val === "") return "—";
    return `${val}${unit ?? ""}`;
  };

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>Catalysts</strong>
        <span className="panel-toolbar-spacer" />
        {(["all", "today", "macro"] as const).map((f) => (
          <button
            key={f}
            type="button"
            className={`pill-btn ${filter === f ? "active" : ""}`}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "Upcoming" : f === "today" ? "Today" : "Macro"}
          </button>
        ))}
      </div>

      <div className="panel-body">
        {error && !items.length && <div className="panel-empty neg">Calendar unavailable ({error})</div>}
        {!error && filtered.length === 0 && (
          <div className="panel-empty">No scheduled catalysts for this filter.</div>
        )}
        {filtered.length > 0 && (
          <table className="bs-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Event</th>
                <th className="num">Act</th>
                <th className="num">Est</th>
                <th className="num">Prev</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const rel = item.release;
                const isToday = item.date === todayIso;
                const hasActual = rel && rel.actual !== null && rel.actual !== undefined && rel.actual !== "";
                return (
                  <tr key={`${item.id}-${item.date}`} className={isToday ? "active-row" : ""}>
                    <td>
                      {fmtShortDate(item.date)}
                      {item.time && <span className="sub-line">{item.time}</span>}
                    </td>
                    <td>
                      {item.title}
                      <span className="sub-line">
                        {item.category ?? "EVENT"}
                        {rel?.country ? ` · ${rel.country}` : ""}
                        {rel?.importance && rel.importance >= 1 ? " · ★".repeat(Math.min(3, rel.importance)) : ""}
                      </span>
                    </td>
                    <td className={`num ${hasActual ? "pos" : "muted"}`} style={{ fontWeight: hasActual ? 600 : 400 }}>
                      {rel ? formatReleaseVal(rel.actual, rel.unit) : "—"}
                    </td>
                    <td className="num muted">{rel ? formatReleaseVal(rel.forecast, rel.unit) : "—"}</td>
                    <td className="num muted">{rel ? formatReleaseVal(rel.previous, rel.unit) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel-footer">
        <span>{filtered.length} events</span>
        <span>Reports + TradingView Econ Calendar</span>
      </div>
    </div>
  );
}
