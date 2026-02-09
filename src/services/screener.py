"""Stock screener — dynamic query builder with indicator filters."""

import logging

from sqlalchemy import Select, and_, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.stock import Stock, StockIndicator, StockQuote

logger = logging.getLogger(__name__)

# Supported filter fields and their model attribute
FILTER_FIELDS = {
    "pe_ratio": StockIndicator.pe_ratio,
    "pb_ratio": StockIndicator.pb_ratio,
    "ps_ratio": StockIndicator.ps_ratio,
    "dividend_yield": StockIndicator.dividend_yield,
    "payout_ratio": StockIndicator.payout_ratio,
    "roe": StockIndicator.roe,
    "roa": StockIndicator.roa,
    "roic": StockIndicator.roic,
    "net_margin": StockIndicator.net_margin,
    "ebitda_margin": StockIndicator.ebitda_margin,
    "debt_to_equity": StockIndicator.debt_to_equity,
    "current_ratio": StockIndicator.current_ratio,
    "market_cap": StockIndicator.market_cap,
    "eps": StockIndicator.eps,
}


async def screen_stocks(
    session: AsyncSession,
    *,
    market: str | None = None,
    sector: str | None = None,
    filters: dict[str, dict] | None = None,
    sort_by: str = "market_cap",
    sort_order: str = "desc",
    limit: int = 50,
    offset: int = 0,
) -> list[dict]:
    """
    Screen stocks by indicator filters.

    filters format: {"pe_ratio": {"min": 0, "max": 15}, "dividend_yield": {"min": 0.05}}
    """
    # Subquery: latest indicator per stock
    latest_indicator = (
        select(
            StockIndicator.stock_id,
            StockIndicator.date,
            *[c for c in StockIndicator.__table__.columns if c.name not in ("id", "stock_id", "date")],
        )
        .distinct(StockIndicator.stock_id)
        .order_by(StockIndicator.stock_id, desc(StockIndicator.date))
        .subquery("latest_ind")
    )

    # Subquery: latest quote per stock
    latest_quote = (
        select(
            StockQuote.stock_id,
            StockQuote.close.label("current_price"),
            StockQuote.change_pct,
        )
        .distinct(StockQuote.stock_id)
        .order_by(StockQuote.stock_id, desc(StockQuote.date))
        .subquery("latest_q")
    )

    query = (
        select(
            Stock.id,
            Stock.ticker,
            Stock.name,
            Stock.market,
            Stock.sector,
            Stock.industry,
            latest_quote.c.current_price,
            latest_quote.c.change_pct,
            latest_indicator,
        )
        .outerjoin(latest_indicator, Stock.id == latest_indicator.c.stock_id)
        .outerjoin(latest_quote, Stock.id == latest_quote.c.stock_id)
    )

    # Apply market / sector filters
    conditions = []
    if market:
        conditions.append(Stock.market == market)
    if sector:
        conditions.append(Stock.sector == sector)

    # Apply indicator filters
    if filters:
        for field_name, bounds in filters.items():
            col = FILTER_FIELDS.get(field_name)
            if col is None:
                continue
            # Map to the subquery column
            sub_col = latest_indicator.c[field_name]
            if "min" in bounds and bounds["min"] is not None:
                conditions.append(sub_col >= bounds["min"])
            if "max" in bounds and bounds["max"] is not None:
                conditions.append(sub_col <= bounds["max"])

    if conditions:
        query = query.where(and_(*conditions))

    # Sort
    sort_col = latest_indicator.c.get(sort_by, latest_indicator.c.market_cap)
    if sort_col is not None:
        query = query.order_by(desc(sort_col) if sort_order == "desc" else sort_col)

    query = query.limit(limit).offset(offset)

    result = await session.execute(query)
    rows = result.all()

    return [dict(row._mapping) for row in rows]
