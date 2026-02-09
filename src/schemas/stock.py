import uuid
from datetime import date, datetime

from pydantic import BaseModel


# --- Stock ---
class StockBase(BaseModel):
    ticker: str
    name: str
    market: str
    sector: str | None = None
    industry: str | None = None
    currency: str = "BRL"
    logo_url: str | None = None


class StockCreate(StockBase):
    pass


class StockResponse(StockBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# --- Quote ---
class StockQuoteResponse(BaseModel):
    id: uuid.UUID
    stock_id: uuid.UUID
    date: date
    open: float | None = None
    high: float | None = None
    low: float | None = None
    close: float | None = None
    volume: int | None = None
    change_pct: float | None = None

    model_config = {"from_attributes": True}


# --- Indicator ---
class StockIndicatorResponse(BaseModel):
    id: uuid.UUID
    stock_id: uuid.UUID
    date: date
    pe_ratio: float | None = None
    pb_ratio: float | None = None
    ps_ratio: float | None = None
    dividend_yield: float | None = None
    payout_ratio: float | None = None
    roe: float | None = None
    roa: float | None = None
    roic: float | None = None
    net_margin: float | None = None
    ebitda_margin: float | None = None
    debt_to_equity: float | None = None
    current_ratio: float | None = None
    market_cap: float | None = None
    enterprise_value: float | None = None
    eps: float | None = None
    revenue: float | None = None
    net_income: float | None = None

    model_config = {"from_attributes": True}


# --- Stock detail (combined) ---
class StockDetail(StockResponse):
    latest_quote: StockQuoteResponse | None = None
    latest_indicator: StockIndicatorResponse | None = None


# --- Search ---
class StockSearchResult(BaseModel):
    ticker: str
    name: str
    market: str
    sector: str | None = None
