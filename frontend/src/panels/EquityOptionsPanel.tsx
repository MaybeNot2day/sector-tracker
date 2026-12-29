import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { useBoard } from "../state/BoardContext";
import { fmtCompactUsd, fmtNumber, fmtPrice } from "../utils/format";

interface StrikeItem {
  strike: number;
  net_gex?: number;
  gex?: number;
  call_oi?: number;
  put_oi?: number;
}

interface EquityOptionsResponse {
  symbol?: string;
  expiration?: string;
  expirations?: string[];
  spot?: number | null;
  metrics?: {
    atm_iv?: number | null;
    put_call_oi?: number | null;
    net_gex?: number | null;
    call_wall?: number | null;
    put_wall?: number | null;
    max_pain?: number | null;
    call_oi?: number | null;
    put_oi?: number | null;
  };
  strikes?: StrikeItem[];
}

export function EquityOptionsPanel(): React.ReactElement {
  const { activeSymbol, selectSymbol } = useBoard();
  const [symbol, setSymbol] = useState(
    activeSymbol.assetType === "equity" || activeSymbol.assetType === "etf"
      ? activeSymbol.symbol
      : "SPY",
  );
  const [expiration, setExpiration] = useState<string>("");
  const [data, setData] = useState<EquityOptionsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeSymbol.assetType === "equity" || activeSymbol.assetType === "etf") {
      setSymbol(activeSymbol.symbol);
      setExpiration("");
    }
  }, [activeSymbol.symbol, activeSymbol.assetType]);

  useEffect(() => {
    const ac = new AbortController();
    setError(null);
    const q = expiration ? `?expiration=${encodeURIComponent(expiration)}` : "";
    fetchJson<EquityOptionsResponse>(`/api/options/${encodeURIComponent(symbol)}${q}`, ac.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (!ac.signal.aborted) {
          setData(null);
          setError(String(err));
        }
      });
    return () => ac.abort();
  }, [symbol, expiration]);

  const strikes = data?.strikes ?? [];
  const maxAbs = strikes.reduce((m, s) => Math.max(m, Math.abs(s.net_gex ?? s.gex ?? 0)), 0);
  const metrics = data?.metrics;

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>{symbol} Options</strong>
        {(["SPY", "QQQ", "NVDA"] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={`pill-btn ${symbol === t ? "active" : ""}`}
            onClick={() => {
              setSymbol(t);
              setExpiration("");
              selectSymbol({
                symbol: t,
                provider: "yahoo",
                assetType: t === "NVDA" ? "equity" : "etf",
              });
            }}
          >
            {t}
          </button>
        ))}
        {data?.expirations && data.expirations.length > 0 && (
          <select
            className="mini-input"
            value={expiration || data.expiration || ""}
            onChange={(e) => setExpiration(e.target.value)}
          >
            {data.expirations.map((exp) => (
              <option key={exp} value={exp}>
                {exp}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="panel-body">
        {error && (
          <div className="editorial-box">
            <h3>Options snapshot unavailable for {symbol}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {error}. Configure <code>MARKETDATA_TOKEN</code> on the server for live US equity option chains,
              or use the Deribit Options panel for keyless BTC/ETH GEX.
            </p>
          </div>
        )}
        {!data && !error && <div className="panel-empty">Loading option chain...</div>}
        {data && (
          <>
            <div className="kpi-strip">
              <div className="kpi-box">
                <div className="kpi-label">Spot</div>
                <div className="kpi-val">{fmtPrice(data.spot)}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Call Wall</div>
                <div className="kpi-val pos">{fmtPrice(metrics?.call_wall, 0)}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Put Wall</div>
                <div className="kpi-val neg">{fmtPrice(metrics?.put_wall, 0)}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Max Pain</div>
                <div className="kpi-val warn">{fmtPrice(metrics?.max_pain, 0)}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Net GEX</div>
                <div className={`kpi-val ${(metrics?.net_gex ?? 0) >= 0 ? "pos" : "neg"}`}>
                  {fmtCompactUsd(metrics?.net_gex, true)}
                </div>
              </div>
            </div>

            {strikes.length > 0 && (
              <table className="bs-table">
                <thead>
                  <tr>
                    <th className="num">Strike</th>
                    <th className="num">Call OI</th>
                    <th className="num">Put OI</th>
                    <th style={{ width: 96 }}>Net GEX</th>
                    <th className="num">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {strikes.slice(0, 40).map((row) => {
                    const gex = row.net_gex ?? row.gex ?? 0;
                    return (
                      <tr key={row.strike}>
                        <td className="num">{fmtNumber(row.strike, 1)}</td>
                        <td className="num">{fmtNumber(row.call_oi ?? 0, 0)}</td>
                        <td className="num">{fmtNumber(row.put_oi ?? 0, 0)}</td>
                        <td>
                          <div className="bar-track">
                            <div
                              className={gex >= 0 ? "bar-fill-pos" : "bar-fill-neg"}
                              style={{
                                width: `${maxAbs > 0 ? Math.min(100, (Math.abs(gex) / maxAbs) * 100) : 0}%`,
                              }}
                            />
                          </div>
                        </td>
                        <td className={`num ${gex >= 0 ? "pos" : "neg"}`}>
                          {fmtCompactUsd(gex, true)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>

      <div className="panel-footer">
        <span>MarketData.app equity options</span>
        <span>{data?.expiration ?? "—"}</span>
      </div>
    </div>
  );
}

