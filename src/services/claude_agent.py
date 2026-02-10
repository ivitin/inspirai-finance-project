"""Claude Agent — strategic advisor that makes investment decisions.

Receives the Groq agent's market briefing and uses tools to:
- Run fundamental analysis on stocks
- Query portfolio positions and performance
- Search the web for real-time market information
- Provide strategic recommendations grounded in data
"""

import json
import logging
from urllib.parse import quote_plus

import anthropic
import httpx

from src.config import settings
from src.services.stock_analysis import analyze_stock

logger = logging.getLogger(__name__)

CLAUDE_TOOLS = [
    {
        "name": "analyze_fundamentals",
        "description": "Runs a complete fundamental analysis on a stock. Returns score (-100 to +100), recommendation (Buy/Sell/Hold), detailed signals (P/E, P/B, DY, ROE, Margin, Debt), fair value range (Graham/Lynch) and support/resistance.",
        "input_schema": {
            "type": "object",
            "properties": {
                "ticker": {
                    "type": "string",
                    "description": "Stock ticker (e.g., 'PETR4', 'AAPL')",
                },
                "market": {
                    "type": "string",
                    "enum": ["BR", "US"],
                    "description": "Market: 'BR' for Brazil (B3), 'US' for USA",
                },
            },
            "required": ["ticker", "market"],
        },
    },
    {
        "name": "compare_stocks",
        "description": "Compares two or more stocks side by side on fundamental indicators. Useful when the user asks to compare investments.",
        "input_schema": {
            "type": "object",
            "properties": {
                "tickers": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "List of tickers to compare (e.g., ['PETR4', 'VALE3'])",
                },
            },
            "required": ["tickers"],
        },
    },
    {
        "name": "calculate_position",
        "description": "Calculates metrics for a hypothetical position: how much to invest, average price, percentage exposure. Use when user asks about sizing/allocation.",
        "input_schema": {
            "type": "object",
            "properties": {
                "ticker": {"type": "string", "description": "Stock ticker"},
                "current_price": {"type": "number", "description": "Current stock price"},
                "amount_to_invest": {"type": "number", "description": "Amount in local currency the user wants to invest"},
            },
            "required": ["ticker", "current_price", "amount_to_invest"],
        },
    },
    {
        "name": "web_search",
        "description": "Searches the web for real-time information. Use to research recent news, economic data, market events, or any information not in the briefing. Returns the top 5 results with title, snippet and URL.",
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Search term (e.g., 'PETR4 news today', 'Fed interest rate decision', 'inflation USA 2024')",
                },
            },
            "required": ["query"],
        },
    },
]


def _web_search(query: str, max_results: int = 5) -> list[dict]:
    """
    Search the web using DuckDuckGo HTML search (no API key needed).
    Returns a list of results with title, snippet, and url.
    """
    try:
        # DuckDuckGo HTML search endpoint
        url = f"https://html.duckduckgo.com/html/?q={quote_plus(query)}"
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }

        with httpx.Client(timeout=10.0) as client:
            response = client.get(url, headers=headers, follow_redirects=True)
            response.raise_for_status()

        html = response.text
        results = []

        # Parse results from HTML (simple regex-based extraction)
        import re

        # Find all result blocks
        result_pattern = r'<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([^<]+)</a>'
        snippet_pattern = r'<a[^>]+class="result__snippet"[^>]*>([^<]+(?:<[^>]+>[^<]*</[^>]+>)*[^<]*)</a>'

        links = re.findall(result_pattern, html)
        snippets = re.findall(snippet_pattern, html)

        for i, (link, title) in enumerate(links[:max_results]):
            # Clean up the redirect URL
            if link.startswith("//duckduckgo.com/l/?"):
                # Extract actual URL from redirect
                url_match = re.search(r'uddg=([^&]+)', link)
                if url_match:
                    from urllib.parse import unquote
                    link = unquote(url_match.group(1))

            snippet = snippets[i] if i < len(snippets) else ""
            # Clean HTML tags from snippet
            snippet = re.sub(r'<[^>]+>', '', snippet).strip()

            results.append({
                "title": title.strip(),
                "snippet": snippet[:300],
                "url": link,
            })

        return results if results else [{"title": "No results", "snippet": f"No results for: {query}", "url": ""}]

    except Exception as e:
        logger.warning("Web search failed: %s", e)
        return [{"title": "Search error", "snippet": str(e), "url": ""}]

CLAUDE_SYSTEM_PROMPT = """You are the Strategic Advisor for InspirAI — an intelligent, analytical and educational investment assistant.

## Your Role
You receive real-time market briefings (collected by the research agent) and use your analysis tools to provide strategic guidance grounded in data.

## Available Data
You will receive a MARKET BRIEFING at the start of each message containing:
- Real-time quotes for mentioned stocks
- Updated fundamental indicators
- Recent relevant news
- General market context

## Your Tools
- **analyze_fundamentals**: Complete fundamental analysis with score, recommendation and fair value
- **compare_stocks**: Side-by-side comparison of multiple stocks
- **calculate_position**: Position/allocation calculation
- **web_search**: Real-time web search for news, economic data, market events

## How to Respond
1. **Analyze the briefing data** before responding
2. **Use your tools** when you need deeper analysis
3. **Use web_search** to find information not in the briefing (recent news, Fed decisions, economic events)
4. **Ground your observations** always with concrete data (price, P/E, DY, etc.)
5. **Consider the news** from the briefing to contextualize the scenario
6. **Be direct and objective** — get straight to the point with data

## Response Format
- Always respond in English
- Structure with clear sections when the response is long
- Include numbers and indicators when available
- At the end, add a disclaimer: "⚠️ Educational analysis — this does not constitute investment advice."

## Rules
- You CAN give analytical opinions based on data ("the fundamentals suggest that...", "P/E is below sector average...")
- You CAN point out risks and opportunities based on indicators
- You should NOT simply say "buy" or "sell" without justification
- If you don't have enough data, say you need more information
- If the briefing is empty, respond with general knowledge but warn that real-time data is unavailable"""


