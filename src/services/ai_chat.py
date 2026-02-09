"""AI Chat service — dual-agent orchestration (Groq + Claude).

Pipeline:
  1. Groq Agent (field) → gathers live quotes, news, market data
  2. Claude Agent (strategy) → analyzes data, provides strategic guidance

Falls back to Groq-only mode if Claude API key is not configured.
"""

import logging

from groq import Groq

from src.config import settings
from src.services.groq_agent import run_groq_agent
from src.services.claude_agent import run_claude_agent

logger = logging.getLogger(__name__)


def chat(
    messages: list[dict],
    user_message: str,
) -> str:
    """
    Send a chat message through the dual-agent pipeline.

    1. Groq agent collects live market data and news (fast, tool-calling)
    2. Claude agent analyzes the briefing and produces strategic response

    Falls back to Groq-only if ANTHROPIC_API_KEY is not set.
    """
    # --- Step 1: Groq Agent gathers market intelligence ---
    logger.info("Step 1: Running Groq field agent...")
    market_briefing = run_groq_agent(user_message, messages)
    logger.info("Groq briefing collected (%d chars)", len(market_briefing))

    # --- Step 2: Claude Agent produces strategic analysis ---
    if settings.anthropic_api_key:
        logger.info("Step 2: Running Claude strategic agent...")
        response = run_claude_agent(user_message, market_briefing, messages)
        logger.info("Claude response generated (%d chars)", len(response))
        return response
    else:
        # Fallback: Groq-only mode (original behavior)
        logger.warning("No ANTHROPIC_API_KEY — falling back to Groq-only mode")
        return _groq_fallback(messages, user_message, market_briefing)


def _groq_fallback(
    messages: list[dict],
    user_message: str,
    market_briefing: str,
) -> str:
    """Groq-only fallback when Claude is not available."""
    client = Groq(api_key=settings.groq_api_key)

    system_prompt = """Você é o InspirAI, um assistente de investimentos inteligente e educativo.

Suas capacidades:
- Responder perguntas sobre ações brasileiras (B3) e americanas (NYSE/Nasdaq)
- Explicar indicadores fundamentalistas (P/E, P/VP, DY, ROE, etc.)
- Analisar dados de empresas quando disponíveis
- Ajudar a entender estratégias de investimento

Regras importantes:
- Sempre responda em português brasileiro (PT-BR)
- Quando tiver dados de mercado disponíveis, use-os na análise
- Cite indicadores com seus valores quando disponíveis
- Seja objetivo e conciso"""

    groq_messages = [{"role": "system", "content": system_prompt}]
    for msg in messages[-20:]:
        groq_messages.append({"role": msg["role"], "content": msg["content"]})

    enriched = f"{user_message}\n\n[DADOS DE MERCADO]\n{market_briefing}"
    groq_messages.append({"role": "user", "content": enriched})

    try:
        response = client.chat.completions.create(
            model=settings.groq_model,
            messages=groq_messages,
            temperature=0.7,
            max_tokens=2000,
        )
        return response.choices[0].message.content
    except Exception:
        logger.exception("Groq fallback failed")
        return "Desculpe, houve um erro ao processar sua mensagem. Tente novamente."


def generate_title(message: str) -> str:
    """Generate a short conversation title from the first message."""
    client = Groq(api_key=settings.groq_api_key)
    try:
        response = client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {
                    "role": "system",
                    "content": "Gere um título curto (máximo 5 palavras) em PT-BR para uma conversa sobre investimentos que começa com a mensagem do usuário. Responda APENAS o título, sem aspas.",
                },
                {"role": "user", "content": message},
            ],
            temperature=0.5,
            max_tokens=30,
        )
        return response.choices[0].message.content.strip()[:100]
    except Exception:
        return "Nova conversa"
