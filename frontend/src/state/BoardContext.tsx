import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { DockviewApi } from "dockview-core";
import { fetchJson, openQuotesSocket } from "../api/client";
import {
  flattenAssetQuote,
  type ActiveSymbol,
  type BoardOverview,
  type FreshnessState,
  type MacroTapeItem,
  type PanelId,
  type QuoteGroup,
  type QuoteRow,
  type QuotesPayload,
} from "../types";

export interface PersonalWatchlistItem {
  symbol: string;
  name?: string;
}

interface BoardContextValue {
  quotes: QuoteGroup[];
  macroTape: MacroTapeItem[];
  cryptoTape: QuoteRow[];
  overview: BoardOverview;
  allAssets: QuoteRow[];
  freshness: FreshnessState;
  lastUpdatedAt: string | null;
  staleCount: number;
  wsConnected: boolean;
  uiVersionChanged: boolean;
  activeSymbol: ActiveSymbol;
  selectSymbol: (sym: ActiveSymbol) => void;
  selectedMarketGroup: string;
  setSelectedMarketGroup: (group: string) => void;
  focusSector: (groupName: string) => void;
  theme: "paper" | "dark";
  toggleTheme: () => void;
  personalWatchlist: PersonalWatchlistItem[];
  addToWatchlist: (symbol: string) => void;
  removeFromWatchlist: (symbol: string) => void;
  editToken: string;
  setEditToken: (token: string) => void;
  newsVersion: number;
  latestNewsPayload: unknown;
  dockApiRef: React.MutableRefObject<DockviewApi | null>;
  openPanel: (panelId: PanelId, title?: string, params?: Record<string, unknown>, floating?: boolean) => void;
}

const BoardContext = createContext<BoardContextValue | null>(null);

