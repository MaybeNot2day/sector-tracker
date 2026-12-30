export type FreshnessState = "connecting" | "fresh" | "partial" | "stale" | "error";

export interface ActiveSymbol {
  symbol: string;
  provider?: string;
  assetType?: string;
  name?: string;
}

export interface NestedQuote {
  symbol: string;
  asset_type?: string;
  provider?: string;
  last: number | null;
  previous_close?: number | null;
  change_abs?: number | null;
  change_pct?: number | null;
  display_last?: number | null;
  display_change_pct?: number | null;
  display_currency?: string | null;
  currency?: string | null;
  volume?: number | null;
  funding_rate?: number | null;
  open_interest_usd?: number | null;
  is_stale?: boolean;
  error?: string | null;
  timestamp?: string | null;
}

export interface QuoteRow {
  symbol: string;
  name?: string | null;
  type?: string;
  asset_type?: string;
  source?: string;
  provider?: string;
  exchange?: string | null;
  quote?: NestedQuote | null;
  last?: number | null;
  previous_close?: number | null;
  change_abs?: number | null;
  change_pct?: number | null;
  display_last?: number | null;
  display_change_pct?: number | null;
  display_currency?: string | null;
  currency?: string | null;
  volume?: number | null;
  funding_rate?: number | null;
  open_interest_usd?: number | null;
  is_stale?: boolean;
  error?: string | null;
  timestamp?: string | null;
  summary?: {
    sparkline?: number[];
    performance?: {
      "1D"?: number | null;
      "1W"?: number | null;
      "1M"?: number | null;
      "3M"?: number | null;
      YTD?: number | null;
      "1Y"?: number | null;
    };
    rvol?: number | null;
    has_history?: boolean;
  } | null;
}

export function flattenAssetQuote(row: QuoteRow): {
  symbol: string;
  name: string | null;
  provider: string | undefined;
  assetType: string | undefined;
  last: number | null;
  changePct: number | null;
  volume: number | null;
  fundingRate: number | null;
  openInterestUsd: number | null;
  isStale: boolean;
  error: string | null;
} {
  const q = row.quote;
  return {
    symbol: row.symbol,
    name: row.name ?? null,
    provider: q?.provider ?? row.provider ?? row.source,
    assetType: q?.asset_type ?? row.asset_type ?? row.type,
    last: q?.display_last ?? q?.last ?? row.display_last ?? row.last ?? null,
    changePct:
      q?.display_change_pct ??
      q?.change_pct ??
      row.display_change_pct ??
      row.change_pct ??
      row.summary?.performance?.["1D"] ??
      null,
    volume: q?.volume ?? row.volume ?? null,
    fundingRate: q?.funding_rate ?? row.funding_rate ?? null,
    openInterestUsd: q?.open_interest_usd ?? row.open_interest_usd ?? null,
    isStale: Boolean(q?.is_stale ?? row.is_stale),
    error: q?.error ?? row.error ?? null,
  };
}

export interface QuoteGroup {
  name: string;
  category?: string | null;
  assets: QuoteRow[];
}

export interface MacroTapeItem {
  symbol: string;
  label: string;
  unit?: string;
  last: number;
  change_abs?: number | null;
  change_pct?: number | null;
  invert_tone?: boolean;
  is_stale?: boolean;
}

export interface ThemeMetric {
  name: string;
  count: number;
  score: number;
  change_1d: number | null;
  change_5d: number | null;
  advance_pct: number | null;
  above_50dma_pct: number | null;
  acceleration: number | null;
  status: string;
  rank: number;
}

export interface BenchmarkMetric {
  symbol: string;
  name?: string;
  type?: string;
  last: number | null;
  change_1d: number | null;
  change_5d: number | null;
  above_20dma?: boolean;
  above_50dma?: boolean;
  above_200dma?: boolean;
  distance_50dma?: number | null;
  atr_extension?: number | null;
  high_20d?: boolean;
  low_20d?: boolean;
  high_52w?: boolean;
  low_52w?: boolean;
}

export interface UniverseBreadth {
  total: number;
  quoted: number;
  advancers: number;
  decliners: number;
  unchanged?: number;
  advance_pct: number;
  above_20dma_pct?: number | null;
  above_50dma_pct?: number | null;
  above_200dma_pct?: number | null;
  highs_20d?: number;
  lows_20d?: number;
  highs_52w?: number;
  lows_52w?: number;
  up_3pct?: number;
  down_3pct?: number;
}

