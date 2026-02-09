"""Analytics API — market overview, portfolio performance, and daily results."""

import logging
from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.models.portfolio import Portfolio, Position, Trade
from src.models.stock import Stock, StockIndicator, StockQuote

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("")
async def get_analytics(session: AsyncSession = Depends(get_session)):
    """Aggregate analytics: market overview, daily movers, sector breakdown, portfolio summary."""

    # --- 1. All stocks ---
    stocks_result = await session.execute(select(Stock).order_by(Stock.ticker))
    stocks = stocks_result.scalars().all()

    # --- 2. Latest quotes for each stock ---
    stock_data = []
    sector_map: dict[str, list[dict]] = {}
    market_count = {"BR": 0, "US": 0}
    total_market_cap = 0.0

    for stock in stocks:
        quote_result = await session.execute(
            select(StockQuote)
            .where(StockQuote.stock_id == stock.id)
            .order_by(desc(StockQuote.date))
            .limit(2)
        )
        quotes = quote_result.scalars().all()
        latest = quotes[0] if quotes else None
        previous = quotes[1] if len(quotes) > 1 else None

        # Latest indicator
        ind_result = await session.execute(
            select(StockIndicator)
            .where(StockIndicator.stock_id == stock.id)
            .order_by(desc(StockIndicator.date))
            .limit(1)
        )
        indicator = ind_result.scalar_one_or_none()

        current_price = float(latest.close) if latest and latest.close else None
        prev_price = float(previous.close) if previous and previous.close else None
        change_pct = None
        if current_price and prev_price and prev_price != 0:
            change_pct = round(((current_price - prev_price) / prev_price) * 100, 2)

        entry = {
            "ticker": stock.ticker,
            "name": stock.name,
            "market": stock.market,
            "sector": stock.sector or "Outros",
            "current_price": current_price,
            "change_pct": change_pct,
            "volume": int(latest.volume) if latest and latest.volume else None,
            "date": str(latest.date) if latest else None,
            "pe_ratio": float(indicator.pe_ratio) if indicator and indicator.pe_ratio else None,
            "pb_ratio": float(indicator.pb_ratio) if indicator and indicator.pb_ratio else None,
            "dividend_yield": float(indicator.dividend_yield) if indicator and indicator.dividend_yield else None,
            "roe": float(indicator.roe) if indicator and indicator.roe else None,
            "net_margin": float(indicator.net_margin) if indicator and indicator.net_margin else None,
            "market_cap": float(indicator.market_cap) if indicator and indicator.market_cap else None,
        }
        stock_data.append(entry)

        # Sector aggregation
        sector = stock.sector or "Outros"
        if sector not in sector_map:
            sector_map[sector] = []
        sector_map[sector].append(entry)

        # Market count
        if stock.market in market_count:
            market_count[stock.market] += 1

        if entry["market_cap"]:
            total_market_cap += entry["market_cap"]

    # --- 3. Top gainers and losers ---
    with_change = [s for s in stock_data if s["change_pct"] is not None]
    sorted_by_change = sorted(with_change, key=lambda x: x["change_pct"] or 0, reverse=True)
    top_gainers = sorted_by_change[:5]
    top_losers = sorted_by_change[-5:][::-1] if len(sorted_by_change) >= 5 else sorted_by_change[::-1][:5]

    # --- 4. Sector breakdown ---
    sector_breakdown = []
    for sector, items in sector_map.items():
        changes = [s["change_pct"] for s in items if s["change_pct"] is not None]
        avg_change = round(sum(changes) / len(changes), 2) if changes else 0
        cap = sum(s["market_cap"] or 0 for s in items)
        sector_breakdown.append({
            "sector": sector,
            "stock_count": len(items),
            "avg_change_pct": avg_change,
            "total_market_cap": cap,
        })
    sector_breakdown.sort(key=lambda x: x["total_market_cap"], reverse=True)

    # --- 5. Portfolio summary ---
    portfolios_result = await session.execute(select(Portfolio))
    portfolios = portfolios_result.scalars().all()

    portfolio_summaries = []
    total_invested_all = 0.0
    total_market_value_all = 0.0

    for portfolio in portfolios:
        positions_result = await session.execute(
            select(Position).where(Position.portfolio_id == portfolio.id)
        )
        positions = positions_result.scalars().all()

        p_invested = 0.0
        p_market_value = 0.0
        position_count = 0

        for pos in positions:
            invested = float(pos.quantity) * float(pos.avg_price)
            p_invested += invested
            position_count += 1

            # Get current price
            quote_result = await session.execute(
                select(StockQuote)
                .where(StockQuote.stock_id == pos.stock_id)
                .order_by(desc(StockQuote.date))
                .limit(1)
            )
            latest_q = quote_result.scalar_one_or_none()
            if latest_q and latest_q.close:
                p_market_value += float(pos.quantity) * float(latest_q.close)

        gain_loss = p_market_value - p_invested
        gain_loss_pct = round((gain_loss / p_invested * 100), 2) if p_invested else 0

        portfolio_summaries.append({
            "id": str(portfolio.id),
            "name": portfolio.name,
            "positions": position_count,
            "total_invested": round(p_invested, 2),
            "market_value": round(p_market_value, 2),
            "gain_loss": round(gain_loss, 2),
            "gain_loss_pct": gain_loss_pct,
        })

        total_invested_all += p_invested
        total_market_value_all += p_market_value

    # --- 6. Analysis simulation: score stocks based on fundamentals ---
    recommendations = {"Compra": [], "Venda": [], "Aguardar": []}
    for s in stock_data:
        score = 0
        signals_count = 0

        # P/E scoring
        pe = s.get("pe_ratio")
        if pe is not None:
            signals_count += 1
            if 0 < pe < 8:
                score += 2
            elif 0 < pe < 15:
                score += 1
            elif pe >= 25:
                score -= 1
            elif pe >= 40 or pe < 0:
                score -= 2

        # DY scoring
        dy = s.get("dividend_yield")
        if dy is not None:
            signals_count += 1
            pct = dy * 100 if dy < 1 else dy
            if pct > 8:
                score += 2
            elif pct > 5:
                score += 1
            elif pct > 0 and pct <= 2:
                score -= 1

        # ROE scoring
        roe = s.get("roe")
        if roe is not None:
            signals_count += 1
            pct = roe * 100 if abs(roe) < 1 else roe
            if pct > 20:
                score += 2
            elif pct > 15:
                score += 1
            elif pct > 0 and pct <= 8:
                score -= 1
            elif pct <= 0:
                score -= 2

        # Net Margin scoring
        margin = s.get("net_margin")
        if margin is not None:
            signals_count += 1
            pct = margin * 100 if abs(margin) < 1 else margin
            if pct > 20:
                score += 2
            elif pct > 10:
                score += 1
            elif pct > 0 and pct <= 5:
                score -= 1
            elif pct <= 0:
                score -= 2

        if signals_count > 0:
            normalized = round((score / (signals_count * 2)) * 100, 1)
        else:
            normalized = 0

        rec_entry = {
            "ticker": s["ticker"],
            "name": s["name"],
            "score": normalized,
            "change_pct": s["change_pct"],
            "current_price": s["current_price"],
        }

        if normalized >= 10:
            recommendations["Compra"].append(rec_entry)
        elif normalized <= -10:
            recommendations["Venda"].append(rec_entry)
        else:
            recommendations["Aguardar"].append(rec_entry)

    # Sort by score
    recommendations["Compra"].sort(key=lambda x: x["score"], reverse=True)
    recommendations["Venda"].sort(key=lambda x: x["score"])
    recommendations["Aguardar"].sort(key=lambda x: x["score"], reverse=True)

    # --- 7. Daily performance simulation ---
    # How would "Compra" recommendations perform vs "Venda" today?
    buy_performance = [r for r in recommendations["Compra"] if r["change_pct"] is not None]
    sell_performance = [r for r in recommendations["Venda"] if r["change_pct"] is not None]
    hold_performance = [r for r in recommendations["Aguardar"] if r["change_pct"] is not None]

    avg_buy = round(sum(r["change_pct"] for r in buy_performance) / len(buy_performance), 2) if buy_performance else 0
    avg_sell = round(sum(r["change_pct"] for r in sell_performance) / len(sell_performance), 2) if sell_performance else 0
    avg_hold = round(sum(r["change_pct"] for r in hold_performance) / len(hold_performance), 2) if hold_performance else 0

    simulation = {
        "buy_avg_return": avg_buy,
        "buy_count": len(buy_performance),
        "sell_avg_return": avg_sell,
        "sell_count": len(sell_performance),
        "hold_avg_return": avg_hold,
        "hold_count": len(hold_performance),
        "buy_stocks": buy_performance[:10],
        "sell_stocks": sell_performance[:10],
        "strategy_alpha": round(avg_buy - avg_sell, 2) if buy_performance and sell_performance else 0,
    }

    total_gain_all = total_market_value_all - total_invested_all
    total_gain_pct_all = round((total_gain_all / total_invested_all * 100), 2) if total_invested_all else 0

    return {
        "market_overview": {
            "total_stocks": len(stocks),
            "market_distribution": market_count,
            "total_market_cap": total_market_cap,
        },
        "daily_movers": {
            "top_gainers": top_gainers,
            "top_losers": top_losers,
        },
        "sector_breakdown": sector_breakdown,
        "portfolio_summary": {
            "portfolios": portfolio_summaries,
            "total_invested": round(total_invested_all, 2),
            "total_market_value": round(total_market_value_all, 2),
            "total_gain_loss": round(total_gain_all, 2),
            "total_gain_loss_pct": total_gain_pct_all,
        },
        "recommendations": {
            "buy": len(recommendations["Compra"]),
            "sell": len(recommendations["Venda"]),
            "hold": len(recommendations["Aguardar"]),
            "details": recommendations,
        },
        "simulation": simulation,
        "all_stocks": stock_data,
    }
