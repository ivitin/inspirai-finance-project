"""Tests for screener service — filter field validation."""

from src.services.screener import FILTER_FIELDS


def test_filter_fields_exist():
    """Verify expected filter fields are registered."""
    expected = [
        "pe_ratio", "pb_ratio", "ps_ratio", "dividend_yield",
        "roe", "roa", "market_cap", "eps", "debt_to_equity",
    ]
    for field in expected:
        assert field in FILTER_FIELDS, f"Missing filter field: {field}"


def test_filter_fields_count():
    """There should be at least 10 filterable fields."""
    assert len(FILTER_FIELDS) >= 10
