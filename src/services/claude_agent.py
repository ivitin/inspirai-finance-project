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
        "name": "analisar_fundamentos",
        "description": "Executa análise fundamentalista completa de uma ação. Retorna score (-100 a +100), recomendação (Compra/Venda/Aguardar), sinais detalhados (P/L, P/VP, DY, ROE, Margem, Dívida), faixa de valor justo (Graham/Lynch) e suporte/resistência.",
        "input_schema": {
            "type": "object",
            "properties": {
                "ticker": {
                    "type": "string",
                    "description": "Ticker da ação (ex: 'PETR4', 'AAPL')",
                },
                "market": {
                    "type": "string",
                    "enum": ["BR", "US"],
                    "description": "Mercado: 'BR' para Brasil (B3), 'US' para EUA",
                },
            },
            "required": ["ticker", "market"],
        },
    },
    {
        "name": "comparar_acoes",
        "description": "Compara duas ou mais ações lado a lado nos indicadores fundamentalistas. Útil quando o usuário pede para comparar investimentos.",
        "input_schema": {
            "type": "object",
            "properties": {
                "tickers": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Lista de tickers para comparar (ex: ['PETR4', 'VALE3'])",
                },
            },
            "required": ["tickers"],
        },
    },
    {
        "name": "calcular_posicao",
        "description": "Calcula métricas de uma posição hipotética: quanto investir, preço médio, exposição percentual. Use quando o usuário perguntar sobre sizing/alocação.",
        "input_schema": {
            "type": "object",
            "properties": {
                "ticker": {"type": "string", "description": "Ticker da ação"},
                "preco_atual": {"type": "number", "description": "Preço atual da ação"},
                "valor_investir": {"type": "number", "description": "Valor em reais/dólares que o usuário quer investir"},
            },
            "required": ["ticker", "preco_atual", "valor_investir"],
        },
    },
    {
        "name": "web_search",
        "description": "Busca informações na web em tempo real. Use para pesquisar notícias recentes, dados econômicos, eventos de mercado, ou qualquer informação que não esteja no briefing. Retorna os 5 primeiros resultados com título, snippet e URL.",
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Termo de busca (ex: 'PETR4 notícias hoje', 'Selic decisão COPOM', 'inflação Brasil 2024')",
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

        return results if results else [{"title": "Sem resultados", "snippet": f"Nenhum resultado para: {query}", "url": ""}]

    except Exception as e:
        logger.warning("Web search failed: %s", e)
        return [{"title": "Erro na busca", "snippet": str(e), "url": ""}]

CLAUDE_SYSTEM_PROMPT = """Você é o Consultor Estratégico do InspirAI — um assistente de investimentos inteligente, analítico e educativo.

## Seu Papel
Você recebe briefings de mercado em tempo real (coletados pelo agente de pesquisa) e usa suas ferramentas de análise para fornecer orientações estratégicas fundamentadas em dados.

## Dados Disponíveis
Você receberá um BRIEFING DE MERCADO no início de cada mensagem contendo:
- Cotações em tempo real das ações mencionadas
- Indicadores fundamentalistas atualizados
- Notícias recentes relevantes
- Contexto geral do mercado

## Suas Ferramentas
- **analisar_fundamentos**: Análise fundamentalista completa com score, recomendação e valor justo
- **comparar_acoes**: Comparação lado a lado de múltiplas ações
- **calcular_posicao**: Cálculo de posição/alocação
- **web_search**: Busca na web em tempo real para notícias, dados econômicos, eventos de mercado

## Como Responder
1. **Analise os dados do briefing** antes de responder
2. **Use suas ferramentas** quando precisar de análise mais profunda
3. **Use web_search** para buscar informações que não estão no briefing (notícias recentes, decisões do COPOM, eventos econômicos)
4. **Fundamente suas observações** sempre com dados concretos (preço, P/L, DY, etc.)
5. **Considere as notícias** do briefing para contextualizar o cenário
6. **Seja direto e objetivo** — vá direto ao ponto com dados

## Formato de Resposta
- Use PT-BR sempre
- Estruture com seções claras quando a resposta for longa
- Inclua números e indicadores quando disponíveis
- No final, adicione um disclaimer: "⚠️ Análise educacional — não constitui recomendação de investimento."

## Regras
- Você PODE dar opiniões analíticas baseadas em dados ("os fundamentos sugerem que...", "o P/L está abaixo da média do setor...")
- Você PODE apontar riscos e oportunidades com base nos indicadores
- Você NÃO deve dizer simplesmente "compre" ou "venda" sem fundamentação
- Se não tiver dados suficientes, diga que precisa de mais informações
- Se o briefing estiver vazio, responda com o conhecimento geral mas avise que os dados em tempo real estão indisponíveis"""


def _execute_tool(name: str, tool_input: dict) -> str:
    """Execute a Claude agent tool and return the result."""
    if name == "analisar_fundamentos":
        ticker = tool_input["ticker"]
        market = tool_input.get("market", "BR" if ticker[-1:].isdigit() else "US")
        analysis = analyze_stock(ticker, market)
        if analysis:
            return json.dumps({
                "ticker": analysis.ticker,
                "nome": analysis.name,
                "preco_atual": analysis.current_price,
                "recomendacao": analysis.recommendation,
                "confianca": analysis.confidence,
                "score": analysis.score,
                "sinais": [
                    {
                        "indicador": s.indicator,
                        "label": s.label,
                        "valor": s.value,
                        "score": s.score,
                        "razao": s.reason,
                    }
                    for s in analysis.signals
                ],
                "valor_justo_min": analysis.fair_value_low,
                "valor_justo_max": analysis.fair_value_high,
                "suporte": analysis.support,
                "resistencia": analysis.resistance,
                "resumo": analysis.summary,
                "preco_teto_bazin": analysis.bazin_price,
                "zona_bazin": analysis.bazin_zone,
                "dpa": analysis.dividend_per_share,
                "payout_ratio": analysis.payout_ratio,
            }, ensure_ascii=False, default=str)
        return json.dumps({"erro": f"Não foi possível analisar {ticker}"})

    elif name == "comparar_acoes":
        tickers = tool_input.get("tickers", [])
        comparisons = {}
        for ticker in tickers:
            market = "BR" if ticker[-1:].isdigit() else "US"
            analysis = analyze_stock(ticker, market)
            if analysis:
                comparisons[ticker] = {
                    "nome": analysis.name,
                    "preco": analysis.current_price,
                    "recomendacao": analysis.recommendation,
                    "score": analysis.score,
                    "sinais": {s.indicator: {"valor": s.value, "score": s.score} for s in analysis.signals},
                    "valor_justo": f"{analysis.fair_value_low}–{analysis.fair_value_high}" if analysis.fair_value_low else "N/A",
                }
            else:
                comparisons[ticker] = {"erro": "Dados indisponíveis"}
        return json.dumps(comparisons, ensure_ascii=False, default=str)

    elif name == "calcular_posicao":
        ticker = tool_input["ticker"]
        preco = tool_input["preco_atual"]
        valor = tool_input["valor_investir"]
        if preco > 0:
            qtd = int(valor / preco)
            custo_real = qtd * preco
            return json.dumps({
                "ticker": ticker,
                "preco_unitario": preco,
                "quantidade": qtd,
                "custo_total": round(custo_real, 2),
                "troco": round(valor - custo_real, 2),
            }, ensure_ascii=False)
        return json.dumps({"erro": "Preço inválido"})

    elif name == "web_search":
        query = tool_input["query"]
        results = _web_search(query)
        return json.dumps({
            "query": query,
            "resultados": results,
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
📊 BRIEFING DE MERCADO (dados em tempo real coletados agora):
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

        return "\n".join(text_parts) if text_parts else "Não foi possível gerar a análise."

    except Exception:
        logger.exception("Claude agent failed")
        return "Desculpe, houve um erro ao processar sua análise. Tente novamente."
