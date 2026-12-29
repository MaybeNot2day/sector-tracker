import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { EtfFlowChart } from "../components/viz/EtfFlowChart";
import { ZScoreSlider } from "../components/viz/ZScoreSlider";
import type { CryptoEtfFlowsPayload } from "../types";
import { fmtCompactUsd, fmtShortDate, fmtZScore, toneClass } from "../utils/format";

export function EtfFlowsPanel(): React.ReactElement {
  const [data, setData] = useState<CryptoEtfFlowsPayload | null>(null);
  const [assetCode, setAssetCode] = useState("BTC");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<CryptoEtfFlowsPayload>("/api/crypto-etf-flows", ac.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (!ac.signal.aborted) setError(String(err));
      });
    return () => ac.abort();
  }, []);

  const assets = data?.assets ?? [];
  const current = assets.find((a) => a.asset === assetCode) ?? assets[0] ?? null;

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>ETF flows</strong>
        <span className="muted">·</span>
        {(["BTC", "ETH", "SOL"] as const).map((code) => (
          <button
            key={code}
            type="button"
            className={`pill-btn ${assetCode === code ? "active" : ""}`}
            onClick={() => setAssetCode(code)}
          >
            {code}
          </button>
        ))}
        <span className="panel-toolbar-spacer" />
        {current?.settled_up_to && (
          <span className="muted" style={{ fontSize: 10 }}>
            settled {fmtShortDate(current.settled_up_to)}
          </span>
        )}
      </div>

      <div className="panel-body">
        {!data && !error && <div className="panel-empty">Loading Farside spot ETF flows...</div>}
        {error && !data && <div className="panel-empty neg">ETF flows unavailable ({error})</div>}
        {current && (
          <>
            {current.summary && (
              <table className="bs-table">
                <thead>
                  <tr>
                    <th />
                    <th className="num">Net flow</th>
                    <th className="num">Average</th>
                    <th className="num">z</th>
                    <th style={{ width: 104 }}>−3 · 0 · +3</th>
                    <th>Reading</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { key: "day" as const, label: "Day" },
                    { key: "week" as const, label: "Week (5 days)" },
                    { key: "month" as const, label: "Month (21 days)" },
                  ].map(({ key, label }) => {
                    const row = current.summary?.[key];
                    if (!row) return null;
                    return (
                      <tr key={key}>
                        <td style={{ fontWeight: 500 }}>{label}</td>
                        <td className={`num ${toneClass(row.flow_usd)}`} style={{ fontWeight: 600 }}>
                          {fmtCompactUsd(row.flow_usd, true)}
                        </td>
                        <td className="num muted">{fmtCompactUsd(row.avg_usd, true)}</td>
                        <td className={`num ${toneClass(row.z_score)}`}>{fmtZScore(row.z_score)}</td>
                        <td>
                          <ZScoreSlider z={row.z_score} />
                        </td>
                        <td className="ink2">{row.label}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            <div className="panel-pad" style={{ borderBottom: "1px solid var(--rule)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, marginBottom: 4 }}>
                <strong>Net flow a week</strong>
                {current.weekly_span && (
                  <span className="muted">
                    {fmtShortDate(current.weekly_span.start_date)} – {fmtShortDate(current.weekly_span.end_date)}
                  </span>
                )}
              </div>
              <EtfFlowChart series={current.weekly_series ?? []} />
            </div>

            {current.by_fund && current.recent_dates && current.by_fund.length > 0 && (
              <table className="bs-table">
                <thead>
                  <tr>
                    <th>By fund</th>
                    {current.recent_dates.map((d) => (
                      <th key={d} className="num">
                        {fmtShortDate(d)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {current.by_fund.map((fund) => (
                    <tr key={fund.ticker}>
                      <td>
                        <strong>{fund.ticker}</strong>{" "}
                        <span className="muted">· {fund.issuer}</span>
                      </td>
                      {fund.flows.map((val, i) => (
                        <td key={i} className={`num ${val === 0 ? "muted" : toneClass(val)}`}>
                          {fmtCompactUsd(val, true)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {current.other_funds && current.other_funds.count > 0 && (
                    <tr>
                      <td className="muted">Other funds ({current.other_funds.count})</td>
                      {current.other_funds.flows.map((val, i) => (
                        <td key={i} className={`num ${val === 0 ? "muted" : toneClass(val)}`}>
                          {fmtCompactUsd(val, true)}
                        </td>
                      ))}
                    </tr>
                  )}
                  {current.all_funds && (
                    <tr className="total-row">
                      <td>All funds</td>
                      {current.all_funds.flows.map((val, i) => (
                        <td key={i} className={`num ${toneClass(val)}`}>
                          {fmtCompactUsd(val, true)}
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>

      <div className="panel-footer">
        <span>Farside | settled up to {current?.settled_up_to ? fmtShortDate(current.settled_up_to) : "—"}</span>
        <span>{data?.is_stale ? "stale cache" : "live"}</span>
      </div>
    </div>
  );
}
