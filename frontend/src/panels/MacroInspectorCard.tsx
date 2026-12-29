import React, { useEffect, useState } from "react";
import type { IDockviewPanelProps } from "dockview-react";
import { BellCurve } from "../components/viz/BellCurve";
import { SeriesSparkline } from "../components/viz/SeriesSparkline";
import { fetchJson } from "../api/client";
import type {
  BtcVsFedLiquidityBenchmark,
  BtcVsGoldBenchmark,
  MacroMatrixPayload,
  MacroMatrixRow,
} from "../types";
import {
  fmtFullDate,
  fmtMacroVal,
  fmtNumber,
  fmtPrice,
  fmtZScore,
  stateBadgeKind,
} from "../utils/format";

const HORIZON_ORDER = ["2y", "5y", "10y", "max"] as const;

export function MacroRowCard({
  row,
  footerHint,
}: {
  row: MacroMatrixRow;
  footerHint?: string;
}): React.ReactElement {
  const available = HORIZON_ORDER.filter((h) => Boolean(row.history[h]?.points?.length));
  const [horizonIdx, setHorizonIdx] = useState(
    Math.max(0, available.indexOf("5y") >= 0 ? available.indexOf("5y") : 0),
  );
  const safeIdx = Math.min(horizonIdx, Math.max(0, available.length - 1));
  const activeHorizon = available[safeIdx] ?? "2y";
  const series = row.history[activeHorizon];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (available.length <= 1) return;
      if (e.key === "ArrowLeft") setHorizonIdx((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight") setHorizonIdx((i) => Math.min(available.length - 1, i + 1));
    };
    if (!footerHint) {
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    return undefined;
  }, [available.length, footerHint]);

  const badge = stateBadgeKind(row.state);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg-paper)" }}>
      <div className="macro-card-head">
        <span>{row.label}</span>
        <span className="muted" style={{ color: "var(--chrome-muted)", fontWeight: 400 }}>
          {row.source_note}
        </span>
      </div>

      <div className="macro-card-grid" style={{ flex: 1, overflow: "auto" }}>
        <div className="macro-card-col">
          <p style={{ margin: "0 0 8px", fontFamily: "var(--font-sans)", fontSize: 11.5, color: "var(--ink-2)" }}>
            {row.description}
          </p>

          <div className="kv-line">
            <span className="ink2">Value</span>
            <strong>{fmtMacroVal(row.value, row.unit)}</strong>
          </div>
          {row.week_before !== null && (
            <div className="kv-line">
              <span className="ink2">A week before</span>
              <span>{fmtMacroVal(row.week_before, row.unit)}</span>
            </div>
          )}
          {row.week_change !== null && row.week_change_unit && (
            <div className="kv-line">
              <span className="ink2">Week</span>
              <span className={row.week_change > 0 ? "neg" : row.week_change < 0 ? "pos" : ""}>
                {row.week_change > 0 ? "+" : ""}
                {row.week_change.toFixed(row.week_change_unit === "%" ? 0 : 2)}{" "}
                {row.week_change_unit}
              </span>
            </div>
          )}
          {row.week_sd !== null && row.week_change_unit && (
            <div className="kv-line">
              <span className="ink2">Standard deviation of a week</span>
              <span>
                {row.week_sd.toFixed(row.week_change_unit === "%" ? 0 : 2)} {row.week_change_unit}
              </span>
            </div>
          )}
          {row.week_in_sd !== null && (
            <div className="kv-line">
              <span className="ink2">This week, in those</span>
              <span>{fmtZScore(row.week_in_sd)}</span>
            </div>
          )}

          <div className="kv-divider" />
          <div className="kv-line">
            <span className="ink2">Mean over 2 years</span>
            <span>{fmtMacroVal(row.mean_2y, row.unit)}</span>
          </div>
          <div className="kv-line">
            <span className="ink2">Standard deviation</span>
            <span>{fmtMacroVal(row.sd_2y, row.unit)}</span>
          </div>
          <div className="kv-line">
            <span className="ink2">Readings</span>
            <span>{row.readings_2y}</span>
          </div>

          <div style={{ marginTop: 10 }}>
            <BellCurve z={row.z_2y} />
          </div>
        </div>

        <div className="macro-card-col">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <button
                type="button"
                className="pill-btn"
                disabled={safeIdx <= 0}
                onClick={() => setHorizonIdx((i) => Math.max(0, i - 1))}
              >
                ◂
              </button>
              <strong style={{ minWidth: 46, textAlign: "center" }}>
                {activeHorizon === "max" ? `${row.span_years}y` : `${activeHorizon.replace("y", " years")}`}
              </strong>
              <button
                type="button"
                className="pill-btn"
                disabled={safeIdx >= available.length - 1}
                onClick={() => setHorizonIdx((i) => Math.min(available.length - 1, i + 1))}
              >
                ▸
              </button>
            </div>
            <span className="muted" style={{ fontSize: 9.5 }}>← → keys</span>
          </div>

          <SeriesSparkline
            points={series?.points ?? []}
            meanLine={row.mean_2y}
            height={102}
          />

          <div className="kv-divider" />
          <div className="kv-line">
            <span className="ink2">Z-score</span>
            <strong className={row.z_2y !== null && row.z_2y >= 0 ? "pos" : "neg"}>
              {fmtZScore(row.z_2y, 3)}
            </strong>
          </div>
          <div className="kv-line">
            <span className="ink2">Percentile, normal curve</span>
            <span>{row.percentile_normal !== null ? `${row.percentile_normal.toFixed(1)} %` : "—"}</span>
          </div>
          <div className="kv-line">
            <span className="ink2">Percentile, own readings</span>
            <span>{row.percentile_empirical !== null ? `${row.percentile_empirical.toFixed(1)} %` : "—"}</span>
          </div>

          <div className="kv-divider" />
          <div className="kv-line" style={{ alignItems: "center" }}>
            <span className="ink2">State</span>
            <span className={`state-badge ${badge}`}>{row.state}</span>
          </div>
          <p style={{ margin: "6px 0", fontFamily: "var(--font-sans)", fontSize: 11, color: "var(--ink)" }}>
            {row.regime_note}
          </p>
          <p style={{ margin: "4px 0 0", fontFamily: "var(--font-sans)", fontSize: 10.5, color: "var(--ink-3)" }}>
            A rating says where the reading stands in its own recent range, not what comes next.
          </p>

          <div className="kv-divider" />
          <div className="kv-line">
            <span className="ink2">As of</span>
            <strong>{fmtFullDate(row.as_of)}</strong>
          </div>
        </div>
      </div>

      {footerHint && <div className="macro-card-note">{footerHint}</div>}
    </div>
  );
}

