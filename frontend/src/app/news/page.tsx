"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api, type StockNews } from "@/lib/api";
import {
  Newspaper,
  Search,
  ExternalLink,
  Clock,
  Globe,
  TrendingUp,
  ImageOff,
} from "lucide-react";

function timeAgo(dateStr: string): string {
  if (!dateStr) return "";
  const now = new Date();
  const date = new Date(dateStr);
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d`;
  return date.toLocaleDateString("pt-BR");
}

export default function NewsPage() {
  const [ticker, setTicker] = useState("");
  const [activeTicker, setActiveTicker] = useState("");
  const [news, setNews] = useState<StockNews[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch() {
    const t = ticker.trim().toUpperCase();
    if (!t) return;
    setLoading(true);
    setSearched(true);
    setError("");
    try {
      const data = await api.getStockNews(t);
      setNews(data);
      setActiveTicker(t);
    } catch {
      setError("Ação não encontrada ou sem notícias disponíveis.");
      setNews([]);
    } finally {
      setLoading(false);
    }
  }

  const quickTickers = ["VALE3", "PETR4", "ITUB4", "AAPL", "MSFT", "BBAS3", "WEGE3"];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Search */}
      <Card className="border-border/50">
        <CardContent className="pt-6">
          <form
            onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
            className="flex gap-3"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                placeholder="Digite o ticker (ex: VALE3, AAPL, PETR4)"
                className="w-full rounded-xl border border-border/50 bg-background py-2.5 pl-10 pr-4 text-sm transition-colors focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <Button type="submit" disabled={loading || !ticker.trim()} className="rounded-xl px-6 gap-2">
              {loading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              ) : (
                <Newspaper className="h-4 w-4" />
              )}
              Buscar
            </Button>
          </form>

          {/* Quick access */}
          <div className="mt-3 flex flex-wrap gap-2">
            {quickTickers.map((t) => (
              <button
                key={t}
                onClick={() => { setTicker(t); }}
                className={`rounded-full border px-3 py-1 text-xs transition-all ${
                  activeTicker === t
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-border/50 text-muted-foreground hover:border-primary/30 hover:text-primary"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Empty state */}
      {!searched && (
        <div className="py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <Newspaper className="h-8 w-8 text-primary" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">Feed de Notícias</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Pesquise uma ação para ver as notícias mais recentes de fontes confiáveis
          </p>
          <div className="mt-4 flex items-center justify-center gap-4 text-xs text-muted-foreground/60">
            <span className="flex items-center gap-1"><Globe className="h-3 w-3" /> Yahoo Finance</span>
            <span className="flex items-center gap-1"><Globe className="h-3 w-3" /> Reuters</span>
            <span className="flex items-center gap-1"><Globe className="h-3 w-3" /> Bloomberg</span>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="ml-3 text-sm text-muted-foreground">Buscando notícias de {ticker}...</span>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="py-12 text-center">
          <Newspaper className="mx-auto h-10 w-10 text-muted-foreground/30" />
          <p className="mt-3 text-sm text-muted-foreground">{error}</p>
        </div>
      )}

      {/* News Feed */}
      {!loading && news.length > 0 && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">
                {activeTicker} — {news.length} notícias
              </h3>
            </div>
            <span className="text-xs text-muted-foreground">Fontes verificadas</span>
          </div>

          {/* Timeline */}
          <div className="space-y-0">
            {news.map((item, i) => (
              <a
                key={i}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block"
              >
                <div className="relative flex gap-4 border-l-2 border-border/30 py-4 pl-6 transition-all hover:border-primary/50">
                  {/* Timeline dot */}
                  <div className="absolute -left-[5px] top-6 h-2 w-2 rounded-full bg-border/50 transition-colors group-hover:bg-primary" />

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {/* Header: source + time */}
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-primary">{item.source}</span>
                      <span className="text-muted-foreground/50">·</span>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {timeAgo(item.published_at)}
                      </span>
                    </div>

                    {/* Title */}
                    <h4 className="mt-1.5 text-sm font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
                      {item.title}
                    </h4>

                    {/* Summary */}
                    {item.summary && (
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                        {item.summary}
                      </p>
                    )}

                    {/* Footer */}
                    <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground/50 group-hover:text-primary/60 transition-colors">
                      <ExternalLink className="h-3 w-3" />
                      <span>Ler artigo completo</span>
                    </div>
                  </div>

                  {/* Thumbnail */}
                  {item.thumbnail_url ? (
                    <div className="hidden sm:block flex-shrink-0">
                      <div className="h-20 w-28 overflow-hidden rounded-lg border border-border/30">
                        <img
                          src={item.thumbnail_url}
                          alt=""
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = "none";
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="hidden sm:flex h-20 w-28 flex-shrink-0 items-center justify-center rounded-lg border border-border/30 bg-muted/30">
                      <ImageOff className="h-5 w-5 text-muted-foreground/30" />
                    </div>
                  )}
                </div>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* No results */}
      {searched && !loading && !error && news.length === 0 && (
        <div className="py-12 text-center">
          <Newspaper className="mx-auto h-10 w-10 text-muted-foreground/30" />
          <p className="mt-3 text-sm text-muted-foreground">
            Nenhuma notícia encontrada para {activeTicker}
          </p>
        </div>
      )}
    </div>
  );
}
