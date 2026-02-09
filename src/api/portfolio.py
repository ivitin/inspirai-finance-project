import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.models.portfolio import Dividend, Portfolio, Position, Trade
from src.models.stock import Stock, StockQuote
from src.schemas.portfolio import (
    DividendResponse,
    PortfolioCreate,
    PortfolioDetail,
    PortfolioResponse,
    PositionResponse,
    TradeCreate,
    TradeResponse,
)

router = APIRouter(prefix="/api/portfolios", tags=["portfolios"])


@router.get("", response_model=list[PortfolioResponse])
async def list_portfolios(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Portfolio).order_by(Portfolio.created_at.desc()))
    return result.scalars().all()


@router.post("", response_model=PortfolioResponse, status_code=201)
async def create_portfolio(data: PortfolioCreate, session: AsyncSession = Depends(get_session)):
    portfolio = Portfolio(**data.model_dump())
    session.add(portfolio)
    await session.commit()
    await session.refresh(portfolio)
    return portfolio


@router.get("/{portfolio_id}", response_model=PortfolioDetail)
async def get_portfolio(portfolio_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    portfolio = await session.get(Portfolio, portfolio_id)
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    # Get positions with stock info and latest quotes
    positions_result = await session.execute(
        select(Position).where(Position.portfolio_id == portfolio_id)
    )
    positions = positions_result.scalars().all()

    enriched_positions = []
    total_invested = 0.0
    total_market_value = 0.0

    for pos in positions:
        stock = await session.get(Stock, pos.stock_id)
        ticker = stock.ticker if stock else None
        stock_name = stock.name if stock else None

        # Get latest quote
        quote_result = await session.execute(
            select(StockQuote)
            .where(StockQuote.stock_id == pos.stock_id)
            .order_by(desc(StockQuote.date))
            .limit(1)
        )
        latest_quote = quote_result.scalar_one_or_none()
        current_price = float(latest_quote.close) if latest_quote and latest_quote.close else None

        invested = float(pos.quantity) * float(pos.avg_price)
        market_value = float(pos.quantity) * current_price if current_price else None
        gain_loss = (market_value - invested) if market_value else None
        gain_loss_pct = (gain_loss / invested * 100) if gain_loss and invested else None

        total_invested += invested
        if market_value:
            total_market_value += market_value

        enriched_positions.append(
            PositionResponse(
                id=pos.id,
                portfolio_id=pos.portfolio_id,
                stock_id=pos.stock_id,
                ticker=ticker,
                stock_name=stock_name,
                quantity=float(pos.quantity),
                avg_price=float(pos.avg_price),
                currency=pos.currency,
                current_price=current_price,
                market_value=market_value,
                gain_loss=gain_loss,
                gain_loss_pct=gain_loss_pct,
            )
        )

    total_gain_loss = total_market_value - total_invested
    total_gain_loss_pct = (total_gain_loss / total_invested * 100) if total_invested else 0

    return PortfolioDetail(
        id=portfolio.id,
        name=portfolio.name,
        description=portfolio.description,
        created_at=portfolio.created_at,
        updated_at=portfolio.updated_at,
        positions=enriched_positions,
        total_invested=total_invested,
        total_market_value=total_market_value,
        total_gain_loss=total_gain_loss,
        total_gain_loss_pct=total_gain_loss_pct,
    )


@router.post("/{portfolio_id}/trades", response_model=TradeResponse, status_code=201)
async def add_trade(
    portfolio_id: uuid.UUID,
    data: TradeCreate,
    session: AsyncSession = Depends(get_session),
):
    portfolio = await session.get(Portfolio, portfolio_id)
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    # Find or create stock
    result = await session.execute(
        select(Stock).where(Stock.ticker == data.ticker.upper())
    )
    stock = result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail=f"Stock {data.ticker} not found. Add it first.")

    total = data.quantity * data.price

    trade = Trade(
        portfolio_id=portfolio_id,
        stock_id=stock.id,
        type=data.type,
        quantity=data.quantity,
        price=data.price,
        total=total,
        traded_at=data.traded_at,
        notes=data.notes,
    )
    session.add(trade)

    # Update position
    pos_result = await session.execute(
        select(Position).where(
            Position.portfolio_id == portfolio_id,
            Position.stock_id == stock.id,
        )
    )
    position = pos_result.scalar_one_or_none()

    if data.type == "buy":
        if position:
            old_total = float(position.quantity) * float(position.avg_price)
            new_total = old_total + total
            new_qty = float(position.quantity) + data.quantity
            position.quantity = new_qty
            position.avg_price = new_total / new_qty if new_qty > 0 else 0
        else:
            position = Position(
                portfolio_id=portfolio_id,
                stock_id=stock.id,
                quantity=data.quantity,
                avg_price=data.price,
                currency=stock.currency,
            )
            session.add(position)
    elif data.type == "sell":
        if not position or float(position.quantity) < data.quantity:
            raise HTTPException(status_code=400, detail="Insufficient shares to sell")
        position.quantity = float(position.quantity) - data.quantity
        if float(position.quantity) == 0:
            await session.delete(position)

    await session.commit()
    await session.refresh(trade)
    return trade


@router.get("/{portfolio_id}/trades", response_model=list[TradeResponse])
async def list_trades(
    portfolio_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
):
    result = await session.execute(
        select(Trade)
        .where(Trade.portfolio_id == portfolio_id)
        .order_by(desc(Trade.traded_at))
    )
    return result.scalars().all()


@router.get("/{portfolio_id}/dividends", response_model=list[DividendResponse])
async def list_dividends(
    portfolio_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
):
    result = await session.execute(
        select(Dividend)
        .where(Dividend.portfolio_id == portfolio_id)
        .order_by(desc(Dividend.ex_date))
    )
    return result.scalars().all()
