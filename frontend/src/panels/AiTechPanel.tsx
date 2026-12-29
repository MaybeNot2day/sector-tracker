import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { useBoard } from "../state/BoardContext";
import { fmtCompactUsd, fmtNumber, fmtPct, safeUrl, toneClass } from "../utils/format";

type AiTab = "capex" | "neoclouds" | "models" | "hardware";

interface CapexPayload {
  companies?: Array<{
    symbol: string;
    name?: string;
    period_end?: string;
    latest_capex?: number | null;
    ttm_capex?: number | null;
    qoq_pct?: number | null;
    yoy_pct?: number | null;
    capex_to_revenue_pct?: number | null;
  }>;
}

interface NeocloudPayload {
  companies?: Array<{
    key?: string;
    name?: string;
    segment?: string;
    period_end?: string;
    cash?: number | null;
    debt?: number | null;
    net_debt?: number | null;
    revenue_ttm?: number | null;
    capex_ttm?: number | null;
  }>;
  debt?: {
    maturity_wall?: Array<Record<string, number>>;
  };
}

interface ModelsPayload {
  models?: Array<{
    id?: string;
    name: string;
    provider?: string;
    blended_price_per_million?: number;
    input_price_per_million?: number;
    output_price_per_million?: number;
    is_open_weight?: boolean;
  }>;
}

interface HardwarePayload {
  models?: Array<{
    name?: string;
    vram_gb?: number | null;
    average_price?: number | null;
    min_price?: number | null;
    max_price?: number | null;
    provider_count?: number | null;
  }>;
}

interface ComponentTrendsPayload {
  categories?: Array<{
    slug?: string;
    label?: string;
    charts?: Array<{ title?: string; image?: string }>;
  }>;
}

