"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
} from "@/components/ui/table";
import { api, type StockDetail, type StockQuote, type StockAnalysis } from "@/lib/api";
import { formatCurrency, formatPct, formatCompact, formatDate, gainLossColor } from "@/lib/format";
import {
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Activity,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  Target,
  Zap,
  Calculator,
  Minus,
  CircleDollarSign,
  Gauge,
} from "lucide-react";

export default function StockDetailPage() {
  const params = useParams();
  const ticker = params.ticker as string;
  const [stock, setStock] = useState<StockDetail | null>(null);
  const [history, setHistory] = useState<StockQuote[]>([]);
  const [analysis, setAnalysis] = useState<StockAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simAmount, setSimAmount] = useState(10000);

  useEffect(() => {
    if (!ticker) return;
    async function load() {
      try {
        const [s, h] = await Promise.all([
          api.getStock(ticker),
          api.getStockHistory(ticker, 252),
        ]);
        setStock(s);
        setHistory(h.reverse());
        // Auto-load analysis
        setAnalysisLoading(true);
        api.getStockAnalysis(ticker).then(setAnalysis).catch(() => {}).finally(() => setAnalysisLoading(false));
      } catch {
        // stock not found
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [ticker]);

  async function loadAnalysis() {
    setAnalysisLoading(true);
    try {
      const a = await api.getStockAnalysis(ticker);
      setAnalysis(a);
    } catch {
      // analysis failed
    } finally {
      setAnalysisLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="ml-3 text-sm text-muted-foreground">Loading...</span>
      </div>
    );
  }

  if (!stock) {
    return (
      <div className="py-24 text-center">
        <TrendingDown className="mx-auto h-10 w-10 text-muted-foreground/30" />
        <p className="mt-3 text-muted-foreground">Stock not found.</p>
      </div>
    );
  }

  const q = stock.latest_quote;
  const ind = stock.latest_indicator;

  // Prepare candlestick data
  const chartData = history.map((h) => {
    const open = h.open ?? 0;
    const close = h.close ?? 0;
    const high = h.high ?? Math.max(open, close);
    const low = h.low ?? Math.min(open, close);
    const isGreen = close >= open;

    return {
      date: h.date,
      open,
      high,
      low,
      close,
      // For candlestick body: [bottom, top] of the body
      body: isGreen ? [open, close] : [close, open],
      // For wicks
      wickHigh: high,
      wickLow: low,
      isGreen,
    };
  });

  const isPositive = q?.change_pct != null && q.change_pct > 0;
  const isNegative = q?.change_pct != null && q.change_pct < 0;

  const recColors: Record<string, string> = {
    Buy: "text-emerald-400",
    Sell: "text-red-400",
    Hold: "text-amber-400",
  };

  const recBg: Record<string, string> = {
    Buy: "bg-emerald-500/10 border-emerald-500/20",
    Sell: "bg-red-500/10 border-red-500/20",
    Hold: "bg-amber-500/10 border-amber-500/20",
  };

  const confColors: Record<string, string> = {
    High: "bg-emerald-500/20 text-emerald-400",
    Medium: "bg-amber-500/20 text-amber-400",
    Low: "bg-muted text-muted-foreground",
  };

  function scoreBarColor(score: number): string {
    if (score >= 2) return "bg-emerald-400";
    if (score === 1) return "bg-emerald-400/60";
    if (score === 0) return "bg-muted-foreground/30";
    if (score === -1) return "bg-red-400/60";
    return "bg-red-400";
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-3xl font-bold">{stock.ticker}</h2>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">{stock.market}</span>
          </div>
          <p className="mt-1 text-muted-foreground">{stock.name}</p>
          {stock.sector && (
            <p className="text-sm text-muted-foreground/70">{stock.sector} / {stock.industry}</p>
          )}
        </div>
        {q && (
          <div className="text-right">
            <p className="text-3xl font-bold font-mono">
              {formatCurrency(q.close, stock.currency)}
            </p>
            {q.change_pct != null && (
              <div className={`flex items-center justify-end gap-1 mt-1 ${gainLossColor(q.change_pct)}`}>
                {isPositive ? <ArrowUpRight className="h-4 w-4" /> : isNegative ? <ArrowDownRight className="h-4 w-4" /> : null}
                <span className="text-lg font-semibold">
                  {q.change_pct > 0 ? "+" : ""}{formatPct(q.change_pct)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Price cards */}
      {q && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Open</CardTitle>
              <div className="rounded-lg bg-blue-500/10 p-2">
                <DollarSign className="h-4 w-4 text-blue-400" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold font-mono">{formatCurrency(q.open, stock.currency)}</p>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">High</CardTitle>
              <div className="rounded-lg bg-emerald-500/10 p-2">
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold font-mono">{formatCurrency(q.high, stock.currency)}</p>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Low</CardTitle>
              <div className="rounded-lg bg-red-500/10 p-2">
                <TrendingDown className="h-4 w-4 text-red-400" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold font-mono">{formatCurrency(q.low, stock.currency)}</p>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Volume</CardTitle>
              <div className="rounded-lg bg-amber-500/10 p-2">
                <BarChart3 className="h-4 w-4 text-amber-400" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold font-mono">{formatCompact(q.volume)}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Analysis Panel */}
      <Card className={`border-border/50 ${analysis ? recBg[analysis.recommendation] || "" : ""}`}>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Fundamental Analysis
          </CardTitle>
          {!analysis && (
            <Button
              size="sm"
              onClick={loadAnalysis}
              disabled={analysisLoading}
              className="gap-2"
            >
              {analysisLoading ? (
                <>
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  Analyze
                </>
              )}
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {!analysis && !analysisLoading && (
            <div className="py-8 text-center">
              <Target className="mx-auto h-10 w-10 text-muted-foreground/30" />
              <p className="mt-3 text-sm text-muted-foreground">
                Click &quot;Analyze&quot; to generate buy/sell/hold recommendation
              </p>
              <p className="mt-1 text-xs text-muted-foreground/60">
                Based on P/E, P/B, DY, ROE, net margin and debt ratio
              </p>
            </div>
          )}

          {analysisLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <span className="ml-3 text-sm text-muted-foreground">Analyzing fundamentals in real-time...</span>
            </div>
          )}

          {analysis && (
            <div className="space-y-6">
              {/* Recommendation Badge */}
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <p className={`text-4xl font-black ${recColors[analysis.recommendation]}`}>
                      {analysis.recommendation.toUpperCase()}
                    </p>
                    <div className="mt-1 flex items-center justify-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${confColors[analysis.confidence]}`}>
                        Confidence: {analysis.confidence}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Score: {analysis.score > 0 ? "+" : ""}{analysis.score.toFixed(0)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Price Targets */}
                <div className="grid grid-cols-2 gap-4 text-center sm:text-right">
                  {analysis.fair_value_low != null && analysis.fair_value_high != null && (
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Fair Value</p>
                      <p className="mt-1 font-mono text-sm font-bold text-primary">
                        {formatCurrency(analysis.fair_value_low, stock.currency)} – {formatCurrency(analysis.fair_value_high, stock.currency)}
                      </p>
                    </div>
                  )}
                  {analysis.support != null && analysis.resistance != null && (
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Support / Resistance</p>
                      <p className="mt-1 font-mono text-sm">
                        <span className="text-emerald-400">{formatCurrency(analysis.support, stock.currency)}</span>
                        {" / "}
                        <span className="text-red-400">{formatCurrency(analysis.resistance, stock.currency)}</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Signals */}
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Signals</p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {analysis.signals.map((s) => (
                    <div
                      key={s.indicator}
                      className="flex items-start gap-3 rounded-lg border border-border/30 bg-background/50 p-3"
                    >
                      <div className={`mt-0.5 h-2.5 w-2.5 flex-shrink-0 rounded-full ${scoreBarColor(s.score)}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{s.label}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {s.value != null ? (typeof s.value === "number" && s.value > 100 ? s.value.toFixed(0) : s.value.toFixed(1)) : "—"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">{s.reason}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div className="rounded-lg border border-border/30 bg-background/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Summary</p>
                <p className="mt-2 text-sm leading-relaxed text-foreground/80">{analysis.summary}</p>
              </div>

              {/* Disclaimer */}
              <p className="text-[10px] text-muted-foreground/50 text-center">
                This analysis is based on public fundamental indicators and does not constitute investment advice.
                Consult a professional before making financial decisions.
              </p>

              {/* Re-analyze button */}
              <div className="flex justify-center">
                <Button variant="outline" size="sm" onClick={loadAnalysis} disabled={analysisLoading} className="gap-2 border-border/50">
                  <Zap className="h-3 w-3" /> Re-analyze
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bazin/Barsi Price Zone */}
      {analysis && analysis.bazin_price != null && (
        <Card className="border-border/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Gauge className="h-5 w-5 text-primary" />
              Bazin/Barsi Price Ceiling
            </CardTitle>
            <span className="text-xs text-muted-foreground">Formula: DPS / 6%</span>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Price gauge visualization */}
              <div className="flex items-center gap-6">
                <div className="flex-1">
                  {/* Price bar */}
                  <div className="relative h-3 rounded-full bg-muted/30 overflow-hidden">
                    {(() => {
                      const bazin = analysis.bazin_price!;
                      const current = analysis.current_price;
                      const rangeMin = Math.min(current, bazin) * 0.7;
                      const rangeMax = Math.max(current, bazin) * 1.3;
                      const range = rangeMax - rangeMin;
                      const bazinPos = ((bazin - rangeMin) / range) * 100;
                      const currentPos = ((current - rangeMin) / range) * 100;

                      return (
                        <>
                          {/* Green zone (below bazin) */}
                          <div
                            className="absolute inset-y-0 left-0 bg-emerald-500/30 rounded-l-full"
                            style={{ width: `${Math.min(bazinPos * 0.9, 100)}%` }}
                          />
                          {/* Yellow zone (near bazin) */}
                          <div
                            className="absolute inset-y-0 bg-amber-500/30"
                            style={{ left: `${Math.max(bazinPos * 0.9, 0)}%`, width: `${Math.min(bazinPos * 0.2, 100 - bazinPos * 0.9)}%` }}
                          />
                          {/* Red zone (above bazin) */}
                          <div
                            className="absolute inset-y-0 right-0 bg-red-500/30 rounded-r-full"
                            style={{ width: `${Math.max(100 - bazinPos * 1.1, 0)}%` }}
                          />
                          {/* Bazin price marker */}
                          <div
                            className="absolute top-1/2 -translate-y-1/2 w-0.5 h-5 bg-amber-400"
                            style={{ left: `${Math.max(0, Math.min(bazinPos, 100))}%` }}
                          />
                          {/* Current price marker */}
                          <div
                            className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-white bg-primary shadow-lg"
                            style={{ left: `${Math.max(0, Math.min(currentPos, 98))}%` }}
                          />
                        </>
                      );
                    })()}
                  </div>
                  {/* Labels */}
                  <div className="flex justify-between mt-1.5">
                    <span className="text-[10px] text-emerald-400">Cheap</span>
                    <span className="text-[10px] text-amber-400">Price Ceiling</span>
                    <span className="text-[10px] text-red-400">Expensive</span>
                  </div>
                </div>
              </div>

              {/* Info cards */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border/30 bg-background/50 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Bazin Ceiling</p>
                  <p className="mt-1 text-lg font-bold font-mono text-amber-400">
                    {formatCurrency(analysis.bazin_price, stock.currency)}
                  </p>
                </div>
                <div className="rounded-lg border border-border/30 bg-background/50 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Current Price</p>
                  <p className="mt-1 text-lg font-bold font-mono">
                    {formatCurrency(analysis.current_price, stock.currency)}
                  </p>
                </div>
                <div className={`rounded-lg border p-3 text-center ${
                  analysis.bazin_zone === "below"
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : analysis.bazin_zone === "above"
                    ? "border-red-500/30 bg-red-500/5"
                    : "border-amber-500/30 bg-amber-500/5"
                }`}>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Zone</p>
                  <p className={`mt-1 text-lg font-bold ${
                    analysis.bazin_zone === "below"
                      ? "text-emerald-400"
                      : analysis.bazin_zone === "above"
                      ? "text-red-400"
                      : "text-amber-400"
                  }`}>
                    {analysis.bazin_zone === "below"
                      ? "BELOW"
                      : analysis.bazin_zone === "above"
                      ? "ABOVE"
                      : "FAIR"}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {analysis.bazin_zone === "below"
                      ? "Buying opportunity"
                      : analysis.bazin_zone === "above"
                      ? "Above price ceiling"
                      : "Near price ceiling"}
                  </p>
                </div>
              </div>

              {/* Dividend details */}
              <div className="grid gap-3 sm:grid-cols-2">
                {analysis.dividend_per_share != null && (
                  <div className="flex items-center gap-3 rounded-lg border border-border/30 bg-background/50 p-3">
                    <div className="rounded-lg bg-emerald-500/10 p-2">
                      <CircleDollarSign className="h-4 w-4 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">DPS (Dividend Per Share)</p>
                      <p className="font-mono text-sm font-bold">{formatCurrency(analysis.dividend_per_share, stock.currency)}</p>
                    </div>
                  </div>
                )}
                {analysis.payout_ratio != null && (
                  <div className="flex items-center gap-3 rounded-lg border border-border/30 bg-background/50 p-3">
                    <div className="rounded-lg bg-blue-500/10 p-2">
                      <Target className="h-4 w-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Payout Ratio</p>
                      <p className="font-mono text-sm font-bold">{(analysis.payout_ratio * 100).toFixed(1)}%</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Explanation */}
              <div className="rounded-lg border border-border/30 bg-background/50 p-3">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  <span className="font-semibold text-foreground/80">Bazin/Barsi Formula:</span> The Price Ceiling is calculated by dividing the Dividend Per Share (DPS) from the last 12 months by 6% (minimum acceptable rate). If the stock is <span className="text-emerald-400 font-medium">below</span> the ceiling, dividends yield more than 6% p.a. — considered attractive for passive income.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Investment Simulation */}
      {q?.close != null && history.length >= 2 && (() => {
        const closes = history.map((h) => h.close).filter((c): c is number => c != null);
        if (closes.length === 0) return null;

        const currentPrice = q.close!;
        const minPrice = Math.min(...closes);
        const maxPrice = Math.max(...closes);
        const avgPrice = closes.reduce((a, b) => a + b, 0) / closes.length;

        // Find dates
        const minEntry = history.find((h) => h.close === minPrice);
        const maxEntry = history.find((h) => h.close === maxPrice);

        const scenarios = [
          { label: "At Low", price: minPrice, date: minEntry?.date, icon: TrendingDown, color: "emerald", desc: "Best scenario" },
          { label: "At Average", price: avgPrice, date: null, icon: Minus, color: "blue", desc: "Average scenario" },
          { label: "At High", price: maxPrice, date: maxEntry?.date, icon: TrendingUp, color: "red", desc: "Worst scenario" },
        ];

        return (
          <Card className="border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-primary" />
                Investment Simulation
              </CardTitle>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Amount:</span>
                <div className="flex items-center gap-1">
                  {[1000, 5000, 10000, 50000].map((val) => (
                    <button
                      key={val}
                      onClick={() => setSimAmount(val)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                        simAmount === val
                          ? "bg-primary/15 text-primary"
                          : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                      }`}
                    >
                      {val >= 1000 ? `${val / 1000}k` : val}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground mb-4">
                If you had invested <span className="text-foreground font-semibold">{formatCurrency(simAmount, stock.currency)}</span> in {stock.ticker} last year:
              </p>

              <div className="grid gap-4 md:grid-cols-3">
                {scenarios.map((s) => {
                  const qty = Math.floor(simAmount / s.price);
                  const invested = qty * s.price;
                  const currentValue = qty * currentPrice;
                  const gainLoss = currentValue - invested;
                  const gainLossPct = invested > 0 ? ((gainLoss / invested) * 100) : 0;
                  const isPositive = gainLoss >= 0;
                  const Icon = s.icon;
                  const borderColor = s.color === "emerald" ? "border-emerald-500/20" : s.color === "blue" ? "border-blue-500/20" : "border-red-500/20";
                  const bgColor = s.color === "emerald" ? "bg-emerald-500/5" : s.color === "blue" ? "bg-blue-500/5" : "bg-red-500/5";
                  const iconColor = s.color === "emerald" ? "text-emerald-400" : s.color === "blue" ? "text-blue-400" : "text-red-400";
                  const iconBg = s.color === "emerald" ? "bg-emerald-500/10" : s.color === "blue" ? "bg-blue-500/10" : "bg-red-500/10";

                  return (
                    <div key={s.label} className={`rounded-lg border ${borderColor} ${bgColor} p-4`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`rounded-lg ${iconBg} p-1.5`}>
                            <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
                          </div>
                          <div>
                            <p className="text-sm font-semibold">{s.label}</p>
                            <p className="text-[10px] text-muted-foreground">{s.desc}</p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Buy price</span>
                          <span className="font-mono font-medium">{formatCurrency(s.price, stock.currency)}</span>
                        </div>
                        {s.date && (
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Date</span>
                            <span className="font-mono">{formatDate(s.date)}</span>
                          </div>
                        )}
                        {!s.date && (
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Period</span>
                            <span className="font-mono">1 year average</span>
                          </div>
                        )}
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Quantity</span>
                          <span className="font-mono font-medium">{qty} shares</span>
                        </div>

                        <div className="my-2 border-t border-border/30" />

                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Invested</span>
                          <span className="font-mono">{formatCurrency(invested, stock.currency)}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Current value</span>
                          <span className="font-mono font-medium">{formatCurrency(currentValue, stock.currency)}</span>
                        </div>

                        <div className="my-2 border-t border-border/30" />

                        <div className="flex justify-between items-center">
                          <span className="text-xs text-muted-foreground">Result</span>
                          <div className="text-right">
                            <p className={`font-mono text-sm font-bold ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
                              {isPositive ? "+" : ""}{formatCurrency(gainLoss, stock.currency)}
                            </p>
                            <p className={`font-mono text-xs ${isPositive ? "text-emerald-400/70" : "text-red-400/70"}`}>
                              {isPositive ? "+" : ""}{gainLossPct.toFixed(2)}%
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 rounded-lg border border-border/30 bg-background/50 p-3">
                <div className="flex items-start gap-2">
                  <Target className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-foreground/80">Current price: {formatCurrency(currentPrice, stock.currency)}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {currentPrice <= avgPrice
                        ? `Trading ${((1 - currentPrice / avgPrice) * 100).toFixed(1)}% below the 1-year average (${formatCurrency(avgPrice, stock.currency)}) — historically could be an entry point.`
                        : `Trading ${((currentPrice / avgPrice - 1) * 100).toFixed(1)}% above the 1-year average (${formatCurrency(avgPrice, stock.currency)}) — price above recent historical levels.`}
                    </p>
                    {analysis && (
                      <p className="text-[11px] mt-1">
                        <span className={recColors[analysis.recommendation]}>
                          Signal: {analysis.recommendation.toUpperCase()}
                        </span>
                        <span className="text-muted-foreground"> (score {analysis.score > 0 ? "+" : ""}{analysis.score.toFixed(0)})</span>
                        {analysis.fair_value_low != null && analysis.fair_value_high != null && (
                          <span className="text-muted-foreground">
                            {" "}— Estimated fair value: {formatCurrency(analysis.fair_value_low, stock.currency)} to {formatCurrency(analysis.fair_value_high, stock.currency)}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-center text-[10px] text-muted-foreground/50">
                Educational simulation with historical data. Past performance does not guarantee future results.
              </p>
            </CardContent>
          </Card>
        );
      })()}

      <Tabs defaultValue="chart">
        <TabsList>
          <TabsTrigger value="chart">Chart</TabsTrigger>
          <TabsTrigger value="indicators">Indicators</TabsTrigger>
        </TabsList>

        <TabsContent value="chart">
          <Card className="border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                Price History (1 year)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length === 0 ? (
                <div className="py-12 text-center">
                  <Activity className="mx-auto h-10 w-10 text-muted-foreground/30" />
                  <p className="mt-3 text-sm text-muted-foreground">No historical data available.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <ComposedChart data={chartData} barGap={0} barCategoryGap="5%">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      tickFormatter={(v) => {
                        const d = new Date(v);
                        return `${d.getMonth() + 1}/${d.getFullYear().toString().slice(2)}`;
                      }}
                      stroke="rgba(255,255,255,0.1)"
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      domain={["auto", "auto"]}
                      stroke="rgba(255,255,255,0.1)"
                      tickFormatter={(v) => v.toFixed(2)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#111827",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload || !payload.length) return null;
                        const data = payload[0].payload;
                        return (
                          <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 shadow-lg">
                            <p className="text-xs text-gray-400 mb-2">{formatDate(label)}</p>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                              <span className="text-gray-400">Open:</span>
                              <span className="font-mono text-right">{formatCurrency(data.open, stock.currency)}</span>
                              <span className="text-gray-400">High:</span>
                              <span className="font-mono text-right text-emerald-400">{formatCurrency(data.high, stock.currency)}</span>
                              <span className="text-gray-400">Low:</span>
                              <span className="font-mono text-right text-red-400">{formatCurrency(data.low, stock.currency)}</span>
                              <span className="text-gray-400">Close:</span>
                              <span className={`font-mono text-right font-semibold ${data.isGreen ? "text-emerald-400" : "text-red-400"}`}>
                                {formatCurrency(data.close, stock.currency)}
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    {/* Candlestick wicks (high-low lines) */}
                    <Bar dataKey="wickHigh" fill="transparent" />
                    {/* Candlestick bodies */}
                    <Bar dataKey="body" minPointSize={1}>
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.isGreen ? "#10b981" : "#ef4444"}
                          stroke={entry.isGreen ? "#10b981" : "#ef4444"}
                        />
                      ))}
                    </Bar>
                    {/* Reference line for current price */}
                    {q?.close && (
                      <ReferenceLine
                        y={q.close}
                        stroke="#6366f1"
                        strokeDasharray="5 5"
                        strokeWidth={1}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="indicators">
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Fundamental Indicators
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!ind ? (
                <div className="py-12 text-center">
                  <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/30" />
                  <p className="mt-3 text-sm text-muted-foreground">Indicators not available.</p>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">Valuation</h4>
                    <Table>
                      <TableBody>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">P/L</TableCell>
                          <TableCell className="text-right font-mono">{ind.pe_ratio?.toFixed(2) ?? "—"}</TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">P/VP</TableCell>
                          <TableCell className="text-right font-mono">{ind.pb_ratio?.toFixed(2) ?? "—"}</TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">P/S</TableCell>
                          <TableCell className="text-right font-mono">{ind.ps_ratio?.toFixed(2) ?? "—"}</TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Dividend Yield</TableCell>
                          <TableCell className="text-right font-mono">
                            {ind.dividend_yield != null ? formatPct(ind.dividend_yield * 100) : "—"}
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">EPS</TableCell>
                          <TableCell className="text-right font-mono">{ind.eps?.toFixed(2) ?? "—"}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>

                  <div>
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-widest text-blue-400">Profitability</h4>
                    <Table>
                      <TableBody>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">ROE</TableCell>
                          <TableCell className="text-right font-mono">
                            {ind.roe != null ? formatPct(ind.roe * 100) : "—"}
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">ROA</TableCell>
                          <TableCell className="text-right font-mono">
                            {ind.roa != null ? formatPct(ind.roa * 100) : "—"}
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Net Margin</TableCell>
                          <TableCell className="text-right font-mono">
                            {ind.net_margin != null ? formatPct(ind.net_margin * 100) : "—"}
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">EBITDA Margin</TableCell>
                          <TableCell className="text-right font-mono">
                            {ind.ebitda_margin != null ? formatPct(ind.ebitda_margin * 100) : "—"}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>

                  <div>
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-widest text-amber-400">Financial Health</h4>
                    <Table>
                      <TableBody>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Debt/Equity</TableCell>
                          <TableCell className="text-right font-mono">{ind.debt_to_equity?.toFixed(2) ?? "—"}</TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Current Ratio</TableCell>
                          <TableCell className="text-right font-mono">{ind.current_ratio?.toFixed(2) ?? "—"}</TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Market Cap</TableCell>
                          <TableCell className="text-right font-mono">{formatCompact(ind.market_cap)}</TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Receita</TableCell>
                          <TableCell className="text-right font-mono">{formatCompact(ind.revenue)}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
