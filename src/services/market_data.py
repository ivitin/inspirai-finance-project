"""Market data service using yfinance."""

import logging
from datetime import date, timedelta

import yfinance as yf

logger = logging.getLogger(__name__)


def _normalize_ticker(ticker: str, market: str) -> str:
    """Append .SA suffix for Brazilian tickers if not already present."""
    if market == "BR" and not ticker.endswith(".SA"):
        return f"{ticker}.SA"
    return ticker


def get_quote(ticker: str, market: str = "US") -> dict | None:
    """Get latest quote for a ticker."""
    yf_ticker = _normalize_ticker(ticker, market)
    try:
        tk = yf.Ticker(yf_ticker)
        info = tk.fast_info
        return {
            "open": float(info.get("open", 0) or 0),
            "high": float(info.get("dayHigh", 0) or 0),
            "low": float(info.get("dayLow", 0) or 0),
            "close": float(info.get("previousClose", 0) or 0),
            "volume": int(info.get("volume", 0) or 0),
            "market_cap": float(info.get("marketCap", 0) or 0),
        }
    except Exception:
        logger.exception("Failed to get quote for %s", ticker)
        return None


def get_history(
    ticker: str, market: str = "US", period: str = "1y"
) -> list[dict]:
    """Get historical daily quotes."""
    yf_ticker = _normalize_ticker(ticker, market)
    try:
        tk = yf.Ticker(yf_ticker)
        df = tk.history(period=period)
        if df.empty:
            return []
        records = []
        for dt, row in df.iterrows():
            prev_close = row.get("Close", 0)
            records.append({
                "date": dt.date() if hasattr(dt, "date") else dt,
                "open": float(row.get("Open", 0)),
                "high": float(row.get("High", 0)),
                "low": float(row.get("Low", 0)),
                "close": float(row.get("Close", 0)),
                "volume": int(row.get("Volume", 0)),
            })
        # Calculate change_pct
        for i in range(1, len(records)):
            prev = records[i - 1]["close"]
            if prev and prev != 0:
                records[i]["change_pct"] = round(
                    ((records[i]["close"] - prev) / prev) * 100, 4
                )
            else:
                records[i]["change_pct"] = 0
        if records:
            records[0]["change_pct"] = 0
        return records
    except Exception:
        logger.exception("Failed to get history for %s", ticker)
        return []


def get_company_info(ticker: str, market: str = "US") -> dict | None:
    """Get company overview and fundamental indicators."""
    yf_ticker = _normalize_ticker(ticker, market)
    try:
        tk = yf.Ticker(yf_ticker)
        info = tk.info
        if not info or info.get("regularMarketPrice") is None:
            return None
        return {
            "name": info.get("longName") or info.get("shortName") or ticker,
            "sector": info.get("sector"),
            "industry": info.get("industry"),
            "currency": info.get("currency", "USD"),
            "logo_url": info.get("logo_url"),
            # Valuation
            "pe_ratio": info.get("trailingPE"),
            "pb_ratio": info.get("priceToBook"),
            "ps_ratio": info.get("priceToSalesTrailing12Months"),
            "dividend_yield": info.get("dividendYield"),
            "payout_ratio": info.get("payoutRatio"),
            # Profitability
            "roe": info.get("returnOnEquity"),
            "roa": info.get("returnOnAssets"),
            "net_margin": info.get("profitMargins"),
            "ebitda_margin": info.get("ebitdaMargins"),
            # Health
            "debt_to_equity": info.get("debtToEquity"),
            "current_ratio": info.get("currentRatio"),
            # Size
            "market_cap": info.get("marketCap"),
            "enterprise_value": info.get("enterpriseValue"),
            # Per-share
            "eps": info.get("trailingEps"),
            "revenue": info.get("totalRevenue"),
            "net_income": info.get("netIncomeToCommon"),
        }
    except Exception:
        logger.exception("Failed to get info for %s", ticker)
        return None


def search_stocks(query: str) -> list[dict]:
    """Search for stocks by name or ticker."""
    try:
        results = yf.Search(query)
        quotes = results.quotes if hasattr(results, "quotes") else []
        found = []
        for q in quotes[:20]:
            exchange = q.get("exchange", "")
            market = "BR" if exchange in ("SAO", "BSP") else "US"
            ticker = q.get("symbol", "")
            # Strip .SA for display
            display_ticker = ticker.replace(".SA", "") if market == "BR" else ticker
            found.append({
                "ticker": display_ticker,
                "name": q.get("longname") or q.get("shortname") or display_ticker,
                "market": market,
                "sector": q.get("sector"),
            })
        return found
    except Exception:
        logger.exception("Failed to search for %s", query)
        return []
