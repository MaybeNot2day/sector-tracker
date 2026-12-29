import {
  formatPrice, formatBoardPrice, formatCurrencyPrice, formatSigned,
  formatBoardSignedChange, formatSignedPct, formatPlainPct, formatSignedNumber,
  formatCompactPrice, currencyPrefix, formatUsdFlow, escapeHtml,
} from "./formatting.js?v=016e638c1af8";
import { flashCell } from "./animations.js?v=7cf11f1f25c1";
import { quoteFreshness } from "./quote-freshness.js?v=c851339853ae";
import { chartLegend, chartMarkup } from "./charts.js?v=e1e6a0615853";

const board = document.querySelector("#board");
const dailyBoard = document.querySelector("#daily-board");
const boardMeta = document.querySelector("#board-meta");
const statusCopy = document.querySelector("#status-copy");
const statusStrip = document.querySelector("#status-strip");
const focusChip = document.querySelector("#focus-chip");
const focusSymbolText = document.querySelector("#focus-symbol");
const connectionState = document.querySelector("#connection-state");
const liveFreshness = document.querySelector("#live-freshness");
const liveBadge = document.querySelector("#live-badge");
const telemetryPop = document.querySelector("#telemetry-pop");
const feedModeLabel = document.querySelector("#feed-mode");
const refreshButton = document.querySelector("#refresh-button");
const themeToggle = document.querySelector("#theme-toggle");
const viewButtons = Array.from(document.querySelectorAll(".view-tabs button"));
const dailyView = document.querySelector("#daily-view");
const marketsView = document.querySelector("#markets-view");
const fringeView = document.querySelector("#fringe-view");
const trendsView = document.querySelector("#trends-view");
const trendsGrid = document.querySelector("#trends-grid");
const trendsRangeButtons = Array.from(document.querySelectorAll("#trends-range button"));
const componentsTabs = document.querySelector("#components-tabs");
const componentsGrid = document.querySelector("#components-grid");
const earningsView = document.querySelector("#earnings-view");
const earningsBoard = document.querySelector("#earnings-board");
const earningsWeekLabel = document.querySelector("#earnings-week");
const earningsPrevButton = document.querySelector("#earnings-prev");
const earningsTodayButton = document.querySelector("#earnings-today");
const earningsNextButton = document.querySelector("#earnings-next");
const aiView = document.querySelector("#ai-view");
const aiSectionTabs = document.querySelector("#ai-section-tabs");
const aiModelsPanel = document.querySelector("#ai-models-panel");
const aiTokenIndexPanel = document.querySelector("#ai-token-index-panel");
const aiCapexPanel = document.querySelector("#ai-capex-panel");
const aiNeocloudsPanel = document.querySelector("#ai-neoclouds-panel");
const aiHardwarePanel = document.querySelector("#ai-hardware-panel");
const aiSourceLink = document.querySelector("#ai-source-link");
const aiDataStatus = document.querySelector("#ai-data-status");
const aiModelSearch = document.querySelector("#ai-model-search");
const aiModelFilters = document.querySelector("#ai-model-filters");
const aiProviderFilterSelect = document.querySelector("#ai-provider-filter");
const aiModelsSummary = document.querySelector("#ai-models-summary");
const aiModelsBoard = document.querySelector("#ai-models-board");
const aiIndexBoard = document.querySelector("#ai-index-board");
const aiCapexBoard = document.querySelector("#ai-capex-board");
const aiNeocloudsBoard = document.querySelector("#ai-neoclouds-board");
const aiHardwareBoard = document.querySelector("#ai-hardware-board");
const watchView = document.querySelector("#watch-view");
const watchGrid = document.querySelector("#watch-grid");
const watchAddInput = document.querySelector("#watch-add");
const watchStatus = document.querySelector("#watch-status");
const watchIntervalButtons = Array.from(document.querySelectorAll("#watch-intervals button"));
const watchBrowseButton = document.querySelector("#watch-browse");
const watchPicker = document.querySelector("#watch-picker");
const watchModeButtons = Array.from(document.querySelectorAll("#watch-mode button"));
const watchIntervalTabs = document.querySelector("#watch-intervals");
const watchSyncButton = document.querySelector("#watch-sync-x");
const watchListControls = document.querySelector("#watch-list-controls");
const watchListTabs = document.querySelector("#watch-list-tabs");
const watchListNewButton = document.querySelector("#watch-list-new");
const watchListRenameButton = document.querySelector("#watch-list-rename");
const watchListDeleteButton = document.querySelector("#watch-list-delete");
const watchListBoard = document.querySelector("#watch-list-board");
const chartWatchToggle = document.querySelector("#chart-watch-toggle");
const fringeBoard = document.querySelector("#fringe-board");
const marketSearch = document.querySelector("#market-search");
const marketFilterClear = document.querySelector("#market-filter-clear");
const marketLayoutToggle = document.querySelector("#market-layout-toggle");
const marketMapToggle = document.querySelector("#market-map-toggle");
const marketMapLegend = document.querySelector("#market-map-legend");
const marketFilterStatus = document.querySelector("#market-filter-status");
const categoryButtons = Array.from(document.querySelectorAll("#markets-view .category-tabs button"));
const cryptoTapeElement = document.querySelector("#crypto-tape");
const modal = document.querySelector("#chart-modal");
const modalShell = document.querySelector("#chart-modal .modal-shell");
const modalClose = document.querySelector("#modal-close");
const boardDialog = document.querySelector("#board-dialog");
const boardDialogForm = boardDialog.querySelector(".dialog-shell");
const boardDialogTitle = document.querySelector("#board-dialog-title");
const boardDialogMessage = document.querySelector("#board-dialog-message");
const boardDialogInput = document.querySelector("#board-dialog-input");
const boardDialogCancel = document.querySelector("#board-dialog-cancel");
const boardDialogOk = document.querySelector("#board-dialog-ok");
const chartTitle = document.querySelector("#chart-title");
const chartSubtitle = document.querySelector("#chart-subtitle");
const chartElement = document.querySelector("#chart");
const chartError = document.querySelector("#chart-error");
const profileElement = document.querySelector("#asset-profile");
const intervalButtons = Array.from(document.querySelectorAll(".intervals button"));
const editorModal = document.querySelector("#editor-modal");
const editorOpen = document.querySelector("#editor-open");
const editorClose = document.querySelector("#editor-close");
const editorStatus = document.querySelector("#editor-status");
const groupForm = document.querySelector("#group-form");
const groupNameInput = document.querySelector("#group-name");
const assetForm = document.querySelector("#asset-form");
const assetGroupSelect = document.querySelector("#asset-group");
const assetSymbolInput = document.querySelector("#asset-symbol");
const assetTypeSelect = document.querySelector("#asset-type");
const assetSourceSelect = document.querySelector("#asset-source");
const assetExchangeInput = document.querySelector("#asset-exchange");
const assetNameInput = document.querySelector("#asset-name");
const editorList = document.querySelector("#editor-list");
const macroStrip = document.querySelector("#macro-strip");
const catalystStrip = document.querySelector("#catalyst-strip");
const catalystDrawer = document.querySelector("#catalyst-drawer");
let catalystDrawerOpen = false;
const newsPanel = document.querySelector("#news-panel");
const newsList = document.querySelector("#news-list");
const newsMapModal = document.querySelector("#news-map-modal");
const newsMap = document.querySelector("#news-map");
const newsViewTabs = document.querySelector("#news-view-tabs");
const newsClusterPanel = document.querySelector("#news-cluster-panel");
const newsResizeHandle = document.querySelector("#news-resize-handle");
const newsClusterTitle = document.querySelector("#news-cluster-title");
const newsClusterItems = document.querySelector("#news-cluster-items");
const newsClusterClose = document.querySelector("#news-cluster-close");
const newsMapClose = document.querySelector("#news-map-close");
const newsStatus = document.querySelector("#news-status");
const newsToggle = document.querySelector("#news-toggle");
const newsClose = document.querySelector("#news-close");
const newsChannelsBar = document.querySelector("#news-channels");
const newsSearch = document.querySelector("#news-search");
const newsFilters = document.querySelector("#news-filters");
const newsResultCount = document.querySelector("#news-result-count");
const reportsModal = document.querySelector("#reports-modal");
const reportsOpenButton = document.querySelector("#reports-open");
const reportsCloseButton = document.querySelector("#reports-close");
const reportsBackButton = document.querySelector("#reports-back");
const reportsBadge = document.querySelector("#reports-badge");
const reportsListElement = document.querySelector("#reports-list");
const reportReaderElement = document.querySelector("#report-reader");
const helpTooltip = document.querySelector("#help-tooltip");
let activeHelpTip = null;

let latestData = null;
// Ticks that land while a view is hidden defer its render; selectView
// replays latestData on entry (see applyQuotes).
let boardRenderPending = false;
let dailyRenderPending = false;
let latestCryptoEtfFlows = null;
let latestKeyDates = null;
let latestFringe = null;
let fringeRevision = 0;
// Trade History rows the reader expanded; kept across Fringe re-renders.
const fringeExpandedTrades = new Set();
let latestSnapshots = null;
let watchlistConfig = null;
let activeSymbol = null;
let activeAsset = null;
let activeHistoryContext = null;
let activeRange = "1y";
let activeInterval = "1d";
// Open dialogs, bottom to top: Escape and the focus trap act on the TOP
// entry only, and closing a lower dialog must not disturb the ones above.
// Each entry remembers the element that opened it for focus return.
const dialogStack = []; // { dialog, trigger }
let chart = null;
let chartCandleSeries = null; // main modal candles, restyled on theme flips
let chartMovingAverageSeries = []; // [{ series, colorToken }]
let chartVolumeSeries = null;
let chartVolumeBars = [];
let chartPreviousCloseLine = null;
let chartLoadToken = 0;
let chartContextLoading = false;
let chartResizeObserver = null;
let chartResizeFrame = null;
let optionsLoadToken = 0;
let optionsPanelState = null;
let optionsProfileMode = "gex";
let marketSearchQuery = "";
let activeGroupFilter = "";
let marketSort = { key: "configured", direction: "default" };
let marketLayout = "grouped"; // "grouped" | "flat" | "map"
let marketCategory = "tradfi"; // "tradfi" | "crypto"
let tapeSorts = {}; // per-basket { key, direction }
let tapePages = {}; // per-basket page index
let mapResizeTimer = null;
let marketSearchTimer = null;
let feedMode = "poll"; // flips to "ws" only once the socket actually opens
let activeSocket = null; // live WS reference so wake-up checks can close a zombie
let lastWsFrameAt = 0; // Date.now() of the last WS frame (any type)
let lastWsQuoteAt = 0; // Date.now() of the last quotes WS payload, for zombie detection
let wsReconnectDelayMs = 3000; // doubles per failed reconnect, capped at 30s
const WS_STALE_FRAME_MS = 30000;
let activeView = "daily";
const TRENDS_TTL_MS = 5 * 60 * 1000;
const TRENDS_CATEGORY_ORDER = ["tradfi", "crypto", "commodities"];
const EARNINGS_TTL_MS = 10 * 60 * 1000;
let latestEarnings = null;
let earningsFetchedAt = 0;
let earningsLoadToken = 0;
let earningsWeekStart = null;
const earningsWeekCache = new Map();
let latestTrends = null;
let trendsDays = 90;
let trendsFetchedAt = 0;
let trendsLoadToken = 0;
let pendingChartFromUrl = null;
let restoringUrlState = false;
const COMPONENTS_TTL_MS = 60 * 60 * 1000;
let latestComponents = null;
let componentsCategory = "memory";
let componentsFetchedAt = 0;
let componentsLoading = false;
const AI_DATA_TTL_MS = 15 * 60 * 1000;
let activeAiSection = "models";
let latestAiModels = null;
let aiModelsFetchedAt = 0;
let aiModelsLoading = false;
let aiModelQuery = "";
let aiModelFilter = "all";
let aiProviderFilter = "all";
let aiModelSort = { key: "blended", direction: "asc" };
let latestAiIndex = null;
let aiIndexFetchedAt = 0;
let aiIndexLoading = false;
let latestAiCapex = null;
let aiCapexFetchedAt = 0;
let aiCapexLoading = false;
let latestAiNeoclouds = null;
let aiNeocloudsFetchedAt = 0;
let aiNeocloudsLoading = false;
let aiNeocloudFilter = "all";
let aiNeocloudDebtCompany = "";
const NEOCLOUD_FILTERS = [
  ["all", "All"],
  ["debt", "Debt"],
  ["equity", "Equity"],
  ["contract", "Contracts"],
];
const NEOCLOUD_CURRENCY_SYMBOLS = { USD: "$", EUR: "€", GBP: "£", AUD: "A$", CAD: "C$" };
const NEOCLOUD_WALL_SEGMENTS = [
  ["reported", "Reported principal (10-Q/10-K)"],
  ["reported_split", "Reported after-year bucket, split by deal maturities (est.)"],
  ["after_report", "Signed after latest report (commitment)"],
  ["deals", "Deal terms, due at maturity (no reported schedule)"],
  ["deals_amortizing", "Deal terms, equal installments assumed (est.)"],
];
let aiNeocloudView = "capital";
const NEOCLOUD_VIEWS = [
  ["capital", "Capital raised"],
  ["balance", "Balance sheets"],
  ["debt", "Debt & maturities"],
  ["ledger", "Ledger"],
];
// Reading guides for each Neocloud section: what the numbers are and what
// they signal. Kept next to the views so wording and columns change together.
const NEOCLOUD_HELP = {
  capital: {
    caption: "How the build-out is financed: deals announced each quarter against what listed issuers actually spent and raised.",
    points: [
      "Bars are debt and equity deals announced in SEC filings, at headline size (facility size or principal at signing), not cash received that quarter.",
      "Solid line: capex of listed issuers. Dashed line: their net financing cash flow, meaning new debt and equity minus repayments.",
      "Dashed line at or above the solid line: spending is funded by outside capital rather than operations. Normal in a build-out, but it depends on markets staying open.",
      "A rising debt share of the bars means the sector leans more on leverage; equity-heavy quarters dilute shareholders instead.",
      "The latest quarter fills in as 10-Qs arrive; the lines skip quarters until three quarters of listed issuers have reported.",
      "Private issuers: equity actually sold per Form D. Rounds without a Form D and private debt are not visible; IPO filing is the S-1/F-1 date.",
    ],
  },
  balance: {
    caption: "Latest reported balance sheet and the last four reported quarters for each listed issuer.",
    points: [
      "Net debt is debt minus cash. Leases are fixed obligations on top of debt, mostly data-center and equipment leases.",
      "Backlog (remaining performance obligations) is contracted future revenue, the cash flow lenders underwrite. Backlog well above debt is a cushion.",
      "Capex / rev. above 1× means spending more than the business earns: typical in a build-out, sustainable only while financing stays available.",
      "Net financing 4Q close to capex 4Q means growth is funded externally. Interest 4Q against revenue 4Q shows how expensive that funding is.",
      "Balance dates differ by issuer (fiscal years, foreign filers). * marks a figure last tagged in an older filing; hover for its date.",
    ],
  },
  debt: {
    caption: "When debt comes due, how it is secured and how long it runs. Click an issuer to see its own reported schedule.",
    points: [
      "Solid bars: principal the issuer itself reports as outstanding in its 10-Q/10-K, amortization included. The most reliable layer.",
      "Faded bars are estimates: the report's open-ended last bucket split by the issuer's deal maturities, or equal installments assumed for amortizing deals.",
      "Purple: deals signed after the latest report, at commitment size. Blue: deal terms for issuers without a reported schedule, which can exceed what is actually drawn.",
      "A tall year is a refinancing wall: issuers must repay or refinance then, so it depends on credit markets and GPU values at that time.",
      "Secured: share of debt backed by GPUs, data centers or customer contracts. Unsecured convertibles rely on the share price instead.",
      "Tenor near or above GPU useful life (about 5–6 years) means the collateral can age out before the debt is repaid.",
    ],
  },
  ledger: {
    caption: "Every financing and contract filing found in SEC EDGAR, newest first.",
    points: [
      "Amount is the headline figure at signing; Form D rows show the amount actually sold.",
      "Rate is the fixed coupon or the spread over SOFR. Maturity shows the date, tenor from the first filing and the amortization start when stated.",
      "Launch, pricing and closing filings of one deal are merged into one row; the filing count shows how many.",
      "Amendment rows change an existing facility and are not counted as new debt.",
      "Contracts and leases are customer agreements that back the financing, not financing themselves.",
    ],
  },
};

let latestAiHardware = null;
let aiHardwareFetchedAt = 0;
let aiHardwareLoading = false;
let selectedAiHardwareSlug = "";
let aiHardwareGpuCount = 8;
let aiHardwareHoursPerDay = 24;
let aiHardwareDays = 30;
const WATCH_STORAGE_KEY = "watch-symbols-v1";
const WATCH_INTERVAL_KEY = "watch-interval-v1";
const WATCH_MAX = 50;
const WATCH_REFRESH_MS = 60000;
const WATCH_RANGES = { "15m": "1d", "1h": "1mo", "4h": "3mo", "1d": "1y" };
let watchSymbols = [];
let watchInterval = "1h";
const watchCharts = new Map();
let watchRenderToken = 0;
// Sync X: every tile shares one visible time range; panning or zooming any
// chart propagates to the rest. watchSyncRange is the last user-picked
// window; null means "intersection of all loaded series".
let watchSyncX = false;
let watchSyncRange = null;
let watchSyncApplying = false;
// --- Named watch lists (Lists mode): personal screener-style lists. --------
const WATCH_LISTS_KEY = "watch-lists-v1";
const WATCH_MODE_KEY = "watch-mode-v1";
const WATCH_SYNC_X_KEY = "watch-sync-x-v1";
const WATCH_LIST_MAX = 60; // matches the /api/quotes/lookup per-request cap
let watchMode = "charts"; // "charts" (tile wall) | "lists" (named lists)
let watchLists = []; // [{ id, name, symbols: [] }]
let activeWatchListId = null;
let watchListQuotes = new Map(); // SYMBOL -> quote payload from /api/quotes/lookup
let watchListQuoteFetchedAt = new Map(); // SYMBOL -> Date.now() of last fresh lookup
let watchListAssets = new Map(); // SYMBOL -> { type, source, name }
let watchListFetchSeq = 0;
let watchListFetchedAt = 0;

const WATCH_LIST_TYPE_TAGS = {
  crypto_perp: "PERP",
  equity: "EQ",
  etf: "ETF",
  future: "FUT",
};
let chartLibPromise = null; // lazy lightweight-charts loader state (used from init-time deep links)
let activeReportId = null;
let reportOpenToken = 0;
const BOARD_CACHE_KEY = "board-cache-v1";
const BOARD_CACHE_WRITE_INTERVAL_MS = 30000;
let lastBoardCacheWriteAt = 0;
let pendingBoardCachePayload = null;
const NEWS_WIDTH_KEY = "news-panel-width";
const NEWS_WIDTH_MIN = 300;
const NEWS_WIDTH_MAX_RATIO = 0.6;
let newsResizing = false;
let newsResizePointerId = null;
let boardCacheWriteTimer = null;
let latestNews = null;
let lastNewsRenderKey = "";
let newsMapData = null;
let newsMapFetchSeq = 0;
let newsMapFetchApplied = 0;
let newsView = "list";
let activeNewsClusterId = null;
let knownNewsIds = new Set();
let newsFilter = "all";
let newsSearchQuery = "";
let focusedSymbol = null;
const NEWS_OPEN_KEY = "news-open";
// Muted news channels, persisted per browser.
const NEWS_MUTED_KEY = "news-muted-channels-v1";
const THEME_STORAGE_KEY = "board-theme";
const US_OPTIONS_EXCHANGES = new Set(["AMEX", "ARCA", "BATS", "CBOE", "NASDAQ", "NYSE", "NYSEARCA", "US"]);
let mutedNewsChannels = new Set();
try {
  mutedNewsChannels = new Set(JSON.parse(localStorage.getItem(NEWS_MUTED_KEY) || "[]"));
} catch (error) {
  mutedNewsChannels = new Set();
}
const BOARD_CACHE_MAX_AGE_MS = 24 * 3600 * 1000;
let dataIsCached = false;
// Monotonic guard: a slower /api/quotes response must never overwrite a
// fresher one (or a WS frame).
let quotesFetchSeq = 0;
let quotesFetchApplied = 0;
// Same monotonic guard, per fetch family (interval + visibility refetches
// overlap; for news a WS frame must also outrank in-flight polls).
let newsFetchSeq = 0;
let newsFetchApplied = 0;
let cryptoEtfFlowsFetchSeq = 0;
let cryptoEtfFlowsFetchApplied = 0;
let keyDatesFetchSeq = 0;
let keyDatesFetchApplied = 0;
let snapshotsFetchSeq = 0;
let snapshotsFetchApplied = 0;
let snapshotRevision = 0;
let fringeFetchSeq = 0;
let fringeFetchApplied = 0;
let reportsBadgeFetchSeq = 0;

const sourceLabels = {
  yahoo: "YH",
  hyperliquid: "HL",
};

// --- Display timezone ------------------------------------------------------
// All human-readable times render in Central European Time regardless of the
// viewer's machine. The IANA zone handles DST, so labels read CET or CEST.
const DISPLAY_TIME_ZONE = "Europe/Berlin";

const displayDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: DISPLAY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const displayTzOffsetFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: DISPLAY_TIME_ZONE,
  timeZoneName: "longOffset",
});
const displayTzOffsetCache = new Map();

// Offset of the display zone at `date`, in seconds. Memoized per hour since
// DST transitions land on hour boundaries; called once per chart bar.
function displayTzOffsetSeconds(date) {
  const hourKey = Math.floor(date.getTime() / 3600000);
  const cached = displayTzOffsetCache.get(hourKey);
  if (cached !== undefined) return cached;
  const name =
    displayTzOffsetFmt.formatToParts(date).find((part) => part.type === "timeZoneName")?.value ||
    "";
  const match = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  const seconds = match
    ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 3600 + Number(match[3]) * 60)
    : 0;
  displayTzOffsetCache.set(hourKey, seconds);
  return seconds;
}

// --- Market session awareness -------------------------------------------
// Client-side session clock per exchange. Timezones handled via Intl, so
// DST is correct without a tz table. Crypto perps trade 24/7.
const EXCHANGE_SESSIONS = {
  NASDAQ: "us",
  NYSE: "us",
  NYSEARCA: "us",
  BATS: "us",
  CBOE: "us",
  KRX: "krx",
  CME: "globex",
  COMEX: "globex",
  NYMEX: "globex",
  CBOT: "globex",
  ICE: "globex",
};

const SESSION_DEFS = {
  us: {
    label: "US",
    timeZone: "America/New_York",
    days: [1, 2, 3, 4, 5],
    open: 9 * 60 + 30,
    close: 16 * 60,
    pre: 4 * 60,
    post: 20 * 60,
  },
  krx: {
    label: "KRX",
    timeZone: "Asia/Seoul",
    days: [1, 2, 3, 4, 5],
    open: 9 * 60,
    close: 15 * 60 + 30,
  },
  // Wrapping session: opens Sun-Thu 18:00 ET, runs to 17:00 ET next day
  // (the 17-18 maintenance break and the weekend read as closed).
  globex: {
    label: "Globex",
    timeZone: "America/New_York",
    days: [0, 1, 2, 3, 4],
    open: 18 * 60,
    close: 17 * 60,
  },
};

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const usHolidayCache = new Map();
const usEarlyCloseCache = new Map();

function easterSundayIso(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function nthWeekdayDate(year, month, weekday, n) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month - 1, 1 + offset + 7 * (n - 1)));
}

function lastWeekdayDate(year, month, weekday) {
  const last = new Date(Date.UTC(year, month, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;
  return new Date(Date.UTC(year, month - 1, last.getUTCDate() - offset));
}

function isoDateUtc(date) {
  return date.toISOString().slice(0, 10);
}

function observedHolidayIso(year, month, day, shiftSaturday = true) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const dow = date.getUTCDay();
  if (dow === 6) {
    if (!shiftSaturday) return null;
    date.setUTCDate(date.getUTCDate() - 1);
  } else if (dow === 0) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return isoDateUtc(date);
}

function usMarketHolidays(year) {
  const cached = usHolidayCache.get(year);
  if (cached) return cached;
  const holidays = new Set();
  const add = (value) => { if (value) holidays.add(value); };
  add(observedHolidayIso(year, 1, 1, false));
  add(isoDateUtc(nthWeekdayDate(year, 1, 1, 3)));
  add(isoDateUtc(nthWeekdayDate(year, 2, 1, 3)));
  const goodFriday = easterSundayIso(year);
  goodFriday.setUTCDate(goodFriday.getUTCDate() - 2);
  add(isoDateUtc(goodFriday));
  add(isoDateUtc(lastWeekdayDate(year, 5, 1)));
  add(observedHolidayIso(year, 6, 19, true));
  add(observedHolidayIso(year, 7, 4, true));
  add(isoDateUtc(nthWeekdayDate(year, 9, 1, 1)));
  const thanksgiving = nthWeekdayDate(year, 11, 4, 4);
  add(isoDateUtc(thanksgiving));
  add(observedHolidayIso(year, 12, 25, true));
  usHolidayCache.set(year, holidays);
  return holidays;
}

function usEarlyCloseDays(year) {
  const cached = usEarlyCloseCache.get(year);
  if (cached) return cached;
  const holidays = usMarketHolidays(year);
  const blackFriday = nthWeekdayDate(year, 11, 4, 4);
  blackFriday.setUTCDate(blackFriday.getUTCDate() + 1);
  const candidates = [
    new Date(Date.UTC(year, 6, 3)),
    blackFriday,
    new Date(Date.UTC(year, 11, 24)),
  ];
  const early = new Set();
  candidates.forEach((date) => {
    const dow = date.getUTCDay();
    const iso = isoDateUtc(date);
    if (dow >= 1 && dow <= 5 && !holidays.has(iso)) early.add(iso);
  });
  usEarlyCloseCache.set(year, early);
  return early;
}

function zonedNow(timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type)?.value || "";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const dayOfMonth = Number(get("day"));
  return {
    day: WEEKDAY_INDEX[get("weekday")] ?? 0,
    minutes: (Number(get("hour")) % 24) * 60 + Number(get("minute")),
    year,
    month,
    dayOfMonth,
    isoDate: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`,
  };
}

function sessionState(sessionKey) {
  const def = SESSION_DEFS[sessionKey];
  if (!def) return null;
  const now = zonedNow(def.timeZone);
  if (def.open > def.close) {
    // Overnight session: `days` are the days it OPENS in the evening.
    const prevDay = (now.day + 6) % 7;
    const open =
      (def.days.includes(now.day) && now.minutes >= def.open) ||
      (def.days.includes(prevDay) && now.minutes < def.close);
    return { key: sessionKey, label: def.label, state: open ? "open" : "closed" };
  }
  if (!def.days.includes(now.day)) return { key: sessionKey, label: def.label, state: "closed" };
  let close = def.close;
  let post = def.post;
  if (sessionKey === "us") {
    if (usMarketHolidays(now.year).has(now.isoDate)) {
      return { key: sessionKey, label: def.label, state: "closed" };
    }
    if (usEarlyCloseDays(now.year).has(now.isoDate)) {
      close = 13 * 60;
      post = 17 * 60;
    }
  }
  if (now.minutes >= def.open && now.minutes < close) {
    return { key: sessionKey, label: def.label, state: "open" };
  }
  if (typeof def.pre === "number" && now.minutes >= def.pre && now.minutes < def.open) {
    return { key: sessionKey, label: def.label, state: "pre" };
  }
  if (typeof post === "number" && now.minutes >= close && now.minutes < post) {
    return { key: sessionKey, label: def.label, state: "post" };
  }
  return { key: sessionKey, label: def.label, state: "closed" };
}

function isContinuousHyperliquidAsset(asset) {
  const provider = asset?.quote?.provider || asset?.provider || asset?.source || "";
  return provider === "hyperliquid";
}


function assetSessionKey(asset) {
  if (isCryptoAsset(asset.type) || isContinuousHyperliquidAsset(asset)) return "crypto";
  return EXCHANGE_SESSIONS[String(asset.exchange || "").toUpperCase()] || "us";
}

const SESSION_STATE_COPY = {
  open: "Open",
  pre: "Pre",
  post: "Post",
  closed: "Closed",
};

function groupSessionChip(assets) {
  const keys = [...new Set((assets || []).map(assetSessionKey))];
  if (!keys.length) return null;
  // All-crypto groups (Majors) get no session chip: 24/7 is the default
  // state for perps and the label was just noise.
  if (keys.every((key) => key === "crypto")) return null;
  const states = keys
    .filter((key) => key !== "crypto")
    .map(sessionState)
    .filter(Boolean);
  if (!states.length) return null;
  const hasCrypto = keys.includes("crypto");
  const parts = states.map((item) => `${item.label} ${SESSION_STATE_COPY[item.state]}`);
  if (hasCrypto) parts.push("Crypto 24/7");
  const anyOpen = states.some((item) => item.state === "open") || hasCrypto;
  const anyEdge = states.some((item) => item.state === "pre" || item.state === "post");
  return {
    text: parts.join(" · "),
    state: anyOpen ? "open" : anyEdge ? "edge" : "closed",
    title: parts.join(", "),
  };
}

function quoteAge(quote) {
  const stamp = Date.parse(quote?.timestamp || "");
  if (Number.isNaN(stamp)) return null;
  const seconds = Math.max(0, (Date.now() - stamp) / 1000);
  if (seconds < 90) return "just now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}

function setTheme(theme, persist = false) {
  const nextTheme = theme === "light" ? "light" : "dark";
  const light = nextTheme === "light";
  document.documentElement.dataset.theme = nextTheme;
  themeToggle.setAttribute("aria-pressed", String(light));
  themeToggle.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
  themeToggle.title = light ? "Switch to dark theme" : "Switch to light theme";
  // CSS variables flip with the dataset, but live lightweight-charts
  // instances hold their canvas colors until told otherwise.
  restyleLiveCharts();
  if (!persist) return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch (error) {
    // Private browsing can deny storage; the active theme still applies.
  }
}


// --- URL state ------------------------------------------------------------
// View and filter changes replace in place; opening a report pushes one
// history entry so browser Back returns from the reader to the library.
function syncUrlState({ push = false } = {}) {
  if (restoringUrlState) return;
  const params = new URLSearchParams();
  if (activeView !== "daily") params.set("view", activeView);
  if (activeGroupFilter) params.set("group", activeGroupFilter);
  if (marketSearchQuery) params.set("q", marketSearchQuery);
  if (marketLayout !== "grouped") params.set("layout", marketLayout);
  if (marketCategory !== "tradfi") params.set("cat", marketCategory);
  if (focusedSymbol) params.set("focus", focusedSymbol);
  if (activeSymbol) {
    params.set("chart", activeSymbol);
    if (activeInterval !== "1d") params.set("tf", activeInterval);
  }
  if (activeReportId !== null) params.set("report", String(activeReportId));
  if (activeView === "ai") {
    if (activeAiSection !== "models") params.set("ai", activeAiSection);
    if (activeAiSection === "neoclouds") {
      if (aiNeocloudView !== "capital") params.set("neo", aiNeocloudView);
      if (aiNeocloudFilter !== "all") params.set("ledger", aiNeocloudFilter);
      if (aiNeocloudDebtCompany) params.set("issuer", aiNeocloudDebtCompany);
    }
  }
  const hash = params.toString();
  const next = hash ? `#${hash}` : window.location.pathname + window.location.search;
  if (`#${hash}` === window.location.hash || (!hash && !window.location.hash)) return;
  history[push ? "pushState" : "replaceState"](null, "", hash ? `#${hash}` : next);
}

function restoreUrlState() {
  const raw = window.location.hash.replace(/^#/, "");
  if (!raw) return;
  const params = new URLSearchParams(raw);
  restoringUrlState = true;
  try {
    // AI sub-state lands before the view switch, which renders from it;
    // selectAiSection, selectNeocloudView and the debt board validate values.
    const aiSection = params.get("ai");
    if (aiSection) activeAiSection = aiSection;
    const neocloudView = params.get("neo");
    if (neocloudView) aiNeocloudView = neocloudView;
    const ledger = params.get("ledger");
    if (NEOCLOUD_FILTERS.some(([value]) => value === ledger)) aiNeocloudFilter = ledger;
    const issuer = params.get("issuer");
    if (issuer) aiNeocloudDebtCompany = issuer;
    const view = params.get("view");
    if (["markets", "ai", "fringe", "trends", "earnings", "watch"].includes(view || "")) {
      selectView(view);
    }
    const group = params.get("group");
    if (group) activeGroupFilter = group;
    const query = params.get("q");
    if (query) {
      marketSearchQuery = query;
      marketSearch.value = query;
    }
    const cat = params.get("cat");
    if (cat === "crypto" || cat === "commodities") {
      marketCategory = cat;
      updateCategoryButtons();
    }
    const layout = params.get("layout");
    if (layout === "flat" || layout === "map") {
      marketLayout = layout;
      if (layout === "flat") marketSort = { key: "pct", direction: "desc" };
      syncLayoutButtons();
    }
    const focus = params.get("focus");
    if (focus) setFocusedSymbol(focus, { sync: false });
    const chartSymbol = params.get("chart");
    if (chartSymbol) {
      pendingChartFromUrl = {
        symbol: chartSymbol.toUpperCase(),
        interval: params.get("tf") || "1d",
      };
    }
    const reportId = params.get("report");
    if (/^\d+$/.test(reportId || "")) {
      queueMicrotask(() => {
        openReports();
        openReport(Number(reportId), { pushHistory: false });
      });
    }
  } finally {
    restoringUrlState = false;
  }
}

function findAssetConfig(symbol) {
  if (!symbol || !latestData?.groups) return null;
  for (const group of latestData.groups) {
    const asset = (group.assets || []).find((item) => item.symbol === symbol);
    if (asset) return asset;
  }
  return null;
}

function setFocusedSymbol(symbol, { sync = true } = {}) {
  const next = String(symbol || "").trim().toUpperCase();
  if (!next) return;
  focusedSymbol = next;
  focusSymbolText.textContent = next;
  focusChip.hidden = false;
  focusChip.title = `Open ${next} chart`;
  focusChip.setAttribute("aria-label", `Open focused asset ${next}`);
  if (latestNews) renderNews(latestNews);
  if (sync) syncUrlState();
}

function openPendingChartFromUrl() {
  if (!pendingChartFromUrl || !latestData) return;
  const { symbol, interval } = pendingChartFromUrl;
  const asset = findAssetConfig(symbol);
  if (asset) {
    pendingChartFromUrl = null;
    openChart(asset, { interval });
    return;
  }
  // Tape rows are exactly the perps NOT in any configured group, yet the
  // app writes #chart= URLs for them too — resolve through the tape.
  if ((latestData.crypto_tape || []).some((row) => row.symbol === symbol)) {
    pendingChartFromUrl = null;
    openTapeChart(symbol, { interval });
    return;
  }
  // A cached payload may simply predate the symbol: keep the pending
  // chart armed until the first LIVE payload rules it out.
  if (!dataIsCached) pendingChartFromUrl = null;
}


function init() {
  setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  setupHelpTooltips();
  // icons are inline SVG; no icon library needed
  setConnection("connecting");
  // Failed logo loads (cacheable 404s from the proxy) drop the img so the
  // symbol text stands alone; capture phase because error events don't bubble.
  document.addEventListener(
    "error",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLImageElement && target.classList.contains("asset-logo")) {
        target.remove();
      }
    },
    true,
  );
  // Watch state loads before URL restore: a #view=watch deep link renders
  // the grid during restoreUrlState and must see the persisted symbols.
  loadWatchState();
  setWatchMode(watchMode, { render: false });
  restoreUrlState();
  window.addEventListener("popstate", restoreReportNavigation);
  restoreCachedBoard();
  // The WS handshake pushes a full board snapshot within ~1s, so with a
  // cached board already painted an eager HTTP fetch just transfers and
  // renders the identical payload twice. Give the socket a short head start
  // and fetch only if it hasn't delivered; first-ever visits fetch eagerly.
  if (latestData) {
    window.setTimeout(() => {
      if (dataIsCached) fetchQuotes();
    }, 1500);
  } else {
    fetchQuotes();
  }
  fetchCryptoEtfFlows();
  fetchKeyDates();
  fetchSnapshots();
  fetchFringe();
  let newsOpen = false;
  try {
    newsOpen = localStorage.getItem(NEWS_OPEN_KEY) === "1";
  } catch (error) {
    // Private browsing can deny storage reads; default to the closed drawer.
  }
  setNewsOpen(newsOpen, { focus: false });
  fetchNews();
  refreshReportsBadge();
  window.setInterval(() => {
    if (!document.hidden) refreshReportsBadge();
  }, 60000);
  // Stay in "poll" until the socket's open handler flips to "ws" — assigning
  // "ws" here gates off the 10s poll while the socket hangs in CONNECTING.
  updateFeedModeLabel();
  openSocket();
  // Poll only while the tab is visible. WebSocket frames normally stream in;
  // polling would double-fetch and risk stale overwrites (feedMode flips to
  // "poll" if the socket dies, resuming this timer).
  window.setInterval(() => {
    if (document.hidden) return;
    if (feedMode === "ws") {
      recoverStaleWebSocket();
    } else {
      fetchQuotes();
    }
  }, 10000);
  window.setInterval(() => {
    if (!document.hidden) {
      fetchCryptoEtfFlows();
      fetchSnapshots();
      fetchKeyDates();
      fetchFringe();
    }
  }, 300000);
  // Release actuals land within ~1 min of the print; when WS is unavailable,
  // a 30s poll runs ONLY while some rendered event is HOT (matched release,
  // actual still null, inside [T-2min, T+45min]) so quiet hours stay on the
  // 5-min baseline above.
  window.setInterval(() => {
    if (!document.hidden && feedMode !== "ws" && hasHotKeyDate()) fetchKeyDates();
  }, 30000);
  // WebSocket pushes news instantly; polling remains the transport fallback.
  window.setInterval(() => {
    if (document.hidden) return;
    updateNewsAges();
    if (feedMode !== "ws") fetchNews();
  }, 20000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      flushBoardCache({ urgent: true });
      return;
    }
    if (feedMode !== "ws") {
      fetchQuotes();
      // Reconnects are not scheduled while hidden; reopen on return
      // (openSocket no-ops if a socket is already OPEN/CONNECTING).
      openSocket();
    } else {
      recoverStaleWebSocket();
    }
    fetchCryptoEtfFlows();
    if (newsPanel) {
      // A stored width can exceed the 60% cap after the window shrinks;
      // re-clamping keeps the drawer inside the viewport.
      const current = newsPanel.getBoundingClientRect().width;
      const { max } = newsWidthBounds();
      if (current > max) applyNewsWidth(max, { persist: false });
    }
    fetchKeyDates();
    fetchFringe();
    refreshReportsBadge();
  });
  window.addEventListener("pagehide", () => flushBoardCache({ urgent: true }));
  newsToggle.addEventListener("click", () => setNewsOpen(!document.body.classList.contains("news-open")));
  newsClose.addEventListener("click", () => setNewsOpen(false));
  newsSearch.addEventListener("input", () => {
    newsSearchQuery = newsSearch.value.trim().toLowerCase();
    newsList.scrollTop = 0;
    if (latestNews) renderNews(latestNews);
  });
  newsFilters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-news-filter]");
    if (!button || button.disabled) return;
    newsFilter = button.dataset.newsFilter || "all";
    newsList.scrollTop = 0;
    if (latestNews) renderNews(latestNews);
  });
  newsViewTabs.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-news-view]");
    if (button) selectNewsView(button.dataset.newsView || "list");
  });
  newsMap.addEventListener("click", (event) => {
    const tile = event.target.closest(".news-map-tile");
    if (tile) selectNewsCluster(tile.dataset.clusterId || "");
  });
  newsClusterClose.addEventListener("click", () => selectNewsCluster(null));
  newsMapClose.addEventListener("click", () => selectNewsView("list"));
  newsResizeHandle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    beginNewsResize(event.pointerId);
    newsResizeHandle.setPointerCapture(event.pointerId);
  });
  newsResizeHandle.addEventListener("pointermove", (event) => {
    if (!newsResizing || event.pointerId !== newsResizePointerId) return;
    // The handle hugs the panel's right edge, so its center tracks the
    // requested width; the small constant offset keeps the drag 1:1.
    applyNewsWidth(event.clientX + 7);
  });
  newsResizeHandle.addEventListener("pointerup", endNewsResize);
  newsResizeHandle.addEventListener("pointercancel", endNewsResize);
  newsResizeHandle.addEventListener("keydown", (event) => {
    const steps = { ArrowLeft: -24, ArrowRight: 24 };
    if (!(event.key in steps)) return;
    event.preventDefault();
    const current = newsPanel.getBoundingClientRect().width;
    applyNewsWidth(current + steps[event.key]);
  });
  loadNewsWidth();

  themeToggle.addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light", true);
  });
  newsChannelsBar.addEventListener("click", (event) => {
    const chip = event.target.closest("button[data-channel]");
    if (!chip) return;
    const channel = chip.dataset.channel;
    if (mutedNewsChannels.has(channel)) {
      mutedNewsChannels.delete(channel);
    } else {
      mutedNewsChannels.add(channel);
    }
    try {
      localStorage.setItem(NEWS_MUTED_KEY, JSON.stringify([...mutedNewsChannels]));
    } catch (error) {
      // Storage is best-effort; channel filters still work for this session.
    }
    if (latestNews) renderNews(latestNews);
  });
  focusChip.addEventListener("click", () => openFringeTicker(focusedSymbol));
  liveBadge.addEventListener("click", () => {
    const open = telemetryPop.hidden;
    telemetryPop.hidden = !open;
    liveBadge.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", (event) => {
    if (telemetryPop.hidden || event.target.closest(".live-badge-wrap")) return;
    telemetryPop.hidden = true;
    liveBadge.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!telemetryPop.hidden) {
      telemetryPop.hidden = true;
      liveBadge.setAttribute("aria-expanded", "false");
    }
    if (catalystDrawerOpen) setCatalystDrawerOpen(false);
  });
  catalystStrip?.addEventListener("click", () => {
    if (!latestKeyDates?.key_dates?.length) return;
    setCatalystDrawerOpen(!catalystDrawerOpen);
  });
  earningsPrevButton?.addEventListener("click", () => shiftEarningsWeek(-7));
  earningsNextButton?.addEventListener("click", () => shiftEarningsWeek(7));
  earningsTodayButton?.addEventListener("click", () => {
    earningsWeekStart = null;
    renderEarningsView();
  });
  earningsBoard?.addEventListener("click", (event) => {
    const row = event.target.closest(".earnings-row[data-symbol]");
    if (!row) return;
    openChartForSymbol(row.dataset.symbol || "", row.dataset.name || "");
  });
  earningsBoard?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const row = event.target.closest(".earnings-row[data-symbol]");
    if (!row) return;
    event.preventDefault();
    openChartForSymbol(row.dataset.symbol || "", row.dataset.name || "");
  });
  aiCapexBoard?.addEventListener("click", (event) => {
    const button = event.target.closest("button.ai-ticker-open[data-symbol]");
    if (!button) return;
    openChartForSymbol(button.dataset.symbol || "", button.dataset.name || "");
  });
  // The key-dates rail is the calendar surface (QW6): no Daily panel to
  // scroll to anymore.
  cryptoTapeElement.addEventListener("click", handleCryptoTapeClick);
  refreshButton.addEventListener("click", () => {
    fetchQuotes();
    fetchCryptoEtfFlows();
    fetchSnapshots();
    fetchKeyDates();
    fetchFringe();
    refreshReportsBadge();
    if (activeView === "ai" && activeAiSection === "models") fetchAiModels(true);
    if (activeView === "ai" && activeAiSection === "token-index") fetchAiTokenIndex(true);
    if (activeView === "ai" && activeAiSection === "capex") fetchAiCapex(true);
    if (activeView === "ai" && activeAiSection === "neoclouds") fetchAiNeoclouds(true);
    if (activeView === "ai" && activeAiSection === "hardware") {
      fetchAiHardware(true);
      loadComponentTrends(true);
    }
  });
  viewButtons.forEach((button) => {
    button.addEventListener("click", () => selectView(button.dataset.view || "daily"));
    button.addEventListener("keydown", handleViewTabKeydown);
  });
  aiSectionTabs.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-ai-section]");
    if (button) selectAiSection(button.dataset.aiSection || "models");
  });
  aiSectionTabs.addEventListener("keydown", handleAiSectionKeydown);
  aiNeocloudsBoard.addEventListener("click", (event) => {
    const ticker = event.target.closest("button.ai-ticker-open[data-symbol]");
    if (ticker) {
      openChartForSymbol(ticker.dataset.symbol || "", ticker.dataset.name || "");
      return;
    }
    const company = event.target.closest("button[data-neocloud-company]");
    if (company) {
      const key = company.dataset.neocloudCompany || "";
      aiNeocloudDebtCompany = key === aiNeocloudDebtCompany ? "" : key;
      renderAiNeocloudDebt();
      renderAiNeocloudLedger();
      syncUrlState();
      return;
    }
    const view = event.target.closest("button[data-neocloud-view], button[data-neocloud-view-link]");
    if (view) {
      selectNeocloudView(view.dataset.neocloudView || view.dataset.neocloudViewLink);
      return;
    }
    const button = event.target.closest("button[data-neocloud-filter]");
    if (!button) return;
    aiNeocloudFilter = button.dataset.neocloudFilter || "all";
    renderAiNeocloudLedger();
    syncUrlState();
  });
  aiModelSearch.addEventListener("input", () => {
    aiModelQuery = aiModelSearch.value.trim().toLowerCase();
    renderAiModels();
  });
  aiModelFilters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-ai-filter]");
    if (!button) return;
    aiModelFilter = button.dataset.aiFilter || "all";
    aiModelFilters.querySelectorAll("button").forEach((item) => {
      const selected = item === button;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    renderAiModels();
  });
  aiProviderFilterSelect.addEventListener("change", () => {
    aiProviderFilter = aiProviderFilterSelect.value;
    renderAiModels();
  });
  aiModelsBoard.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-ai-sort]");
    if (button) selectAiModelSort(button.dataset.aiSort || "model");
  });
  marketSearch.addEventListener("input", scheduleMarketSearch);
  marketSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      flushPendingMarketSearch();
      focusFirstMarketRow();
    }
  });
  marketFilterClear.addEventListener("click", clearMarketFilters);
  marketLayoutToggle.addEventListener("click", toggleMarketLayout);
  marketMapToggle.addEventListener("click", toggleMarketMap);
  board.addEventListener("click", (event) => {
    const tile = event.target.closest(".map-tile");
    if (tile) openFringeTicker(tile.dataset.symbol || "");
  });
  window.addEventListener("resize", () => {
    if (newsView === "map") renderNewsMap();
    if (marketLayout !== "map" || marketsView.hidden) return;
    if (mapResizeTimer !== null) window.clearTimeout(mapResizeTimer);
    mapResizeTimer = window.setTimeout(() => renderBoard(latestData), 200);
  });
  categoryButtons.forEach((button) => {
    button.addEventListener("click", () => selectCategory(button.dataset.category || "tradfi"));
  });
  trendsRangeButtons.forEach((button) => {
    button.addEventListener("click", () => selectTrendsRange(Number(button.dataset.days) || 90));
  });
  trendsGrid.addEventListener("click", (event) => {
    const card = event.target.closest(".trend-card");
    if (card) filterMarketsByGroup(card.dataset.group || "");
  });
  componentsTabs.addEventListener("click", (event) => {
    const chip = event.target.closest("button[data-slug]");
    if (chip) selectComponentsCategory(chip.dataset.slug || "");
  });
  watchAddInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (watchMode === "lists") addWatchListSymbol(watchAddInput.value);
      else addWatchSymbol(watchAddInput.value);
    }
  });
  watchBrowseButton.addEventListener("click", () => toggleWatchPicker());
  watchPicker.addEventListener("click", (event) => {
    const pick = event.target.closest(".watch-pick");
    if (pick) toggleWatchSymbol(pick.dataset.symbol || "");
  });
  document.addEventListener("click", (event) => {
    if (watchPicker.hidden) return;
    if (!event.target.closest(".watch-picker-wrap")) toggleWatchPicker(false);
  });
  chartWatchToggle.addEventListener("click", () => {
    if (activeSymbol) toggleWatchSymbol(activeSymbol);
  });
  watchIntervalButtons.forEach((button) => {
    button.addEventListener("click", () => selectWatchInterval(button.dataset.interval || "1h"));
  });
  watchSyncButton?.addEventListener("click", toggleWatchSyncX);
  watchModeButtons.forEach((button) => {
    button.addEventListener("click", () => setWatchMode(button.dataset.mode || "charts"));
  });
  watchListTabs.addEventListener("click", (event) => {
    const chip = event.target.closest("button[data-list-id]");
    if (chip) selectWatchList(chip.dataset.listId || "");
  });
  watchListNewButton.addEventListener("click", createWatchList);
  watchListRenameButton.addEventListener("click", renameWatchList);
  watchListDeleteButton.addEventListener("click", deleteWatchList);
  boardDialogForm.addEventListener("submit", (event) => {
    event.preventDefault();
    settleBoardDialog(true);
  });
  boardDialogCancel.addEventListener("click", () => settleBoardDialog(false));
  boardDialog.addEventListener("click", (event) => {
    if (event.target === boardDialog) settleBoardDialog(false);
  });
  watchListBoard.addEventListener("click", (event) => {
    const remove = event.target.closest(".watch-list-remove");
    if (remove) {
      removeWatchListSymbol(remove.dataset.symbol || "");
      return;
    }
    const open = event.target.closest(".watch-list-open");
    if (open) {
      const symbol = open.dataset.symbol || "";
      const asset = findAssetConfig(symbol);
      if (asset) openChart(asset);
      else openFringeTicker(symbol);
    }
  });
  watchGrid.addEventListener("click", (event) => {
    const remove = event.target.closest(".watch-remove");
    if (remove) {
      removeWatchSymbol(remove.dataset.symbol || "");
      return;
    }
    const open = event.target.closest(".watch-open");
    if (open) {
      const symbol = open.dataset.symbol || "";
      const asset = findAssetConfig(symbol);
      if (asset) openChart(asset);
      else openFringeTicker(symbol);
    }
  });
  // In-place refresh keeps chart zoom/scroll; lists re-mark board symbols and
  // re-fetch off-board quotes. Only while the tab is open.
  window.setInterval(() => {
    if (document.hidden || activeView !== "watch") return;
    if (watchMode === "lists") {
      renderWatchListBoard();
      refreshWatchListQuotes(true);
    } else if (watchCharts.size) {
      refreshWatchData();
    }
  }, WATCH_REFRESH_MS);
  window.addEventListener("resize", () => {
    if (activeView === "watch") resizeWatchCharts();
  });
  modalClose.addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
  setupChartResizeObserver();
  editorOpen.addEventListener("click", openEditor);
  editorClose.addEventListener("click", closeEditor);
  editorModal.addEventListener("click", (event) => {
    if (event.target === editorModal) closeEditor();
  });
  reportsOpenButton.addEventListener("click", openReports);
  reportsCloseButton.addEventListener("click", closeReports);
  reportsBackButton.addEventListener("click", () => showReportsList({ focus: true }));
  reportsModal.addEventListener("click", (event) => {
    if (event.target === reportsModal) closeReports();
  });
  // Cross-report links inside a report body ("#report=12" hash, bare or on a
  // full board URL) navigate the reader in place instead of reloading.
  reportReaderElement.addEventListener("click", (event) => {
    const anchor = event.target.closest("a[href]");
    if (!anchor) return;
    const id = reportIdFromHref(anchor.getAttribute("href") || "");
    if (id === null) return;
    event.preventDefault();
    openReport(id);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Tab" && dialogStack.length) {
      trapDialogFocus(event, topDialog());
      return;
    }
    if (event.key === "/" && !dialogStack.length && !isTextInput(event.target)) {
      event.preventDefault();
      selectView("markets");
      marketSearch.focus();
      return;
    }
    if (event.key === "Escape") {
      if (activeHelpTip) {
        hideHelpTooltip();
        return;
      }
      const top = topDialog();
      if (top) {
        // Peel one dialog per press: a chart opened over the reports
        // library must close alone, leaving the library open.
        if (top === modal) closeModal();
        else if (top === editorModal) closeEditor();
        else if (top === reportsModal) closeReports();
        else if (top === newsMapModal) selectNewsView("list");
        else if (top === boardDialog) settleBoardDialog(false);
        else closeDialog(top);
        return;
      }
      if (document.body.classList.contains("news-open")) setNewsOpen(false);
      return;
    }
    if (
      (event.key === "j" || event.key === "k") &&
      !dialogStack.length &&
      !isTextInput(event.target) &&
      !marketsView.hidden
    ) {
      event.preventDefault();
      moveMarketRowFocus(event.key === "j" ? 1 : -1);
    }
  });
  intervalButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeRange = button.dataset.range || "1y";
      activeInterval = button.dataset.interval || "1d";
      intervalButtons.forEach((item) => item.classList.toggle("active", item === button));
      if (activeSymbol) loadChart(activeSymbol, activeRange, activeInterval);
      syncUrlState();
    });
  });
  groupForm.addEventListener("submit", addGroup);
  assetForm.addEventListener("submit", addAsset);
  assetTypeSelect.addEventListener("change", syncSourceToType);
}

function selectCategory(category) {
  if (category === marketCategory) return;
  marketCategory = category;
  activeGroupFilter = "";
  updateCategoryButtons();
  renderBoard(latestData);
  syncUrlState();
}

function updateCategoryButtons() {
  categoryButtons.forEach((button) => {
    const active = (button.dataset.category || "tradfi") === marketCategory;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

// The backend resolves each group's Markets tab (explicit YAML category or
// inferred from its assets), so equity-index futures can sit under TradFi.
function groupCategory(group) {
  return group.category || "tradfi";
}

// --- Earnings view ----------------------------------------------------------
// Weekly research-desk calendar: Mon-Fri day cards, top reports per day
// ranked held-first then by market cap, with EPS consensus, options-implied
// move for held names, and last-4Q beat/miss chips (Nasdaq data).

function shiftEarningsWeek(deltaDays) {
  const anchor = latestEarnings?.week_start || earningsWeekStart;
  if (!anchor) return;
  const parsed = new Date(`${anchor}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return;
  parsed.setUTCDate(parsed.getUTCDate() + deltaDays);
  earningsWeekStart = parsed.toISOString().slice(0, 10);
  renderEarningsView();
}

function openChartForSymbol(symbol, fallbackName = "") {
  const clean = String(symbol || "").trim().toUpperCase();
  if (!clean) return;
  const asset = findAssetConfig(clean);
  if (asset) {
    openChart(asset);
  } else if ((latestData?.crypto_tape || []).some((row) => row.symbol === clean)) {
    openTapeChart(clean);
  } else {
    openChart({
      symbol: clean,
      name: fallbackName || clean,
      type: "equity",
      source: "yahoo",
      quote: { provider: "yahoo" },
    });
  }
}

async function renderEarningsView(force = false) {
  const cacheKey = earningsWeekStart || "current";
  const cached = earningsWeekCache.get(cacheKey);
  if (!force && cached && Date.now() - cached.at < EARNINGS_TTL_MS) {
    latestEarnings = cached.payload;
    earningsFetchedAt = cached.at;
    renderEarningsBoard(cached.payload);
    earningsLoadToken += 1; // a late in-flight response must not overwrite
    return;
  }
  const token = ++earningsLoadToken;
  if (!cached) {
    earningsBoard.innerHTML = '<div class="empty-state">Loading earnings calendar</div>';
  }
  const url = earningsWeekStart
    ? `/api/earnings?start=${encodeURIComponent(earningsWeekStart)}`
    : "/api/earnings";
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("earnings_failed");
    const payload = await response.json();
    if (token !== earningsLoadToken) return;
    const now = Date.now();
    earningsWeekCache.set(cacheKey, { at: now, payload });
    latestEarnings = payload;
    earningsFetchedAt = now;
    renderEarningsBoard(payload);
  } catch (error) {
    if (token !== earningsLoadToken) return;
    const fallback = cached?.payload || latestEarnings;
    if (fallback) {
      renderEarningsBoard(fallback);
      earningsBoard.insertAdjacentHTML(
        "afterbegin",
        '<div class="trends-note" role="status">Earnings refresh failed — showing cached data</div>'
      );
      return;
    }
    earningsBoard.innerHTML = '<div class="empty-state">Earnings calendar unavailable</div>';
  }
}

function renderEarningsBoard(payload) {
  const days = Array.isArray(payload?.days) ? payload.days : [];
  const weekZone = payload?.week_start
    ? earningsZoneLabel(new Date(`${payload.week_start}T12:00:00Z`))
    : "";
  earningsWeekLabel.textContent =
    payload?.week_start && payload?.week_end
      ? `Week ${payload.week_start} – ${payload.week_end} ${weekZone}${payload.ranking_fallback ? " · ranking fallback" : ""}`
      : "Week unavailable";
  if (!days.length) {
    earningsBoard.innerHTML = '<div class="empty-state">No reports scheduled this week</div>';
    return;
  }
  earningsBoard.innerHTML = days.map(earningsDayMarkup).join("");
}

function earningsDayMarkup(day) {
  const reports = Array.isArray(day.reports) ? day.reports : [];
  const dayNumber = String(day.date || "").slice(8, 10) || "--";
  const rows = reports.length
    ? reports.map((report) => earningsRowMarkup(report, day.date)).join("")
    : '<div class="empty-state small">No reports</div>';
  const more =
    day.more > 0
      ? `<footer class="earnings-more">+${day.more} more report${day.more === 1 ? "" : "s"}</footer>`
      : "";
  const zone = earningsZoneLabel(new Date(`${day.date || ""}T12:00:00Z`));
  return `<section class="earnings-day">
    <div class="earnings-date"><strong>${escapeHtml(dayNumber)}</strong><span>${escapeHtml(day.weekday || "")}</span></div>
    <div class="earnings-rows">
      <div class="earnings-row earnings-head" aria-hidden="true">
        <span>TIME ${zone}</span><span>SYM</span><span></span><span>EST EPS</span><span>IMPL.</span><span>LAST 4Q</span>
      </div>
      ${rows}${more}
    </div>
  </section>`;
}

function earningsZoneLabel(date) {
  const offset = displayTzOffsetSeconds(date);
  if (offset === 7200) return "CEST";
  if (offset === 3600) return "CET";
  return `GMT${offset >= 0 ? "+" : ""}${offset / 3600}`;
}

function earningsReleaseDisplay(value, reportDate) {
  const moment = new Date(value || "");
  if (Number.isNaN(moment.getTime())) return null;
  const time = moment.toLocaleTimeString("en-GB", {
    timeZone: DISPLAY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
  const localDate = formatLocalDate(moment);
  const dayPrefix =
    localDate === reportDate
      ? ""
      : `${moment
          .toLocaleDateString("en-US", { timeZone: DISPLAY_TIME_ZONE, weekday: "short" })
          .toUpperCase()} `;
  const zone = earningsZoneLabel(moment);
  return {
    label: `${dayPrefix}${time}`,
    title: `Scheduled / estimated release: ${localDate} ${time} ${zone} · TradingView`,
  };
}

function earningsRowMarkup(report, reportDate) {
  const session = ["bmo", "amc"].includes(report.session) ? report.session : "tns";
  const sessionTitle = { bmo: "Before market open", amc: "After market close", tns: "Time not supplied" }[session];
  const sessionLabel = { bmo: "BMO", amc: "AMC", tns: "TNS" }[session];
  const release = earningsReleaseDisplay(report.release_at, reportDate);
  const eps = typeof report.eps_estimate === "number" ? report.eps_estimate.toFixed(2) : "—";
  const impl =
    typeof report.implied_move_pct === "number" ? `±${report.implied_move_pct.toFixed(1)}%` : "—";
  const marks = Array.from({ length: 4 }, (_, index) => {
    const mark = (report.last4q || [])[index];
    if (mark === true) return '<i class="beat" title="Beat">▲</i>';
    if (mark === false) return '<i class="miss" title="Miss">▼</i>';
    return '<i class="unknown" title="No data">—</i>';
  }).join("");
  return `<div class="earnings-row earnings-clickable${report.held ? " earnings-held" : ""}" data-symbol="${escapeHtml(report.symbol || "")}" data-name="${escapeHtml(report.name || "")}" role="button" tabindex="0" title="Open ${escapeHtml(report.symbol || "")} chart">
    <span class="earnings-session" title="${escapeHtml(release ? `${release.title} · ${sessionTitle}` : sessionTitle)}"><em class="session-icon session-${session}" aria-hidden="true"></em><b>${escapeHtml(release?.label || sessionLabel)}</b></span>
    <strong>${escapeHtml(report.symbol || "")}</strong>
    <span class="earnings-name"><span class="earnings-name-text" title="${escapeHtml(report.name || "")}">${escapeHtml(report.name || "")}</span>${report.held ? '<b class="held-chip">HELD</b>' : ""}</span>
    <span class="earnings-eps">${escapeHtml(eps)}</span>
    <span class="earnings-impl">${escapeHtml(impl)}</span>
    <span class="earnings-marks">${marks}</span>
  </div>`;
}

// --- Trends view -----------------------------------------------------------
// PCPartPicker-style bands per watchlist group: members indexed to 100 at
// the window start, shaded min–max envelope, equal-weight average line.

async function renderTrendsView() {
  if (
    latestTrends &&
    latestTrends.days === trendsDays &&
    Date.now() - trendsFetchedAt < TRENDS_TTL_MS
  ) {
    renderTrendsGrid(latestTrends);
    // Invalidate any in-flight fetch (e.g. a range flipped back mid-request):
    // its late response must not overwrite the state just rendered.
    trendsLoadToken += 1;
    return;
  }
  const token = ++trendsLoadToken;
  if (!latestTrends || latestTrends.days !== trendsDays) {
    trendsGrid.innerHTML = '<div class="empty-state">Loading trends</div>';
  }
  try {
    const response = await fetch(`/api/trends?days=${trendsDays}`);
    if (!response.ok) throw new Error("trends_failed");
    const payload = await response.json();
    if (token !== trendsLoadToken) return;
    latestTrends = payload;
    trendsFetchedAt = Date.now();
    renderTrendsGrid(payload);
  } catch (error) {
    if (token !== trendsLoadToken) return;
    if (latestTrends) {
      // Offline refresh: keep the stale-but-real bands on screen with a
      // note instead of blanking the grid.
      renderTrendsGrid(latestTrends);
      trendsGrid.insertAdjacentHTML(
        "afterbegin",
        '<div class="trends-note" role="status">Trends refresh failed — showing cached data</div>'
      );
      return;
    }
    trendsGrid.innerHTML = '<div class="empty-state">Trends unavailable</div>';
  }
}

function selectTrendsRange(days) {
  if (days === trendsDays) return;
  trendsDays = days;
  trendsRangeButtons.forEach((button) => {
    const active = Number(button.dataset.days) === days;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderTrendsView();
}

// --- PCPartPicker component prices (Hardware panel) -------------------------
// The source publishes daily-regenerated PNG charts (no data API); the
// backend scrapes each category gallery and proxies its CDN images.
async function loadComponentTrends(force = false) {
  const ttl = latestComponents?.stale ? 300000 : COMPONENTS_TTL_MS;
  if (!force && latestComponents && Date.now() - componentsFetchedAt < ttl) return;
  if (componentsLoading) return;
  componentsLoading = true;
  if (!latestComponents) {
    componentsGrid.innerHTML = '<div class="empty-state">Loading component prices</div>';
  }
  try {
    const response = await fetch("/api/component-trends");
    if (!response.ok) throw new Error("components_failed");
    const payload = await response.json();
    latestComponents = payload;
    componentsFetchedAt = Date.now();
    if (!payload.categories?.some((category) => category.slug === componentsCategory)) {
      componentsCategory = payload.categories?.[0]?.slug || componentsCategory;
    }
    renderComponentsSection();
  } catch (error) {
    if (!latestComponents) {
      componentsGrid.innerHTML =
        '<div class="empty-state">PCPartPicker trends unavailable</div>';
    }
  } finally {
    componentsLoading = false;
  }
}

function renderComponentsSection() {
  const categories = latestComponents?.categories || [];
  if (!categories.length) {
    componentsTabs.innerHTML = "";
    componentsGrid.innerHTML =
      '<div class="empty-state">PCPartPicker trends unavailable</div>';
    return;
  }
  componentsTabs.innerHTML = categories
    .map(
      (category) =>
        `<button type="button" data-slug="${escapeHtml(category.slug)}" class="${category.slug === componentsCategory ? "active" : ""}" aria-pressed="${category.slug === componentsCategory}">${escapeHtml(category.label)}</button>`
    )
    .join("");
  const active = categories.find((category) => category.slug === componentsCategory);
  const charts = active?.charts || [];
  // Scraped/config URLs are untrusted like news links: only http(s) may
  // reach an href (blocks javascript: and friends); else a plain card.
  const safeUrl = /^https?:\/\//i.test(active?.url || "") ? active.url : "";
  const [cardOpen, cardClose] = safeUrl
    ? [
        `<a class="component-card" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" title="Open ${escapeHtml(active.label)} trends on PCPartPicker">`,
        "</a>",
      ]
    : ['<div class="component-card">', "</div>"];
  const stale = Boolean(active?.stale || latestComponents?.stale);
  const stamp = active?.as_of || latestComponents?.as_of;
  const updated = stamp && Number.isFinite(Date.parse(stamp)) ? formatClock(new Date(stamp)) : "--";
  const notice = stale
    ? `<div class="empty-state" role="status">Cached component prices · Updated ${escapeHtml(updated)}</div>`
    : "";
  componentsGrid.dataset.freshness = stale ? "stale" : "fresh";
  componentsGrid.innerHTML = notice + charts
    .map(
      (chart) =>
        `${cardOpen}
          <header><strong>${escapeHtml(chart.title)}</strong></header>
          <img src="/api/component-image?src=${encodeURIComponent(chart.image)}" alt="${escapeHtml(`${chart.title} price trend`)}" loading="lazy" decoding="async">
        ${cardClose}`
    )
    .join("");
}

function selectComponentsCategory(slug) {
  if (!slug || slug === componentsCategory) return;
  componentsCategory = slug;
  renderComponentsSection();
}

// --- Watch view --------------------------------------------------------------
// Interactive chart wall: each symbol has its own persisted candlestick tile.
// Charts share one timeframe; data refreshes in place every minute.
function loadWatchState() {
  try {
    const raw = JSON.parse(localStorage.getItem(WATCH_STORAGE_KEY) || "[]");
    if (Array.isArray(raw)) {
      watchSymbols = raw
        .map((symbol) => String(symbol).trim().toUpperCase())
        .filter((symbol) => /^[A-Z0-9.\-=^]{1,24}$/.test(symbol))
        .slice(0, WATCH_MAX);
    }
    const interval = localStorage.getItem(WATCH_INTERVAL_KEY) || "";
    if (interval in WATCH_RANGES) watchInterval = interval;
    const mode = localStorage.getItem(WATCH_MODE_KEY) || "";
    if (mode === "lists" || mode === "charts") watchMode = mode;
    const lists = JSON.parse(localStorage.getItem(WATCH_LISTS_KEY) || "null");
    if (lists && Array.isArray(lists.lists)) {
      watchLists = lists.lists
        .map((list) => ({
          id: String(list.id || "").slice(0, 40) || watchListId(),
          name: String(list.name || "").trim().slice(0, 40) || "Untitled",
          symbols: (Array.isArray(list.symbols) ? list.symbols : [])
            .map((symbol) => String(symbol).trim().toUpperCase())
            .filter((symbol) => /^[A-Z0-9.\-=^]{1,24}$/.test(symbol))
            .slice(0, WATCH_LIST_MAX),
        }))
        .slice(0, 24);
      activeWatchListId = String(lists.active || "") || null;
    }
    if (!watchLists.some((list) => list.id === activeWatchListId)) {
      activeWatchListId = watchLists[0]?.id || null;
    }
    watchSyncX = localStorage.getItem(WATCH_SYNC_X_KEY) === "1";
  } catch (error) {
    // Private browsing: the grid still works for the session.
  }
  watchIntervalButtons.forEach((button) => {
    const active = button.dataset.interval === watchInterval;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  updateWatchSyncButton();
}

function updateWatchSyncButton() {
  if (!watchSyncButton) return;
  watchSyncButton.classList.toggle("active", watchSyncX);
  watchSyncButton.setAttribute("aria-pressed", String(watchSyncX));
}

function toggleWatchSyncX() {
  watchSyncX = !watchSyncX;
  watchSyncRange = null;
  updateWatchSyncButton();
  persistWatchState();
  if (watchSyncX) alignWatchCharts();
}

// setVisibleRange echoes asynchronously through the change subscription;
// the guard stops our own propagation pass from re-firing it.
function alignWatchCharts(range = null) {
  let target = range || watchSyncRange;
  if (!target) {
    let from = null;
    let to = null;
    watchCharts.forEach((entry) => {
      // Bounds are tracked on the tile entry: ISeriesApi.data() only exists
      // in lightweight-charts v5, and this bundle is v4.2.3.
      if (entry.firstTime === undefined || entry.lastTime === undefined) return;
      from = from === null || entry.firstTime > from ? entry.firstTime : from;
      to = to === null || entry.lastTime < to ? entry.lastTime : to;
    });
    if (from === null || to === null || from >= to) return;
    target = { from, to };
  }
  watchSyncApplying = true;
  try {
    watchCharts.forEach((entry) => {
      entry.instance.timeScale().setVisibleRange(target);
    });
  } finally {
    watchSyncApplying = false;
  }
}

function wireWatchSync(symbol, entry) {
  entry.instance.timeScale().subscribeVisibleTimeRangeChange((range) => {
    if (!watchSyncX || watchSyncApplying || !range) return;
    watchSyncRange = range;
    watchSyncApplying = true;
    try {
      watchCharts.forEach((other, otherSymbol) => {
        if (otherSymbol !== symbol) other.instance.timeScale().setVisibleRange(range);
      });
    } finally {
      watchSyncApplying = false;
    }
  });
}

function persistWatchState() {
  try {
    localStorage.setItem(WATCH_STORAGE_KEY, JSON.stringify(watchSymbols));
    localStorage.setItem(WATCH_INTERVAL_KEY, watchInterval);
    localStorage.setItem(WATCH_MODE_KEY, watchMode);
    localStorage.setItem(WATCH_SYNC_X_KEY, watchSyncX ? "1" : "0");
    localStorage.setItem(
      WATCH_LISTS_KEY,
      JSON.stringify({ active: activeWatchListId, lists: watchLists }),
    );
  } catch (error) {
    /* best-effort */
  }
}

function setWatchStatus(text) {
  watchStatus.textContent = text || "";
}

function addWatchSymbol(rawSymbol) {
  const symbol = String(rawSymbol || "").trim().toUpperCase();
  if (!symbol) return;
  if (!/^[A-Z0-9.\-=^]{1,24}$/.test(symbol)) {
    setWatchStatus(`"${symbol}" is not a valid symbol`);
    return;
  }
  if (watchSymbols.includes(symbol)) {
    setWatchStatus(`${symbol} is already on the grid`);
    return;
  }
  if (watchSymbols.length >= WATCH_MAX) {
    setWatchStatus(`Grid is full — remove a tile first (max ${WATCH_MAX})`);
    return;
  }
  watchSymbols.push(symbol);
  persistWatchState();
  setWatchStatus("");
  watchAddInput.value = "";
  renderWatchGrid();
}

function removeWatchSymbol(symbol) {
  watchSymbols = watchSymbols.filter((item) => item !== symbol);
  persistWatchState();
  setWatchStatus("");
  renderWatchGrid();
}

function selectWatchInterval(interval) {
  if (!(interval in WATCH_RANGES) || interval === watchInterval) return;
  watchInterval = interval;
  watchSyncRange = null; // bar spacing changes; the next align re-intersects
  persistWatchState();
  watchIntervalButtons.forEach((button) => {
    const active = button.dataset.interval === interval;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderWatchGrid();
}

// --- Watch picker: browse the board's sectors and toggle tickers in. -------
function toggleWatchPicker(force) {
  const open = typeof force === "boolean" ? force : watchPicker.hidden;
  watchPicker.hidden = !open;
  watchBrowseButton.setAttribute("aria-expanded", String(open));
  if (open) renderWatchPicker();
}

function renderWatchPicker() {
  const groups = latestData?.groups || [];
  if (!groups.length) {
    watchPicker.innerHTML = '<div class="empty-state">Board data still loading</div>';
    return;
  }
  const byCategory = new Map();
  groups.forEach((group) => {
    const category = groupCategory(group);
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(group);
  });
  const sections = TRENDS_CATEGORY_ORDER.filter((category) => byCategory.has(category))
    .map((category) => {
      const panels = byCategory
        .get(category)
        .map(
          (group) => `<div class="watch-picker-group">
            <span>${escapeHtml(displayGroupName(group.name))}</span>
            <div>${(group.assets || [])
              .map((asset) => {
                const active = watchPickerSymbols().includes(asset.symbol);
                return `<button type="button" class="watch-pick${active ? " active" : ""}" data-symbol="${escapeHtml(asset.symbol)}" aria-pressed="${active}" title="${escapeHtml(asset.name || asset.symbol)}">${escapeHtml(asset.symbol)}</button>`;
              })
              .join("")}</div>
          </div>`
        )
        .join("");
      return `<div class="watch-picker-category"><em>${escapeHtml(category)}</em>${panels}</div>`;
    })
    .join("");
  const list = activeWatchList();
  const header =
    watchMode === "lists"
      ? list
        ? `${list.symbols.length}/${WATCH_LIST_MAX} in "${escapeHtml(list.name)}" · click to toggle`
        : "Create a list first · New list"
      : `${watchSymbols.length}/${WATCH_MAX} on the grid · click to toggle`;
  watchPicker.innerHTML = `<header>${header}</header>${sections}`;
}

function watchPickerSymbols() {
  if (watchMode === "lists") return activeWatchList()?.symbols || [];
  return watchSymbols;
}

function toggleWatchSymbol(symbol) {
  if (watchMode === "lists") {
    const list = activeWatchList();
    if (list?.symbols.includes(symbol)) removeWatchListSymbol(symbol);
    else addWatchListSymbol(symbol, { keepInput: true });
  } else if (watchSymbols.includes(symbol)) {
    removeWatchSymbol(symbol);
  } else {
    addWatchSymbol(symbol);
  }
  renderWatchPicker();
  updateChartWatchToggle();
}

// --- Named watch lists (Lists mode): screener-style personal lists. --------
// Multiple named lists (e.g. "Crypto", "AI stocks"), each holding any mix of
// symbols the board, Hyperliquid, or Yahoo can quote. Rendered as a clean
// table; persisted per browser next to the chart wall.
function watchListId() {
  return `wl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function activeWatchList() {
  return watchLists.find((list) => list.id === activeWatchListId) || null;
}

function setWatchMode(mode, { render = true } = {}) {
  watchMode = mode === "lists" ? "lists" : "charts";
  const lists = watchMode === "lists";
  watchModeButtons.forEach((button) => {
    const active = button.dataset.mode === watchMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  watchGrid.hidden = lists;
  watchListBoard.hidden = !lists;
  watchIntervalTabs.hidden = lists;
  watchListControls.hidden = !lists;
  watchAddInput.placeholder = lists
    ? "Add symbol to list (Enter)"
    : `Add symbol (Enter) — max ${WATCH_MAX}`;
  const label = lists ? "Add a symbol to the open list" : "Add a symbol to the watch grid";
  watchAddInput.setAttribute("aria-label", label);
  watchAddInput.closest(".watch-add-label")?.setAttribute("title", label);
  persistWatchState();
  setWatchStatus("");
  if (!watchPicker.hidden) renderWatchPicker();
  updateChartWatchToggle();
  if (render) renderWatchView();
}

function renderWatchView() {
  if (watchView.hidden) return;
  if (watchMode === "lists") {
    destroyWatchCharts();
    watchGrid.innerHTML = "";
    renderWatchLists();
  } else {
    renderWatchGrid();
  }
}

async function createWatchList() {
  const name = await boardPrompt("Name the new list", {
    placeholder: "Crypto, AI stocks, Memory…",
    okLabel: "Create",
  });
  const clean = String(name || "").slice(0, 40);
  if (!clean) return;
  const list = { id: watchListId(), name: clean, symbols: [] };
  watchLists.push(list);
  activeWatchListId = list.id;
  persistWatchState();
  setWatchStatus("");
  renderWatchLists();
  watchAddInput.focus();
}

async function renameWatchList() {
  const list = activeWatchList();
  if (!list) return;
  const name = await boardPrompt("Rename list", { value: list.name, okLabel: "Rename" });
  const clean = String(name || "").slice(0, 40);
  if (!clean || clean === list.name) return;
  list.name = clean;
  persistWatchState();
  renderWatchLists();
}

async function deleteWatchList() {
  const list = activeWatchList();
  if (!list) return;
  const count = list.symbols.length;
  const confirmed = await boardConfirm(
    `Delete "${list.name}"?`,
    count ? `${count} symbol${count === 1 ? "" : "s"} will be removed with it.` : "",
    { okLabel: "Delete", danger: true },
  );
  if (!confirmed) return;
  watchLists = watchLists.filter((item) => item !== list);
  activeWatchListId = watchLists[0]?.id || null;
  persistWatchState();
  renderWatchLists();
}

function selectWatchList(id) {
  if (id === activeWatchListId || !watchLists.some((list) => list.id === id)) return;
  activeWatchListId = id;
  persistWatchState();
  setWatchStatus("");
  updateChartWatchToggle();
  renderWatchLists();
}

function addWatchListSymbol(rawSymbol, { keepInput = false } = {}) {
  const list = activeWatchList();
  if (!list) {
    setWatchStatus("Create a list first — New list");
    return;
  }
  const symbol = String(rawSymbol || "").trim().toUpperCase();
  if (!symbol) return;
  if (!/^[A-Z0-9.\-=^]{1,24}$/.test(symbol)) {
    setWatchStatus(`"${symbol}" is not a valid symbol`);
    return;
  }
  if (list.symbols.includes(symbol)) {
    setWatchStatus(`${symbol} is already in "${list.name}"`);
    return;
  }
  if (list.symbols.length >= WATCH_LIST_MAX) {
    setWatchStatus(`"${list.name}" is full (max ${WATCH_LIST_MAX})`);
    return;
  }
  list.symbols.push(symbol);
  persistWatchState();
  setWatchStatus("");
  if (!keepInput) watchAddInput.value = "";
  renderWatchLists();
}

function removeWatchListSymbol(symbol) {
  const list = activeWatchList();
  if (!list) return;
  list.symbols = list.symbols.filter((item) => item !== symbol);
  persistWatchState();
  setWatchStatus("");
  renderWatchLists();
}

function renderWatchLists() {
  if (watchView.hidden || watchMode !== "lists") return;
  renderWatchListTabs();
  renderWatchListBoard();
  refreshWatchListQuotes();
}

function renderWatchListTabs() {
  watchListTabs.hidden = !watchLists.length;
  watchListRenameButton.hidden = !watchLists.length;
  watchListDeleteButton.hidden = !watchLists.length;
  watchListTabs.innerHTML = watchLists
    .map((list) => {
      const active = list.id === activeWatchListId;
      return `<button type="button" data-list-id="${escapeHtml(list.id)}" class="${active ? "active" : ""}" aria-pressed="${active}">${escapeHtml(list.name)}<em>${list.symbols.length}</em></button>`;
    })
    .join("");
}

function watchListRowData(symbol) {
  // Board symbols ride the live WS payload; everything else comes from the
  // /api/quotes/lookup cache filled by refreshWatchListQuotes.
  const asset = findAssetConfig(symbol);
  if (asset?.quote && !asset.quote.error) {
    return { name: asset.name || "", type: asset.type || "", quote: asset.quote };
  }
  const meta = watchListAssets.get(symbol) || {};
  return {
    name: asset?.name || meta.name || "",
    type: asset?.type || meta.type || "",
    quote: watchListQuotes.get(symbol) || null,
  };
}

// --- Asset logos: same-origin proxy (/api/symbol-logo), CSP img-src 'self'.
// A failed load removes the img via the global capture-phase error handler.
function symbolLogoHtml(symbol, type, size = 16) {
  const kind =
    type === "crypto_perp" ? "crypto" : type === "equity" || type === "etf" ? "stock" : "";
  if (!kind || !/^[A-Z0-9.\-]{1,24}$/.test(symbol)) return "";
  return `<img class="asset-logo" data-symbol="${escapeHtml(symbol)}" src="/api/symbol-logo/${encodeURIComponent(symbol)}?kind=${kind}" alt="" loading="lazy" decoding="async" width="${size}" height="${size}" />`;
}

// In-place row updates reuse DOM nodes across symbols: keep the logo in sync
// with the symbol currently occupying the node.
function syncSymbolLogo(container, symbol, type) {
  const logo = container.querySelector("img.asset-logo");
  const html = symbolLogoHtml(symbol, type);
  if (!html) {
    logo?.remove();
    return;
  }
  if (logo && logo.dataset.symbol === symbol) return;
  logo?.remove();
  container.insertAdjacentHTML("afterbegin", html);
}

// Classic exchange presentation: the raw hourly rate ("0.0013%"), matching
// Hyperliquid's own UI. Displaying annualized APR made most of the tape look
// suspiciously identical — 68% of HL perps sit at the 0.0000125/h default,
// which reads as "+11.0%" APR but is just the balanced-market baseline.
function formatFundingRate(rate) {
  if (typeof rate !== "number" || !Number.isFinite(rate)) return null;
  return `${(rate * 100).toFixed(4)}%`;
}

// Tone keeps the board's risk read: hot positive funding (≥20% APR) is
// crowded-long risk (red); negative funding pays longs (green).
function fundingTone(rate) {
  if (typeof rate !== "number" || !Number.isFinite(rate)) return "";
  const apr = rate * 24 * 365 * 100;
  return apr >= 20 ? "negative" : apr < 0 ? "positive" : "";
}

function fundingTitle(rate) {
  if (typeof rate !== "number" || !Number.isFinite(rate)) return "Perp funding, hourly rate";
  const apr = rate * 24 * 365 * 100;
  return `Perp funding per hour (${apr >= 0 ? "+" : ""}${apr.toFixed(1)}% annualized)`;
}

function fundingAprParts(quote) {
  const rate = quote ? numericOrNull(quote.funding_rate) : null;
  const text = formatFundingRate(rate);
  if (text === null) return { text: "—", tone: "" };
  return { text, tone: fundingTone(rate) };
}

function watchListRow(symbol) {
  const { name, type, quote } = watchListRowData(symbol);
  const last = quote ? numericOrNull(displayQuoteValue(quote, "last")) : null;
  const pct = quote ? numericOrNull(displayQuoteValue(quote, "change_pct")) : null;
  const abs = quote ? numericOrNull(displayQuoteValue(quote, "change_abs")) : null;
  const tone = pct === null ? "" : pct > 0 ? "positive" : pct < 0 ? "negative" : "";
  const tag = WATCH_LIST_TYPE_TAGS[type] || "";
  const stale = quote?.is_stale ? ' <em class="watch-list-stale" title="Last cached quote">◌</em>' : "";
  const absText = abs === null ? "—" : `${abs > 0 ? "+" : ""}${formatPrice(abs)}`;
  const volume = quote ? numericOrNull(quote.volume) : null;
  const notional = volume !== null && last !== null ? volume * last : null;
  const volumeText = notional === null ? "—" : `$${formatCompactPrice(notional)}`;
  const funding = fundingAprParts(quote);
  const oi = quote ? numericOrNull(quote.open_interest_usd) : null;
  const oiText = oi === null ? "—" : `$${formatCompactPrice(oi)}`;
  return `<tr data-list-symbol="${escapeHtml(symbol)}">
    <td class="sym"><button type="button" class="watch-list-open" data-symbol="${escapeHtml(symbol)}" title="${escapeHtml(name ? `${name} — open full chart` : `Open full ${symbol} chart`)}">${symbolLogoHtml(symbol, type)}<strong>${escapeHtml(symbol)}</strong></button>${tag ? `<em class="watch-list-type">${tag}</em>` : ""}${stale}</td>
    <td class="num">${last === null ? '<span class="watch-list-missing">…</span>' : escapeHtml(formatPrice(last))}</td>
    <td class="num ${tone}">${pct === null ? "—" : escapeHtml(formatSignedPct(pct))}</td>
    <td class="num ${tone}">${escapeHtml(absText)}</td>
    <td class="num dim" title="24h notional volume">${escapeHtml(volumeText)}</td>
    <td class="num ${funding.tone}" title="Perp funding, hourly rate">${escapeHtml(funding.text)}</td>
    <td class="num dim" title="Open interest">${escapeHtml(oiText)}</td>
    <td class="act"><button type="button" class="watch-list-remove" data-symbol="${escapeHtml(symbol)}" aria-label="Remove ${escapeHtml(symbol)} from list">&times;</button></td>
  </tr>`;
}

function renderWatchListBoard() {
  if (watchMode !== "lists") return;
  const list = activeWatchList();
  if (!list) {
    watchListBoard.innerHTML =
      '<div class="empty-state">Create your first list — hit "New list", name it (Crypto, AI stocks…), then add any symbols the board, Hyperliquid, or Yahoo knows</div>';
    return;
  }
  if (!list.symbols.length) {
    watchListBoard.innerHTML = `<div class="empty-state">"${escapeHtml(list.name)}" is empty — type a symbol above (SPY, BTC, NVDA, CL=F) or Browse the board sectors</div>`;
    return;
  }
  const rows = list.symbols.map((symbol) => watchListRow(symbol)).join("");
  watchListBoard.innerHTML = `<div class="watch-list-tablewrap"><table class="watch-list-table">
    <thead><tr><th>Symbol</th><th class="num">Last</th><th class="num">1D %</th><th class="num">1D Δ</th><th class="num">Vol</th><th class="num">Funding</th><th class="num">OI</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

async function refreshWatchListQuotes(force = false) {
  const list = activeWatchList();
  if (!list || !list.symbols.length) return;
  const missing = list.symbols.filter((symbol) => {
    const asset = findAssetConfig(symbol);
    return !(asset?.quote && !asset.quote.error);
  });
  if (!missing.length) return;
  if (
    !force &&
    Date.now() - watchListFetchedAt < WATCH_REFRESH_MS / 2 &&
    missing.every((symbol) => watchListQuotes.has(symbol))
  ) {
    return;
  }
  const seq = ++watchListFetchSeq;
  try {
    const response = await fetch(
      `/api/quotes/lookup?symbols=${encodeURIComponent(missing.join(","))}`,
    );
    if (!response.ok) throw new Error("lookup_failed");
    const payload = await response.json();
    if (seq !== watchListFetchSeq) return;
    const now = Date.now();
    const returnedQuotes = payload.quotes || {};
    let omittedCount = 0;
    missing.forEach((symbol) => {
      if (Object.prototype.hasOwnProperty.call(returnedQuotes, symbol)) {
        watchListQuotes.set(symbol, returnedQuotes[symbol]);
        watchListQuoteFetchedAt.set(symbol, now);
      } else {
        omittedCount += 1;
        const previous = watchListQuotes.get(symbol);
        if (previous) {
          watchListQuotes.set(symbol, { ...previous, is_stale: true });
        }
      }
    });
    Object.entries(payload.assets || {}).forEach(([symbol, meta]) => {
      if (!watchListAssets.has(symbol)) watchListAssets.set(symbol, meta);
    });
    watchListFetchedAt = now;
    if (omittedCount > 0) {
      setWatchStatus(
        `${omittedCount} symbol${omittedCount === 1 ? "" : "s"} missing from quote lookup — showing stale or empty data`,
      );
    } else {
      setWatchStatus("");
    }
    renderWatchListBoard();
  } catch (error) {
    if (seq === watchListFetchSeq) {
      missing.forEach((symbol) => {
        const previous = watchListQuotes.get(symbol);
        if (previous) {
          watchListQuotes.set(symbol, { ...previous, is_stale: true });
        }
      });
      renderWatchListBoard();
      setWatchStatus("Quote lookup failed — retrying on the next refresh");
    }
  }
}

// The chart modal's star: every Markets/tape/treemap row opens the modal,
// so this is the "add from Markets" path without nesting buttons in rows.
function updateChartWatchToggle() {
  const symbol = activeSymbol || "";
  const active = Boolean(symbol) && watchPickerSymbols().includes(symbol);
  chartWatchToggle.classList.toggle("watch-starred", active);
  chartWatchToggle.setAttribute("aria-pressed", String(active));
  const list = activeWatchList();
  const hasTarget = watchMode !== "lists" || Boolean(list);
  chartWatchToggle.disabled = !symbol || !hasTarget;
  const target = watchMode === "lists" ? `list "${list?.name || ""}"` : "watch grid";
  const label = !hasTarget ? "Create a watch list before adding this symbol" :
    active ? `Remove ${symbol} from ${target}` : `Add ${symbol} to ${target}`;
  chartWatchToggle.setAttribute("aria-label", label);
  chartWatchToggle.title = label;
}

function destroyWatchCharts() {
  watchRenderToken += 1;
  watchCharts.forEach((entry) => entry.instance.remove());
  watchCharts.clear();
}

function watchQuoteLine(symbol) {
  const quote = findAssetConfig(symbol)?.quote ||
    (latestData?.crypto_tape || []).find((row) => row.symbol === symbol) ||
    watchListQuotes.get(symbol);
  if (!quote) return "";
  const last = numericOrNull(displayQuoteValue(quote, "last"));
  const pct = numericOrNull(displayQuoteValue(quote, "change_pct"));
  const tone = pct === null ? "" : pct > 0 ? "positive" : pct < 0 ? "negative" : "";
  const parts = [];
  if (last !== null) parts.push(`<span title="Last">${escapeHtml(formatPrice(last))}</span>`);
  if (pct !== null) parts.push(`<em class="${tone}" title="1D %">${escapeHtml(formatSignedPct(pct))}</em>`);
  if (quote.is_stale) parts.push('<em title="Last cached quote">◌</em>');
  return parts.join(" ");
}

function renderWatchGrid() {
  // Charts measure their container: never build while the panel is hidden
  // (clientWidth 0), selectView re-enters here once the view is visible.
  if (watchView.hidden || watchMode !== "charts") return;
  destroyWatchCharts();
  const token = watchRenderToken;
  // Dense mode: past a dozen tiles, shrink the cards so more fit per row.
  watchGrid.classList.toggle("dense", watchSymbols.length > 12);
  if (!watchSymbols.length) {
    watchGrid.innerHTML =
      `<div class="empty-state">Add up to ${WATCH_MAX} symbols to build your chart wall — Browse the board sectors or type anything Yahoo knows (SPY, NVDA, BTC, CL=F)</div>`;
    return;
  }
  watchGrid.innerHTML = watchSymbols
    .map(
      (symbol) => `<article class="watch-tile" data-watch-symbol="${escapeHtml(symbol)}">
        <header>
          <button type="button" class="watch-open" data-symbol="${escapeHtml(symbol)}" title="Open full ${escapeHtml(symbol)} chart">${symbolLogoHtml(symbol, findAssetConfig(symbol)?.type || watchListAssets.get(symbol)?.type || "")}<strong>${escapeHtml(symbol)}</strong></button>
          <span class="watch-quote">${watchQuoteLine(symbol)}</span>
          <button type="button" class="watch-remove" data-symbol="${escapeHtml(symbol)}" aria-label="Remove ${escapeHtml(symbol)} from watch grid">&times;</button>
        </header>
        <div class="watch-chart" data-watch-chart="${escapeHtml(symbol)}"><span class="loading-spinner" aria-hidden="true"></span></div>
      </article>`
    )
    .join("");
  watchSymbols.forEach((symbol) => loadWatchChart(symbol, token));
}

async function loadWatchChart(symbol, token) {
  const container = watchGrid.querySelector(`[data-watch-chart="${CSS.escape(symbol)}"]`);
  if (!container) return;
  try {
    const range = WATCH_RANGES[watchInterval];
    const [response] = await Promise.all([
      fetch(`/api/history/${encodeURIComponent(symbol)}?interval=${watchInterval}&range=${range}`),
      ensureChartLibrary(),
    ]);
    if (!response.ok) throw new Error("history_failed");
    const payload = await response.json();
    if (!isCurrentWatchChart(container, token)) return;
    const bars = (payload.bars || [])
      .map((bar) => ({
        time: toChartTime(bar.timestamp, watchInterval),
        open: numericOrNull(bar.open),
        high: numericOrNull(bar.high),
        low: numericOrNull(bar.low),
        close: numericOrNull(bar.close),
      }))
      .filter(
        (bar) =>
          Number.isFinite(bar.open) &&
          Number.isFinite(bar.high) &&
          Number.isFinite(bar.low) &&
          Number.isFinite(bar.close)
      );
    if (!bars.length) throw new Error("no_history");
    container.replaceChildren();
    const colors = chartThemeColors();
    const instance = window.LightweightCharts.createChart(container, {
      width: container.clientWidth || 420,
      height: container.clientHeight || 240,
      layout: { background: { color: colors.background }, textColor: colors.text, attributionLogo: false },
      grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
      rightPriceScale: { borderColor: colors.border, scaleMargins: { top: 0.08, bottom: 0.08 } },
      timeScale: {
        borderColor: colors.border,
        timeVisible: !DATE_ONLY_INTERVALS.has(watchInterval),
        // 24/7 symbols pack far more bars into a shared window than session
        // symbols; the 0.5 floor would clamp the densest chart off the
        // synced range and misalign the axes Sync X exists to unify.
        minBarSpacing: 0.1,
      },
      crosshair: { mode: window.LightweightCharts.CrosshairMode.Normal },
    });
    const series = instance.addCandlestickSeries({
      upColor: colors.up,
      downColor: colors.down,
      borderUpColor: colors.up,
      borderDownColor: colors.down,
      wickUpColor: colors.up,
      wickDownColor: colors.down,
    });
    series.setData(bars);
    instance.timeScale().fitContent();
    watchCharts.set(symbol, {
      instance,
      series,
      container,
      firstTime: bars[0].time,
      lastTime: bars[bars.length - 1].time,
    });
    wireWatchSync(symbol, watchCharts.get(symbol));
    if (watchSyncX) alignWatchCharts();
  } catch (error) {
    if (!isCurrentWatchChart(container, token)) return;
    // Only a genuinely empty payload means the symbol has no history;
    // network/HTTP failures are transient and retryable.
    const copy =
      error?.message === "no_history"
        ? "No history for this symbol"
        : "Chart data unavailable — retry from the timeframe buttons";
    container.innerHTML = `<div class="watch-error">${copy}</div>`;
  }
}

function isCurrentWatchChart(container, token) {
  return token === watchRenderToken && watchMode === "charts" &&
    !watchView.hidden && container.isConnected && watchGrid.contains(container);
}

function updateWatchQuotes() {
  if (watchView.hidden) return;
  if (watchMode === "lists") {
    renderWatchListBoard();
    return;
  }
  watchGrid.querySelectorAll("[data-watch-symbol]").forEach((tile) => {
    const label = tile.querySelector(".watch-quote");
    const html = watchQuoteLine(tile.dataset.watchSymbol);
    if (label && label.innerHTML !== html) label.innerHTML = html;
  });
}

// In-place data refresh: zoom/scroll survive, instances are reused.
async function refreshWatchData() {
  const token = watchRenderToken;
  const range = WATCH_RANGES[watchInterval];
  await Promise.all(
    Array.from(watchCharts.entries()).map(async ([symbol, entry]) => {
      try {
        const response = await fetch(
          `/api/history/${encodeURIComponent(symbol)}?interval=${watchInterval}&range=${range}`
        );
        if (!response.ok) return;
        const payload = await response.json();
        if (!isCurrentWatchChart(entry.container, token) || watchCharts.get(symbol) !== entry) return;
        const bars = (payload.bars || [])
          .map((bar) => ({
            time: toChartTime(bar.timestamp, watchInterval),
            open: numericOrNull(bar.open),
            high: numericOrNull(bar.high),
            low: numericOrNull(bar.low),
            close: numericOrNull(bar.close),
          }))
          .filter((bar) => Number.isFinite(bar.close) && Number.isFinite(bar.open));
        if (bars.length) {
          entry.series.setData(bars);
          entry.firstTime = bars[0].time;
          entry.lastTime = bars[bars.length - 1].time;
        }
      } catch (error) {
        /* keep the last good candles */
      }
    })
  );
}

function resizeWatchCharts() {
  watchCharts.forEach((entry) => {
    entry.instance.applyOptions({ width: entry.container.clientWidth || 420 });
  });
}

function renderTrendsGrid(payload) {
  const groups = Array.isArray(payload?.groups) ? payload.groups : [];
  if (!groups.length) {
    trendsGrid.innerHTML =
      '<div class="empty-state">No cached daily bars yet — trends build from history refreshes</div>';
    return;
  }
  const ordered = [...groups].sort(
    (a, b) =>
      TRENDS_CATEGORY_ORDER.indexOf(a.category) - TRENDS_CATEGORY_ORDER.indexOf(b.category)
  );
  trendsGrid.innerHTML = ordered.map(trendCard).join("");
}

function trendCard(group) {
  const series = Array.isArray(group.series) ? group.series : [];
  if (series.length < 2) return "";
  const last = series[series.length - 1];
  const delta = numericOrNull(last?.avg);
  const deltaPct = delta === null ? null : delta - 100;
  const tone = deltaPct === null ? "" : deltaPct > 0 ? "positive" : deltaPct < 0 ? "negative" : "";
  const spanLabel = `${keyDateShort(series[0].date)} \u2192 ${keyDateShort(last.date)}`;
  return `<button type="button" class="trend-card" data-group="${escapeHtml(group.name)}" title="Open ${escapeHtml(displayGroupName(group.name))} in Markets">
    <header>
      <strong>${escapeHtml(displayGroupName(group.name))}</strong>
      <em class="${tone}">${deltaPct === null ? "--" : escapeHtml(formatSignedPct(deltaPct))}</em>
    </header>
    ${trendBandChart(series, tone)}
    <footer><span>${escapeHtml(spanLabel)}</span><span>${group.members} member${group.members === 1 ? "" : "s"} \u00b7 ${escapeHtml(String(group.category || ""))}</span></footer>
  </button>`;
}

function trendBandChart(series, tone) {
  // Members are rebased to 100 at the window start, so 100 is "unchanged".
  const color = tone === "positive" ? "var(--green)" : tone === "negative" ? "var(--red)" : "var(--accent)";
  const relative = (value) => {
    const change = Number(value) - 100;
    return `${change > 0 ? "+" : ""}${change.toFixed(1)}%`;
  };
  return chartMarkup(
    {
      x: series.map((point) => point.date),
      series: [
        { label: "Member range", type: "band", low: series.map((point) => point.min), high: series.map((point) => point.max), color, opacity: 0.14 },
        { label: "Group average", type: "line", values: series.map((point) => point.avg), color, width: 1.8, smooth: true, endDot: true },
      ],
      y: { format: relative },
      references: [{ value: 100 }],
      axes: false,
      height: "110px",
      tooltipTitle: (index) => keyDateShort(series[index].date),
    },
    { className: "trend-chart", label: "Performance band" },
  );
}

function selectView(view) {
  activeView = ["markets", "ai", "fringe", "trends", "earnings", "watch"].includes(view)
    ? view
    : "daily";
  dailyView.hidden = activeView !== "daily";
  marketsView.hidden = activeView !== "markets";
  fringeView.hidden = activeView !== "fringe";
  aiView.hidden = activeView !== "ai";
  trendsView.hidden = activeView !== "trends";
  earningsView.hidden = activeView !== "earnings";
  watchView.hidden = activeView !== "watch";
  viewButtons.forEach((button) => {
    const selected = button.dataset.view === activeView;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  if (activeView === "ai") renderAiView();
  if (activeView === "fringe") renderFringeView();
  if (activeView === "trends") renderTrendsView();
  if (activeView === "earnings") renderEarningsView();
  if (activeView === "watch") renderWatchView();
  if (activeView === "daily" && dailyRenderPending && latestData) {
    dailyRenderPending = false;
    renderDailyBoard(latestData.overview, latestCryptoEtfFlows);
  }
  // The treemap sizes itself from board.clientWidth, which is 0 while the
  // markets view is hidden (a refresh landing on Daily still renders the
  // board): re-render on entry so the map lays out at the real width, and
  // replay any ticks that were skipped while the view was hidden.
  if (activeView === "markets" && latestData && (boardRenderPending || marketLayout === "map")) {
    boardRenderPending = false;
    renderBoard(latestData);
  }
  syncUrlState();
}

function handleViewTabKeydown(event) {
  const currentIndex = viewButtons.indexOf(event.currentTarget);
  if (currentIndex < 0) return;
  let nextIndex = currentIndex;
  if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % viewButtons.length;
  else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + viewButtons.length) % viewButtons.length;
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = viewButtons.length - 1;
  else return;

  event.preventDefault();
  const nextButton = viewButtons[nextIndex];
  nextButton.focus();
  selectView(nextButton.dataset.view || "daily");
}
// --- Instant first paint -------------------------------------------------
// A cold serverless instance can take many seconds to answer the first
// /api/quotes (Yahoo throttling + fresh fetch). Persist the last good board
// and paint it immediately on load, flagged as cached until live data lands.
function restoreCachedBoard() {
  try {
    const raw = localStorage.getItem(BOARD_CACHE_KEY);
    if (!raw) return;
    const { at, payload } = JSON.parse(raw);
    if (!payload?.groups || Date.now() - at > BOARD_CACHE_MAX_AGE_MS) return;
    dataIsCached = true;
    applyQuotes(payload);
  } catch (error) {
    /* corrupt cache is not worth surfacing */
  }
}

function persistBoardCache(payload) {
  pendingBoardCachePayload = payload;
  const elapsed = Date.now() - lastBoardCacheWriteAt;
  if (!lastBoardCacheWriteAt || elapsed >= BOARD_CACHE_WRITE_INTERVAL_MS) {
    flushBoardCache();
    return;
  }
  if (boardCacheWriteTimer === null) {
    boardCacheWriteTimer = window.setTimeout(
      flushBoardCache,
      BOARD_CACHE_WRITE_INTERVAL_MS - elapsed
    );
  }
}

function flushBoardCache({ urgent = false } = {}) {
  if (boardCacheWriteTimer !== null) {
    window.clearTimeout(boardCacheWriteTimer);
    boardCacheWriteTimer = null;
  }
  if (!pendingBoardCachePayload) return;
  // Stringifying the full board payload takes several ms on the main thread
  // and used to land in the same frame as a WS render tick. Periodic flushes
  // wait for idle time; pagehide/visibility flushes stay synchronous because
  // the page may be gone before an idle callback ever fires.
  if (!urgent && typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(writeBoardCache, { timeout: 5000 });
  } else {
    writeBoardCache();
  }
}

function writeBoardCache() {
  if (!pendingBoardCachePayload) return;
  const payload = pendingBoardCachePayload;
  pendingBoardCachePayload = null;
  try {
    const now = Date.now();
    localStorage.setItem(BOARD_CACHE_KEY, JSON.stringify({ at: now, payload }));
    lastBoardCacheWriteAt = now;
  } catch (error) {
    /* quota exceeded / private mode — cache is best-effort */
  }
}


async function fetchQuotes() {
  const seq = ++quotesFetchSeq;
  refreshButton.classList.add("loading");
  try {
    const response = await fetch("/api/quotes");
    if (!response.ok) throw new Error("quotes_failed");
    const payload = await response.json();
    // A slower response must never overwrite a fresher one (overlapping
    // interval poll + manual refresh + visibility refetch can all be in
    // flight; on WS hosts frames land between them).
    if (seq <= quotesFetchApplied) return;
    quotesFetchApplied = seq;
    dataIsCached = false;
    applyQuotes(payload);
    persistBoardCache(payload);
    setConnection("live");
  } catch (error) {
    if (seq <= quotesFetchApplied) return;
    setConnection("error");
    statusCopy.textContent = "Market data unavailable · retrying";
    if (!latestData) {
      board.innerHTML = '<div class="empty-state">Quotes unavailable</div>';
      dailyBoard.innerHTML = '<div class="empty-state">Market read unavailable</div>';
    }
  } finally {
    refreshButton.classList.remove("loading");
  }
}


function openSocket() {
  // A pending reconnect timer and a visibility reopen can race; never
  // stack a second socket on a live one.
  if (
    activeSocket &&
    (activeSocket.readyState === WebSocket.OPEN || activeSocket.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  const socket = new WebSocket(`${protocol}://${window.location.host}/ws/quotes`);
  activeSocket = socket;

  socket.addEventListener("open", () => {
    const now = Date.now();
    lastWsFrameAt = now; // a fresh socket is not a zombie yet
    lastWsQuoteAt = now;
    wsReconnectDelayMs = 3000; // healthy again: restart backoff from base
    feedMode = "ws";
    updateFeedModeLabel();
    setConnection("live");
  });
  socket.addEventListener("message", (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch (error) {
      // Malformed frame: the socket is demonstrably alive, so stamp the
      // zombie detector and drop only this frame.
      lastWsFrameAt = Date.now();
      return;
    }
    lastWsFrameAt = Date.now();
    if (message.type === "quotes") {
      lastWsQuoteAt = Date.now();
      dataIsCached = false;
      // A WS frame is the freshest state; any poll still in flight
      // (visibility refetch, manual refresh) must not overwrite it.
      quotesFetchApplied = quotesFetchSeq;
      applyQuotes(message.data);
      persistBoardCache(message.data);
      setConnection("live");
    } else if (message.type === "news") {
      // WS news is freshest; drop any poll response still in flight.
      newsFetchApplied = newsFetchSeq;
      renderNews(message.data);
    } else if (message.type === "key_dates") {
      // WS key-dates frame is freshest; drop any poll response still in flight.
      keyDatesFetchApplied = keyDatesFetchSeq;
      applyKeyDates(message.data);
    }
  });
  socket.addEventListener("close", () => {
    feedMode = "poll";
    updateFeedModeLabel();
    setConnection("error");
    // Back off doubling to 30s so a dead server isn't hammered; hidden tabs
    // skip the retry entirely — the visibilitychange handler reopens.
    if (!document.hidden) {
      window.setTimeout(openSocket, wsReconnectDelayMs);
      wsReconnectDelayMs = Math.min(wsReconnectDelayMs * 2, 30000);
    }
  });
  socket.addEventListener("error", () => setConnection("error"));
}

// --- Live candle stream (Hyperliquid) --------------------------------------
// While a chart modal is open on a Hyperliquid-covered symbol, a dedicated
// socket streams the forming candle; the initial REST history stays the
// source of truth and the stream only patches its tail.
let candleSocket = null;
let candleStreamKey = "";
let candleReconnectDelayMs = 3000;
let chartLastBarTime = null;

function closeCandleStream() {
  candleStreamKey = "";
  if (candleSocket) {
    try {
      candleSocket.close();
    } catch (error) {
      /* already closing */
    }
    candleSocket = null;
  }
}

function openCandleStream(symbol, interval) {
  closeCandleStream();
  const provider = activeAsset?.quote?.provider || activeAsset?.provider || "";
  if (provider !== "hyperliquid") return;
  if (!INTRADAY_INTERVALS.has(interval)) return;
  const assetType = activeAsset?.type || activeAsset?.asset_type || "";
  const key = `${symbol}/${interval}`;
  candleStreamKey = key;
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  const socket = new WebSocket(
    `${protocol}://${window.location.host}/ws/candles?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&asset_type=${encodeURIComponent(assetType)}`
  );
  candleSocket = socket;
  socket.addEventListener("open", () => {
    candleReconnectDelayMs = 3000;
  });
  socket.addEventListener("message", (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch (error) {
      return;
    }
    if (message.type !== "candle" || !message.bar) return;
    if (message.symbol !== activeSymbol || message.interval !== activeInterval) return;
    applyStreamedCandle(message.bar, interval);
  });
  socket.addEventListener("close", () => {
    if (candleSocket !== socket) return;
    candleSocket = null;
    if (
      candleStreamKey === key &&
      activeSymbol === symbol &&
      modal.classList.contains("open")
    ) {
      window.setTimeout(() => {
        if (candleStreamKey === key && modal.classList.contains("open")) {
          openCandleStream(symbol, interval);
        }
      }, candleReconnectDelayMs);
      candleReconnectDelayMs = Math.min(candleReconnectDelayMs * 2, 30000);
    }
  });
}

function applyStreamedCandle(bar, interval) {
  if (!chartCandleSeries) return;
  const open = numericOrNull(bar.open);
  const high = numericOrNull(bar.high);
  const low = numericOrNull(bar.low);
  const close = numericOrNull(bar.close);
  if (![open, high, low, close].every(Number.isFinite)) return;
  const time = toChartTime(bar.timestamp, interval);
  // lightweight-charts rejects out-of-order updates; a late frame from a
  // just-closed socket must not rewind the series.
  if (chartLastBarTime !== null && time < chartLastBarTime) return;
  chartLastBarTime = time;
  chartCandleSeries.update({ time, open, high, low, close });
  const volume = numericOrNull(bar.volume);
  if (chartVolumeSeries && volume !== null) {
    const colors = chartThemeColors();
    chartVolumeSeries.update({
      time,
      value: volume,
      color: close >= open ? colors.volumeUp : colors.volumeDown,
    });
  }
}

function recoverStaleWebSocket() {
  if (
    feedMode !== "ws" ||
    Date.now() - lastWsQuoteAt <= WS_STALE_FRAME_MS
  ) {
    return false;
  }
  // Suppress duplicate recovery polls while close propagation is pending.
  lastWsQuoteAt = Date.now();
  fetchQuotes();
  try {
    if (activeSocket && activeSocket.readyState === WebSocket.OPEN) {
      activeSocket.close();
    }
  } catch (error) {
    // Socket already dying; the close handler's reconnect covers it.
  }
  return true;
}

function updateFeedModeLabel() {
  feedModeLabel.textContent = feedMode === "ws" ? "WS connected" : "Poll 10s";
  feedModeLabel.title =
    feedMode === "ws"
      ? "Streaming over WebSocket"
      : "Quotes refresh by HTTP poll every 10 seconds";
}

let uiVersion = null;

// A deploy bumps index.html's asset pins and restarts the server; its hash
// rides every board payload. A long-lived tab that sees the hash change
// reloads itself once instead of running weeks-old code against fresh data.
function checkUiVersion(version) {
  if (!version || dataIsCached) return; // restored payloads carry old stamps
  if (uiVersion === null) {
    uiVersion = version;
    return;
  }
  if (version === uiVersion) return;
  let guard = null;
  try {
    guard = sessionStorage.getItem("ui-reload-version");
    sessionStorage.setItem("ui-reload-version", version);
  } catch {
    // Storage unavailable: still reload — worst case is one extra reload.
  }
  if (guard === version) return; // this version already triggered a reload
  window.location.reload();
}

function applyQuotes(payload) {
  // A restored localStorage payload may be hours old: patch it from memory,
  // but never let it SEED the memory as fresh — that defeats the 30-min
  // age cap and re-persists ever-older funding across reload cycles.
  rememberAndPatchFunding(payload, { remember: !dataIsCached });
  latestData = payload;
  checkUiVersion(payload.ui_version);
  // Hidden views skip their reconciliation entirely (a 10s WS tick used to
  // re-diff ~130 Markets rows into a display:none panel); selectView replays
  // the latest payload on entry, so nothing is lost — just deferred.
  if (marketsView.hidden) {
    boardRenderPending = true;
  } else {
    boardRenderPending = false;
    renderBoard(payload);
  }
  renderMacroStrip(payload.macro);
  if (dailyView.hidden) {
    dailyRenderPending = true;
  } else {
    dailyRenderPending = false;
    renderDailyBoard(payload.overview, latestCryptoEtfFlows);
  }
  updateWatchQuotes();
  updateQuoteFreshness();
  openPendingChartFromUrl();
}

// --- Funding stickiness ----------------------------------------------------
// On serverless deployments each poll can hit a different instance, and any
// instance whose /funding-rates fetch got rate-limited serves nulls — so
// funding flickered in and out. Funding moves hourly; retain the last known
// value per symbol and patch payloads that arrive without it.
const fundingMemory = new Map(); // symbol -> { rate, oi, at }
const FUNDING_MEMORY_MAX_AGE_MS = 30 * 60 * 1000;

function rememberAndPatchFunding(payload, { remember = true } = {}) {
  const now = Date.now();
  const patch = (target, symbol) => {
    if (!target || !symbol) return;
    if (typeof target.funding_rate === "number") {
      if (!remember) return;
      fundingMemory.set(symbol, {
        rate: target.funding_rate,
        oi: typeof target.open_interest_usd === "number" ? target.open_interest_usd : null,
        at: now,
      });
      return;
    }
    const kept = fundingMemory.get(symbol);
    if (!kept || now - kept.at > FUNDING_MEMORY_MAX_AGE_MS) return;
    target.funding_rate = kept.rate;
    if (typeof target.open_interest_usd !== "number" && kept.oi !== null) {
      target.open_interest_usd = kept.oi;
    }
  };
  (payload.groups || []).forEach((group) => {
    (group.assets || []).forEach((asset) => {
      if (isCryptoAsset(asset.type)) patch(asset.quote, asset.symbol);
    });
  });
  (payload.crypto_tape || []).forEach((row) => patch(row, row.symbol));
  // The backend computes the breadth funding share from its own (possibly
  // funding-less) tape; recompute it from the patched rows when missing.
  const breadth = payload.overview?.crypto_breadth;
  if (breadth && typeof breadth.positive_funding_pct !== "number") {
    const rates = (payload.crypto_tape || [])
      .map((row) => row.funding_rate)
      .filter((value) => typeof value === "number");
    if (rates.length) {
      breadth.positive_funding_pct =
        Math.round((rates.filter((value) => value > 0).length / rates.length) * 1000) / 10;
    }
  }
}

// --- Live news drawer -------------------------------------------------------
// Merged feed of public Telegram channels, scraped server-side from their
// t.me previews. New posts arrive over the quotes WebSocket within one poll
// interval; HTTP polling covers hosts without a socket.
function setNewsOpen(open, { focus = true } = {}) {
  document.body.classList.toggle("news-open", open);
  newsPanel.inert = !open;
  newsPanel.setAttribute("aria-hidden", String(!open));
  newsToggle.setAttribute("aria-pressed", String(open));
  try {
    localStorage.setItem(NEWS_OPEN_KEY, open ? "1" : "0");
  } catch (error) {
    // Private browsing can deny storage; the panel still opens for this session.
  }
  if (open && focus) {
    window.requestAnimationFrame(() => newsClose.focus());
  } else if (!open && newsPanel.contains(document.activeElement)) {
    newsToggle.focus();
  }
}

// --- Agent reports -----------------------------------------------------
// Markdown reports pushed by external agent cron jobs (POST /api/reports).
const REPORTS_SEEN_KEY = "reports-last-seen-v1";

function openReports() {
  openDialog(reportsModal, reportsCloseButton);
  showReportsList();
  resetReportsQuery();
  fetchReports();
}

function closeReports() {
  if (activeReportId !== null) reportOpenToken += 1;
  activeReportId = null;
  syncUrlState();
  closeDialog(reportsModal);
}

function showReportsList({ focus = false } = {}) {
  const hadOpenReport = activeReportId !== null;
  if (hadOpenReport) reportOpenToken += 1;
  activeReportId = null;
  if (hadOpenReport) syncUrlState();
  reportReaderElement.hidden = true;
  reportReaderElement.removeAttribute("aria-busy");
  reportsListElement.hidden = false;
  reportsBackButton.hidden = true;
  if (focus) {
    window.requestAnimationFrame(() => reportsListElement.querySelector(".report-card")?.focus());
  }
}

// --- Report library state: facet filter + cursor over the full archive ----
const REPORTS_PAGE_SIZE = 60;
let reportsFilterSlug = null;
let reportsItems = [];
let reportsHasMore = false;
let reportsFacets = [];
let reportsNextCursor = null;
let reportsFetchSeq = 0;
let reportsQueryGeneration = 0;

function resetReportsQuery() {
  reportsQueryGeneration += 1;
  reportsFetchSeq += 1;
  reportsItems = [];
  reportsHasMore = false;
  reportsNextCursor = null;
  reportsListElement.innerHTML = '<div class="empty-state">Loading reports…</div>';
}

async function fetchReports({ append = false } = {}) {
  const generation = reportsQueryGeneration;
  const filterSlug = reportsFilterSlug;
  const cursor = append ? reportsNextCursor : null;
  if (append && !cursor) return;
  const seq = ++reportsFetchSeq;
  try {
    const params = new URLSearchParams({ limit: String(REPORTS_PAGE_SIZE) });
    if (cursor) {
      params.set("before_date", cursor.date);
      params.set("before_created_at", cursor.created_at);
      params.set("before_id", String(cursor.id));
    }
    if (filterSlug) params.set("slug", filterSlug);
    const response = await fetch(`/api/reports?${params}`);
    if (!response.ok) throw new Error("reports_failed");
    const payload = await response.json();
    if (
      seq !== reportsFetchSeq ||
      generation !== reportsQueryGeneration ||
      filterSlug !== reportsFilterSlug
    ) return;
    const incoming = Array.isArray(payload?.reports) ? payload.reports : [];
    if (append) {
      const byId = new Map(reportsItems.map((item) => [item.id, item]));
      for (const item of incoming) byId.set(item.id, item);
      reportsItems = [...byId.values()];
    } else {
      reportsItems = incoming;
    }
    reportsNextCursor = payload?.next_cursor || null;
    reportsHasMore = Boolean(payload?.has_more && reportsNextCursor);
    if (Array.isArray(payload?.filters)) reportsFacets = payload.filters;
    renderReportsList();
    markReportsSeen(reportsItems, payload?.latest_update);
  } catch (error) {
    if (
      seq !== reportsFetchSeq ||
      generation !== reportsQueryGeneration ||
      filterSlug !== reportsFilterSlug
    ) return;
    if (append && reportsItems.length) {
      renderReportsList();
      return;
    }
    reportsListElement.innerHTML = '<div class="empty-state">Reports unavailable</div>';
  }
}

function renderReportsList() {
  const sections = [];
  if (reportsFacets.length > 1 || reportsFilterSlug) {
    const chips = [
      `<button type="button" class="report-filter${reportsFilterSlug ? "" : " active"}" data-slug="">All</button>`,
    ];
    for (const facet of reportsFacets) {
      const active = facet.slug === reportsFilterSlug ? " active" : "";
      chips.push(
        `<button type="button" class="report-filter${active}" data-slug="${escapeHtml(facet.slug)}">${escapeHtml(facet.title)}</button>`
      );
    }
    sections.push(`<div class="report-filters" role="group" aria-label="Filter reports">${chips.join("")}</div>`);
  }
  if (!reportsItems.length) {
    sections.push(
      '<div class="empty-state">No reports yet — point an agent cron job at POST /api/reports</div>'
    );
    reportsListElement.innerHTML = sections.join("");
    wireReportsListEvents();
    return;
  }
  const byDate = new Map();
  for (const item of reportsItems) {
    if (!byDate.has(item.date)) byDate.set(item.date, []);
    byDate.get(item.date).push(item);
  }
  for (const [date, items] of byDate) {
    sections.push(`<h3 class="reports-date">${escapeHtml(formatReportDate(date))}</h3>`);
    for (const item of items) {
      const stamp = formatReportStamp(item.created_at, date);
      sections.push(`
        <button type="button" class="report-card" data-report-id="${Number(item.id)}">
          <strong>${escapeHtml(item.title)}</strong>
          ${stamp ? `<time class="report-stamp" datetime="${escapeHtml(item.created_at)}" title="Landed ${escapeHtml(formatLandedFull(item.created_at))}">${escapeHtml(stamp)}</time>` : ""}
          <span>${escapeHtml(item.preview || "")}</span>
        </button>`);
    }
  }
  if (reportsHasMore) {
    sections.push(
      '<button type="button" class="report-load-more" id="reports-load-more">Load older reports</button>'
    );
  }
  reportsListElement.innerHTML = sections.join("");
  wireReportsListEvents();
}

function wireReportsListEvents() {
  reportsListElement.querySelectorAll(".report-card").forEach((card) => {
    card.addEventListener("click", () => openReport(Number(card.dataset.reportId)));
  });
  reportsListElement.querySelectorAll(".report-filter").forEach((chip) => {
    chip.addEventListener("click", () => {
      reportsFilterSlug = chip.dataset.slug || null;
      resetReportsQuery();
      fetchReports();
    });
  });
  document.querySelector("#reports-load-more")?.addEventListener("click", (event) => {
    event.target.disabled = true;
    fetchReports({ append: true });
  });
}



// "#report=12" (bare or trailing a full board URL) -> 12, else null.
function reportIdFromHref(href) {
  const hashIndex = href.indexOf("#");
  if (hashIndex === -1) return null;
  const value = new URLSearchParams(href.slice(hashIndex + 1)).get("report");
  if (!/^\d+$/.test(value || "")) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function restoreReportNavigation() {
  const reportId = reportIdFromHref(window.location.href);
  restoringUrlState = true;
  try {
    if (reportId !== null) {
      openDialog(reportsModal, reportsCloseButton);
      openReport(reportId, { pushHistory: false });
    } else if (activeReportId !== null) {
      showReportsList();
    }
  } finally {
    restoringUrlState = false;
  }
}

async function openReport(reportId, { pushHistory = true } = {}) {
  reportId = Number(reportId);
  if (!Number.isSafeInteger(reportId) || reportId <= 0) return;
  const changed = activeReportId !== reportId;
  activeReportId = reportId;
  syncUrlState({ push: pushHistory && changed });
  // Rapid clicks race: the slower response must not render over the newer.
  const token = ++reportOpenToken;
  reportsListElement.hidden = true;
  reportsBackButton.hidden = false;
  reportReaderElement.hidden = false;
  reportReaderElement.setAttribute("aria-busy", "true");
  reportReaderElement.tabIndex = -1;
  reportReaderElement.innerHTML = '<div class="empty-state">Loading report</div>';
  reportReaderElement.focus();
  try {
    const response = await fetch(`/api/reports/${reportId}`);
    if (!response.ok) throw new Error("report_failed");
    const item = await response.json();
    if (token !== reportOpenToken) return;
    reportReaderElement.innerHTML = `
      <header class="report-head">
        <h2 tabindex="-1">${escapeHtml(item.title)}</h2>
        <p>${escapeHtml(formatReportDate(item.date))} · ${escapeHtml(item.slug)}${item.created_at ? escapeHtml(` · landed ${formatLandedFull(item.created_at)}`) : ""}</p>
      </header>
      <div class="report-body">${renderMarkdown(item.body)}</div>`;
    reportReaderElement.removeAttribute("aria-busy");
    reportReaderElement.scrollTop = 0;
    reportReaderElement.querySelector(".report-head h2")?.focus();
  } catch (error) {
    if (token !== reportOpenToken) return;
    reportReaderElement.removeAttribute("aria-busy");
    reportReaderElement.innerHTML = '<div class="empty-state" tabindex="-1">Report unavailable</div>';
    reportReaderElement.querySelector(".empty-state")?.focus();
  }
}

async function refreshReportsBadge() {
  const seq = ++reportsBadgeFetchSeq;
  try {
    const response = await fetch("/api/reports?limit=1");
    const payload = response.ok ? await response.json() : null;
    if (seq !== reportsBadgeFetchSeq) return;
    const newest = payload?.reports?.[0];
    const revision = payload?.latest_update || newest?.updated_at || newest?.created_at;
    if (!revision) {
      reportsBadge.hidden = true;
      return;
    }
    const seen = localStorage.getItem(REPORTS_SEEN_KEY) || "";
    reportsBadge.hidden = revision <= seen;
  } catch (error) {
    // Keep the prior badge state; a failed poll must not mark reports seen.
  }
}

function markReportsSeen(reports, latestUpdate = null) {
  // Watermark only advances: a filtered or paged view of older reports must
  // never regress "seen" and resurrect the badge.
  const newest = latestUpdate || reports[0]?.updated_at || reports[0]?.created_at;
  let seen = "";
  try {
    seen = localStorage.getItem(REPORTS_SEEN_KEY) || "";
  } catch (error) {
    // Private browsing can deny storage; treat everything as unseen.
  }
  if (newest && newest > seen) {
    try {
      localStorage.setItem(REPORTS_SEEN_KEY, newest);
    } catch (error) {
      // Storage denied: the badge still hides for this session.
    }
    reportsBadge.hidden = true;
  }
}

function formatReportDate(value) {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// Exact landing time of a brief in the display zone. Overnight briefs are
// dated for the next session but land the evening before, so the calendar
// day is prefixed whenever it differs from the report's dated day.
function formatReportStamp(createdAt, reportDate) {
  const parsed = new Date(createdAt || "");
  if (Number.isNaN(parsed.getTime())) return "";
  const time = parsed.toLocaleTimeString("en-GB", {
    timeZone: DISPLAY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
  if (formatLocalDate(parsed) === reportDate) return time;
  const day = parsed.toLocaleDateString("en-US", {
    timeZone: DISPLAY_TIME_ZONE,
    month: "short",
    day: "numeric",
  });
  return `${day} · ${time}`;
}

function formatLandedFull(createdAt) {
  const parsed = new Date(createdAt || "");
  if (Number.isNaN(parsed.getTime())) return "";
  return `${formatLocalDate(parsed)} ${formatClock(parsed)}`;
}

// Minimal escape-first markdown renderer for trusted-ish agent reports:
// fences, headings, lists, tables, quotes, hr, bold/italic/code/links.
function renderMarkdown(source) {
  const lines = String(source || "").replaceAll("\r\n", "\n").split("\n");
  const html = [];
  let index = 0;
  // Skip a leading Obsidian/Jekyll YAML frontmatter block (--- ... ---).
  if (lines[0]?.trim() === "---") {
    const closing = lines.findIndex((line, i) => i > 0 && line.trim() === "---");
    if (closing > 0 && closing <= 40) index = closing + 1;
  }
  while (index < lines.length) {
    const line = lines[index];
    if (/^\s*```/.test(line)) {
      const info = line.replace(/^\s*```/, "").trim().toLowerCase();
      const code = [];
      index += 1;
      while (index < lines.length && !/^\s*```/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1; // closing fence
      // ```chart fences carry a declarative spec rendered as inline SVG; a
      // malformed spec falls back to the plain code block, never a broken report.
      const chart = info === "chart" ? mdChartBlock(code.join("\n")) : null;
      html.push(chart ?? `<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }
    if (!line.trim()) {
      index += 1;
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = Math.min(heading[1].length, 4);
      html.push(`<h${level}>${mdInline(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      html.push("<hr>");
      index += 1;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const quote = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quote.push(mdInline(lines[index].replace(/^\s*>\s?/, "")));
        index += 1;
      }
      html.push(`<blockquote>${quote.join("<br>")}</blockquote>`);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows = [];
      while (index < lines.length && /^\s*\|.*\|\s*$/.test(lines[index])) {
        rows.push(lines[index]);
        index += 1;
      }
      html.push(mdTable(rows));
      continue;
    }
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      const list = mdListBlock(lines, index);
      html.push(list.html);
      index = list.next;
      continue;
    }
    const paragraph = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^\s*(#{1,6}\s|```|>|\||[-*+]\s|\d+[.)]\s)/.test(lines[index])
    ) {
      // Hard-wrapped source lines are soft breaks (join with a space);
      // a trailing double space is a Markdown hard break.
      const raw = lines[index];
      const text = mdInline(raw.trim());
      paragraph.push(/\S {2,}$/.test(raw) ? `${text}<br>` : text);
      index += 1;
    }
    if (paragraph.length) {
      html.push(`<p>${paragraph.join(" ")}</p>`);
    } else {
      // Line matched a block prefix but produced no paragraph content;
      // consume it to guarantee forward progress.
      html.push(`<p>${mdInline(lines[index].trim())}</p>`);
      index += 1;
    }
  }
  return html.join("\n");
}

// Consume a run of list lines starting at `start`, honoring indentation-based
// nesting (Obsidian: 2 spaces or a tab per level) and hard-wrapped item
// continuations. Returns rendered HTML plus the index after the run.
function mdListBlock(lines, start) {
  const bullet = /^(\s*)(?:([-*+])|\d+[.)])\s+(.*)$/;
  const items = []; // { indent, ordered, parts }
  let index = start;
  while (index < lines.length) {
    const match = lines[index].match(bullet);
    if (match) {
      const indent = match[1].replaceAll("\t", "  ").length;
      items.push({ indent, ordered: match[2] === undefined, parts: [match[3]] });
      index += 1;
      continue;
    }
    // Indented continuation lines belong to the item above (hard-wrapped bullets).
    if (/^\s+\S/.test(lines[index]) && !/^\s*(#{1,6}\s|```|>|\|)/.test(lines[index])) {
      items[items.length - 1].parts.push(lines[index].trim());
      index += 1;
      continue;
    }
    break;
  }
  let pos = 0;
  function level(indent) {
    const tag = items[pos].ordered ? "ol" : "ul";
    const rendered = [];
    while (pos < items.length && items[pos].indent >= indent) {
      if (items[pos].indent > indent) {
        // Deeper item: nest a sublist inside the previous <li>.
        const nested = level(items[pos].indent);
        if (rendered.length) {
          rendered[rendered.length - 1] = rendered[rendered.length - 1].replace(/<\/li>$/, `${nested}</li>`);
        } else {
          rendered.push(`<li>${nested}</li>`);
        }
        continue;
      }
      rendered.push(`<li>${mdInline(items[pos].parts.join(" "))}</li>`);
      pos += 1;
    }
    return `<${tag}>${rendered.join("")}</${tag}>`;
  }
  // Items dedented below the run's first bullet end its level() walk; start
  // a fresh list for each remaining run so no consumed bullet is dropped.
  const blocks = [];
  while (pos < items.length) blocks.push(level(items[pos].indent));
  return { html: blocks.join(""), next: index };
}

function mdTable(rows) {
  const parsed = rows.map((row) =>
    row
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => mdInline(cell.trim()))
  );
  let header = null;
  if (parsed.length >= 2 && /^[\s:|-]+$/.test(rows[1].trim())) {
    header = parsed[0];
    parsed.splice(0, 2);
  }
  const head = header
    ? `<thead><tr>${header.map((cell) => `<th>${cell}</th>`).join("")}</tr></thead>`
    : "";
  const body = parsed
    .map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
    .join("");
  // Wide tables scroll inside the reader instead of stretching the modal.
  return `<div class="table-scroll"><table>${head}<tbody>${body}</tbody></table></div>`;
}

// --- report charts ---------------------------------------------------------
// Declarative ```chart blocks: "type/title/unit/labels/series" key-value
// lines, values comma-separated, an optional "Name:" prefix per series.
// Escape-first like the rest of the renderer; returns null on any parse
// problem so the caller can fall back to a plain code block.
const CHART_SERIES_COLORS = ["var(--accent)", "var(--green)", "var(--red)", "var(--neutral)"];

function mdChartBlock(source) {
  const spec = { type: "line", title: "", unit: "", labels: [], series: [] };
  for (const raw of String(source).split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(/^([a-z]+)\s*:\s*(.*)$/i);
    if (!match) return null;
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (key === "type") {
      spec.type = value.toLowerCase();
    } else if (key === "title") {
      spec.title = value;
    } else if (key === "unit") {
      spec.unit = value;
    } else if (key === "labels") {
      spec.labels = value.split(",").map((item) => item.trim());
    } else if (key === "series") {
      const parsed = parseChartSeries(value);
      if (!parsed) return null;
      spec.series.push(parsed);
    } else {
      return null;
    }
  }
  const minPoints = spec.type === "bar" ? 1 : 2;
  if (
    !["line", "bar"].includes(spec.type) ||
    !spec.series.length ||
    spec.series.length > CHART_SERIES_COLORS.length ||
    (spec.type === "bar" && spec.series.length > 1) ||
    spec.series.some((series) => series.values.length < minPoints || series.values.length > 120)
  ) {
    return null;
  }
  return chartSvg(spec);
}

function parseChartSeries(value) {
  // "Name: 1, 2" names the series; the prefix only counts as a name when
  // the remainder still parses, so bare "1, 2" or "-0.5, 3" stay unnamed.
  const colon = value.indexOf(":");
  let name = "";
  let numbersRaw = value;
  if (colon !== -1) {
    const candidate = value.slice(colon + 1).trim();
    if (candidate && parseChartNumbers(candidate)) {
      name = value.slice(0, colon).trim();
      numbersRaw = candidate;
    }
  }
  const values = parseChartNumbers(numbersRaw);
  return values ? { name, values } : null;
}

function parseChartNumbers(raw) {
  // A trailing comma or doubled separator is a typo, not a zero point.
  const values = raw.split(",").map((item) => item.trim()).filter(Boolean).map(Number);
  return values.length && values.every(Number.isFinite) ? values : null;
}

function chartNumber(value) {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${trimZeros((value / 1e9).toFixed(2))}B`;
  if (abs >= 1e6) return `${trimZeros((value / 1e6).toFixed(2))}M`;
  if (abs >= 1e4) return `${trimZeros((value / 1e3).toFixed(1))}K`;
  return trimZeros(value.toFixed(2));
}

function trimZeros(text) {
  return text.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

function chartSvg(spec) {
  const count = Math.max(...spec.series.map((series) => series.values.length));
  const labels = Array.from({ length: count }, (_, index) => spec.labels[index] || "");
  const unitSuffix = spec.unit ? ` ${spec.unit}` : "";
  const format = (value) => `${chartNumber(value)}${unitSuffix}`;
  const series = spec.type === "bar"
    ? [{
        label: spec.series[0].name || spec.title || "Value",
        type: "bar",
        values: spec.series[0].values,
        className: "chart-bar",
        barClass: (value) => (value < 0 ? "negative" : "positive"),
        colorFor: (value) => (value < 0 ? "var(--red)" : "var(--green)"),
        color: "var(--green)",
      }]
    : spec.series.map((item, index) => ({
        label: item.name || `Series ${index + 1}`,
        type: "line",
        values: item.values,
        color: CHART_SERIES_COLORS[index],
        width: 2,
        endDot: true,
        className: "chart-line",
      }));
  const legend = spec.series.some((item) => item.name)
    ? `<div class="report-chart-legend">${series
        .map((item, index) => {
          const last = item.values[item.values.length - 1];
          // Bars are colored by sign, so the swatch matches the latest bar.
          const color = item.colorFor ? item.colorFor(last) : item.color;
          return `<span><i class="viz-swatch viz-swatch-${item.type}" style="--swatch:${color}"></i>${escapeHtml(item.label)} ${escapeHtml(format(last))}</span>`;
        })
        .join("")}</div>`
    : "";
  const caption = spec.title ? `<figcaption>${escapeHtml(spec.title)}</figcaption>` : "";
  const chart = chartMarkup(
    {
      x: labels,
      series,
      y: { format },
      height: "220px",
      tooltipTitle: (index) => labels[index] || `Point ${index + 1}`,
    },
    { label: spec.title || "Report chart" },
  );
  return `<figure class="report-chart">${caption}${chart}${legend}</figure>`;
}

function mdInline(text) {
  let out = escapeHtml(text);
  // Obsidian wiki-links/embeds -> plain text; [[Target|Alias]] keeps the alias.
  out = out.replace(/!?\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2");
  out = out.replace(/!?\[\[([^\]]+)\]\]/g, "$1");
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  out = out.replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  // Hash-only links ([Mon](#report=12)) stay in-app: the report reader
  // intercepts anchors carrying a report id and navigates without a reload.
  out = out.replace(/\[([^\]]+)\]\((#[^)\s]+)\)/g, '<a href="$2">$1</a>');
  // Bare URLs (agents cite sources as "Name (https://...)") become links
  // too. Split around anchors/code the passes above produced so hrefs and
  // code spans are never re-linkified. Parens and trailing punctuation stay
  // outside the link; text is already escaped, so &amp; in queries is safe.
  out = out
    .split(/(<a [^>]*>.*?<\/a>|<code>.*?<\/code>)/g)
    .map((part) =>
      part.startsWith("<a ") || part.startsWith("<code>")
        ? part
        : part.replace(
            /https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"]/g,
            (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
          )
    )
    .join("");
  return out;
}

async function fetchNews() {
  const seq = ++newsFetchSeq;
  try {
    const response = await fetch("/api/news");
    if (!response.ok) throw new Error("news_failed");
    const payload = await response.json();
    // A slower poll must never overwrite fresher news (a WS frame bumps
    // newsFetchApplied, so stale in-flight polls drop here).
    if (seq <= newsFetchApplied) return;
    newsFetchApplied = seq;
    renderNews(payload);
  } catch (error) {
    if (seq <= newsFetchApplied) return;
    if (!latestNews) {
      newsList.innerHTML = '<div class="empty-state">News feed unavailable</div>';
    }
  }
}

function renderNews(payload) {
  const items = payload?.items || [];
  latestNews = payload;
  if (payload?.map) {
    newsMapData = payload.map;
    newsMapFetchApplied = newsMapFetchSeq;
    renderNewsMap();
  }
  const updated = payload?.updated_at ? new Date(payload.updated_at) : null;
  const updatedText = updated && !Number.isNaN(updated.getTime()) ? formatClock(updated) : "";
  const stale = Boolean(payload?.is_stale);
  newsStatus.textContent = [updatedText, stale ? "STALE" : ""].filter(Boolean).join(" · ");
  newsStatus.classList.toggle("stale", stale);
  const failedChannels = Array.isArray(payload?.failed_channels) ? payload.failed_channels : [];
  newsStatus.title = failedChannels.length
    ? `Unavailable: ${failedChannels.map((channel) => `@${channel}`).join(", ")}`
    : "";
  const renderKey = newsRenderKey(payload);
  if (renderKey === lastNewsRenderKey) {
    updateNewsAges();
    knownNewsIds = new Set(items.map((item) => item.id));
    return;
  }
  lastNewsRenderKey = renderKey;
  renderNewsChannels(payload);
  renderNewsControls();
  syncNewsView();
  if (newsView === "map") {
    knownNewsIds = new Set(items.map((item) => item.id));
    return;
  }
  if (!items.length) {
    newsResultCount.textContent = "0";
    newsList.innerHTML = '<div class="empty-state">No posts yet</div>';
    knownNewsIds = new Set();
    return;
  }
  const unmuted = items.filter((item) => !mutedNewsChannels.has(item.channel));
  const deduplicated = deduplicateNewsItems(unmuted);
  const visible = deduplicated.filter(newsMatchesActiveFilter);
  newsResultCount.textContent = `${visible.length}/${items.length}`;
  if (!visible.length) {
    const channels = payload?.channels || [];
    const allMuted = channels.length > 0 && channels.every((ch) => mutedNewsChannels.has(ch));
    const filtered = newsFilter !== "all" || newsSearchQuery;
    newsList.innerHTML = `<div class="empty-state">${
      allMuted
        ? "All channels muted"
        : filtered
          ? "No matching news"
          : "No recent posts from unmuted channels"
    }</div>`;
  } else {
    const seenBefore = knownNewsIds.size > 0;
    // New posts prepend above the reading position; anchor the first visible
    // row so an update never swaps the article under the reader.
    const anchor = newsScrollAnchor();
    if (!prependNewsItems(visible, seenBefore)) {
      newsList.innerHTML = visible.map((item) => newsItemMarkup(item, seenBefore)).join("");
    }
    restoreNewsScrollAnchor(anchor);
  }
  // Track ALL ids (muted, filtered, and deduplicated included) so changing a
  // view never fakes a "new" flash.
  knownNewsIds = new Set(items.map((item) => item.id));
}

// Busy feeds used to rebuild the WHOLE drawer DOM for one new headline. When
// the update is purely "new items on top of the same surviving tail", prepend
// only the unseen rows and trim server-window evictions off the bottom; any
// other shape (edits, reorders, filter flips) falls back to the full rebuild.
function prependNewsItems(visible, seenBefore) {
  const rendered = Array.from(newsList.children);
  if (!rendered.length || !rendered.every((node) => node.classList.contains("news-item"))) {
    return false;
  }
  const firstRenderedId = rendered[0].dataset.newsId || "";
  const offset = visible.findIndex((item) => String(item.id) === firstRenderedId);
  if (offset < 0) return false;
  const tail = visible.slice(offset);
  if (tail.length > rendered.length) return false;
  for (let index = 0; index < tail.length; index += 1) {
    const node = rendered[index];
    if (node.dataset.newsId !== String(tail[index].id)) return false;
    // Telegram edits keep the id but change the text: a stale row must force
    // the full rebuild (the render key already changed to get us here).
    if (node.querySelector("p")?.textContent !== String(tail[index].text ?? "")) return false;
  }
  for (let index = rendered.length - 1; index >= tail.length; index -= 1) {
    rendered[index].remove();
  }
  if (offset > 0) {
    newsList.insertAdjacentHTML(
      "afterbegin",
      visible
        .slice(0, offset)
        .map((item) => newsItemMarkup(item, seenBefore))
        .join(""),
    );
  }
  return true;
}

function newsRenderKey(payload) {
  const items = payload?.items || [];
  const channels = payload?.channels || [];
  let hash = 2166136261;
  const include = (value) => {
    const text = String(value ?? "");
    hash = Math.imul(hash ^ text.length, 16777619);
    for (let index = 0; index < text.length; index += 1) {
      hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
    }
  };
  include(items.length);
  items.forEach((item) => {
    include(item.id);
    include(item.channel);
    include(item.channel_title);
    include(item.timestamp);
    include(item.link);
    include(item.text);
  });
  include(channels.length);
  channels.forEach(include);
  [...mutedNewsChannels].sort().forEach(include);
  include(newsFilter);
  include(newsSearchQuery);
  include(focusedSymbol);
  return String(hash >>> 0);
}

function renderNewsControls() {
  newsFilters.querySelectorAll("button[data-news-filter]").forEach((button) => {
    const filter = button.dataset.newsFilter || "all";
    const active = filter === newsFilter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
    if (filter === "focus") {
      button.disabled = !focusedSymbol;
      button.title = focusedSymbol ? `News mentioning ${focusedSymbol}` : "Open an asset to set focus";
    }
  });
}

function newsMatchesActiveFilter(item) {
  const searchable = `${item.channel_title || item.channel || ""} ${item.text || ""}`.toLowerCase();
  if (newsSearchQuery && !searchable.includes(newsSearchQuery)) return false;
  if (newsFilter === "macro") return newsIsMacro(item);
  if (newsFilter === "universe") return newsMentionsAny(item, newsUniverseSymbols());
  if (newsFilter === "focus") return newsMentionsAny(item, symbolAliases(focusedSymbol));
  return true;
}

const NEWS_MACRO_PATTERN =
  /\b(?:fed|fomc|central bank|ecb|boj|boe|rates?|yield|treasur|inflation|cpi|ppi|payroll|jobs report|unemployment|gdp|pmi|dollar|dxy|tariff|sanction|crude|oil|gold)\b/i;

function newsIsMacro(item) {
  return NEWS_MACRO_PATTERN.test(`${item.channel_title || item.channel || ""} ${item.text || ""}`);
}

function newsUniverseSymbols() {
  const symbols = new Set();
  for (const group of latestData?.groups || []) {
    for (const asset of group.assets || []) {
      symbolAliases(asset.symbol).forEach((symbol) => symbols.add(symbol));
    }
  }
  for (const item of latestData?.crypto_tape || []) {
    symbolAliases(item.symbol).forEach((symbol) => symbols.add(symbol));
  }
  return symbols;
}

function symbolAliases(symbol) {
  const value = String(symbol || "").toUpperCase().replace(/^\^/, "");
  if (!value) return new Set();
  const aliases = new Set([value]);
  const root = value.split(/[=.-]/, 1)[0];
  if (root.length > 1) aliases.add(root);
  return aliases;
}

function newsMentionsAny(item, symbols) {
  if (!symbols.size) return false;
  const tokens = String(item.text || "").match(/\$?\^?[A-Z][A-Z0-9.=-]{1,14}/g) || [];
  return tokens.some((token) => symbols.has(token.replace(/^\$?\^/, "")));
}

function deduplicateNewsItems(items) {
  const kept = [];
  const fingerprints = [];
  for (const item of items) {
    const normalized = normalizeNewsText(item.text);
    const words = new Set(normalized.split(" ").filter((word) => word.length > 2));
    const stamp = Date.parse(item.timestamp || "");
    const duplicate = fingerprints.some((prior) => {
      if (
        !Number.isNaN(stamp) &&
        !Number.isNaN(prior.stamp) &&
        Math.abs(stamp - prior.stamp) > 12 * 3600 * 1000
      ) {
        return false;
      }
      if (normalized && normalized === prior.normalized) return true;
      if (words.size < 7 || prior.words.size < 7) return false;
      let overlap = 0;
      words.forEach((word) => {
        if (prior.words.has(word)) overlap += 1;
      });
      return overlap / Math.max(words.size, prior.words.size) >= 0.94;
    });
    if (duplicate) continue;
    kept.push(item);
    fingerprints.push({ normalized, words, stamp });
  }
  return kept;
}

function normalizeNewsText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(?:breaking|update|just in|alert)\b/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}


function updateNewsAges() {
  newsList.querySelectorAll("time[data-news-timestamp]").forEach((element) => {
    element.textContent = newsAge(element.dataset.newsTimestamp || "");
  });
}

function newsScrollAnchor() {
  if (newsList.scrollTop <= 0) return null; // pinned to top: stay on newest
  const listTop = newsList.getBoundingClientRect().top;
  for (const item of newsList.querySelectorAll(".news-item[data-news-id]")) {
    const offset = item.getBoundingClientRect().top - listTop;
    if (offset + item.getBoundingClientRect().height > 0) {
      return { id: item.dataset.newsId, offset };
    }
  }
  return null;
}

function restoreNewsScrollAnchor(anchor) {
  if (!anchor) return;
  const item = newsList.querySelector(`.news-item[data-news-id="${cssEscape(anchor.id)}"]`);
  if (!item) return; // item evicted from the feed window; keep raw offset
  const listTop = newsList.getBoundingClientRect().top;
  newsList.scrollTop += item.getBoundingClientRect().top - listTop - anchor.offset;
}

function renderNewsChannels(payload) {
  const channels = payload?.channels || [];
  if (!channels.length) {
    newsChannelsBar.innerHTML = "";
    return;
  }
  const titles = new Map((payload?.items || []).map((item) => [item.channel, item.channel_title]));
  newsChannelsBar.innerHTML = channels
    .map((channel) => {
      const muted = mutedNewsChannels.has(channel);
      const label = titles.get(channel) || channel;
      return `<button type="button" class="news-channel-chip${muted ? " muted" : ""}"
        data-channel="${escapeHtml(channel)}" aria-pressed="${muted ? "false" : "true"}"
        title="${muted ? "Unmute" : "Mute"} @${escapeHtml(channel)}">${escapeHtml(label)}</button>`;
    })
    .join("");
}

async function fetchNewsMap() {
  const seq = ++newsMapFetchSeq;
  try {
    const response = await fetch("/api/news/map");
    if (!response.ok) throw new Error("news_map_failed");
    const payload = await response.json();
    if (seq <= newsMapFetchApplied) return;
    newsMapFetchApplied = seq;
    newsMapData = payload;
    renderNewsMap();
  } catch (error) {
    if (seq <= newsMapFetchApplied || newsMapData) return;
    newsMap.innerHTML = '<div class="empty-state">Semantic map unavailable</div>';
  }
}

function selectNewsView(view) {
  newsView = view === "map" ? "map" : "list";
  newsViewTabs.querySelectorAll("button[data-news-view]").forEach((button) => {
    const active = button.dataset.newsView === newsView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  syncNewsView();
  if (newsView === "map" && !newsMapData) fetchNewsMap();
}

function syncNewsView() {
  const mapActive = newsView === "map";
  newsMapModal.hidden = !mapActive;
  if (mapActive) {
    document.body.classList.add("news-map-open");
    renderNewsMap();
    if (!newsMapModal.classList.contains("open")) openDialog(newsMapModal, newsMapClose);
  } else {
    closeDialog(newsMapModal);
    document.body.classList.remove("news-map-open");
    renderNewsClusterPanel(null);
  }
}

function renderNewsMap() {
  if (newsView !== "map" || !newsMap) return;
  const clusters = newsMapData?.clusters || [];
  if (!clusters.length) {
    newsMap.innerHTML = '<div class="empty-state">No semantic clusters yet</div>';
    renderNewsClusterPanel(null);
    return;
  }
  const visible = clusters
    .filter((cluster) => {
      const channels = newsClusterChannels(cluster);
      return channels.length && !channels.every((channel) => mutedNewsChannels.has(channel));
    })
    .slice(0, 80);
  const rect = newsMap.getBoundingClientRect();
  const width = Math.max(rect.width, 300);
  const height = Math.max(rect.height, 420);
  const tiles = layoutNewsTiles(visible, 0, 0, width, height);
  newsMap.innerHTML = tiles.map((tile) => newsMapTileMarkup(tile)).join("");
  const activeVisible = visible.some(
    (cluster) => String(cluster.id) === String(activeNewsClusterId)
  );
  renderNewsClusterPanel(activeVisible ? activeNewsClusterId : null);
}

function newsClusterAreaWeight(cluster) {
  return Math.log1p(Math.max(Number(cluster.count) || 0, 1));
}

function layoutNewsTiles(clusters, x, y, width, height) {
  if (!clusters.length) return [];
  if (clusters.length === 1) return [{ cluster: clusters[0], x, y, width, height }];
  const total = clusters.reduce((sum, cluster) => sum + newsClusterAreaWeight(cluster), 0);
  let midpoint = clusters.length - 1;
  let bestDifference = Number.POSITIVE_INFINITY;
  let leftTotal = 0;
  let bestLeftTotal = 0;
  for (let index = 0; index < clusters.length - 1; index += 1) {
    leftTotal += newsClusterAreaWeight(clusters[index]);
    const difference = Math.abs(total - leftTotal * 2);
    if (difference < bestDifference) {
      bestDifference = difference;
      midpoint = index + 1;
      bestLeftTotal = leftTotal;
    }
  }
  const left = clusters.slice(0, midpoint);
  const right = clusters.slice(midpoint);
  const share = bestLeftTotal / Math.max(total, 1);
  if (width >= height) {
    const leftWidth = Math.max(width * share, 1);
    return [
      ...layoutNewsTiles(left, x, y, leftWidth, height),
      ...layoutNewsTiles(right, x + leftWidth, y, width - leftWidth, height),
    ];
  }
  const topHeight = Math.max(height * share, 1);
  return [
    ...layoutNewsTiles(left, x, y, width, topHeight),
    ...layoutNewsTiles(right, x, y + topHeight, width, height - topHeight),
  ];
}

function newsMapTileMarkup(tile) {
  const cluster = tile.cluster;
  const latest = Date.parse(cluster.latest_seen || "") || 0;
  const ageHours = Math.max(0, (Date.now() - latest) / 3600000);
  const freshness = Math.max(8, Math.min(30, 30 - ageHours));
  const tone = Number.parseInt(String(cluster.id).slice(0, 2), 16) % 8;
  const active = String(cluster.id) === String(activeNewsClusterId);
  const classes = [
    "news-map-tile",
    `tone-${Number.isFinite(tone) ? tone : 0}`,
    tile.width < 95 || tile.height < 54 ? "small" : "",
    tile.width < 65 || tile.height < 38 ? "tiny" : "",
    active ? "active" : "",
  ].filter(Boolean).join(" ");
  const sample = cluster.sample || "";
  return `<button type="button" class="${classes}" data-cluster-id="${escapeHtml(String(cluster.id))}"
    style="left:${tile.x.toFixed(1)}px;top:${tile.y.toFixed(1)}px;width:${tile.width.toFixed(1)}px;height:${tile.height.toFixed(1)}px;--news-freshness:${freshness.toFixed(1)}%"
    title="${escapeHtml(sample)}" aria-pressed="${active}">
    <strong>${escapeHtml(cluster.label)}</strong>
    <span>${cluster.count} ${cluster.count === 1 ? "story" : "stories"} · ${cluster.channels} source${cluster.channels === 1 ? "" : "s"}</span>
  </button>`;
}

function selectNewsCluster(clusterId) {
  activeNewsClusterId = clusterId || null;
  renderNewsMap();
}

function renderNewsClusterPanel(clusterId) {
  const clusters = newsMapData?.clusters || [];
  const cluster = clusters.find((entry) => String(entry.id) === String(clusterId));
  if (!cluster) {
    newsClusterPanel.hidden = true;
    newsClusterItems.innerHTML = "";
    return;
  }
  const items = new Map((latestNews?.items || []).map((item) => [item.id, item]));
  const selected = cluster.item_ids.map((id) => items.get(id)).filter(Boolean);
  newsClusterTitle.textContent = cluster.label;
  newsClusterItems.innerHTML = selected.map((item) => newsMapStoryMarkup(item)).join("");
  newsClusterPanel.hidden = false;
}

function newsMapStoryMarkup(item) {
  const safeLink = /^https?:\/\//i.test(item.link || "") ? item.link : "#";
  return `<a class="news-map-story" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer">
    <header><span>${escapeHtml(item.channel_title || item.channel || "")}</span><time>${escapeHtml(newsAge(item.timestamp))}</time></header>
    <p>${escapeHtml(item.text || "")}</p>
  </a>`;
}

function newsClusterChannels(cluster) {
  const items = new Map((latestNews?.items || []).map((item) => [item.id, item]));
  return (cluster.item_ids || [])
    .map((id) => items.get(id)?.channel)
    .filter(Boolean);
}

function newsWidthBounds() {
  const max = Math.round(window.innerWidth * NEWS_WIDTH_MAX_RATIO);
  const min = Math.min(NEWS_WIDTH_MIN, max);
  return { min, max: Math.max(min, max) };
}

function applyNewsWidth(width, { persist = true } = {}) {
  const { min, max } = newsWidthBounds();
  const clamped = Math.max(min, Math.min(max, Math.round(width)));
  newsPanel.style.setProperty("--news-panel-width", `${clamped}px`);
  if (persist) {
    try {
      localStorage.setItem(NEWS_WIDTH_KEY, String(clamped));
    } catch (error) {
      // Private browsing: width resets on reload, resize still works live.
    }
  }
}

function loadNewsWidth() {
  try {
    const stored = Number(localStorage.getItem(NEWS_WIDTH_KEY));
    if (Number.isFinite(stored) && stored > 0) applyNewsWidth(stored, { persist: false });
  } catch (error) {
    // Storage unavailable: keep the default width.
  }
}

function beginNewsResize(pointerId) {
  newsResizing = true;
  newsResizePointerId = pointerId;
  newsResizeHandle.classList.add("dragging");
  document.body.classList.add("news-resizing");
}

function endNewsResize() {
  newsResizing = false;
  newsResizePointerId = null;
  newsResizeHandle.classList.remove("dragging");
  document.body.classList.remove("news-resizing");
}


function newsItemMarkup(item, seenBefore) {
  const fresh = seenBefore && !knownNewsIds.has(item.id);
  // Scraped links are untrusted: only http(s) may reach an href (blocks
  // javascript: and friends).
  const safeLink = /^https?:\/\//i.test(item.link || "") ? item.link : "#";
  return `<a class="news-item${fresh ? " news-new" : ""}" data-news-id="${escapeHtml(item.id)}" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener">
    <div class="news-meta">
      <strong>${escapeHtml(item.channel_title || item.channel)}</strong>
      <time data-news-timestamp="${escapeHtml(item.timestamp)}" title="${escapeHtml(item.timestamp)}">${escapeHtml(newsAge(item.timestamp))}</time>
    </div>
    <p>${escapeHtml(item.text)}</p>
  </a>`;
}

function newsAge(timestamp) {
  const stamp = Date.parse(timestamp || "");
  if (Number.isNaN(stamp)) return "";
  const seconds = Math.max(0, (Date.now() - stamp) / 1000);
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

async function fetchCryptoEtfFlows() {
  const seq = ++cryptoEtfFlowsFetchSeq;
  try {
    const response = await fetch("/api/crypto-etf-flows");
    if (!response.ok) throw new Error("crypto_etf_flows_failed");
    const payload = await response.json();
    // A slower response must never overwrite a fresher one.
    if (seq <= cryptoEtfFlowsFetchApplied) return;
    cryptoEtfFlowsFetchApplied = seq;
    latestCryptoEtfFlows = payload;
  } catch (error) {
    if (seq <= cryptoEtfFlowsFetchApplied) return;
    // Keep the last good payload: a transient fetch error must not blank
    // panels that already show flows.
    if (!latestCryptoEtfFlows || latestCryptoEtfFlows.status !== "ok") {
      latestCryptoEtfFlows = {
        status: "unavailable",
        source: "farside",
        error: "crypto_etf_flows_failed",
        assets: [],
      };
    }
  }
  if (latestData?.overview) {
    renderDailyBoard(latestData.overview, latestCryptoEtfFlows);
    updateHeader(latestData.overview);
  }
}

async function fetchKeyDates() {
  const seq = ++keyDatesFetchSeq;
  try {
    const response = await fetch("/api/key-dates?days=90");
    if (!response.ok) throw new Error("key_dates_failed");
    const payload = await response.json();
    // A slower response must never overwrite a fresher one.
    if (seq <= keyDatesFetchApplied) return;
    keyDatesFetchApplied = seq;
    applyKeyDates(payload);
  } catch (error) {
    if (seq <= keyDatesFetchApplied) return;
    // Keep the last good payload: a transient fetch error must not blank
    // a calendar that already renders events.
    if (!latestKeyDates || latestKeyDates.error) {
      applyKeyDates({ key_dates: [], as_of: "", error: "key_dates_failed" });
    }
  }
}

// Store a key-dates payload and repaint the daily board — the single apply
// path shared by the HTTP poll and the WS "key_dates" push.
function applyKeyDates(payload) {
  latestKeyDates = payload;
  renderCatalystStrip(payload);
}

// HOT window shared with the backend enrichment: from 2 minutes before the
// scheduled print until 45 minutes after, while the actual has not landed.
function hasHotKeyDate() {
  const items = Array.isArray(latestKeyDates?.key_dates) ? latestKeyDates.key_dates : [];
  const now = Date.now();
  return items.some((item) => {
    const release = item.release;
    if (!release || release.actual != null) return false;
    const at = Date.parse(release.time_utc || "");
    if (Number.isNaN(at)) return false;
    return now >= at - 120000 && now <= at + 2700000;
  });
}

async function fetchSnapshots() {
  const seq = ++snapshotsFetchSeq;
  try {
    const response = await fetch("/api/snapshots?days=30");
    if (!response.ok) throw new Error("snapshots_failed");
    const payload = await response.json();
    // A slower response must never overwrite a fresher one.
    if (seq <= snapshotsFetchApplied) return;
    snapshotsFetchApplied = seq;
    latestSnapshots = Array.isArray(payload.snapshots) ? payload.snapshots : [];
    snapshotRevision += 1;
  } catch (error) {
    if (seq <= snapshotsFetchApplied) return;
    latestSnapshots = latestSnapshots || [];
  }
  if (latestData?.overview) renderDailyBoard(latestData.overview, latestCryptoEtfFlows);
}

async function fetchFringe() {
  const seq = ++fringeFetchSeq;
  try {
    const response = await fetch("/api/fringe");
    if (!response.ok) throw new Error("fringe_failed");
    const payload = await response.json();
    // A slower response must never overwrite a fresher one.
    if (seq <= fringeFetchApplied) return;
    fringeFetchApplied = seq;
    latestFringe = payload;
    fringeRevision += 1;
    if (latestData?.overview) renderDailyBoard(latestData.overview, latestCryptoEtfFlows);
    renderFringeView();
  } catch (error) {
    // Keep the last good book: a transient fetch error must not blank a
    // panel that already renders ideas, and while nothing ever loaded the
    // panel simply stays hidden — the rest of the board is untouched.
  }
}

// --- Macro tape ------------------------------------------------------------
// VIX / DXY / US10Y / SOFR context strip. Quote symbols are polled alongside
// watchlists; SOFR arrives from the official New York Fed release service.
function renderMacroStrip(items) {
  if (!macroStrip) return;
  if (!Array.isArray(items) || !items.length) {
    macroStrip.hidden = true;
    return;
  }
  macroStrip.innerHTML = items.map((item) => macroItem(item, macroFlashClass(item))).join("");
  macroStrip.hidden = false;
}

// The macro strip is innerHTML-swapped each poll, so a flash class on the
// fresh node replays the CSS animation exactly when the value moved.
const prevMacroLasts = new Map();

function macroFlashClass(item) {
  const key = item.label || "";
  const previous = prevMacroLasts.get(key);
  const current = typeof item.last === "number" ? item.last : null;
  if (current !== null) prevMacroLasts.set(key, current);
  if (typeof previous !== "number" || current === null || current === previous) return "";
  return current > previous ? " flash-up" : " flash-down";
}

function macroItem(item, flashClass = "") {
  const isYield = item.unit === "yield";
  const value =
    typeof item.last === "number"
      ? isYield
        ? `${item.last.toFixed(2)}%`
        : formatPrice(item.last)
      : "--";
  const change = isYield
    ? typeof item.change_abs === "number"
      ? `${formatSigned(item.change_abs * 100)}bp`
      : "--"
    : formatSignedPct(item.change_pct);
  // VIX up is risk-off: flip the tone so red means rising volatility.
  let tone = changeClass(isYield ? item.change_abs : item.change_pct);
  if (item.invert_tone) {
    tone =
      tone === "change-positive"
        ? "change-negative"
        : tone === "change-negative"
          ? "change-positive"
          : tone;
  }
  const title = isYield ? `${item.label} yield · 1D change in bp` : `${item.label} · 1D change`;
  return `<span class="macro-item${item.is_stale ? " stale" : ""}${flashClass}" title="${escapeHtml(title)}"><label>${escapeHtml(item.label)}</label><strong>${escapeHtml(value)}</strong><em class="${tone}">${escapeHtml(change)}</em></span>`;
}

function updateHeader(overview) {
  if (!overview) return;
  const universe = overview.universe || {};
  const asOf = new Date(overview.as_of);
  const date = Number.isNaN(asOf.getTime()) ? "--" : formatLocalDate(asOf);
  const time = Number.isNaN(asOf.getTime()) ? "--" : formatClock(asOf);
  boardMeta.textContent = `${date} · ${universe.total || 0} names · universe v2`;
  const freshness = quoteFreshness(latestData, dataIsCached);
  const quoteTime = freshness.timestamp ? formatClock(new Date(freshness.timestamp)) : "--";
  liveFreshness.textContent = `${freshness.label} · Updated ${quoteTime}`;
  liveBadge.dataset.freshness = freshness.state;
  const usSession = sessionState("us");
  // QW5: the SYSTEM telemetry line left the permanent header. Its content
  // rides on the LIVE pill as a native title and a click popover; the strip
  // itself only surfaces while connecting or on error.
  const telemetry = [
    ["Quotes", freshness.label],
    freshness.affected?.length
      ? [
          "Stale / missing",
          freshness.affected.slice(0, 6).join(", ") +
            (freshness.affected.length > 6 ? ` +${freshness.affected.length - 6}` : ""),
        ]
      : null,
    ["Transport", feedMode === "ws" ? "WebSocket connected" : "HTTP polling"],
    usSession ? ["US session", SESSION_STATE_COPY[usSession.state]] : null,
    ["Quoted", `${universe.quoted || 0}/${universe.total || 0}`],
    ["History", `${universe.history_count || 0}/${universe.total || 0}`],
    ["Flows", flowStatusLabel(latestCryptoEtfFlows).toLowerCase()],
    ["Quote updated", quoteTime],
    ["Board computed", time],
  ].filter(Boolean);
  statusCopy.textContent = telemetry.map(([label, value]) => `${label} ${value}`).join(" · ");
  if (liveBadge) {
    liveBadge.title = telemetry.map(([label, value]) => `${label}: ${value}`).join("\n");
  }
  if (telemetryPop) {
    telemetryPop.innerHTML = telemetry
      .map(([label, value]) => `<div class="telemetry-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`)
      .join("");
  }
}

let lastDailyRenderKey = "";
// First data paint gets a one-time staggered rise-in; every later reconcile
// must stay motionless so 10s refreshes never pulse the board.
let dailyBoardBooted = false;
// Per-chunk HTML cache for reconcileDailyPanels: only top-level chunks
// whose markup actually changed get replaced. The old full innerHTML swap
// rebuilt every DOM node on each ~10s overview refresh, which killed
// in-flight scroll momentum (worst when scrolling up through the board)
// and reset inner scrollers.
let dailyPanelHtml = new Map();

function renderDailyBoard(overview, cryptoEtfFlows) {
  if (!overview) {
    dailyBoard.innerHTML = '<div class="empty-state">Market read unavailable</div>';
    lastDailyRenderKey = "";
    dailyPanelHtml = new Map();
    return;
  }
  // The overview timestamp and flow revision are supplied by their producers;
  // snapshotRevision also invalidates same-date snapshot corrections.
  // as_of advances every quote tick; minute granularity keeps the Daily
  // panels from re-laying out every 10s when only sub-minute noise moved.
  const renderKey = [
    String(overview.as_of || "").slice(0, 16),
    cryptoEtfFlows?.status || "",
    cryptoEtfFlows?.updated_at || "",
    snapshotRevision,
    fringeRevision,
  ].join("|");
  if (renderKey === lastDailyRenderKey) return;
  lastDailyRenderKey = renderKey;

  const prevScores = previousThemeScores();

  const regime = overview.regime || {};
  const universe = overview.universe || {};
  const benchmarks = overview.benchmarks || [];
  const themes = overview.themes || [];
  const rotation = overview.rotation || {};
  const movers = themes
    .filter((theme) => typeof theme.acceleration === "number")
    .sort((a, b) => Math.abs(b.acceleration || 0) - Math.abs(a.acceleration || 0))
    .slice(0, 8);
  const asOf = new Date(overview.as_of);
  const asOfLabel = Number.isNaN(asOf.getTime()) ? "" : `As of ${formatLocalDate(asOf)}`;

  const chunks = [
    ["regime", `<section class="analytics-panel regime-strip">
      <div class="regime-call">
        <div class="regime-call-label">
          <span>Regime read<button type="button" class="help-tip" aria-label="What is the regime read?" data-tip="The market's overall mood, read from the whole watchlist. RISK-ON = most names rising, RISK-OFF = most falling, MIXED = no clear side. BROAD means most stocks join the move; NARROW means only a few drive it. The small numbers show the share of names trading above their 50- and 200-day average prices — a health check of the trend."><span class="help-tip-mark" aria-hidden="true">?</span></button></span>
          <em>${escapeHtml(asOfLabel)}</em>
        </div>
        <strong class="regime-call-value tone-${classToken(regime.tone)}">${escapeHtml(regime.label || "--")}</strong>
        <span class="regime-call-detail"><b>${escapeHtml(formatPlainPct(universe.above_50dma_pct))}</b> above 50DMA · <b>${escapeHtml(formatPlainPct(universe.above_200dma_pct))}</b> above 200DMA</span>
      </div>
      <div class="regime-facts">
        ${regimeFactVix(regime.vix)}
        ${regimeFactTheme("Dominant", regime.dominant)}
        ${regimeFactTheme("Emerging", regime.emerging)}
        ${regimeFactTheme("Fading", regime.fading)}
        ${regimeFactPair("New highs / lows", universe.highs_20d, universe.lows_20d, `52W ↑${formatInteger(universe.highs_52w)} ↓${formatInteger(universe.lows_52w)}`)}
        ${regimeFactPair("Up 3% / down 3%", universe.up_3pct, universe.down_3pct, `${formatInteger(universe.advancers)} adv · ${formatInteger(universe.decliners)} dec`)}
      </div>
    </section>`],

    ["benchmarks", `<div class="analytics-grid triple">
      <section class="analytics-panel">
        ${panelHeading(
          "Benchmarks",
          "1D / 5D return · trend · stretch",
          "The big reference ETFs (S&P 500, Nasdaq, semis, bonds, gold, oil). 1D/5D = return over one/five days. >50DMA = how far price sits from its 50-day average — above zero means uptrend. ATR ext = distance from the 20-day average measured in units of typical daily movement; beyond ±2 the move is stretched and often due for a pause."
        )}
        ${benchmarkTable(benchmarks)}
      </section>

      <section class="analytics-panel">
        ${panelHeading(
          "Breadth",
          `${universe.history_count || 0} names with history`,
          "How many of the tracked names take part in the move — one strong stock can mask a weak market. % > 20/50/200DMA = share of names above their short/medium/long-term average price. New 20-day highs/lows and ±3% movers show how forceful today is. Healthy rallies have broad participation."
        )}
        <div class="breadth-grid">
          ${breadthRow("% > 20DMA", formatPlainPct(universe.above_20dma_pct))}
          ${breadthRow("% > 50DMA", formatPlainPct(universe.above_50dma_pct))}
          ${breadthRow("% > 200DMA", formatPlainPct(universe.above_200dma_pct))}
          ${breadthTrendRow()}
          ${breadthRow("Total names", formatInteger(universe.total))}
          ${breadthRow("New 20D highs", formatInteger(universe.highs_20d), "positive")}
          ${breadthRow("New 20D lows", formatInteger(universe.lows_20d), "negative")}
          ${breadthRow("Up 3%+", formatInteger(universe.up_3pct), "positive")}
          ${breadthRow("Down 3%+", formatInteger(universe.down_3pct), "negative")}
        </div>
      </section>

      ${cryptoBreadthPanel(overview.crypto_breadth)}
    </div>`],

    ["sofr", sofrSection(overview.sofr)],

    ["themes", `<div class="analytics-grid equal">
      <section class="analytics-panel">
        ${panelHeading(
          "Dominant Themes",
          `Top ${Math.min(8, themes.length)} of ${themes.length} by score`,

          "Each watchlist sector scored 0-100: today's move and the 5-day move carry most weight, plus how many members are rising and in uptrends. \u0394 = score change vs yesterday. Labels: \u226575 DOMINANT, \u226562 STRONG, \u226552 EMERGING, \u226545 NEUTRAL, below that DETERIORATING / FADING."
        )}
        ${themeTable(themes.slice(0, 8), "score", prevScores)}
      </section>
      <section class="analytics-panel">
        ${panelHeading(
          "Momentum Shifts",
          "Largest \u0394 pace today",
          "Which sectors are speeding up or slowing down right now. \u0394 pace = today's move minus the average daily move of the last five days, in %-points. Positive = accelerating beyond its recent trend; negative = losing steam even if still up on the week."
        )}
        ${themeTable(movers, "momentum")}
      </section>
    </div>`],

    ["flows", `<section class="analytics-panel">
      ${panelHeading(
        "Crypto ETF Flows",
        cryptoEtfFlowNote(cryptoEtfFlows),
        "Daily net money moving into (+) or out of (\u2212) the US spot Bitcoin, Ether and Solana ETFs, from Farside data. Inflows mean investors are buying ETF shares and the funds must buy the coins. 5D/10D = flows summed over the last 5 and 10 trading days."
      )}
      ${cryptoEtfFlowPanel(cryptoEtfFlows)}
    </section>`],

    // Key dates live in the sticky catalyst rail (QW6); no Daily panel.
    ["fringe", fringeSection(latestFringe)],

    ["rotation", `<section class="analytics-panel">
      ${panelHeading(
        "Theme Rotation",
        "1D move versus 5D daily pace",
        "Money rotating between sectors. Climbers trade faster than their own 5-day pace today - attention is arriving; fallers trade slower - attention is leaving. Pace is in %-points per day, so it spots turns earlier than raw returns."
      )}
      <div class="rotation-grid">
        ${rotationColumn("↑ Climbers", rotation.climbers || [])}
        ${rotationColumn("↓ Fallers", rotation.fallers || [])}
      </div>
    </section>`],
  ].filter(([, html]) => Boolean(html));

  // Engines without scroll anchoring (Safari) can clamp the page scroll
  // while containers are swapped; pin it across the reconcile. Inner
  // scrollers of replaced chunks are restored by tag.
  const scroller = document.scrollingElement || document.documentElement;
  const pageScroll = scroller.scrollTop;
  const innerScroll = {};
  dailyBoard.querySelectorAll("[data-scroll-keep]").forEach((el) => {
    if (el.scrollTop > 0) innerScroll[el.dataset.scrollKeep] = el.scrollTop;
  });

  reconcileDailyPanels(chunks);

  if (!dailyBoardBooted) {
    dailyBoardBooted = true;
    dailyBoard.classList.add("board-boot");
    window.setTimeout(() => dailyBoard.classList.remove("board-boot"), 1400);
  }

  if (scroller.scrollTop !== pageScroll) scroller.scrollTop = pageScroll;
  Object.entries(innerScroll).forEach(([key, top]) => {
    const el = dailyBoard.querySelector(`[data-scroll-keep="${CSS.escape(key)}"]`);
    if (el && el.scrollTop !== top) el.scrollTop = top;
  });
}

function reconcileDailyPanels(chunks) {
  const previous = dailyPanelHtml;
  dailyPanelHtml = new Map(chunks);
  const keep = new Map();
  for (const child of Array.from(dailyBoard.children)) {
    const key = child.dataset ? child.dataset.panel : undefined;
    if (key && dailyPanelHtml.has(key) && !keep.has(key)) keep.set(key, child);
    else child.remove(); // loading placeholder, removed panel, or duplicate
  }
  const template = document.createElement("template");
  let anchor = null;
  for (const [key, html] of chunks) {
    let node = keep.get(key);
    if (node === undefined || previous.get(key) !== html) {
      template.innerHTML = html;
      const fresh = template.content.firstElementChild;
      if (fresh === null) continue;
      fresh.dataset.panel = key;
      if (node) node.replaceWith(fresh);
      else if (anchor) anchor.after(fresh);
      else dailyBoard.prepend(fresh);
      node = fresh;
    }
    anchor = node;
  }
}

// Chart and filter clicks are delegated once: reconciled panels swap their
// subtrees, so per-render listener attachment would either leak or miss.
dailyBoard.addEventListener("click", (event) => {
  const card = event.target.closest(".benchmark-card");
  if (card) {
    openChart({
      symbol: card.dataset.symbol,
      name: card.dataset.name,
      type: card.dataset.type || "etf",
      quote: { provider: card.dataset.provider || "" },
      summary: findAssetSummary(card.dataset.symbol),
    });
    return;
  }
  const themeLink = event.target.closest(".theme-link");
  if (themeLink) {
    filterMarketsByGroup(themeLink.dataset.group || "");
    return;
  }
  // Fringe tickers are arbitrary Hermes symbols: resolve through the
  // watchlist first (full asset config), then the crypto tape (perp quote
  // context), else fall back to a bare Yahoo equity — the same resolution
  // order deep links use. A failed chart load already shows chart-error.
  const fringeButton = event.target.closest(".fringe-ticker");
  if (fringeButton) openFringeTicker(fringeButton.dataset.symbol || "");
});

// Benchmark rows are <tr role="button">, not native buttons: Enter/Space must
// activate them like the click delegate above.
dailyBoard.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest?.(".benchmark-card");
  if (!card) return;
  event.preventDefault();
  card.click();
});

function openFringeTicker(symbol) {
  if (!symbol) return;
  const asset = findAssetConfig(symbol);
  if (asset) {
    openChart(asset);
  } else if ((latestData?.crypto_tape || []).some((row) => row.symbol === symbol)) {
    openTapeChart(symbol);
  } else {
    openChart({ symbol, type: "equity", quote: { provider: "yahoo" } });
  }
}

fringeBoard?.addEventListener("click", (event) => {
  const fringeButton = event.target.closest(".fringe-ticker");
  if (fringeButton) {
    openFringeTicker(fringeButton.dataset.symbol || "");
    return;
  }
  const expand = event.target.closest(".trade-expand");
  if (expand) toggleTradeDetail(expand);
});

function toggleTradeDetail(button) {
  const detail = document.getElementById(button.getAttribute("aria-controls") || "");
  if (!detail) return;
  const open = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(open));
  detail.hidden = !open;
  if (open) fringeExpandedTrades.add(button.dataset.trade);
  else fringeExpandedTrades.delete(button.dataset.trade);
}

function panelHeading(title, note, tip = "") {
  const help = tip
    ? `<button type="button" class="help-tip" aria-label="What is ${escapeHtml(title)}?" data-tip="${escapeHtml(tip)}"><span class="help-tip-mark" aria-hidden="true">?</span></button>`
    : "";
  return `<header class="panel-heading"><h2>${escapeHtml(title)}${help}</h2><span>${escapeHtml(note || "")}</span></header>`;
}

function setupHelpTooltips() {
  document.addEventListener("pointerover", (event) => {
    const trigger = event.target.closest?.(".help-tip");
    if (trigger) showHelpTooltip(trigger);
  });
  document.addEventListener("pointerout", (event) => {
    const trigger = event.target.closest?.(".help-tip");
    if (
      trigger &&
      !trigger.contains(event.relatedTarget) &&
      document.activeElement !== trigger
    ) {
      hideHelpTooltip(trigger);
    }
  });
  document.addEventListener("focusin", (event) => {
    const trigger = event.target.closest?.(".help-tip");
    if (trigger) showHelpTooltip(trigger);
  });
  document.addEventListener("focusout", (event) => {
    const trigger = event.target.closest?.(".help-tip");
    if (trigger && !trigger.matches(":hover")) hideHelpTooltip(trigger);
  });
  document.addEventListener("scroll", () => hideHelpTooltip(), true);
  window.addEventListener("resize", () => hideHelpTooltip());
}

function showHelpTooltip(trigger) {
  if (!trigger.dataset.tip) return;
  if (activeHelpTip !== trigger) hideHelpTooltip();
  activeHelpTip = trigger;
  trigger.classList.add("tooltip-active");
  trigger.setAttribute("aria-describedby", helpTooltip.id);
  helpTooltip.textContent = trigger.dataset.tip;
  helpTooltip.hidden = false;
}

function hideHelpTooltip(trigger = activeHelpTip) {
  if (!trigger || trigger !== activeHelpTip) return;
  trigger.classList.remove("tooltip-active");
  trigger.removeAttribute("aria-describedby");
  activeHelpTip = null;
  helpTooltip.hidden = true;
}

function regimeCell(label, value, detail, tone = "") {
  return `<div class="regime-cell">
    <span class="metric-label">${escapeHtml(label)}</span>
    <strong class="metric-value ${tone}">${escapeHtml(value)}</strong>
    <span class="metric-detail">${escapeHtml(detail || "")}</span>
  </div>`;
}

function sofrSection(payload) {
  const latest = payload?.latest;
  if (!latest || typeof latest.rate !== "number") return "";
  const changeBp = typeof latest.change_bp === "number" ? latest.change_bp : null;
  const fundingTone =
    changeBp > 0 ? "tone-negative" : changeBp < 0 ? "tone-positive" : "tone-neutral";
  const effectiveDate = latest.effective_date || "";
  const note = [
    effectiveDate ? `Effective ${effectiveDate}` : "",
    latest.revision_indicator ? "Revised" : "",
    payload.stale ? "Cached" : "NY Fed official",
  ].filter(Boolean).join(" · ");
  const series = Array.isArray(payload.series) ? payload.series : [];
  const rates = series.map((row) => Number(row.rate)).filter(Number.isFinite);
  return `<section class="analytics-panel sofr-panel${payload.stale ? " stale" : ""}">
    ${panelHeading(
      "SOFR",
      note,
      "The Secured Overnight Financing Rate is the New York Fed's broad measure of overnight Treasury-repo funding. It is published around 08:00 ET each business day. Percentiles describe the transaction-rate distribution; volume is total underlying repo activity."
    )}
    <div class="regime-grid sofr-grid">
      ${regimeCell(
        "Rate",
        formatSofrRate(latest.rate),
        changeBp === null ? "Prior change unavailable" : `${formatSigned(changeBp)} bp vs prior`,
        fundingTone
      )}
      ${regimeCell("1st percentile", formatSofrRate(latest.percentile_1), "Low-rate tail")}
      ${regimeCell("25th percentile", formatSofrRate(latest.percentile_25), "Lower quartile")}
      ${regimeCell("75th percentile", formatSofrRate(latest.percentile_75), "Upper quartile")}
      ${regimeCell("99th percentile", formatSofrRate(latest.percentile_99), "High-rate tail")}
      ${regimeCell("Volume", formatSofrVolume(latest.volume_billions), "Underlying repo activity")}
      <div class="regime-cell sofr-trend-cell">
        <span class="metric-label">Recent rate</span>
        <div class="sofr-spark">${sparklineSvg(rates)}</div>
        <span class="metric-detail">${rates.length} observations</span>
      </div>
    </div>
    <footer class="sofr-footer">
      <span>Volume-weighted median · Treasury collateral</span>
      <a href="https://www.newyorkfed.org/markets/reference-rates/sofr" target="_blank" rel="noopener noreferrer">New York Fed source</a>
    </footer>
  </section>`;
}


function formatSofrRate(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(2)}%` : "--";
}


function formatSofrVolume(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "--";
  return number >= 1000 ? `$${(number / 1000).toFixed(2)}T` : `$${number.toFixed(0)}B`;
}

// Regime strip stat chips: label / mono value / metadata, right-aligned row.
function regimeFact(label, value, detail, tone = "") {
  return `<div class="regime-fact">
    <span class="regime-fact-label">${escapeHtml(label)}</span>
    <strong class="regime-fact-value ${tone}">${escapeHtml(value)}</strong>
    <span class="regime-fact-detail">${escapeHtml(detail || "")}</span>
  </div>`;
}

function regimeFactTheme(label, theme) {
  if (!theme) return regimeFact(label, "--", "Insufficient data");
  return regimeFact(
    label,
    displayGroupName(theme.name),
    `${theme.status} · 1D ${formatSignedPct(theme.change_1d)}`,
    changeClass(theme.change_1d)
  );
}

function regimeFactPair(label, positive, negative, detail) {
  return `<div class="regime-fact">
    <span class="regime-fact-label">${escapeHtml(label)}</span>
    <strong class="regime-fact-value split-value"><span class="tone-positive">↑${formatInteger(positive)}</span><span class="split-slash">/</span><span class="tone-negative">↓${formatInteger(negative)}</span></strong>
    <span class="regime-fact-detail">${escapeHtml(detail || "")}</span>
  </div>`;
}

function regimeFactVix(vix) {
  if (!vix) return regimeFact("Volatility", "--", "No VIX read");
  const level = typeof vix.level === "number" ? vix.level.toFixed(1) : "--";
  return regimeFact(
    "Volatility",
    `VIX ${level}`,
    `${vix.state || ""} · 1D ${formatSignedPct(vix.change_pct)}`,
    `tone-${classToken(vix.tone)}`
  );
}

// One dense table replaces the old 2x4 label/value card wall (QW1): rows are
// keyboard-activatable chart openers, numerics stay mono and right-aligned.
function benchmarkTable(benchmarks) {
  if (!benchmarks.length) return '<div class="empty-state">Add ETF_MACRO benchmarks</div>';
  return `<table class="benchmark-table">
    <thead><tr>
      <th>Sym</th>
      <th class="num">Last</th>
      <th class="num" title="Return over the last close">1D</th>
      <th class="num" title="Return over the last 5 sessions">5D</th>
      <th class="num" title="Distance from the 50-day moving average">&gt;50DMA</th>
      <th class="num" title="Distance from 20DMA in ATR(14) units — above +2 is stretched">ATR ext</th>
    </tr></thead>
    <tbody>${benchmarks.map(benchmarkRow).join("")}</tbody>
  </table>`;
}

function benchmarkRow(item) {
  return `<tr class="benchmark-card" role="button" tabindex="0" aria-label="Open ${escapeHtml(item.symbol)} chart" title="${escapeHtml(item.name || item.type || "Benchmark")}" data-symbol="${escapeHtml(item.symbol)}" data-name="${escapeHtml(item.name || "")}" data-type="${escapeHtml(item.type || "etf")}" data-provider="">
    <td class="benchmark-symbol">${escapeHtml(item.symbol)}</td>
    <td class="num">${escapeHtml(formatPrice(item.last))}</td>
    <td class="num ${changeClass(item.change_1d)}">${escapeHtml(formatSignedPct(item.change_1d))}</td>
    <td class="num ${changeClass(item.change_5d)}">${escapeHtml(formatSignedPct(item.change_5d))}</td>
    <td class="num ${changeClass(item.distance_50dma)}">${escapeHtml(formatSignedPct(item.distance_50dma))}</td>
    <td class="num ${changeClass(item.atr_extension)}">${escapeHtml(formatSignedNumber(item.atr_extension))}</td>
  </tr>`;
}

function metricLine(label, value, tone, tip = "") {
  const titleAttr = tip ? ` title="${escapeHtml(tip)}"` : "";
  return `<span class="metric-line"${titleAttr}><span>${escapeHtml(label)}</span><strong class="${tone}">${escapeHtml(value)}</strong></span>`;
}

function breadthRow(label, value, tone = "") {
  return `<div class="breadth-row"><span>${escapeHtml(label)}</span><strong class="${tone ? `tone-${tone}` : ""}">${escapeHtml(value)}</strong></div>`;
}

function cryptoBreadthPanel(breadth) {
  const cb = breadth || {};
  const medianTone =
    typeof cb.median_change === "number"
      ? cb.median_change > 0
        ? "positive"
        : cb.median_change < 0
          ? "negative"
          : ""
      : "";
  return `<section class="analytics-panel">
    ${panelHeading(
      "Crypto Breadth",
      `${formatInteger(cb.total)} Hyperliquid perps`,
      "Same participation check for the whole crypto market: every perp listed on Hyperliquid. Median 1D = the typical coin's day. Funding > 0 = share of markets where longs pay shorts, a proxy for bullish positioning. High advance % with high funding = crowded optimism."
    )}
    <div class="breadth-grid">
      ${breadthRow("Median 1D", formatSignedPct(cb.median_change), medianTone)}
      ${breadthRow("Advance %", formatPlainPct(cb.advance_pct))}
      ${breadthRow("Up 3%+", formatInteger(cb.up_3pct), "positive")}
      ${breadthRow("Down 3%+", formatInteger(cb.down_3pct), "negative")}
      ${breadthRow("Up 10%+", formatInteger(cb.up_10pct), "positive")}
      ${breadthRow("Down 10%+", formatInteger(cb.down_10pct), "negative")}
      ${breadthRow("24h volume", typeof cb.volume_usd === "number" ? `$${formatCompactPrice(cb.volume_usd)}` : "--")}
      ${breadthRow("Funding > 0", formatPlainPct(cb.positive_funding_pct))}
    </div>
  </section>`;
}

// The breadth sparkline draws itself in once; chunk reconciles must not
// replay the stroke animation on every overview refresh.
let breadthSparkDrawn = false;

function breadthTrendRow() {
  const series = (latestSnapshots || [])
    .map((snap) => numericOrNull(snap.universe?.above_50dma_pct))
    .filter((value) => value !== null);
  if (series.length < 2) return "";
  const animate = !breadthSparkDrawn;
  breadthSparkDrawn = true;
  return `<div class="breadth-row" title="% of universe above 50DMA across the last ${series.length} daily snapshots"><span>50DMA trend</span><span class="breadth-spark">${sparklineSvg(series, animate)}</span></div>`;
}

function previousThemeScores() {
  if (!Array.isArray(latestSnapshots) || !latestSnapshots.length) return null;
  const today = String(latestData?.overview?.as_of || "").slice(0, 10);
  for (let index = latestSnapshots.length - 1; index >= 0; index -= 1) {
    const snap = latestSnapshots[index];
    if (!snap?.date || (today && snap.date >= today)) continue;
    if (!Array.isArray(snap.themes) || !snap.themes.length) continue;
    const scores = {};
    for (const theme of snap.themes) {
      if (theme?.name && typeof theme.score === "number") scores[theme.name] = theme.score;
    }
    return scores;
  }
  return null;
}

function themeTable(themes, variant = "score", prevScores = null) {
  const momentum = variant === "momentum";
  const third = momentum ? "\u0394 Pace" : "Score";
  const deltaHead = momentum
    ? ""
    : '<th title="Score change vs the prior session snapshot">\u0394</th>';
  const columns = momentum ? 6 : 7;
  return `<table class="theme-table">
    <thead><tr><th>#</th><th>Theme</th><th>${third}</th>${deltaHead}<th>1D</th><th>5D</th><th>Status</th></tr></thead>
    <tbody>${themes.map((theme) => themeRow(theme, momentum, prevScores)).join("") || `<tr><td colspan="${columns}">No themes configured</td></tr>`}</tbody>
  </table>`;
}

function themeRow(theme, momentum = false, prevScores = null) {
  const score = scorePercent(theme.score);
  const third = momentum
    ? `<td class="${changeClass(theme.acceleration)}" title="1D move minus 5D daily pace">${formatSignedNumber(theme.acceleration)}</td>`
    : `<td><span class="score-bar" style="--score: ${score}%"><span class="score-value">${formatInteger(theme.score)}</span></span></td>`;
  const deltaCell = momentum ? "" : themeDeltaCell(theme, prevScores);
  return `<tr>
    <td>${formatInteger(theme.rank)}</td>
    <td><button class="theme-link" type="button" data-group="${escapeHtml(theme.name)}" title="Show ${escapeHtml(displayGroupName(theme.name))} in Markets">${escapeHtml(displayGroupName(theme.name))}</button><span class="member-count">${formatInteger(theme.count)}</span></td>
    ${third}
    ${deltaCell}
    <td class="${changeClass(theme.change_1d)}">${formatSignedPct(theme.change_1d)}</td>
    <td class="${changeClass(theme.change_5d)}">${formatSignedPct(theme.change_5d)}</td>
    <td><span class="status-tag status-${classToken(theme.status)}">${escapeHtml(theme.status || "NEUTRAL")}</span></td>
  </tr>`;
}

function themeDeltaCell(theme, prevScores) {
  const prev =
    prevScores && typeof prevScores[theme.name] === "number" ? prevScores[theme.name] : null;
  if (prev === null || typeof theme.score !== "number") {
    return '<td class="theme-delta">--</td>';
  }
  const delta = theme.score - prev;
  const text = delta > 0 ? `+${delta}` : String(delta);
  return `<td class="theme-delta ${changeClass(delta)}" title="Score vs prior session (${prev})">${text}</td>`;
}

function rotationColumn(label, themes) {
  return `<div class="rotation-column">
    <div class="rotation-label">${escapeHtml(label)}</div>
    ${themes.map(rotationRow).join("") || '<div class="empty-state">No rotation data</div>'}
  </div>`;
}

function rotationRow(theme) {
  return `<div class="rotation-row">
    <strong>${escapeHtml(displayGroupName(theme.name))}</strong>
    <span>${formatSignedPct(theme.change_5d)} 5D</span>
    <span class="${changeClass(theme.acceleration)}">${formatSignedNumber(theme.acceleration)} pace</span>
  </div>`;
}

function cryptoEtfFlowNote(flows) {
  if (!flows) return "Loading";
  if (flows.status !== "ok") return cryptoEtfFlowError(flows.error);
  const updated = new Date(flows.updated_at);
  return Number.isNaN(updated.getTime())
    ? "Farside"
    : `Farside · updated ${formatClock(updated)}`;
}

function flowStatusLabel(flows) {
  if (!flows) return "PENDING";
  if (flows.status !== "ok") return "UNAVAILABLE";
  return String(flows.source || "FARSIDE").toUpperCase();
}

function cryptoEtfFlowPanel(flows) {
  if (!flows) return '<div class="empty-state">Loading ETF flows</div>';
  if (flows.status !== "ok") {
    return `<div class="empty-state">${escapeHtml(cryptoEtfFlowError(flows.error))}</div>`;
  }
  const assets = flows.assets || [];
  const newestDate = assets
    .filter(hasLatestFlowPrint)
    .map((asset) => String(asset.latest_date || ""))
    .sort()
    .pop() || "";
  return `<div class="crypto-flow-grid">
    ${assets.map((asset) => cryptoEtfFlowCard(asset, newestDate)).join("") || '<div class="empty-state">No ETF flow data</div>'}
  </div>`;
}

function cryptoEtfFlowCard(asset, newestDate = "") {
  const hasLatestPrint = hasLatestFlowPrint(asset);
  const assetDate = String(asset.latest_date || "");
  const behind = hasLatestPrint && newestDate && assetDate && assetDate < newestDate;
  const dateTone = behind ? "tone-warn" : "";
  const dateTip = behind ? `Latest print is older than ${formatFlowDate(newestDate)} — table not updated yet` : "";
  return `<div class="crypto-flow-card">
    <div class="crypto-flow-summary">
      <div>
        <span class="metric-label">${escapeHtml(asset.name || `${asset.asset} ETFs`)}</span>
        <strong class="metric-value ${changeClass(hasLatestPrint ? asset.latest_flow_usd : null)}">${hasLatestPrint ? formatUsdFlow(asset.latest_flow_usd) : "No print"}</strong>
      </div>
      <div class="flow-side-metrics">
        ${metricLine("5D", formatUsdFlow(asset.five_day_flow_usd), changeClass(asset.five_day_flow_usd), "Sum of the last 5 daily prints")}
        ${metricLine("10D", formatUsdFlow(asset.ten_day_flow_usd), changeClass(asset.ten_day_flow_usd), "Sum of the last 10 daily prints")}
        ${metricLine("Date", hasLatestPrint ? `${formatFlowDate(asset.latest_date)}${behind ? " ⚠" : ""}` : "--", dateTone, dateTip)}
      </div>
    </div>
    ${cryptoFlowLists(asset)}
  </div>`;
}

function cryptoFlowLists(asset) {
  const leaders = asset.leaders || [];
  const laggards = asset.laggards || [];
  if (!leaders.length && !laggards.length) {
    return '<div class="crypto-flow-lists"><span class="flow-empty solo">No fund-level prints reported</span></div>';
  }
  const columns = [
    leaders.length ? flowList("Inflows", leaders, "change-positive") : "",
    laggards.length ? flowList("Outflows", laggards, "change-negative") : "",
  ].filter(Boolean);
  return `<div class="crypto-flow-lists${columns.length === 1 ? " single" : ""}">${columns.join("")}</div>`;
}

function flowList(label, items, tone) {
  return `<div class="flow-list">
    <span class="flow-list-label">${escapeHtml(label)}</span>
    ${(items || []).map((item) => flowItem(item, tone)).join("")}
  </div>`;
}

function flowItem(item, tone) {
  return `<div class="flow-item">
    <strong>${escapeHtml(item.ticker || "--")}</strong>
    <span class="${tone}">${formatUsdFlow(item.flow_usd)}</span>
  </div>`;
}

const KEY_DATE_MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function setCatalystDrawerOpen(open) {
  catalystDrawerOpen = Boolean(open);
  if (catalystDrawer) {
    catalystDrawer.hidden = !catalystDrawerOpen;
    if (catalystDrawerOpen) renderCatalystDrawer(latestKeyDates);
  }
  const toggle = catalystStrip?.querySelector(".catalyst-more");
  if (toggle) {
    toggle.setAttribute("aria-expanded", String(catalystDrawerOpen));
    const count = latestKeyDates?.key_dates?.length || 0;
    toggle.textContent = `${count} event${count === 1 ? "" : "s"} ${catalystDrawerOpen ? "▴" : "▾"}`;
  }
}

function renderCatalystStrip(payload) {
  latestKeyDates = payload;
  const items = Array.isArray(payload?.key_dates) ? payload.key_dates : [];
  const asOf = payload?.as_of || "";
  // Keep today's already-released prints visible alongside upcoming events.
  const upcoming = items
    .filter((item) => keyDateDayDiff(item.date, asOf) >= 0)
    .slice(0, 4);
  catalystStrip.hidden = upcoming.length === 0;
  if (!upcoming.length) {
    catalystStrip.innerHTML = "";
    if (catalystDrawerOpen) setCatalystDrawerOpen(false);
    return;
  }
  catalystStrip.innerHTML = `<span class="catalyst-label">Next</span>
    <div class="catalyst-items">${upcoming.map((item) => catalystItemMarkup(item, asOf)).join("")}</div>
    <button type="button" class="catalyst-more" aria-expanded="${catalystDrawerOpen}" aria-controls="catalyst-drawer">${items.length} event${items.length === 1 ? "" : "s"} ${catalystDrawerOpen ? "▴" : "▾"}</button>`;
  if (catalystDrawerOpen) renderCatalystDrawer(payload);
}

function releaseSummaryParts(release) {
  if (!release || typeof release !== "object") return null;
  const actual = release.actual ?? null;
  const forecast = release.forecast ?? null;
  const previous = release.previous ?? null;
  const surprise = typeof release.surprise === "number" ? release.surprise : null;
  const tone =
    surprise === null ? "" : surprise > 0 ? "positive" : surprise < 0 ? "negative" : "neutral";
  const tip = [
    actual !== null ? `Actual: ${actual}` : null,
    forecast !== null ? `Forecast: ${forecast}` : null,
    previous !== null ? `Previous: ${previous}` : null,
    surprise !== null ? `Surprise: ${surprise > 0 ? "+" : ""}${surprise}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (actual !== null) {
    return {
      released: true,
      label: forecast !== null ? `Act ${actual} vs ${forecast}` : `Act ${actual}`,
      tone,
      tip,
    };
  }
  if (forecast !== null || previous !== null) {
    return {
      released: false,
      label: forecast !== null ? `Est ${forecast}` : `Prev ${previous}`,
      tone: "",
      tip,
    };
  }
  return null;
}

function catalystItemMarkup(item, asOf) {
  const diff = keyDateDayDiff(item.date, asOf);
  const when =
    diff === 0
      ? "Today"
      : diff === 1
        ? "Tomorrow"
        : keyDateShort(item.date);
  const time = item.time ? ` \u00b7 ${item.time}` : "";
  const release = releaseSummaryParts(item.release);
  const releaseHtml = release
    ? `<em class="catalyst-release ${release.tone}" title="${escapeHtml(release.tip)}">${escapeHtml(release.label)}</em>`
    : "";
  return `<span class="catalyst-item${release?.released ? " catalyst-released" : ""}">
    <strong>${escapeHtml(when + time)}</strong>
    <span>${escapeHtml(item.title || "Market event")}</span>
    ${releaseHtml}
    <em class="catalyst-tag key-tag-${classToken(item.category, "event")}">${escapeHtml(item.category || "EVENT")}</em>
  </span>`;
}

function safeHttpsUrl(raw) {
  const value = String(raw || "").trim();
  return /^https:\/\//i.test(value) ? value : "";
}

function renderCatalystDrawer(payload) {
  if (!catalystDrawer) return;
  const items = Array.isArray(payload?.key_dates) ? payload.key_dates : [];
  if (!items.length) {
    catalystDrawer.innerHTML = '<div class="empty-state small">No calendar events</div>';
    return;
  }
  const rows = items.map((item) => {
    const rel = item.release || {};
    const surprise = typeof rel.surprise === "number" ? rel.surprise : null;
    const tone =
      surprise === null ? "" : surprise > 0 ? "change-positive" : surprise < 0 ? "change-negative" : "";
    const url = safeHttpsUrl(rel.series_url);
    const titleHtml = url
      ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title || "Market event")}</a>`
      : escapeHtml(item.title || "Market event");
    return `<tr>
      <td class="mono">${escapeHtml(item.date || "")}</td>
      <td class="mono dim">${escapeHtml(item.time || "—")}</td>
      <td>${titleHtml}</td>
      <td><em class="catalyst-tag key-tag-${classToken(item.category, "event")}">${escapeHtml(item.category || "EVENT")}</em></td>
      <td class="num">${escapeHtml(rel.actual ?? "—")}</td>
      <td class="num dim">${escapeHtml(rel.forecast ?? "—")}</td>
      <td class="num dim">${escapeHtml(rel.previous ?? "—")}</td>
      <td class="num ${tone}">${surprise !== null ? escapeHtml(`${surprise > 0 ? "+" : ""}${surprise}`) : "—"}</td>
    </tr>`;
  }).join("");
  catalystDrawer.innerHTML = `<div class="catalyst-drawer-wrap">
    <table class="catalyst-table">
      <thead><tr><th>Date</th><th>Time</th><th>Event</th><th>Cat.</th><th class="num">Actual</th><th class="num">Forecast</th><th class="num">Prev</th><th class="num">Surprise</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}


function keyDateShort(date) {
  const [, month, day] = String(date || "").split("-").map(Number);
  if (!month || !day) return "";
  return `${KEY_DATE_MONTHS[month - 1]} ${day}`;
}






function keyDateDayDiff(date, asOf) {
  // Date-only ISO strings parse as UTC midnight, so the difference is an
  // exact whole number of days — no DST wobble.
  const event = Date.parse(date || "");
  const anchor = Date.parse(asOf || "");
  if (Number.isNaN(event) || Number.isNaN(anchor)) return NaN;
  return Math.round((event - anchor) / 86400000);
}

// --- Fringe Corner ---------------------------------------------------------
// Hermes' trading-ideas book, parsed server-side from uploaded reports.
// Entry prices are stamped at ingest; open ideas mark to market on the
// backend, so this is pure presentation. An empty (or never-loaded) book
// renders nothing at all — no empty shell next to the key-dates rail.
function fringeSection(payload) {
  const open = Array.isArray(payload?.open) ? payload.open : [];
  const closed = Array.isArray(payload?.closed) ? payload.closed : [];
  if (!open.length && !closed.length) return "";
  // The header always derives from the rows this panel actually renders.
  // The server summary averages EVERY closed idea in history, so once older
  // closes age out of the recent list the two silently diverge — the visible
  // table is the only truth worth printing.
  let total = 0;
  let marked = 0;
  for (const idea of open) {
    const pct = numericOrNull(idea.unrealized_pct);
    if (pct === null) continue;
    total += pct;
    marked += 1;
  }
  for (const idea of closed) {
    const pct = numericOrNull(idea.realized_pct);
    if (pct === null) continue;
    total += pct;
    marked += 1;
  }
  const overallPnl = marked ? total / marked : null;
  const portfolio = payload?.summary?.portfolio || null;
  const equity = numericOrNull(portfolio?.equity);
  const returnPct = numericOrNull(portfolio?.return_pct);
  const note = [
    equity !== null
      ? `equity $${Math.round(equity).toLocaleString("en-US")}${returnPct !== null ? ` (${formatSignedPct(returnPct)})` : ""}`
      : "",
    open.length ? `${open.length} open` : "",
    closed.length ? `${closed.length} closed` : "",
    equity === null
      ? `overall P&L ${overallPnl === null ? "\u2014" : formatSignedPct(overallPnl)}`
      : "",
  ]
    .filter(Boolean)
    .join(" \u00b7 ");
  return `<section class="analytics-panel">
    ${panelHeading(
      "Fringe Corner",
      note,
      "Hermes' paper trading book: $10,000 starting capital, positions sized by half-Kelly from the agent's declared conviction ([conf]), stop, and target — floored at 2%, capped at 25% of the bankroll and 100% gross exposure. Sizes are fixed when the entry is stamped. Equity = capital + realized + marked-to-market open P&L. NOT REFRESHED means the newest report did not mention a still-open idea. Click a ticker to open its chart."
    )}
    ${fringeOpenTable(open)}
    ${fringeClosedList(closed)}
  </section>`;
}

function fringeOpenTable(open) {
  if (!open.length) return "";
  return `<div class="fringe-scroll" data-scroll-keep="fringe"><table class="fringe-table">
    <thead><tr>
      <th class="fringe-cell-ticker">Idea</th>
      <th class="fringe-cell-chip"></th>
      <th>Thesis</th>
      <th class="fringe-num">Entry</th>
      <th class="fringe-num">Last</th>
      <th class="fringe-num fringe-size">Size</th>
      <th class="fringe-num">P&amp;L</th>
      <th class="fringe-num">Target</th>
      <th class="fringe-num">To go</th>
      <th class="fringe-cell-horizon">Hrzn</th>
    </tr></thead>
    <tbody>${open.map(fringeOpenRow).join("")}</tbody>
  </table></div>`;
}

// One desktop blotter row per idea; phone CSS turns the same semantic table
// into a compact card so the thesis remains the primary content.
function fringeOpenRow(idea) {
  const direction = String(idea.direction || "").toUpperCase() === "SHORT" ? "SHORT" : "LONG";
  const ticker = escapeHtml(idea.ticker || "");
  const pct = numericOrNull(idea.unrealized_pct);
  const usd = numericOrNull(idea.unrealized_usd);
  const pnlTitle = usd === null ? "" : ` title="${escapeHtml(formatSignedUsd(usd))} on the position"`;
  // A null mark (provider miss; the backend retries lazily) reads as a
  // muted em dash — never a fake 0.00%.
  const pnl =
    pct === null
      ? '<strong class="fringe-pnl fringe-missing">\u2014</strong>'
      : `<strong class="fringe-pnl ${pct > 0 ? "tone-positive" : pct < 0 ? "tone-negative" : ""}"${pnlTitle}>${escapeHtml(formatSignedPct(pct))}</strong>`;
  const entry = numericOrNull(idea.entry_price);
  const last = numericOrNull(idea.last);
  const targetPrice = numericOrNull(idea.target_price);
  const toGo = numericOrNull(idea.to_target_pct);
  // A free-text target without a parseable price still shows verbatim;
  // the raw text always rides as the title.
  const target = idea.target
    ? `<span class="fringe-target" title="${escapeHtml(idea.target)}">${escapeHtml(targetPrice === null ? idea.target : formatPrice(targetPrice))}</span>`
    : '<span class="fringe-missing">\u2014</span>';
  const size = numericOrNull(idea.size_notional);
  const conf = numericOrNull(idea.confidence);
  const stopPrice = numericOrNull(idea.stop_price);
  const sizeTitle = [
    conf !== null ? `conf ${conf}%` : "",
    stopPrice !== null ? `stop ${formatPrice(stopPrice)}` : "",
    "half-Kelly sized",
  ]
    .filter(Boolean)
    .join(" \u00b7 ");
  const meta = [idea.opened ? `opened ${idea.opened}` : ""].filter(Boolean).join(" \u00b7 ");
  return `<tr class="fringe-row">
    <td class="fringe-cell-ticker"><button type="button" class="fringe-ticker" data-symbol="${ticker}" title="Open ${ticker} chart">${ticker}</button></td>
    <td class="fringe-cell-chip"><span class="fringe-chip fringe-${direction.toLowerCase()}">${direction}</span></td>
    <td class="fringe-cell-thesis">
      <span class="fringe-thesis">${escapeHtml(idea.thesis || "")}</span>
      <span class="fringe-meta">${escapeHtml(meta)}${idea.stale ? '<em class="fringe-stale">not refreshed</em>' : ""}</span>
    </td>
    <td class="fringe-num fringe-entry">${entry === null ? "\u2014" : escapeHtml(formatPrice(entry))}</td>
    <td class="fringe-num fringe-last">${last === null ? "\u2014" : escapeHtml(formatPrice(last))}</td>
    <td class="fringe-num fringe-size" data-mobile-label="Size" title="${escapeHtml(sizeTitle)}">${size === null ? "\u2014" : `$${Math.round(size).toLocaleString("en-US")}`}</td>
    <td class="fringe-num fringe-pnl-cell" data-mobile-label="P&amp;L">${pnl}</td>
    <td class="fringe-num fringe-target-cell" data-mobile-label="Target">${target}</td>
    <td class="fringe-num fringe-togo" data-mobile-label="To go">${toGo === null ? "\u2014" : escapeHtml(formatSignedPct(toGo))}</td>
    <td class="fringe-cell-horizon">${escapeHtml(idea.horizon || "\u2014")}</td>
  </tr>`;
}

// Compact realized-P&L footer: only the freshest 5 of the payload's 10
// closed ideas — a ledger tail, not a history browser. Rows show ONLY the
// outcome (ticker, side, entry→exit, P&L); the agent's full close reasoning
// rides as a native title tooltip instead of cluttering the board.
function fringeClosedList(closed) {
  if (!closed.length) return "";
  const rows = closed.slice(0, 5).map((idea) => {
    const pct = numericOrNull(idea.realized_pct);
    const tone = pct === null ? "" : pct > 0 ? "tone-positive" : pct < 0 ? "tone-negative" : "";
    const entry = numericOrNull(idea.entry_price);
    const exit = numericOrNull(idea.exit_price);
    const trip = `${entry === null ? "\u2014" : formatPrice(entry)} \u2192 ${exit === null ? "\u2014" : formatPrice(exit)}`;
    const usd = numericOrNull(idea.realized_usd);
    const direction = String(idea.direction || "").toUpperCase();
    return `<div class="fringe-closed-row" title="${escapeHtml(idea.close_reason || "")}">
      <strong>${escapeHtml(idea.ticker || "")}</strong>
      <span class="fringe-chip fringe-${escapeHtml(direction.toLowerCase())}">${escapeHtml(direction)}</span>
      <span class="fringe-closed-trip">${escapeHtml(trip)}</span>
      <em class="${tone}">${pct === null ? "\u2014" : escapeHtml(formatSignedPct(pct))}</em>
      <span class="fringe-closed-usd ${tone}">${usd === null ? "" : escapeHtml(formatSignedUsd(usd))}</span>
    </div>`;
  });
  return `<div class="fringe-closed">
    <span class="fringe-closed-label">Recently closed</span>
    ${rows.join("")}
  </div>`;
}

function formatSignedUsd(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  const digits = Math.abs(value) >= 100 ? 0 : 2;
  const abs = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${value < 0 ? "\u2212" : "+"}$${abs}`;
}

// --- Fringe tab -------------------------------------------------------------
// The paper book's full record: stat cards, equity curve, the live open
// book, and every close. Renders from the same /api/fringe payload as the
// Daily panel; hidden-tab renders are cheap innerHTML swaps.
function renderFringeView() {
  if (!fringeBoard) return;
  const payload = latestFringe;
  if (!payload) {
    fringeBoard.innerHTML = '<div class="empty-state">Loading Fringe book</div>';
    return;
  }
  const open = Array.isArray(payload.open) ? payload.open : [];
  const closed = Array.isArray(payload.closed) ? payload.closed : [];
  if (!open.length && !closed.length) {
    fringeBoard.innerHTML =
      '<div class="empty-state">No Fringe book yet — ideas land with the daily Fringe Corner report</div>';
    return;
  }
  const portfolio = payload.summary?.portfolio || {};
  const stats = payload.stats || {};
  const curve = Array.isArray(payload.equity_curve) ? payload.equity_curve : [];
  const equity = numericOrNull(portfolio.equity);
  const returnPct = numericOrNull(portfolio.return_pct);
  const realized = numericOrNull(portfolio.realized_usd);
  const unrealized = numericOrNull(portfolio.unrealized_usd);
  const invested = numericOrNull(portfolio.invested_notional);
  const exposure = numericOrNull(portfolio.exposure_pct);
  const winRate = numericOrNull(stats.win_rate_pct);
  const maxDd = numericOrNull(stats.max_drawdown_pct);
  const profitFactor = numericOrNull(stats.profit_factor);
  const holdDays = numericOrNull(stats.avg_hold_days);
  const sharpe = numericOrNull(stats.sharpe_ratio);
  const tradeCount = numericOrNull(stats.trade_count) || 0;
  fringeBoard.innerHTML = `
    <section class="analytics-panel">
      ${panelHeading(
        "Paper Book",
        `since ${curve[0]?.date || "\u2014"} \u00b7 $10,000 start`,
        "Hermes' half-Kelly paper portfolio. Equity = starting capital + realized dollars from every sized close + open positions marked to market. Realized compounds the bankroll; unrealized does not buy new size until banked."
      )}
      <div class="regime-grid">
        ${regimeCell("Equity", formatUsdWhole(equity), returnPct === null ? "" : `${formatSignedPct(returnPct)} since inception`, usdTone(returnPct))}
        ${regimeCell("Realized", realized === null ? "\u2014" : formatSignedUsd(realized), `${tradeCount} closed trade${tradeCount === 1 ? "" : "s"}`, usdTone(realized))}
        ${regimeCell("Unrealized", unrealized === null ? "\u2014" : formatSignedUsd(unrealized), `${open.length} open position${open.length === 1 ? "" : "s"}`, usdTone(unrealized))}
        ${regimeCell("Invested", formatUsdWhole(invested), exposure === null ? "" : `${exposure}% of book exposed`)}
        ${regimeCell("Win rate", winRate === null ? "\u2014" : `${winRate}%`, profitFactor === null ? "" : `profit factor ${profitFactor}`, usdTone(winRate === null ? null : winRate - 50))}
        ${regimeCell("Sharpe", sharpe === null ? "\u2014" : sharpe.toFixed(2), "annualized \u00b7 rf 0%", usdTone(sharpe))}
        ${regimeCell("Max drawdown", maxDd === null ? "\u2014" : `${maxDd}%`, holdDays === null ? "" : `avg hold ${holdDays}d`, maxDd ? "tone-negative" : "")}
      </div>
    </section>
    <section class="analytics-panel">
      ${panelHeading(
        "Equity Curve",
        curve.length ? `${curve.length} daily marks` : "",
        "Book equity by day. History before the portfolio regime is a realized-step reconstruction (capital plus closes on their close dates); from the regime start every day carries a true mark-to-market snapshot. The dashed line is the $10,000 baseline."
      )}
      ${fringeEquityChart(curve)}
    </section>
    <section class="analytics-panel">
      ${panelHeading(
        "Open Positions",
        `${open.length} open \u00b7 ${formatUsdWhole(invested)} at work`,
        "The live book — identical to the Daily panel. Hover a size for the declared conf/stop inputs behind its Kelly fraction."
      )}
      ${open.length ? fringeOpenTable(open) : '<div class="empty-state">No open positions</div>'}
    </section>
    <section class="analytics-panel">
      ${panelHeading(
        "Trade History",
        `${closed.length} closed trade${closed.length === 1 ? "" : "s"}`,
        "Every close in the book's life, newest first. Dollar results exist from the capital regime onward; pre-capital closes were grandfathered at a flat $1,000."
      )}
      ${fringeHistoryTable(closed)}
    </section>`;
}

function usdTone(value) {
  if (typeof value !== "number" || value === 0) return "";
  return value > 0 ? "tone-positive" : "tone-negative";
}

function formatUsdWhole(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "\u2014";
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function fringeEquityChart(curve) {
  if (curve.length < 2) {
    return '<div class="empty-state">The curve builds as daily marks accrue</div>';
  }
  const equities = curve.map((point) => Number(point.equity));
  const last = equities[equities.length - 1];
  const tone = last >= 10000 ? "positive" : "negative";
  const color = tone === "positive" ? "var(--green)" : "var(--red)";
  return `<div class="equity-chart-wrap">
    ${chartMarkup(
      {
        x: curve.map((point) => point.date),
        xFormat: keyDateShort,
        series: [{ label: "Equity", type: "line", values: equities, color, width: 2, area: true, endDot: true }],
        y: { format: formatUsdWhole },
        references: [{ value: 10000, label: "Start $10k" }],
        height: "220px",
      },
      { className: `equity-chart equity-${tone}`, label: `Equity curve, now ${formatUsdWhole(last)}` },
    )}
    <div class="equity-axis">
      <span>${escapeHtml(curve[0].date)}</span>
      <span>peak ${escapeHtml(formatUsdWhole(Math.max(...equities)))} \u00b7 trough ${escapeHtml(formatUsdWhole(Math.min(...equities)))} \u00b7 now ${escapeHtml(formatUsdWhole(last))}</span>
      <span>${escapeHtml(curve[curve.length - 1].date)}</span>
    </div>
  </div>`;
}

function fringeHistoryTable(closed) {
  if (!closed.length) return '<div class="empty-state">No closed trades yet</div>';
  const rows = closed.map((idea, index) => {
    const pct = numericOrNull(idea.realized_pct);
    const usd = numericOrNull(idea.realized_usd);
    const tone = pct === null ? "" : pct > 0 ? "tone-positive" : pct < 0 ? "tone-negative" : "";
    const entry = numericOrNull(idea.entry_price);
    const exit = numericOrNull(idea.exit_price);
    const size = numericOrNull(idea.size_notional);
    const days =
      idea.opened && idea.closed
        ? Math.max(0, Math.round((Date.parse(idea.closed) - Date.parse(idea.opened)) / 86400000))
        : null;
    const direction = String(idea.direction || "").toUpperCase() === "SHORT" ? "SHORT" : "LONG";
    const ticker = escapeHtml(idea.ticker || "");
    const key = String(idea.id ?? `${idea.ticker}-${idea.opened}-${index}`);
    const detailId = `trade-detail-${key.replace(/[^A-Za-z0-9_-]/g, "_")}`;
    const open = fringeExpandedTrades.has(key);
    return `<tr class="trade-row">
      <td><button type="button" class="fringe-ticker" data-symbol="${ticker}" title="Open ${ticker} chart">${ticker}</button></td>
      <td><span class="fringe-chip fringe-${direction.toLowerCase()}">${direction}</span></td>
      <td class="trade-reason"><button type="button" class="trade-expand" data-trade="${escapeHtml(key)}" aria-expanded="${open}" aria-controls="${detailId}"><span class="trade-caret" aria-hidden="true"></span><span class="trade-reason-text">${escapeHtml(idea.close_reason || idea.thesis || "")}</span></button></td>
      <td class="fringe-num">${escapeHtml(idea.opened || "\u2014")}</td>
      <td class="fringe-num">${escapeHtml(idea.closed || "\u2014")}</td>
      <td class="fringe-num">${days === null ? "\u2014" : `${days}d`}</td>
      <td class="fringe-num">${size === null ? "\u2014" : escapeHtml(formatUsdWhole(size))}</td>
      <td class="fringe-num">${entry === null ? "\u2014" : escapeHtml(formatPrice(entry))} \u2192 ${exit === null ? "\u2014" : escapeHtml(formatPrice(exit))}</td>
      <td class="fringe-num"><strong class="${tone}">${pct === null ? "\u2014" : escapeHtml(formatSignedPct(pct))}</strong></td>
      <td class="fringe-num">${usd === null ? "\u2014" : `<strong class="${tone}">${escapeHtml(formatSignedUsd(usd))}</strong>`}</td>
    </tr>
    <tr class="trade-detail" id="${detailId}"${open ? "" : " hidden"}><td colspan="10">${fringeTradeDetail(idea)}</td></tr>`;
  });
  return `<div class="trade-scroll"><table class="trade-table">
    <thead><tr>
      <th>Idea</th><th></th><th>Close reason</th>
      <th class="fringe-num">Opened</th><th class="fringe-num">Closed</th>
      <th class="fringe-num">Days</th><th class="fringe-num">Size</th>
      <th class="fringe-num">Entry \u2192 Exit</th><th class="fringe-num">P&amp;L %</th><th class="fringe-num">P&amp;L $</th>
    </tr></thead>
    <tbody>${rows.join("")}</tbody>
  </table></div>`;
}

// The full idea behind a closed trade: thesis, exit reasoning, the declared
// target and how far the trade ran each way while open.
function fringeTradeDetail(idea) {
  const mae = numericOrNull(idea.mae_pct);
  const mfe = numericOrNull(idea.mfe_pct);
  const excursion = [
    mae === null ? "" : `worst ${formatSignedPct(mae)}`,
    mfe === null ? "" : `best ${formatSignedPct(mfe)}`,
  ]
    .filter(Boolean)
    .join(" \u00b7 ");
  const items = [
    ["Thesis", idea.thesis],
    ["Close reason", idea.close_reason],
    ["Target", idea.target],
    ["While open", excursion],
  ].filter(([, value]) => value);
  return `<dl class="trade-detail-grid">${items
    .map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`)
    .join("")}</dl>`;
}

function hasLatestFlowPrint(asset) {
  if (typeof asset.latest_flow_usd !== "number") return false;
  if (asset.latest_flow_usd !== 0) return true;
  return Boolean((asset.leaders || []).length || (asset.laggards || []).length);
}

function cryptoEtfFlowError(error) {
  if (error === "farside_fetch_failed") return "Farside flows unavailable";
  return "ETF flows unavailable";
}

function renderBoard(payload) {
  if (!payload) return;
  const categoryGroups = (payload.groups || []).filter(
    (group) => groupCategory(group) === marketCategory
  );
  const groups = marketLayout === "flat" ? flatGroups(categoryGroups) : visibleGroups(categoryGroups);
  board.classList.remove("board-loading");
  board.classList.toggle("flat", marketLayout === "flat");
  board.classList.toggle("board-map", marketLayout === "map");
  if (marketLayout === "map") {
    cryptoTapeElement.hidden = true;
    if (cryptoTapeElement.parentElement === board) cryptoTapeElement.remove();
    renderMarketMap(categoryGroups, payload);
    return;
  }
  board.querySelector(":scope > .market-map")?.remove();
  const showTape = marketCategory === "crypto";
  // Wider masonry columns fit the tape's six data columns; the tape flows
  // through the same multicol container as the Majors panel (display:
  // contents), so basket heights pack instead of leaving grid holes.
  board.classList.toggle("board-crypto", showTape);
  cryptoTapeElement.hidden = !showTape;
  const tapeCounts = showTape ? renderCryptoTape(payload.crypto_tape || []) : { visible: 0, total: 0 };
  if (!groups.length) {
    const totalAssets = countAssets(categoryGroups) + tapeCounts.total;
    const hasFilter = activeGroupFilter || marketSearchQuery;
    board
      .querySelectorAll(":scope > .group-panel:not(.tape-panel)")
      .forEach((panel) => panel.remove());
    if (showTape && tapeCounts.visible > 0) {
      board.querySelector(":scope > .empty-state")?.remove();
      if (cryptoTapeElement.parentElement !== board) board.appendChild(cryptoTapeElement);
    } else {
      if (cryptoTapeElement.parentElement === board) cryptoTapeElement.remove();
      const copy = hasFilter ? "No matching markets" : "No groups configured";
      let empty = board.querySelector(":scope > .empty-state");
      if (!empty) {
        empty = document.createElement("div");
        empty.className = "empty-state";
        board.appendChild(empty);
      }
      empty.textContent = copy;
    }
    updateMarketFilterStatus(tapeCounts.visible, totalAssets);
    return;
  }

  const totalAssets = countAssets(categoryGroups) + tapeCounts.total;
  const visibleAssets = countAssets(groups) + tapeCounts.visible;
  const nextGroups = new Set(groups.map((group) => group.name));
  board.querySelector(":scope > .empty-state")?.remove();
  const existingGroupPanels = Array.from(
    board.querySelectorAll(":scope > .group-panel:not(.tape-panel)")
  );
  let previousGroupPanel = null;

  groups.forEach((group) => {
    const panel = ensureGroupPanel(group.name, marketCategory === "crypto");
    updateGroupSessionChip(panel, group.assets || []);
    const assets = sortedAssets(group.assets || []);
    const nextSymbols = new Set(assets.map((asset) => asset.symbol));
    const existingRows = Array.from(panel.querySelectorAll(".asset-row"));
    const rowsBySymbol = new Map(existingRows.map((row) => [row.dataset.symbol, row]));

    let previousRow = null;
    assets.forEach((asset) => {
      let row = rowsBySymbol.get(asset.symbol);
      if (!row) {
        row = renderRow(asset);
      } else {
        updateRow(row, asset);
      }
      // Re-appending an already-placed row blurs any focused row on every
      // quote tick; only (re)insert rows whose position actually changed.
      const anchor = previousRow ? previousRow.nextElementSibling : existingRows[0] || null;
      if (row !== anchor) panel.insertBefore(row, anchor);
      previousRow = row;
    });

    existingRows.forEach((row) => {
      if (!nextSymbols.has(row.dataset.symbol)) row.remove();
    });
    const panelAnchor = previousGroupPanel
      ? previousGroupPanel.nextElementSibling
      : existingGroupPanels[0] || board.firstElementChild;
    if (panel !== panelAnchor) board.insertBefore(panel, panelAnchor);
    previousGroupPanel = panel;
  });

  board.querySelectorAll(".group-panel:not(.tape-panel)").forEach((panel) => {
    if (!nextGroups.has(panel.dataset.group)) panel.remove();
  });
  if (showTape) {
    const tapeAnchor = previousGroupPanel
      ? previousGroupPanel.nextElementSibling
      : board.firstElementChild;
    if (cryptoTapeElement !== tapeAnchor) board.insertBefore(cryptoTapeElement, tapeAnchor);
  }
  updateSortHeaders();
  updateMarketFilterStatus(visibleAssets, totalAssets);
}

// --- Markets treemap --------------------------------------------------------
// Finviz-style map: sectors squarified by summed traded dollar notional
// (volume x price; assets without volume take their group's median so they
// stay visible), tiles colored by the same 1D% the row view shows. Crypto
// includes the perp tape as one PERPS sector sized by 24h notional.
function renderMarketMap(categoryGroups, payload) {
  const sectors = visibleGroups(categoryGroups).map((group) => ({
    name: displayGroupName(group.name),
    tiles: group.assets.map(mapTileData),
  }));
  const query = marketSearchQuery.toLowerCase();
  let tapeTotal = 0;
  if (marketCategory === "crypto") {
    const configured = new Set();
    categoryGroups.forEach((group) =>
      (group.assets || []).forEach((asset) => configured.add(asset.symbol))
    );
    const rows = (payload.crypto_tape || []).filter((row) => !configured.has(row.symbol));
    tapeTotal = rows.length;
    const perps = rows
      .filter((row) => !query || matchesTapeQuery(row, query))
      .map((row) => ({
        symbol: row.symbol,
        name: `${row.symbol} perp`,
        pct: numericOrNull(row.change_pct),
        value: numericOrNull(row.day_volume_usd),
      }));
    if (perps.length) sectors.push({ name: "Perps", tiles: perps });
  }
  const populated = sectors
    .map((sector) => ({
      ...sector,
      tiles: scaleTileValues(fillMissingTileValues(sector.tiles)),
    }))
    .filter((sector) => sector.tiles.length);

  board.querySelectorAll(":scope > .group-panel:not(.tape-panel)").forEach((panel) => panel.remove());
  board.querySelector(":scope > .empty-state")?.remove();
  let host = board.querySelector(":scope > .market-map");
  if (!host) {
    host = document.createElement("div");
    host.className = "market-map";
    board.appendChild(host);
  }
  const visibleTiles = populated.reduce((sum, sector) => sum + sector.tiles.length, 0);
  updateMarketFilterStatus(visibleTiles, countAssets(categoryGroups) + tapeTotal);
  if (!visibleTiles) {
    host.style.height = "auto";
    host.innerHTML = '<div class="empty-state">No matching markets</div>';
    host.dataset.renderKey = ""; // stale key must not suppress the next real render
    return;
  }

  const width = Math.max(board.clientWidth, 320);
  const height = Math.min(Math.max(Math.round(window.innerHeight * 0.72), 440), 860);
  // Quotes tick every few seconds but the layout inputs rarely move: skip
  // the full innerHTML rebuild (two squarify passes plus hover/focus
  // teardown) when the rounded inputs match the previous render. Keyed on
  // the host element so a rebuilt host always repaints.
  const renderKey = [
    `${Math.round(width)}x${height}`,
    ...populated.map(
      (sector) =>
        `${sector.name}=` +
        sector.tiles
          .map((tile) => `${tile.symbol}:${tile.pct === null ? "" : tile.pct.toFixed(2)}:${Math.round(tile.value)}`)
          .join(",")
    ),
  ].join("|");
  if (host.dataset.renderKey === renderKey) return;
  host.dataset.renderKey = renderKey;
  const sectorItems = populated.map((sector) => ({
    ...sector,
    value: sector.tiles.reduce((sum, tile) => sum + tile.value, 0),
  }));
  const chunks = [];
  for (const placed of squarify(sectorItems, { x: 0, y: 0, w: width, h: height })) {
    const sector = placed.item;
    const labelled = placed.h >= 56 && placed.w >= 72;
    const labelHeight = labelled ? 15 : 0;
    chunks.push(
      `<div class="map-group" style="left:${placed.x.toFixed(1)}px;top:${placed.y.toFixed(1)}px;width:${placed.w.toFixed(1)}px;height:${placed.h.toFixed(1)}px">` +
        (labelled ? `<span class="map-group-label">${escapeHtml(sector.name)}</span>` : "")
    );
    const inner = squarify(sector.tiles, {
      x: 0,
      y: labelHeight,
      w: placed.w,
      h: Math.max(placed.h - labelHeight, 0),
    });
    for (const tile of inner) {
      const item = tile.item;
      const tiny = tile.w < 34 || tile.h < 16;
      const small = tile.w < 58 || tile.h < 30;
      const pctText = item.pct === null ? "" : formatSignedPct(item.pct);
      chunks.push(
        `<button type="button" class="map-tile${tiny ? " map-tile-tiny" : small ? " map-tile-small" : ""}"` +
          ` style="left:${tile.x.toFixed(1)}px;top:${tile.y.toFixed(1)}px;width:${tile.w.toFixed(1)}px;height:${tile.h.toFixed(1)}px;background:${mapTileColor(item.pct)}"` +
          ` data-symbol="${escapeHtml(item.symbol)}"` +
          ` title="${escapeHtml(`${item.symbol} · ${item.name}${pctText ? ` · ${pctText}` : ""}`)}"` +
          ` aria-label="Open ${escapeHtml(item.symbol)} chart">` +
          `<span>${escapeHtml(item.symbol)}</span>${pctText ? `<em>${escapeHtml(pctText)}</em>` : ""}</button>`
      );
    }
    chunks.push("</div>");
  }
  host.style.height = `${height}px`;
  host.innerHTML = chunks.join("");
}

function mapTileData(asset) {
  const quote = asset.quote || {};
  const last = numericOrNull(displayQuoteValue(quote, "last"));
  const pct = isCryptoAsset(asset.type)
    ? numericOrNull(asset.summary?.open_change_pct)
    : numericOrNull(displayQuoteValue(quote, "change_pct"));
  const volume = numericOrNull(quote.volume);
  return {
    symbol: asset.symbol,
    name: asset.name || asset.symbol,
    pct,
    value: volume !== null && last !== null && volume > 0 ? volume * last : null,
  };
}

// Assets Yahoo serves without volume (some futures) take the sector median
// notional: visible, honestly unglamorous, never dominant.
function fillMissingTileValues(tiles) {
  const known = tiles
    .map((tile) => tile.value)
    .filter((value) => typeof value === "number" && value > 0)
    .sort((a, b) => a - b);
  const median = known.length ? known[Math.floor(known.length / 2)] : 1;
  return tiles.map((tile) => ({
    ...tile,
    value: typeof tile.value === "number" && tile.value > 0 ? tile.value : median,
  }));
}


// Raw notional is brutally skewed (BTC alone out-trades the whole alt
// complex; gold dwarfs platinum), which renders as one mega-tile plus
// unreadable dust in degenerate slivers. Square-root area keeps the
// activity ORDERING while compressing the ratios into a readable mosaic,
// and a small floor keeps the tail visible and clickable. Sector areas sum
// the same scaled values, so the compression applies at both levels.
function scaleTileValues(tiles) {
  const scaled = tiles.map((tile) => ({ ...tile, value: Math.sqrt(tile.value) }));
  const total = scaled.reduce((sum, tile) => sum + tile.value, 0);
  if (total <= 0) return scaled;
  const floor = total * Math.min(0.015, 0.5 / tiles.length);
  return scaled.map((tile) => ({ ...tile, value: Math.max(tile.value, floor) }));
}

// Green/red wash deepening toward a +/-3% clamp; null marks stay neutral.
// Mixed into the surface color so the scale follows the light/dark theme.
function mapTileColor(pct) {
  if (typeof pct !== "number") return "var(--surface-soft)";
  const weight = (Math.min(Math.abs(pct) / 3, 1) * 0.58 + 0.1) * 100;
  const tone = pct >= 0 ? "var(--green)" : "var(--red)";
  return `color-mix(in srgb, ${tone} ${weight.toFixed(1)}%, var(--surface-soft))`;
}

// Squarified treemap (Bruls et al.): places value-weighted items into rect,
// keeping tile aspect ratios near 1. Returns {item, x, y, w, h} rows.
function squarify(items, rect) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0 || rect.w <= 4 || rect.h <= 4) return [];
  const scale = (rect.w * rect.h) / total;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const placed = [];
  let x = rect.x;
  let y = rect.y;
  let w = rect.w;
  let h = rect.h;
  let row = [];
  let rowArea = 0;

  const worst = (areaSum, minArea, maxArea, side) => {
    const sumSq = areaSum * areaSum;
    const sideSq = side * side;
    return Math.max((sideSq * maxArea) / sumSq, sumSq / (sideSq * minArea));
  };
  const layoutRow = () => {
    const side = Math.min(w, h);
    if (side <= 0 || rowArea <= 0) {
      row = [];
      rowArea = 0;
      return;
    }
    const thickness = rowArea / side;
    let offset = 0;
    for (const entry of row) {
      const length = (entry.area / rowArea) * side;
      if (w <= h) {
        placed.push({ item: entry.item, x: x + offset, y, w: length, h: thickness });
      } else {
        placed.push({ item: entry.item, x, y: y + offset, w: thickness, h: length });
      }
      offset += length;
    }
    if (w <= h) {
      y += thickness;
      h -= thickness;
    } else {
      x += thickness;
      w -= thickness;
    }
    row = [];
    rowArea = 0;
  };

  for (const item of sorted) {
    const area = Math.max(item.value * scale, 0.5);
    const side = Math.min(w, h);
    if (row.length) {
      const areas = row.map((entry) => entry.area);
      const minArea = Math.min(...areas);
      const maxArea = Math.max(...areas);
      const current = worst(rowArea, minArea, maxArea, side);
      const next = worst(
        rowArea + area,
        Math.min(minArea, area),
        Math.max(maxArea, area),
        side
      );
      if (next > current) layoutRow();
    }
    row.push({ item, area });
    rowArea += area;
  }
  layoutRow();
  return placed;
}

// --- Crypto tape -----------------------------------------------------------
// Every crypto perp on Hyperliquid, auto-synced from the exchange: no YAML entry
// needed, new listings appear on their own. Rows are quote-only (funding, OI,
// 24h volume); clicking one opens the chart via on-demand Hyperliquid candles.
const TAPE_SORT_KEYS = {
  symbol: (row) => row.symbol,
  last: (row) => numericOrNull(row.last),
  pct: (row) => numericOrNull(row.change_pct),
  funding: (row) => numericOrNull(row.funding_rate),
  oi: (row) => numericOrNull(row.open_interest_usd),
  volume: (row) => numericOrNull(row.day_volume_usd),
};

// Panel order mirrors the exchange app baskets; "Other" catches untagged tails.
const TAPE_BASKET_ORDER = ["L1", "DeFi", "AI", "L2", "Memes", "Other"];

// Big baskets (DeFi ~31, L1 ~24) paginate so panels stay scannable.
const TAPE_PAGE_SIZE = 15;
const DEFAULT_TAPE_SORT = { key: "volume", direction: "desc" };

function basketSort(basket) {
  return tapeSorts[basket] || DEFAULT_TAPE_SORT;
}

function renderCryptoTape(tape) {
  const configured = new Set();
  (latestData?.groups || []).forEach((group) => {
    if (groupCategory(group) === "crypto") {
      (group.assets || []).forEach((asset) => configured.add(asset.symbol));
    }
  });
  const rows = tape.filter((row) => !configured.has(row.symbol));
  const query = marketSearchQuery.toLowerCase();
  const visible = query
    ? rows.filter((row) => matchesTapeQuery(row, query))
    : rows;
  const counts = { visible: visible.length, total: rows.length };

  if (!visible.length) {
    const copy = rows.length ? "No matching perps" : "";
    const currentEmpty = cryptoTapeElement.querySelector(":scope > .empty-state");
    if (!copy) {
      if (cryptoTapeElement.childElementCount) cryptoTapeElement.replaceChildren();
    } else if (
      cryptoTapeElement.childElementCount !== 1 ||
      !currentEmpty ||
      currentEmpty.textContent !== copy
    ) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = copy;
      cryptoTapeElement.replaceChildren(empty);
    }
    return counts;
  }

  cryptoTapeElement.querySelector(":scope > .empty-state")?.remove();
  const baskets = new Map();
  visible.forEach((row) => {
    const basket = TAPE_BASKET_ORDER.includes(row.basket) ? row.basket : "Other";
    if (!baskets.has(basket)) baskets.set(basket, []);
    baskets.get(basket).push(row);
  });
  const existingPanels = new Map(
    Array.from(cryptoTapeElement.querySelectorAll(":scope > .tape-panel")).map((panel) => [
      panel.dataset.basket,
      panel,
    ])
  );
  let previousPanel = null;
  TAPE_BASKET_ORDER.filter((basket) => baskets.has(basket)).forEach((basket) => {
    const sortedRows = sortedTapeRows(baskets.get(basket), basketSort(basket));
    const panel = existingPanels.get(basket) || createTapePanel(basket, sortedRows);
    existingPanels.delete(basket);
    reconcileTapePanel(panel, basket, sortedRows);
    const anchor = previousPanel
      ? previousPanel.nextElementSibling
      : cryptoTapeElement.firstElementChild;
    if (panel !== anchor) cryptoTapeElement.insertBefore(panel, anchor);
    previousPanel = panel;
  });
  existingPanels.forEach((panel) => panel.remove());
  return counts;
}

function handleCryptoTapeClick(event) {
  const button = event.target instanceof Element ? event.target.closest("button") : null;
  if (!button || !cryptoTapeElement.contains(button)) return;
  const panel = button.closest(".tape-panel");
  if (!panel) return;
  const basket = panel.dataset.basket || "Other";
  if (button.matches(".group-title button[data-sort-key]")) {
    setTapeSort(basket, button.dataset.sortKey || "volume");
    return;
  }
  if (button.matches(".tape-pager button[data-step]")) {
    tapePages[basket] = Math.max(
      0,
      (tapePages[basket] || 0) + Number(button.dataset.step || 0)
    );
    renderBoard(latestData);
    return;
  }
  if (button.classList.contains("asset-row")) {
    openTapeChart(button.dataset.symbol || "");
  }
}

function createTapePanel(basket, rows) {
  const template = document.createElement("template");
  template.innerHTML = tapeBasketMarkup(basket, rows).trim();
  return template.content.firstElementChild;
}

function reconcileTapePanel(panel, basket, rows) {
  const pageCount = Math.max(1, Math.ceil(rows.length / TAPE_PAGE_SIZE));
  const page = Math.min(tapePages[basket] || 0, pageCount - 1);
  tapePages[basket] = page;
  const start = page * TAPE_PAGE_SIZE;
  const pageRows = rows.slice(start, start + TAPE_PAGE_SIZE);
  const sort = basketSort(basket);
  const headerDefinitions = [
    [basket, "symbol"],
    ["Last", "last"],
    ["24h %", "pct"],
    ["Fund", "funding"],
    ["OI", "oi"],
    ["24h Vol", "volume"],
  ];
  const header = panel.querySelector(":scope > .group-title");
  header.querySelectorAll("button[data-sort-key]").forEach((button, index) => {
    const [label, sortKey] = headerDefinitions[index];
    const active = sort.key === sortKey;
    const direction = sort.direction === "asc" ? "ascending" : "descending";
    button.dataset.sortKey = sortKey;
    button.classList.toggle("active-sort", active);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute(
      "aria-label",
      active ? `Sorted by ${label}, ${direction} — click to flip` : `Sort by ${label}`
    );
    button.title = `Sort by ${label}`;
    button.textContent = label;
  });
  const sessionChip = header.querySelector(".session-chip");
  sessionChip.textContent = String(rows.length);
  sessionChip.title = `${rows.length} perps · Hyperliquid basket · trades 24/7`;

  const existingRows = Array.from(panel.querySelectorAll(":scope > .asset-row"));
  const rowsBySymbol = new Map(existingRows.map((row) => [row.dataset.symbol, row]));
  const nextSymbols = new Set(pageRows.map((row) => row.symbol));
  let previousRow = header;
  pageRows.forEach((data) => {
    const row = rowsBySymbol.get(data.symbol) || createTapeRow(data);
    updateTapeRow(row, data);
    const anchor = previousRow.nextElementSibling;
    if (row !== anchor) panel.insertBefore(row, anchor);
    previousRow = row;
  });
  existingRows.forEach((row) => {
    if (!nextSymbols.has(row.dataset.symbol)) row.remove();
  });

  let pager = panel.querySelector(":scope > .tape-pager");
  if (pageCount === 1) {
    pager?.remove();
    return;
  }
  if (!pager) {
    pager = document.createElement("div");
    pager.className = "tape-pager";
    pager.innerHTML =
      '<button type="button" data-step="-1" aria-label="Previous page">‹</button>' +
      "<span></span>" +
      '<button type="button" data-step="1" aria-label="Next page">›</button>';
  }
  const pagerButtons = pager.querySelectorAll("button");
  pagerButtons[0].disabled = page === 0;
  pager.querySelector("span").textContent =
    `${start + 1}–${start + pageRows.length} of ${rows.length}`;
  pagerButtons[1].disabled = page >= pageCount - 1;
  if (pager !== panel.lastElementChild) panel.appendChild(pager);
}

function createTapeRow(data) {
  const template = document.createElement("template");
  template.innerHTML = tapeRowMarkup(data).trim();
  return template.content.firstElementChild;
}

function updateTapeRow(row, data) {
  const rate = typeof data.funding_rate === "number" ? data.funding_rate : null;
  const fundingText = formatFundingRate(rate) ?? "--";
  const tone = fundingTone(rate);
  const aprClass = tone === "negative" ? "tone-negative" : tone === "positive" ? "tone-positive" : "";
  const cells = row.children;
  row.className = "asset-row";
  row.dataset.symbol = data.symbol;
  row.setAttribute("aria-label", `${data.symbol} chart`);
  cells[0].className = "symbol-cell";
  cells[0].querySelector("strong").textContent = data.symbol;
  syncSymbolLogo(
    cells[0].querySelector(".symbol-head") || cells[0],
    data.symbol,
    "crypto_perp",
  );
  const previousLast = numericOrNull(cells[1].dataset.value);
  cells[1].className = "last-cell";
  cells[1].title = "Last trade";
  cells[1].textContent = formatPrice(data.last);
  if (typeof data.last === "number") cells[1].dataset.value = String(data.last);
  else delete cells[1].dataset.value;
  if (previousLast !== null && typeof data.last === "number" && data.last !== previousLast) {
    flashCell(cells[1], data.last - previousLast);
  }
  cells[2].className = changeClass(data.change_pct);
  cells[2].textContent = formatSignedPct(data.change_pct);
  cells[3].className = `tape-funding ${aprClass}`;
  cells[3].title = fundingTitle(rate);
  cells[3].textContent = fundingText;
  cells[4].className = "tape-oi";
  cells[4].title = "Open interest";
  cells[4].textContent = data.open_interest_usd
    ? `$${formatCompactPrice(data.open_interest_usd)}`
    : "--";
  cells[5].className = "tape-volume";
  cells[5].title = "24h notional volume";
  cells[5].textContent = data.day_volume_usd
    ? `$${formatCompactPrice(data.day_volume_usd)}`
    : "--";
}

function matchesTapeQuery(row, query) {
  return (
    row.symbol.toLowerCase().includes(query) ||
    String(row.basket || "").toLowerCase().includes(query)
  );
}

function tapeBasketMarkup(basket, rows) {
  const pageCount = Math.max(1, Math.ceil(rows.length / TAPE_PAGE_SIZE));
  const page = Math.min(tapePages[basket] || 0, pageCount - 1);
  tapePages[basket] = page;
  const start = page * TAPE_PAGE_SIZE;
  const pageRows = rows.slice(start, start + TAPE_PAGE_SIZE);
  const sort = basketSort(basket);
  const header = (label, sortKey) => tapeHeaderButton(label, sortKey, sort);
  const pager =
    pageCount > 1
      ? `<div class="tape-pager">
          <button type="button" data-step="-1" ${page === 0 ? "disabled" : ""} aria-label="Previous page">‹</button>
          <span>${start + 1}–${start + pageRows.length} of ${rows.length}</span>
          <button type="button" data-step="1" ${page >= pageCount - 1 ? "disabled" : ""} aria-label="Next page">›</button>
        </div>`
      : "";
  return `<section class="group-panel tape-panel" data-basket="${escapeHtml(basket)}">
    <div class="group-title">
      <span>${header(basket, "symbol")}<em class="session-chip" data-state="open" title="${rows.length} perps · Hyperliquid basket · trades 24/7">${rows.length}</em></span>
      <span>${header("Last", "last")}</span>
      <span>${header("24h %", "pct")}</span>
      <span>${header("Fund", "funding")}</span>
      <span>${header("OI", "oi")}</span>
      <span>${header("24h Vol", "volume")}</span>
    </div>
    ${pageRows.map(tapeRowMarkup).join("")}
    ${pager}
  </section>`;
}

function tapeHeaderButton(label, sortKey, sort) {
  const active = sort.key === sortKey;
  // aria-sort is only valid on columnheader roles; on buttons announce the
  // active sort via aria-pressed + a direction-aware label instead.
  const dir = sort.direction === "asc" ? "ascending" : "descending";
  const aria = active ? `Sorted by ${label}, ${dir} — click to flip` : `Sort by ${label}`;
  return `<button type="button" data-sort-key="${sortKey}" class="${active ? "active-sort" : ""}" aria-pressed="${active}" aria-label="${escapeHtml(aria)}" title="Sort by ${escapeHtml(label)}">${escapeHtml(label)}</button>`;
}

function setTapeSort(basket, sortKey) {
  const current = basketSort(basket);
  tapeSorts[basket] =
    current.key === sortKey
      ? { key: sortKey, direction: current.direction === "asc" ? "desc" : "asc" }
      : { key: sortKey, direction: sortKey === "symbol" ? "asc" : "desc" };
  tapePages[basket] = 0;
  renderBoard(latestData);
}

function sortedTapeRows(rows, sort) {
  const accessor = TAPE_SORT_KEYS[sort.key] || TAPE_SORT_KEYS.volume;
  const direction = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const aValue = accessor(a);
    const bValue = accessor(b);
    if (typeof aValue === "string" || typeof bValue === "string") {
      return String(aValue).localeCompare(String(bValue)) * direction;
    }
    if (aValue === bValue) return a.symbol.localeCompare(b.symbol);
    if (aValue === null) return 1;
    if (bValue === null) return -1;
    return (aValue - bValue) * direction;
  });
}

function tapeRowMarkup(row) {
  const rate = typeof row.funding_rate === "number" ? row.funding_rate : null;
  const aprText = formatFundingRate(rate) ?? "--";
  const tone = fundingTone(rate);
  const aprClass = tone === "negative" ? "tone-negative" : tone === "positive" ? "tone-positive" : "";
  return `<button type="button" class="asset-row" data-symbol="${escapeHtml(row.symbol)}" aria-label="${escapeHtml(row.symbol)} chart">
    <span class="symbol-cell"><span class="symbol-head">${symbolLogoHtml(row.symbol, "crypto_perp")}<strong>${escapeHtml(row.symbol)}</strong></span></span>
    <span class="last-cell" title="Last trade">${escapeHtml(formatPrice(row.last))}</span>
    <span class="${changeClass(row.change_pct)}">${escapeHtml(formatSignedPct(row.change_pct))}</span>
    <span class="tape-funding ${aprClass}" title="${escapeHtml(fundingTitle(rate))}">${escapeHtml(aprText)}</span>
    <span class="tape-oi" title="Open interest">${row.open_interest_usd ? `$${escapeHtml(formatCompactPrice(row.open_interest_usd))}` : "--"}</span>
    <span class="tape-volume" title="24h notional volume">${row.day_volume_usd ? `$${escapeHtml(formatCompactPrice(row.day_volume_usd))}` : "--"}</span>
  </button>`;
}

function openTapeChart(symbol, options = {}) {
  if (!symbol) return;
  const row = (latestData?.crypto_tape || []).find((entry) => entry.symbol === symbol);
  const last = numericOrNull(row?.last);
  const changePct = numericOrNull(row?.change_pct);
  openChart(
    {
      symbol,
      type: "crypto_perp",
      quote: {
        provider: "hyperliquid",
        last,
        change_pct: changePct,
        previous_close:
          last !== null && changePct !== null && changePct > -100
            ? last / (1 + changePct / 100)
            : null,
        funding_rate: row?.funding_rate ?? null,
        open_interest_usd: row?.open_interest_usd ?? null,
      },
    },
    options
  );
}

function toggleMarketLayout() {
  marketLayout = marketLayout === "flat" ? "grouped" : "flat";
  if (marketLayout === "flat" && marketSort.key === "configured") {
    marketSort = { key: "pct", direction: "desc" };
  }
  syncLayoutButtons();
  renderBoard(latestData);
  syncUrlState();
}

function toggleMarketMap() {
  marketLayout = marketLayout === "map" ? "grouped" : "map";
  syncLayoutButtons();
  renderBoard(latestData);
  syncUrlState();
}

function syncLayoutButtons() {
  marketLayoutToggle.setAttribute("aria-pressed", String(marketLayout === "flat"));
  marketLayoutToggle.textContent = marketLayout === "flat" ? "Grouped" : "Flat";
  marketLayoutToggle.title =
    marketLayout === "flat"
      ? "Back to sector groups"
      : "Flatten all groups into one sortable movers table";
  marketMapToggle.setAttribute("aria-pressed", String(marketLayout === "map"));
  marketMapToggle.textContent = marketLayout === "map" ? "Grouped" : "Map";
  marketMapToggle.title =
    marketLayout === "map"
      ? "Back to sector groups"
      : "Treemap: tile area tracks traded dollar volume (square-root scale), color is the 1D% move";
  marketMapLegend.hidden = marketLayout !== "map";
}

function flatGroups(groups) {
  const seen = new Set();
  const assets = [];
  for (const group of visibleGroups(groups)) {
    for (const asset of group.assets) {
      if (seen.has(asset.symbol)) continue;
      seen.add(asset.symbol);
      assets.push({ ...asset, groupLabel: displayGroupName(group.name) });
    }
  }
  return assets.length ? [{ name: "__ALL__", assets }] : [];
}

function ensureGroupPanel(groupName, isCrypto = false) {
  let panel = board.querySelector(`.group-panel[data-group="${cssEscape(groupName)}"]`);
  if (!panel) {
    panel = document.createElement("section");
    panel.className = "group-panel";
    panel.dataset.group = groupName;

    const header = document.createElement("div");
    header.className = "group-title";
    header.append(
      groupHeaderCell(displayGroupName(groupName), "symbol"),
      groupHeaderCell("Last", "last"),
      groupHeaderCell("Abs", "abs"),
      groupHeaderCell("1D %", "pct"),
      groupHeaderCell("\u0394Open", "open"),
      groupHeaderCell("RVOL", "rvol"),
      groupHeaderCell("Trend", "trend")
    );
    panel.appendChild(header);
  }
  syncDayChangeHeaders(panel, isCrypto);
  return panel;
}

function syncDayChangeHeaders(panel, isCrypto) {
  // Crypto panels replace ΔOpen with the exchange's rolling 24h change and
  // anchor "1D %" to the UTC day. Synced on every render because the flat
  // "__ALL__" panel is reused across category tabs.
  const variant = isCrypto ? "crypto" : "tradfi";
  if (panel.dataset.dayVariant === variant) return;
  panel.dataset.dayVariant = variant;
  const pctButton = panel.querySelector('.group-title button[data-sort-key="pct"]');
  const openButton = panel.querySelector('.group-title button[data-sort-key="open"]');
  if (pctButton) {
    pctButton.title = isCrypto ? "Move since UTC midnight · click to sort" : "Sort by 1D %";
  }
  if (openButton) {
    openButton.textContent = isCrypto ? "24h %" : "\u0394Open";
    openButton.title = isCrypto
      ? "Rolling 24h change (exchange window) · click to sort"
      : "Change since today's open · click to sort";
  }
}

function updateGroupSessionChip(panel, assets) {
  const firstCell = panel.querySelector(".group-title span");
  if (!firstCell) return;
  let chip = firstCell.querySelector(".session-chip");
  const info = groupSessionChip(assets);
  if (!info) {
    chip?.remove();
    return;
  }
  if (!chip) {
    chip = document.createElement("em");
    chip.className = "session-chip";
    firstCell.appendChild(chip);
  }
  chip.textContent = info.text;
  chip.title = info.title;
  chip.dataset.state = info.state;
}

function groupHeaderCell(label, sortKey) {
  const cell = document.createElement("span");
  if (sortKey === "source" || sortKey === "trend") {
    cell.textContent = label;
    return cell;
  }
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.sortKey = sortKey;
  button.textContent = label;
  button.title = sortKey === "open" ? "Change since today's open · click to sort" : `Sort by ${label}`;
  button.addEventListener("click", () => setMarketSort(sortKey));
  cell.appendChild(button);
  return cell;
}

function setMarketSort(sortKey) {
  if (marketSort.key === sortKey) {
    marketSort = {
      key: sortKey,
      direction: marketSort.direction === "asc" ? "desc" : "asc",
    };
  } else {
    marketSort = {
      key: sortKey,
      direction: sortKey === "symbol" ? "asc" : "desc",
    };
  }
  renderBoard(latestData);
}

function updateSortHeaders() {
  board.querySelectorAll(".group-panel:not(.tape-panel) .group-title button").forEach((button) => {
    const active = button.dataset.sortKey === marketSort.key;
    button.classList.toggle("active-sort", active);
    button.setAttribute("aria-pressed", String(active));
    button.removeAttribute("aria-sort");
  });
}

function sortedAssets(assets) {
  if (marketSort.key === "configured") return [...assets];
  return [...assets].sort((a, b) => {
    const direction = marketSort.direction === "asc" ? 1 : -1;
    if (marketSort.key === "symbol") {
      return a.symbol.localeCompare(b.symbol) * direction;
    }
    const aValue = sortValue(a, marketSort.key);
    const bValue = sortValue(b, marketSort.key);
    if (aValue === bValue) return a.symbol.localeCompare(b.symbol);
    if (aValue === null) return 1;
    if (bValue === null) return -1;
    return (aValue - bValue) * direction;
  });
}

function sortValue(asset, key) {
  const quote = asset.quote || {};
  // Crypto rows swap the two day-change columns: "1D %" holds the UTC-day
  // move and the old ΔOpen slot holds the exchange's rolling 24h change
  // (Hyperliquid's rolling 24h change) — mirror that here so sorting follows
  // the displayed values.
  const crypto = isCryptoAsset(asset.type);
  if (key === "last") return numericOrNull(displayQuoteValue(quote, "last"));
  if (key === "abs") return numericOrNull(displayQuoteValue(quote, "change_abs"));
  if (key === "pct") {
    return crypto
      ? numericOrNull(asset.summary?.open_change_pct)
      : numericOrNull(displayQuoteValue(quote, "change_pct"));
  }
  if (key === "rvol") return numericOrNull(asset.summary?.rvol);
  if (key === "open") {
    return crypto
      ? numericOrNull(displayQuoteValue(quote, "change_pct"))
      : numericOrNull(asset.summary?.open_change_pct);
  }
  return null;
}

function visibleGroups(groups) {
  return groups
    .filter((group) => !activeGroupFilter || group.name === activeGroupFilter)
    .map((group) => ({
      ...group,
      assets: (group.assets || []).filter((asset) => assetMatchesFilter(asset, group.name)),
    }))
    .filter((group) => group.assets.length);
}

function assetMatchesFilter(asset, groupName) {
  if (!marketSearchQuery) return true;
  const haystack = [
    asset.symbol,
    asset.name,
    asset.exchange,
    asset.type,
    displayGroupName(groupName),
  ].filter(Boolean).join(" ").toLowerCase();
  return haystack.includes(marketSearchQuery.toLowerCase());
}

function countAssets(groups) {
  return groups.reduce((total, group) => total + (group.assets || []).length, 0);
}

function updateMarketFilterStatus(visibleCount, totalCount) {
  const filters = [];
  if (activeGroupFilter) filters.push(displayGroupName(activeGroupFilter));
  if (marketSearchQuery) filters.push(`"${marketSearchQuery}"`);
  marketFilterStatus.textContent = filters.length
    ? `${visibleCount}/${totalCount} shown · ${filters.join(" · ")}`
    : `${totalCount} markets`;
  marketFilterClear.hidden = !filters.length;
}

function scheduleMarketSearch() {
  if (marketSearchTimer !== null) window.clearTimeout(marketSearchTimer);
  marketSearchTimer = window.setTimeout(flushPendingMarketSearch, 120);
}

function flushPendingMarketSearch() {
  if (marketSearchTimer !== null) {
    window.clearTimeout(marketSearchTimer);
    marketSearchTimer = null;
  }
  const query = marketSearch.value.trim();
  if (query === marketSearchQuery) return;
  marketSearchQuery = query;
  renderBoard(latestData);
  syncUrlState();
}

function cancelPendingMarketSearch() {
  if (marketSearchTimer === null) return;
  window.clearTimeout(marketSearchTimer);
  marketSearchTimer = null;
}

function clearMarketFilters() {
  cancelPendingMarketSearch();
  activeGroupFilter = "";
  marketSearchQuery = "";
  marketSearch.value = "";
  renderBoard(latestData);
  syncUrlState();
}

function focusFirstMarketRow() {
  const row = board.querySelector(".asset-row");
  if (row) row.focus();
}

function moveMarketRowFocus(step) {
  const rows = Array.from(board.querySelectorAll(".asset-row"));
  if (!rows.length) return;
  const currentIndex = rows.indexOf(document.activeElement);
  const nextIndex = currentIndex === -1 ? (step > 0 ? 0 : rows.length - 1) : currentIndex + step;
  const target = rows[Math.max(0, Math.min(rows.length - 1, nextIndex))];
  target.focus();
  target.scrollIntoView({ block: "nearest" });
}

async function openEditor() {
  openDialog(editorModal, groupNameInput);
  setEditorStatus("");
  await fetchWatchlistConfig();
}

function closeEditor() {
  closeDialog(editorModal);
}

async function fetchWatchlistConfig() {
  try {
    const response = await fetch("/api/groups");
    if (!response.ok) throw new Error("groups_failed");
    watchlistConfig = await response.json();
    renderEditor();
    setEditorStatus("");
  } catch (error) {
    setEditorStatus("Unable to load universe");
  }
}

function renderEditor() {
  const groups = watchlistConfig?.groups || [];
  assetGroupSelect.replaceChildren(
    ...groups.map((group) => {
      const option = document.createElement("option");
      option.value = group.name;
      option.textContent = displayGroupName(group.name);
      return option;
    })
  );
  assetForm.querySelector("button").disabled = groups.length === 0;

  editorList.replaceChildren(
    ...groups.map((group) => {
      const section = document.createElement("section");
      section.className = "editor-group";

      const header = document.createElement("div");
      header.className = "editor-group-header";
      const title = document.createElement("strong");
      title.textContent = displayGroupName(group.name);
      const removeGroup = document.createElement("button");
      removeGroup.type = "button";
      removeGroup.textContent = "Remove";
      removeGroup.dataset.group = group.name;
      removeGroup.addEventListener("click", () => removeGroupByName(group.name));
      header.append(title, removeGroup);
      section.appendChild(header);

      const assets = document.createElement("div");
      assets.className = "editor-assets";
      (group.assets || []).forEach((asset) => assets.appendChild(renderEditorAsset(group.name, asset)));
      if (!group.assets?.length) {
        const empty = document.createElement("div");
        empty.className = "editor-empty";
        empty.textContent = "No assets";
        assets.appendChild(empty);
      }
      section.appendChild(assets);
      return section;
    })
  );
}

function renderEditorAsset(groupName, asset) {
  const row = document.createElement("div");
  row.className = "editor-asset";
  const label = document.createElement("span");
  label.textContent = [asset.symbol, asset.type, asset.source, asset.exchange || "", asset.name || ""]
    .filter(Boolean)
    .join(" / ");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Remove";
  remove.dataset.group = groupName;
  remove.dataset.symbol = asset.symbol;
  remove.addEventListener("click", () => removeAsset(groupName, asset.symbol));
  row.append(label, remove);
  return row;
}

async function addGroup(event) {
  event.preventDefault();
  const name = groupNameInput.value.trim();
  if (!name) return;
  const saved = await mutateWatchlists("/api/groups", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  // A failed save (validation, wrong token) keeps the typed name so one
  // character can be fixed instead of retyping the form.
  if (saved) groupNameInput.value = "";
}

async function addAsset(event) {
  event.preventDefault();
  const groupName = assetGroupSelect.value;
  if (!groupName) return;
  const saved = await mutateWatchlists(`/api/groups/${encodeURIComponent(groupName)}/assets`, {
    method: "POST",
    body: JSON.stringify({
      symbol: assetSymbolInput.value,
      type: assetTypeSelect.value,
      source: assetSourceSelect.value,
      exchange: assetExchangeInput.value || null,
      name: assetNameInput.value || null,
    }),
  });
  if (!saved) return;
  assetSymbolInput.value = "";
  assetExchangeInput.value = "";
  assetNameInput.value = "";
}

async function removeGroupByName(groupName) {
  const group = (watchlistConfig?.groups || []).find((item) => item.name === groupName);
  const count = group?.assets?.length || 0;
  const label = displayGroupName(groupName);
  const detail = count ? ` and its ${count} asset${count === 1 ? "" : "s"}` : "";
  if (!window.confirm(`Remove group "${label}"${detail}? This cannot be undone.`)) return;
  await mutateWatchlists(`/api/groups/${encodeURIComponent(groupName)}`, { method: "DELETE" });
}

async function removeAsset(groupName, symbol) {
  await mutateWatchlists(
    `/api/groups/${encodeURIComponent(groupName)}/assets/${encodeURIComponent(symbol)}`,
    { method: "DELETE" }
  );
}

const EDITOR_ERROR_COPY = {
  symbol_not_found: "Symbol not recognized by the selected source — check spelling and source",
  asset_already_exists: "That symbol is already in this group",
  group_not_found: "Group no longer exists — reload the editor",
  group_already_exists: "A group with that name already exists",
  edit_token_required: "Wrong or missing edit token — watchlists are read-only",
  group_name_reserved: "That name is reserved for the built-in macro tape",
};

function editorErrorCopy(detail) {
  return EDITOR_ERROR_COPY[detail] || detail || "Save failed";
}

const EDIT_TOKEN_KEY = "board-edit-token";

async function mutateWatchlists(url, options) {
  setEditorStatus("Saving");
  const send = () =>
    fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(sessionStorage.getItem(EDIT_TOKEN_KEY)
          ? { "X-Edit-Token": sessionStorage.getItem(EDIT_TOKEN_KEY) }
          : {}),
      },
    });
  try {
    let response = await send();
    if (response.status === 401) {
      // The server has an EDIT_TOKEN configured; ask once and retry.
      const token = window.prompt("This board is protected. Enter the edit token:");
      if (token) {
        sessionStorage.setItem(EDIT_TOKEN_KEY, token.trim());
        response = await send();
      }
    }
    if (!response.ok) {
      if (response.status === 401) sessionStorage.removeItem(EDIT_TOKEN_KEY);
      const payload = await response.json().catch(() => ({}));
      setEditorStatus(editorErrorCopy(payload.detail));
      return false;
    }
    watchlistConfig = await response.json();
    renderEditor();
    setEditorStatus("Saved");
    await fetchQuotes();
    return true;
  } catch (error) {
    // fetch rejects on network failure; without this the editor wedges on
    // "Saving" with an unhandled rejection.
    setEditorStatus("Network error — changes not saved. Check your connection and retry.");
    return false;
  }
}

function syncSourceToType() {
  if (assetTypeSelect.value === "crypto_perp") assetSourceSelect.value = "hyperliquid";
  else if (assetSourceSelect.value === "hyperliquid") assetSourceSelect.value = "yahoo";
}

function setEditorStatus(text) {
  editorStatus.textContent = text;
}

function renderRow(asset) {
  const row = document.createElement("button");
  row.type = "button";
  // Resolve at click time: rows are created once (often from the cached
  // payload) and reused across polls, so the closure's asset snapshot goes
  // stale while the cells stay live. Tape rows already resolve this way.
  row.addEventListener("click", () => openChart(findAssetConfig(asset.symbol) || asset));
  updateRow(row, asset, { initial: true });
  return row;
}

function displayQuote(quote) {
  return {
    last: displayQuoteValue(quote, "last"),
    previous_close: displayQuoteValue(quote, "previous_close"),
    change_abs: displayQuoteValue(quote, "change_abs"),
    change_pct: displayQuoteValue(quote, "change_pct"),
    currency: quote.display_currency || quote.currency,
  };
}

function displayQuoteValue(quote, key) {
  const displayKey = `display_${key}`;
  return typeof quote[displayKey] === "number" ? quote[displayKey] : quote[key];
}

function updateRow(row, asset, options = {}) {
  const quote = asset.quote || {};
  const display = displayQuote(quote);
  row.className = `asset-row${quote.is_stale ? " stale-row" : ""}`;
  row.dataset.symbol = asset.symbol;
  row.dataset.provider = quote.provider || "";
  row.dataset.assetType = asset.type || "";
  row.dataset.name = asset.name || "";
  row.setAttribute("aria-label", `${asset.symbol} chart`);
  const age = quoteAge(quote);
  const ageNote = quote.is_stale ? `Stale quote · last update ${age || "unknown"}` : age ? `Updated ${age}` : "";
  row.title = [`${asset.symbol} ${asset.name || ""}`.trim(), ageNote].filter(Boolean).join(" · ");

  const symbolCell = ensureRowCell(row, "symbol");
  updateSymbolCell(symbolCell, asset);
  updateFundingChip(symbolCell, quote);
  updateValueCell(
    ensureRowCell(row, "last", "last-cell"),
    formatBoardPrice(display.last, quote.error, display.currency),
    display.last,
    "last-cell",
    !options.initial
  );
  updateValueCell(
    ensureRowCell(row, "abs", "change-abs-cell"),
    formatBoardSignedChange(display.change_abs, display.currency),
    display.change_abs,
    "change-abs-cell",
    !options.initial
  );
  // Crypto rows: "1D %" anchors to the UTC day (what ΔOpen used to show)
  // and the old ΔOpen column carries Hyperliquid's rolling 24h change, so each
  // number sits under a truthful label. TradFi rows are unchanged.
  const openChange = numericOrNull(asset.summary?.open_change_pct);
  const rowIsCrypto = isCryptoAsset(asset.type);
  const dayPct = rowIsCrypto ? openChange : numericOrNull(display.change_pct);
  const openCellPct = rowIsCrypto ? numericOrNull(display.change_pct) : openChange;
  updateValueCell(
    ensureRowCell(row, "pct"),
    formatSignedPct(dayPct),
    dayPct,
    changeClass(dayPct),
    !options.initial
  );
  updateValueCell(
    ensureRowCell(row, "open", "open-cell"),
    formatSignedPct(openCellPct),
    openCellPct,
    `open-cell ${changeClass(openCellPct)}`,
    false
  );
  const rvol = numericOrNull(asset.summary?.rvol);
  updateValueCell(
    ensureRowCell(row, "rvol", "rvol-cell"),
    formatRvol(rvol),
    rvol,
    rvolClass(rvol),
    false
  );
  updateSparklineCell(
    ensureRowCell(row, "trend", "sparkline-cell"),
    asset.summary?.sparkline || [],
    Boolean(options.initial)
  );
}

function ensureRowCell(row, key, className = "") {
  let cell = row.querySelector(`[data-cell="${key}"]`);
  if (cell) return cell;
  cell = document.createElement("span");
  cell.dataset.cell = key;
  if (className) cell.className = className;
  row.appendChild(cell);
  return cell;
}

function updateSymbolCell(cell, asset) {
  cell.className = "symbol-cell";
  cell.title = `${asset.symbol} ${asset.name || asset.exchange || asset.type || ""}`.trim();
  let head = cell.querySelector(".symbol-head");
  let name = cell.querySelector("small");
  if (!head) {
    head = document.createElement("span");
    head.className = "symbol-head";
    const symbolElement = document.createElement("strong");
    head.appendChild(symbolElement);
    cell.prepend(head);
  }
  if (!name) {
    name = document.createElement("small");
    cell.appendChild(name);
  }
  head.querySelector("strong").textContent = asset.symbol;
  syncSymbolLogo(head, asset.symbol, asset.type);
  const base = asset.name || asset.exchange || asset.type || "";
  name.textContent = asset.groupLabel ? `${base} · ${asset.groupLabel}` : base;
}

function updateValueCell(cell, text, value, className, shouldFlash) {
  const previous = numericOrNull(cell.dataset.value);
  cell.textContent = text;
  cell.className = className;
  cell.title = text;
  if (typeof value === "number") cell.dataset.value = String(value);
  else delete cell.dataset.value;
  if (shouldFlash && previous !== null && typeof value === "number" && value !== previous) {
    flashCell(cell, value - previous);
  }
}

function updateSparklineCell(cell, values, animate = false) {
  const key = values.join(",");
  if (cell.dataset.sparkKey === key) return;
  cell.dataset.sparkKey = key;
  cell.className = "sparkline-cell";
  cell.title = values.length ? "Recent trend" : "No trend history";
  cell.innerHTML = sparklineSvg(values, animate);
}

function formatRvol(value) {
  return typeof value === "number" ? `${value.toFixed(1)}\u00d7` : "--";
}

function rvolClass(value) {
  if (typeof value !== "number") return "rvol-cell";
  if (value >= 2) return "rvol-cell rvol-hot";
  if (value >= 1.5) return "rvol-cell rvol-warm";
  return "rvol-cell";
}

// Perp funding chip for crypto rows: hourly Hyperliquid rate annualized.
// Negative funding (shorts pay) reads green; hot positive funding reads red.
function updateFundingChip(cell, quote) {
  const rate = typeof quote.funding_rate === "number" ? quote.funding_rate : null;
  let chip = cell.querySelector(".funding-chip");
  if (rate === null) {
    chip?.remove();
    return;
  }
  if (!chip) {
    chip = document.createElement("em");
    chip.className = "funding-chip";
    cell.appendChild(chip);
  }
  const apr = rate * 24 * 365 * 100;
  const oi = typeof quote.open_interest_usd === "number" ? quote.open_interest_usd : null;
  chip.textContent = `F ${formatFundingRate(rate)}${oi ? ` · OI $${formatCompactPrice(oi)}` : ""}`;
  chip.classList.toggle("funding-hot", apr >= 20);
  chip.classList.toggle("funding-negative", apr < 0);
  chip.title =
    fundingTitle(rate) + (oi ? ` · open interest $${formatCompactPrice(oi)}` : "");
}


function sparklineSvg(values, animate = false) {
  const points = Array.isArray(values) ? values.map(Number).filter((value) => Number.isFinite(value)) : [];
  if (points.length < 2) return '<span class="sparkline-empty">--</span>';
  const width = 64;
  const height = 22;
  // One-unit inset keeps the stroke inside the box at the extremes.
  const inset = 1;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((value, index) => {
    const x = (index / (points.length - 1)) * width;
    const y = height - inset - ((value - min) / span) * (height - inset * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const path = coords.join(" ");
  const area = `0,${height} ${path} ${width},${height}`;
  const tone = points[points.length - 1] >= points[0] ? "positive" : "negative";
  return `<svg class="sparkline sparkline-${tone}${animate ? " spark-draw" : ""}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><polygon points="${area}"></polygon><polyline points="${path}"></polyline></svg>`;
}

function filterMarketsByGroup(groupName) {
  if (!groupName) return;
  cancelPendingMarketSearch();
  activeGroupFilter = groupName;
  marketSearchQuery = "";
  marketSearch.value = "";
  const target = (latestData?.groups || []).find((group) => group.name === groupName);
  if (target) {
    marketCategory = groupCategory(target);
    updateCategoryButtons();
  }
  selectView("markets");
  renderBoard(latestData);
  syncUrlState();
}

function openChart(asset, options = {}) {
  const symbol = asset?.symbol || "";
  const name = asset?.name || symbol;
  const provider = asset?.quote?.provider || asset?.provider || "";
  const assetType = asset?.type || asset?.asset_type || "";
  activeSymbol = symbol;
  setFocusedSymbol(symbol, { sync: false });
  activeAsset = asset || null;
  activeHistoryContext = null;
  chartContextLoading = false;
  optionsLoadToken += 1;
  optionsPanelState = null;
  optionsProfileMode = "gex";
  const requestedInterval = options.interval || "1d";
  const timeframeButton =
    intervalButtons.find((item) => item.dataset.interval === requestedInterval) ||
    intervalButtons.find((item) => item.dataset.interval === "1d");
  activeInterval = timeframeButton?.dataset.interval || "1d";
  activeRange = timeframeButton?.dataset.range || "1y";
  intervalButtons.forEach((item) => item.classList.toggle("active", item === timeframeButton));
  updateIntradayAvailability(assetType);
  chartTitle.innerHTML = `${symbolLogoHtml(symbol, assetType, 18)}${escapeHtml(symbol)}`;
  updateChartWatchToggle();
  chartSubtitle.textContent = [name, sourceLabels[provider] || provider].filter(Boolean).join(" / ");
  openDialog(modal, modalClose);
  loadChart(symbol, activeRange, activeInterval);
  syncUrlState();
  if (isCryptoAsset(assetType)) {
    hideProfilePanel();
  } else {
    showProfilePanel();
    setProfileLoading(symbol, asset);
    loadAssetProfile(symbol);
    if (supportsOptionsAsset(asset)) {
      setOptionsLoading(symbol);
      loadOptionsSnapshot(symbol);
    }
  }
}

function updateIntradayAvailability(assetType) {
  const continuous = isCryptoAsset(assetType) || isContinuousHyperliquidAsset(activeAsset);
  const session = continuous
    ? null
    : sessionState(EXCHANGE_SESSIONS[String(activeAsset?.exchange || "").toUpperCase()] || "us");
  const closed = !continuous && session && session.state !== "open";
  intervalButtons.forEach((button) => {
    if (!("intraday" in button.dataset)) return;
    button.classList.toggle("session-closed", Boolean(closed));
    button.title = closed
      ? `${session.label} market ${SESSION_STATE_COPY[session.state].toLowerCase()} — shows last session's bars`
      : "";
  });
}

function closeModal() {
  if (!closeDialog(modal)) return;
  closeCandleStream();
  chartLoadToken += 1;
  optionsLoadToken += 1;
  optionsPanelState = null;
  activeSymbol = null;
  activeAsset = null;
  activeHistoryContext = null;
  chartContextLoading = false;
  if (chart) {
    chart.remove();
    chart = null;
    chartCandleSeries = null;
    chartMovingAverageSeries = [];
    chartVolumeSeries = null;
    chartVolumeBars = [];
    chartPreviousCloseLine = null;
  }
  showProfilePanel();
  profileElement.innerHTML = '<div class="profile-empty">Select an asset to load profile data</div>';
  resetProfileScroll();
  syncUrlState();
}

function ensureChartLibrary() {
  // lightweight-charts (~52KB gz) is only needed once a chart opens;
  // loading it lazily keeps it off the initial page load entirely.
  if (window.LightweightCharts) return Promise.resolve();
  if (!chartLibPromise) {
    chartLibPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/static/vendor/lightweight-charts.standalone.production.js?v=20260702-8";
      script.onload = () => resolve();
      script.onerror = () => {
        chartLibPromise = null;
        reject(new Error("Chart library unavailable"));
      };
      document.head.appendChild(script);
    });
  }
  return chartLibPromise;
}

async function loadChart(symbol, range, interval) {
  const requestId = chartLoadToken + 1;
  chartLoadToken = requestId;
  closeCandleStream();
  chartLastBarTime = null;
  chartContextLoading = true;
  activeHistoryContext = null;
  chartError.hidden = true;
  chartError.textContent = "";
  chartElement.innerHTML = chartLoadingMarkup("Loading chart data");
  updateProfileMarketContext();
  if (chart) {
    chart.remove();
    chart = null;
    chartCandleSeries = null;
    chartMovingAverageSeries = [];
    chartVolumeSeries = null;
    chartVolumeBars = [];
    chartPreviousCloseLine = null;
  }

  try {
    const [response] = await Promise.all([
      fetch(`/api/history/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}`),
      ensureChartLibrary(),
    ]);
    if (!response.ok) throw new Error("history_failed");
    const payload = await response.json();
    if (activeSymbol !== symbol || requestId !== chartLoadToken) return;
    const rawBars = payload.bars || [];
    const normalizedBars = rawBars
      .map((bar) => ({
        time: toChartTime(bar.timestamp, interval),
        open: numericOrNull(bar.open),
        high: numericOrNull(bar.high),
        low: numericOrNull(bar.low),
        close: numericOrNull(bar.close),
        volume: numericOrNull(bar.volume),
      }))
      // Number(null) is 0 and would drag the price scale to zero, so OHLC
      // goes through numericOrNull and incomplete bars drop before setData.
      .filter((bar) => Number.isFinite(bar.open) && Number.isFinite(bar.high) && Number.isFinite(bar.low) && Number.isFinite(bar.close));
    // Daily providers can overlap the midnight and exchange-session forms of
    // the same date. Lightweight Charts requires strictly unique times; keep
    // the later payload row for each canonical chart time.
    const bars = [...new Map(normalizedBars.map((bar) => [bar.time, bar])).values()];
    if (!bars.length) throw new Error("No history available");
    chartElement.replaceChildren();
    renderChart(bars, interval);
    chartLastBarTime = bars[bars.length - 1].time;
    openCandleStream(symbol, interval);
    activeHistoryContext = profileMarketContextFromHistory(rawBars);
    chartContextLoading = false;
    updateProfileMarketContext();
    chartSubtitle.textContent = chartSubtitleText(symbol, range, interval, rawBars, bars.length);
    scheduleChartResize();
  } catch (error) {
    if (activeSymbol !== symbol || requestId !== chartLoadToken) return;
    // renderChart assigns the global before wiring series; a throw mid-build
    // must dispose it here or the instance leaks (token check above proves
    // this call still owns it — a stale call never reaches renderChart).
    if (chart) {
      chart.remove();
      chart = null;
      chartCandleSeries = null;
      chartMovingAverageSeries = [];
      chartVolumeSeries = null;
      chartVolumeBars = [];
      chartPreviousCloseLine = null;
    }
    chartContextLoading = false;
    activeHistoryContext = null;
    updateProfileMarketContext();
    chartElement.replaceChildren();
    chartError.textContent = error.message === "No history available" ? error.message : "Chart unavailable";
    chartError.hidden = false;
  }
}

const INTRADAY_INTERVALS = new Set(["1m", "5m", "15m", "30m", "1h", "4h"]);

const TIMEFRAME_LABELS = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "30m": "30m",
  "1h": "1H",
  "4h": "4H",
  "1d": "1D",
  "1wk": "1W",
  "1mo": "1M",
};

function chartSubtitleText(symbol, range, interval, rawBars, barCount) {
  const timeframe = TIMEFRAME_LABELS[interval] || interval;
  const base = `${symbol} / ${timeframe} candles / ${barCount} bars`;
  if (!INTRADAY_INTERVALS.has(interval) || !rawBars.length) return base;
  const first = new Date(rawBars[0].timestamp);
  const last = new Date(rawBars[rawBars.length - 1].timestamp);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) return base;
  const dateFmt = new Intl.DateTimeFormat([], {
    timeZone: DISPLAY_TIME_ZONE,
    month: "short",
    day: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat([], {
    timeZone: DISPLAY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
  const sameDay = formatLocalDate(first) === formatLocalDate(last);
  const window = sameDay
    ? `${dateFmt.format(last)} ${timeFmt.format(first)}–${timeFmt.format(last)}`
    : `${dateFmt.format(first)} ${timeFmt.format(first)} – ${dateFmt.format(last)} ${timeFmt.format(last)}`;
  const ageMs = Date.now() - last.getTime();
  // The last bucket's open time lags by up to one bar width; only flag
  // staleness once the gap clearly exceeds the timeframe itself.
  const barMs =
    { "1m": 6e4, "5m": 3e5, "15m": 9e5, "30m": 18e5, "1h": 36e5, "4h": 144e5 }[interval] || 36e5;
  const staleNote = ageMs > Math.max(2 * 3600 * 1000, 3 * barMs) ? " · prev session" : "";
  return `${base} · ${window}${staleNote}`;
}

const MA_OVERLAYS = [
  { period: 20, colorToken: "--chart-ma-20" },
  { period: 50, colorToken: "--chart-ma-50" },
  { period: 200, colorToken: "--chart-ma-200" },
];

function themeColor(token) {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

function chartThemeColors() {
  return {
    background: themeColor("--chart-bg"),
    text: themeColor("--chart-text"),
    grid: themeColor("--chart-grid"),
    border: themeColor("--chart-border"),
    previous: themeColor("--chart-previous"),
    up: themeColor("--chart-up"),
    down: themeColor("--chart-down"),
    volumeUp: themeColor("--chart-volume-up"),
    volumeDown: themeColor("--chart-volume-down"),
  };
}

// Theme flips restyle every live canvas series in place, preserving the
// current zoom, scroll position, and data.
function restyleLiveCharts() {
  if (!chart && !watchCharts.size) return;
  const colors = chartThemeColors();
  const chartOptions = {
    layout: { background: { color: colors.background }, textColor: colors.text },
    grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
    rightPriceScale: { borderColor: colors.border },
    timeScale: { borderColor: colors.border },
  };
  const candleOptions = {
    upColor: colors.up,
    downColor: colors.down,
    borderUpColor: colors.up,
    borderDownColor: colors.down,
    wickUpColor: colors.up,
    wickDownColor: colors.down,
  };
  if (chart) {
    chart.applyOptions(chartOptions);
    chartCandleSeries?.applyOptions(candleOptions);
    chartMovingAverageSeries.forEach((entry) => {
      entry.series.applyOptions({ color: themeColor(entry.colorToken) });
    });
    if (chartVolumeSeries && chartVolumeBars.length) {
      chartVolumeSeries.setData(volumeSeriesData(chartVolumeBars, colors));
    }
    chartPreviousCloseLine?.applyOptions({ color: colors.previous });
  }
  watchCharts.forEach((entry) => {
    entry.instance.applyOptions(chartOptions);
    entry.series.applyOptions(candleOptions);
  });
}

function renderChart(bars, interval) {
  if (!window.LightweightCharts) throw new Error("Chart library unavailable");
  const chartWidth = chartElement.clientWidth || 900;
  // 260 matches the phone CSS minimum (.chart min-height); a 320 floor
  // inside a 260px container clipped the time axis off-screen.
  const chartHeight = Math.max(chartElement.clientHeight, 260);
  const colors = chartThemeColors();
  chart = window.LightweightCharts.createChart(chartElement, {
    width: chartWidth,
    height: chartHeight,
    layout: { background: { color: colors.background }, textColor: colors.text, attributionLogo: false },
    grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
    rightPriceScale: { borderColor: colors.border, scaleMargins: { top: 0.05, bottom: 0.22 } },
    timeScale: { borderColor: colors.border, timeVisible: !DATE_ONLY_INTERVALS.has(interval) },
    crosshair: { mode: window.LightweightCharts.CrosshairMode.Normal },
  });
  const series = chart.addCandlestickSeries({
    upColor: colors.up,
    downColor: colors.down,
    borderUpColor: colors.up,
    borderDownColor: colors.down,
    wickUpColor: colors.up,
    wickDownColor: colors.down,
  });
  chartCandleSeries = series;
  series.setData(bars);

  const drawnMas = drawMovingAverages(bars);
  drawVolumePane(bars, colors);
  drawPreviousCloseLine(series, interval, colors);
  renderChartLegend(drawnMas);

  chart.timeScale().fitContent();
  scheduleChartResize();
}

function drawMovingAverages(bars) {
  const closes = bars.map((bar) => bar.close);
  const drawn = [];
  MA_OVERLAYS.forEach(({ period, colorToken }) => {
    const color = themeColor(colorToken);
    if (closes.length < period) return;
    const points = [];
    let sum = 0;
    for (let index = 0; index < closes.length; index += 1) {
      sum += closes[index];
      if (index >= period) sum -= closes[index - period];
      if (index >= period - 1) {
        points.push({ time: bars[index].time, value: sum / period });
      }
    }
    const line = chart.addLineSeries({
      color,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    line.setData(points);
    chartMovingAverageSeries.push({ series: line, colorToken });
    drawn.push({ period, color, colorToken });
  });
  return drawn;
}

function drawVolumePane(bars, colors) {
  if (!bars.some((bar) => typeof bar.volume === "number" && bar.volume > 0)) return;
  chartVolumeBars = bars;
  chartVolumeSeries = chart.addHistogramSeries({
    priceScaleId: "volume",
    priceFormat: { type: "volume" },
    priceLineVisible: false,
    lastValueVisible: false,
  });
  chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
  chartVolumeSeries.setData(volumeSeriesData(bars, colors));
}

function volumeSeriesData(bars, colors) {
  return bars
    .filter((bar) => typeof bar.volume === "number")
    .map((bar) => ({
      time: bar.time,
      value: bar.volume,
      color: bar.close >= bar.open ? colors.volumeUp : colors.volumeDown,
    }));
}

function drawPreviousCloseLine(series, interval, colors) {
  if (!INTRADAY_INTERVALS.has(interval)) return;
  const quote = activeAsset?.quote || {};
  const prevClose = numericOrNull(
    typeof quote.display_previous_close === "number" ? quote.display_previous_close : quote.previous_close
  );
  if (prevClose === null || prevClose <= 0) return;
  chartPreviousCloseLine = series.createPriceLine({
    price: prevClose,
    color: colors.previous,
    lineWidth: 1,
    lineStyle: window.LightweightCharts.LineStyle.Dashed,
    axisLabelVisible: true,
    title: "prev close",
  });
}

function renderChartLegend(mas) {
  if (!mas.length) return;
  const legend = document.createElement("div");
  legend.className = "chart-legend";
  legend.innerHTML = mas
    .map(
      ({ period, colorToken }) =>
        `<span><i data-color-token="${escapeHtml(colorToken)}"></i>MA${period}</span>`
    )
    .join("");
  chartElement.appendChild(legend);
}

function setupChartResizeObserver() {
  window.addEventListener("resize", scheduleChartResize);
  if (!("ResizeObserver" in window)) return;
  chartResizeObserver = new ResizeObserver(scheduleChartResize);
  [chartElement, modalShell, profileElement].forEach((element) => {
    if (element) chartResizeObserver.observe(element);
  });
}

function scheduleChartResize() {
  if (!chart || !modal.classList.contains("open")) return;
  if (chartResizeFrame !== null) return;
  chartResizeFrame = window.requestAnimationFrame(() => {
    chartResizeFrame = null;
    resizeChartToContainer();
  });
}

function resizeChartToContainer() {
  if (!chart) return;
  const width = Math.max(1, Math.floor(chartElement.clientWidth || 0));
  const height = Math.max(260, Math.floor(chartElement.clientHeight || 0));
  if (typeof chart.resize === "function") {
    chart.resize(width, height, true);
  } else {
    chart.applyOptions({ width, height });
  }
}

function supportsOptionsAsset(asset) {
  const assetType = String(asset?.type || asset?.asset_type || "");
  const exchange = String(asset?.exchange || "").toUpperCase();
  return ["equity", "etf"].includes(assetType) && (!exchange || US_OPTIONS_EXCHANGES.has(exchange));
}

function setOptionsLoading(symbol) {
  optionsPanelState = { status: "loading", symbol };
  renderOptionsPanel();
}

async function loadOptionsSnapshot(symbol, expiration = "") {
  const requestId = optionsLoadToken + 1;
  optionsLoadToken = requestId;
  try {
    const suffix = expiration ? `?expiration=${encodeURIComponent(expiration)}` : "";
    const response = await fetch(`/api/options/${encodeURIComponent(symbol)}${suffix}`);
    if (!response.ok) {
      let code = "options_unavailable";
      try {
        const errorPayload = await response.json();
        code = errorPayload?.detail || code;
      } catch {
        // The status code is enough; never surface a provider response body.
      }
      throw new Error(code);
    }
    const payload = await response.json();
    if (activeSymbol !== symbol || requestId !== optionsLoadToken) return;
    optionsPanelState = { status: "ready", symbol, payload };
    renderOptionsPanel();
  } catch (error) {
    if (activeSymbol !== symbol || requestId !== optionsLoadToken) return;
    const code = error instanceof Error ? error.message : "options_unavailable";
    // No server-side token means options are intentionally off: drop the
    // section quietly instead of nagging in every equity chart modal.
    if (code === "options_not_configured") {
      optionsPanelState = null;
      renderOptionsPanel();
      return;
    }
    optionsPanelState = { status: "error", symbol, code };
    renderOptionsPanel();
  }
}

function renderOptionsPanel() {
  profileElement.querySelector("[data-options-panel]")?.remove();
  if (!optionsPanelState || !supportsOptionsAsset(activeAsset)) return;

  let html = "";
  if (optionsPanelState.status === "loading") {
    html = `
      <section class="options-snapshot options-loading" data-options-panel aria-label="Options positioning">
        <span class="loading-spinner" aria-hidden="true"></span>
        <span>Loading ${escapeHtml(optionsPanelState.symbol)} option chain</span>
      </section>
    `;
  } else if (optionsPanelState.status === "error") {
    html = optionsErrorMarkup(optionsPanelState.code);
  } else {
    html = optionsSnapshotMarkup(optionsPanelState.payload);
  }
  profileElement.insertAdjacentHTML("afterbegin", html);
  bindOptionsControls();
  resetProfileScroll();
  scheduleChartResize();
}

function optionsErrorMarkup(code) {
  const messages = {
    marketdata_auth_failed: "MarketData.app rejected the configured token.",
    marketdata_entitlement_required: "The MarketData.app account does not include this options data.",
    marketdata_rate_limited: "MarketData.app request limit reached. Try again shortly.",
    marketdata_device_locked: "The MarketData.app token is locked to another device. Release it in the MarketData.app dashboard.",
    marketdata_no_data: "MarketData.app has no chain data for this expiration.",
    options_expirations_unavailable: "No listed option expirations were found.",
    options_expiration_not_found: "That expiration is no longer listed.",
    options_chain_empty: "MarketData.app returned no contracts for this expiration.",
  };
  const message = messages[code] || "The option chain could not be loaded.";
  return `
    <section class="options-snapshot options-unavailable" data-options-panel aria-label="Options positioning unavailable">
      <div>
        <span class="options-kicker">Options positioning</span>
        <strong>Snapshot unavailable</strong>
      </div>
      <span>${escapeHtml(message)}</span>
    </section>
  `;
}

function optionsSnapshotMarkup(payload) {
  const metrics = payload?.metrics || {};
  const quality = payload?.quality || {};
  const expirations = Array.isArray(payload?.expirations) ? payload.expirations : [];
  const selected = payload?.expiration || "";
  const expiryOptions = expirations
    .map(
      (expiration) =>
        `<option value="${escapeHtml(expiration)}"${expiration === selected ? " selected" : ""}>${escapeHtml(formatOptionsExpiry(expiration))}</option>`,
    )
    .join("");
  const netGex = numericOrNull(metrics.net_gex);
  const atmIv = numericOrNull(metrics.atm_iv);
  const putCall = numericOrNull(metrics.put_call_oi);
  const stale = Boolean(payload?.is_stale);
  const sourceLabel = payload?.source === "marketdata" ? "MarketData.app" : "Options data";

  return `
    <section class="options-snapshot${stale ? " is-stale" : ""}" data-options-panel aria-label="Options positioning">
      <header class="options-head">
        <div>
          <span class="options-kicker">Options positioning</span>
          <strong>GEX Snapshot</strong>
          <small>${sourceLabel} · ${escapeHtml(String(quality.greeks_coverage_pct ?? "--"))}% Greeks${stale ? " · stale" : ""}</small>
        </div>
        <label>
          <span>Expiry</span>
          <select data-options-expiration aria-label="Option expiration">${expiryOptions}</select>
        </label>
      </header>
      <div class="options-metrics">
        ${optionsMetric("Spot", formatCurrencyPrice(numericOrNull(payload?.spot), "USD"))}
        ${optionsMetric("ATM IV", atmIv === null ? "--" : formatPlainPct(atmIv * 100))}
        ${optionsMetric("Put / Call OI", putCall === null ? "--" : putCall.toFixed(2))}
        ${optionsMetric("Net GEX", formatSignedCompactDollars(netGex), changeClass(netGex))}
        ${optionsMetric("Call Wall", formatPrice(numericOrNull(metrics.call_wall)), "positive")}
        ${optionsMetric("Put Wall", formatPrice(numericOrNull(metrics.put_wall)), "negative")}
        ${optionsMetric("Max Pain", formatPrice(numericOrNull(metrics.max_pain)))}
      </div>
      <div class="options-profile-head">
        <span>Strike profile</span>
        <div role="group" aria-label="Options profile metric">
          <button type="button" data-options-mode="gex" class="${optionsProfileMode === "gex" ? "active" : ""}" aria-pressed="${optionsProfileMode === "gex"}">GEX</button>
          <button type="button" data-options-mode="oi" class="${optionsProfileMode === "oi" ? "active" : ""}" aria-pressed="${optionsProfileMode === "oi"}">OI</button>
        </div>
      </div>
      ${optionsStrikeProfile(payload)}
      <p class="options-method">Dealer gamma proxy · calls + / puts − · GEX is USD per 1% spot move · open interest updates daily</p>
    </section>
  `;
}

function optionsMetric(label, value, tone = "") {
  return `
    <div class="options-metric">
      <span>${escapeHtml(label)}</span>
      <strong class="${tone}">${escapeHtml(value)}</strong>
    </div>
  `;
}

function optionsStrikeProfile(payload) {
  const allRows = (Array.isArray(payload?.strikes) ? payload.strikes : [])
    .filter((row) => numericOrNull(row?.strike) !== null)
    .sort((left, right) => Number(left.strike) - Number(right.strike));
  if (!allRows.length) return '<div class="options-profile-empty">Strike profile unavailable</div>';

  const spot = numericOrNull(payload?.spot) ?? Number(allRows[0].strike);
  let nearestIndex = 0;
  allRows.forEach((row, index) => {
    if (Math.abs(Number(row.strike) - spot) < Math.abs(Number(allRows[nearestIndex].strike) - spot)) {
      nearestIndex = index;
    }
  });
  const visibleCount = Math.min(13, allRows.length);
  const start = Math.max(0, Math.min(allRows.length - visibleCount, nearestIndex - Math.floor(visibleCount / 2)));
  const rows = allRows.slice(start, start + visibleCount);
  const values =
    optionsProfileMode === "gex"
      ? rows.map((row) => Math.abs(numericOrNull(row.net_gex) ?? 0))
      : rows.flatMap((row) => [numericOrNull(row.call_oi) ?? 0, numericOrNull(row.put_oi) ?? 0]);
  const maxValue = Math.max(...values, 1);
  const atmStrike = Number(rows.reduce((nearest, row) =>
    Math.abs(Number(row.strike) - spot) < Math.abs(Number(nearest.strike) - spot) ? row : nearest,
  ).strike);

  const columns = rows
    .map((row) => {
      const strike = Number(row.strike);
      const isAtm = strike === atmStrike;
      let bars = "";
      let title = "";
      if (optionsProfileMode === "gex") {
        const value = numericOrNull(row.net_gex) ?? 0;
        const magnitude = value === 0 ? 0 : Math.max(2, Math.abs(value) / maxValue * 48);
        const y = value >= 0 ? 50 - magnitude : 50;
        bars = `<svg class="options-profile-bars" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect class="${value >= 0 ? "positive" : "negative"}" x="25" y="${y.toFixed(2)}" width="50" height="${magnitude.toFixed(2)}"></rect></svg>`;
        title = `${formatPrice(strike)}: ${formatSignedCompactDollars(value)} net GEX`;
      } else {
        const callOi = numericOrNull(row.call_oi) ?? 0;
        const putOi = numericOrNull(row.put_oi) ?? 0;
        const callHeight = callOi === 0 ? 0 : Math.max(2, callOi / maxValue * 100);
        const putHeight = putOi === 0 ? 0 : Math.max(2, putOi / maxValue * 100);
        bars = `<svg class="options-profile-bars" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <rect class="call" x="16" y="${(100 - callHeight).toFixed(2)}" width="32" height="${callHeight.toFixed(2)}"></rect>
          <rect class="put" x="52" y="${(100 - putHeight).toFixed(2)}" width="32" height="${putHeight.toFixed(2)}"></rect>
        </svg>`;
        title = `${formatPrice(strike)}: ${formatCompactPrice(callOi)} call OI / ${formatCompactPrice(putOi)} put OI`;
      }
      return `
        <div class="options-strike${isAtm ? " is-atm" : ""}" title="${escapeHtml(title)}">
          <div class="options-bar-field">${bars}</div>
          <span>${escapeHtml(formatPrice(strike))}</span>
        </div>
      `;
    })
    .join("");

  return `
    <div class="options-profile-chart ${optionsProfileMode}" role="img" aria-label="${optionsProfileMode === "gex" ? "Net gamma exposure by strike" : "Call and put open interest by strike"}">
      ${columns}
    </div>
    <div class="options-profile-legend">
      ${
        optionsProfileMode === "gex"
          ? '<span><i class="positive"></i>Positive</span><span><i class="negative"></i>Negative</span>'
          : '<span><i class="call"></i>Calls</span><span><i class="put"></i>Puts</span>'
      }
      <span>ATM highlighted</span>
    </div>
  `;
}

function bindOptionsControls() {
  const expiration = profileElement.querySelector("[data-options-expiration]");
  expiration?.addEventListener("change", () => {
    if (!activeSymbol) return;
    const symbol = activeSymbol;
    const selected = expiration.value;
    setOptionsLoading(symbol);
    loadOptionsSnapshot(symbol, selected);
  });
  profileElement.querySelectorAll("[data-options-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.optionsMode;
      if (!["gex", "oi"].includes(mode) || mode === optionsProfileMode) return;
      optionsProfileMode = mode;
      renderOptionsPanel();
    });
  });
}

function formatOptionsExpiry(value) {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "2-digit",
    timeZone: "UTC",
  });
}

function formatSignedCompactDollars(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "--";
  return `${value >= 0 ? "+" : "-"}$${formatCompactPrice(Math.abs(value))}`;
}

async function loadAssetProfile(symbol) {
  try {
    const response = await fetch(`/api/profile/${encodeURIComponent(symbol)}`);
    if (!response.ok) throw new Error("profile_failed");
    const payload = await response.json();
    if (activeSymbol !== symbol) return;
    renderAssetProfile(payload);
  } catch {
    if (activeSymbol !== symbol) return;
    const summary = activeAsset?.summary || findAssetSummary(symbol);
    profileElement.innerHTML = `
      <div class="profile-empty">
        <strong>Profile unavailable</strong>
        <span>Company data could not be loaded for ${escapeHtml(symbol)}.</span>
      </div>
      ${profileMarketContext(mergedProfileMarketContext(summary), { loading: chartContextLoading })}
    `;
    renderOptionsPanel();
    resetProfileScroll();
    scheduleChartResize();
  }
}

function setProfileLoading(symbol, asset) {
  const summary = asset?.summary || findAssetSummary(symbol);
  profileElement.innerHTML = `
    <div class="profile-empty">
      <span class="loading-spinner" aria-hidden="true"></span>
      <strong>${escapeHtml(symbol)}</strong>
      <span>Loading profile and fundamentals</span>
    </div>
    ${profileMarketContext(mergedProfileMarketContext(summary), { loading: chartContextLoading })}
  `;
  renderOptionsPanel();
  resetProfileScroll();
  scheduleChartResize();
}

function renderAssetProfile(profile) {
  if (isCryptoAsset(profile.asset_type)) {
    hideProfilePanel();
    return;
  }
  showProfilePanel();
  const metrics = Array.isArray(profile.metrics) ? profile.metrics : [];
  const summary = activeAsset?.summary || findAssetSummary(profile.symbol);
  const name = profile.name || profile.symbol || "Asset";
  const meta = [
    profile.sector,
    profile.industry,
    profile.exchange,
  ].filter(Boolean).join(" / ");
  const description = profile.description || "Company description is not available from the current data source.";
  const hasLongDescription = description.length > 340;

  profileElement.innerHTML = `
    <div class="profile-summary">
      <div class="profile-kicker">Profile</div>
      <h3>${escapeHtml(name)} <span>${escapeHtml(profile.symbol || "")}</span></h3>
      <p class="profile-meta">${escapeHtml(meta || profile.asset_type || "Asset")}</p>
      <p id="profile-description-text" class="profile-description">${escapeHtml(description)}</p>
      ${
        hasLongDescription
          ? '<button class="profile-description-toggle" type="button" aria-expanded="false" aria-controls="profile-description-text">More</button>'
          : ""
      }
    </div>
    <div class="profile-metrics">
      ${
        metrics.length
          ? metrics.map(profileMetric).join("")
          : '<div class="profile-empty small">Fundamentals unavailable for this asset.</div>'
      }
    </div>
    ${profileMarketContext(mergedProfileMarketContext(summary), { loading: chartContextLoading })}
  `;
  renderOptionsPanel();
  resetProfileScroll();
  bindProfileDescriptionToggle();
  scheduleChartResize();
}

function resetProfileScroll() {
  profileElement.scrollTop = 0;
  profileElement.querySelectorAll(".profile-summary, .profile-metrics").forEach((element) => {
    element.scrollTop = 0;
  });
}

function profileMetric(metric) {
  return `
    <div class="profile-metric">
      <span>${escapeHtml(metric.label || "")}</span>
      <strong>${escapeHtml(metric.value || "--")}</strong>
    </div>
  `;
}

function profileMarketContext(summary, options = {}) {
  const range = summary?.range_52w;
  const performance = summary?.performance || {};
  const hasRange = range && typeof range.low === "number" && typeof range.high === "number";
  const perfKeys = ["1D", "1W", "1M", "3M", "YTD", "1Y"];
  const hasPerformance = perfKeys.some((key) => typeof performance[key] === "number");
  const isLoading = Boolean(options.loading);
  if (!hasRange && !hasPerformance && !isLoading) return "";

  return `
    <div class="profile-market-context${isLoading ? " is-loading" : ""}" data-profile-context>
      ${hasRange ? profileRangeBar(range) : ""}
      ${
        hasPerformance
          ? `<div class="profile-performance" aria-label="Performance by timeframe">${perfKeys.map((key) => profilePerformanceCell(key, performance[key])).join("")}</div>`
          : ""
      }
      ${isLoading ? profileContextLoadingMarkup(hasRange || hasPerformance ? "Updating chart context" : "Loading chart context") : ""}
    </div>
  `;
}

function mergedProfileMarketContext(summary) {
  const base = summary && typeof summary === "object" ? summary : {};
  const merged = {
    ...base,
    performance: {
      ...(base.performance || {}),
    },
  };
  if (activeHistoryContext?.performance) {
    merged.performance = {
      ...merged.performance,
      ...activeHistoryContext.performance,
    };
  }
  if (activeHistoryContext?.range_52w) {
    merged.range_52w = activeHistoryContext.range_52w;
  }
  return merged;
}

function updateProfileMarketContext() {
  if (!activeSymbol || profileElement.hidden) return;
  const existing = profileElement.querySelector("[data-profile-context]");
  const summary = activeAsset?.summary || findAssetSummary(activeSymbol);
  const html = profileMarketContext(mergedProfileMarketContext(summary), { loading: chartContextLoading });
  if (existing) {
    if (html) {
      existing.outerHTML = html;
    } else {
      existing.remove();
    }
  } else if (html) {
    profileElement.insertAdjacentHTML("beforeend", html);
  }
  scheduleChartResize();
}

function profileMarketContextFromHistory(rawBars) {
  const rows = normalizeHistoryRows(rawBars);
  if (!rows.length) return {};
  const quote = activeAsset?.quote || {};
  const current = numericOrNull(quote.display_last) ?? numericOrNull(quote.last) ?? rows[rows.length - 1].close;
  const performance = {};
  const quoteChangePct = numericOrNull(quote.display_change_pct) ?? numericOrNull(quote.change_pct);
  if (quoteChangePct !== null) {
    performance["1D"] = quoteChangePct;
  } else {
    addLookbackReturn(performance, "1D", rows, current, 1);
  }
  addLookbackReturn(performance, "1W", rows, current, 7);
  addLookbackReturn(performance, "1M", rows, current, 31);
  addLookbackReturn(performance, "3M", rows, current, 93);
  addYtdReturn(performance, rows, current);
  addLookbackReturn(performance, "1Y", rows, current, 366);
  return { performance };
}

function normalizeHistoryRows(rawBars) {
  return (Array.isArray(rawBars) ? rawBars : [])
    .map((bar) => ({
      timestamp: new Date(bar.timestamp),
      close: Number(bar.close),
    }))
    .filter((bar) => Number.isFinite(bar.timestamp.getTime()) && Number.isFinite(bar.close) && bar.close > 0)
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
}

function addLookbackReturn(performance, label, rows, current, lookbackDays) {
  const value = returnFromLookback(rows, current, lookbackDays);
  if (typeof value === "number") performance[label] = value;
}

function returnFromLookback(rows, current, lookbackDays) {
  if (!rows.length || typeof current !== "number" || current <= 0) return null;
  const lastTimestamp = rows[rows.length - 1].timestamp.getTime();
  const target = lastTimestamp - lookbackDays * 24 * 60 * 60 * 1000;
  let reference = null;
  for (const row of rows) {
    if (row.timestamp.getTime() <= target) {
      reference = row.close;
    } else {
      break;
    }
  }
  if (typeof reference !== "number" || reference <= 0) return null;
  return ((current - reference) / reference) * 100;
}

function addYtdReturn(performance, rows, current) {
  if (!rows.length || typeof current !== "number" || current <= 0) return;
  const year = rows[rows.length - 1].timestamp.getUTCFullYear();
  const firstYearIndex = rows.findIndex((row) => row.timestamp.getUTCFullYear() === year);
  if (firstYearIndex < 0) return;
  const reference = firstYearIndex > 0 ? rows[firstYearIndex - 1].close : rows[firstYearIndex].close;
  if (reference > 0) performance.YTD = ((current - reference) / reference) * 100;
}

function chartLoadingMarkup(message) {
  return `
    <div class="chart-loading" role="status" aria-live="polite">
      <span class="loading-spinner" aria-hidden="true"></span>
      <span>${escapeHtml(message)}</span>
    </div>
  `;
}

function profileContextLoadingMarkup(message) {
  return `
    <div class="profile-context-loading" role="status" aria-live="polite">
      <span class="loading-spinner" aria-hidden="true"></span>
      <span>${escapeHtml(message)}</span>
    </div>
  `;
}

function profileRangeBar(range) {
  const position = clampNumber(range.position_pct, 0, 100);
  const currency = activeAsset?.quote?.display_currency || activeAsset?.quote?.currency || "USD";
  return `
    <div class="profile-range">
      <div class="profile-range-head">
        <span>52W Range</span>
        <strong>${formatCurrencyPrice(range.current, currency)}</strong>
      </div>
      <svg class="range-track" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label="Current price at ${position.toFixed(1)} percent of the 52-week range">
        <line x1="1" y1="4" x2="99" y2="4"></line>
        <circle class="range-end" cx="1" cy="4" r="1.5"></circle>
        <circle class="range-end" cx="99" cy="4" r="1.5"></circle>
        <circle class="range-current" cx="${position.toFixed(2)}" cy="4" r="3"></circle>
      </svg>
      <div class="range-labels">
        <span>${formatCurrencyPrice(range.low, currency)}</span>
        <span>${formatPlainPct(range.off_low_pct)} above low · ${formatPlainPct(range.off_high_pct)} below high</span>
        <span>${formatCurrencyPrice(range.high, currency)}</span>
      </div>
    </div>
  `;
}

function profilePerformanceCell(label, value) {
  return `
    <span class="performance-cell ${changeClass(value)}" title="${escapeHtml(label)} ${escapeHtml(formatSignedPct(value))}">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(formatSignedPct(value))}</strong>
    </span>
  `;
}

function showProfilePanel() {
  profileElement.hidden = false;
  modalShell.classList.remove("profile-hidden");
  scheduleChartResize();
}

function hideProfilePanel() {
  profileElement.hidden = true;
  modalShell.classList.add("profile-hidden");
  profileElement.replaceChildren();
  scheduleChartResize();
}

function isCryptoAsset(assetType) {
  return String(assetType || "").startsWith("crypto");
}

function bindProfileDescriptionToggle() {
  const toggle = profileElement.querySelector(".profile-description-toggle");
  const description = profileElement.querySelector(".profile-description");
  if (!toggle || !description) return;
  toggle.addEventListener("click", () => {
    const expanded = description.classList.toggle("expanded");
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.textContent = expanded ? "Less" : "More";
    scheduleChartResize();
  });
}

function topDialog() {
  return dialogStack.length ? dialogStack[dialogStack.length - 1].dialog : null;
}

function openDialog(dialog, focusTarget) {
  const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  // Re-opening a stacked dialog moves it to the top but keeps its original
  // trigger, so closing still returns focus to where the user started.
  const existingIndex = dialogStack.findIndex((entry) => entry.dialog === dialog);
  const entry = existingIndex !== -1 ? dialogStack.splice(existingIndex, 1)[0] : { dialog, trigger };
  dialogStack.push(entry);
  dialog.classList.add("open");
  dialog.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  window.requestAnimationFrame(() => {
    if (topDialog() !== dialog || !dialog.classList.contains("open")) return;
    const target = focusTarget || firstFocusableElement(dialog);
    target?.focus();
  });
}

function closeDialog(dialog) {
  if (!dialog.classList.contains("open")) return false;
  dialog.classList.remove("open");
  dialog.setAttribute("aria-hidden", "true");
  const index = dialogStack.findIndex((entry) => entry.dialog === dialog);
  const wasTop = index === dialogStack.length - 1;
  const entry = index !== -1 ? dialogStack.splice(index, 1)[0] : null;
  if (!dialogStack.length) document.body.classList.remove("modal-open");
  // Focus returns to the closer's trigger only when the TOP dialog closed;
  // a lower dialog leaving the stack must not steal focus from the one
  // still open above it.
  if (wasTop && entry) {
    const remaining = topDialog();
    let returnTarget = dialogReturnTarget(entry.trigger);
    if (remaining && returnTarget && !remaining.contains(returnTarget)) returnTarget = null;
    const fallback = remaining ? firstFocusableElement(remaining) : null;
    (returnTarget || fallback)?.focus();
  }
  return true;
}

function dialogReturnTarget(element) {
  if (!element) return null;
  if (document.contains(element)) return element;
  const symbol = element.dataset?.symbol;
  if (!symbol) return null;
  return (
    Array.from(document.querySelectorAll(".asset-row")).find((row) => row.dataset.symbol === symbol) || null
  );
}

// --- In-app prompt/confirm: replaces window.prompt/confirm so list CRUD
// matches the board design instead of the browser chrome. Promise-based;
// rides the shared dialog stack (focus trap, Escape, backdrop close).
let boardDialogResolve = null;

function openBoardDialog({
  title,
  message = "",
  input = false,
  value = "",
  placeholder = "",
  okLabel = "OK",
  danger = false,
}) {
  return new Promise((resolve) => {
    boardDialogResolve = resolve;
    boardDialogTitle.textContent = title;
    boardDialogMessage.textContent = message;
    boardDialogMessage.hidden = !message;
    boardDialogInput.hidden = !input;
    boardDialogInput.value = value;
    boardDialogInput.placeholder = placeholder;
    boardDialogOk.textContent = okLabel;
    boardDialogOk.classList.toggle("danger", danger);
    openDialog(boardDialog, input ? boardDialogInput : boardDialogOk);
    if (input && value) window.requestAnimationFrame(() => boardDialogInput.select());
  });
}

// null/false when cancelled: prompt resolves the trimmed string, confirm true.
function settleBoardDialog(confirmed) {
  const resolve = boardDialogResolve;
  if (!resolve) return;
  boardDialogResolve = null;
  const prompting = !boardDialogInput.hidden;
  const result = confirmed ? (prompting ? boardDialogInput.value.trim() : true) : prompting ? null : false;
  closeDialog(boardDialog);
  resolve(result);
}

function boardPrompt(title, { value = "", placeholder = "", okLabel = "Save" } = {}) {
  return openBoardDialog({ title, input: true, value, placeholder, okLabel });
}

function boardConfirm(title, message = "", { okLabel = "Confirm", danger = false } = {}) {
  return openBoardDialog({ title, message, okLabel, danger });
}

function trapDialogFocus(event, dialog) {
  const focusable = focusableElements(dialog);
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!dialog.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function firstFocusableElement(container) {
  return focusableElements(container)[0] || null;
}

function focusableElements(container) {
  const selector = [
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "a[href]",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");
  return Array.from(container.querySelectorAll(selector)).filter((element) => {
    // closest() also rejects focusables nested inside [hidden] subtrees,
    // which computed style alone misses when the ancestor is display:none.
    if (element.closest("[hidden]")) return false;
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

function findAssetSummary(symbol) {
  if (!symbol || !latestData?.groups) return {};
  for (const group of latestData.groups) {
    const asset = (group.assets || []).find((item) => item.symbol === symbol);
    if (asset) return asset.summary || {};
  }
  return {};
}

function numericOrNull(value) {
  // Number(null) and Number("") are 0 — treat absent as absent.
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function cssEscape(value) {
  if (window.CSS?.escape) return window.CSS.escape(String(value));
  // Backslashes FIRST: the reverse order doubled the escape characters the
  // quote pass just inserted, producing invalid selectors.
  return String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function isTextInput(target) {
  if (!(target instanceof HTMLElement)) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
}

function setConnection(state) {
  connectionState.dataset.transport = state;
  updateQuoteFreshness();
}

function updateQuoteFreshness() {
  const freshness = quoteFreshness(latestData, dataIsCached);
  const transport = connectionState.dataset.transport || "connecting";
  const fresh = freshness.state === "fresh";
  const partial = freshness.state === "partial";
  statusStrip.classList.toggle("live", fresh || partial);
  statusStrip.classList.toggle("error", transport === "error" || freshness.state === "stale" || freshness.state === "unavailable");
  statusStrip.classList.toggle("connecting", transport === "connecting" && !latestData);
  connectionState.classList.toggle("live", fresh);
  connectionState.classList.toggle("partial", partial);
  connectionState.classList.toggle("error", freshness.state === "stale" || freshness.state === "unavailable" || transport === "error");
  if (latestData) updateHeader(latestData.overview);
}

function changeClass(value) {
  if (typeof value === "number" && value > 0) return "change-positive";
  if (typeof value === "number" && value < 0) return "change-negative";
  return "change-flat";
}

// Server-provided strings become CSS class tokens; escapeHtml cannot help in
// class context, so anything beyond a plain lowercase word falls back safe.
function classToken(value, fallback = "neutral") {
  const token = String(value || fallback).toLowerCase();
  return /^[a-z][a-z0-9-]*$/.test(token) ? token : fallback;
}


function formatFlowDate(value) {
  if (!value) return "--";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString([], {
    timeZone: DISPLAY_TIME_ZONE,
    month: "short",
    day: "numeric",
  });
}

function formatInteger(value) {
  return typeof value === "number" ? Math.round(value).toString() : "--";
}

function scorePercent(value) {
  if (typeof value !== "number") return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clampNumber(value, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function formatClock(date) {
  const time = date.toLocaleTimeString([], {
    timeZone: DISPLAY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  // Some locales render Europe/Berlin's short name as "GMT+2"; label the
  // zone explicitly so it always reads CET/CEST.
  const offset = displayTzOffsetSeconds(date);
  const zone = offset === 7200 ? "CEST" : offset === 3600 ? "CET" : `GMT+${offset / 3600}`;
  return `${time} ${zone}`;
}

function formatLocalDate(date) {
  // en-CA renders YYYY-MM-DD; evaluated in the display zone.
  return displayDateFmt.format(date);
}

function displayGroupName(value) {
  if (value === "__ALL__") return "All Markets";
  return String(value || "--").replaceAll("_", " ");
}


const DATE_ONLY_INTERVALS = new Set(["1d", "1wk", "1mo"]);

function toChartTime(value, interval) {
  if (DATE_ONLY_INTERVALS.has(interval)) return value.slice(0, 10);
  // lightweight-charts renders epoch labels in UTC; shift by the display
  // zone's offset so the axis matches the CET times in the subtitle.
  // The offset is the zone's CURRENT one, applied uniformly: a per-bar
  // offset goes backward across a DST fall-back (02:30 repeats), producing
  // non-monotonic times that silently corrupt the series. With a fixed
  // shift, bars from the other DST regime label ±1h off instead — the
  // standard fixed-offset display tradeoff.
  const date = new Date(value);
  return Math.floor(date.getTime() / 1000) + displayTzOffsetSeconds(new Date());
}

// --- AI market intelligence ---------------------------------------------

function setAiDataStatus(section, text, stale = false) {
  if (activeAiSection !== section) return;
  aiDataStatus.textContent = text;
  aiDataStatus.classList.toggle("stale", stale);
}

// While OpenRouter is down the API serves its last good snapshot with
// stale: true; as_of then is that snapshot's fetch time.
function setAiModelsStatus() {
  const count = `${latestAiModels.summary?.models || 0} text models`;
  if (!latestAiModels.stale) {
    setAiDataStatus("models", `OpenRouter · ${count}`);
    return;
  }
  const fetched = new Date(latestAiModels.as_of || "");
  const when = Number.isFinite(fetched.getTime())
    ? `${formatLocalDate(fetched)} ${formatClock(fetched)}`
    : "unknown";
  setAiDataStatus("models", `Cached OpenRouter data · fetched ${when} · ${count}`, true);
}

function setAiIndexStatus() {
  const stale = Boolean(latestAiIndex.stale);
  const prefix = stale ? "Cached OpenRouter rankings" : "OpenRouter rankings";
  setAiDataStatus("token-index", `${prefix} · through ${latestAiIndex.as_of}`, stale);
}


function renderAiView() {
  selectAiSection(activeAiSection);
}

function selectAiSection(section) {
  activeAiSection = ["models", "token-index", "capex", "neoclouds", "hardware"].includes(section)
    ? section
    : "models";
  aiModelsPanel.hidden = activeAiSection !== "models";
  aiTokenIndexPanel.hidden = activeAiSection !== "token-index";
  aiCapexPanel.hidden = activeAiSection !== "capex";
  aiNeocloudsPanel.hidden = activeAiSection !== "neoclouds";
  aiHardwarePanel.hidden = activeAiSection !== "hardware";
  const capexActive = activeAiSection === "capex";
  const neocloudsActive = activeAiSection === "neoclouds";
  const hardwareActive = activeAiSection === "hardware";
  if (hardwareActive) {
    aiSourceLink.href = "https://computeprices.com/gpu";
    aiSourceLink.textContent = "ComputePrices source";
  } else if (capexActive) {
    aiSourceLink.href = "https://finance.yahoo.com/";
    aiSourceLink.textContent = "Yahoo Finance source";
  } else if (neocloudsActive) {
    aiSourceLink.href = "https://www.sec.gov/edgar/search/";
    aiSourceLink.textContent = "SEC EDGAR source";
  } else {
    aiSourceLink.href = "https://openrouter.ai/rankings";
    aiSourceLink.textContent = "OpenRouter source";
  }
  aiSectionTabs.querySelectorAll("button[data-ai-section]").forEach((button) => {
    const selected = button.dataset.aiSection === activeAiSection;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  if (activeAiSection === "token-index") fetchAiTokenIndex();
  else if (capexActive) fetchAiCapex();
  else if (neocloudsActive) fetchAiNeoclouds();
  else if (hardwareActive) {
    fetchAiHardware();
    loadComponentTrends();
  }
  else fetchAiModels();
  syncUrlState();
}

function handleAiSectionKeydown(event) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const buttons = Array.from(aiSectionTabs.querySelectorAll("button[data-ai-section]"));
  const current = buttons.indexOf(event.target.closest("button[data-ai-section]"));
  if (current < 0) return;
  event.preventDefault();
  let next = current;
  if (event.key === "ArrowRight") next = (current + 1) % buttons.length;
  else if (event.key === "ArrowLeft") next = (current - 1 + buttons.length) % buttons.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = buttons.length - 1;
  buttons[next].focus();
  selectAiSection(buttons[next].dataset.aiSection);
}

async function fetchAiModels(force = false) {
  if (aiModelsLoading) return;
  if (!force && latestAiModels && Date.now() - aiModelsFetchedAt < AI_DATA_TTL_MS) {
    renderAiModels();
    setAiModelsStatus();
    return;
  }
  aiModelsLoading = true;
  setAiDataStatus("models", "Loading OpenRouter model catalog");
  if (!latestAiModels) {
    aiModelsBoard.innerHTML = '<div class="empty-state">Loading model prices</div>';
  }
  try {
    const response = await fetch("/api/ai/models");
    if (!response.ok) throw new Error(`models_${response.status}`);
    latestAiModels = await response.json();
    syncAiProviderFilter();
    aiModelsFetchedAt = Date.now();
    renderAiModels();
    setAiModelsStatus();
  } catch (error) {
    if (latestAiModels) {
      renderAiModels();
      setAiDataStatus("models", "OpenRouter unavailable · showing cached catalog", true);
    } else {
      aiModelsBoard.innerHTML =
        '<div class="empty-state">Model pricing is temporarily unavailable</div>';
      setAiDataStatus("models", "OpenRouter model catalog unavailable");
    }
  } finally {
    aiModelsLoading = false;
  }
}

function syncAiProviderFilter() {
  const counts = new Map();
  for (const model of latestAiModels?.models || []) {
    const provider = String(model.provider || "Unknown");
    counts.set(provider, (counts.get(provider) || 0) + 1);
  }
  const providers = [...counts.keys()].sort((a, b) => a.localeCompare(b));
  if (aiProviderFilter !== "all" && !counts.has(aiProviderFilter)) {
    aiProviderFilter = "all";
  }
  const fragment = document.createDocumentFragment();
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = `All providers (${providers.length})`;
  fragment.append(allOption);
  for (const provider of providers) {
    const option = document.createElement("option");
    option.value = provider;
    option.textContent = `${provider} (${counts.get(provider)})`;
    fragment.append(option);
  }
  aiProviderFilterSelect.replaceChildren(fragment);
  aiProviderFilterSelect.value = aiProviderFilter;
}

function selectAiModelSort(key) {
  const allowed = new Set([
    "model",
    "provider",
    "input",
    "output",
    "blended",
    "context",
    "intelligence",
  ]);
  if (!allowed.has(key)) return;
  if (aiModelSort.key === key) {
    aiModelSort = {
      key,
      direction: aiModelSort.direction === "asc" ? "desc" : "asc",
    };
  } else {
    const ascending = ["model", "provider", "input", "output", "blended"].includes(key);
    aiModelSort = { key, direction: ascending ? "asc" : "desc" };
  }
  renderAiModels();
}

function compareAiModels(left, right) {
  const fields = {
    input: "input_price_per_million",
    output: "output_price_per_million",
    blended: "blended_price_per_million",
    context: "context_length",
    intelligence: "intelligence_index",
  };
  let result;
  if (aiModelSort.key === "model" || aiModelSort.key === "provider") {
    const field = aiModelSort.key === "model" ? "name" : "provider";
    result = String(left[field] || "").localeCompare(String(right[field] || ""), undefined, {
      sensitivity: "base",
    });
    if (aiModelSort.direction === "desc") result *= -1;
  } else {
    const field = fields[aiModelSort.key] || fields.blended;
    result = aiSortNumber(left[field], right[field], aiModelSort.direction);
  }
  return result || String(left.name).localeCompare(String(right.name));
}

function aiSortableHeader(label, key) {
  const active = aiModelSort.key === key;
  const direction = active ? aiModelSort.direction : null;
  const ariaSort = direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none";
  const indicator = direction === "asc" ? "↑" : direction === "desc" ? "↓" : "↕";
  return `
    <th aria-sort="${ariaSort}">
      <button class="ai-sort-button${active ? " active" : ""}" type="button"
        data-ai-sort="${key}" aria-label="Sort by ${escapeHtml(label)}">
        <span>${escapeHtml(label)}</span><i aria-hidden="true">${indicator}</i>
      </button>
    </th>
  `;
}

function renderAiModels() {
  if (!latestAiModels?.models) return;
  const summary = latestAiModels.summary || {};
  aiModelsSummary.innerHTML = [
    aiMetric("Text models", summary.models, "live catalog"),
    aiMetric("Providers", summary.providers, "normalized"),
    aiMetric("Open-weight", summary.open_weight, "Hugging Face ID proxy"),
    aiMetric("Free routes", summary.free, "input + output"),
    aiMetric(
      "Median 3:1 price",
      formatAiPrice(summary.median_blended_price),
      "USD / 1M tokens",
    ),
  ].join("");

  let models = latestAiModels.models.filter((model) => {
    if (aiModelFilter === "open" && !model.is_open_weight) return false;
    if (aiModelFilter === "free" && !model.is_free) return false;
    if (aiProviderFilter !== "all" && model.provider !== aiProviderFilter) return false;
    if (!aiModelQuery) return true;
    return `${model.name} ${model.provider} ${model.id}`.toLowerCase().includes(aiModelQuery);
  });
  models = [...models].sort(compareAiModels);

  if (!models.length) {
    aiModelsBoard.innerHTML =
      '<div class="empty-state">No models match the current filters</div>';
    return;
  }
  const rows = models.map((model) => {
    const badges = [
      model.is_open_weight ? '<span class="ai-badge open">Open</span>' : "",
      model.is_free ? '<span class="ai-badge free">Free</span>' : "",
    ].join("");
    return `
      <tr>
        <td><span class="ai-model-name" title="${escapeHtml(model.id)}">${escapeHtml(model.name)}${badges}</span></td>
        <td class="ai-provider">${escapeHtml(model.provider)}</td>
        <td>${formatAiPrice(model.input_price_per_million)}</td>
        <td>${formatAiPrice(model.output_price_per_million)}</td>
        <td>${formatAiPrice(model.blended_price_per_million)}</td>
        <td>${formatAiCompact(model.context_length)}</td>
        <td>${Number.isFinite(model.intelligence_index) ? model.intelligence_index.toFixed(1) : "—"}</td>
      </tr>
    `;
  }).join("");
  aiModelsBoard.innerHTML = `
    <div class="ai-table-wrap">
      <table class="ai-table">
        <thead><tr>
          ${aiSortableHeader("Model", "model")}
          ${aiSortableHeader("Provider", "provider")}
          ${aiSortableHeader("Input / 1M", "input")}
          ${aiSortableHeader("Output / 1M", "output")}
          ${aiSortableHeader("Blended 3:1", "blended")}
          ${aiSortableHeader("Context", "context")}
          ${aiSortableHeader("Intelligence", "intelligence")}
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="ai-result-note">
      Showing ${models.length} of ${latestAiModels.models.length} text models ·
      prices are current catalog rates, not completed transaction prices
    </div>
  `;
}

async function fetchAiTokenIndex(force = false) {
  if (aiIndexLoading) return;
  if (!force && latestAiIndex && Date.now() - aiIndexFetchedAt < AI_DATA_TTL_MS) {
    renderAiTokenIndex();
    setAiIndexStatus();
    return;
  }
  aiIndexLoading = true;
  setAiDataStatus("token-index", "Building usage-weighted token index");
  if (!latestAiIndex) {
    aiIndexBoard.innerHTML = '<div class="empty-state">Matching usage to model prices</div>';
  }
  try {
    const response = await fetch("/api/ai/token-index");
    if (!response.ok) throw new Error(`token_index_${response.status}`);
    latestAiIndex = await response.json();
    aiIndexFetchedAt = Date.now();
    renderAiTokenIndex();
    setAiIndexStatus();
  } catch (error) {
    if (latestAiIndex) {
      renderAiTokenIndex();
      setAiDataStatus("token-index", "Rankings unavailable · showing cached index", true);
    } else {
      aiIndexBoard.innerHTML =
        '<div class="empty-state">Token index is temporarily unavailable</div>';
      setAiDataStatus("token-index", "OpenRouter rankings unavailable");
    }
  } finally {
    aiIndexLoading = false;
  }
}

function renderAiTokenIndex() {
  if (!latestAiIndex?.latest) return;
  const latest = latestAiIndex.latest;
  const metrics = [
    aiMetric("Token price index", formatAiPrice(latest.index_price), "USD / 1M matched tokens"),
    aiMetric(
      "Frontier price",
      formatAiPrice(latest.frontier_price),
      "capability-leading proprietary",
    ),
    aiMetric(
      "Proprietary price",
      formatAiPrice(latest.proprietary_price),
      "no published HF ID",
    ),
    aiMetric(
      "China price index",
      formatAiPrice(latest.china_price),
      "mainland-China model creators",
    ),
    aiMetric("Matched usage", formatAiCompact(latest.priced_tokens), "prompt + completion"),
    aiMetric("Price coverage", `${Number(latest.coverage_pct).toFixed(1)}%`, "of ranked tokens"),
    aiMetric("Open-weight share", `${Number(latest.open_share_pct).toFixed(1)}%`, "HF ID proxy"),
    aiMetric("Constituents", latest.model_count, `as of ${latest.date}`),
  ].join("");
  const topRows = (latestAiIndex.top_models || []).map((model) => `
    <tr>
      <td><span class="ai-model-name">${escapeHtml(model.name)}</span></td>
      <td>${formatAiCompact(model.tokens)}</td>
      <td>${Number(model.usage_share_pct).toFixed(1)}%</td>
      <td>${formatAiPrice(model.effective_price)}</td>
    </tr>
  `).join("");
  // Points without any priced series are dropped; the broad index draws last, on top.
  const indexRows = (latestAiIndex.series || []).slice(-90);
  const indexSeries = aiIndexSeriesDefs(indexRows);
  aiIndexBoard.innerHTML = `
    <div class="ai-metrics ai-index-metrics">${metrics}</div>
    <div class="ai-index-layout">
      <section class="ai-index-chart-panel">
        <div class="ai-index-heading">
          <h3>Usage-weighted price history</h3>
          <span>Observed input/output mix</span>
        </div>
        <div class="ai-index-chart">
          ${aiIndexChart(indexSeries, indexRows)}
        </div>
        <div class="ai-index-legend">${chartLegend([...indexSeries].reverse())}</div>
      </section>
      <section class="ai-index-side">
        <h3>Top models by observed tokens</h3>
        <div class="ai-table-wrap">
          <table class="ai-table">
            <thead><tr><th>Model</th><th>Tokens</th><th>Share</th><th>Effective $/M</th></tr></thead>
            <tbody>${topRows}</tbody>
          </table>
        </div>
      </section>
    </div>
    <div class="ai-method-note">
      ${escapeHtml(latestAiIndex.methodology?.description || "")}
      ${escapeHtml(latestAiIndex.source?.attribution || "")}
      This is an OpenRouter market proxy, not a replica of Silicon Data's multi-network index.
    </div>
  `;
}

function aiIndexSeriesDefs(rows) {
  // Missing prices stay null so the chart draws a gap, never a $0 point.
  const values = (key) => rows.map((row) => numericOrNull(row[key]));
  return [
    { label: "Proprietary", type: "line", values: values("proprietary_price"), color: "var(--chart-ma-50)", width: 1.4, smooth: true, className: "series-proprietary" },
    { label: "China", type: "line", values: values("china_price"), color: "var(--chart-rose)", width: 1.4, smooth: true, className: "series-china" },
    { label: "Frontier", type: "line", values: values("frontier_price"), color: "var(--chart-ma-200)", width: 1.6, dashed: true, smooth: true, className: "series-frontier" },
    { label: "Open-weight", type: "line", values: values("open_price"), color: "var(--green)", width: 1.4, smooth: true, className: "series-open" },
    { label: "Broad", type: "line", values: values("index_price"), color: "var(--accent)", width: 2.4, smooth: true, area: true, endDot: true, className: "series-main" },
  ];
}

function aiIndexChart(series, rows) {
  if (!rows.length) return '<div class="empty-state">No index history yet</div>';
  return chartMarkup(
    {
      x: rows.map((row) => row.date),
      xFormat: keyDateShort,
      series,
      y: { format: (value) => `$${value.toFixed(value >= 10 ? 1 : 2)}` },
      height: "clamp(300px, 28vw, 420px)",
      tooltipTitle: (index) => rows[index].date,
    },
    { label: "Usage-weighted token price history" },
  );
}

async function fetchAiCapex(force = false) {
  if (aiCapexLoading) return;
  if (!force && latestAiCapex && Date.now() - aiCapexFetchedAt < AI_DATA_TTL_MS) {
    renderAiCapex();
    setAiDataStatus("capex", `Company statements · through ${latestAiCapex.as_of}`);
    return;
  }
  aiCapexLoading = true;
  setAiDataStatus("capex", "Loading reported infrastructure capex");
  if (!latestAiCapex) {
    aiCapexBoard.innerHTML = '<div class="empty-state">Loading company cash-flow statements</div>';
  }
  try {
    const response = await fetch("/api/ai/capex");
    if (!response.ok) throw new Error(`ai_capex_${response.status}`);
    latestAiCapex = await response.json();
    aiCapexFetchedAt = Date.now();
    renderAiCapex();
    setAiDataStatus("capex", `Company statements · through ${latestAiCapex.as_of}`);
  } catch (error) {
    if (latestAiCapex) {
      renderAiCapex();
      setAiDataStatus("capex", "Statements unavailable · showing cached capex");
    } else {
      aiCapexBoard.innerHTML =
        '<div class="empty-state">Reported capex is temporarily unavailable</div>';
      setAiDataStatus("capex", "Company capex unavailable");
    }
  } finally {
    aiCapexLoading = false;
  }
}

function renderAiCapex() {
  if (!latestAiCapex?.companies) return;
  const summary = latestAiCapex.summary || {};
  const metrics = [
    aiMetric("Tracked issuers", summary.companies, "hyperscalers + chip suppliers"),
    aiMetric("Latest reported sum", formatAiBillions(summary.latest_reported_capex), "latest quarter per issuer"),
    aiMetric("Trailing 4Q capex", formatAiBillions(summary.ttm_capex), "reported total capex"),
    aiMetric("Statements through", summary.latest_period, "most recent period end"),
  ].join("");
  const rows = latestAiCapex.companies.map((company) => `
    <tr>
      <td>
        <span class="ai-model-name">${escapeHtml(company.name)}</span>
        <span class="ai-capex-symbol"><button type="button" class="ai-ticker-open" data-symbol="${escapeHtml(company.symbol)}" data-name="${escapeHtml(company.name || "")}" title="Open ${escapeHtml(company.symbol)} chart">${escapeHtml(company.symbol)}</button></span>
      </td>
      <td>${escapeHtml(company.period_end)}</td>
      <td>${formatAiBillions(company.latest_capex)}</td>
      <td class="${aiChangeClass(company.qoq_pct)}">${formatAiPct(company.qoq_pct)}</td>
      <td class="${aiChangeClass(company.yoy_pct)}">${formatAiPct(company.yoy_pct)}</td>
      <td>${formatAiBillions(company.ttm_capex)}</td>
      <td>${formatAiPct(company.capex_to_revenue_pct, false)}</td>
    </tr>
  `).join("");
  const latestSeries = latestAiCapex.series?.at(-1);
  const capexRows = (latestAiCapex.series || []).slice(-12);
  const tracked = Number(summary.companies) || 0;
  aiCapexBoard.innerHTML = `
    <div class="ai-metrics">${metrics}</div>
    <div class="ai-index-layout ai-capex-layout">
      <section class="ai-index-chart-panel">
        <div class="ai-index-heading">
          <h3>Calendar-quarter reported capex</h3>
          <span>USD · public company statements</span>
        </div>
        <div class="ai-index-chart">
          ${aiCapexChart(capexRows, tracked)}
        </div>
        <div class="ai-index-legend">
          ${chartLegend(aiCapexSeries(capexRows, tracked), [`${Number(latestSeries?.company_count) || 0} of ${tracked} issuers in latest calendar quarter`])}
        </div>
      </section>
      <section class="ai-index-side ai-capex-side">
        <h3>Issuer detail</h3>
        <div class="ai-table-wrap">
          <table class="ai-table">
            <thead><tr><th>Company</th><th>Period</th><th>Capex</th><th>QoQ</th><th>YoY</th><th>TTM</th><th>Capex / rev.</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>
    </div>
    <div class="ai-method-note">
      ${escapeHtml(latestAiCapex.methodology?.description || "")}
      Source: Yahoo Finance company statements. Faded bars are quarters with fewer than all
      ${tracked} issuers: the oldest fall outside some issuers' stored history and the latest
      fills in as statements arrive, so their totals are not comparable with full quarters.
    </div>
  `;
}

// A quarter is complete once every tracked issuer reported it; partial
// quarters are faded so a missing report never reads as a ramp or a collapse.
function aiCapexSeries(rows, tracked) {
  const complete = (row) => !tracked || Number(row.company_count) >= tracked;
  const amounts = (keep) => rows.map((row) => (keep(row) ? numericOrNull(row.total_capex) : null));
  const partial = amounts((row) => !complete(row));
  return [
    { label: "Aggregate capex", type: "bar", values: amounts(complete), color: "var(--accent)", className: "series-main" },
    { label: "Partial issuer coverage", type: "bar", values: partial, color: "var(--accent)", opacity: 0.4, className: "series-partial", legend: partial.some((value) => value !== null) },
  ];
}

function aiCapexChart(rows, tracked) {
  if (!rows.length) return '<div class="empty-state">No capex history yet</div>';
  return chartMarkup(
    {
      x: rows.map((row) => row.period),
      series: aiCapexSeries(rows, tracked),
      y: { format: formatNeocloudUsd },
      aspect: "16 / 7",
      tooltipExtra: (index) => [["Issuers reported", `${Number(rows[index].company_count) || 0} of ${tracked}`]],
    },
    { label: "Aggregate quarterly reported capital expenditure" },
  );
}

async function fetchAiNeoclouds(force = false) {
  if (aiNeocloudsLoading) return;
  if (!force && latestAiNeoclouds && Date.now() - aiNeocloudsFetchedAt < AI_DATA_TTL_MS) {
    renderAiNeoclouds();
    setAiDataStatus("neoclouds", neocloudStatusText());
    return;
  }
  aiNeocloudsLoading = true;
  setAiDataStatus("neoclouds", "Loading neocloud financing from SEC EDGAR");
  if (!latestAiNeoclouds) {
    aiNeocloudsBoard.innerHTML =
      '<div class="empty-state">Reading SEC filings · the first sync takes about a minute</div>';
  }
  try {
    const response = await fetch("/api/ai/neoclouds");
    if (!response.ok) throw new Error(`ai_neoclouds_${response.status}`);
    latestAiNeoclouds = await response.json();
    aiNeocloudsFetchedAt = Date.now();
    renderAiNeoclouds();
    setAiDataStatus("neoclouds", neocloudStatusText());
  } catch (error) {
    if (latestAiNeoclouds) {
      renderAiNeoclouds();
      setAiDataStatus("neoclouds", "SEC EDGAR unavailable · showing cached filings");
    } else {
      aiNeocloudsBoard.innerHTML =
        '<div class="empty-state">Neocloud financing is temporarily unavailable</div>';
      setAiDataStatus("neoclouds", "SEC filings unavailable");
    }
  } finally {
    aiNeocloudsLoading = false;
  }
}

function neocloudStatusText() {
  return `SEC filings · balance sheets through ${latestAiNeoclouds?.as_of || "—"}`;
}

function renderAiNeoclouds() {
  if (!latestAiNeoclouds?.companies) return;
  const summary = latestAiNeoclouds.summary || {};
  const announced =
    (Number(summary.announced_debt_12m) || 0) + (Number(summary.announced_equity_12m) || 0);
  const metrics = [
    aiMetric(
      "Listed debt",
      formatNeocloudUsd(summary.total_debt),
      `${summary.listed_companies || 0} listed · cash ${formatNeocloudUsd(summary.total_cash)}`,
    ),
    aiMetric(
      "Contracted backlog",
      formatNeocloudUsd(summary.total_backlog),
      `remaining obligations · leases ${formatNeocloudUsd(summary.total_leases)}`,
    ),
    aiMetric(
      "Trailing 4Q capex",
      formatNeocloudUsd(summary.ttm_capex),
      `net financing inflow ${formatNeocloudUsd(summary.ttm_net_financing)}`,
    ),
    aiMetric(
      "Deals announced · 12M",
      formatNeocloudUsd(announced),
      `debt ${formatNeocloudUsd(summary.announced_debt_12m)} · equity ${formatNeocloudUsd(summary.announced_equity_12m)}`,
    ),
    aiMetric(
      "Private raised · 12M",
      formatNeocloudUsd(summary.private_raised_12m),
      `Form D · ${summary.private_companies || 0} private issuers`,
    ),
  ].join("");

  const listedRows = latestAiNeoclouds.companies.map((company) => {
    const stale = company.stale || {};
    const cell = (value, staleSince) => (staleSince
      ? `<td class="ai-neocloud-stale" title="Last tagged ${escapeHtml(staleSince)}">${value}*</td>`
      : `<td>${value}</td>`);
    const balance = (field) => cell(formatNeocloudUsd(company[field]), stale[field]);
    // Net debt is only as fresh as its older input.
    const netDebtStale = [stale.cash, stale.debt].filter(Boolean).sort()[0];
    return `
      <tr>
        <td>
          <span class="ai-model-name">${escapeHtml(company.name)}</span>
          <span class="ai-capex-symbol"><button type="button" class="ai-ticker-open" data-symbol="${escapeHtml(company.key)}" data-name="${escapeHtml(company.name || "")}" title="Open ${escapeHtml(company.key)} chart">${escapeHtml(company.key)}</button> · ${escapeHtml(company.segment)}</span>
        </td>
        <td>${escapeHtml(company.period_end)}</td>
        ${balance("cash")}
        ${balance("debt")}
        ${cell(formatNeocloudUsd(company.net_debt), netDebtStale)}
        ${balance("leases")}
        ${balance("backlog")}
        <td>${formatNeocloudUsd(company.revenue_ttm)}</td>
        <td>${formatNeocloudUsd(company.capex_ttm)}</td>
        <td>${formatNeocloudMultiple(company.capex_to_revenue)}</td>
        <td class="${aiChangeClass(company.net_financing_ttm)}">${formatNeocloudUsd(company.net_financing_ttm)}</td>
        <td>${formatNeocloudUsd(company.interest_ttm)}</td>
      </tr>
    `;
  }).join("");

  const privateRows = (latestAiNeoclouds.private_companies || []).map((company) => `
    <tr>
      <td>
        <span class="ai-model-name">${escapeHtml(company.name)}</span>
        <span class="ai-capex-symbol">${escapeHtml(company.segment)} · ${Number(company.rounds) || 0} Form D</span>
      </td>
      <td>${escapeHtml(company.last_date || "—")}</td>
      <td>${Number(company.rounds) ? formatNeocloudUsd(company.raised) : "—"}</td>
      <td>${formatNeocloudUsd(company.last_amount)}</td>
      <td>${escapeHtml(company.ipo_filed || "—")}</td>
    </tr>
  `).join("");

  const series = latestAiNeoclouds.series || [];
  const filters = NEOCLOUD_FILTERS.map(([value, label]) => `
    <button type="button" data-neocloud-filter="${value}" aria-pressed="false">${label}</button>
  `).join("");
  const views = NEOCLOUD_VIEWS.map(([value, label]) => `
    <button type="button" data-neocloud-view="${value}" aria-pressed="false">${label}</button>
  `).join("");
  const capitalRows = series.slice(-8);
  const capitalDefs = aiNeocloudSeries(capitalRows, Number(summary.listed_companies) || 0);
  // Board refreshes rebuild every section; reading guides the user opened stay open.
  const openHelp = new Set(
    Array.from(aiNeocloudsBoard.querySelectorAll("details.ai-neocloud-help[open]"), (details) => details.dataset.help),
  );
  aiNeocloudsBoard.innerHTML = `
    <div class="ai-metrics">${metrics}</div>
    <div class="ai-neocloud-views">
      <div class="category-tabs" role="group" aria-label="Neocloud section">${views}</div>
    </div>
    <section class="ai-neocloud-view" data-neocloud-panel="capital">
      ${neocloudSectionHead("Capital raised", "capital", openHelp)}
      <div class="ai-index-layout ai-neocloud-layout">
        <section class="ai-index-chart-panel">
          <div class="ai-index-heading">
            <h3>Deals announced vs. listed spending</h3>
            <span>USD · by calendar quarter</span>
          </div>
          <div class="ai-index-chart">
            ${aiNeocloudChart(capitalRows, capitalDefs)}
          </div>
          <div class="ai-index-legend">${chartLegend(capitalDefs.series)}</div>
        </section>
        <section class="ai-index-side">
          <h3>Private issuers · Form D</h3>
          <div class="ai-table-wrap">
            <table class="ai-table">
              <thead><tr><th>Company</th><th>Last filing</th><th>Raised · 3Y</th><th>Last round</th><th>IPO filing</th></tr></thead>
              <tbody>${privateRows || '<tr><td colspan="5">No Form D notices in range</td></tr>'}</tbody>
            </table>
          </div>
        </section>
      </div>
    </section>
    <section class="ai-neocloud-view" data-neocloud-panel="balance">
      ${neocloudSectionHead("Balance sheets", "balance", openHelp)}
      <div class="ai-table-wrap">
        <table class="ai-table">
          <thead><tr>
            <th>Company</th><th>Balance date</th><th>Cash</th><th>Debt</th><th>Net debt</th>
            <th>Leases</th><th>Backlog</th><th>Revenue 4Q</th><th>Capex 4Q</th>
            <th>Capex / rev.</th><th>Net financing 4Q</th><th>Interest 4Q</th>
          </tr></thead>
          <tbody>${listedRows}</tbody>
        </table>
      </div>
    </section>
    <section class="ai-neocloud-view" data-neocloud-panel="debt">
      ${neocloudSectionHead("Debt & maturities", "debt", openHelp)}
      <div id="ai-neocloud-debt-section"></div>
    </section>
    <section class="ai-neocloud-view" data-neocloud-panel="ledger">
      ${neocloudSectionHead(
        'Financing ledger<span id="ai-neocloud-ledger-scope"></span>',
        "ledger",
        openHelp,
        `<div class="category-tabs" role="group" aria-label="Financing ledger filter">${filters}</div>`,
      )}
      <div class="ai-table-wrap ai-neocloud-ledger-wrap">
        <table class="ai-table ai-neocloud-ledger">
          <thead><tr><th>Filed</th><th>Company</th><th>Type</th><th>Amount</th><th>Rate</th><th>Security</th><th>Maturity</th><th>Detail</th></tr></thead>
          <tbody id="ai-neocloud-ledger"></tbody>
        </table>
      </div>
    </section>
    <div class="ai-method-note">
      ${escapeHtml(latestAiNeoclouds.methodology?.description || "")}
      * Balance an issuer stopped tagging; hover for its last reported date.
    </div>
  `;
  renderAiNeocloudDebt();
  renderAiNeocloudLedger();
  selectNeocloudView(aiNeocloudView);
}

function selectNeocloudView(view) {
  aiNeocloudView = NEOCLOUD_VIEWS.some(([value]) => value === view) ? view : "capital";
  aiNeocloudsBoard.querySelectorAll("[data-neocloud-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.neocloudPanel !== aiNeocloudView;
  });
  aiNeocloudsBoard.querySelectorAll("button[data-neocloud-view]").forEach((button) => {
    const active = button.dataset.neocloudView === aiNeocloudView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  syncUrlState();
}

// Section header: title, one-line takeaway and a collapsible reading guide.
// Help text is static copy, so only the optional controls carry markup.
function neocloudSectionHead(title, key, openHelp, controls = "") {
  const help = NEOCLOUD_HELP[key];
  return `
    <header class="ai-neocloud-head">
      <div>
        <h3>${title}</h3>
        <p>${escapeHtml(help.caption)}</p>
      </div>
      ${controls}
    </header>
    <details class="ai-neocloud-help" data-help="${key}"${openHelp.has(key) ? " open" : ""}>
      <summary>How to read this</summary>
      <ul>${help.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>
    </details>
  `;
}

function renderAiNeocloudDebt() {
  const container = aiNeocloudsBoard.querySelector("#ai-neocloud-debt-section");
  if (!container || !latestAiNeoclouds) return;
  const debt = latestAiNeoclouds.debt || {};
  const companies = debt.companies || [];
  const selected = companies.find((company) => company.key === aiNeocloudDebtCompany) || null;
  if (!selected) aiNeocloudDebtCompany = "";
  const wall = selected ? selected.wall || [] : debt.maturity_wall || [];
  const dueYear = Number(debt.due_through_year) || "";
  const share = (value) => formatAiPct(
    value === null || value === undefined ? null : Number(value) * 100,
    false,
  );
  const rows = companies.map((company) => {
    const active = company.key === aiNeocloudDebtCompany;
    const schedule = company.schedule;
    const basis = schedule ? `${schedule.form} · ${schedule.as_of}` : "deal terms only";
    const nextSource = company.next_maturity_source === "reported"
      ? escapeHtml(schedule?.form || "report")
      : "deal";
    const next = company.next_maturity
      ? `${escapeHtml(company.next_maturity)}<span class="ai-capex-symbol">${formatNeocloudUsd(company.next_maturity_amount)} · ${nextSource}</span>`
      : "—";
    return `
      <tr class="${active ? "selected" : ""}">
        <td>
          <button type="button" class="ai-neocloud-company" data-neocloud-company="${escapeHtml(company.key)}" aria-pressed="${active}">${escapeHtml(company.name)}</button>
          <span class="ai-capex-symbol"><button type="button" class="ai-ticker-open" data-symbol="${escapeHtml(company.key)}" data-name="${escapeHtml(company.name || "")}" title="Open ${escapeHtml(company.key)} chart">${escapeHtml(company.key)}</button> · ${escapeHtml(basis)}</span>
        </td>
        <td>${schedule ? formatNeocloudUsd(schedule.total) : "—"}</td>
        <td>${Number(company.instruments) || 0}<span class="ai-capex-symbol">${formatNeocloudUsd(company.face)}</span></td>
        <td>${share(company.secured_share)}</td>
        <td>${formatNeocloudYears(company.avg_tenor_years)}</td>
        <td>${next}</td>
        <td>${formatNeocloudUsd(company.due_through)}</td>
      </tr>
    `;
  }).join("");
  const undated = (selected ? selected.undated : debt.undated) || {};
  const unallocated = selected ? selected.unallocated?.amount : debt.unallocated;
  const notes = [
    Number(undated.count)
      ? `${Number(undated.count)} debt ${Number(undated.count) === 1 ? "deal" : "deals"} without a stated maturity · ${formatNeocloudUsd(undated.amount)}`
      : "",
    Number(unallocated)
      ? `${formatNeocloudUsd(unallocated)} reported for later years with no deal to date it`
      : "",
  ].filter(Boolean);
  const wallDefs = aiNeocloudWallSeries(wall);
  const heading = selected
    ? `${escapeHtml(selected.name)} · <button type="button" class="ai-table-link ai-neocloud-reset" data-neocloud-company="">All issuers</button>`
    : `Sector · ${Number(debt.reported_companies) || 0} of ${companies.length} issuers report a schedule`;
  container.innerHTML = `
    <div class="ai-index-layout ai-neocloud-layout ai-neocloud-debt-grid">
      <section class="ai-index-chart-panel">
        <div class="ai-index-heading">
          <h3>Principal due by year</h3>
          <span>${heading}</span>
        </div>
        <div class="ai-index-chart">
          ${aiNeocloudMaturityChart(wallDefs)}
        </div>
        <div class="ai-index-legend">${chartLegend(wallDefs.series, notes)}</div>
        ${selected ? aiNeocloudDebtDetail(selected) : ""}
      </section>
      <section class="ai-index-side">
        <h3>Debt stack · click an issuer</h3>
        <div class="ai-table-wrap">
          <table class="ai-table ai-neocloud-debt">
            <thead><tr><th>Company</th><th>Reported</th><th>Deals</th><th>Secured</th><th>Tenor</th><th>Next due</th><th>Due ${dueYear ? `≤ ${dueYear}` : ""}</th></tr></thead>
            <tbody>${rows || '<tr><td colspan="7">No debt in range</td></tr>'}</tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function aiNeocloudDebtDetail(company) {
  const schedule = company.schedule;
  const afterReport = company.after_report || {};
  const parts = [];
  if (schedule) {
    const url = String(schedule.url || "");
    const link = url.startsWith("https://www.sec.gov/")
      ? `<a class="ai-table-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(schedule.form)} ${escapeHtml(schedule.as_of)}</a>`
      : `${escapeHtml(schedule.form)} ${escapeHtml(schedule.as_of)}`;
    const buckets = (schedule.buckets || []).map((bucket) => `
      <tr><td>${escapeHtml(bucket.label)}</td><td>${formatNeocloudUsd(bucket.amount)}</td></tr>
    `).join("");
    parts.push(`
      <p>Principal maturities as reported in ${link}: ${formatNeocloudUsd(schedule.total)} against ${formatNeocloudUsd(company.balance_sheet_debt)} balance-sheet debt.</p>
      <table class="ai-table ai-neocloud-schedule">
        <thead><tr><th>Fiscal period</th><th>Principal due</th></tr></thead>
        <tbody>${buckets}</tbody>
      </table>
    `);
  } else {
    parts.push(`
      <p>No principal maturity schedule is tagged in the latest 10-Q/10-K, so the wall uses deal terms at signing. Facility sizes can exceed drawn balances, and repayments before maturity are not visible.</p>
    `);
  }
  if (Number(afterReport.count)) {
    const count = Number(afterReport.count);
    parts.push(`<p>${count} debt ${count === 1 ? "deal" : "deals"} signed after the report: ${formatNeocloudUsd(afterReport.amount)} of commitments.</p>`);
  }
  parts.push(`<button type="button" class="ai-table-link ai-neocloud-ledger-link" data-neocloud-view-link="ledger">Show ${escapeHtml(company.name)} filings in the ledger →</button>`);
  return `<div class="ai-neocloud-detail-block">${parts.join("")}</div>`;
}

function renderAiNeocloudLedger() {
  const body = aiNeocloudsBoard.querySelector("#ai-neocloud-ledger");
  if (!body || !latestAiNeoclouds) return;
  aiNeocloudsBoard.querySelectorAll("button[data-neocloud-filter]").forEach((button) => {
    const active = button.dataset.neocloudFilter === aiNeocloudFilter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const scope = aiNeocloudsBoard.querySelector("#ai-neocloud-ledger-scope");
  const company = (latestAiNeoclouds.debt?.companies || []).find(
    (row) => row.key === aiNeocloudDebtCompany,
  );
  if (scope) scope.textContent = company ? ` · ${company.name}` : "";
  const events = (latestAiNeoclouds.events || []).filter(
    (event) => (aiNeocloudFilter === "all" || event.category === aiNeocloudFilter)
      && (!aiNeocloudDebtCompany || event.company === aiNeocloudDebtCompany),
  );
  if (!events.length) {
    body.innerHTML = '<tr><td colspan="8">No filings in this category</td></tr>';
    return;
  }
  body.innerHTML = events.map((event) => {
    const url = String(event.url || "");
    const link = url.startsWith("https://www.sec.gov/")
      ? ` <a class="ai-table-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(event.form)}</a>`
      : "";
    const filings = Number(event.filings) > 1
      ? ` <span class="ai-provider">· ${Number(event.filings)} filings</span>`
      : "";
    const isDebt = event.category === "debt";
    let security = "—";
    if (isDebt && event.secured === true) {
      const collateral = (event.collateral || []).map(escapeHtml).join(", ");
      security = `Secured${collateral ? ` <span class="ai-provider">· ${collateral}</span>` : ""}`;
    } else if (isDebt && event.secured === false) {
      security = "Unsecured";
    }
    const amortizes = isDebt && event.amortization_start
      ? ` <span class="ai-provider">· amortizes from ${escapeHtml(String(event.amortization_start).slice(0, 7))}</span>`
      : "";
    const maturity = isDebt && event.maturity
      ? `${escapeHtml(event.maturity)} <span class="ai-provider">· ${formatNeocloudYears(event.tenor_years)}</span>${amortizes}`
      : "—";
    const amendment = event.amendment
      ? ' <span class="ai-neocloud-tag">Amendment</span>'
      : "";
    return `
      <tr>
        <td>${escapeHtml(event.date)}</td>
        <td><span class="ai-model-name">${escapeHtml(event.company_name)}</span></td>
        <td class="ai-neocloud-kind"><span class="${escapeHtml(event.category)}">${escapeHtml(event.kind)}</span>${amendment}</td>
        <td>${formatDealAmount(event.amount, event.currency)}</td>
        <td>${isDebt && event.rate ? escapeHtml(event.rate) : "—"}</td>
        <td class="ai-neocloud-terms">${security}</td>
        <td>${maturity}</td>
        <td class="ai-neocloud-detail">${escapeHtml(event.summary)}${filings}${link}</td>
      </tr>
    `;
  }).join("");
}

async function fetchAiHardware(force = false) {
  if (aiHardwareLoading) return;
  if (!force && latestAiHardware && Date.now() - aiHardwareFetchedAt < AI_DATA_TTL_MS) {
    renderAiHardware();
    const prefix = latestAiHardware.stale ? "Cached ComputePrices data" : "ComputePrices";
    setAiDataStatus("hardware", `${prefix} · through ${latestAiHardware.as_of}`);
    return;
  }
  aiHardwareLoading = true;
  setAiDataStatus("hardware", "Loading cloud GPU rental prices");
  if (!latestAiHardware) {
    aiHardwareBoard.innerHTML = '<div class="empty-state">Loading GPU models and providers</div>';
  }
  try {
    const response = await fetch("/api/ai/hardware");
    if (!response.ok) throw new Error(`ai_hardware_${response.status}`);
    latestAiHardware = await response.json();
    aiHardwareFetchedAt = Date.now();
    renderAiHardware();
    const prefix = latestAiHardware.stale ? "Cached ComputePrices data" : "ComputePrices";
    setAiDataStatus("hardware", `${prefix} · through ${latestAiHardware.as_of}`);
  } catch (error) {
    if (latestAiHardware) {
      renderAiHardware();
      setAiDataStatus("hardware", "ComputePrices unavailable · showing cached GPU prices");
    } else {
      aiHardwareBoard.innerHTML =
        '<div class="empty-state">Cloud GPU prices are temporarily unavailable</div>';
      setAiDataStatus("hardware", "ComputePrices unavailable");
    }
  } finally {
    aiHardwareLoading = false;
  }
}

function renderAiHardware() {
  if (!latestAiHardware?.models) return;
  const summary = latestAiHardware.summary || {};
  const detailedModels = latestAiHardware.models.filter((model) => model.offers?.length);
  if (!detailedModels.length) {
    aiHardwareBoard.innerHTML =
      '<div class="empty-state">No detailed cloud GPU offers are available</div>';
    return;
  }
  if (!detailedModels.some((model) => model.slug === selectedAiHardwareSlug)) {
    selectedAiHardwareSlug = detailedModels[0].slug;
  }
  const selected = detailedModels.find((model) => model.slug === selectedAiHardwareSlug);
  const offers = [...(selected?.offers || [])].sort(
    (left, right) => Number(left.price_per_hour_usd) - Number(right.price_per_hour_usd),
  );
  const lowestRate = Number(offers[0]?.price_per_hour_usd ?? selected?.min_price);
  const metrics = [
    aiMetric("GPU models", summary.models, `${summary.detailed_models} with provider detail`),
    aiMetric("Providers", summary.providers, "normalized cloud offers"),
    aiMetric("Price records", summary.offers, "current detailed offers"),
    aiMetric("Lowest rate", formatAiPrice(summary.lowest_price), "USD / GPU-hour"),
  ].join("");
  const options = detailedModels.map((model) => `
    <option value="${escapeHtml(model.slug)}" ${model.slug === selectedAiHardwareSlug ? "selected" : ""}>
      ${escapeHtml(model.name)}${model.vram_gb ? ` · ${model.vram_gb} GB` : ""}
    </option>
  `).join("");
  const maxBarPrice = Math.max(...offers.slice(0, 8).map((offer) => Number(offer.price_per_hour_usd)), 1);
  const bars = offers.slice(0, 8).map((offer) => {
    const price = Number(offer.price_per_hour_usd);
    const width = Math.max(8, (price / maxBarPrice) * 100);
    return `
      <div class="ai-hardware-bar-row">
        <span>${escapeHtml(offer.provider)}</span>
        <i><b style="width:${width.toFixed(1)}%"></b></i>
        <strong>${formatAiPrice(price)}</strong>
      </div>
    `;
  }).join("");
  const rows = offers.slice(0, 30).map((offer) => {
    const safeSource = /^https?:\/\//i.test(offer.source_url || "") ? offer.source_url : "";
    const commitment = offer.commitment_months ? `${offer.commitment_months} mo` : "—";
    return `
      <tr>
        <td><span class="ai-model-name">${escapeHtml(offer.provider)}</span></td>
        <td>${formatAiPrice(offer.price_per_hour_usd)}</td>
        <td>${escapeHtml(offer.pricing_type || "on_demand")}</td>
        <td>${commitment}</td>
        <td>${escapeHtml(offer.config || `${offer.gpu_count || 1}×`)}</td>
        <td>${escapeHtml(offer.updated_at || "—")}</td>
        <td>${safeSource ? `<a class="ai-table-link" href="${escapeHtml(safeSource)}" target="_blank" rel="noopener noreferrer">Open</a>` : "—"}</td>
      </tr>
    `;
  }).join("");
  aiHardwareBoard.innerHTML = `
    <div class="ai-metrics">${metrics}</div>
    <div class="ai-hardware-layout">
      <section class="ai-hardware-panel">
        <div class="ai-index-heading">
          <h3>Provider price comparison</h3>
          <span>USD per GPU-hour · lowest offers first</span>
        </div>
        <label class="ai-select-label ai-hardware-model-label">GPU model
          <select id="ai-hardware-gpu" aria-label="Select cloud GPU model">${options}</select>
        </label>
        <div class="ai-hardware-bars" aria-label="Lowest provider rates for ${escapeHtml(selected?.name || "")}">
          ${bars}
        </div>
      </section>
      <section class="ai-hardware-panel ai-hardware-calculator">
        <div class="ai-index-heading">
          <h3>Rental cost calculator</h3>
          <span>Uses the current cheapest listed rate</span>
        </div>
        <div class="ai-hardware-inputs">
          <label>GPUs
            <input id="ai-hardware-count" type="number" min="1" max="1024" step="1" value="${aiHardwareGpuCount}" />
          </label>
          <label>Hours / day
            <input id="ai-hardware-hours" type="number" min="1" max="24" step="1" value="${aiHardwareHoursPerDay}" />
          </label>
          <label>Days
            <input id="ai-hardware-days" type="number" min="1" max="366" step="1" value="${aiHardwareDays}" />
          </label>
        </div>
        <div class="ai-hardware-estimate">
          <span>Estimated compute rental</span>
          <strong id="ai-hardware-cost">—</strong>
          <small id="ai-hardware-cost-note"></small>
        </div>
      </section>
    </div>
    <section class="ai-hardware-offers">
      <div class="ai-index-heading">
        <h3>${escapeHtml(selected?.name || "GPU")} provider offers</h3>
        <span>${offers.length} normalized price records · ${selected?.provider_count || 0} providers tracked</span>
      </div>
      <div class="ai-table-wrap">
        <table class="ai-table">
          <thead><tr><th>Provider</th><th>$/GPU hr</th><th>Pricing</th><th>Commitment</th><th>Config</th><th>Updated</th><th>Source</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
    <div class="ai-method-note">
      ${escapeHtml(latestAiHardware.source?.attribution || "")}
      Calculator excludes storage, networking, taxes and capacity availability.
      ${latestAiHardware.warning ? `Upstream note: ${escapeHtml(latestAiHardware.warning)}` : ""}
    </div>
  `;
  aiHardwareBoard.querySelector("#ai-hardware-gpu")?.addEventListener("change", (event) => {
    selectedAiHardwareSlug = event.target.value;
    renderAiHardware();
    aiHardwareBoard.querySelector("#ai-hardware-gpu")?.focus();
  });
  [
    ["#ai-hardware-count", "count", 1, 1024],
    ["#ai-hardware-hours", "hours", 1, 24],
    ["#ai-hardware-days", "days", 1, 366],
  ].forEach(([selector, field, min, max]) => {
    aiHardwareBoard.querySelector(selector)?.addEventListener("input", (event) => {
      const raw = event.target.value;
      const value = Number(raw);
      if (raw === "" || !Number.isFinite(value) || !event.target.validity.valid) {
        showAiHardwareEstimateUnavailable();
        return;
      }
      if (field === "count") aiHardwareGpuCount = value;
      else if (field === "hours") aiHardwareHoursPerDay = value;
      else aiHardwareDays = value;
      updateAiHardwareEstimate();
    });
  });
  updateAiHardwareEstimate(lowestRate, selected?.name);
}

function showAiHardwareEstimateUnavailable() {
  const output = aiHardwareBoard.querySelector("#ai-hardware-cost");
  const note = aiHardwareBoard.querySelector("#ai-hardware-cost-note");
  if (output) output.textContent = "—";
  if (note) note.textContent = "Enter values within the allowed range";
}


function updateAiHardwareEstimate(rateOverride = null, nameOverride = null) {
  const selected = latestAiHardware?.models?.find(
    (model) => model.slug === selectedAiHardwareSlug,
  );
  const offers = selected?.offers || [];
  const rate = Number(
    rateOverride ?? offers[0]?.price_per_hour_usd ?? selected?.min_price,
  );
  const cost = rate * aiHardwareGpuCount * aiHardwareHoursPerDay * aiHardwareDays;
  const output = aiHardwareBoard.querySelector("#ai-hardware-cost");
  const note = aiHardwareBoard.querySelector("#ai-hardware-cost-note");
  if (output) output.textContent = Number.isFinite(cost) ? formatAiPrice(cost) : "—";
  if (note) {
    const name = nameOverride || selected?.name || "GPU";
    note.textContent = `${aiHardwareGpuCount} × ${name} · ${aiHardwareHoursPerDay}h/day × ${aiHardwareDays} days · ${formatAiPrice(rate)}/hr`;
  }
}

function aiNeocloudSeries(rows, listedCount) {
  // Lines skip quarters fewer than three quarters of the listed issuers have
  // reported, so a half-reported quarter does not read as a collapse in spending.
  const reported = (row) => listedCount > 0 && Number(row.company_count) >= listedCount * 0.75;
  const listed = (field) => rows.map((row) => (reported(row) ? numericOrNull(row[field]) : null));
  return {
    listedCount,
    series: [
      { label: "Debt deals announced", type: "bar", values: rows.map((row) => Number(row.announced_debt)), color: "var(--accent)", className: "bar-debt" },
      { label: "Equity deals announced", type: "bar", values: rows.map((row) => Number(row.announced_equity)), color: "var(--green)", className: "bar-equity" },
      { label: "Listed capex", type: "line", values: listed("capex"), color: "var(--chart-ma-200)", width: 2.2, endDot: true, className: "series-capex" },
      { label: "Listed net financing cash flow", type: "line", values: listed("net_financing"), color: "var(--chart-ma-50)", width: 2, dashed: true, className: "series-financing" },
    ],
  };
}

function aiNeocloudChart(rows, defs) {
  if (!rows.length) return '<div class="empty-state">No quarterly filings yet</div>';
  return chartMarkup(
    {
      x: rows.map((row) => row.period),
      series: defs.series,
      y: { format: formatNeocloudUsd },
      aspect: "19 / 8",
      tooltipExtra: (index) => [[
        "Listed issuers reported",
        `${Number(rows[index].company_count) || 0} of ${defs.listedCount}`,
      ]],
    },
    { label: "Announced debt and equity deals with listed capex and net financing by calendar quarter" },
  );
}

const NEOCLOUD_WALL_STYLES = {
  reported: { color: "var(--accent)" },
  reported_split: { color: "var(--accent)", opacity: 0.45 },
  after_report: { color: "var(--chart-ma-200)" },
  deals: { color: "var(--chart-ma-50)" },
  deals_amortizing: { color: "var(--chart-ma-50)", opacity: 0.45 },
};

function aiNeocloudWallSeries(wall) {
  const fields = NEOCLOUD_WALL_SEGMENTS.map(([field]) => field);
  const total = (row) => fields.reduce((sum, field) => sum + (Number(row[field]) || 0), 0);
  const rows = wall.filter((row) => total(row) > 0);
  if (!rows.length) return { years: [], series: [] };
  // One slot per calendar year, so gaps between maturity years stay visible.
  const first = Number(rows[0].year);
  const last = Number(rows.at(-1).year);
  const byYear = new Map(rows.map((row) => [Number(row.year), row]));
  const years = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  const series = NEOCLOUD_WALL_SEGMENTS.map(([field, label]) => {
    const values = years.map((year) => Number(byYear.get(year)?.[field]) || 0);
    return {
      label,
      type: "bar",
      values,
      ...NEOCLOUD_WALL_STYLES[field],
      className: `wall-${field}`,
      legend: values.some((value) => value > 0),
    };
  });
  return { years, series };
}

function aiNeocloudMaturityChart({ years, series }) {
  if (!years.length) return '<div class="empty-state">No dated maturities</div>';
  return chartMarkup(
    {
      x: years.map(String),
      series,
      y: { format: formatNeocloudUsd },
      aspect: "19 / 8",
    },
    { label: "Debt principal due each year by source" },
  );
}

function formatNeocloudUsd(value) {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  if (number === 0) return "$0";
  const sign = number < 0 ? "-" : "";
  const absolute = Math.abs(number);
  if (absolute >= 1e9) {
    return `${sign}$${(absolute / 1e9).toLocaleString("en-US", { maximumFractionDigits: 1 })}B`;
  }
  return `${sign}$${(absolute / 1e6).toLocaleString("en-US", { maximumFractionDigits: 0 })}M`;
}

function formatDealAmount(value, currency) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  if (!currency || currency === "USD") return formatNeocloudUsd(value);
  const symbol = NEOCLOUD_CURRENCY_SYMBOLS[currency] || `${currency} `;
  return formatNeocloudUsd(value).replace("$", symbol);
}

function formatNeocloudYears(value) {
  const number = Number(value);
  if (value === null || value === undefined || !Number.isFinite(number)) return "—";
  return `${number.toFixed(1)}y`;
}

function formatNeocloudMultiple(value) {
  const number = Number(value);
  if (value === null || value === undefined || !Number.isFinite(number)) return "—";
  return `${number.toFixed(1)}×`;
}

function formatAiBillions(value) {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return `$${(number / 1e9).toLocaleString("en-US", { maximumFractionDigits: 1 })}B`;
}

function formatAiPct(value, signed = true) {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  const prefix = signed && number > 0 ? "+" : "";
  return `${prefix}${number.toFixed(1)}%`;
}

function aiChangeClass(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number === 0) return "";
  return number > 0 ? "positive" : "negative";
}

function aiMetric(label, value, note) {
  const renderedValue = value === null || value === undefined ? "—" : value;
  return `
    <div class="ai-metric">
      <span class="ai-metric-label">${escapeHtml(label)}</span>
      <strong class="ai-metric-value">${escapeHtml(renderedValue)}</strong>
      <span class="ai-metric-note">${escapeHtml(note)}</span>
    </div>
  `;
}

function aiSortNumber(left, right, direction) {
  const leftMissing = left === null || left === undefined || !Number.isFinite(Number(left));
  const rightMissing = right === null || right === undefined || !Number.isFinite(Number(right));
  if (leftMissing && rightMissing) return 0;
  if (leftMissing) return 1;
  if (rightMissing) return -1;
  const result = Number(left) - Number(right);
  return direction === "desc" ? -result : result;
}

function formatAiPrice(value) {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  if (number === 0) return "$0.00";
  if (number < 0.01) return `$${number.toFixed(4)}`;
  if (number < 1) return `$${number.toFixed(3)}`;
  return `$${number.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatAiCompact(value) {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(number);
}

// Startup runs only after every lexical dependency has initialized; cached
// first paint is synchronous and exercises helpers throughout this module.
init();
