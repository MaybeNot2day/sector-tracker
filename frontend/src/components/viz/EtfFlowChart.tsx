import React from "react";
import { fmtCompactUsd } from "../../utils/format";

interface WeeklyFlowPoint {
  week_start: string;
  week_end: string;
  flow_usd: number;
  cumulative_usd: number;
}

interface EtfFlowChartProps {
  series: WeeklyFlowPoint[];
}

export function EtfFlowChart({ series }: EtfFlowChartProps): React.ReactElement {
  if (!series.length) {
    return <div className="panel-empty">No weekly flow series available yet.</div>;
  }

  const w = 520;
  const h = 152;
  const padL = 6;
  const padR = 6;
  const padT = 14;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const flows = series.map((p) => p.flow_usd);
  const minF = Math.min(0, ...flows);
  const maxF = Math.max(0, ...flows);
  const fSpan = maxF - minF || 1;
  const zeroY = padT + (maxF / fSpan) * plotH;

  const cums = series.map((p) => p.cumulative_usd);
  const minC = Math.min(...cums);
  const maxC = Math.max(...cums);
  const cSpan = maxC - minC || 1;

  const barW = Math.max(2, plotW / series.length - 1);
  const mapX = (i: number) => padL + (i + 0.5) * (plotW / series.length);
  const mapFlowY = (v: number) => padT + ((maxF - v) / fSpan) * plotH;
  const mapCumY = (v: number) => padT + ((maxC - v) / cSpan) * plotH;

  const linePath = series
    .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(i).toFixed(1)} ${mapCumY(p.cumulative_usd).toFixed(1)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <text x={padL} y={10} fontSize="8.5" fill="var(--ink-3)">
        {fmtCompactUsd(maxF, true)}
      </text>
      <text x={padL} y={h - 4} fontSize="8.5" fill="var(--ink-3)">
        {fmtCompactUsd(minF, true)}
      </text>
      <text x={w - padR} y={10} fontSize="8.5" fill="var(--ink-3)" textAnchor="end">
        cum. {fmtCompactUsd(cums[cums.length - 1], true)}
      </text>

      {series.map((p, i) => {
        const y = p.flow_usd >= 0 ? mapFlowY(p.flow_usd) : zeroY;
        const barH = Math.max(1, Math.abs(mapFlowY(p.flow_usd) - zeroY));
        return (
          <rect
            key={p.week_start}
            x={mapX(i) - barW / 2}
            y={y}
            width={barW}
            height={barH}
            fill={p.flow_usd >= 0 ? "var(--pos-bar)" : "var(--neg-bar)"}
          >
            <title>
              {p.week_start} → {p.week_end}: {fmtCompactUsd(p.flow_usd, true)} (cum{" "}
              {fmtCompactUsd(p.cumulative_usd, true)})
            </title>
          </rect>
        );
      })}

      <line x1={padL} x2={w - padR} y1={zeroY} y2={zeroY} stroke="var(--ink-3)" strokeWidth={0.7} />
      <path d={linePath} fill="none" stroke="var(--ink)" strokeWidth={1.6} />
    </svg>
  );
}
