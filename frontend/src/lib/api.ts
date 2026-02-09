const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function fetchAPI<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, options);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(error.detail || `API error: ${res.status}`);
  }
  return res.json();
}

// --- Types ---

export interface Stock {
  id: string;
  ticker: string;
  name: string;
  market: string;
  sector: string | null;
  industry: string | null;
  currency: string;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface StockQuote {
  id: string;
  stock_id: string;
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
  change_pct: number | null;
}

export interface StockIndicator {
  id: string;
  stock_id: string;
  date: string;
  pe_ratio: number | null;
  pb_ratio: number | null;
  ps_ratio: number | null;
  dividend_yield: number | null;
  payout_ratio: number | null;
  roe: number | null;
  roa: number | null;
  roic: number | null;
  net_margin: number | null;
  ebitda_margin: number | null;
  debt_to_equity: number | null;
  current_ratio: number | null;
  market_cap: number | null;
  enterprise_value: number | null;
  eps: number | null;
  revenue: number | null;
  net_income: number | null;
}

export interface StockDetail extends Stock {
  latest_quote: StockQuote | null;
  latest_indicator: StockIndicator | null;
}

export interface StockSearchResult {
  ticker: string;
  name: string;
  market: string;
  sector: string | null;
}

export interface Portfolio {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Position {
  id: string;
  portfolio_id: string;
  stock_id: string;
  ticker: string | null;
  stock_name: string | null;
  quantity: number;
  avg_price: number;
  currency: string;
  current_price: number | null;
  market_value: number | null;
  gain_loss: number | null;
  gain_loss_pct: number | null;
}

export interface PortfolioDetail extends Portfolio {
  positions: Position[];
  total_invested: number;
  total_market_value: number;
  total_gain_loss: number;
  total_gain_loss_pct: number;
}

export interface Trade {
  id: string;
  portfolio_id: string;
  stock_id: string;
  type: string;
  quantity: number;
  price: number;
  total: number;
  traded_at: string;
  notes: string | null;
  created_at: string;
}

export interface Watchlist {
  id: string;
  name: string;
  created_at: string;
}

export interface WatchlistItem {
  id: string;
  watchlist_id: string;
  stock_id: string;
  ticker: string | null;
  stock_name: string | null;
  current_price: number | null;
  change_pct: number | null;
  created_at: string;
}

export interface WatchlistDetail extends Watchlist {
  items: WatchlistItem[];
}

export interface ChatConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  metadata_: Record<string, unknown> | null;
  created_at: string;
}

export interface ChatResponse {
  conversation_id: string;
  message: ChatMessage;
}

export interface ChatConversationDetail extends ChatConversation {
  messages: ChatMessage[];
}

export interface AnalysisSignal {
  indicator: string;
  label: string;
  value: number | null;
  score: number;
  reason: string;
}

export interface StockAnalysis {
  ticker: string;
  name: string;
  current_price: number;
  recommendation: string;
  confidence: string;
  score: number;
  signals: AnalysisSignal[];
  fair_value_low: number | null;
  fair_value_high: number | null;
  support: number | null;
  resistance: number | null;
  summary: string;
  bazin_price: number | null;
  bazin_zone: string | null;
  dividend_per_share: number | null;
  payout_ratio: number | null;
}

export interface StockNews {
  title: string;
  summary: string;
  published_at: string;
  source: string;
  url: string;
  thumbnail_url: string;
}

export interface Dividend {
  id: string;
  stock_id: string;
  portfolio_id: string | null;
  amount_per_share: number;
  ex_date: string;
  payment_date: string | null;
  type: string;
  created_at: string;
}

export interface AnalyticsStockEntry {
  ticker: string;
  name: string;
  market: string;
  sector: string;
  current_price: number | null;
  change_pct: number | null;
  volume: number | null;
  date: string | null;
  pe_ratio: number | null;
  pb_ratio: number | null;
  dividend_yield: number | null;
  roe: number | null;
  net_margin: number | null;
  market_cap: number | null;
}

export interface SectorBreakdown {
  sector: string;
  stock_count: number;
  avg_change_pct: number;
  total_market_cap: number;
}

export interface PortfolioSummaryEntry {
  id: string;
  name: string;
  positions: number;
  total_invested: number;
  market_value: number;
  gain_loss: number;
  gain_loss_pct: number;
}

export interface RecommendationEntry {
  ticker: string;
  name: string;
  score: number;
  change_pct: number | null;
  current_price: number | null;
}

export interface AnalyticsData {
  market_overview: {
    total_stocks: number;
    market_distribution: { BR: number; US: number };
    total_market_cap: number;
  };
  daily_movers: {
    top_gainers: AnalyticsStockEntry[];
    top_losers: AnalyticsStockEntry[];
  };
  sector_breakdown: SectorBreakdown[];
  portfolio_summary: {
    portfolios: PortfolioSummaryEntry[];
    total_invested: number;
    total_market_value: number;
    total_gain_loss: number;
    total_gain_loss_pct: number;
  };
  recommendations: {
    buy: number;
    sell: number;
    hold: number;
    details: {
      Compra: RecommendationEntry[];
      Venda: RecommendationEntry[];
      Aguardar: RecommendationEntry[];
    };
  };
  simulation: {
    buy_avg_return: number;
    buy_count: number;
    sell_avg_return: number;
    sell_count: number;
    hold_avg_return: number;
    hold_count: number;
    buy_stocks: RecommendationEntry[];
    sell_stocks: RecommendationEntry[];
    strategy_alpha: number;
  };
  all_stocks: AnalyticsStockEntry[];
}

// --- API calls ---

export const api = {
  // Stocks
  listStocks: (market?: string, q?: string) => {
    const params = new URLSearchParams();
    if (market) params.set("market", market);
    if (q) params.set("q", q);
    const qs = params.toString();
    return fetchAPI<Stock[]>(`/api/stocks${qs ? `?${qs}` : ""}`);
  },

  searchStocks: (q: string) =>
    fetchAPI<StockSearchResult[]>(`/api/stocks/search?q=${encodeURIComponent(q)}`),

  createStock: (data: { ticker: string; name: string; market: string; currency?: string }) =>
    fetchAPI<Stock>("/api/stocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  getStock: (ticker: string) => fetchAPI<StockDetail>(`/api/stocks/${ticker}`),

  getStockHistory: (ticker: string, limit = 252) =>
    fetchAPI<StockQuote[]>(`/api/stocks/${ticker}/history?limit=${limit}`),

  getStockAnalysis: (ticker: string) =>
    fetchAPI<StockAnalysis>(`/api/stocks/${ticker}/analysis`),

  getStockNews: (ticker: string) =>
    fetchAPI<StockNews[]>(`/api/stocks/${ticker}/news`),

  // Screener
  screenStocks: (params: {
    market?: string;
    sector?: string;
    filters?: Record<string, { min?: number; max?: number }>;
    sort_by?: string;
    sort_order?: string;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.market) qs.set("market", params.market);
    if (params.sector) qs.set("sector", params.sector);
    if (params.filters) qs.set("filters", JSON.stringify(params.filters));
    if (params.sort_by) qs.set("sort_by", params.sort_by);
    if (params.sort_order) qs.set("sort_order", params.sort_order);
    if (params.limit) qs.set("limit", String(params.limit));
    return fetchAPI<Record<string, unknown>[]>(`/api/screener?${qs.toString()}`);
  },

  // Portfolios
  listPortfolios: () => fetchAPI<Portfolio[]>("/api/portfolios"),

  createPortfolio: (data: { name: string; description?: string }) =>
    fetchAPI<Portfolio>("/api/portfolios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  getPortfolio: (id: string) => fetchAPI<PortfolioDetail>(`/api/portfolios/${id}`),

  addTrade: (portfolioId: string, data: {
    ticker: string;
    type: string;
    quantity: number;
    price: number;
    traded_at: string;
    notes?: string;
  }) =>
    fetchAPI<Trade>(`/api/portfolios/${portfolioId}/trades`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  listTrades: (portfolioId: string) =>
    fetchAPI<Trade[]>(`/api/portfolios/${portfolioId}/trades`),

  listDividends: (portfolioId: string) =>
    fetchAPI<Dividend[]>(`/api/portfolios/${portfolioId}/dividends`),

  // Watchlists
  listWatchlists: () => fetchAPI<Watchlist[]>("/api/watchlists"),

  createWatchlist: (name: string) =>
    fetchAPI<Watchlist>("/api/watchlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }),

  getWatchlist: (id: string) => fetchAPI<WatchlistDetail>(`/api/watchlists/${id}`),

  addStockToWatchlist: (watchlistId: string, ticker: string) =>
    fetchAPI<{ status: string }>(`/api/watchlists/${watchlistId}/stocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticker }),
    }),

  removeStockFromWatchlist: (watchlistId: string, ticker: string) =>
    fetchAPI<{ status: string }>(`/api/watchlists/${watchlistId}/stocks/${ticker}`, {
      method: "DELETE",
    }),

  // Chat
  sendMessage: (message: string, conversationId?: string) =>
    fetchAPI<ChatResponse>("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        conversation_id: conversationId || null,
      }),
    }),

  listConversations: () =>
    fetchAPI<ChatConversation[]>("/api/chat/conversations"),

  getConversation: (id: string) =>
    fetchAPI<ChatConversationDetail>(`/api/chat/conversations/${id}`),

  deleteConversation: (id: string) =>
    fetchAPI<{ status: string }>(`/api/chat/conversations/${id}`, {
      method: "DELETE",
    }),

  // Analytics
  getAnalytics: () => fetchAPI<AnalyticsData>("/api/analytics"),
};
