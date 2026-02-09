"""News service — fetches financial news for stocks via yfinance."""

import logging

import yfinance as yf

from src.services.market_data import _normalize_ticker

logger = logging.getLogger(__name__)


def get_news(ticker: str, market: str = "BR") -> list[dict]:
    """
    Fetch recent news for a stock ticker.

    Returns a list of news items with: title, summary, published_at, source,
    source_url, url, thumbnail_url.
    """
    yf_ticker = _normalize_ticker(ticker, market)
    try:
        tk = yf.Ticker(yf_ticker)
        raw_news = tk.news if hasattr(tk, "news") else []
        if not raw_news:
            return []

        items = []
        for article in raw_news:
            content = article.get("content", article)

            # Extract fields — handle both nested and flat structures
            title = content.get("title", "")
            if not title:
                continue

            summary = content.get("summary", "") or content.get("description", "")
            pub_date = content.get("pubDate") or content.get("displayTime") or ""

            # Provider
            provider = content.get("provider", {})
            source = provider.get("displayName", "Yahoo Finance") if isinstance(provider, dict) else str(provider)

            # URLs
            canonical = content.get("canonicalUrl", {})
            url = ""
            if isinstance(canonical, dict):
                url = canonical.get("url", "")
            if not url:
                click_through = content.get("clickThroughUrl", {})
                if isinstance(click_through, dict):
                    url = click_through.get("url", "")
            if not url:
                url = content.get("link", "")

            # Thumbnail
            thumbnail_url = ""
            thumbnail = content.get("thumbnail", {})
            if isinstance(thumbnail, dict):
                thumbnail_url = thumbnail.get("originalUrl", "")
                if not thumbnail_url:
                    resolutions = thumbnail.get("resolutions", [])
                    if resolutions and isinstance(resolutions, list):
                        # Pick medium resolution
                        mid = resolutions[len(resolutions) // 2] if len(resolutions) > 1 else resolutions[0]
                        thumbnail_url = mid.get("url", "")

            items.append({
                "title": title,
                "summary": summary[:500] if summary else "",
                "published_at": pub_date,
                "source": source,
                "url": url,
                "thumbnail_url": thumbnail_url,
            })

        return items

    except Exception:
        logger.exception("Failed to get news for %s", ticker)
        return []
