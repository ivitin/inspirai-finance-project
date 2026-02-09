"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  api,
  type AnalyticsData,
  type RecommendationEntry,
  type AnalyticsStockEntry,
} from "@/lib/api";
import { formatCurrency, formatPct, formatCompact, gainLossColor } from "@/lib/format";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  PieChart,
  Briefcase,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Zap,
  Activity,
  CheckCircle2,
  XCircle,
  MinusCircle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
  Legend,
} from "recharts";

const COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6",
  "#06b6d4", "#ec4899", "#84cc16", "#f97316", "#6366f1",
];

function ScoreBar({ score }: { score: number }) {
  const normalized = Math.max(-100, Math.min(100, score));
  const width = Math.abs(normalized) / 2;
  const isPositive = normalized >= 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 rounded-full bg-white/10 overflow-hidden relative">
        <div
          className={`h-full rounded-full ${isPositive ? "bg-emerald-400" : "bg-red-400"}`}
          style={{
            width: `${width}%`,
            marginLeft: isPositive ? "50%" : `${50 - width}%`,
          }}
        />
        <div className="absolute left-1/2 top-0 h-full w-px bg-white/20" />
      </div>
      <span className={`text-xs font-mono ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
        {normalized > 0 ? "+" : ""}{normalized.toFixed(0)}
      </span>
    </div>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "simulation" | "recommendations">("overview");

  useEffect(() => {
    async function load() {
      try {
        const analytics = await api.getAnalytics();
        setData(analytics);
      } catch (err) {
        console.error("Failed to load analytics:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="ml-3 text-sm text-muted-foreground">Carregando analytics...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        Nenhum dado disponivel. Cadastre acoes e sincronize os dados primeiro.
      </div>
    );
  }

  const { market_overview, daily_movers, sector_breakdown, portfolio_summary, recommendations, simulation } = data;

  // Chart data
  const sectorChartData = sector_breakdown.slice(0, 8).map((s) => ({
    name: s.sector.length > 15 ? s.sector.slice(0, 15) + "..." : s.sector,
    fullName: s.sector,
    count: s.stock_count,
    change: s.avg_change_pct,
  }));

  const marketPieData = [
    { name: "Brasil", value: market_overview.market_distribution.BR },
    { name: "EUA", value: market_overview.market_distribution.US },
  ].filter((d) => d.value > 0);

  const recPieData = [
    { name: "Compra", value: recommendations.buy, color: "#10b981" },
    { name: "Venda", value: recommendations.sell, color: "#ef4444" },
    { name: "Aguardar", value: recommendations.hold, color: "#f59e0b" },
  ].filter((d) => d.value > 0);

  const simulationBarData = [
    { name: "Compra", return: simulation.buy_avg_return, count: simulation.buy_count, fill: "#10b981" },
    { name: "Aguardar", return: simulation.hold_avg_return, count: simulation.hold_count, fill: "#f59e0b" },
    { name: "Venda", return: simulation.sell_avg_return, count: simulation.sell_count, fill: "#ef4444" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" />
          Analytics
        </h2>
        <p className="text-sm text-muted-foreground">
          Visao geral do mercado, performance e simulacao de estrategia
        </p>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-1 rounded-lg bg-white/5 p-1 w-fit">
        {[
          { key: "overview" as const, label: "Visao Geral", icon: PieChart },
          { key: "simulation" as const, label: "Simulacao Diaria", icon: Zap },
          { key: "recommendations" as const, label: "Recomendacoes", icon: Target },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-primary/15 text-primary shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ===== OVERVIEW TAB ===== */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Acoes Monitoradas</CardTitle>
                <div className="rounded-lg bg-emerald-500/10 p-2">
                  <Activity className="h-4 w-4 text-emerald-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{market_overview.total_stocks}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {market_overview.market_distribution.BR} BR / {market_overview.market_distribution.US} US
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Market Cap Total</CardTitle>
                <div className="rounded-lg bg-blue-500/10 p-2">
                  <BarChart3 className="h-4 w-4 text-blue-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{formatCompact(market_overview.total_market_cap)}</div>
                <p className="mt-1 text-xs text-muted-foreground">Somatorio das acoes cadastradas</p>
              </CardContent>
            </Card>

            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Patrimonio Investido</CardTitle>
                <div className="rounded-lg bg-violet-500/10 p-2">
                  <Briefcase className="h-4 w-4 text-violet-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{formatCurrency(portfolio_summary.total_invested)}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {portfolio_summary.portfolios.length} carteira(s)
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Lucro/Prejuizo</CardTitle>
                <div className={`rounded-lg p-2 ${portfolio_summary.total_gain_loss >= 0 ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
                  {portfolio_summary.total_gain_loss >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-red-400" />
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-3xl font-bold ${gainLossColor(portfolio_summary.total_gain_loss)}`}>
                  {formatCurrency(portfolio_summary.total_gain_loss)}
                </div>
                <p className={`mt-1 text-xs ${gainLossColor(portfolio_summary.total_gain_loss_pct)}`}>
                  {portfolio_summary.total_gain_loss_pct > 0 ? "+" : ""}
                  {formatPct(portfolio_summary.total_gain_loss_pct)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Top Movers + Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top Gainers */}
            <Card className="border-border/50">
              <CardHeader className="flex flex-row items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-400" />
                <CardTitle className="text-base">Maiores Altas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {daily_movers.top_gainers.map((s) => (
                  <Link
                    key={s.ticker}
                    href={`/stocks/${s.ticker}`}
                    className="flex items-center justify-between rounded-lg p-3 transition-all hover:bg-white/[0.03] border border-transparent hover:border-border/50"
                  >
                    <div>
                      <span className="font-semibold text-primary">{s.ticker}</span>
                      <p className="text-xs text-muted-foreground truncate max-w-[180px]">{s.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm">{s.current_price != null ? formatCurrency(s.current_price) : "—"}</p>
                      <div className="flex items-center justify-end gap-0.5 text-xs text-emerald-400">
                        <ArrowUpRight className="h-3 w-3" />
                        +{formatPct(s.change_pct)}
                      </div>
                    </div>
                  </Link>
                ))}
                {daily_movers.top_gainers.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">Sem dados de variacao</p>
                )}
              </CardContent>
            </Card>

            {/* Top Losers */}
            <Card className="border-border/50">
              <CardHeader className="flex flex-row items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-400" />
                <CardTitle className="text-base">Maiores Baixas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {daily_movers.top_losers.map((s) => (
                  <Link
                    key={s.ticker}
                    href={`/stocks/${s.ticker}`}
                    className="flex items-center justify-between rounded-lg p-3 transition-all hover:bg-white/[0.03] border border-transparent hover:border-border/50"
                  >
                    <div>
                      <span className="font-semibold text-primary">{s.ticker}</span>
                      <p className="text-xs text-muted-foreground truncate max-w-[180px]">{s.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm">{s.current_price != null ? formatCurrency(s.current_price) : "—"}</p>
                      <div className="flex items-center justify-end gap-0.5 text-xs text-red-400">
                        <ArrowDownRight className="h-3 w-3" />
                        {formatPct(s.change_pct)}
                      </div>
                    </div>
                  </Link>
                ))}
                {daily_movers.top_losers.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">Sem dados de variacao</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sector breakdown + Market distribution */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Sector performance bar chart */}
            <Card className="border-border/50 lg:col-span-2">
              <CardHeader className="flex flex-row items-center gap-2">
                <BarChart3 className="h-4 w-4 text-blue-400" />
                <CardTitle className="text-base">Performance por Setor</CardTitle>
              </CardHeader>
              <CardContent>
                {sectorChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={sectorChartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                      <XAxis type="number" tick={{ fill: "#888", fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                      <YAxis type="category" dataKey="name" tick={{ fill: "#888", fontSize: 11 }} width={120} />
                      <Tooltip
                        contentStyle={{ background: "#1a1a2e", border: "1px solid #333", borderRadius: 8 }}
                        labelStyle={{ color: "#fff" }}
                        formatter={(value: number) => [`${value.toFixed(2)}%`, "Variacao media"]}
                      />
                      <Bar dataKey="change" radius={[0, 4, 4, 0]}>
                        {sectorChartData.map((entry, i) => (
                          <Cell key={i} fill={entry.change >= 0 ? "#10b981" : "#ef4444"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-12">Sem dados de setor disponiveis</p>
                )}
              </CardContent>
            </Card>

            {/* Market & Recommendation pie charts */}
            <div className="space-y-6">
              <Card className="border-border/50">
                <CardHeader className="flex flex-row items-center gap-2">
                  <PieChart className="h-4 w-4 text-amber-400" />
                  <CardTitle className="text-base">Mercado</CardTitle>
                </CardHeader>
                <CardContent>
                  {marketPieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={150}>
                      <RechartsPie>
                        <Pie
                          data={marketPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={35}
                          outerRadius={55}
                          dataKey="value"
                          label={({ name, value }) => `${name}: ${value}`}
                        >
                          {marketPieData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333", borderRadius: 8 }} />
                      </RechartsPie>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-6">Sem dados</p>
                  )}
                </CardContent>
              </Card>

              <Card className="border-border/50">
                <CardHeader className="flex flex-row items-center gap-2">
                  <Target className="h-4 w-4 text-violet-400" />
                  <CardTitle className="text-base">Sinais</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span className="text-sm">Compra</span>
                      </div>
                      <span className="font-bold text-emerald-400">{recommendations.buy}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MinusCircle className="h-4 w-4 text-amber-400" />
                        <span className="text-sm">Aguardar</span>
                      </div>
                      <span className="font-bold text-amber-400">{recommendations.hold}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <XCircle className="h-4 w-4 text-red-400" />
                        <span className="text-sm">Venda</span>
                      </div>
                      <span className="font-bold text-red-400">{recommendations.sell}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Portfolio cards */}
          {portfolio_summary.portfolios.length > 0 && (
            <Card className="border-border/50">
              <CardHeader className="flex flex-row items-center gap-2">
                <Briefcase className="h-4 w-4 text-blue-400" />
                <CardTitle className="text-base">Carteiras</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {portfolio_summary.portfolios.map((p) => (
                    <Link
                      key={p.id}
                      href="/portfolio"
                      className="rounded-lg border border-border/50 p-4 transition-all hover:border-primary/30 hover:bg-white/[0.02]"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-xs text-muted-foreground">{p.positions} posicoes</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">Investido</p>
                          <p className="font-mono">{formatCurrency(p.total_invested)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Valor Atual</p>
                          <p className="font-mono">{formatCurrency(p.market_value)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">L/P</p>
                          <p className={`font-mono ${gainLossColor(p.gain_loss)}`}>
                            {formatCurrency(p.gain_loss)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Rentabilidade</p>
                          <p className={`font-mono ${gainLossColor(p.gain_loss_pct)}`}>
                            {p.gain_loss_pct > 0 ? "+" : ""}{formatPct(p.gain_loss_pct)}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ===== SIMULATION TAB ===== */}
      {activeTab === "simulation" && (
        <div className="space-y-6">
          {/* Simulation headline */}
          <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-400" />
                Simulacao de Estrategia — Resultado Diario
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Como as recomendacoes baseadas em fundamentos se sairam no dia de hoje?
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 md:grid-cols-3 mb-6">
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Sinal: COMPRA ({simulation.buy_count} acoes)</p>
                  <p className={`text-2xl font-bold font-mono ${gainLossColor(simulation.buy_avg_return)}`}>
                    {simulation.buy_avg_return > 0 ? "+" : ""}{formatPct(simulation.buy_avg_return)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">retorno medio hoje</p>
                </div>

                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Sinal: AGUARDAR ({simulation.hold_count} acoes)</p>
                  <p className={`text-2xl font-bold font-mono ${gainLossColor(simulation.hold_avg_return)}`}>
                    {simulation.hold_avg_return > 0 ? "+" : ""}{formatPct(simulation.hold_avg_return)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">retorno medio hoje</p>
                </div>

                <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Sinal: VENDA ({simulation.sell_count} acoes)</p>
                  <p className={`text-2xl font-bold font-mono ${gainLossColor(simulation.sell_avg_return)}`}>
                    {simulation.sell_avg_return > 0 ? "+" : ""}{formatPct(simulation.sell_avg_return)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">retorno medio hoje</p>
                </div>
              </div>

              {/* Alpha */}
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-center">
                <p className="text-sm text-muted-foreground mb-1">Alpha da Estrategia (Compra - Venda)</p>
                <p className={`text-3xl font-bold font-mono ${gainLossColor(simulation.strategy_alpha)}`}>
                  {simulation.strategy_alpha > 0 ? "+" : ""}{formatPct(simulation.strategy_alpha)}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  {simulation.strategy_alpha > 0
                    ? "Estrategia superou o oposto — sinais fundamentalistas acertaram"
                    : simulation.strategy_alpha < 0
                    ? "Estrategia ficou abaixo — mercado nao seguiu os fundamentos hoje"
                    : "Sem diferenca entre compra e venda hoje"}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Simulation bar chart */}
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="text-base">Retorno Medio por Sinal</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={simulationBarData} margin={{ top: 10, right: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="name" tick={{ fill: "#888", fontSize: 12 }} />
                  <YAxis tick={{ fill: "#888", fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    contentStyle={{ background: "#1a1a2e", border: "1px solid #333", borderRadius: 8 }}
                    formatter={(value: number) => [`${value.toFixed(2)}%`, "Retorno medio"]}
                  />
                  <Bar dataKey="return" radius={[4, 4, 0, 0]}>
                    {simulationBarData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Buy & Sell stock details */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-border/50">
              <CardHeader className="flex flex-row items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <CardTitle className="text-base">Acoes com Sinal de Compra — Resultado Hoje</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {simulation.buy_stocks.map((s) => (
                    <Link
                      key={s.ticker}
                      href={`/stocks/${s.ticker}`}
                      className="flex items-center justify-between rounded-lg p-3 hover:bg-white/[0.03] border border-transparent hover:border-border/50 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div>
                          <span className="font-semibold text-primary">{s.ticker}</span>
                          <p className="text-xs text-muted-foreground truncate max-w-[140px]">{s.name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <ScoreBar score={s.score} />
                        <div className="text-right min-w-[70px]">
                          {s.change_pct != null ? (
                            <span className={`text-sm font-mono ${gainLossColor(s.change_pct)}`}>
                              {s.change_pct > 0 ? "+" : ""}{formatPct(s.change_pct)}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                  {simulation.buy_stocks.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-6">Nenhuma acao com sinal de compra</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/50">
              <CardHeader className="flex flex-row items-center gap-2">
                <XCircle className="h-4 w-4 text-red-400" />
                <CardTitle className="text-base">Acoes com Sinal de Venda — Resultado Hoje</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {simulation.sell_stocks.map((s) => (
                    <Link
                      key={s.ticker}
                      href={`/stocks/${s.ticker}`}
                      className="flex items-center justify-between rounded-lg p-3 hover:bg-white/[0.03] border border-transparent hover:border-border/50 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div>
                          <span className="font-semibold text-primary">{s.ticker}</span>
                          <p className="text-xs text-muted-foreground truncate max-w-[140px]">{s.name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <ScoreBar score={s.score} />
                        <div className="text-right min-w-[70px]">
                          {s.change_pct != null ? (
                            <span className={`text-sm font-mono ${gainLossColor(s.change_pct)}`}>
                              {s.change_pct > 0 ? "+" : ""}{formatPct(s.change_pct)}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                  {simulation.sell_stocks.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-6">Nenhuma acao com sinal de venda</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <p className="text-center text-[11px] text-muted-foreground/50">
            Simulacao educacional baseada em indicadores fundamentalistas. Nao constitui recomendacao de investimento.
          </p>
        </div>
      )}

      {/* ===== RECOMMENDATIONS TAB ===== */}
      {activeTab === "recommendations" && (
        <div className="space-y-6">
          {/* Recommendation groups */}
          {(["Compra", "Aguardar", "Venda"] as const).map((group) => {
            const items = recommendations.details[group];
            const icon = group === "Compra" ? CheckCircle2 : group === "Venda" ? XCircle : MinusCircle;
            const iconColor = group === "Compra" ? "text-emerald-400" : group === "Venda" ? "text-red-400" : "text-amber-400";
            const Icon = icon;

            return (
              <Card key={group} className="border-border/50">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${iconColor}`} />
                    <CardTitle className="text-base">
                      {group} ({items.length})
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  {items.length > 0 ? (
                    <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
                      {items.map((s) => (
                        <Link
                          key={s.ticker}
                          href={`/stocks/${s.ticker}`}
                          className="flex items-center justify-between rounded-lg border border-border/50 p-3 transition-all hover:border-primary/30 hover:bg-white/[0.02]"
                        >
                          <div>
                            <span className="font-semibold text-primary">{s.ticker}</span>
                            <p className="text-xs text-muted-foreground truncate max-w-[120px]">{s.name}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <ScoreBar score={s.score} />
                            {s.change_pct != null && (
                              <span className={`text-xs font-mono ${gainLossColor(s.change_pct)}`}>
                                {s.change_pct > 0 ? "+" : ""}{formatPct(s.change_pct)}
                              </span>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">Nenhuma acao nesta categoria</p>
                  )}
                </CardContent>
              </Card>
            );
          })}

          <p className="text-center text-[11px] text-muted-foreground/50">
            Recomendacoes baseadas em P/L, DY, ROE e Margem Liquida. Nao constitui aconselhamento financeiro.
          </p>
        </div>
      )}
    </div>
  );
}
