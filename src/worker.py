"""Celery worker with stock data sync tasks."""

import logging

from celery import Celery
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from src.config import settings
from src.models.stock import Stock

logger = logging.getLogger(__name__)

# Celery uses sync driver — convert asyncpg URL to psycopg2
sync_database_url = settings.database_url.replace("+asyncpg", "+psycopg2")

app = Celery("inspirai", broker=settings.redis_url, backend=settings.redis_url)
app.conf.task_serializer = "json"
app.conf.result_serializer = "json"

engine = create_engine(sync_database_url)
SessionLocal = sessionmaker(bind=engine)


@app.task(bind=True, max_retries=3, default_retry_delay=120)
def sync_stock_data(self, ticker: str | None = None) -> dict:
    """
    Sync quotes and indicators for a single stock or all stocks.
    """
    from src.services.stock_sync import sync_all_stocks, sync_indicators, sync_quotes

    session = SessionLocal()
    try:
        if ticker:
            stock = session.execute(
                select(Stock).where(Stock.ticker == ticker.upper())
            ).scalar_one_or_none()
            if not stock:
                return {"error": f"Stock {ticker} not found"}

            quotes_count = sync_quotes(session, stock)
            indicators_ok = sync_indicators(session, stock)
            return {
                "ticker": ticker,
                "quotes_synced": quotes_count,
                "indicators_synced": indicators_ok,
            }
        else:
            return sync_all_stocks(session)

    except Exception as exc:
        session.rollback()
        logger.error("Sync failed: %s", exc, exc_info=True)
        raise self.retry(exc=exc)
    finally:
        session.close()


@app.task
def sync_all() -> dict:
    """Sync all registered stocks. Can be called periodically."""
    from src.services.stock_sync import sync_all_stocks

    session = SessionLocal()
    try:
        return sync_all_stocks(session)
    except Exception:
        session.rollback()
        logger.exception("Full sync failed")
        return {"error": "sync failed"}
    finally:
        session.close()
