"""Celery tasks for syncing stock data from market APIs."""

import logging
from datetime import date

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from src.models.stock import Stock, StockIndicator, StockQuote
from src.services.market_data import get_company_info, get_history, get_quote

logger = logging.getLogger(__name__)


def sync_quotes(session: Session, stock: Stock) -> int:
    """Sync daily quotes for a single stock. Returns number of records upserted."""
    records = get_history(stock.ticker, stock.market, period="5d")
    if not records:
        return 0

    count = 0
    for rec in records:
        stmt = (
            pg_insert(StockQuote.__table__)
            .values(
                stock_id=stock.id,
                date=rec["date"],
                open=rec.get("open"),
                high=rec.get("high"),
                low=rec.get("low"),
                close=rec.get("close"),
                volume=rec.get("volume"),
                change_pct=rec.get("change_pct"),
            )
            .on_conflict_do_update(
                constraint="uq_stock_quote_stock_date",
                set_={
                    "open": rec.get("open"),
                    "high": rec.get("high"),
                    "low": rec.get("low"),
                    "close": rec.get("close"),
                    "volume": rec.get("volume"),
                    "change_pct": rec.get("change_pct"),
                },
            )
        )
        session.execute(stmt)
        count += 1
    session.commit()
    return count


def sync_indicators(session: Session, stock: Stock) -> bool:
    """Sync fundamental indicators for a stock. Returns True on success."""
    info = get_company_info(stock.ticker, stock.market)
    if not info:
        return False

    today = date.today()
    stmt = (
        pg_insert(StockIndicator.__table__)
        .values(
            stock_id=stock.id,
            date=today,
            pe_ratio=info.get("pe_ratio"),
            pb_ratio=info.get("pb_ratio"),
            ps_ratio=info.get("ps_ratio"),
            dividend_yield=info.get("dividend_yield"),
            payout_ratio=info.get("payout_ratio"),
            roe=info.get("roe"),
            roa=info.get("roa"),
            net_margin=info.get("net_margin"),
            ebitda_margin=info.get("ebitda_margin"),
            debt_to_equity=info.get("debt_to_equity"),
            current_ratio=info.get("current_ratio"),
            market_cap=info.get("market_cap"),
            enterprise_value=info.get("enterprise_value"),
            eps=info.get("eps"),
            revenue=info.get("revenue"),
            net_income=info.get("net_income"),
        )
        .on_conflict_do_update(
            constraint="uq_stock_indicator_stock_date",
            set_={
                "pe_ratio": info.get("pe_ratio"),
                "pb_ratio": info.get("pb_ratio"),
                "ps_ratio": info.get("ps_ratio"),
                "dividend_yield": info.get("dividend_yield"),
                "payout_ratio": info.get("payout_ratio"),
                "roe": info.get("roe"),
                "roa": info.get("roa"),
                "net_margin": info.get("net_margin"),
                "ebitda_margin": info.get("ebitda_margin"),
                "debt_to_equity": info.get("debt_to_equity"),
                "current_ratio": info.get("current_ratio"),
                "market_cap": info.get("market_cap"),
                "enterprise_value": info.get("enterprise_value"),
                "eps": info.get("eps"),
                "revenue": info.get("revenue"),
                "net_income": info.get("net_income"),
            },
        )
    )
    session.execute(stmt)
    session.commit()

    # Also update stock metadata if needed
    if info.get("name") and stock.name != info["name"]:
        stock.name = info["name"]
    if info.get("sector"):
        stock.sector = info["sector"]
    if info.get("industry"):
        stock.industry = info["industry"]
    if info.get("logo_url"):
        stock.logo_url = info["logo_url"]
    session.commit()

    return True


def sync_all_stocks(session: Session) -> dict:
    """Sync quotes and indicators for all registered stocks."""
    stocks = session.execute(select(Stock)).scalars().all()
    results = {"total": len(stocks), "quotes_synced": 0, "indicators_synced": 0, "errors": 0}

    for stock in stocks:
        try:
            quotes_count = sync_quotes(session, stock)
            if quotes_count > 0:
                results["quotes_synced"] += 1

            if sync_indicators(session, stock):
                results["indicators_synced"] += 1
        except Exception:
            logger.exception("Failed to sync %s", stock.ticker)
            results["errors"] += 1
            session.rollback()

    return results
