import React, { useMemo, useState } from "react";
import { InlineBar } from "../components/viz/InlineBar";
import { useBoard } from "../state/BoardContext";
import type { ThemeMetric } from "../types";
import { fmtCompactUsd, fmtPct, fmtPrice, toneClass } from "../utils/format";

type ThemeFilter = "all" | "leading" | "lagging";
type ThemeSort = "score" | "change_1d" | "change_5d" | "acceleration" | "above_50dma_pct";

function humanizeSector(name: string): string {
  return name.replace(/_/g, " ");
}

function statusClass(status: string): string {
  const s = status.toUpperCase();
  if (s === "STRONG" || s === "EMERGING") return "bull";
  if (s === "FADING" || s === "DETERIORATING") return "bear";
  return "neutral";
}

function scoreTone(score: number): "pos" | "neg" | "neutral" {
  if (score >= 58) return "pos";
  if (score <= 35) return "neg";
  return "neutral";
}

function RotationColumn({
  title,
  items,
  direction,
  onSelect,
}: {
  title: string;
  items: ThemeMetric[];
  direction: "up" | "down";
  onSelect: (name: string) => void;
}): React.ReactElement {
  return (
    <div className="pulse-rot-col">
      <div className={`pulse-rot-head ${direction === "up" ? "pos" : "neg"}`}>
        <span>{title}</span>
        <span className="muted" style={{ fontWeight: 400 }}>
          {direction === "up" ? "accel ↑" : "accel ↓"}
        </span>
      </div>
      {items.length === 0 ? (
        <div className="muted" style={{ padding: "8px 8px", fontSize: 10.5 }}>
          No significant shifts.
        </div>
      ) : (
        <table className="bs-table">
          <tbody>
            {items.slice(0, 5).map((item) => (
              <tr
                key={item.name}
                className="clickable"
                onClick={() => onSelect(item.name)}
              >
                <td style={{ maxWidth: 132, overflow: "hidden", textOverflow: "ellipsis" }}>
                  <strong style={{ fontSize: 10.5 }}>{humanizeSector(item.name)}</strong>
                  <span className="sub-line">
                    Score {item.score} · {item.status}
                  </span>
                </td>
                <td className={`num ${toneClass(item.change_1d)}`}>
                  {fmtPct(item.change_1d, 2)}
                </td>
                <td className={`num ${toneClass(item.change_5d)}`}>
                  {fmtPct(item.change_5d, 1)}
                </td>
                <td className={`num ${toneClass(item.acceleration)}`} style={{ fontWeight: 600 }}>
                  {item.acceleration !== null && item.acceleration !== undefined
                    ? `${item.acceleration > 0 ? "+" : ""}${item.acceleration.toFixed(1)}`
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function DailyPulsePanel(): React.ReactElement {
  const { overview, focusSector, selectSymbol, openPanel } = useBoard();
  const [filter, setFilter] = useState<ThemeFilter>("all");
  const [sortBy, setSortBy] = useState<ThemeSort>("score");

  const regime = overview.regime;
  const universe = overview.universe;
  const crypto = overview.crypto_breadth;
  const benchmarks = overview.benchmarks ?? [];
  const themes = overview.themes ?? [];
  const climbers = overview.rotation?.climbers ?? [];
  const fallers = overview.rotation?.fallers ?? [];

  const filteredThemes = useMemo(() => {
    const base = themes.filter((t) => {
      const s = t.status.toUpperCase();
      if (filter === "leading") return s === "STRONG" || s === "EMERGING";
      if (filter === "lagging") return s === "FADING" || s === "DETERIORATING";
      return true;
    });
    return [...base].sort((a, b) => {
      const va = a[sortBy] ?? -Infinity;
      const vb = b[sortBy] ?? -Infinity;
      return vb - va;
    });
  }, [themes, filter, sortBy]);

  if (!regime && !universe && themes.length === 0) {
    return (
      <div className="panel">
        <div className="panel-empty">Waiting for live market read snapshot...</div>
      </div>
    );
  }

  const regimeTone =
    regime?.tone === "positive"
      ? "pos"
      : regime?.tone === "negative"
        ? "neg"
        : "neutral";

  const eqAdvPct = universe?.advance_pct ?? 0;
  const eqDecPct = Math.max(0, 100 - eqAdvPct);
  const crAdvPct = crypto?.advance_pct ?? 0;
  const crDecPct = Math.max(0, 100 - crAdvPct);

  const vix = regime?.vix;
  const vixTone = vix?.tone === "negative" ? "neg" : vix?.tone === "positive" ? "pos" : "";

  return (
    <div className="panel">
      <div className="panel-body">
        {/* 1. Regime Masthead Banner */}
        <section className={`pulse-regime-banner ${regimeTone}`}>
          <div className="pulse-regime-main">
            <div className="pulse-eyebrow">Market Regime · 15-sec read</div>
            <div className={`pulse-regime-title ${regimeTone === "neutral" ? "" : regimeTone}`}>
              {regime?.label ?? "LOADING"}
            </div>
            {universe && (
              <div className="muted" style={{ fontSize: 10, marginTop: 2 }}>
                {universe.quoted}/{universe.total} quoted · {universe.advancers}↑ {universe.decliners}↓
              </div>
            )}
          </div>

          <div className="pulse-regime-kpis">
            {regime?.dominant && (
              <button
                type="button"
                className="pulse-kpi-cell"
                onClick={() => focusSector(regime.dominant!.name)}
              >
                <span className="kpi-label">Dominant</span>
                <strong className="pulse-kpi-name">
                  {humanizeSector(regime.dominant.name)}
                </strong>
                <span className={toneClass(regime.dominant.change_1d)} style={{ fontSize: 10 }}>
                  {regime.dominant.score} · {fmtPct(regime.dominant.change_1d, 2)}
                </span>
              </button>
            )}

            {regime?.emerging && (
              <button
                type="button"
                className="pulse-kpi-cell"
                onClick={() => focusSector(regime.emerging!.name)}
              >
                <span className="kpi-label">Emerging</span>
                <strong className="pulse-kpi-name pos">
                  {humanizeSector(regime.emerging.name)}
                </strong>
                <span className={toneClass(regime.emerging.change_1d)} style={{ fontSize: 10 }}>
                  {regime.emerging.score} · {fmtPct(regime.emerging.change_1d, 2)}
                </span>
              </button>
            )}

            {regime?.fading && (
              <button
                type="button"
                className="pulse-kpi-cell"
                onClick={() => focusSector(regime.fading!.name)}
              >
                <span className="kpi-label">Fading</span>
                <strong className="pulse-kpi-name neg">
                  {humanizeSector(regime.fading.name)}
                </strong>
                <span className={toneClass(regime.fading.change_1d)} style={{ fontSize: 10 }}>
                  {regime.fading.score} · {fmtPct(regime.fading.change_1d, 2)}
                </span>
              </button>
            )}

            {vix && (
              <button
                type="button"
                className="pulse-kpi-cell"
                onClick={() => openPanel("macro-detail", "VIX", { rowId: "vix" }, true)}
                title="Open VIX Bell Curve Inspector"
              >
                <span className="kpi-label">VIX</span>
                <strong className={`pulse-kpi-name ${vixTone}`}>
                  {vix.level !== null && vix.level !== undefined ? vix.level.toFixed(2) : "—"}
                </strong>
                <span className="muted" style={{ fontSize: 10 }}>
                  {vix.state ?? "—"} · {fmtPct(vix.change_pct, 1)}
                </span>
              </button>
            )}
          </div>
        </section>

        {/* 2. Dual Breadth Pulse (Equities vs Crypto Perps) */}
        {(universe || crypto) && (
          <section className="pulse-breadth-grid">
            {universe && (
              <div className="pulse-breadth-card">
                <div className="pulse-card-head">
                  <strong>Equities Breadth ({universe.total})</strong>
                  <span className={eqAdvPct >= 50 ? "pos" : "neg"} style={{ fontWeight: 600 }}>
                    Adv {eqAdvPct.toFixed(1)}%
                  </span>
                </div>
                <div className="pulse-split-bar">
                  <div className="pulse-split-pos" style={{ width: `${eqAdvPct}%` }} />
                  <div className="pulse-split-neg" style={{ width: `${eqDecPct}%` }} />
                </div>
                <div className="pulse-stat-row">
                  <span>
                    &gt;20D <strong>{universe.above_20dma_pct?.toFixed(0) ?? "—"}%</strong>
                  </span>
                  <span>
                    &gt;50D <strong>{universe.above_50dma_pct?.toFixed(0) ?? "—"}%</strong>
                  </span>
                  <span>
                    &gt;200D <strong>{universe.above_200dma_pct?.toFixed(0) ?? "—"}%</strong>
                  </span>
                  <span>
                    20d H/L{" "}
                    <strong>
                      {universe.highs_20d ?? 0}/{universe.lows_20d ?? 0}
                    </strong>
                  </span>
                  <span>
                    ±3%{" "}
                    <strong className="pos">{universe.up_3pct ?? 0}</strong>/
                    <strong className="neg">{universe.down_3pct ?? 0}</strong>
                  </span>
                </div>
              </div>
            )}

            {crypto && (
              <div className="pulse-breadth-card">
                <div className="pulse-card-head">
                  <strong>Crypto Perps ({crypto.total})</strong>
                  <span className={crAdvPct >= 50 ? "pos" : "neg"} style={{ fontWeight: 600 }}>
                    Adv {crAdvPct.toFixed(1)}%
                  </span>
                </div>
                <div className="pulse-split-bar">
                  <div className="pulse-split-pos" style={{ width: `${crAdvPct}%` }} />
                  <div className="pulse-split-neg" style={{ width: `${crDecPct}%` }} />
                </div>
                <div className="pulse-stat-row">
                  <span>
                    Med{" "}
                    <strong className={toneClass(crypto.median_change)}>
                      {fmtPct(crypto.median_change, 2)}
                    </strong>
                  </span>
                  <span>
                    ±3%{" "}
                    <strong className="pos">{crypto.up_3pct ?? 0}</strong>/
                    <strong className="neg">{crypto.down_3pct ?? 0}</strong>
                  </span>
                  <span>
                    ±10%{" "}
                    <strong className="pos">{crypto.up_10pct ?? 0}</strong>/
                    <strong className="neg">{crypto.down_10pct ?? 0}</strong>
                  </span>
                  <span>
                    Fund+ <strong>{crypto.positive_funding_pct?.toFixed(0) ?? "—"}%</strong>
                  </span>
                  <span>
                    Vol <strong>{fmtCompactUsd(crypto.volume_usd)}</strong>
                  </span>
                </div>
              </div>
            )}
          </section>
        )}

        {/* 3. Cross-Asset Benchmarks */}
        {benchmarks.length > 0 && (
          <section className="pulse-section">
            <div className="pulse-section-label">Cross-Asset Benchmarks</div>
            <div className="pulse-bench-grid">
              {benchmarks.map((b) => (
                <button
                  key={b.symbol}
                  type="button"
                  className="pulse-bench-card"
                  onClick={() => {
                    selectSymbol({
                      symbol: b.symbol,
                      provider: "yahoo",
                      assetType: b.type,
                      name: b.name,
                    });
                    openPanel("chart");
                  }}
                >
                  <div className="pulse-bench-top">
                    <strong>{b.symbol}</strong>
                    <span className={toneClass(b.change_1d)} style={{ fontWeight: 600 }}>
                      {fmtPct(b.change_1d, 2)}
                    </span>
                  </div>
                  <div className="pulse-bench-mid">
                    <span>{fmtPrice(b.last)}</span>
                    <span className={`muted ${toneClass(b.change_5d)}`}>
                      5d {fmtPct(b.change_5d, 1)}
                    </span>
                  </div>
                  <div className="pulse-bench-dmas">
                    <span className={`pulse-dma-dot ${b.above_20dma ? "on" : ""}`}>20</span>
                    <span className={`pulse-dma-dot ${b.above_50dma ? "on" : ""}`}>50</span>
                    <span className={`pulse-dma-dot ${b.above_200dma ? "on" : ""}`}>200</span>
                    {b.distance_50dma !== null && b.distance_50dma !== undefined && (
                      <span className="muted" style={{ marginLeft: "auto", fontSize: 9 }}>
                        {fmtPct(b.distance_50dma, 1)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 4. Sector Rotation: Up / Down */}
        {(climbers.length > 0 || fallers.length > 0) && (
          <section className="pulse-rot-grid">
            <RotationColumn
              title="Moving Up · Climbers"
              items={climbers}
              direction="up"
              onSelect={focusSector}
            />
            <RotationColumn
              title="Losing Steam · Fallers"
              items={fallers}
              direction="down"
              onSelect={focusSector}
            />
          </section>
        )}

        {/* 5. All Sectors Strength Ledger */}
        <section className="pulse-section">
          <div className="panel-toolbar" style={{ borderTop: "1px solid var(--rule)" }}>
            <strong>Sectors ({filteredThemes.length})</strong>
            <button
              type="button"
              className={`pill-btn ${filter === "all" ? "active" : ""}`}
              onClick={() => setFilter("all")}
            >
              All ({themes.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${filter === "leading" ? "active" : ""}`}
              onClick={() => setFilter("leading")}
            >
              Strong
            </button>
            <button
              type="button"
              className={`pill-btn ${filter === "lagging" ? "active" : ""}`}
              onClick={() => setFilter("lagging")}
            >
              Fading
            </button>
            <span className="panel-toolbar-spacer" />
            {(
              [
                { k: "score", label: "Score" },
                { k: "change_1d", label: "1D" },
                { k: "change_5d", label: "5D" },
                { k: "acceleration", label: "Accel" },
                { k: "above_50dma_pct", label: ">50D" },
              ] as const
            ).map(({ k, label }) => (
              <button
                key={k}
                type="button"
                className={`pill-btn ${sortBy === k ? "active" : ""}`}
                onClick={() => setSortBy(k)}
              >
                {label}
              </button>
            ))}
          </div>

          <table className="bs-table">
            <thead>
              <tr>
                <th style={{ width: 26 }}>#</th>
                <th>Sector</th>
                <th>Status</th>
                <th className="num" style={{ width: 66 }}>
                  Score
                </th>
                <th className="num">1D</th>
                <th className="num">5D</th>
                <th className="num">Adv</th>
                <th className="num">&gt;50D</th>
                <th className="num">Accel</th>
              </tr>
            </thead>
            <tbody>
              {filteredThemes.map((t) => (
                <tr
                  key={t.name}
                  className="clickable"
                  onClick={() => focusSector(t.name)}
                >
                  <td className="muted">{t.rank}</td>
                  <td>
                    <strong style={{ fontSize: 10.5 }}>{humanizeSector(t.name)}</strong>{" "}
                    <span className="muted" style={{ fontSize: 9.5 }}>
                      ({t.count})
                    </span>
                  </td>
                  <td>
                    <span className={`state-badge ${statusClass(t.status)}`}>
                      {t.status}
                    </span>
                  </td>
                  <td className="num">
                    <InlineBar
                      value={t.score}
                      max={100}
                      text={String(t.score)}
                      tone={scoreTone(t.score)}
                    />
                  </td>
                  <td className={`num ${toneClass(t.change_1d)}`}>{fmtPct(t.change_1d, 2)}</td>
                  <td className={`num ${toneClass(t.change_5d)}`}>{fmtPct(t.change_5d, 1)}</td>
                  <td className="num muted">
                    {t.advance_pct !== null && t.advance_pct !== undefined
                      ? `${t.advance_pct.toFixed(0)}%`
                      : "—"}
                  </td>
                  <td className="num muted">
                    {t.above_50dma_pct !== null && t.above_50dma_pct !== undefined
                      ? `${t.above_50dma_pct.toFixed(0)}%`
                      : "—"}
                  </td>
                  <td className={`num ${toneClass(t.acceleration)}`}>
                    {t.acceleration !== null && t.acceleration !== undefined
                      ? `${t.acceleration > 0 ? "+" : ""}${t.acceleration.toFixed(1)}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <div className="panel-footer">
        <span>Click any sector → filter Markets · click benchmark → Chart</span>
        <span>Live cross-asset breadth</span>
      </div>
    </div>
  );
}
