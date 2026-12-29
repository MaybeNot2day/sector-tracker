// Transport heartbeats and board-computation timestamps are not quote updates.
// Providers decide staleness (including exchange-session rules); show their
// state and actual quote timestamps without assuming an open socket is fresh.
export function quoteFreshness(payload, cached = false) {
  const entries = (payload?.groups || []).flatMap((group) =>
    (group.assets || []).map((asset) => ({ symbol: asset.symbol || asset.quote?.symbol || "?", quote: asset.quote }))
  );
  let unavailable = 0;
  let stale = 0;
  let timestamp = null;
  const staleSymbols = [];
  const unavailableSymbols = [];
  entries.forEach(({ symbol, quote }) => {
    const stamp = Date.parse(quote?.timestamp || "");
    if (!quote || quote.error || !Number.isFinite(quote.last) || !Number.isFinite(stamp)) {
      unavailable += 1;
      unavailableSymbols.push(symbol);
      return;
    }
    if (quote.is_stale) {
      stale += 1;
      staleSymbols.push(symbol);
    }
    if (timestamp === null || stamp > timestamp) timestamp = stamp;
  });
  const total = entries.length;
  const affected = [...staleSymbols, ...unavailableSymbols];
  if (cached) return { state: "cached", label: "Cached quotes · refreshing", timestamp, affected: [] };
  if (!total || unavailable === total) {
    return { state: "unavailable", label: "Quotes unavailable", timestamp, affected: unavailableSymbols };
  }
  const affectedCount = stale + unavailable;
  if (affectedCount === 0) {
    return { state: "fresh", label: "Fresh quotes", timestamp, affected: [] };
  }
  if (affectedCount < total && affectedCount / total < 0.2 && affectedCount < 10) {
    return {
      state: "partial",
      label: `${affectedCount} of ${total} quotes stale/unavailable`,
      timestamp,
      affected,
    };
  }
  return {
    state: "stale",
    label: `${stale} stale · ${unavailable} unavailable of ${total} quotes`,
    timestamp,
    affected,
  };
}
