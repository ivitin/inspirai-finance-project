"""Stock analysis service — generates buy/sell/hold signals based on fundamentals."""

import logging
from dataclasses import dataclass

from src.services.market_data import get_company_info, get_history

logger = logging.getLogger(__name__)


@dataclass
class AnalysisSignal:
    indicator: str
    label: str
    value: float | None
    score: int  # -2 to +2
    reason: str


@dataclass
class StockAnalysis:
    ticker: str
    name: str
    current_price: float
    recommendation: str  # "Buy", "Sell", "Hold"
    confidence: str  # "High", "Medium", "Low"
    score: float  # -100 to +100
    signals: list[AnalysisSignal]
    fair_value_low: float | None
    fair_value_high: float | None
    support: float | None
    resistance: float | None
    summary: str
    # Bazin/Barsi
    bazin_price: float | None  # Bazin price ceiling (DPS / 0.06)
    bazin_zone: str | None  # "below" | "fair" | "above"
    dividend_per_share: float | None  # DPS (last 12 months)
    payout_ratio: float | None


def _score_pe(pe: float | None, sector: str | None) -> AnalysisSignal:
    """Score P/E ratio."""
    if pe is None:
        return AnalysisSignal("P/E", "P/E", None, 0, "Data unavailable")
    if pe < 0:
        return AnalysisSignal("P/E", "P/E", pe, -2, f"Negative P/E ({pe:.1f}) — company at loss")
    if pe < 8:
        return AnalysisSignal("P/E", "P/E", pe, 2, f"Very low P/E ({pe:.1f}) — may be undervalued")
    if pe < 15:
        return AnalysisSignal("P/E", "P/E", pe, 1, f"Reasonable P/E ({pe:.1f}) — fair price")
    if pe < 25:
        return AnalysisSignal("P/E", "P/E", pe, 0, f"Moderate P/E ({pe:.1f}) — median pricing")
    if pe < 40:
        return AnalysisSignal("P/E", "P/E", pe, -1, f"High P/E ({pe:.1f}) — may be overvalued")
    return AnalysisSignal("P/E", "P/E", pe, -2, f"Very high P/E ({pe:.1f}) — overvalued")


def _score_pb(pb: float | None) -> AnalysisSignal:
    """Score P/B ratio."""
    if pb is None:
        return AnalysisSignal("P/B", "P/B", None, 0, "Data unavailable")
    if pb < 1:
        return AnalysisSignal("P/B", "P/B", pb, 2, f"P/B below 1 ({pb:.2f}) — below book value")
    if pb < 2:
        return AnalysisSignal("P/B", "P/B", pb, 1, f"Reasonable P/B ({pb:.2f})")
    if pb < 5:
        return AnalysisSignal("P/B", "P/B", pb, 0, f"Moderate P/B ({pb:.2f})")
    return AnalysisSignal("P/B", "P/B", pb, -1, f"High P/B ({pb:.2f}) — significant premium")


def _score_dy(dy: float | None) -> AnalysisSignal:
    """Score dividend yield (input as decimal, e.g., 0.05 = 5%)."""
    if dy is None:
        return AnalysisSignal("DY", "Dividend Yield", None, 0, "Data unavailable")
    pct = dy * 100 if dy < 1 else dy
    if pct > 8:
        return AnalysisSignal("DY", "Dividend Yield", pct, 2, f"Excellent DY ({pct:.1f}%) — great for passive income")
    if pct > 5:
        return AnalysisSignal("DY", "Dividend Yield", pct, 1, f"Good DY ({pct:.1f}%)")
    if pct > 2:
        return AnalysisSignal("DY", "Dividend Yield", pct, 0, f"Moderate DY ({pct:.1f}%)")
    if pct > 0:
        return AnalysisSignal("DY", "Dividend Yield", pct, -1, f"Low DY ({pct:.1f}%)")
    return AnalysisSignal("DY", "Dividend Yield", pct, -1, "No dividends paid")


def _score_roe(roe: float | None) -> AnalysisSignal:
    """Score ROE (input as decimal)."""
    if roe is None:
        return AnalysisSignal("ROE", "ROE", None, 0, "Data unavailable")
    pct = roe * 100 if abs(roe) < 1 else roe
    if pct > 20:
        return AnalysisSignal("ROE", "ROE", pct, 2, f"Excellent ROE ({pct:.1f}%) — high profitability")
    if pct > 15:
        return AnalysisSignal("ROE", "ROE", pct, 1, f"Good ROE ({pct:.1f}%)")
    if pct > 8:
        return AnalysisSignal("ROE", "ROE", pct, 0, f"Reasonable ROE ({pct:.1f}%)")
    if pct > 0:
        return AnalysisSignal("ROE", "ROE", pct, -1, f"Low ROE ({pct:.1f}%)")
    return AnalysisSignal("ROE", "ROE", pct, -2, f"Negative ROE ({pct:.1f}%) — at loss")


