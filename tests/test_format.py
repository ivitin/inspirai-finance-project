"""Tests for format utilities — basic sanity checks on models and schemas."""

import uuid
from datetime import datetime

from src.models.stock import Stock
from src.models.portfolio import Portfolio, Position
from src.models.chat import ChatConversation, ChatMessage
from src.models.watchlist import Watchlist, WatchlistItem


def test_stock_model_fields():
    """Stock model should have expected fields."""
    s = Stock(ticker="AAPL", name="Apple Inc.", market="US", currency="USD")
    assert s.ticker == "AAPL"
    assert s.market == "US"


def test_portfolio_model_fields():
    p = Portfolio(name="Minha Carteira")
    assert p.name == "Minha Carteira"


def test_position_with_values():
    pos = Position(
        portfolio_id=uuid.uuid4(),
        stock_id=uuid.uuid4(),
        quantity=100,
        avg_price=25.50,
        currency="BRL",
    )
    assert pos.quantity == 100
    assert pos.avg_price == 25.50
    assert pos.currency == "BRL"


def test_chat_conversation_with_title():
    c = ChatConversation(title="Análise PETR4")
    assert c.title == "Análise PETR4"


def test_chat_message_fields():
    m = ChatMessage(
        conversation_id=uuid.uuid4(),
        role="user",
        content="Hello",
    )
    assert m.role == "user"
    assert m.content == "Hello"


def test_watchlist_model():
    wl = Watchlist(name="Tech Stocks")
    assert wl.name == "Tech Stocks"
