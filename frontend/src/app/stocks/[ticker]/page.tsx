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
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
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
        <span className="ml-3 text-sm text-muted-foreground">Carregando...</span>
      </div>
    );
  }

  if (!stock) {
    return (
      <div className="py-24 text-center">
        <TrendingDown className="mx-auto h-10 w-10 text-muted-foreground/30" />
        <p className="mt-3 text-muted-foreground">Ação não encontrada.</p>
      </div>
    );
  }

  const q = stock.latest_quote;
  const ind = stock.latest_indicator;

  const chartData = history.map((h) => ({
    date: h.date,
    close: h.close,
  }));

  const isPositive = q?.change_pct != null && q.change_pct > 0;
  const isNegative = q?.change_pct != null && q.change_pct < 0;

  const recColors: Record<string, string> = {
    Compra: "text-emerald-400",
    Venda: "text-red-400",
    Aguardar: "text-amber-400",
  };

  const recBg: Record<string, string> = {
    Compra: "bg-emerald-500/10 border-emerald-500/20",
    Venda: "bg-red-500/10 border-red-500/20",
    Aguardar: "bg-amber-500/10 border-amber-500/20",
  };

  const confColors: Record<string, string> = {
    Alta: "bg-emerald-500/20 text-emerald-400",
    Média: "bg-amber-500/20 text-amber-400",
    Baixa: "bg-muted text-muted-foreground",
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
              <CardTitle className="text-sm font-medium text-muted-foreground">Abertura</CardTitle>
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
              <CardTitle className="text-sm font-medium text-muted-foreground">Máxima</CardTitle>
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
              <CardTitle className="text-sm font-medium text-muted-foreground">Mínima</CardTitle>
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
            Análise Fundamentalista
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
                  Analisando...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  Analisar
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
                Clique em &quot;Analisar&quot; para gerar recomendação de compra/venda/hold
              </p>
              <p className="mt-1 text-xs text-muted-foreground/60">
                Baseado em P/L, P/VP, DY, ROE, margem líquida e endividamento
              </p>
            </div>
          )}

          {analysisLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <span className="ml-3 text-sm text-muted-foreground">Analisando fundamentos em tempo real...</span>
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
                        Confiança: {analysis.confidence}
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
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Valor Justo</p>
                      <p className="mt-1 font-mono text-sm font-bold text-primary">
                        {formatCurrency(analysis.fair_value_low, stock.currency)} – {formatCurrency(analysis.fair_value_high, stock.currency)}
                      </p>
                    </div>
                  )}
                  {analysis.support != null && analysis.resistance != null && (
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Suporte / Resistência</p>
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
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Sinais</p>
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
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Resumo</p>
                <p className="mt-2 text-sm leading-relaxed text-foreground/80">{analysis.summary}</p>
              </div>

              {/* Disclaimer */}
              <p className="text-[10px] text-muted-foreground/50 text-center">
                Esta análise é baseada em indicadores fundamentalistas públicos e não constitui recomendação de investimento.
                Consulte um profissional antes de tomar decisões financeiras.
              </p>

              {/* Re-analyze button */}
              <div className="flex justify-center">
                <Button variant="outline" size="sm" onClick={loadAnalysis} disabled={analysisLoading} className="gap-2 border-border/50">
                  <Zap className="h-3 w-3" /> Analisar novamente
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
              Preco Teto Bazin/Barsi
            </CardTitle>
            <span className="text-xs text-muted-foreground">Formula: DPA / 6%</span>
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
                    <span className="text-[10px] text-emerald-400">Barato</span>
                    <span className="text-[10px] text-amber-400">Preco Teto</span>
                    <span className="text-[10px] text-red-400">Caro</span>
                  </div>
                </div>
              </div>

              {/* Info cards */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border/30 bg-background/50 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Preco Teto Bazin</p>
                  <p className="mt-1 text-lg font-bold font-mono text-amber-400">
                    {formatCurrency(analysis.bazin_price, stock.currency)}
                  </p>
                </div>
                <div className="rounded-lg border border-border/30 bg-background/50 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Preco Atual</p>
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
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Zona</p>
                  <p className={`mt-1 text-lg font-bold ${
                    analysis.bazin_zone === "below"
                      ? "text-emerald-400"
                      : analysis.bazin_zone === "above"
                      ? "text-red-400"
                      : "text-amber-400"
                  }`}>
                    {analysis.bazin_zone === "below"
                      ? "ABAIXO"
                      : analysis.bazin_zone === "above"
                      ? "ACIMA"
                      : "JUSTO"}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {analysis.bazin_zone === "below"
                      ? "Oportunidade de compra"
                      : analysis.bazin_zone === "above"
                      ? "Acima do preco teto"
                      : "Proximo do preco teto"}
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
                      <p className="text-[10px] text-muted-foreground">DPA (Dividendo por Acao)</p>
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
                  <span className="font-semibold text-foreground/80">Formula Bazin/Barsi:</span> O Preco Teto e calculado dividindo o Dividendo por Acao (DPA) dos ultimos 12 meses por 6% (taxa minima aceitavel). Se a acao esta <span className="text-emerald-400 font-medium">abaixo</span> do preco teto, os dividendos pagam mais de 6% a.a. — considerado atrativo para renda passiva.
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
          { label: "Na Minima", price: minPrice, date: minEntry?.date, icon: TrendingDown, color: "emerald", desc: "Melhor cenario" },
          { label: "Na Media", price: avgPrice, date: null, icon: Minus, color: "blue", desc: "Cenario medio" },
          { label: "Na Maxima", price: maxPrice, date: maxEntry?.date, icon: TrendingUp, color: "red", desc: "Pior cenario" },
        ];

        return (
          <Card className="border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-primary" />
                Simulacao de Investimento
              </CardTitle>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Valor:</span>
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
                Se voce tivesse investido <span className="text-foreground font-semibold">{formatCurrency(simAmount, stock.currency)}</span> em {stock.ticker} no ultimo ano:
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
                          <span className="text-muted-foreground">Preco de compra</span>
                          <span className="font-mono font-medium">{formatCurrency(s.price, stock.currency)}</span>
                        </div>
                        {s.date && (
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Data</span>
                            <span className="font-mono">{formatDate(s.date)}</span>
                          </div>
                        )}
                        {!s.date && (
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Periodo</span>
                            <span className="font-mono">Media 1 ano</span>
                          </div>
                        )}
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Quantidade</span>
                          <span className="font-mono font-medium">{qty} cotas</span>
                        </div>

                        <div className="my-2 border-t border-border/30" />

                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Investido</span>
                          <span className="font-mono">{formatCurrency(invested, stock.currency)}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Valor atual</span>
                          <span className="font-mono font-medium">{formatCurrency(currentValue, stock.currency)}</span>
                        </div>

                        <div className="my-2 border-t border-border/30" />

                        <div className="flex justify-between items-center">
                          <span className="text-xs text-muted-foreground">Resultado</span>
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
                    <p className="text-xs font-semibold text-foreground/80">Preco atual: {formatCurrency(currentPrice, stock.currency)}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {currentPrice <= avgPrice
                        ? `Esta ${((1 - currentPrice / avgPrice) * 100).toFixed(1)}% abaixo da media de 1 ano (${formatCurrency(avgPrice, stock.currency)}) — historicamente pode ser um ponto de entrada.`
                        : `Esta ${((currentPrice / avgPrice - 1) * 100).toFixed(1)}% acima da media de 1 ano (${formatCurrency(avgPrice, stock.currency)}) — preco acima do historico recente.`}
                    </p>
                    {analysis && (
                      <p className="text-[11px] mt-1">
                        <span className={recColors[analysis.recommendation]}>
                          Sinal: {analysis.recommendation.toUpperCase()}
                        </span>
                        <span className="text-muted-foreground"> (score {analysis.score > 0 ? "+" : ""}{analysis.score.toFixed(0)})</span>
                        {analysis.fair_value_low != null && analysis.fair_value_high != null && (
                          <span className="text-muted-foreground">
                            {" "}— Valor justo estimado: {formatCurrency(analysis.fair_value_low, stock.currency)} a {formatCurrency(analysis.fair_value_high, stock.currency)}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-center text-[10px] text-muted-foreground/50">
                Simulacao educacional com dados historicos. Rentabilidade passada nao garante resultados futuros.
              </p>
            </CardContent>
          </Card>
        );
      })()}

      <Tabs defaultValue="chart">
        <TabsList>
          <TabsTrigger value="chart">Gráfico</TabsTrigger>
          <TabsTrigger value="indicators">Indicadores</TabsTrigger>
        </TabsList>

        <TabsContent value="chart">
          <Card className="border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                Histórico de Preço (1 ano)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length === 0 ? (
                <div className="py-12 text-center">
                  <Activity className="mx-auto h-10 w-10 text-muted-foreground/30" />
                  <p className="mt-3 text-sm text-muted-foreground">Sem dados históricos.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      tickFormatter={(v) => {
                        const d = new Date(v);
                        return `${d.getMonth() + 1}/${d.getFullYear().toString().slice(2)}`;
                      }}
                      stroke="rgba(255,255,255,0.1)"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      domain={["auto", "auto"]}
                      stroke="rgba(255,255,255,0.1)"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#111827",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                      formatter={(value: number | undefined) => value != null ? formatCurrency(value, stock.currency) : "—"}
                      labelFormatter={(label) => formatDate(label as string)}
                    />
                    <Line
                      type="monotone"
                      dataKey="close"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4, fill: "#10b981" }}
                    />
                  </LineChart>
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
                Indicadores Fundamentalistas
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!ind ? (
                <div className="py-12 text-center">
                  <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/30" />
                  <p className="mt-3 text-sm text-muted-foreground">Indicadores não disponíveis.</p>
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
                          <TableCell className="text-muted-foreground">P/Receita</TableCell>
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
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-widest text-blue-400">Rentabilidade</h4>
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
                          <TableCell className="text-muted-foreground">Margem Líquida</TableCell>
                          <TableCell className="text-right font-mono">
                            {ind.net_margin != null ? formatPct(ind.net_margin * 100) : "—"}
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Margem EBITDA</TableCell>
                          <TableCell className="text-right font-mono">
                            {ind.ebitda_margin != null ? formatPct(ind.ebitda_margin * 100) : "—"}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>

                  <div>
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-widest text-amber-400">Saúde Financeira</h4>
                    <Table>
                      <TableBody>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Dívida/PL</TableCell>
                          <TableCell className="text-right font-mono">{ind.debt_to_equity?.toFixed(2) ?? "—"}</TableCell>
                        </TableRow>
                        <TableRow className="border-border/30 hover:bg-white/[0.02]">
                          <TableCell className="text-muted-foreground">Liquidez Corrente</TableCell>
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
