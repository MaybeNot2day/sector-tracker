import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { InlineBar } from "../components/viz/InlineBar";
import type { DeribitOptionsPayload } from "../types";
import { fmtCompactUsd, fmtCountdown, fmtNumber, fmtPrice } from "../utils/format";

export function DeribitGexPanel(): React.ReactElement {
  const [currency, setCurrency] = useState<"BTC" | "ETH">("BTC");
  const [tab, setTab] = useState<"expiries" | "gex">("expiries");
  const [selectedExpiry, setSelectedExpiry] = useState<string>("all");
  const [data, setData] = useState<DeribitOptionsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setError(null);
    fetchJson<DeribitOptionsPayload>(`/api/deribit-options?currency=${currency}`, ac.signal)
      .then((res) => {
        setData(res);
        setSelectedExpiry("all");
      })
      .catch((err) => {
        if (!ac.signal.aborted) setError(String(err));
      });
    return () => ac.abort();
  }, [currency]);

  const maxTotalOi = data?.expiries.reduce((m, e) => Math.max(m, e.total_oi), 0) ?? 0;
  const gexSlice = data?.gex_by_expiry[selectedExpiry] ?? data?.gex_by_expiry.all ?? null;
  const maxAbsGex = gexSlice?.strikes.reduce((m, s) => Math.max(m, Math.abs(s.net_gex_usd)), 0) ?? 0;

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>Deribit</strong>
        {(["BTC", "ETH"] as const).map((ccy) => (
          <button
            key={ccy}
            type="button"
            className={`pill-btn ${currency === ccy ? "active" : ""}`}
            onClick={() => setCurrency(ccy)}
          >
            {ccy}
          </button>
        ))}
        <span className="muted">|</span>
        <button
          type="button"
          className={`pill-btn ${tab === "expiries" ? "active" : ""}`}
          onClick={() => setTab("expiries")}
        >
          Expiries
        </button>
        <button
          type="button"
          className={`pill-btn ${tab === "gex" ? "active" : ""}`}
          onClick={() => setTab("gex")}
        >
          GEX Strikes
        </button>
        <span className="panel-toolbar-spacer" />
        {data?.spot && <span className="muted">spot {fmtPrice(data.spot, 0)}</span>}
      </div>

      <div className="panel-body">
        {!data && !error && <div className="panel-empty">Loading Deribit option book...</div>}
        {error && !data && <div className="panel-empty neg">Deribit unavailable ({error})</div>}

        {data && tab === "expiries" && (
          <>
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Expiry</th>
                  <th className="num">Calls</th>
                  <th className="num">Puts</th>
                  <th className="num" style={{ width: 92 }}>Total</th>
                  <th className="num">Value</th>
                  <th className="num">Share</th>
                  <th className="num">Gamma</th>
                </tr>
              </thead>
              <tbody>
                {data.expiries.map((exp) => (
                  <tr
                    key={exp.expiry_date}
                    className={`clickable ${exp.cadence === "Quarterly" ? "major-row" : ""}`}
                    onClick={() => {
                      setSelectedExpiry(exp.expiry_date);
                      setTab("gex");
                    }}
                  >
                    <td>
                      {new Date(`${exp.expiry_date}T00:00:00Z`).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                      <span className="sub-line">
                        {exp.cadence} expiry · 08:00 UTC · {fmtCountdown(exp.expiry_utc)}
                      </span>
                    </td>
                    <td className="num">{fmtNumber(exp.calls_oi, exp.calls_oi >= 100 ? 0 : 1)}</td>
                    <td className="num">{fmtNumber(exp.puts_oi, exp.puts_oi >= 100 ? 0 : 1)}</td>
                    <td className="num">
                      <InlineBar
                        value={exp.total_oi}
                        max={maxTotalOi}
                        text={fmtNumber(exp.total_oi, exp.total_oi >= 100 ? 0 : 1)}
                      />
                    </td>
                    <td className="num">{fmtCompactUsd(exp.notional_usd)}</td>
                    <td className="num">
                      {exp.oi_share_pct < 1 ? "<1%" : `${Math.round(exp.oi_share_pct)}%`}
                    </td>
                    <td className="num">
                      {exp.gamma_share_pct < 1 ? "<1%" : `${Math.round(exp.gamma_share_pct)}%`}
                    </td>
                  </tr>
                ))}
                {data.totals && (
                  <tr className="total-row">
                    <td>All expiries</td>
                    <td className="num">{fmtNumber(data.totals.calls_oi, 0)}</td>
                    <td className="num">{fmtNumber(data.totals.puts_oi, 0)}</td>
                    <td className="num">{fmtNumber(data.totals.total_oi, 0)}</td>
                    <td className="num">{fmtCompactUsd(data.totals.notional_usd)}</td>
                    <td className="num">100%</td>
                    <td className="num">100%</td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="panel-pad muted" style={{ fontSize: 10 }}>
              Open calls and puts in {currency} settling at 08:00 UTC. Value is at the index price,
              Share is of open interest, Gamma is each expiry&apos;s share of absolute dealer gamma.
              Click any row to inspect strike GEX.
            </div>
          </>
        )}

        {data && tab === "gex" && gexSlice && (
          <>
            <div className="panel-toolbar" style={{ background: "var(--bg-paper)" }}>
              <select
                className="mini-input"
                value={selectedExpiry}
                onChange={(e) => setSelectedExpiry(e.target.value)}
              >
                <option value="all">All expiries</option>
                {data.expiries.map((exp) => (
                  <option key={exp.expiry_date} value={exp.expiry_date}>
                    {exp.expiry_date} ({exp.cadence})
                  </option>
                ))}
              </select>
            </div>

            <div className="kpi-strip">
              <div className="kpi-box">
                <div className="kpi-label">Call Wall</div>
                <div className="kpi-val pos">{fmtPrice(gexSlice.call_wall, 0)}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Put Wall</div>
                <div className="kpi-val neg">{fmtPrice(gexSlice.put_wall, 0)}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Zero Gamma</div>
                <div className="kpi-val warn">{fmtPrice(gexSlice.zero_gamma, 0)}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Max Pain</div>
                <div className="kpi-val">{fmtPrice(gexSlice.max_pain, 0)}</div>
              </div>
            </div>

            <table className="bs-table">
              <thead>
                <tr>
                  <th className="num">Strike</th>
                  <th className="num">Call OI</th>
                  <th className="num">Put OI</th>
                  <th style={{ width: 110 }}>Net GEX</th>
                  <th className="num">$ GEX</th>
                </tr>
              </thead>
              <tbody>
                {gexSlice.strikes.map((row) => (
                  <tr key={row.strike}>
                    <td className="num" style={{ fontWeight: 600 }}>
                      {fmtNumber(row.strike, 0)}
                    </td>
                    <td className="num">{fmtNumber(row.call_oi, 0)}</td>
                    <td className="num">{fmtNumber(row.put_oi, 0)}</td>
                    <td>
                      <div className="bar-track">
                        <div
                          className={row.net_gex_usd >= 0 ? "bar-fill-pos" : "bar-fill-neg"}
                          style={{
                            width: `${maxAbsGex > 0 ? Math.min(100, (Math.abs(row.net_gex_usd) / maxAbsGex) * 100) : 0}%`,
                          }}
                        />
                      </div>
                    </td>
                    <td className={`num ${row.net_gex_usd >= 0 ? "pos" : "neg"}`}>
                      {fmtCompactUsd(row.net_gex_usd, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="panel-footer">
        <span>Deribit public API · refreshed every 5m</span>
        <span>{data?.is_stale ? "stale snapshot" : "live"}</span>
      </div>
    </div>
  );
}
