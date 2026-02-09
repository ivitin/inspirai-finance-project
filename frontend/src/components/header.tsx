"use client";

import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/chat": "Chat IA",
  "/screener": "Screener",
  "/portfolio": "Portfolio",
  "/news": "Notícias",
};

const subtitles: Record<string, string> = {
  "/": "Visão geral do mercado e suas posições",
  "/chat": "Converse com a IA sobre investimentos",
  "/screener": "Filtre ações por indicadores fundamentalistas",
  "/portfolio": "Gerencie suas carteiras e trades",
  "/news": "Notícias do mercado financeiro em tempo real",
};

export function Header() {
  const pathname = usePathname();
  const isStockDetail = pathname.startsWith("/stocks/");
  const title = titles[pathname] || (isStockDetail ? "Detalhe da Ação" : "InspirAI");
  const subtitle = subtitles[pathname] || (isStockDetail ? "Cotações, gráfico e indicadores" : "");

  return (
    <header className="flex h-16 items-center justify-between border-b border-border/50 px-8">
      <div>
        <h1 className="text-lg font-semibold">{title}</h1>
        {subtitle && (
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        )}
      </div>
      <button className="relative rounded-lg p-2 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">
        <Bell className="h-4 w-4" />
      </button>
    </header>
  );
}
