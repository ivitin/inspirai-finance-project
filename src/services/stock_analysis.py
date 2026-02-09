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
    recommendation: str  # "Compra", "Venda", "Aguardar"
    confidence: str  # "Alta", "Média", "Baixa"
    score: float  # -100 to +100
    signals: list[AnalysisSignal]
    fair_value_low: float | None
    fair_value_high: float | None
    support: float | None
    resistance: float | None
    summary: str
    # Bazin/Barsi
    bazin_price: float | None  # Preço teto Bazin (DPA / 0.06)
    bazin_zone: str | None  # "below" | "fair" | "above"
    dividend_per_share: float | None  # DPA (últimos 12 meses)
    payout_ratio: float | None


def _score_pe(pe: float | None, sector: str | None) -> AnalysisSignal:
    """Score P/E ratio."""
    if pe is None:
        return AnalysisSignal("P/L", "P/L", None, 0, "Dado indisponível")
    if pe < 0:
        return AnalysisSignal("P/L", "P/L", pe, -2, f"P/L negativo ({pe:.1f}) — empresa com prejuízo")
    if pe < 8:
        return AnalysisSignal("P/L", "P/L", pe, 2, f"P/L muito baixo ({pe:.1f}) — pode estar barata")
    if pe < 15:
        return AnalysisSignal("P/L", "P/L", pe, 1, f"P/L razoável ({pe:.1f}) — preço justo")
    if pe < 25:
        return AnalysisSignal("P/L", "P/L", pe, 0, f"P/L moderado ({pe:.1f}) — precifiação mediana")
    if pe < 40:
        return AnalysisSignal("P/L", "P/L", pe, -1, f"P/L alto ({pe:.1f}) — pode estar cara")
    return AnalysisSignal("P/L", "P/L", pe, -2, f"P/L muito alto ({pe:.1f}) — sobrevalorizada")


def _score_pb(pb: float | None) -> AnalysisSignal:
    """Score P/B ratio."""
    if pb is None:
        return AnalysisSignal("P/VP", "P/VP", None, 0, "Dado indisponível")
    if pb < 1:
        return AnalysisSignal("P/VP", "P/VP", pb, 2, f"P/VP abaixo de 1 ({pb:.2f}) — abaixo do valor patrimonial")
    if pb < 2:
        return AnalysisSignal("P/VP", "P/VP", pb, 1, f"P/VP razoável ({pb:.2f})")
    if pb < 5:
        return AnalysisSignal("P/VP", "P/VP", pb, 0, f"P/VP moderado ({pb:.2f})")
    return AnalysisSignal("P/VP", "P/VP", pb, -1, f"P/VP alto ({pb:.2f}) — prêmio significativo")


def _score_dy(dy: float | None) -> AnalysisSignal:
    """Score dividend yield (input as decimal, e.g., 0.05 = 5%)."""
    if dy is None:
        return AnalysisSignal("DY", "Dividend Yield", None, 0, "Dado indisponível")
    pct = dy * 100 if dy < 1 else dy
    if pct > 8:
        return AnalysisSignal("DY", "Dividend Yield", pct, 2, f"DY excelente ({pct:.1f}%) — ótimo para renda passiva")
    if pct > 5:
        return AnalysisSignal("DY", "Dividend Yield", pct, 1, f"DY bom ({pct:.1f}%)")
    if pct > 2:
        return AnalysisSignal("DY", "Dividend Yield", pct, 0, f"DY moderado ({pct:.1f}%)")
    if pct > 0:
        return AnalysisSignal("DY", "Dividend Yield", pct, -1, f"DY baixo ({pct:.1f}%)")
    return AnalysisSignal("DY", "Dividend Yield", pct, -1, "Não paga dividendos")


def _score_roe(roe: float | None) -> AnalysisSignal:
    """Score ROE (input as decimal)."""
    if roe is None:
        return AnalysisSignal("ROE", "ROE", None, 0, "Dado indisponível")
    pct = roe * 100 if abs(roe) < 1 else roe
    if pct > 20:
        return AnalysisSignal("ROE", "ROE", pct, 2, f"ROE excelente ({pct:.1f}%) — alta rentabilidade")
    if pct > 15:
        return AnalysisSignal("ROE", "ROE", pct, 1, f"ROE bom ({pct:.1f}%)")
    if pct > 8:
        return AnalysisSignal("ROE", "ROE", pct, 0, f"ROE razoável ({pct:.1f}%)")
    if pct > 0:
        return AnalysisSignal("ROE", "ROE", pct, -1, f"ROE baixo ({pct:.1f}%)")
    return AnalysisSignal("ROE", "ROE", pct, -2, f"ROE negativo ({pct:.1f}%) — prejuízo")


