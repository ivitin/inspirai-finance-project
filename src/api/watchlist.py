import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.models.stock import Stock, StockQuote
from src.models.watchlist import Watchlist, WatchlistItem
from src.schemas.watchlist import (
    WatchlistAddStock,
    WatchlistCreate,
    WatchlistDetail,
    WatchlistItemResponse,
    WatchlistResponse,
)

router = APIRouter(prefix="/api/watchlists", tags=["watchlists"])


@router.get("", response_model=list[WatchlistResponse])
async def list_watchlists(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Watchlist).order_by(Watchlist.created_at.desc()))
    return result.scalars().all()


@router.post("", response_model=WatchlistResponse, status_code=201)
async def create_watchlist(data: WatchlistCreate, session: AsyncSession = Depends(get_session)):
    wl = Watchlist(name=data.name)
    session.add(wl)
    await session.commit()
    await session.refresh(wl)
    return wl


@router.get("/{watchlist_id}", response_model=WatchlistDetail)
async def get_watchlist(watchlist_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    wl = await session.get(Watchlist, watchlist_id)
    if not wl:
        raise HTTPException(status_code=404, detail="Watchlist not found")

    items_result = await session.execute(
        select(WatchlistItem).where(WatchlistItem.watchlist_id == watchlist_id)
    )
    items = items_result.scalars().all()

    enriched_items = []
    for item in items:
        stock = await session.get(Stock, item.stock_id)
        # Latest quote
        quote_result = await session.execute(
            select(StockQuote)
            .where(StockQuote.stock_id == item.stock_id)
            .order_by(desc(StockQuote.date))
            .limit(1)
        )
        quote = quote_result.scalar_one_or_none()

        enriched_items.append(
            WatchlistItemResponse(
                id=item.id,
                watchlist_id=item.watchlist_id,
                stock_id=item.stock_id,
                ticker=stock.ticker if stock else None,
                stock_name=stock.name if stock else None,
                current_price=float(quote.close) if quote and quote.close else None,
                change_pct=float(quote.change_pct) if quote and quote.change_pct else None,
                created_at=item.created_at,
            )
        )

    return WatchlistDetail(
        id=wl.id,
        name=wl.name,
        created_at=wl.created_at,
        items=enriched_items,
    )


@router.post("/{watchlist_id}/stocks", status_code=201)
async def add_stock_to_watchlist(
    watchlist_id: uuid.UUID,
    data: WatchlistAddStock,
    session: AsyncSession = Depends(get_session),
):
    wl = await session.get(Watchlist, watchlist_id)
    if not wl:
        raise HTTPException(status_code=404, detail="Watchlist not found")

    stock_result = await session.execute(
        select(Stock).where(Stock.ticker == data.ticker.upper())
    )
    stock = stock_result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail=f"Stock {data.ticker} not found")

    # Check duplicate
    existing = await session.execute(
        select(WatchlistItem).where(
            WatchlistItem.watchlist_id == watchlist_id,
            WatchlistItem.stock_id == stock.id,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Stock already in watchlist")

    item = WatchlistItem(watchlist_id=watchlist_id, stock_id=stock.id)
    session.add(item)
    await session.commit()
    return {"status": "added", "ticker": stock.ticker}


@router.delete("/{watchlist_id}/stocks/{ticker}")
async def remove_stock_from_watchlist(
    watchlist_id: uuid.UUID,
    ticker: str,
    session: AsyncSession = Depends(get_session),
):
    stock_result = await session.execute(
        select(Stock).where(Stock.ticker == ticker.upper())
    )
    stock = stock_result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")

    item_result = await session.execute(
        select(WatchlistItem).where(
            WatchlistItem.watchlist_id == watchlist_id,
            WatchlistItem.stock_id == stock.id,
        )
    )
    item = item_result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Stock not in watchlist")

    await session.delete(item)
    await session.commit()
    return {"status": "removed", "ticker": ticker}
