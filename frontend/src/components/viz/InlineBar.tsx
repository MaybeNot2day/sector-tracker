import React from "react";

interface InlineBarProps {
  value: number;
  max: number;
  text: string;
  tone?: "neutral" | "pos" | "neg";
}

export function InlineBar({ value, max, text, tone = "neutral" }: InlineBarProps): React.ReactElement {
  const pct = max > 0 ? Math.min(100, Math.max(0, (Math.abs(value) / max) * 100)) : 0;
  const bg =
    tone === "pos" ? "var(--pos-bg)" : tone === "neg" ? "var(--neg-bg)" : "var(--bar-neutral)";
  return (
    <span className="inline-bar-cell">
      <span className="inline-bar-fill" style={{ width: `${pct.toFixed(1)}%`, background: bg }} />
      <span className="inline-bar-text">{text}</span>
    </span>
  );
}
