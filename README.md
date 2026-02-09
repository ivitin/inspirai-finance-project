# InspirAI — AI-Powered Investment Assistant

<div align="center">

![InspirAI](https://img.shields.io/badge/InspirAI-Investment%20Assistant-blue?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-3.12-green?style=flat-square&logo=python)
![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-teal?style=flat-square&logo=fastapi)
![Claude](https://img.shields.io/badge/Claude-Sonnet%204-orange?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)

**Assistente de investimentos com IA dual-agent, análise fundamentalista e dados de mercado em tempo real.**

[Features](#-features) • [Arquitetura](#-arquitetura) • [Instalação](#-instalação) • [Screenshots](#-screenshots) • [API](#-api-endpoints)

</div>

---

## 🎯 Sobre o Projeto

InspirAI é uma plataforma completa de análise de investimentos que combina **dois agentes de IA** (Groq + Claude) para fornecer insights inteligentes sobre ações brasileiras (B3) e americanas (NYSE/Nasdaq).

### Destaques

- 🤖 **Sistema Dual-Agent**: Groq coleta dados em tempo real, Claude analisa e recomenda
- 🔍 **Web Search em Tempo Real**: O agente pode buscar notícias e dados na web
- 📊 **Análise Fundamentalista**: Score automatizado baseado em P/L, P/VP, DY, ROE, margem e dívida
- 💰 **Fórmula Bazin/Barsi**: Cálculo de preço teto para investidores de dividendos
- 📈 **Simulador de Investimento**: Compare cenários de compra na mínima, média e máxima
- 🎨 **UI Moderna**: Dashboard responsivo com Next.js 16 + Tailwind CSS + shadcn/ui

---

## ✨ Features

### Análise de Ações
- Cotações em tempo real via yfinance
- 6 indicadores fundamentalistas (P/L, P/VP, DY, ROE, Margem Líquida, Dívida/PL)
- Recomendação automatizada: **Compra**, **Venda** ou **Aguardar**
- Níveis de suporte e resistência
- Valor justo estimado (Graham/Lynch)

### Preço Teto Bazin/Barsi
- Cálculo automático do preço máximo baseado em dividendos
- Visualização gráfica da zona de preço (Barato/Justo/Caro)
- DPA (Dividendo por Ação) e Payout Ratio

### Chat com IA
- **Groq Agent**: Coleta dados em tempo real (cotações, notícias)
- **Claude Agent**: Análise estratégica com 4 ferramentas:
  - `analisar_fundamentos` — Análise completa de uma ação
  - `comparar_acoes` — Comparação lado a lado
  - `calcular_posicao` — Cálculo de position sizing
  - `web_search` — Busca na web em tempo real

### Portfolio & Watchlist
- Múltiplas carteiras com tracking de P&L
- Registro de trades (compra/venda)
- Watchlists personalizadas
- Performance vs benchmark

### Analytics Dashboard
- Visão geral do mercado
- Top gainers e losers do dia
- Breakdown por setor
- Simulação de estratégia

---

## 🏗 Arquitetura

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND                                │
│              Next.js 16 + React 19 + Tailwind CSS              │
│                      + shadcn/ui + Recharts                     │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTP/REST
┌───────────────────────────▼─────────────────────────────────────┐
│                      BACKEND (FastAPI)                          │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    API Endpoints                          │  │
│  │  /api/stocks • /api/chat • /api/portfolios • /api/analytics│  │
│  └──────────────────────────────────────────────────────────┘  │
│                              │                                  │
│  ┌───────────────────────────▼──────────────────────────────┐  │
│  │                  AI DUAL-AGENT SYSTEM                     │  │
│  │  ┌─────────────────┐      ┌─────────────────────────┐   │  │
│  │  │   GROQ AGENT    │ ───► │     CLAUDE AGENT        │   │  │
│  │  │ (Field Agent)   │      │  (Strategic Advisor)    │   │  │
│  │  │                 │      │                         │   │  │
│  │  │ • Live quotes   │      │ • Fundamental analysis  │   │  │
│  │  │ • Market news   │      │ • Stock comparison      │   │  │
│  │  │ • Data briefing │      │ • Position sizing       │   │  │
│  │  │                 │      │ • Web search            │   │  │
│  │  └─────────────────┘      └─────────────────────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              │                                  │
│  ┌───────────────────────────▼──────────────────────────────┐  │
│  │                    SERVICES                               │  │
│  │  • Stock Analysis (Bazin/Barsi) • Market Data (yfinance) │  │
│  │  • News Service • Portfolio Service • Screener           │  │
│  └──────────────────────────────────────────────────────────┘  │
└───────────────────────────┬─────────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│                       DATA LAYER                                │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐   │
│  │  PostgreSQL    │  │     Redis      │  │    Celery      │   │
│  │  (Primary DB)  │  │    (Cache)     │  │   (Workers)    │   │
│  └────────────────┘  └────────────────┘  └────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠 Tech Stack

| Camada | Tecnologia |
|--------|------------|
| **Frontend** | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts |
| **Backend** | FastAPI, Python 3.12, Pydantic v2, SQLAlchemy 2.0 (async) |
| **Database** | PostgreSQL 16 (asyncpg) |
| **Cache/Queue** | Redis, Celery |
| **AI - Field Agent** | Groq API (Llama 3.3 70B Versatile) |
| **AI - Strategic Agent** | Anthropic Claude (Sonnet 4) |
| **Market Data** | yfinance (Yahoo Finance) |
| **Infra** | Docker Compose |

---

## 📦 Instalação

### Pré-requisitos

- Docker & Docker Compose
- Chave da API Groq ([console.groq.com](https://console.groq.com))
- Chave da API Anthropic ([console.anthropic.com](https://console.anthropic.com))

### Setup Rápido

```bash
# 1. Clone o repositório
git clone https://github.com/seu-usuario/inspirai.git
cd inspirai

# 2. Configure as variáveis de ambiente
cp .env.example .env
# Edite .env e adicione:
#   GROQ_API_KEY=sua-chave-groq
#   ANTHROPIC_API_KEY=sua-chave-anthropic

# 3. Suba os containers
docker compose up -d

# 4. Acesse a aplicação
# Frontend: http://localhost:3000
# API Docs: http://localhost:8000/docs
```

### Desenvolvimento Local (sem Docker)

```bash
# Backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn src.main:app --reload

# Frontend (em outro terminal)
cd frontend
npm install
npm run dev
```

---

## 📸 Screenshots

### Dashboard de Análise
> Página de análise de ações com recomendação, sinais fundamentalistas e preço teto Bazin.

### Chat com IA
> Converse com o assistente que usa dois agentes para coletar dados e analisar.

### Simulador de Investimento
> Compare cenários de compra na mínima, média e máxima do último ano.

### Analytics
> Visão geral do mercado com heatmap setorial e simulação de estratégia.

---

## 🔌 API Endpoints

### Stocks
| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/api/stocks` | Listar ações cadastradas |
| `POST` | `/api/stocks` | Cadastrar nova ação |
| `GET` | `/api/stocks/{ticker}` | Detalhes da ação |
| `GET` | `/api/stocks/{ticker}/analysis` | Análise fundamentalista |
| `GET` | `/api/stocks/{ticker}/history` | Histórico de preços |
| `GET` | `/api/stocks/{ticker}/news` | Notícias recentes |
| `POST` | `/api/stocks/sync` | Sincronizar dados de mercado |

### Chat
| Método | Rota | Descrição |
|--------|------|-----------|
| `POST` | `/api/chat` | Enviar mensagem para IA |
| `GET` | `/api/chat/conversations` | Listar conversas |
| `GET` | `/api/chat/conversations/{id}` | Histórico da conversa |

### Portfolio
| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/api/portfolios` | Listar carteiras |
| `POST` | `/api/portfolios` | Criar carteira |
| `POST` | `/api/portfolios/{id}/trades` | Registrar trade |

### Analytics
| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/api/analytics` | Dashboard completo |

### Screener
| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/api/screener` | Filtrar ações por indicadores |

---

## 🧠 Como Funciona o Sistema Dual-Agent

```
Usuário: "Analise PETR4 para mim"
                │
                ▼
┌───────────────────────────────────┐
│         GROQ AGENT                │
│    (Llama 3.3 70B Versatile)      │
│                                   │
│  1. Busca cotação atual PETR4     │
│  2. Coleta indicadores            │
│  3. Busca notícias recentes       │
│  4. Gera briefing estruturado     │
└───────────────┬───────────────────┘
                │ JSON Briefing
                ▼
┌───────────────────────────────────┐
│        CLAUDE AGENT               │
│      (Sonnet 4)                   │
│                                   │
│  1. Recebe briefing do Groq       │
│  2. Executa analisar_fundamentos  │
│  3. (Opcional) web_search         │
│  4. Gera análise estratégica      │
│  5. Retorna recomendação          │
└───────────────┬───────────────────┘
                │
                ▼
      Resposta para o usuário
```

---

## 📊 Fórmula Bazin/Barsi

O InspirAI calcula automaticamente o **Preço Teto** usando a metodologia popularizada por Décio Bazin e Luiz Barsi:

```
Preço Teto = DPA / Taxa Mínima Aceitável

Onde:
  DPA = Dividendo por Ação (últimos 12 meses)
  Taxa = 6% (padrão Bazin)
```

**Zonas de Preço:**
- 🟢 **Abaixo**: Preço atual < Preço Teto × 0.9 → Oportunidade de compra
- 🟡 **Justo**: Preço atual ≈ Preço Teto → Próximo do limite
- 🔴 **Acima**: Preço atual > Preço Teto × 1.1 → Acima do teto

---

## 🗂 Estrutura do Projeto

```
inspirai/
├── src/                        # Backend (Python/FastAPI)
│   ├── api/                    # Endpoints REST
│   │   ├── stocks.py
│   │   ├── chat.py
│   │   ├── portfolio.py
│   │   ├── watchlist.py
│   │   ├── screener.py
│   │   └── analytics.py
│   ├── models/                 # SQLAlchemy models
│   ├── schemas/                # Pydantic schemas
│   ├── services/               # Business logic
│   │   ├── groq_agent.py       # Field agent (Groq/Llama)
│   │   ├── claude_agent.py     # Strategic agent (Claude)
│   │   ├── ai_chat.py          # Orchestrator
│   │   ├── stock_analysis.py   # Fundamental analysis
│   │   ├── market_data.py      # yfinance integration
│   │   └── news.py             # News service
│   ├── config.py               # Settings (pydantic-settings)
│   ├── database.py             # Async SQLAlchemy
│   ├── main.py                 # FastAPI app
│   └── worker.py               # Celery tasks
│
├── frontend/                   # Frontend (Next.js)
│   ├── src/app/                # App Router pages
│   │   ├── page.tsx            # Home/Dashboard
│   │   ├── stocks/[ticker]/    # Stock detail
│   │   ├── chat/               # AI Chat
│   │   ├── portfolio/          # Portfolio management
│   │   ├── screener/           # Stock screener
│   │   └── analytics/          # Analytics dashboard
│   ├── src/components/         # UI components
│   └── src/lib/                # API client + utilities
│
├── docker-compose.yml          # Container orchestration
├── Dockerfile                  # Backend image
├── pyproject.toml              # Python dependencies
└── .env.example                # Environment template
```

---

## 🚀 Roadmap

- [x] Sistema dual-agent (Groq + Claude)
- [x] Análise fundamentalista automatizada
- [x] Preço teto Bazin/Barsi
- [x] Simulador de investimento
- [x] Web search em tempo real
- [x] Dashboard de analytics
- [ ] Simulador de dividendos ("Quanto investir para R$X/mês")
- [ ] Comparador visual de ações
- [ ] Heatmap de mercado
- [ ] Calendário de dividendos
- [ ] Autenticação de usuários
- [ ] App mobile (React Native)

---

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

---

## 👤 Autor

**Victor**

- LinkedIn: [Seu perfil]
- GitHub: [@seu-usuario]

---

<div align="center">

**Desenvolvido com ❤️ usando Claude Code + Anthropic API**

*Este projeto foi desenvolvido como demonstração prática dos conhecimentos adquiridos no curso Anthropic Academy.*

</div>