const CACHE_KEY = "broadsheet-board-cache-v1";
const THEME_KEY = "broadsheet-theme-v1";
const WATCHLIST_KEY = "broadsheet-watchlist-v1";
const EDIT_TOKEN_KEY = "broadsheet-edit-token-v1";

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function BoardProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const cached = useMemo(() => loadJsonStorage<{ at: number; payload: QuotesPayload } | null>(CACHE_KEY, null), []);
  const [quotes, setQuotes] = useState<QuoteGroup[]>(cached?.payload?.groups ?? []);
  const [macroTape, setMacroTape] = useState<MacroTapeItem[]>(cached?.payload?.macro ?? []);
  const [cryptoTape, setCryptoTape] = useState<QuoteRow[]>(cached?.payload?.crypto_tape ?? []);
  const [overview, setOverview] = useState<BoardOverview>(cached?.payload?.overview ?? {});
  const [selectedMarketGroup, setSelectedMarketGroup] = useState<string>("ALL");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(
    cached?.payload?.updated_at ?? null,
  );
  const [freshness, setFreshness] = useState<FreshnessState>(cached ? "stale" : "connecting");
  const [staleCount, setStaleCount] = useState<number>(0);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [uiVersionChanged, setUiVersionChanged] = useState<boolean>(false);
  const initialVersionRef = useRef<string | null>(null);
  const [newsVersion, setNewsVersion] = useState(0);
  const [latestNewsPayload, setLatestNewsPayload] = useState<unknown>(null);

  const [activeSymbol, setActiveSymbol] = useState<ActiveSymbol>({
    symbol: "BTC",
    provider: "hyperliquid",
    assetType: "crypto",
    name: "Bitcoin",
  });

  const [theme, setTheme] = useState<"paper" | "dark">(() => {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "dark" ? "dark" : "paper";
  });

  const [personalWatchlist, setPersonalWatchlist] = useState<PersonalWatchlistItem[]>(() =>
    loadJsonStorage<PersonalWatchlistItem[]>(WATCHLIST_KEY, []),
  );

  const [editToken, setEditTokenState] = useState<string>(() => localStorage.getItem(EDIT_TOKEN_KEY) ?? "");

  const dockApiRef = useRef<DockviewApi | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "paper" ? "dark" : "paper"));
  }, []);

  const setEditToken = useCallback((token: string) => {
    setEditTokenState(token);
    if (token) localStorage.setItem(EDIT_TOKEN_KEY, token);
    else localStorage.removeItem(EDIT_TOKEN_KEY);
  }, []);

  const addToWatchlist = useCallback((symbol: string) => {
    const clean = symbol.trim().toUpperCase();
    if (!clean) return;
    setPersonalWatchlist((prev) => {
      if (prev.some((item) => item.symbol === clean)) return prev;
      const next = [...prev, { symbol: clean }];
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const removeFromWatchlist = useCallback((symbol: string) => {
    setPersonalWatchlist((prev) => {
      const next = prev.filter((item) => item.symbol !== symbol);
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const applyQuotesPayload = useCallback((payload: QuotesPayload, isLive: boolean) => {
    if (!payload || !Array.isArray(payload.groups)) return;
    setQuotes(payload.groups);
    if (Array.isArray(payload.macro)) setMacroTape(payload.macro);
    if (Array.isArray(payload.crypto_tape)) setCryptoTape(payload.crypto_tape);
    if (payload.overview && typeof payload.overview === "object") setOverview(payload.overview);

    let total = 0;
    let stale = 0;
    for (const group of payload.groups) {
      for (const asset of group.assets) {
        total += 1;
        const flat = flattenAssetQuote(asset);
        if (flat.isStale || flat.error) stale += 1;
      }
    }
    setStaleCount(stale);
    if (isLive) {
      setFreshness(total > 0 && stale > 0 && stale < total ? "partial" : stale >= total && total > 0 ? "stale" : "fresh");
      setLastUpdatedAt(new Date().toISOString());
    }

    if (typeof payload.ui_version === "string" && payload.ui_version) {
      if (initialVersionRef.current === null) {
        initialVersionRef.current = payload.ui_version;
      } else if (initialVersionRef.current !== payload.ui_version) {
        setUiVersionChanged(true);
      }
    }

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), payload }));
    } catch {
      // Ignore storage quota errors.
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<QuotesPayload>("/api/quotes", ac.signal)
      .then((payload) => applyQuotesPayload(payload, true))
      .catch(() => setFreshness((prev) => (prev === "connecting" ? "error" : prev)));

    const closeWs = openQuotesSocket({
      onOpen: () => setWsConnected(true),
      onClose: () => {
        setWsConnected(false);
        setFreshness((prev) => (prev === "fresh" || prev === "partial" ? "stale" : prev));
      },
      onMessage: (msg) => {
        if (msg.type === "quotes" && msg.data && typeof msg.data === "object") {
          applyQuotesPayload(msg.data as QuotesPayload, true);
        } else if (msg.type === "news") {
          setLatestNewsPayload(msg.data);
          setNewsVersion((v) => v + 1);
        }
      },
    });

    return () => {
      ac.abort();
      closeWs();
    };
  }, [applyQuotesPayload]);

  const allAssets = useMemo(() => {
    const seen = new Set<string>();
    const out: QuoteRow[] = [];
    for (const g of quotes) {
      for (const a of g.assets) {
        const flat = flattenAssetQuote(a);
        const key = `${flat.provider ?? ""}:${a.symbol}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(a);
      }
    }
    return out;
  }, [quotes]);

  const selectSymbol = useCallback((sym: ActiveSymbol) => {
    setActiveSymbol(sym);
  }, []);

  const openPanel = useCallback(
    (panelId: PanelId, title?: string, params?: Record<string, unknown>, floating = false) => {
      const api = dockApiRef.current;
      if (!api) return;
      const instanceId =
        panelId === "macro-detail" && typeof params?.rowId === "string"
          ? `macro-detail:${params.rowId}`
          : panelId;
      const existing = api.getPanel(instanceId);
      if (existing) {
        existing.api.setActive();
        return;
      }
      const panelTitle = title ?? PANEL_TITLES[panelId] ?? panelId;
      if (floating) {
        api.addPanel({
          id: instanceId,
          component: panelId,
          title: panelTitle,
          params,
          floating: {
            width: panelId === "macro-detail" ? 620 : 520,
            height: panelId === "macro-detail" ? 440 : 380,
            x: Math.max(40, Math.round(window.innerWidth / 2 - 300)),
            y: Math.max(60, Math.round(window.innerHeight / 2 - 220)),
          },
        });
      } else {
        api.addPanel({
          id: instanceId,
          component: panelId,
          title: panelTitle,
          params,
        });
      }
    },
    [],
  );

  const focusSector = useCallback(
    (groupName: string) => {
      setSelectedMarketGroup(groupName);
      openPanel("markets");
    },
    [openPanel],
  );

  const value: BoardContextValue = useMemo(
    () => ({
      quotes,
      macroTape,
      cryptoTape,
      overview,
      allAssets,
      freshness,
      lastUpdatedAt,
      staleCount,
      wsConnected,
      uiVersionChanged,
      activeSymbol,
      selectSymbol,
      selectedMarketGroup,
      setSelectedMarketGroup,
      focusSector,
      theme,
      toggleTheme,
      personalWatchlist,
      addToWatchlist,
      removeFromWatchlist,
      editToken,
      setEditToken,
      newsVersion,
      latestNewsPayload,
      dockApiRef,
      openPanel,
    }),
    [
      quotes,
      macroTape,
      cryptoTape,
      overview,
      allAssets,
      freshness,
      lastUpdatedAt,
      staleCount,
      wsConnected,
      uiVersionChanged,
      activeSymbol,
      selectSymbol,
      selectedMarketGroup,
      setSelectedMarketGroup,
      focusSector,
      theme,
      toggleTheme,
      personalWatchlist,
      addToWatchlist,
      removeFromWatchlist,
      editToken,
      setEditToken,
      newsVersion,
      latestNewsPayload,
      openPanel,
    ],
  );

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>;
}

export function useBoard(): BoardContextValue {
  const ctx = useContext(BoardContext);
  if (!ctx) throw new Error("useBoard must be used inside BoardProvider");
  return ctx;
}

export const PANEL_TITLES: Record<PanelId, string> = {
  "daily-pulse": "Market Read",
  markets: "Markets",
  chart: "Chart",
  macro: "Macro Matrix",
  "macro-detail": "Macro Inspector",
  "etf-flows": "ETF Flows",
  "deribit-gex": "Deribit Options & GEX",
  "options-calendar": "US Options Calendar",
  "equity-options": "Equity Options GEX",
  catalysts: "Catalysts & Key Dates",
  news: "News Wire",
  "social-pulse": "Social Pulse",
  reports: "Daily Briefs",
  fringe: "Fringe Corner",
  earnings: "Earnings",
  "ai-tech": "AI & Tech",
  "rates-breadth": "Rates & Breadth",
};
