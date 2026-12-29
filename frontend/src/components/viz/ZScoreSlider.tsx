import React from "react";

interface ZScoreSliderProps {
  z: number | null;
  width?: number;
}

export function ZScoreSlider({ z, width = 96 }: ZScoreSliderProps): React.ReactElement {
  const clamped = z === null || !Number.isFinite(z) ? null : Math.max(-3, Math.min(3, z));
  const pad = 6;
  const inner = width - pad * 2;
  const mapX = (val: number) => pad + ((val + 3) / 6) * inner;

  return (
    <svg width={width} height={14} viewBox={`0 0 ${width} 14`} style={{ display: "block" }}>
      <line x1={pad} x2={width - pad} y1={7} y2={7} stroke="var(--rule)" strokeWidth={1} />
      {[-3, -2, -1, 0, 1, 2, 3].map((tick) => (
        <line
          key={tick}
          x1={mapX(tick)}
          x2={mapX(tick)}
          y1={tick === 0 ? 3 : 4.5}
          y2={tick === 0 ? 11 : 9.5}
          stroke={tick === 0 ? "var(--ink)" : "var(--rule)"}
          strokeWidth={tick === 0 ? 1.2 : 0.8}
        />
      ))}
      {clamped !== null && (
        <polygon
          points={`${mapX(clamped)},2.5 ${mapX(clamped) + 3.8},7 ${mapX(clamped)},11.5 ${mapX(clamped) - 3.8},7`}
          fill={clamped >= 0.5 ? "var(--pos)" : clamped <= -0.5 ? "var(--neg)" : "var(--ink)"}
        />
      )}
    </svg>
  );
}
