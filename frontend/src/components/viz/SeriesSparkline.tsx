import React from "react";
import { fmtShortDate } from "../../utils/format";

export interface SparkPoint {
  date: string;
  value: number;
  secondary?: number | null;
}

interface SeriesSparklineProps {
  points: SparkPoint[];
  height?: number;
  meanLine?: number | null;
  logScale?: boolean;
  secondaryLabel?: string;
  band?: [number, number] | null;
  valueFmt?: (v: number) => string;
}

export function SeriesSparkline({
  points,
  height = 88,
  meanLine = null,
  logScale = false,
  band = null,
  valueFmt,
}: SeriesSparklineProps): React.ReactElement {
  const w = 280;
  const padL = 4;
  const padR = 4;
  const padT = 8;
  const padB = 14;
  const plotH = height - padT - padB;
  const plotW = w - padL - padR;

  if (!points.length) {
    return <div className="muted" style={{ fontSize: 10, padding: "8px 0" }}>No history available.</div>;
  }

  const tf = (v: number) => (logScale ? Math.log(Math.max(v, 1e-6)) : v);

  const rawValues: number[] = [];
  for (const p of points) {
    if (Number.isFinite(p.value)) rawValues.push(p.value);
    if (p.secondary !== null && p.secondary !== undefined && Number.isFinite(p.secondary)) {
      rawValues.push(p.secondary);
    }
  }
  if (meanLine !== null && Number.isFinite(meanLine)) rawValues.push(meanLine);
  if (band) rawValues.push(band[0], band[1]);

  const rawMin = Math.min(...rawValues);
  const rawMax = Math.max(...rawValues);
  const vMin = tf(rawMin);
  const vMax = tf(rawMax);
  const span = vMax - vMin || 1;

  const mapX = (i: number) => padL + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const mapY = (v: number) => padT + (1 - (tf(v) - vMin) / span) * plotH;

  const primaryPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(i).toFixed(1)} ${mapY(p.value).toFixed(1)}`)
    .join(" ");

  const hasSecondary = points.some((p) => p.secondary !== null && p.secondary !== undefined);
  const secondaryPath = hasSecondary
    ? points
        .filter((p) => p.secondary !== null && p.secondary !== undefined)
        .map((p, _, arr) => {
          const idx = points.indexOf(p);
          return `${p === arr[0] ? "M" : "L"} ${mapX(idx).toFixed(1)} ${mapY(p.secondary as number).toFixed(1)}`;
        })
        .join(" ")
    : null;

  const last = points[points.length - 1];
  const fmt = valueFmt ?? ((v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toFixed(2)));

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${height}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {band && (
          <rect
            x={padL}
            width={plotW}
            y={Math.min(mapY(band[0]), mapY(band[1]))}
            height={Math.abs(mapY(band[0]) - mapY(band[1]))}
            fill="var(--band-mid)"
          />
        )}
        <line x1={padL} x2={w - padR} y1={padT + plotH} y2={padT + plotH} stroke="var(--rule)" strokeWidth={0.8} />
        {meanLine !== null && Number.isFinite(meanLine) && (
          <line
            x1={padL}
            x2={w - padR}
            y1={mapY(meanLine)}
            y2={mapY(meanLine)}
            stroke="var(--ink-3)"
            strokeWidth={0.8}
            strokeDasharray="3 3"
          />
        )}
        {secondaryPath && (
          <path d={secondaryPath} fill="none" stroke="var(--pos)" strokeWidth={1.1} strokeDasharray="3 2" />
        )}
        <path d={primaryPath} fill="none" stroke="var(--ink)" strokeWidth={1.3} />
        <circle cx={mapX(points.length - 1)} cy={mapY(last.value)} r={2.6} fill="var(--ink)" />
        <text x={padL} y={height - 2} fontSize="8" fill="var(--ink-3)">
          {fmtShortDate(points[0].date)}
        </text>
        <text x={w / 2} y={height - 2} fontSize="8" fill="var(--ink-3)" textAnchor="middle">
          Low {fmt(rawMin)} · High {fmt(rawMax)}
        </text>
        <text x={w - padR} y={height - 2} fontSize="8" fill="var(--ink-3)" textAnchor="end">
          {fmtShortDate(last.date)}
        </text>
      </svg>
    </div>
  );
}
