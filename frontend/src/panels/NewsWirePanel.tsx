import React, { useEffect, useMemo, useState } from "react";
import { fetchJson } from "../api/client";
import { useBoard } from "../state/BoardContext";
import { fmtRelativeAgo, safeUrl } from "../utils/format";

interface NewsItem {
  id: string;
  channel: string;
  channel_title?: string;
  text: string;
  timestamp: string;
  url?: string;
}

interface NewsCluster {
  label?: string;
  count?: number;
  items?: unknown[];
}

interface NewsResponse {
  items?: NewsItem[];
  map?: { clusters?: NewsCluster[] };
}

export function NewsWirePanel(): React.ReactElement {
  const { newsVersion, latestNewsPayload, activeSymbol, selectSymbol } = useBoard();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [clusters, setClusters] = useState<NewsCluster[]>([]);
  const [filter, setFilter] = useState<"all" | "relevant" | "symbol">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<NewsResponse>("/api/news", ac.signal)
      .then((res) => {
        setItems(Array.isArray(res.items) ? res.items : []);
        if (Array.isArray(res.map?.clusters)) setClusters(res.map.clusters);
      })
      .catch(() => undefined);
    fetchJson<{ clusters?: NewsCluster[] }>("/api/news/map", ac.signal)
      .then((res) => {
        if (Array.isArray(res.clusters)) setClusters(res.clusters);
      })
      .catch(() => undefined);
    return () => ac.abort();
  }, []);

  useEffect(() => {
    if (newsVersion === 0 || !latestNewsPayload || typeof latestNewsPayload !== "object") return;
    const payload = latestNewsPayload as NewsResponse;
    if (Array.isArray(payload.items)) setItems(payload.items);
    if (Array.isArray(payload.map?.clusters)) setClusters(payload.map.clusters);
  }, [newsVersion, latestNewsPayload]);

  const filtered = useMemo(() => {
    const symLower = activeSymbol.symbol.toLowerCase();
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const txt = (item.text ?? "").toLowerCase();
      if (filter === "symbol" && symLower && !txt.includes(symLower)) return false;
      if (filter === "relevant" && item.text.length < 40) return false;
      if (q && !txt.includes(q) && !(item.channel ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, filter, activeSymbol.symbol, search]);

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <strong>News Wire</strong>
        <button
          type="button"
          className={`pill-btn ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All
        </button>
        <button
          type="button"
          className={`pill-btn ${filter === "relevant" ? "active" : ""}`}
          onClick={() => setFilter("relevant")}
        >
          Key
        </button>
        <button
          type="button"
          className={`pill-btn ${filter === "symbol" ? "active" : ""}`}
          onClick={() => setFilter("symbol")}
        >
          {activeSymbol.symbol}
        </button>
        <input
          className="mini-input"
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 90, flex: 1, minWidth: 60 }}
        />
      </div>

      {clusters.length > 0 && (
        <div className="panel-toolbar" style={{ background: "var(--bg-paper)" }}>
          {clusters.slice(0, 8).map((c, idx) => (
            <button
              key={idx}
              type="button"
              className="tag-chip"
              style={{ cursor: "pointer" }}
              onClick={() => setSearch(c.label ?? "")}
            >
              {c.label} {c.count ?? ""}
            </button>
          ))}
        </div>
      )}

      <div className="panel-body">
        {filtered.length === 0 ? (
          <div className="panel-empty">No news items match the current filter.</div>
        ) : (
          filtered.map((item) => {
            const href = safeUrl(item.url);
            const tickers = Array.from(
              new Set(
                (item.text.match(/\$[A-Z]{2,6}\b/g) ?? []).map((t) => t.slice(1)),
              ),
            ).slice(0, 5);
            return (
              <div key={item.id} className="wire-item">
                <div className="wire-meta">
                  <span>
                    <strong>{item.channel_title || item.channel}</strong>
                  </span>
                  <span>
                    {fmtRelativeAgo(item.timestamp)} ago
                    {href && (
                      <>
                        {" · "}
                        <a href={href} target="_blank" rel="noopener noreferrer" className="ink2">
                          src
                        </a>
                      </>
                    )}
                  </span>
                </div>
                <div className="wire-text">{item.text}</div>
                {tickers.length > 0 && (
                  <div className="chip-row">
                    {tickers.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="pill-btn"
                        onClick={() => selectSymbol({ symbol: t })}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="panel-footer">
        <span>{filtered.length} headlines</span>
        <span>Public Telegram feeds</span>
      </div>
    </div>
  );
}