def _score_margin(margin: float | None) -> AnalysisSignal:
    """Score net margin."""
    if margin is None:
        return AnalysisSignal("Margin", "Net Margin", None, 0, "Data unavailable")
    pct = margin * 100 if abs(margin) < 1 else margin
    if pct > 20:
        return AnalysisSignal("Margin", "Net Margin", pct, 2, f"Excellent margin ({pct:.1f}%)")
    if pct > 10:
        return AnalysisSignal("Margin", "Net Margin", pct, 1, f"Good margin ({pct:.1f}%)")
    if pct > 5:
        return AnalysisSignal("Margin", "Net Margin", pct, 0, f"Reasonable margin ({pct:.1f}%)")
    if pct > 0:
        return AnalysisSignal("Margin", "Net Margin", pct, -1, f"Low margin ({pct:.1f}%)")
    return AnalysisSignal("Margin", "Net Margin", pct, -2, f"Negative margin ({pct:.1f}%)")


def _score_debt(debt_to_equity: float | None) -> AnalysisSignal:
    """Score debt to equity."""
    if debt_to_equity is None:
        return AnalysisSignal("Debt", "Debt/Equity", None, 0, "Data unavailable")
    if debt_to_equity < 30:
        return AnalysisSignal("Debt", "Debt/Equity", debt_to_equity, 2, f"Low debt ({debt_to_equity:.0f}%)")
    if debt_to_equity < 80:
        return AnalysisSignal("Debt", "Debt/Equity", debt_to_equity, 1, f"Moderate debt ({debt_to_equity:.0f}%)")
    if debt_to_equity < 150:
        return AnalysisSignal("Debt", "Debt/Equity", debt_to_equity, 0, f"Elevated debt ({debt_to_equity:.0f}%)")
    return AnalysisSignal("Debt", "Debt/Equity", debt_to_equity, -1, f"High debt ({debt_to_equity:.0f}%)")


def _calc_support_resistance(history: list[dict]) -> tuple[float | None, float | None]:
    """Calculate simple support and resistance from recent price history."""
    if len(history) < 20:
        return None, None
    recent = history[-60:]  # Last ~3 months
    closes = [r["close"] for r in recent if r.get("close")]
    if not closes:
        return None, None
    low = min(closes)
    high = max(closes)
    return round(low, 2), round(high, 2)


def _estimate_fair_value(info: dict, current_price: float) -> tuple[float | None, float | None]:
    """Estimate fair value range using Graham/Lynch simplified models."""
    eps = info.get("eps")
    pe = info.get("pe_ratio")

    if eps and eps > 0:
        # Graham formula: Fair Value = EPS * (8.5 + 2*growth)
        # Conservative growth estimate based on ROE and payout
        roe = info.get("roe")
        growth = min((roe or 0.08) * 100, 15)  # Cap at 15%
        graham_value = eps * (8.5 + 2 * growth)

        # Lynch: fair P/E should be close to earnings growth
        lynch_pe = max(growth, 8)
        lynch_value = eps * lynch_pe

        low = round(min(graham_value, lynch_value) * 0.9, 2)
        high = round(max(graham_value, lynch_value) * 1.1, 2)

        # Sanity check: don't return crazy values
        if low > 0 and high > 0 and low < current_price * 3 and high < current_price * 5:
            return low, high

    return None, None


