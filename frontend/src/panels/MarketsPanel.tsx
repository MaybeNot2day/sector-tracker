import React, { useMemo, useState } from "react";
import { useBoard } from "../state/BoardContext";
import { flattenAssetQuote, type QuoteRow } from "../types";
import { fmtCompactUsd, fmtPct, fmtPrice, toneClass } from "../utils/format";

type SortKey = "symbol" | "last" | "change" | "perf" | "volume";
type PerfHorizon = "1W" | "1M" | "YTD";

export function MarketsPanel(): React.ReactElement {
  const {
    quotes,
    activeSymbol,
    selectSymbol,
    selectedMarketGroup,
    setSelectedMarketGroup,
    personalWatchlist,
    addToWatchlist,
    removeFromWatchlist,
    openPanel,
  } = useBoard();
  const selectedGroup = selectedMarketGroup;
  const setSelectedGroup = setSelectedMarketGroup;
  const [search, setSearch] = useState("");
  const [heatmap, setHeatmap] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("change");
  const [sortDesc, setSortDesc] = useState(true);
  const [perfHorizon, setPerfHorizon] = useState<PerfHorizon>("1M");
  const [watchInput, setWatchInput] = useState("");

  const groupNames = useMemo(() => {
    const names = quotes.map((g) => g.name);
    return ["ALL", "TRADFI", "CRYPTO", "WATCHLIST", ...names];
  }, [quotes]);

  const rows = useMemo(() => {
    let list: Array<QuoteRow & { groupName: string }> = [];
    if (selectedGroup === "WATCHLIST") {
      const watchSet = new Set(personalWatchlist.map((w) => w.symbol));
      const found = new Set<string>();
      for (const g of quotes) {
        for (const a of g.assets) {
          if (watchSet.has(a.symbol.toUpperCase()) && !found.has(a.symbol.toUpperCase())) {
            found.add(a.symbol.toUpperCase());
            list.push({ ...a, groupName: g.name });
          }
        }
      }
      for (const w of personalWatchlist) {
        if (!found.has(w.symbol)) {
          list.push({ symbol: w.symbol, last: null, groupName: "Personal" });
        }
      }
    } else {
      for (const g of quotes) {
        const cat = (g.category ?? "").toLowerCase();
        const isCrypto = cat === "crypto" || g.name.toUpperCase().includes("CRYPTO");
        if (selectedGroup === "TRADFI" && isCrypto) continue;
        if (selectedGroup === "CRYPTO" && !isCrypto) continue;
        if (
          selectedGroup !== "ALL" &&
          selectedGroup !== "TRADFI" &&
          selectedGroup !== "CRYPTO" &&
          g.name !== selectedGroup
        ) {
          continue;
        }
        for (const a of g.assets) {
          list.push({ ...a, groupName: g.name });
        }
      }
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.symbol.toLowerCase().includes(q) ||
          (r.name ?? "").toLowerCase().includes(q) ||
          r.groupName.toLowerCase().includes(q),
      );
    }

    list.sort((a, b) => {
      const fa = flattenAssetQuote(a);
      const fb = flattenAssetQuote(b);
      let va = 0;
      let vb = 0;
      if (sortKey === "symbol") {
        return sortDesc ? b.symbol.localeCompare(a.symbol) : a.symbol.localeCompare(b.symbol);
      } else if (sortKey === "last") {
        va = fa.last ?? -Infinity;
        vb = fb.last ?? -Infinity;
      } else if (sortKey === "change") {
        va = fa.changePct ?? -Infinity;
        vb = fb.changePct ?? -Infinity;
      } else if (sortKey === "perf") {
        va = a.summary?.performance?.[perfHorizon] ?? -Infinity;
        vb = b.summary?.performance?.[perfHorizon] ?? -Infinity;
      } else {
        va = fa.openInterestUsd ?? fa.volume ?? -Infinity;
        vb = fb.openInterestUsd ?? fb.volume ?? -Infinity;
      }
      return sortDesc ? vb - va : va - vb;
    });
    return list;
  }, [quotes, selectedGroup, personalWatchlist, search, sortKey, sortDesc, perfHorizon]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(key !== "symbol");
    }
  };

  const handleRowClick = (row: QuoteRow) => {
    const flat = flattenAssetQuote(row);
    selectSymbol({
      symbol: row.symbol,
      provider: flat.provider,
      assetType: flat.assetType,
      name: flat.name ?? undefined,
    });
  };

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <select
          className="mini-input"
          value={selectedGroup}
          onChange={(e) => setSelectedGroup(e.target.value)}
          aria-label="Filter group"
        >
          {groupNames.map((g) => (
            <option key={g} value={g}>
              {g === "ALL" ? "All groups" : g === "TRADFI" ? "TradFi" : g === "CRYPTO" ? "Crypto" : g === "WATCHLIST" ? `Watchlist (${personalWatchlist.length})` : g}
            </option>
          ))}
        </select>
        <input
          className="mini-input"
          placeholder="Filter ticker..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 110, flex: 1, minWidth: 70 }}
        />
        <button
          className="pill-btn"
          onClick={() =>
            setPerfHorizon((h) => (h === "1M" ? "1W" : h === "1W" ? "YTD" : "1M"))
          }
          title="Cycle return horizon column"
          type="button"
        >
          {perfHorizon}
        </button>
        <button
          className={`pill-btn ${heatmap ? "active" : ""}`}
          onClick={() => setHeatmap((v) => !v)}
          type="button"
        >
          Map
        </button>
      </div>

      {selectedGroup === "WATCHLIST" && (
        <div className="panel-toolbar">
          <input
            className="mini-input"
            placeholder="Add symbol (e.g. NVDA)"
            value={watchInput}
            onChange={(e) => setWatchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && watchInput.trim()) {
                addToWatchlist(watchInput);
                setWatchInput("");
              }
            }}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="pill-btn"
            onClick={() => {
              if (watchInput.trim()) {
                addToWatchlist(watchInput);
                setWatchInput("");
              }
            }}
          >
            + Add
          </button>
        </div>
      )}

      <div className="panel-body">
        {rows.length === 0 ? (
          <div className="panel-empty">No matching instruments.</div>
        ) : heatmap ? (
          <div className="heatmap-grid">
            {rows.map((row) => {
              const flat = flattenAssetQuote(row);
              const chg = flat.changePct;
              const cls = chg === null ? "" : chg > 0 ? "pos" : chg < 0 ? "neg" : "";
              return (
                <button
                  key={`${row.groupName}-${row.symbol}`}
                  type="button"
                  className={`heatmap-tile ${cls}`}
                  onClick={() => handleRowClick(row)}
                >
                  <div className="heatmap-sym">{row.symbol}</div>
                  <div className="heatmap-chg">{fmtPct(chg)}</div>
                  <div className="muted" style={{ fontSize: 9.5 }}>
                    {fmtPrice(flat.last)}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <table className="bs-table">
            <thead>
              <tr>
                <th className="clickable" onClick={() => toggleSort("symbol")}>
                  Sym
                </th>
                <th className="num clickable" onClick={() => toggleSort("last")}>
                  Last
                </th>
                <th className="num clickable" onClick={() => toggleSort("change")}>
                  1D
                </th>
                <th className="num clickable" onClick={() => toggleSort("perf")}>
                  {perfHorizon}
                </th>
                <th className="num clickable" onClick={() => toggleSort("volume")}>
                  Vol/OI
                </th>
                {selectedGroup === "WATCHLIST" && <th />}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const flat = flattenAssetQuote(row);
                const perfVal = row.summary?.performance?.[perfHorizon] ?? null;
                const isActive = activeSymbol.symbol === row.symbol;
                const metric =
                  flat.fundingRate !== null
                    ? `${(flat.fundingRate * 100).toFixed(4)}%`
                    : flat.openInterestUsd
                      ? fmtCompactUsd(flat.openInterestUsd)
                      : flat.volume
                        ? fmtCompactUsd(flat.volume)
                        : "—";
                return (
                  <tr
                    key={`${row.groupName}-${row.symbol}`}
                    className={`clickable ${isActive ? "active-row" : ""}`}
                    onClick={() => handleRowClick(row)}
                  >
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontWeight: 600 }}>{row.symbol}</span>
                        {flat.isStale && <span className="warn" title="Stale quote"> *</span>}
                        <button
                          type="button"
                          className="muted"
                          style={{
                            border: "none",
                            background: "transparent",
                            padding: 0,
                            fontSize: 9.5,
                            cursor: "pointer",
                          }}
                          title={`Open ${row.symbol} chart`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRowClick(row);
                            openPanel("chart");
                          }}
                        >
                          ↗
                        </button>
                      </div>
                      <span className="sub-line">{flat.name || row.groupName}</span>
                    </td>
                    <td className="num">{fmtPrice(flat.last)}</td>
                    <td className={`num ${toneClass(flat.changePct)}`}>{fmtPct(flat.changePct)}</td>
                    <td className={`num ${toneClass(perfVal)}`}>
                      {fmtPct(perfVal, 1)}
                    </td>
                    <td className="num muted">{metric}</td>
                    {selectedGroup === "WATCHLIST" && (
                      <td className="num">
                        <button
                          type="button"
                          className="pill-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFromWatchlist(row.symbol);
                          }}
                        >
                          ×
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel-footer">
        <span>{rows.length} symbols</span>
        <span>Click row → inspect chart</span>
      </div>
    </div>
  );
}
