"use client";

import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/chat": "AI Chat",
  "/screener": "Screener",
  "/portfolio": "Portfolio",
  "/news": "News",
  "/analytics": "Analytics",
};

const subtitles: Record<string, string> = {
  "/": "Market overview and your positions",
  "/chat": "Chat with AI about investments",
  "/screener": "Filter stocks by fundamental indicators",
  "/portfolio": "Manage your portfolios and trades",
  "/news": "Real-time financial market news",
  "/analytics": "Market analytics and strategy simulation",
};

export function Header() {
  const pathname = usePathname();
  const isStockDetail = pathname.startsWith("/stocks/");
  const title = titles[pathname] || (isStockDetail ? "Stock Detail" : "InspirAI");
  const subtitle = subtitles[pathname] || (isStockDetail ? "Quotes, chart and indicators" : "");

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