export function BtcLiquidityCard({
  data,
  footerHint,
}: {
  data: BtcVsFedLiquidityBenchmark;
  footerHint?: string;
}): React.ReactElement {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg-paper)" }}>
      <div className="macro-card-head">
        <span>Bitcoin against Fed net liquidity</span>
        <span style={{ color: "var(--chrome-muted)", fontWeight: 400 }}>FRED + Yahoo</span>
      </div>

      <div className="macro-card-grid" style={{ flex: 1, overflow: "auto" }}>
        <div className="macro-card-col">
          <p style={{ margin: "0 0 8px", fontFamily: "var(--font-sans)", fontSize: 11, color: "var(--ink-2)" }}>
            {data.description}
          </p>

          <div className="kv-line">
            <span className="ink2">z</span>
            <strong className={data.z >= 0 ? "pos" : "neg"}>{fmtZScore(data.z)}</strong>
          </div>
          <div className="kv-line">
            <span className="ink2">Bitcoin now</span>
            <strong>{fmtPrice(data.btc_now, 0)}</strong>
          </div>
          <div className="kv-line">
            <span className="ink2">Fed liquidity implied price</span>
            <strong>{fmtPrice(data.implied_price, 0)}</strong>
          </div>
          <div className="kv-line">
            <span className="ink2">Net liquidity (WALCL−TGA−RRP)</span>
            <span>${fmtNumber(data.net_liquidity_b, 0)}B</span>
          </div>
          <div className="kv-line">
            <span className="ink2">Reading of</span>
            <span>{fmtFullDate(data.reading_date)}</span>
          </div>
          <div className="kv-line">
            <span className="ink2">Bitcoin that Wednesday</span>
            <span>{fmtPrice(data.btc_that_wednesday, 0)}</span>
          </div>
          <div className="kv-line">
            <span className="ink2">Figures out</span>
            <span>{fmtFullDate(data.figures_out_date)}</span>
          </div>

          <p style={{ margin: "10px 0 0", fontFamily: "var(--font-sans)", fontSize: 11, fontWeight: 500 }}>
            Bitcoin is {data.band} its usual relation to Fed net liquidity.
          </p>
        </div>

        <div className="macro-card-col">
          <div style={{ fontSize: 10.5, fontWeight: 600, marginBottom: 2 }}>z, week by week</div>
          <SeriesSparkline
            points={data.series.map((p) => ({ date: p.date, value: p.z }))}
            meanLine={0}
            band={[-1, 1]}
            height={88}
            valueFmt={(v) => fmtZScore(v)}
          />
          {data.streak_weeks > 0 && (
            <div style={{ fontSize: 10.5, margin: "4px 0 8px", color: "var(--ink-2)" }}>
              <strong>
                {data.streak_weeks} weeks {data.streak_direction} ±1σ
              </strong>{" "}
              since {fmtFullDate(data.streak_since)}.
              {data.prior_streaks.length > 0 && (
                <div className="muted" style={{ fontSize: 9.5, marginTop: 2 }}>
                  Before that:{" "}
                  {data.prior_streaks
                    .map((s) => `${s.weeks}w (${s.start.slice(0, 7)} to ${s.end.slice(0, 7)})`)
                    .join("; ")}
                  .
                </div>
              )}
            </div>
          )}

          <div style={{ fontSize: 10.5, fontWeight: 600, marginBottom: 2, display: "flex", justifyContent: "space-between" }}>
            <span>Price (log)</span>
            <span className="muted" style={{ fontWeight: 400 }}>— BTC · <span className="pos">--- implied</span></span>
          </div>
          <SeriesSparkline
            points={data.series.map((p) => ({
              date: p.date,
              value: p.btc_price,
              secondary: p.implied_price,
            }))}
            logScale
            height={92}
            valueFmt={(v) => `$${Math.round(v).toLocaleString("en-US")}`}
          />
        </div>
      </div>

      {footerHint && <div className="macro-card-note">{footerHint}</div>}
    </div>
  );
}

