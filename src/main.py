"""
InspirAI — AI-Powered Investment Assistant

A full-stack application for intelligent stock analysis combining:
- Dual AI Agent System (Groq + Claude) with web search capabilities
- Fundamental analysis with Bazin/Barsi fair price calculation
- Portfolio management and tracking
- Real-time market data from BR (B3) and US (NYSE/Nasdaq) markets

Author: Victor
License: MIT
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.api.stocks import router as stocks_router
from src.api.screener import router as screener_router
from src.api.portfolio import router as portfolio_router
from src.api.watchlist import router as watchlist_router
from src.api.chat import router as chat_router
from src.api.analytics import router as analytics_router

app = FastAPI(
    title="InspirAI — Investment Assistant",
    description="AI-powered stock screening, portfolio tracking and investment chat for BR & US markets",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(stocks_router)
app.include_router(screener_router)
app.include_router(portfolio_router)
app.include_router(watchlist_router)
app.include_router(chat_router)
app.include_router(analytics_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
