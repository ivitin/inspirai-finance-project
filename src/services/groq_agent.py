"""Groq Agent — field agent that gathers live market data and news.

Uses Llama 3.3 70B with tool calling to:
- Fetch live stock quotes (via yfinance)
- Fetch latest news for mentioned tickers
- Produce a structured market briefing for the strategic agent (Claude)
"""

import json
import logging

from groq import Groq

from src.config import settings
from src.services.market_data import get_company_info, get_quote
from src.services.news import get_news

logger = logging.getLogger(__name__)

GROQ_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_live_quotes",
            "description": "Fetches real-time quotes for one or more stocks. Returns current price, change, volume and basic fundamental data.",
            "parameters": {
                "type": "object",
                "properties": {
                    "tickers": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "List of tickers (e.g., ['PETR4', 'VALE3', 'AAPL']). BR tickers end with a number, US tickers are letters only.",
                    }
                },
                "required": ["tickers"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_latest_news",
            "description": "Fetches the most recent news for a specific stock. Returns title, summary and source.",
            "parameters": {
                "type": "object",
                "properties": {
                    "ticker": {
                        "type": "string",
                        "description": "Stock ticker (e.g., 'PETR4', 'AAPL')",
                    }
                },
                "required": ["ticker"],
            },
        },
    },
]

GROQ_SYSTEM_PROMPT = """You are the Market Research Agent for InspirAI.

Your role: collect CURRENT market data using your tools and produce a structured briefing.

Instructions:
1. When receiving a user question about stocks/investments, ALWAYS use your tools to fetch updated data
2. Use get_live_quotes to fetch quotes for ALL mentioned stocks
3. Use get_latest_news to fetch news for the most relevant stocks in the query
4. After collecting data, produce a STRUCTURED BRIEFING in JSON with this format:

{
  "analyzed_tickers": ["PETR4", "VALE3"],
  "quotes": {
    "PETR4": {"price": 36.84, "change_pct": -2.44, "volume": 28812600, "market_cap": "495B", "sector": "Energy"},
    ...
  },
  "indicators": {
    "PETR4": {"pe": 6.57, "pb": 1.12, "dy_pct": 12.28, "roe_pct": 19.02, "net_margin_pct": 15.77},
    ...
  },
  "news": [
    {"ticker": "PETR4", "title": "...", "summary": "...", "source": "..."},
    ...
  ],
  "market_context": "Brief summary of the current scenario based on collected data"
}

Rules:
- ALWAYS use tools before responding — never make up data
- Fetch quotes for ALL tickers mentioned by the user
- Fetch news for at least the main ticker in the conversation
- If the user doesn't mention specific tickers, identify which ones to fetch from context
- The briefing should be ONLY the JSON, no additional text
- Percentage values should be in decimal format (19.02, not 0.1902)"""


def _execute_tool(name: str, arguments: dict) -> str:
    """Execute a Groq agent tool and return the result as a string."""
    if name == "get_live_quotes":
        tickers = arguments.get("tickers", [])
        results = {}
        for ticker in tickers:
            market = "BR" if ticker[-1:].isdigit() else "US"
            quote = get_quote(ticker, market)
            info = get_company_info(ticker, market)
            if quote or info:
                entry = {}
                if quote:
                    entry["price"] = quote.get("close", 0)
                    entry["open"] = quote.get("open", 0)
                    entry["high"] = quote.get("high", 0)
                    entry["low"] = quote.get("low", 0)
                    entry["volume"] = quote.get("volume", 0)
                    entry["market_cap"] = quote.get("market_cap", 0)
                if info:
                    entry["name"] = info.get("name", ticker)
                    entry["sector"] = info.get("sector", "N/A")
                    entry["industry"] = info.get("industry", "N/A")
                    entry["pe_ratio"] = info.get("pe_ratio")
                    entry["pb_ratio"] = info.get("pb_ratio")
                    entry["dividend_yield"] = info.get("dividend_yield")
                    entry["roe"] = info.get("roe")
                    entry["roa"] = info.get("roa")
                    entry["net_margin"] = info.get("net_margin")
                    entry["ebitda_margin"] = info.get("ebitda_margin")
                    entry["debt_to_equity"] = info.get("debt_to_equity")
                    entry["current_ratio"] = info.get("current_ratio")
                    entry["eps"] = info.get("eps")
                    entry["revenue"] = info.get("revenue")
                    entry["net_income"] = info.get("net_income")
                results[ticker] = entry
            else:
                results[ticker] = {"error": f"Could not fetch data for {ticker}"}
        return json.dumps(results, ensure_ascii=False, default=str)

    elif name == "get_latest_news":
        ticker = arguments.get("ticker", "")
        market = "BR" if ticker[-1:].isdigit() else "US"
        news = get_news(ticker, market)
        # Limit to 5 most recent
        return json.dumps(news[:5], ensure_ascii=False, default=str)

    return json.dumps({"error": f"Unknown tool: {name}"})


def run_groq_agent(user_message: str, conversation_history: list[dict] | None = None) -> str:
    """
    Run the Groq field agent.

    Returns a structured JSON briefing with live market data and news.
    """
    client = Groq(api_key=settings.groq_api_key)

    messages = [{"role": "system", "content": GROQ_SYSTEM_PROMPT}]

    # Add recent history for context (last 6 messages to keep it light)
    if conversation_history:
        for msg in conversation_history[-6:]:
            messages.append({"role": msg["role"], "content": msg["content"]})

    messages.append({"role": "user", "content": user_message})

    try:
        # First call — may trigger tool use
        response = client.chat.completions.create(
            model=settings.groq_model,
            messages=messages,
            tools=GROQ_TOOLS,
            tool_choice="auto",
            temperature=0.3,
            max_tokens=2000,
        )

        msg = response.choices[0].message

        # Tool calling loop (max 5 iterations to prevent infinite loops)
        iterations = 0
        while msg.tool_calls and iterations < 5:
            iterations += 1
            messages.append(msg)

            for tool_call in msg.tool_calls:
                fn_name = tool_call.function.name
                fn_args = json.loads(tool_call.function.arguments)
                logger.info("Groq agent calling tool: %s(%s)", fn_name, fn_args)

                result = _execute_tool(fn_name, fn_args)
                messages.append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": result,
                })

            # Get next response
            response = client.chat.completions.create(
                model=settings.groq_model,
                messages=messages,
                tools=GROQ_TOOLS,
                tool_choice="auto",
                temperature=0.3,
                max_tokens=2000,
            )
            msg = response.choices[0].message

        return msg.content or "{}"

    except Exception:
        logger.exception("Groq agent failed")
        return json.dumps({
            "error": "Failed to collect market data",
            "analyzed_tickers": [],
            "quotes": {},
            "indicators": {},
            "news": [],
            "market_context": "Data unavailable at this time",
        })
