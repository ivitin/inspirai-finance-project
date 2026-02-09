"""Tests for AI chat service — ticker extraction."""

from src.services.ai_chat import _extract_tickers


def test_extract_tickers_basic():
    tickers = _extract_tickers("O que acha de PETR4 e VALE3?")
    assert "PETR4" in tickers
    assert "VALE3" in tickers


def test_extract_tickers_us():
    tickers = _extract_tickers("Compare AAPL MSFT GOOGL")
    assert "AAPL" in tickers
    assert "MSFT" in tickers
    assert "GOOGL" in tickers


def test_extract_tickers_no_match():
    tickers = _extract_tickers("O que é P/L?")
    # P/L should not be extracted as a ticker
    assert len(tickers) == 0 or "P" not in tickers


def test_extract_tickers_limit():
    # Should return max 5
    tickers = _extract_tickers("AAPL MSFT GOOGL AMZN META TSLA NVDA")
    assert len(tickers) <= 5


def test_extract_tickers_with_punctuation():
    tickers = _extract_tickers("Veja PETR4, ITUB4 e BBDC4.")
    assert "PETR4" in tickers
    assert "ITUB4" in tickers
    assert "BBDC4" in tickers
