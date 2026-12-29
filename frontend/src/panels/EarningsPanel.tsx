import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { useBoard } from "../state/BoardContext";
import { fmtPct, fmtShortDate } from "../utils/format";

interface EarningsItem {
  symbol: string;
  name?: string;
  session?: string;
  eps_estimate?: string | number | null;
  market_cap?: number | null;
  implied_move_pct?: number | null;
  held?: boolean;
  on_board?: boolean;
}

interface EarningsDay {
  date: string;
  weekday?: string;
  reports?: EarningsItem[];
  total?: number;
  more?: number;
}

interface EarningsResponse {
  week_start?: string;
  days?: EarningsDay[];
}

function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function EarningsPanel(): React.ReactElement {
  const { selectSymbol } = useBoard();
  const [start, setStart] = useState<string | null>(null);
  const [data, setData] = useState<EarningsResponse | null>(null);
  const [heldOnly, setHeldOnly] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    const q = start ? `?start=${encodeURIComponent(start)}` : "";
    fetchJson<EarningsResponse>(`/api/earnings${q}`, ac.signal)
      .then((res) => setData(res))
      .catch(() => setData(null));
    return () => ac.abort();
  }, [start]);

  const currentMonday = data?.week_start ?? start;
  const days = data?.days ?? [];

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>Earnings</strong>
        <button
          type="button"
          className="pill-btn"
          onClick={() => currentMonday && setStart(addDays(currentMonday, -7))}
        >
          ◂ Prev
        </button>
        <button type="button" className="pill-btn" onClick={() => setStart(null)}>
          This week
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() => currentMonday && setStart(addDays(currentMonday, 7))}
        >
          Next ▸
        </button>
        <span className="panel-toolbar-spacer" />
        <button
          type="button"
          className={`pill-btn ${heldOnly ? "active" : ""}`}
          onClick={() => setHeldOnly((v) => !v)}
        >
          Held
        </button>
      </div>

      <div className="panel-body">
        {!data && <div className="panel-empty">Loading earnings calendar...</div>}
        {days.map((day) => {
          const allItems = day.reports ?? [];
          const shown = heldOnly ? allItems.filter((i) => i.held || i.on_board) : allItems;
          if (!shown.length) return null;
          return (
            <div key={day.date}>
              <div
                style={{
                  padding: "4px 6px",
                  background: "var(--bg-subtle)",
                  borderBottom: "1px solid var(--rule)",
                  fontWeight: 600,
                  fontSize: 10,
                }}
              >
                {day.weekday ? `${day.weekday} · ` : ""}
                {fmtShortDate(day.date)} ({shown.length}
                {day.more ? ` +${day.more}` : ""})
              </div>
              <table className="bs-table">
                <tbody>
                  {shown.slice(0, 25).map((item, idx) => (
                    <tr
                      key={`${day.date}-${item.symbol}-${idx}`}
                      className="clickable"
                      onClick={() =>
                        selectSymbol({
                          symbol: item.symbol,
                          provider: "yahoo",
                          assetType: "equity",
                          name: item.name,
                        })
                      }
                    >
                      <td style={{ width: 68 }}>
                        <strong>{item.symbol}</strong>
                        {(item.held || item.on_board) && <span className="pos"> ●</span>}
                      </td>
                      <td className="ink2" style={{ whiteSpace: "normal" }}>
                        {item.name || "—"}
                      </td>
                      <td className="num muted" style={{ width: 42 }}>
                        {(item.session || "—").toUpperCase()}
                      </td>
                      <td className="num" style={{ width: 58 }}>
                        {item.eps_estimate !== null && item.eps_estimate !== undefined
                          ? typeof item.eps_estimate === "number"
                            ? `$${item.eps_estimate.toFixed(2)}`
                            : item.eps_estimate
                          : "—"}
                      </td>
                      <td className="num muted" style={{ width: 52 }}>
                        {item.implied_move_pct !== null && item.implied_move_pct !== undefined
                          ? `±${fmtPct(Math.abs(item.implied_move_pct), 1, false)}`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>

      <div className="panel-footer">
        <span>Week of {currentMonday ? fmtShortDate(currentMonday) : "—"}</span>
        <span>Click row → chart</span>
      </div>
    </div>
  );
}