export interface CryptoBreadth {
  total: number;
  quoted?: number;
  advancers: number;
  decliners: number;
  advance_pct: number;
  up_3pct?: number;
  down_3pct?: number;
  up_10pct?: number;
  down_10pct?: number;
  median_change?: number | null;
  volume_usd?: number | null;
  positive_funding_pct?: number | null;
}

export interface RegimeSummary {
  label: string;
  tone?: "positive" | "negative" | "neutral" | string;
  dominant?: ThemeMetric | null;
  emerging?: ThemeMetric | null;
  fading?: ThemeMetric | null;
  vix?: {
    level?: number | null;
    change_pct?: number | null;
    state?: string;
    tone?: string;
  } | null;
}

export interface BoardOverview {
  as_of?: string;
  regime?: RegimeSummary;
  universe?: UniverseBreadth;
  crypto_breadth?: CryptoBreadth;
  benchmarks?: BenchmarkMetric[];
  themes?: ThemeMetric[];
  rotation?: {
    climbers?: ThemeMetric[];
    fallers?: ThemeMetric[];
  };
}

export interface QuotesPayload {
  groups: QuoteGroup[];
  macro?: MacroTapeItem[];
  overview?: BoardOverview;
  crypto_tape?: QuoteRow[];
  ui_version?: string;
  updated_at?: string;
}

export interface HistoryPoint {
  date: string;
  value: number;
}

export interface HistoryHorizon {
  points: HistoryPoint[];
  start: string;
  end: string;
  low: number;
  high: number;
}

export interface MacroMatrixRow {
  id: string;
  label: string;
  unit: string;
  risk_off_high: boolean;
  value: number;
  week_before: number | null;
  week_change: number | null;
  week_change_unit: string | null;
  week_sd: number | null;
  week_in_sd: number | null;
  z_2y: number | null;
  z_10y: number | null;
  z_30y: number | null;
  z_50y: number | null;
  span_years: number;
  mean_2y: number | null;
  sd_2y: number | null;
  readings_2y: number;
  percentile_normal: number | null;
  percentile_empirical: number | null;
  state: string;
  as_of: string;
  description: string;
  regime_note: string;
  source_note: string;
  history: Record<string, HistoryHorizon>;
}

export interface BtcVsGoldBenchmark {
  id: "btc_vs_gold";
  label: string;
  current_ratio: number;
  mean_2y: number;
  sd_2y: number;
  z: number;
  band: string;
  state: string;
  as_of: string;
  description: string;
  history: Record<string, HistoryHorizon>;
}

export interface BtcLiquidityPoint {
  date: string;
  btc_price: number;
  implied_price: number;
  net_liquidity_b: number;
  z: number;
}

export interface BtcVsFedLiquidityBenchmark {
  id: "btc_vs_fed_liquidity";
  label: string;
  z: number;
  band: string;
  state: string;
  btc_now: number;
  implied_price: number;
  reading_date: string;
  btc_that_wednesday: number;
  figures_out_date: string;
  net_liquidity_b: number;
  streak_weeks: number;
  streak_since: string | null;
  streak_direction: string | null;
  prior_streaks: Array<{ direction: string; weeks: number; start: string; end: string }>;
  z_low: number;
  z_high: number;
  price_low: number;
  price_high: number;
  description: string;
  as_of: string;
  series: BtcLiquidityPoint[];
}

export interface MacroMatrixPayload {
  status: string;
  updated_at: string;
  is_stale: boolean;
  error?: string;
  warnings: string[];
  rows: MacroMatrixRow[];
  benchmarks: {
    btc_vs_gold?: BtcVsGoldBenchmark;
    btc_vs_fed_liquidity?: BtcVsFedLiquidityBenchmark;
  };
}

export interface EtfFlowWindowStat {
  flow_usd: number | null;
  avg_usd: number | null;
  std_usd: number | null;
  z_score: number | null;
  label: string;
}

