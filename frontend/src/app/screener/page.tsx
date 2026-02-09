"use client";

import { useState } from "react";
import Link from "next/link";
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
import { api } from "@/lib/api";
import { formatCompact, formatPct } from "@/lib/format";
import { Filter, Search, TrendingUp } from "lucide-react";

interface ScreenerResult {
  ticker: string;
  name: string;
  market: string;
  sector: string | null;
  current_price: number | null;
  change_pct: number | null;
  pe_ratio: number | null;
  pb_ratio: number | null;
  dividend_yield: number | null;
  roe: number | null;
  market_cap: number | null;
}

export default function ScreenerPage() {
  const [market, setMarket] = useState<string>("");
  const [peMax, setPeMax] = useState("");
  const [dyMin, setDyMin] = useState("");
  const [roeMin, setRoeMin] = useState("");
  const [results, setResults] = useState<ScreenerResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function handleSearch() {
    setLoading(true);
    setSearched(true);
    try {
      const filters: Record<string, { min?: number; max?: number }> = {};
      if (peMax) filters.pe_ratio = { max: parseFloat(peMax) };
      if (dyMin) filters.dividend_yield = { min: parseFloat(dyMin) / 100 };
      if (roeMin) filters.roe = { min: parseFloat(roeMin) / 100 };

      const data = await api.screenStocks({
        market: market || undefined,
        filters: Object.keys(filters).length > 0 ? filters : undefined,
        sort_by: "market_cap",
        limit: 50,
      });
      setResults(data as unknown as ScreenerResult[]);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  const inputClasses = "mt-1.5 w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm transition-colors focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20";

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-primary" /> Filtros
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Mercado</label>
              <select
                className={inputClasses}
                value={market}
                onChange={(e) => setMarket(e.target.value)}
              >
                <option value="">Todos</option>
                <option value="BR">Brasil (B3)</option>
                <option value="US">EUA (NYSE/Nasdaq)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">P/L máximo</label>
              <input
                type="number"
                className={inputClasses}
                placeholder="Ex: 15"
                value={peMax}
                onChange={(e) => setPeMax(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">DY mínimo (%)</label>
              <input
                type="number"
                className={inputClasses}
                placeholder="Ex: 5"
                value={dyMin}
                onChange={(e) => setDyMin(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">ROE mínimo (%)</label>
              <input
                type="number"
                className={inputClasses}
                placeholder="Ex: 15"
                value={roeMin}
                onChange={(e) => setRoeMin(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={handleSearch} disabled={loading} className="w-full gap-2">
                <Search className="h-4 w-4" />
                {loading ? "Buscando..." : "Buscar"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {searched && (
        <Card className="border-border/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Resultados
            </CardTitle>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              {results.length} ações
            </span>
          </CardHeader>
          <CardContent>
            {results.length === 0 ? (
              <div className="py-12 text-center">
                <Filter className="mx-auto h-10 w-10 text-muted-foreground/30" />
                <p className="mt-3 text-sm text-muted-foreground">
                  {loading ? "Buscando..." : "Nenhuma ação encontrada com os filtros selecionados."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/50 hover:bg-transparent">
                      <TableHead>Ticker</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>Mercado</TableHead>
                      <TableHead>Setor</TableHead>
                      <TableHead className="text-right">Preço</TableHead>
                      <TableHead className="text-right">P/L</TableHead>
                      <TableHead className="text-right">P/VP</TableHead>
                      <TableHead className="text-right">DY</TableHead>
                      <TableHead className="text-right">ROE</TableHead>
                      <TableHead className="text-right">Market Cap</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((r) => (
                      <TableRow key={r.ticker} className="border-border/30 hover:bg-white/[0.02]">
                        <TableCell>
                          <Link
                            href={`/stocks/${r.ticker}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {r.ticker}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate text-muted-foreground">{r.name}</TableCell>
                        <TableCell>
                          <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.market}</span>
                        </TableCell>
                        <TableCell className="max-w-[120px] truncate text-muted-foreground">{r.sector || "—"}</TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {r.current_price?.toFixed(2) ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {r.pe_ratio?.toFixed(1) ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {r.pb_ratio?.toFixed(2) ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {r.dividend_yield != null
                            ? formatPct(r.dividend_yield * 100)
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {r.roe != null ? formatPct(r.roe * 100) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {formatCompact(r.market_cap)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