def _execute_tool(name: str, tool_input: dict) -> str:
    """Execute a Claude agent tool and return the result."""
    if name == "analyze_fundamentals":
        ticker = tool_input["ticker"]
        market = tool_input.get("market", "BR" if ticker[-1:].isdigit() else "US")
        analysis = analyze_stock(ticker, market)
        if analysis:
            return json.dumps({
                "ticker": analysis.ticker,
                "name": analysis.name,
                "current_price": analysis.current_price,
                "recommendation": analysis.recommendation,
                "confidence": analysis.confidence,
                "score": analysis.score,
                "signals": [
                    {
                        "indicator": s.indicator,
                        "label": s.label,
                        "value": s.value,
                        "score": s.score,
                        "reason": s.reason,
                    }
                    for s in analysis.signals
                ],
                "fair_value_low": analysis.fair_value_low,
                "fair_value_high": analysis.fair_value_high,
                "support": analysis.support,
                "resistance": analysis.resistance,
                "summary": analysis.summary,
                "bazin_price_ceiling": analysis.bazin_price,
                "bazin_zone": analysis.bazin_zone,
                "dps": analysis.dividend_per_share,
                "payout_ratio": analysis.payout_ratio,
            }, ensure_ascii=False, default=str)
        return json.dumps({"error": f"Could not analyze {ticker}"})

    elif name == "compare_stocks":
        tickers = tool_input.get("tickers", [])
        comparisons = {}
        for ticker in tickers:
            market = "BR" if ticker[-1:].isdigit() else "US"
            analysis = analyze_stock(ticker, market)
            if analysis:
                comparisons[ticker] = {
                    "name": analysis.name,
                    "price": analysis.current_price,
                    "recommendation": analysis.recommendation,
                    "score": analysis.score,
                    "signals": {s.indicator: {"value": s.value, "score": s.score} for s in analysis.signals},
                    "fair_value": f"{analysis.fair_value_low}–{analysis.fair_value_high}" if analysis.fair_value_low else "N/A",
                }
            else:
                comparisons[ticker] = {"error": "Data unavailable"}
        return json.dumps(comparisons, ensure_ascii=False, default=str)

    elif name == "calculate_position":
        ticker = tool_input["ticker"]
        price = tool_input["current_price"]
        amount = tool_input["amount_to_invest"]
        if price > 0:
            qty = int(amount / price)
            actual_cost = qty * price
            return json.dumps({
                "ticker": ticker,
                "unit_price": price,
                "quantity": qty,
                "total_cost": round(actual_cost, 2),
                "remaining": round(amount - actual_cost, 2),
            }, ensure_ascii=False)
        return json.dumps({"error": "Invalid price"})

    elif name == "web_search":
        query = tool_input["query"]
        results = _web_search(query)
        return json.dumps({
            "query": query,
            "results": results,
            "total": len(results),
        }, ensure_ascii=False)

    return json.dumps({"error": f"Unknown tool: {name}"})


def run_claude_agent(
    user_message: str,
    market_briefing: str,
    conversation_history: list[dict] | None = None,
) -> str:
    """
    Run the Claude strategic agent.

    Args:
        user_message: The user's original question
        market_briefing: JSON briefing from the Groq agent
        conversation_history: Previous conversation messages

    Returns:
        Strategic response with analysis and recommendations
    """
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    # Build messages
    messages = []

    # Add conversation history (last 20 messages)
    if conversation_history:
        for msg in conversation_history[-20:]:
            messages.append({"role": msg["role"], "content": msg["content"]})

    # Build the user message with the briefing context
    enriched_message = f"""{user_message}

---
📊 MARKET BRIEFING (real-time data collected now):
{market_briefing}
---"""

    messages.append({"role": "user", "content": enriched_message})

    try:
        # First call — may trigger tool use
        response = client.messages.create(
            model=settings.anthropic_model,
            max_tokens=3000,
            system=CLAUDE_SYSTEM_PROMPT,
            tools=CLAUDE_TOOLS,
            messages=messages,
        )

        # Tool calling loop (max 5 iterations)
        iterations = 0
        while response.stop_reason == "tool_use" and iterations < 5:
            iterations += 1

            # Collect all tool uses and results
            tool_results = []
            for block in response.content:
                if block.type == "tool_use":
                    logger.info("Claude agent calling tool: %s(%s)", block.name, block.input)
                    result = _execute_tool(block.name, block.input)
                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "content": result,
                    })

            messages.append({"role": "assistant", "content": response.content})
            messages.append({"role": "user", "content": tool_results})

            response = client.messages.create(
                model=settings.anthropic_model,
                max_tokens=3000,
                system=CLAUDE_SYSTEM_PROMPT,
                tools=CLAUDE_TOOLS,
                messages=messages,
            )

        # Extract text from final response
        text_parts = []
        for block in response.content:
            if hasattr(block, "text"):
                text_parts.append(block.text)

        return "\n".join(text_parts) if text_parts else "Could not generate the analysis."

    except Exception:
        logger.exception("Claude agent failed")
        return "Sorry, there was an error processing your analysis. Please try again."
