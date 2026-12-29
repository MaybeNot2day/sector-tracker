import React, { useEffect, useMemo, useRef, useState } from "react";
import { DESK_LIST, LAUNCHABLE_PANELS, type DeskId } from "../layout/presets";
import { PANEL_TITLES, useBoard } from "../state/BoardContext";
import { flattenAssetQuote } from "../types";
import { fmtPct, toneClass } from "../utils/format";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectDesk: (desk: DeskId) => void;
}

interface PaletteEntry {
  key: string;
  kind: "Symbol" | "Panel" | "Desk";
  label: string;
  detail: string;
  detailClass?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onSelectDesk,
}: CommandPaletteProps): React.ReactElement | null {
  const { allAssets, selectSymbol, openPanel } = useBoard();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: PaletteEntry[] = [];

    for (const d of DESK_LIST) {
      if (!q || d.label.toLowerCase().includes(q) || "desk".includes(q)) {
        out.push({
          key: `desk-${d.id}`,
          kind: "Desk",
          label: d.label,
          detail: "Switch workspace",
          run: () => onSelectDesk(d.id),
        });
      }
    }

    for (const p of LAUNCHABLE_PANELS) {
      const title = PANEL_TITLES[p];
      if (!q || title.toLowerCase().includes(q) || p.includes(q)) {
        out.push({
          key: `panel-${p}`,
          kind: "Panel",
          label: title,
          detail: "Focus / open",
          run: () => openPanel(p),
        });
      }
    }

    for (const asset of allAssets) {
      if (
        !q ||
        asset.symbol.toLowerCase().includes(q) ||
        (asset.name ?? "").toLowerCase().includes(q)
      ) {
        const flat = flattenAssetQuote(asset);
        out.push({
          key: `sym-${flat.provider ?? ""}-${asset.symbol}`,
          kind: "Symbol",
          label: asset.symbol,
          detail: `${flat.name || ""} ${flat.changePct !== null ? fmtPct(flat.changePct) : ""}`.trim(),
          detailClass: toneClass(flat.changePct),
          run: () => {
            selectSymbol({
              symbol: asset.symbol,
              provider: flat.provider,
              assetType: flat.assetType,
              name: flat.name ?? undefined,
            });
            openPanel("chart");
          },
        });
      }
      if (out.length >= 40) break;
    }

    return out;
  }, [query, allAssets, selectSymbol, openPanel, onSelectDesk]);

  if (!open) return null;

  return (
    <div className="cmdk-backdrop" onClick={onClose}>
      <div className="cmdk-modal" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="cmdk-input"
          placeholder="Jump to ticker, panel, or desk..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "Enter" && entries.length > 0) {
              entries[0].run();
              onClose();
            }
          }}
        />
        <div className="cmdk-list">
          {entries.length === 0 ? (
            <div className="panel-empty">No matches.</div>
          ) : (
            entries.map((entry) => (
              <button
                key={entry.key}
                type="button"
                className="cmdk-item"
                onClick={() => {
                  entry.run();
                  onClose();
                }}
              >
                <span>
                  <span className="tag-chip" style={{ marginRight: 6 }}>
                    {entry.kind}
                  </span>
                  <strong>{entry.label}</strong>
                </span>
                <span className={entry.detailClass || "muted"}>{entry.detail}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