def _calc_bazin_price(info: dict, current_price: float) -> tuple[float | None, str | None, float | None]:
    """
    Calculate Bazin/Barsi price ceiling.

    Formula: Price Ceiling = DPS / 0.06
    Where DPS = Dividend Per Share (last 12 months)
    The 6% yield target is the minimum acceptable return per Bazin's method.

    Returns: (bazin_price, zone, dps)
    """
    dy = info.get("dividend_yield")  # decimal (e.g., 0.05 = 5%)
    eps = info.get("eps")
    payout = info.get("payout_ratio")  # decimal

    # Try to calculate DPS from dividend_yield * current_price
    # Note: yfinance returns DY as percentage (12.28) for some tickers, decimal (0.1228) for others
    dps = None
    if dy is not None and current_price > 0:
        dy_decimal = dy / 100 if dy >= 1 else dy
        dps = dy_decimal * current_price  # DPS = DY * Price
    elif eps and payout:
        dps = eps * payout  # DPS = EPS * Payout Ratio

    if dps is None or dps <= 0:
        return None, None, None

    # Bazin formula: Price Ceiling = DPS / 0.06
    bazin_price = round(dps / 0.06, 2)

    # Determine price zone
    margin = 0.10  # 10% tolerance
    if current_price <= bazin_price * (1 - margin):
        zone = "below"  # Below price ceiling — opportunity
    elif current_price >= bazin_price * (1 + margin):
        zone = "above"  # Above price ceiling — expensive
    else:
        zone = "fair"  # Near price ceiling

    return bazin_price, zone, round(dps, 2)


def analyze_stock(ticker: str, market: str = "BR") -> StockAnalysis | None:
    """
    Perform fundamental analysis on a stock.

    Returns a StockAnalysis with recommendation, score, signals, and price targets.
    """
    info = get_company_info(ticker, market)
    if not info:
        return None

    history = get_history(ticker, market, "6mo")
    if not history:
        return None

    current_price = history[-1]["close"] if history else 0
    name = info.get("name", ticker)

    # Score each fundamental indicator
    signals = [
        _score_pe(info.get("pe_ratio"), info.get("sector")),
        _score_pb(info.get("pb_ratio")),
        _score_dy(info.get("dividend_yield")),
        _score_roe(info.get("roe")),
        _score_margin(info.get("net_margin")),
        _score_debt(info.get("debt_to_equity")),
    ]

    # Calculate total score (-100 to +100)
    valid_signals = [s for s in signals if s.value is not None]
    if valid_signals:
        raw_score = sum(s.score for s in valid_signals)
        max_possible = len(valid_signals) * 2
        score = round((raw_score / max_possible) * 100, 1) if max_possible > 0 else 0
    else:
        score = 0

    # Determine recommendation
    if score >= 40:
        recommendation = "Buy"
        confidence = "High" if score >= 60 else "Medium"
    elif score >= 10:
        recommendation = "Buy"
        confidence = "Low"
    elif score <= -40:
        recommendation = "Sell"
        confidence = "High" if score <= -60 else "Medium"
    elif score <= -10:
        recommendation = "Sell"
        confidence = "Low"
    else:
        recommendation = "Hold"
        confidence = "Medium"

    # Support/resistance and fair value
    support, resistance = _calc_support_resistance(history)
    fair_low, fair_high = _estimate_fair_value(info, current_price)

    # Bazin/Barsi price ceiling
    bazin_price, bazin_zone, dps = _calc_bazin_price(info, current_price)
    payout = info.get("payout_ratio")

    # Build summary
    positive = [s for s in signals if s.score > 0]
    negative = [s for s in signals if s.score < 0]

    parts = [f"Fundamental analysis of {ticker} ({name})."]
    if positive:
        parts.append(f"Strengths: {', '.join(s.indicator for s in positive)}.")
    if negative:
        parts.append(f"Weaknesses: {', '.join(s.indicator for s in negative)}.")

    if support and resistance:
        parts.append(f"Support at {support:.2f}, resistance at {resistance:.2f}.")

    if fair_low and fair_high:
        if current_price < fair_low:
            parts.append(f"Current price ({current_price:.2f}) is BELOW estimated fair value ({fair_low:.2f}–{fair_high:.2f}).")
        elif current_price > fair_high:
            parts.append(f"Current price ({current_price:.2f}) is ABOVE estimated fair value ({fair_low:.2f}–{fair_high:.2f}).")
        else:
            parts.append(f"Current price ({current_price:.2f}) is within fair value range ({fair_low:.2f}–{fair_high:.2f}).")

    summary = " ".join(parts)

    return StockAnalysis(
        ticker=ticker,
        name=name,
        current_price=current_price,
        recommendation=recommendation,
        confidence=confidence,
        score=score,
        signals=signals,
        fair_value_low=fair_low,
        fair_value_high=fair_high,
        support=support,
        resistance=resistance,
        summary=summary,
        bazin_price=bazin_price,
        bazin_zone=bazin_zone,
        dividend_per_share=dps,
        payout_ratio=payout,
    )