export function BtcGoldCard({
  data,
  footerHint,
}: {
  data: BtcVsGoldBenchmark;
  footerHint?: string;
}): React.ReactElement {
  const hist = data.history["2y"] ?? data.history["max"];
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg-paper)" }}>
      <div className="macro-card-head">
        <span>Bitcoin against Gold (2 years)</span>
        <span style={{ color: "var(--chrome-muted)", fontWeight: 400 }}>BTC-USD / GC=F</span>
      </div>
      <div className="panel-pad" style={{ flex: 1, overflow: "auto" }}>
        <p style={{ margin: "0 0 8px", fontFamily: "var(--font-sans)", fontSize: 11.5, color: "var(--ink-2)" }}>
          {data.description}
        </p>
        <div className="kv-line">
          <span className="ink2">Current BTC / Gold oz ratio</span>
          <strong>{fmtNumber(data.current_ratio, 2)}</strong>
        </div>
        <div className="kv-line">
          <span className="ink2">2-year mean</span>
          <span>{fmtNumber(data.mean_2y, 2)}</span>
        </div>
        <div className="kv-line">
          <span className="ink2">Z-score</span>
          <strong className={data.z >= 0 ? "pos" : "neg"}>{fmtZScore(data.z)}</strong>
        </div>
        <div style={{ margin: "8px 0" }}>
          <BellCurve z={data.z} />
        </div>
        {hist && <SeriesSparkline points={hist.points} meanLine={data.mean_2y} height={95} />}
      </div>
      {footerHint && <div className="macro-card-note">{footerHint}</div>}
    </div>
  );
}

export function MacroDetailPanel(props: IDockviewPanelProps<{ rowId?: string }>): React.ReactElement {
  const rowId = props.params?.rowId ?? "vix";
  const [data, setData] = useState<MacroMatrixPayload | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<MacroMatrixPayload>("/api/macro-matrix", ac.signal)
      .then((res) => setData(res))
      .catch(() => setData(null));
    return () => ac.abort();
  }, []);

  if (!data) return <div className="panel-empty">Loading macro inspector...</div>;
  if (rowId === "btc_vs_fed_liquidity" && data.benchmarks.btc_vs_fed_liquidity) {
    return <BtcLiquidityCard data={data.benchmarks.btc_vs_fed_liquidity} />;
  }
  if (rowId === "btc_vs_gold" && data.benchmarks.btc_vs_gold) {
    return <BtcGoldCard data={data.benchmarks.btc_vs_gold} />;
  }
  const row = data.rows.find((r) => r.id === rowId);
  if (!row) return <div className="panel-empty">Series not available: {rowId}</div>;
  return <MacroRowCard row={row} />;
}
