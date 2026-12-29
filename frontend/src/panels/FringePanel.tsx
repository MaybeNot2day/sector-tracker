import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { SeriesSparkline } from "../components/viz/SeriesSparkline";
import { useBoard } from "../state/BoardContext";
import { fmtPct, fmtPrice, fmtShortDate, toneClass } from "../utils/format";

interface FringeOpenIdea {
  id: number;
  ticker: string;
  direction: string;
  thesis?: string;
  opened?: string;
  entry_price?: number | null;
  last?: number | null;
  unrealized_pct?: number | null;
  unrealized_usd?: number | null;
  stop_price?: number | null;
  target_price?: number | null;
}

interface FringeClosedIdea {
  id: number;
  ticker: string;
  direction: string;
  opened?: string;
  closed?: string | null;
  entry_price?: number | null;
  exit_price?: number | null;
  realized_pct?: number | null;
  realized_usd?: number | null;
  close_reason?: string | null;
}

interface FringePayload {
  open?: FringeOpenIdea[];
  closed?: FringeClosedIdea[];
  equity_curve?: Array<{ date: string; equity: number }>;
  summary?: {
    overall_pnl_pct?: number | null;
    open_count?: number;
    closed_count?: number;
    portfolio?: {
      equity?: number | null;
      return_pct?: number | null;
      realized_usd?: number | null;
      unrealized_usd?: number | null;
      invested_notional?: number | null;
      exposure_pct?: number | null;
    };
  };
  stats?: {
    trade_count?: number;
    win_rate_pct?: number | null;
    profit_factor?: number | null;
    avg_win_usd?: number | null;
    avg_loss_usd?: number | null;
    max_drawdown_pct?: number | null;
    sharpe_ratio?: number | null;
    risk_mode?: {
      mode?: string;
      breaker_active?: boolean;
      losing_streak?: number;
    };
  };
}

export function FringePanel(): React.ReactElement {
  const { selectSymbol } = useBoard();
  const [data, setData] = useState<FringePayload | null>(null);
  const [tab, setTab] = useState<"open" | "closed">("open");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<FringePayload>("/api/fringe", ac.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (!ac.signal.aborted) setError(String(err));
      });
    return () => ac.abort();
  }, []);

  const portfolio = data?.summary?.portfolio;
  const stats = data?.stats;
  const openItems = data?.open ?? [];
  const closedItems = data?.closed ?? [];
  const curve = data?.equity_curve ?? [];

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>Fringe Corner</strong>
        <button
          type="button"
          className={`pill-btn ${tab === "open" ? "active" : ""}`}
          onClick={() => setTab("open")}
        >
          Open ({openItems.length})
        </button>
        <button
          type="button"
          className={`pill-btn ${tab === "closed" ? "active" : ""}`}
          onClick={() => setTab("closed")}
        >
          Closed ({closedItems.length})
        </button>
      </div>

      <div className="panel-body">
        {error && !data && <div className="panel-empty neg">{error}</div>}
        {(portfolio || stats) && (
          <div className="kpi-strip">
            <div className="kpi-box">
              <div className="kpi-label">Equity</div>
              <div className="kpi-val">
                {portfolio?.equity !== null && portfolio?.equity !== undefined
                  ? `$${Math.round(portfolio.equity).toLocaleString("en-US")}`
                  : "—"}
              </div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">Return</div>
              <div className={`kpi-val ${toneClass(portfolio?.return_pct)}`}>
                {fmtPct(portfolio?.return_pct)}
              </div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">Win Rate</div>
              <div className="kpi-val">
                {stats?.win_rate_pct !== null && stats?.win_rate_pct !== undefined
                  ? `${stats.win_rate_pct.toFixed(0)}%`
                  : "—"}
              </div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">PF</div>
              <div className="kpi-val">
                {stats?.profit_factor !== null && stats?.profit_factor !== undefined
                  ? stats.profit_factor.toFixed(2)
                  : "—"}
              </div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">Mode</div>
              <div className="kpi-val" style={{ fontSize: 11 }}>
                {stats?.risk_mode?.mode ?? "NORMAL"}
              </div>
            </div>
          </div>
        )}

        {curve.length > 1 && (
          <div className="panel-pad" style={{ borderBottom: "1px solid var(--rule)" }}>
            <SeriesSparkline
              points={curve.map((c) => ({ date: c.date, value: c.equity }))}
              height={76}
              valueFmt={(v) => `$${Math.round(v).toLocaleString("en-US")}`}
            />
          </div>
        )}

        {tab === "open" ? (
          openItems.length === 0 ? (
            <div className="panel-empty">Book is currently flat (no open positions).</div>
          ) : (
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Side</th>
                  <th className="num">Entry</th>
                  <th className="num">Mark</th>
                  <th className="num">PnL</th>
                </tr>
              </thead>
              <tbody>
                {openItems.map((idea) => (
                  <tr key={idea.id}>
                    <td>
                      <button
                        type="button"
                        className="ticker-link"
                        onClick={() => selectSymbol({ symbol: idea.ticker })}
                      >
                        {idea.ticker}
                      </button>
                      <span className="sub-line">{fmtShortDate(idea.opened)}</span>
                    </td>
                    <td className={idea.direction === "long" ? "pos" : "neg"}>
                      {idea.direction.toUpperCase()}
                    </td>
                    <td className="num">{fmtPrice(idea.entry_price)}</td>
                    <td className="num">{fmtPrice(idea.last)}</td>
                    <td className={`num ${toneClass(idea.unrealized_pct)}`}>
                      {fmtPct(idea.unrealized_pct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : closedItems.length === 0 ? (
          <div className="panel-empty">No closed trades recorded yet.</div>
        ) : (
          <table className="bs-table">
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Side</th>
                <th className="num">In → Out</th>
                <th className="num">PnL</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {closedItems.slice(0, 40).map((idea) => (
                <tr key={idea.id}>
                  <td>
                    <button
                      type="button"
                      className="ticker-link"
                      onClick={() => selectSymbol({ symbol: idea.ticker })}
                    >
                      {idea.ticker}
                    </button>
                    <span className="sub-line">{fmtShortDate(idea.closed)}</span>
                  </td>
                  <td className={idea.direction === "long" ? "pos" : "neg"}>
                    {idea.direction.toUpperCase()}
                  </td>
                  <td className="num">
                    {fmtPrice(idea.entry_price)} → {fmtPrice(idea.exit_price)}
                  </td>
                  <td className={`num ${toneClass(idea.realized_pct)}`}>
                    {fmtPct(idea.realized_pct)}
                  </td>
                  <td className="muted" style={{ fontSize: 10 }}>
                    {idea.close_reason ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel-footer">
        <span>Paper ledger · agent desk</span>
        <span>{data?.summary?.closed_count ?? closedItems.length} closed total</span>
      </div>
    </div>
  );
}

