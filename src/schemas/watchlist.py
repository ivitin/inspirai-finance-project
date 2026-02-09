import uuid
from datetime import datetime

from pydantic import BaseModel


class WatchlistCreate(BaseModel):
    name: str


class WatchlistResponse(BaseModel):
    id: uuid.UUID
    name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class WatchlistItemResponse(BaseModel):
    id: uuid.UUID
    watchlist_id: uuid.UUID
    stock_id: uuid.UUID
    ticker: str | None = None
    stock_name: str | None = None
    current_price: float | None = None
    change_pct: float | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class WatchlistDetail(WatchlistResponse):
    items: list[WatchlistItemResponse] = []


class WatchlistAddStock(BaseModel):
    ticker: str
