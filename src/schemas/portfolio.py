import uuid
from datetime import datetime

from pydantic import BaseModel


# --- Portfolio ---
class PortfolioCreate(BaseModel):
    name: str
    description: str | None = None


class PortfolioResponse(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# --- Position ---
class PositionResponse(BaseModel):
    id: uuid.UUID
    portfolio_id: uuid.UUID
    stock_id: uuid.UUID
    ticker: str | None = None
    stock_name: str | None = None
    quantity: float
    avg_price: float
    currency: str
    current_price: float | None = None
    market_value: float | None = None
    gain_loss: float | None = None
    gain_loss_pct: float | None = None

    model_config = {"from_attributes": True}


# --- Trade ---
class TradeCreate(BaseModel):
    ticker: str
    type: str  # buy or sell
    quantity: float
    price: float
    traded_at: datetime
    notes: str | None = None


class TradeResponse(BaseModel):
    id: uuid.UUID
    portfolio_id: uuid.UUID
    stock_id: uuid.UUID
    type: str
    quantity: float
    price: float
    total: float
    traded_at: datetime
    notes: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Dividend ---
class DividendResponse(BaseModel):
    id: uuid.UUID
    stock_id: uuid.UUID
    portfolio_id: uuid.UUID | None = None
    amount_per_share: float
    ex_date: datetime
    payment_date: datetime | None = None
    type: str
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Portfolio detail ---
class PortfolioDetail(PortfolioResponse):
    positions: list[PositionResponse] = []
    total_invested: float = 0
    total_market_value: float = 0
    total_gain_loss: float = 0
    total_gain_loss_pct: float = 0