export function AiTechPanel(): React.ReactElement {
  const { selectSymbol } = useBoard();
  const [tab, setTab] = useState<AiTab>("capex");
  const [capex, setCapex] = useState<CapexPayload | null>(null);
  const [neoclouds, setNeoclouds] = useState<NeocloudPayload | null>(null);
  const [models, setModels] = useState<ModelsPayload | null>(null);
  const [hardware, setHardware] = useState<HardwarePayload | null>(null);
  const [trends, setTrends] = useState<ComponentTrendsPayload | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    if (tab === "capex" && !capex) {
      fetchJson<CapexPayload>("/api/ai/capex", ac.signal).then(setCapex).catch(() => undefined);
    } else if (tab === "neoclouds" && !neoclouds) {
      fetchJson<NeocloudPayload>("/api/ai/neoclouds", ac.signal)
        .then(setNeoclouds)
        .catch(() => undefined);
    } else if (tab === "models" && !models) {
      fetchJson<ModelsPayload>("/api/ai/models", ac.signal).then(setModels).catch(() => undefined);
    } else if (tab === "hardware") {
      if (!hardware) {
        fetchJson<HardwarePayload>("/api/ai/hardware", ac.signal)
          .then(setHardware)
          .catch(() => undefined);
      }
      if (!trends) {
        fetchJson<ComponentTrendsPayload>("/api/component-trends", ac.signal)
          .then(setTrends)
          .catch(() => undefined);
      }
    }
    return () => ac.abort();
  }, [tab, capex, neoclouds, models, hardware, trends]);

  const maturityWall = neoclouds?.debt?.maturity_wall ?? [];

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>AI &amp; Tech</strong>
        {(
          [
            { k: "capex", label: "Capex" },
            { k: "neoclouds", label: "Neoclouds" },
            { k: "models", label: "Models" },
            { k: "hardware", label: "Hardware" },
          ] as const
        ).map(({ k, label }) => (
          <button
            key={k}
            type="button"
            className={`pill-btn ${tab === k ? "active" : ""}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="panel-body">
        {tab === "capex" &&
          (!capex ? (
            <div className="panel-empty">Loading hyperscaler AI capex...</div>
          ) : (
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th className="num">Latest</th>
                  <th className="num">TTM</th>
                  <th className="num">YoY</th>
                  <th className="num">Capex/Rev</th>
                  <th className="num">Period</th>
                </tr>
              </thead>
              <tbody>
                {(capex.companies ?? []).map((c) => (
                  <tr key={c.symbol}>
                    <td>
                      <button
                        type="button"
                        className="ticker-link"
                        onClick={() =>
                          selectSymbol({ symbol: c.symbol, provider: "yahoo", assetType: "equity" })
                        }
                      >
                        {c.symbol}
                      </button>
                      {c.name && <span className="sub-line">{c.name}</span>}
                    </td>
                    <td className="num">{fmtCompactUsd(c.latest_capex)}</td>
                    <td className="num">{fmtCompactUsd(c.ttm_capex)}</td>
                    <td className={`num ${toneClass(c.yoy_pct)}`}>{fmtPct(c.yoy_pct, 1)}</td>
                    <td className="num">
                      {c.capex_to_revenue_pct !== null && c.capex_to_revenue_pct !== undefined
                        ? `${c.capex_to_revenue_pct.toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="num muted">{c.period_end ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

        {tab === "neoclouds" &&
          (!neoclouds ? (
            <div className="panel-empty">Loading neocloud SEC balance sheets &amp; debt...</div>
          ) : (
            <>
              <table className="bs-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th className="num">Cash</th>
                    <th className="num">Debt</th>
                    <th className="num">Net Debt</th>
                    <th className="num">TTM Rev</th>
                  </tr>
                </thead>
                <tbody>
                  {(neoclouds.companies ?? []).map((c, idx) => {
                    const sym = (c.key ?? "").toUpperCase();
                    return (
                      <tr key={c.key || idx}>
                        <td>
                          {sym ? (
                            <button
                              type="button"
                              className="ticker-link"
                              onClick={() =>
                                selectSymbol({ symbol: sym, provider: "yahoo", assetType: "equity" })
                              }
                            >
                              {c.name || sym}
                            </button>
                          ) : (
                            <strong>{c.name}</strong>
                          )}
                          {c.segment && <span className="sub-line">{c.segment}</span>}
                        </td>
                        <td className="num">{fmtCompactUsd(c.cash)}</td>
                        <td className="num">{fmtCompactUsd(c.debt)}</td>
                        <td className="num">{fmtCompactUsd(c.net_debt)}</td>
                        <td className="num muted">{fmtCompactUsd(c.revenue_ttm)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {maturityWall.length > 0 && (
                <div className="panel-pad" style={{ borderTop: "1px solid var(--rule)" }}>
                  <div style={{ fontWeight: 600, fontSize: 10.5, marginBottom: 4 }}>
                    Sector Debt Maturity Wall
                  </div>
                  <div className="chip-row">
                    {maturityWall.map((row, idx) => {
                      const total = Object.entries(row).reduce(
                        (sum, [k, v]) => (k === "year" || typeof v !== "number" ? sum : sum + v),
                        0,
                      );
                      return (
                        <span key={String(row.year ?? idx)} className="tag-chip">
                          {row.year}: {fmtCompactUsd(total)}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ))}

        {tab === "models" &&
          (!models ? (
            <div className="panel-empty">Loading LLM pricing snapshots...</div>
          ) : (
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Provider</th>
                  <th className="num">In / 1M</th>
                  <th className="num">Out / 1M</th>
                  <th className="num">Blend</th>
                </tr>
              </thead>
              <tbody>
                {(models.models ?? []).slice(0, 60).map((m, idx) => (
                  <tr key={m.id ?? idx}>
                    <td>
                      <span style={{ fontWeight: 500 }}>{m.name}</span>
                      {m.is_open_weight && (
                        <span className="tag-chip" style={{ marginLeft: 4 }}>
                          open
                        </span>
                      )}
                    </td>
                    <td className="muted">{m.provider ?? "—"}</td>
                    <td className="num">${fmtNumber(m.input_price_per_million, 2)}</td>
                    <td className="num">${fmtNumber(m.output_price_per_million, 2)}</td>
                    <td className="num" style={{ fontWeight: 600 }}>
                      ${fmtNumber(m.blended_price_per_million, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

        {tab === "hardware" && (
          <div>
            {(hardware?.models ?? []).length > 0 && (
              <table className="bs-table">
                <thead>
                  <tr>
                    <th>GPU Model</th>
                    <th className="num">VRAM</th>
                    <th className="num">Avg $/hr</th>
                    <th className="num">Range</th>
                    <th className="num">Prov</th>
                  </tr>
                </thead>
                <tbody>
                  {(hardware?.models ?? []).slice(0, 25).map((g, idx) => (
                    <tr key={g.name ?? idx}>
                      <td>{g.name}</td>
                      <td className="num muted">{g.vram_gb ? `${g.vram_gb}GB` : "—"}</td>
                      <td className="num" style={{ fontWeight: 600 }}>
                        {g.average_price !== null && g.average_price !== undefined
                          ? `$${g.average_price.toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="num muted">
                        {g.min_price !== undefined &&
                        g.min_price !== null &&
                        g.max_price !== undefined &&
                        g.max_price !== null
                          ? `$${g.min_price.toFixed(2)}–$${g.max_price.toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="num muted">{g.provider_count ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="hw-grid">
              {(trends?.categories ?? []).flatMap((cat) =>
                (cat.charts ?? []).slice(0, 3).map((item, idx) => {
                  const proxied = item.image
                    ? `/api/component-image?src=${encodeURIComponent(item.image)}`
                    : null;
                  const safe = safeUrl(proxied);
                  return (
                    <div key={`${cat.slug ?? cat.label}-${idx}`} className="hw-card">
                      <div style={{ fontSize: 10, fontWeight: 600, marginBottom: 4 }}>
                        {cat.label ?? cat.slug} · {item.title}
                      </div>
                      {safe && <img src={safe} alt={item.title ?? "Hardware trend"} loading="lazy" />}
                    </div>
                  );
                }),
              )}
            </div>
          </div>
        )}
      </div>

      <div className="panel-footer">
        <span>Sector intelligence</span>
        <span>SEC EDGAR · OpenRouter · PCPartPicker</span>
      </div>
    </div>
  );
}