def _score_margin(margin: float | None) -> AnalysisSignal:
    """Score net margin."""
    if margin is None:
        return AnalysisSignal("Margem", "Margem Líquida", None, 0, "Dado indisponível")
    pct = margin * 100 if abs(margin) < 1 else margin
    if pct > 20:
        return AnalysisSignal("Margem", "Margem Líquida", pct, 2, f"Margem excelente ({pct:.1f}%)")
    if pct > 10:
        return AnalysisSignal("Margem", "Margem Líquida", pct, 1, f"Margem boa ({pct:.1f}%)")
    if pct > 5:
        return AnalysisSignal("Margem", "Margem Líquida", pct, 0, f"Margem razoável ({pct:.1f}%)")
    if pct > 0:
        return AnalysisSignal("Margem", "Margem Líquida", pct, -1, f"Margem baixa ({pct:.1f}%)")
    return AnalysisSignal("Margem", "Margem Líquida", pct, -2, f"Margem negativa ({pct:.1f}%)")


def _score_debt(debt_to_equity: float | None) -> AnalysisSignal:
    """Score debt to equity."""
    if debt_to_equity is None:
        return AnalysisSignal("Dívida", "Dívida/PL", None, 0, "Dado indisponível")
    if debt_to_equity < 30:
        return AnalysisSignal("Dívida", "Dívida/PL", debt_to_equity, 2, f"Baixo endividamento ({debt_to_equity:.0f}%)")
    if debt_to_equity < 80:
        return AnalysisSignal("Dívida", "Dívida/PL", debt_to_equity, 1, f"Endividamento moderado ({debt_to_equity:.0f}%)")
    if debt_to_equity < 150:
        return AnalysisSignal("Dívida", "Dívida/PL", debt_to_equity, 0, f"Endividamento elevado ({debt_to_equity:.0f}%)")
    return AnalysisSignal("Dívida", "Dívida/PL", debt_to_equity, -1, f"Endividamento alto ({debt_to_equity:.0f}%)")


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

    Formula: Preço Teto = DPA / 0.06
    Where DPA = Dividend Per Share (last 12 months)
    The 6% yield target is the minimum acceptable return per Bazin's method.

    Returns: (bazin_price, zone, dpa)
    """
    dy = info.get("dividend_yield")  # decimal (e.g., 0.05 = 5%)
    eps = info.get("eps")
    payout = info.get("payout_ratio")  # decimal

    # Try to calculate DPA from dividend_yield * current_price
    # Note: yfinance returns DY as percentage (12.28) for some tickers, decimal (0.1228) for others
    dpa = None
    if dy is not None and current_price > 0:
        dy_decimal = dy / 100 if dy >= 1 else dy
        dpa = dy_decimal * current_price  # DPA = DY * Price
    elif eps and payout:
        dpa = eps * payout  # DPA = EPS * Payout Ratio

    if dpa is None or dpa <= 0:
        return None, None, None

    # Bazin formula: Preço Teto = DPA / 0.06
    bazin_price = round(dpa / 0.06, 2)

    # Determine price zone
    margin = 0.10  # 10% tolerance
    if current_price <= bazin_price * (1 - margin):
        zone = "below"  # Abaixo do preço teto — oportunidade
    elif current_price >= bazin_price * (1 + margin):
        zone = "above"  # Acima do preço teto — caro
    else:
        zone = "fair"  # Próximo do preço teto

    return bazin_price, zone, round(dpa, 2)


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
        recommendation = "Compra"
        confidence = "Alta" if score >= 60 else "Média"
    elif score >= 10:
        recommendation = "Compra"
        confidence = "Baixa"
    elif score <= -40:
        recommendation = "Venda"
        confidence = "Alta" if score <= -60 else "Média"
    elif score <= -10:
        recommendation = "Venda"
        confidence = "Baixa"
    else:
        recommendation = "Aguardar"
        confidence = "Média"

    # Support/resistance and fair value
    support, resistance = _calc_support_resistance(history)
    fair_low, fair_high = _estimate_fair_value(info, current_price)

    # Bazin/Barsi price ceiling
    bazin_price, bazin_zone, dpa = _calc_bazin_price(info, current_price)
    payout = info.get("payout_ratio")

    # Build summary
    positive = [s for s in signals if s.score > 0]
    negative = [s for s in signals if s.score < 0]

    parts = [f"Análise fundamentalista de {ticker} ({name})."]
    if positive:
        parts.append(f"Pontos fortes: {', '.join(s.indicator for s in positive)}.")
    if negative:
        parts.append(f"Pontos fracos: {', '.join(s.indicator for s in negative)}.")

    if support and resistance:
        parts.append(f"Suporte em {support:.2f}, resistência em {resistance:.2f}.")

    if fair_low and fair_high:
        if current_price < fair_low:
            parts.append(f"Preço atual ({current_price:.2f}) está ABAIXO do valor justo estimado ({fair_low:.2f}–{fair_high:.2f}).")
        elif current_price > fair_high:
            parts.append(f"Preço atual ({current_price:.2f}) está ACIMA do valor justo estimado ({fair_low:.2f}–{fair_high:.2f}).")
        else:
            parts.append(f"Preço atual ({current_price:.2f}) está dentro da faixa de valor justo ({fair_low:.2f}–{fair_high:.2f}).")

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
        dividend_per_share=dpa,
        payout_ratio=payout,
    )