export interface EtfAssetPayload {
  asset: string;
  name: string;
  latest_date: string | null;
  settled_up_to?: string | null;
  latest_flow_usd: number | null;
  five_day_flow_usd: number | null;
  ten_day_flow_usd: number | null;
  summary?: {
    day: EtfFlowWindowStat;
    week: EtfFlowWindowStat;
    month: EtfFlowWindowStat;
  };
  weekly_series?: Array<{
    week_start: string;
    week_end: string;
    flow_usd: number;
    cumulative_usd: number;
  }>;
  weekly_span?: {
    start_date: string;
    end_date: string;
    min_usd: number;
    max_usd: number;
  } | null;
  recent_dates?: string[];
  by_fund?: Array<{
    ticker: string;
    issuer: string;
    flows: number[];
  }>;
  other_funds?: { count: number; flows: number[] };
  all_funds?: { flows: number[] };
}

export interface CryptoEtfFlowsPayload {
  status: string;
  source: string;
  updated_at: string;
  is_stale: boolean;
  error?: string;
  assets: EtfAssetPayload[];
}

export interface DeribitExpiryRow {
  expiry_date: string;
  expiry_utc: string;
  cadence: string;
  calls_oi: number;
  puts_oi: number;
  total_oi: number;
  notional_usd: number;
  oi_share_pct: number;
  gamma_share_pct: number;
  net_gex_usd: number;
}

export interface DeribitStrikeRow {
  strike: number;
  call_oi: number;
  put_oi: number;
  call_gex_usd: number;
  put_gex_usd: number;
  net_gex_usd: number;
  abs_gex_usd: number;
}

export interface DeribitStrikeSummary {
  strikes: DeribitStrikeRow[];
  call_wall: number | null;
  put_wall: number | null;
  zero_gamma: number | null;
  max_pain: number | null;
}

export interface DeribitOptionsPayload {
  status: string;
  currency: string;
  updated_at: string;
  is_stale: boolean;
  error?: string;
  spot: number | null;
  expiries: DeribitExpiryRow[];
  totals: {
    calls_oi: number;
    puts_oi: number;
    total_oi: number;
    notional_usd: number;
    oi_share_pct: number;
    gamma_share_pct: number;
  } | null;
  gex_by_expiry: Record<string, DeribitStrikeSummary>;
}

export interface OptionsCalendarEvent {
  id: string;
  kind: "opex" | "vix" | "cme_btc";
  date: string;
  ends_utc: string;
  title: string;
  is_major: boolean;
  note: string | null;
}

export interface OptionsCalendarPayload {
  generated_at: string;
  months: number;
  rules: Record<string, string>;
  events: OptionsCalendarEvent[];
}

export interface SocialOverviewPayload {
  status: string;
  configured: boolean;
  window: string;
  updated_at: string | null;
  is_stale: boolean;
  error?: string;
  message?: string;
  stories: Array<{
    headline: string;
    summary: string | null;
    kind: string;
    section: string;
    burst: number | null;
    n: number;
    accounts: number;
    long: number;
    short: number;
    markets: Array<{ id?: number; title?: string; kind?: string; symbol?: string }>;
    contributors: Array<{ handle?: string; display_name?: string }>;
  }>;
  trends: Array<{
    slug: string;
    label: string;
    description: string;
    broad: boolean;
    thesis_count: number;
    account_count: number;
    avg_conviction: number | null;
  }>;
}

export interface SocialSymbolPayload {
  status: string;
  configured: boolean;
  symbol: string;
  updated_at?: string;
  is_stale?: boolean;
  error?: string;
  message?: string;
  feed: Array<{
    id?: number;
    subject: string;
    prediction: string;
    reasoning?: string | null;
    conviction?: number | null;
    posted_at?: string | null;
    source_url?: string | null;
    account_name?: string | null;
    handle?: string | null;
    direction?: string | null;
  }>;
  mentions: Array<{
    t: string;
    mentions: number;
    accounts: number;
    long: number;
    short: number;
    sentiment: number | null;
  }>;
  summary?: Record<string, unknown> | null;
}

export type PanelId =
  | "daily-pulse"
  | "markets"
  | "chart"
  | "macro"
  | "macro-detail"
  | "etf-flows"
  | "deribit-gex"
  | "options-calendar"
  | "equity-options"
  | "catalysts"
  | "news"
  | "social-pulse"
  | "reports"
  | "fringe"
  | "earnings"
  | "ai-tech"
  | "rates-breadth";
