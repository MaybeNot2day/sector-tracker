import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { useBoard } from "../state/BoardContext";
import type { MacroMatrixPayload } from "../types";
import { fmtMacroVal, fmtShortDate, fmtZScore, zCellClass } from "../utils/format";
import { BtcGoldCard, BtcLiquidityCard, MacroRowCard } from "./MacroInspectorCard";

export function MacroMatrixPanel(): React.ReactElement {
  const { openPanel } = useBoard();
  const [data, setData] = useState<MacroMatrixPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState<{ left: number; top: number }>({ left: 40, top: 80 });

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<MacroMatrixPayload>("/api/macro-matrix", ac.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (!ac.signal.aborted) setError(String(err));
      });
    return () => ac.abort();
  }, []);

  const positionOverlay = (rect: DOMRect) => {
    const overlayW = 560;
    const left =
      rect.left > overlayW + 16
        ? rect.left - overlayW - 10
        : Math.min(window.innerWidth - overlayW - 12, rect.right + 10);
    const top = Math.max(44, Math.min(window.innerHeight - 440, rect.top - 40));
    setHoverPos({ left: Math.max(12, left), top });
  };

  const pinDetail = (rowId: string, label: string) => {
    setHoverId(null);
    openPanel("macro-detail", label, { rowId }, true);
  };

  const hoveredRow = hoverId ? data?.rows.find((r) => r.id === hoverId) : undefined;
  const hoveredBtcLiq = hoverId === "btc_vs_fed_liquidity" ? data?.benchmarks.btc_vs_fed_liquidity : undefined;
  const hoveredBtcGold = hoverId === "btc_vs_gold" ? data?.benchmarks.btc_vs_gold : undefined;

  return (
    <div className="panel" onMouseLeave={() => setHoverId(null)}>
      <div className="panel-body">
        {!data && !error && <div className="panel-empty">Computing multi-horizon z-scores from FRED &amp; Yahoo...</div>}
        {error && !data && <div className="panel-empty neg">Macro matrix unavailable ({error})</div>}
        {data && (
          <>
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Series</th>
                  <th className="num">Value</th>
                  <th className="num">Week</th>
                  <th className="num">2y</th>
                  <th className="num">10y</th>
                  <th className="num">30y</th>
                  <th className="num">50y</th>
                  <th className="num">Span</th>
                  <th className="num">As of</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="clickable"
                    onMouseEnter={(e) => {
                      positionOverlay(e.currentTarget.getBoundingClientRect());
                      setHoverId(row.id);
                    }}
                    onClick={() => pinDetail(row.id, row.label)}
                  >
                    <td style={{ fontWeight: 500 }}>{row.label}</td>
                    <td className="num">{fmtMacroVal(row.value, row.unit)}</td>
                    <td
                      className={`num ${
                        row.week_change === null
                          ? "muted"
                          : row.week_change > 0
                            ? "neg"
                            : row.week_change < 0
                              ? "pos"
                              : ""
                      }`}
                    >
                      {row.week_change === null || !row.week_change_unit
                        ? "—"
                        : `${row.week_change > 0 ? "+" : ""}${row.week_change.toFixed(row.week_change_unit === "%" ? 0 : 2)}${row.week_change_unit === "%" ? "%" : ""}`}
                    </td>
                    <td className={`num ${zCellClass(row.z_2y)}`}>{fmtZScore(row.z_2y)}</td>
                    <td className={`num ${zCellClass(row.z_10y)}`}>{fmtZScore(row.z_10y)}</td>
                    <td className={`num ${zCellClass(row.z_30y)}`}>{fmtZScore(row.z_30y)}</td>
                    <td className={`num ${zCellClass(row.z_50y)}`}>{fmtZScore(row.z_50y)}</td>
                    <td className="num muted">{Math.round(row.span_years)}y</td>
                    <td className="num muted">{fmtShortDate(row.as_of)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="bs-table" style={{ marginTop: 4, borderTop: "1px solid var(--rule-strong)" }}>
              <thead>
                <tr>
                  <th>Bitcoin against</th>
                  <th className="num">z</th>
                  <th>Reading</th>
                  <th className="num">As of</th>
                </tr>
              </thead>
              <tbody>
                {data.benchmarks.btc_vs_gold && (
                  <tr
                    className="clickable"
                    onMouseEnter={(e) => {
                      positionOverlay(e.currentTarget.getBoundingClientRect());
                      setHoverId("btc_vs_gold");
                    }}
                    onClick={() => pinDetail("btc_vs_gold", "BTC vs Gold (2y)")}
                  >
                    <td>Gold (2 years)</td>
                    <td className={`num ${zCellClass(data.benchmarks.btc_vs_gold.z)}`}>
                      {fmtZScore(data.benchmarks.btc_vs_gold.z)}
                    </td>
                    <td className="ink2">{data.benchmarks.btc_vs_gold.band}</td>
                    <td className="num muted">{fmtShortDate(data.benchmarks.btc_vs_gold.as_of)}</td>
                  </tr>
                )}
                {data.benchmarks.btc_vs_fed_liquidity && (
                  <tr
                    className="clickable"
                    onMouseEnter={(e) => {
                      positionOverlay(e.currentTarget.getBoundingClientRect());
                      setHoverId("btc_vs_fed_liquidity");
                    }}
                    onClick={() => pinDetail("btc_vs_fed_liquidity", "BTC vs Fed Net Liquidity")}
                  >
                    <td>Fed net liquidity</td>
                    <td className={`num ${zCellClass(data.benchmarks.btc_vs_fed_liquidity.z)}`}>
                      {fmtZScore(data.benchmarks.btc_vs_fed_liquidity.z)}
                    </td>
                    <td className="ink2">{data.benchmarks.btc_vs_fed_liquidity.band}</td>
                    <td className="num muted">
                      {fmtShortDate(data.benchmarks.btc_vs_fed_liquidity.reading_date)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="panel-footer">
        <span>z-score over each stretch (risk-signed)</span>
        <span>
          {data?.is_stale ? "stale cache · " : ""}hover preview · click to pin
        </span>
      </div>

      {(hoveredRow || hoveredBtcLiq || hoveredBtcGold) && (
        <div
          className="macro-hover-overlay"
          style={{ left: hoverPos.left, top: hoverPos.top }}
        >
          {hoveredRow && <MacroRowCard row={hoveredRow} footerHint="Click the row to keep this open" />}
          {hoveredBtcLiq && (
            <BtcLiquidityCard data={hoveredBtcLiq} footerHint="Click the row to keep this open" />
          )}
          {hoveredBtcGold && (
            <BtcGoldCard data={hoveredBtcGold} footerHint="Click the row to keep this open" />
          )}
        </div>
      )}
    </div>
  );
}
