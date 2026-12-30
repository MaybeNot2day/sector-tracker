import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { SeriesSparkline } from "../components/viz/SeriesSparkline";
import { fmtPct, fmtShortDate, toneClass } from "../utils/format";

interface SofrResponse {
  latest?: {
    effective_date?: string;
    rate?: number;
    percentile_25?: number;
    percentile_75?: number;
    volume_billions?: number;
    change_bp?: number;
  };
  series?: Array<{ date: string; rate: number; volume_billions?: number | null }>;
}

interface TrendsGroup {
  name: string;
  category?: string;
  members?: number;
  series?: Array<{ date: string; min: number; max: number; avg: number }>;
}

interface SnapshotRow {
  date: string;
  regime?: string | { label?: string; tone?: string } | null;
  breadth_pct?: number | null;
  universe?: {
    advance_pct?: number | null;
    above_20dma_pct?: number | null;
  } | null;
  vix?: { level?: number | null; last?: number | null } | null;
}

interface SnapshotsResponse {
  snapshots?: SnapshotRow[];
}

export function RatesBreadthPanel(): React.ReactElement {
  const [sofr, setSofr] = useState<SofrResponse | null>(null);
  const [trends, setTrends] = useState<TrendsGroup[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotRow[]>([]);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<SofrResponse>("/api/sofr", ac.signal).then(setSofr).catch(() => undefined);
    fetchJson<{ groups?: TrendsGroup[] }>("/api/trends?days=90", ac.signal)
      .then((res) => setTrends(res.groups ?? []))
      .catch(() => undefined);
    fetchJson<SnapshotsResponse>("/api/snapshots?days=30", ac.signal)
      .then((res) => setSnapshots(res.snapshots ?? []))
      .catch(() => undefined);
    return () => ac.abort();
  }, []);

  return (
    <div className="panel">
      <div className="panel-body">
        {sofr?.latest && (
          <div style={{ borderBottom: "1px solid var(--rule)" }}>
            <div className="kpi-strip">
              <div className="kpi-box">
                <div className="kpi-label">SOFR</div>
                <div className="kpi-val">
                  {sofr.latest.rate !== undefined ? `${sofr.latest.rate.toFixed(2)}%` : "—"}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Day Δ</div>
                <div className="kpi-val">
                  {sofr.latest.change_bp !== undefined && sofr.latest.change_bp !== null
                    ? `${sofr.latest.change_bp > 0 ? "+" : ""}${sofr.latest.change_bp}bp`
                    : "—"}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Volume</div>
                <div className="kpi-val">
                  {sofr.latest.volume_billions !== undefined && sofr.latest.volume_billions !== null
                    ? `$${sofr.latest.volume_billions.toFixed(0)}B`
                    : "—"}
                </div>
              </div>
            </div>
            {sofr.series && sofr.series.length > 1 && (
              <div className="panel-pad">
                <SeriesSparkline
                  points={sofr.series.slice(-60).map((h) => ({ date: h.date, value: h.rate }))}
                  height={66}
                  valueFmt={(v) => `${v.toFixed(2)}%`}
                />
              </div>
            )}
          </div>
        )}

        {trends.length > 0 && (
          <>
            <div
              style={{
                padding: "4px 6px",
                background: "var(--bg-subtle)",
                borderBottom: "1px solid var(--rule)",
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              SECTOR MOMENTUM (90D)
            </div>
            <table className="bs-table">
              <tbody>
                {trends.map((g) => {
                  const series = g.series ?? [];
                  const pct = series.length > 0 ? series[series.length - 1].avg - 100 : null;
                  return (
                    <tr key={g.name}>
                      <td>
                        {g.name}
                        {g.members ? <span className="muted"> ({g.members})</span> : null}
                      </td>
                      <td className={`num ${toneClass(pct)}`}>{fmtPct(pct)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        {snapshots.length > 0 && (
          <>
            <div
              style={{
                padding: "4px 6px",
                background: "var(--bg-subtle)",
                borderTop: "1px solid var(--rule)",
                borderBottom: "1px solid var(--rule)",
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              DAILY SNAPSHOTS
            </div>
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Regime</th>
                  <th className="num">Breadth</th>
                  <th className="num">VIX</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.slice(0, 15).map((s) => {
                  const regimeLabel =
                    typeof s.regime === "string"
                      ? s.regime
                      : s.regime?.label ?? "—";
                  const regimeTone =
                    typeof s.regime === "object" && s.regime?.tone === "positive"
                      ? "pos"
                      : typeof s.regime === "object" && s.regime?.tone === "negative"
                        ? "neg"
                        : "ink2";
                  const breadth = s.universe?.advance_pct ?? s.breadth_pct;
                  const vixVal = s.vix?.level ?? s.vix?.last;
                  return (
                    <tr key={s.date}>
                      <td>{fmtShortDate(s.date)}</td>
                      <td className={regimeTone}>{regimeLabel}</td>
                      <td className="num">
                        {breadth !== null && breadth !== undefined
                          ? `${breadth.toFixed(0)}%`
                          : "—"}
                      </td>
                      <td className="num">
                        {vixVal !== null && vixVal !== undefined ? vixVal.toFixed(1) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="panel-footer">
        <span>NY Fed SOFR · Board snapshots</span>
        <span>90d group trends</span>
      </div>
    </div>
  );
}

