import React, { useEffect, useRef, useState } from "react";
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { fetchJson } from "../api/client";
import { useBoard } from "../state/BoardContext";
import type { DeribitOptionsPayload } from "../types";
import { fmtPrice } from "../utils/format";

interface BarItem {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number | null;
}

interface HistoryResponse {
  bars?: BarItem[];
  provider?: string;
  symbol?: string;
}

interface ProfileResponse {
  name?: string;
  exchange?: string;
  sector?: string;
  industry?: string;
  description?: string;
  metrics?: Array<{ label: string; value: string }>;
}

interface EquityOptionsResponse {
  metrics?: {
    call_wall?: number | null;
    put_wall?: number | null;
    max_pain?: number | null;
  };
}

const TIMEFRAMES: Array<{ label: string; interval: string; range: string }> = [
  { label: "1h", interval: "1h", range: "1w" },
  { label: "4h", interval: "4h", range: "1mo" },
  { label: "1d·3m", interval: "1d", range: "3mo" },
  { label: "1d·1y", interval: "1d", range: "1y" },
  { label: "YTD", interval: "1d", range: "ytd" },
  { label: "5y", interval: "1wk", range: "5y" },
];

export function ChartPanel(): React.ReactElement {
  const { activeSymbol, theme, openPanel } = useBoard();
  const [tfIdx, setTfIdx] = useState(3);
  const [chartType, setChartType] = useState<"candle" | "area">("candle");
  const [showGex, setShowGex] = useState(true);
  const [bars, setBars] = useState<BarItem[]>([]);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [gexLevels, setGexLevels] = useState<{
    callWall: number | null;
    putWall: number | null;
    zeroGamma: number | null;
    source: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | ISeriesApi<"Area"> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);

  const tf = TIMEFRAMES[tfIdx];

  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setError(null);
    const sym = encodeURIComponent(activeSymbol.symbol);
    fetchJson<HistoryResponse>(
      `/api/history/${sym}?interval=${tf.interval}&range=${tf.range}`,
      ac.signal,
    )
      .then((res) => {
        setBars(Array.isArray(res.bars) ? res.bars : []);
        setLoading(false);
      })
      .catch((err) => {
        if (ac.signal.aborted) return;
        setBars([]);
        setError(String(err));
        setLoading(false);
      });

    fetchJson<ProfileResponse>(`/api/profile/${sym}`, ac.signal)
      .then((res) => setProfile(res))
      .catch(() => setProfile(null));

    return () => ac.abort();
  }, [activeSymbol.symbol, tf.interval, tf.range]);

  useEffect(() => {
    if (!showGex) {
      setGexLevels(null);
      return;
    }
    const ac = new AbortController();
    const upper = activeSymbol.symbol.toUpperCase().replace(/-USD$/, "");
    if (upper === "BTC" || upper === "ETH") {
      fetchJson<DeribitOptionsPayload>(`/api/deribit-options?currency=${upper}`, ac.signal)
        .then((res) => {
          const all = res.gex_by_expiry?.all;
          if (!all) {
            setGexLevels(null);
            return;
          }
          setGexLevels({
            callWall: all.call_wall,
            putWall: all.put_wall,
            zeroGamma: all.zero_gamma,
            source: "Deribit",
          });
        })
        .catch(() => setGexLevels(null));
    } else {
      fetchJson<EquityOptionsResponse>(
        `/api/options/${encodeURIComponent(activeSymbol.symbol)}`,
        ac.signal,
      )
        .then((res) => {
          const cw = res.metrics?.call_wall ?? null;
          const pw = res.metrics?.put_wall ?? null;
          if (cw || pw) {
            setGexLevels({
              callWall: cw,
              putWall: pw,
              zeroGamma: null,
              source: "Options",
            });
          } else {
            setGexLevels(null);
          }
        })
        .catch(() => setGexLevels(null));
    }
    return () => ac.abort();
  }, [activeSymbol.symbol, showGex]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const styles = getComputedStyle(document.documentElement);
    const bg = styles.getPropertyValue("--chart-bg").trim() || "#f9f7f2";
    const text = styles.getPropertyValue("--chart-text").trim() || "#524d45";
    const grid = styles.getPropertyValue("--chart-grid").trim() || "#e8e2d6";
    const up = styles.getPropertyValue("--chart-up").trim() || "#1f5f8b";
    const down = styles.getPropertyValue("--chart-down").trim() || "#a63232";

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor: text,
        fontFamily: '"IBM Plex Mono", monospace',
        fontSize: 10,
      },
      grid: {
        vertLines: { color: grid },
        horzLines: { color: grid },
      },
      rightPriceScale: { borderColor: grid },
      timeScale: { borderColor: grid, timeVisible: tf.interval !== "1d" && tf.interval !== "1wk" },
      crosshair: { mode: 0 },
      autoSize: true,
    });
    chartRef.current = chart;

    const sorted = [...bars].sort(
      (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
    );
    const dedup = new Map<number, BarItem>();
    for (const bar of sorted) {
      const t = Math.floor(Date.parse(bar.timestamp) / 1000);
      if (Number.isFinite(t)) dedup.set(t, bar);
    }
    const ordered = Array.from(dedup.entries()).sort((a, b) => a[0] - b[0]);

    if (chartType === "candle") {
      const series = chart.addSeries(CandlestickSeries, {
        upColor: up,
        downColor: down,
        borderUpColor: up,
        borderDownColor: down,
        wickUpColor: up,
        wickDownColor: down,
      });
      series.setData(
        ordered.map(([t, b]) => ({
          time: t as UTCTimestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
        })),
      );
      seriesRef.current = series;
    } else {
      const series = chart.addSeries(AreaSeries, {
        lineColor: up,
        topColor: "rgba(31, 95, 139, 0.18)",
        bottomColor: "rgba(31, 95, 139, 0.01)",
        lineWidth: 2,
      });
      series.setData(
        ordered.map(([t, b]) => ({
          time: t as UTCTimestamp,
          value: b.close,
        })),
      );
      seriesRef.current = series;
    }

    priceLinesRef.current = [];
    if (gexLevels && seriesRef.current) {
      const addLine = (price: number | null, color: string, title: string) => {
        if (!price || !Number.isFinite(price) || !seriesRef.current) return;
        priceLinesRef.current.push(
          seriesRef.current.createPriceLine({
            price,
            color,
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title,
          }),
        );
      };
      addLine(gexLevels.callWall, up, `${gexLevels.source} Call Wall`);
      addLine(gexLevels.putWall, down, `${gexLevels.source} Put Wall`);
      addLine(gexLevels.zeroGamma, "#9c6a1c", "Zero Gamma");
    }

    chart.timeScale().fitContent();

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      priceLinesRef.current = [];
    };
  }, [bars, chartType, theme, gexLevels, tf.interval]);

  const lastBar = bars.length ? bars[bars.length - 1] : null;

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong style={{ fontSize: 12, marginRight: 4 }}>{activeSymbol.symbol}</strong>
        {lastBar && <span style={{ fontWeight: 600, marginRight: 6 }}>{fmtPrice(lastBar.close)}</span>}
        {TIMEFRAMES.map((item, idx) => (
          <button
            key={item.label}
            type="button"
            className={`pill-btn ${idx === tfIdx ? "active" : ""}`}
            onClick={() => setTfIdx(idx)}
          >
            {item.label}
          </button>
        ))}
        <span className="panel-toolbar-spacer" />
        <button
          type="button"
          className={`pill-btn ${chartType === "candle" ? "active" : ""}`}
          onClick={() => setChartType((t) => (t === "candle" ? "area" : "candle"))}
        >
          {chartType === "candle" ? "Candles" : "Line"}
        </button>
        <button
          type="button"
          className={`pill-btn ${showGex ? "active" : ""}`}
          onClick={() => setShowGex((v) => !v)}
        >
          GEX
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() => openPanel("social-pulse")}
        >
          Social
        </button>
      </div>

      {profile && (profile.name || profile.sector || (profile.metrics && profile.metrics.length > 0)) && (
        <div className="profile-strip">
          {profile.name && <strong style={{ color: "var(--ink)" }}>{profile.name}</strong>}
          {profile.exchange && <span>{profile.exchange}</span>}
          {profile.sector && <span>{profile.sector}</span>}
          {(profile.metrics ?? []).slice(0, 5).map((m) => (
            <span key={m.label}>
              {m.label} <strong style={{ color: "var(--ink)" }}>{m.value}</strong>
            </span>
          ))}
        </div>
      )}

      <div className="panel-body" style={{ position: "relative" }}>
        {loading && !bars.length && <div className="panel-empty">Loading {activeSymbol.symbol} history...</div>}
        {error && !bars.length && <div className="panel-empty neg">History unavailable ({error})</div>}
        <div ref={containerRef} className="chart-canvas" />
      </div>

      <div className="panel-footer">
        <span>
          {bars.length} bars · {tf.interval} / {tf.range}
        </span>
        <span>
          {gexLevels
            ? `GEX: CW ${fmtPrice(gexLevels.callWall, 0)} · PW ${fmtPrice(gexLevels.putWall, 0)} · ZG ${fmtPrice(gexLevels.zeroGamma, 0)}`
            : "Clean broadsheet chart"}
        </span>
      </div>
    </div>
  );
}
