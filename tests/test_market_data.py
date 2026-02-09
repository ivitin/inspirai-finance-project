"""Tests for market_data service — ticker normalization and data parsing."""

from src.services.market_data import _normalize_ticker


def test_normalize_ticker_br():
    assert _normalize_ticker("PETR4", "BR") == "PETR4.SA"
    assert _normalize_ticker("VALE3", "BR") == "VALE3.SA"


def test_normalize_ticker_br_already_suffixed():
    assert _normalize_ticker("PETR4.SA", "BR") == "PETR4.SA"


def test_normalize_ticker_us():
    assert _normalize_ticker("AAPL", "US") == "AAPL"
    assert _normalize_ticker("MSFT", "US") == "MSFT"
