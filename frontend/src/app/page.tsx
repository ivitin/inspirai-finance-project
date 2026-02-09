"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, type Portfolio, type Stock, type WatchlistDetail } from "@/lib/api";
import { formatCurrency, formatPct, gainLossColor } from "@/lib/format";
import {
  Briefcase,
  TrendingUp,
  MessageSquare,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Star,
} from "lucide-react";

export default function DashboardPage() {
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [s, p, wls] = await Promise.all([
          api.listStocks().catch(() => []),
          api.listPortfolios().catch(() => []),
          api.listWatchlists().catch(() => []),
        ]);
        setStocks(s);
        setPortfolios(p);
        if (wls.length > 0) {
          const detail = await api.getWatchlist(wls[0].id).catch(() => null);
          setWatchlist(detail);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Bem-vindo ao InspirAI</h2>
        <p className="text-sm text-muted-foreground">Acompanhe seus investimentos em tempo real</p>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ações Cadastradas</CardTitle>
            <div className="rounded-lg bg-emerald-500/10 p-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stocks.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">BR e US markets</p>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Carteiras</CardTitle>
            <div className="rounded-lg bg-blue-500/10 p-2">
              <Briefcase className="h-4 w-4 text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{portfolios.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">Ativas</p>
          </CardContent>
        </Card>

        <Link href="/chat">
          <Card className="group cursor-pointer border-border/50 bg-gradient-to-br from-card to-card/80 transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Chat com IA</CardTitle>
              <div className="rounded-lg bg-violet-500/10 p-2">
                <MessageSquare className="h-4 w-4 text-violet-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-sm font-medium text-foreground">Pergunte sobre ações</div>
              <p className="mt-1 text-xs text-muted-foreground group-hover:text-primary transition-colors">
                Análise com Llama 3.3 →
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/screener">
          <Card className="group cursor-pointer border-border/50 bg-gradient-to-br from-card to-card/80 transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Screener</CardTitle>
              <div className="rounded-lg bg-amber-500/10 p-2">
                <Filter className="h-4 w-4 text-amber-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-sm font-medium text-foreground">Filtre ações</div>
              <p className="mt-1 text-xs text-muted-foreground group-hover:text-primary transition-colors">
                P/L, DY, ROE e mais →
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Minhas Ações */}
      {stocks.length > 0 && (
        <Card className="border-border/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <CardTitle>Minhas Ações</CardTitle>
            </div>
            <span className="text-xs text-muted-foreground">{stocks.length} cadastradas</span>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {stocks.map((stock) => (
                <Link
                  key={stock.id}
                  href={`/stocks/${stock.ticker}`}
                  className="group flex items-center gap-3 rounded-lg border border-border/50 bg-background/50 p-4 transition-all hover:border-primary/30 hover:bg-white/[0.02]"
                >
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                    {stock.market}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-primary">{stock.ticker}</p>
                    <p className="truncate text-xs text-muted-foreground">{stock.name}</p>
                    {stock.sector && (
                      <p className="truncate text-[10px] text-muted-foreground/60">{stock.sector}</p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
            <p className="mt-3 text-center text-[11px] text-muted-foreground/50">
              Clique em uma ação para ver gráficos, indicadores e análise de compra/venda
            </p>
          </CardContent>
        </Card>
      )}

      {/* Watchlist */}
      {watchlist && watchlist.items.length > 0 && (
        <Card className="border-border/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-400" />
              <CardTitle>Watchlist — {watchlist.name}</CardTitle>
            </div>
            <span className="text-xs text-muted-foreground">{watchlist.items.length} ações</span>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {watchlist.items.map((item) => (
                <Link
                  key={item.id}
                  href={`/stocks/${item.ticker}`}
                  className="group flex items-center justify-between rounded-lg border border-border/50 bg-background/50 p-4 transition-all hover:border-primary/30 hover:bg-white/[0.02]"
                >
                  <div>
                    <span className="font-semibold">{item.ticker}</span>
                    <p className="text-xs text-muted-foreground">{item.stock_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium font-mono text-sm">
                      {item.current_price != null ? formatCurrency(item.current_price) : "—"}
                    </p>
                    {item.change_pct != null && (
                      <div className={`flex items-center justify-end gap-0.5 text-xs ${gainLossColor(item.change_pct)}`}>
                        {item.change_pct > 0 ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : item.change_pct < 0 ? (
                          <ArrowDownRight className="h-3 w-3" />
                        ) : null}
                        {item.change_pct > 0 ? "+" : ""}{formatPct(item.change_pct)}
                      </div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="ml-3 text-sm text-muted-foreground">Carregando...</span>
        </div>
      )}
    </div>
  );
}
