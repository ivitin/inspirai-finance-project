import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.models.stock import Stock, StockIndicator, StockQuote
from src.schemas.stock import (
    StockCreate,
    StockDetail,
    StockIndicatorResponse,
    StockQuoteResponse,
    StockResponse,
    StockSearchResult,
)
from src.services.market_data import search_stocks

router = APIRouter(prefix="/api/stocks", tags=["stocks"])


@router.get("", response_model=list[StockResponse])
async def list_stocks(
    market: str | None = None,
    q: str | None = None,
    session: AsyncSession = Depends(get_session),
):
    query = select(Stock).order_by(Stock.ticker)
    if market:
        query = query.where(Stock.market == market)
    if q:
        query = query.where(Stock.ticker.ilike(f"%{q}%") | Stock.name.ilike(f"%{q}%"))
    result = await session.execute(query)
    return result.scalars().all()


@router.get("/search", response_model=list[StockSearchResult])
async def search(q: str = Query(..., min_length=2)):
    """Search stocks via yfinance (external)."""
    return search_stocks(q)


@router.post("", response_model=StockResponse, status_code=201)
async def create_stock(
    data: StockCreate,
    session: AsyncSession = Depends(get_session),
):
    existing = await session.execute(
        select(Stock).where(Stock.ticker == data.ticker.upper())
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Stock already exists")

    stock = Stock(**data.model_dump())
    stock.ticker = stock.ticker.upper()
    session.add(stock)
    await session.commit()
    await session.refresh(stock)
    return stock


@router.get("/{ticker}", response_model=StockDetail)
async def get_stock(ticker: str, session: AsyncSession = Depends(get_session)):
    result = await session.execute(
        select(Stock).where(Stock.ticker == ticker.upper())
    )
    stock = result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")

    # Get latest quote
    quote_result = await session.execute(
        select(StockQuote)
        .where(StockQuote.stock_id == stock.id)
        .order_by(desc(StockQuote.date))
        .limit(1)
    )
    latest_quote = quote_result.scalar_one_or_none()

    # Get latest indicator
    ind_result = await session.execute(
        select(StockIndicator)
        .where(StockIndicator.stock_id == stock.id)
        .order_by(desc(StockIndicator.date))
        .limit(1)
    )
    latest_indicator = ind_result.scalar_one_or_none()

    return StockDetail(
        **StockResponse.model_validate(stock).model_dump(),
        latest_quote=StockQuoteResponse.model_validate(latest_quote) if latest_quote else None,
        latest_indicator=StockIndicatorResponse.model_validate(latest_indicator) if latest_indicator else None,
    )


@router.post("/sync", status_code=202)
async def sync_all_stocks():
    """Trigger background sync of all stocks via Celery."""
    from src.worker import sync_stock_data
    sync_stock_data.delay()
    return {"status": "sync_started"}


@router.post("/{ticker}/sync", status_code=202)
async def sync_single_stock(ticker: str, session: AsyncSession = Depends(get_session)):
    """Trigger background sync of a single stock via Celery."""
    result = await session.execute(
        select(Stock).where(Stock.ticker == ticker.upper())
    )
    stock = result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")
    from src.worker import sync_stock_data
    sync_stock_data.delay(ticker.upper())
    return {"status": "sync_started", "ticker": ticker.upper()}


@router.get("/{ticker}/analysis")
async def get_stock_analysis(ticker: str, session: AsyncSession = Depends(get_session)):
    """Get fundamental analysis with buy/sell/hold recommendation."""
    result = await session.execute(
        select(Stock).where(Stock.ticker == ticker.upper())
    )
    stock = result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")

    from src.services.stock_analysis import analyze_stock
    analysis = analyze_stock(stock.ticker, stock.market)
    if not analysis:
        raise HTTPException(status_code=503, detail="Unable to fetch analysis data")

    return {
        "ticker": analysis.ticker,
        "name": analysis.name,
        "current_price": analysis.current_price,
        "recommendation": analysis.recommendation,
        "confidence": analysis.confidence,
        "score": analysis.score,
        "signals": [
            {
                "indicator": s.indicator,
                "label": s.label,
                "value": s.value,
                "score": s.score,
                "reason": s.reason,
            }
            for s in analysis.signals
        ],
        "fair_value_low": analysis.fair_value_low,
        "fair_value_high": analysis.fair_value_high,
        "support": analysis.support,
        "resistance": analysis.resistance,
        "summary": analysis.summary,
        "bazin_price": analysis.bazin_price,
        "bazin_zone": analysis.bazin_zone,
        "dividend_per_share": analysis.dividend_per_share,
        "payout_ratio": analysis.payout_ratio,
    }


@router.get("/{ticker}/news")
async def get_stock_news(ticker: str, session: AsyncSession = Depends(get_session)):
    """Get recent financial news for a stock."""
    result = await session.execute(
        select(Stock).where(Stock.ticker == ticker.upper())
    )
    stock = result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")

    from src.services.news import get_news
    news = get_news(stock.ticker, stock.market)
    return news


@router.get("/{ticker}/history", response_model=list[StockQuoteResponse])
async def get_stock_history(
    ticker: str,
    limit: int = Query(default=252, le=1000),
    session: AsyncSession = Depends(get_session),
):
    result = await session.execute(
        select(Stock).where(Stock.ticker == ticker.upper())
    )
    stock = result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")

    quotes = await session.execute(
        select(StockQuote)
        .where(StockQuote.stock_id == stock.id)
        .order_by(desc(StockQuote.date))
        .limit(limit)
    )
    return quotes.scalars().all()
