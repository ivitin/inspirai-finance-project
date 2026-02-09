import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.services.screener import screen_stocks

router = APIRouter(prefix="/api/screener", tags=["screener"])


@router.get("")
async def screener(
    market: str | None = None,
    sector: str | None = None,
    filters: str | None = Query(
        default=None,
        description='JSON string of filters, e.g. {"pe_ratio":{"max":15},"dividend_yield":{"min":0.05}}',
    ),
    sort_by: str = "market_cap",
    sort_order: str = "desc",
    limit: int = Query(default=50, le=200),
    offset: int = 0,
    session: AsyncSession = Depends(get_session),
):
    parsed_filters = None
    if filters:
        try:
            parsed_filters = json.loads(filters)
        except json.JSONDecodeError:
            parsed_filters = None

    results = await screen_stocks(
        session,
        market=market,
        sector=sector,
        filters=parsed_filters,
        sort_by=sort_by,
        sort_order=sort_order,
        limit=limit,
        offset=offset,
    )
    return results
