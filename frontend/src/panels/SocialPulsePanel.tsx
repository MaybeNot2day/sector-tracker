import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { SeriesSparkline } from "../components/viz/SeriesSparkline";
import { useBoard } from "../state/BoardContext";
import type { SocialOverviewPayload, SocialSymbolPayload } from "../types";
import { fmtNumber, fmtRelativeAgo, safeUrl } from "../utils/format";

export function SocialPulsePanel(): React.ReactElement {
  const { activeSymbol, selectSymbol } = useBoard();
  const [tab, setTab] = useState<"stories" | "trends" | "symbol">("stories");
  const [windowKey, setWindowKey] = useState<"24h" | "7d">("24h");
  const [overview, setOverview] = useState<SocialOverviewPayload | null>(null);
  const [symData, setSymData] = useState<SocialSymbolPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<SocialOverviewPayload>(`/api/social/overview?window=${windowKey}`, ac.signal)
      .then((res) => {
        setOverview(res);
        setError(null);
      })
      .catch((err) => {
        if (!ac.signal.aborted) setError(String(err));
      });
    return () => ac.abort();
  }, [windowKey]);

  useEffect(() => {
    if (tab !== "symbol" || !overview?.configured) return;
    const ac = new AbortController();
    fetchJson<SocialSymbolPayload>(
      `/api/social/symbol/${encodeURIComponent(activeSymbol.symbol)}`,
      ac.signal,
    )
      .then((res) => setSymData(res))
      .catch(() => setSymData(null));
    return () => ac.abort();
  }, [tab, activeSymbol.symbol, overview?.configured]);

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>Social Pulse</strong>
        {(["stories", "trends", "symbol"] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={`pill-btn ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t === "stories" ? "Stories" : t === "trends" ? "Trends" : activeSymbol.symbol}
          </button>
        ))}
        <span className="panel-toolbar-spacer" />
        {tab === "stories" && overview?.configured && (
          <>
            {(["24h", "7d"] as const).map((w) => (
              <button
                key={w}
                type="button"
                className={`pill-btn ${windowKey === w ? "active" : ""}`}
                onClick={() => setWindowKey(w)}
              >
                {w}
              </button>
            ))}
          </>
        )}
      </div>

      <div className="panel-body">
        {!overview && !error && <div className="panel-empty">Checking Fortuna Social Pulse...</div>}
        {error && !overview && <div className="panel-empty neg">Social Pulse unavailable ({error})</div>}

        {overview && overview.status === "unconfigured" && (
          <div className="editorial-box">
            <h3>Fortuna Social Tracker is ready to plug in</h3>
            <p style={{ margin: "0 0 8px", color: "var(--ink-2)" }}>
              Connect <code>social-api.fortuna.cc</code> to read rising &amp; fading social narratives,
              cross-asset theme radars (<code>neoclouds</code>, <code>ai-capex</code>, crypto, equities),
              and per-symbol mention velocity with bull/bear conviction.
            </p>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10.5, background: "var(--bg-paper)", padding: "6px 8px", border: "1px solid var(--rule)" }}>
              FORTUNA_API_KEY=FORTUNA-...
            </div>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 10.5 }}>
              Add the key to <code>.env</code> on the server and restart. Keys stay strictly server-side
              with aggressive caching (10–15m) and 429 Retry-After protection.
            </p>
          </div>
        )}

        {overview && overview.configured && tab === "stories" && (
          overview.stories.length === 0 ? (
            <div className="panel-empty">{overview.error ? `Error: ${overview.error}` : "No clustered stories returned."}</div>
          ) : (
            overview.stories.map((story, idx) => {
              const totalDir = Math.max(1, story.long + story.short);
              const longPct = (story.long / totalDir) * 100;
              return (
                <div key={idx} className="wire-item">
                  <div className="wire-meta">
                    <span>
                      <span className={`state-badge ${story.section === "rising" ? "bull" : "bear"}`}>
                        {story.section}
                      </span>{" "}
                      <span>{story.kind}</span>
                    </span>
                    <span>
                      {story.accounts} accts · {story.n} claims
                      {story.burst !== null ? ` · burst ${fmtNumber(story.burst, 1)}` : ""}
                    </span>
                  </div>
                  <div style={{ fontFamily: "var(--font-sans)", fontWeight: 600, fontSize: 12, marginBottom: 2 }}>
                    {story.headline}
                  </div>
                  {story.summary && (
                    <div className="wire-text ink2" style={{ fontSize: 11 }}>{story.summary}</div>
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                    <span className="pos" style={{ fontSize: 9.5 }}>L {story.long}</span>
                    <div className="bar-track" style={{ flex: 1, height: 6 }}>
                      <div className="bar-fill-pos" style={{ width: `${longPct}%` }} />
                    </div>
                    <span className="neg" style={{ fontSize: 9.5 }}>S {story.short}</span>
                  </div>
                  {story.markets.length > 0 && (
                    <div className="chip-row">
                      {story.markets.map((m, mi) => {
                        const label = m.symbol || m.title || "";
                        return (
                          <button
                            key={mi}
                            type="button"
                            className="tag-chip"
                            style={{ cursor: m.symbol ? "pointer" : "default" }}
                            onClick={() => m.symbol && selectSymbol({ symbol: m.symbol })}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )
        )}

        {overview && overview.configured && tab === "trends" && (
          <table className="bs-table">
            <thead>
              <tr>
                <th>Theme</th>
                <th className="num">Claims</th>
                <th className="num">Accts</th>
                <th className="num">Conv</th>
              </tr>
            </thead>
            <tbody>
              {overview.trends.map((trend) => (
                <tr key={trend.slug}>
                  <td>
                    <strong>{trend.label}</strong>
                    {trend.description && <span className="sub-line">{trend.description.slice(0, 72)}</span>}
                  </td>
                  <td className="num">{trend.thesis_count}</td>
                  <td className="num">{trend.account_count}</td>
                  <td className="num">{trend.avg_conviction !== null ? trend.avg_conviction.toFixed(2) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {overview && overview.configured && tab === "symbol" && (
          !symData ? (
            <div className="panel-empty">Loading {activeSymbol.symbol} social tape...</div>
          ) : (
            <>
              {symData.mentions.length > 0 && (
                <div className="panel-pad" style={{ borderBottom: "1px solid var(--rule)" }}>
                  <div style={{ fontSize: 10.5, fontWeight: 600, marginBottom: 4 }}>
                    Daily mentions · {symData.symbol}
                  </div>
                  <SeriesSparkline
                    points={symData.mentions.map((m) => ({
                      date: m.t.slice(0, 10),
                      value: m.mentions,
                    }))}
                    height={74}
                    valueFmt={(v) => String(Math.round(v))}
                  />
                </div>
              )}
              {symData.feed.length === 0 ? (
                <div className="panel-empty">No recent social claims for {symData.symbol}.</div>
              ) : (
                symData.feed.map((item, idx) => {
                  const href = safeUrl(item.source_url);
                  return (
                    <div key={item.id ?? idx} className="wire-item">
                      <div className="wire-meta">
                        <span>
                          <strong>{item.account_name || item.handle || "account"}</strong>
                          {item.direction && (
                            <>
                              {" · "}
                              <span className={item.direction === "long" ? "pos" : "neg"}>
                                {item.direction.toUpperCase()}
                              </span>
                            </>
                          )}
                        </span>
                        <span>
                          {item.conviction !== null && item.conviction !== undefined
                            ? `conv ${item.conviction.toFixed(2)} · `
                            : ""}
                          {fmtRelativeAgo(item.posted_at)}
                          {href && (
                            <>
                              {" · "}
                              <a href={href} target="_blank" rel="noopener noreferrer" className="ink2">
                                post
                              </a>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="wire-text">
                        <strong>{item.subject}</strong> — {item.prediction}
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )
        )}
      </div>

      <div className="panel-footer">
        <span>Fortuna Social API v2</span>
        <span>{overview?.status === "unconfigured" ? "awaiting FORTUNA_API_KEY" : overview?.is_stale ? "stale cache" : "cached"}</span>
      </div>
    </div>
  );
}
