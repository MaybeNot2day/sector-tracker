import React from "react";

interface BellCurveProps {
  z: number | null;
}

function pdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function bandPath(x0: number, x1: number, mapX: (x: number) => number, mapY: (y: number) => number, baseY: number): string {
  const steps = 28;
  const pts: string[] = [`M ${mapX(x0).toFixed(1)} ${baseY.toFixed(1)}`];
  for (let i = 0; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * i) / steps;
    pts.push(`L ${mapX(x).toFixed(1)} ${mapY(pdf(x)).toFixed(1)}`);
  }
  pts.push(`L ${mapX(x1).toFixed(1)} ${baseY.toFixed(1)} Z`);
  return pts.join(" ");
}

export function BellCurve({ z }: BellCurveProps): React.ReactElement {
  const w = 260;
  const h = 110;
  const padX = 10;
  const topY = 10;
  const baseY = 74;
  const xMin = -3.2;
  const xMax = 3.2;
  const maxPdf = pdf(0);
  const mapX = (x: number) => padX + ((x - xMin) / (xMax - xMin)) * (w - padX * 2);
  const mapY = (y: number) => baseY - (y / maxPdf) * (baseY - topY);

  const curvePts: string[] = [];
  for (let i = 0; i <= 80; i += 1) {
    const x = xMin + ((xMax - xMin) * i) / 80;
    curvePts.push(`${i === 0 ? "M" : "L"} ${mapX(x).toFixed(1)} ${mapY(pdf(x)).toFixed(1)}`);
  }

  const clampedZ = z === null || !Number.isFinite(z) ? null : Math.max(-3.05, Math.min(3.05, z));

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <path d={bandPath(-3.2, -1.5, mapX, mapY, baseY)} fill="var(--band-neg-deep)" />
      <path d={bandPath(-1.5, -0.5, mapX, mapY, baseY)} fill="var(--band-neg-soft)" />
      <path d={bandPath(-0.5, 0.5, mapX, mapY, baseY)} fill="var(--band-mid)" />
      <path d={bandPath(0.5, 1.5, mapX, mapY, baseY)} fill="var(--band-pos-soft)" />
      <path d={bandPath(1.5, 3.2, mapX, mapY, baseY)} fill="var(--band-pos-deep)" />

      {[-1.5, -0.5, 0.5, 1.5].map((tick) => (
        <line
          key={tick}
          x1={mapX(tick)}
          x2={mapX(tick)}
          y1={mapY(pdf(tick))}
          y2={baseY}
          stroke="var(--rule)"
          strokeWidth={0.7}
        />
      ))}

      <line x1={padX} x2={w - padX} y1={baseY} y2={baseY} stroke="var(--ink)" strokeWidth={1} />
      <path d={curvePts.join(" ")} fill="none" stroke="var(--ink)" strokeWidth={1.25} />

      {[
        { x: -2.1, txt: "7%" },
        { x: -1.0, txt: "24%" },
        { x: 0, txt: "38%" },
        { x: 1.0, txt: "24%" },
        { x: 2.1, txt: "7%" },
      ].map((lbl) => (
        <text
          key={lbl.x}
          x={mapX(lbl.x)}
          y={baseY + 11}
          textAnchor="middle"
          fontSize="8.5"
          fill="var(--ink-2)"
        >
          {lbl.txt}
        </text>
      ))}

      {[-1.5, -0.5, 0.5, 1.5].map((tick) => (
        <text
          key={`t-${tick}`}
          x={mapX(tick)}
          y={baseY + 21}
          textAnchor="middle"
          fontSize="8"
          fill="var(--ink-3)"
        >
          {tick > 0 ? `+${tick}` : tick}
        </text>
      ))}

      <text x={padX} y={h - 2} fontSize="8.2" fill="var(--neg)">
        ← Risk-off side
      </text>
      <text x={w - padX} y={h - 2} fontSize="8.2" fill="var(--pos)" textAnchor="end">
        Risk-on side →
      </text>

      {clampedZ !== null && (
        <g>
          <line
            x1={mapX(clampedZ)}
            x2={mapX(clampedZ)}
            y1={topY - 4}
            y2={baseY}
            stroke="var(--ink)"
            strokeWidth={1.4}
          />
          <circle
            cx={mapX(clampedZ)}
            cy={mapY(pdf(clampedZ))}
            r={3.5}
            fill={clampedZ >= 0 ? "var(--pos)" : "var(--neg)"}
            stroke="var(--bg-paper)"
            strokeWidth={1.2}
          />
        </g>
      )}
    </svg>
  );
}
