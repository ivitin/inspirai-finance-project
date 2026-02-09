import uuid
from datetime import date, datetime

from sqlalchemy import Date, Index, Numeric, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from src.database import Base


class Stock(Base):
    __tablename__ = "stock"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ticker: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    market: Mapped[str] = mapped_column(String(5), nullable=False)  # BR or US
    sector: Mapped[str | None] = mapped_column(String(100))
    industry: Mapped[str | None] = mapped_column(String(100))
    currency: Mapped[str] = mapped_column(String(5), nullable=False, default="BRL")
    logo_url: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=datetime.utcnow, onupdate=datetime.utcnow)


class StockQuote(Base):
    __tablename__ = "stock_quote"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_stock_quote_stock_date"),
        Index("ix_stock_quote_stock_date", "stock_id", "date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    stock_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), nullable=False, index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)
    open: Mapped[float | None] = mapped_column(Numeric(14, 4))
    high: Mapped[float | None] = mapped_column(Numeric(14, 4))
    low: Mapped[float | None] = mapped_column(Numeric(14, 4))
    close: Mapped[float | None] = mapped_column(Numeric(14, 4))
    volume: Mapped[int | None] = mapped_column(Numeric(18, 0))
    change_pct: Mapped[float | None] = mapped_column(Numeric(8, 4))


class StockIndicator(Base):
    __tablename__ = "stock_indicator"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_stock_indicator_stock_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    stock_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), nullable=False, index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)

    # Valuation
    pe_ratio: Mapped[float | None] = mapped_column(Numeric(10, 4))
    pb_ratio: Mapped[float | None] = mapped_column(Numeric(10, 4))
    ps_ratio: Mapped[float | None] = mapped_column(Numeric(10, 4))
    dividend_yield: Mapped[float | None] = mapped_column(Numeric(8, 4))
    payout_ratio: Mapped[float | None] = mapped_column(Numeric(8, 4))

    # Profitability
    roe: Mapped[float | None] = mapped_column(Numeric(8, 4))
    roa: Mapped[float | None] = mapped_column(Numeric(8, 4))
    roic: Mapped[float | None] = mapped_column(Numeric(8, 4))
    net_margin: Mapped[float | None] = mapped_column(Numeric(8, 4))
    ebitda_margin: Mapped[float | None] = mapped_column(Numeric(8, 4))

    # Financial health
    debt_to_equity: Mapped[float | None] = mapped_column(Numeric(10, 4))
    current_ratio: Mapped[float | None] = mapped_column(Numeric(8, 4))

    # Size
    market_cap: Mapped[float | None] = mapped_column(Numeric(18, 2))
    enterprise_value: Mapped[float | None] = mapped_column(Numeric(18, 2))

    # Per-share
    eps: Mapped[float | None] = mapped_column(Numeric(12, 4))
    revenue: Mapped[float | None] = mapped_column(Numeric(18, 2))
    net_income: Mapped[float | None] = mapped_column(Numeric(18, 2))
