"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  api,
  type Portfolio,
  type PortfolioDetail,
  type Trade,
} from "@/lib/api";
import { formatCurrency, formatPct, formatDateTime, gainLossColor } from "@/lib/format";
import { Plus, Briefcase, TrendingUp, DollarSign, Percent, BarChart3 } from "lucide-react";

export default function PortfolioPage() {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [activePortfolio, setActivePortfolio] = useState<PortfolioDetail | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");

  const [showTrade, setShowTrade] = useState(false);
  const [tradeTicker, setTradeTicker] = useState("");
  const [tradeType, setTradeType] = useState("buy");
  const [tradeQty, setTradeQty] = useState("");
  const [tradePrice, setTradePrice] = useState("");

  useEffect(() => {
    loadPortfolios();
  }, []);

  async function loadPortfolios() {
    setLoading(true);
    try {
      const ps = await api.listPortfolios();
      setPortfolios(ps);
      if (ps.length > 0) {
        const detail = await api.getPortfolio(ps[0].id);
        setActivePortfolio(detail);
        const t = await api.listTrades(ps[0].id);
        setTrades(t);
      }
    } finally {
      setLoading(false);
    }
  }

  async function selectPortfolio(id: string) {
    const detail = await api.getPortfolio(id);
    setActivePortfolio(detail);
    const t = await api.listTrades(id);
    setTrades(t);
  }

  async function handleCreatePortfolio() {
    if (!newName.trim()) return;
    const p = await api.createPortfolio({ name: newName.trim() });
    setPortfolios((prev) => [p, ...prev]);
    setNewName("");
    setShowCreate(false);
    await selectPortfolio(p.id);
  }

  async function handleAddTrade() {
    if (!activePortfolio || !tradeTicker || !tradeQty || !tradePrice) return;
    try {
      await api.addTrade(activePortfolio.id, {
        ticker: tradeTicker.toUpperCase(),
        type: tradeType,
        quantity: parseFloat(tradeQty),
        price: parseFloat(tradePrice),
        traded_at: new Date().toISOString(),
      });
      setShowTrade(false);
      setTradeTicker("");
      setTradeQty("");
      setTradePrice("");
      await selectPortfolio(activePortfolio.id);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Erro ao registrar trade");
    }
  }

  const inputClasses = "rounded-lg border border-border/50 bg-background px-3 py-1.5 text-sm transition-colors focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="ml-3 text-sm text-muted-foreground">Carregando...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Portfolio selector */}
      <div className="flex items-center gap-4">
        <div className="flex gap-2">
          {portfolios.map((p) => (
            <Button
              key={p.id}
              variant={activePortfolio?.id === p.id ? "default" : "outline"}
              size="sm"
              onClick={() => selectPortfolio(p.id)}
              className={activePortfolio?.id === p.id ? "" : "border-border/50"}
            >
              {p.name}
            </Button>
          ))}
        </div>
        {!showCreate ? (
          <Button variant="outline" size="sm" onClick={() => setShowCreate(true)} className="gap-1 border-border/50">
            <Plus className="h-4 w-4" /> Nova Carteira
          </Button>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              className={inputClasses}
              placeholder="Nome da carteira"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreatePortfolio()}
            />
            <Button size="sm" onClick={handleCreatePortfolio}>Criar</Button>
            <Button size="sm" variant="ghost" onClick={() => setShowCreate(false)}>Cancelar</Button>
          </div>
        )}
      </div>

      {!activePortfolio ? (
        <Card className="border-border/50">
          <CardContent className="py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
              <Briefcase className="h-7 w-7 text-primary" />
            </div>
            <p className="mt-4 text-muted-foreground">Crie sua primeira carteira para começar</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Investido</CardTitle>
                <div className="rounded-lg bg-blue-500/10 p-2">
                  <DollarSign className="h-4 w-4 text-blue-400" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono">
                  {formatCurrency(activePortfolio.total_invested)}
                </p>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Valor de Mercado</CardTitle>
                <div className="rounded-lg bg-emerald-500/10 p-2">
                  <BarChart3 className="h-4 w-4 text-emerald-400" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono">
                  {formatCurrency(activePortfolio.total_market_value)}
                </p>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Lucro/Prejuízo</CardTitle>
                <div className="rounded-lg bg-violet-500/10 p-2">
                  <TrendingUp className="h-4 w-4 text-violet-400" />
                </div>
              </CardHeader>
              <CardContent>
                <p className={`text-2xl font-bold font-mono ${gainLossColor(activePortfolio.total_gain_loss)}`}>
                  {formatCurrency(activePortfolio.total_gain_loss)}
                </p>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-gradient-to-br from-card to-card/80">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Rentabilidade</CardTitle>
                <div className="rounded-lg bg-amber-500/10 p-2">
                  <Percent className="h-4 w-4 text-amber-400" />
                </div>
              </CardHeader>
              <CardContent>
                <p className={`text-2xl font-bold font-mono ${gainLossColor(activePortfolio.total_gain_loss_pct)}`}>
                  {formatPct(activePortfolio.total_gain_loss_pct)}
                </p>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="positions">
            <TabsList>
              <TabsTrigger value="positions">Posições</TabsTrigger>
              <TabsTrigger value="trades">Trades</TabsTrigger>
            </TabsList>

            <TabsContent value="positions">
              <Card className="border-border/50">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Posições</CardTitle>
                  {!showTrade ? (
                    <Button size="sm" onClick={() => setShowTrade(true)} className="gap-1">
                      <Plus className="h-4 w-4" /> Registrar Trade
                    </Button>
                  ) : (
                    <div className="flex gap-2 items-end">
                      <input
                        type="text"
                        className={`w-24 ${inputClasses}`}
                        placeholder="Ticker"
                        value={tradeTicker}
                        onChange={(e) => setTradeTicker(e.target.value)}
                      />
                      <select
                        className={inputClasses}
                        value={tradeType}
                        onChange={(e) => setTradeType(e.target.value)}
                      >
                        <option value="buy">Compra</option>
                        <option value="sell">Venda</option>
                      </select>
                      <input
                        type="number"
                        className={`w-20 ${inputClasses}`}
                        placeholder="Qtd"
                        value={tradeQty}
                        onChange={(e) => setTradeQty(e.target.value)}
                      />
                      <input
                        type="number"
                        className={`w-24 ${inputClasses}`}
                        placeholder="Preço"
                        value={tradePrice}
                        onChange={(e) => setTradePrice(e.target.value)}
                      />
                      <Button size="sm" onClick={handleAddTrade}>OK</Button>
                      <Button size="sm" variant="ghost" onClick={() => setShowTrade(false)}>X</Button>
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  {activePortfolio.positions.length === 0 ? (
                    <div className="py-12 text-center">
                      <Briefcase className="mx-auto h-10 w-10 text-muted-foreground/30" />
                      <p className="mt-3 text-sm text-muted-foreground">Nenhuma posição. Registre um trade.</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border/50 hover:bg-transparent">
                          <TableHead>Ticker</TableHead>
                          <TableHead>Nome</TableHead>
                          <TableHead className="text-right">Qtd</TableHead>
                          <TableHead className="text-right">PM</TableHead>
                          <TableHead className="text-right">Preço Atual</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                          <TableHead className="text-right">L/P</TableHead>
                          <TableHead className="text-right">L/P %</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {activePortfolio.positions.map((pos) => (
                          <TableRow key={pos.id} className="border-border/30 hover:bg-white/[0.02]">
                            <TableCell className="font-semibold text-primary">{pos.ticker}</TableCell>
                            <TableCell className="max-w-[150px] truncate text-muted-foreground">{pos.stock_name}</TableCell>
                            <TableCell className="text-right font-mono">{pos.quantity}</TableCell>
                            <TableCell className="text-right font-mono">
                              {formatCurrency(pos.avg_price, pos.currency)}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {pos.current_price != null
                                ? formatCurrency(pos.current_price, pos.currency)
                                : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {pos.market_value != null
                                ? formatCurrency(pos.market_value, pos.currency)
                                : "—"}
                            </TableCell>
                            <TableCell className={`text-right font-mono ${gainLossColor(pos.gain_loss)}`}>
                              {pos.gain_loss != null
                                ? formatCurrency(pos.gain_loss, pos.currency)
                                : "—"}
                            </TableCell>
                            <TableCell className={`text-right font-mono ${gainLossColor(pos.gain_loss_pct)}`}>
                              {pos.gain_loss_pct != null
                                ? formatPct(pos.gain_loss_pct)
                                : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="trades">
              <Card className="border-border/50">
                <CardHeader>
                  <CardTitle>Histórico de Trades</CardTitle>
                </CardHeader>
                <CardContent>
                  {trades.length === 0 ? (
                    <div className="py-12 text-center">
                      <TrendingUp className="mx-auto h-10 w-10 text-muted-foreground/30" />
                      <p className="mt-3 text-sm text-muted-foreground">Nenhum trade registrado.</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border/50 hover:bg-transparent">
                          <TableHead>Data</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Ticker</TableHead>
                          <TableHead className="text-right">Qtd</TableHead>
                          <TableHead className="text-right">Preço</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead>Notas</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trades.map((t) => (
                          <TableRow key={t.id} className="border-border/30 hover:bg-white/[0.02]">
                            <TableCell className="text-muted-foreground">{formatDateTime(t.traded_at)}</TableCell>
                            <TableCell>
                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                t.type === "buy"
                                  ? "bg-emerald-500/10 text-emerald-400"
                                  : "bg-red-500/10 text-red-400"
                              }`}>
                                {t.type === "buy" ? "Compra" : "Venda"}
                              </span>
                            </TableCell>
                            <TableCell className="font-semibold">{t.stock_id.slice(0, 8)}</TableCell>
                            <TableCell className="text-right font-mono">{t.quantity}</TableCell>
                            <TableCell className="text-right font-mono">{t.price.toFixed(2)}</TableCell>
                            <TableCell className="text-right font-mono">{t.total.toFixed(2)}</TableCell>
                            <TableCell className="max-w-[150px] truncate text-muted-foreground">{t.notes || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
