<div align="center">

# Foundry

**A studio of five AI agents that pressure-test your startup idea.**

[![CI](https://github.com/Muskan136/foundry/actions/workflows/ci.yml/badge.svg)](https://github.com/Muskan136/foundry/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14-000?logo=nextdotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

### [Live demo](https://foundry-dun-seven.vercel.app) · [Source code](https://github.com/Muskan136/foundry) · [Report an issue](https://github.com/Muskan136/foundry/issues)

</div>

---

## What it is

Describe a startup idea in one sentence. Five specialised AI agents then work on it in a live "boardroom", streamed to your screen:

| Agent | Role | Output |
|---|---|---|
| **Mira** | Market researcher | Market snapshot, competitors, go-to-market wedge |
| **Quill** | Financial analyst | Monte Carlo forecast of 2,000 simulated futures over 36 months |
| **Noor** | Brand designer | Product name, tagline, colour palette |
| **Dev** | Prototype engineer | A working, downloadable landing page |
| **Rook** | Skeptical investor | Three sharpest risks, then a cross-examination with a churn stress test |

The session ends with a 7-slide pitch deck and a **Build it / Validate first / Rethink it** verdict.

## Features

- **Live multi-agent boardroom** with real-time streaming (Server-Sent Events), typing animation and a stage tracker
- **Interactive what-if simulator:** drag price, churn, growth and acquisition-cost sliders and a 600-path Monte Carlo reruns in your browser instantly
- **Financial fan chart and profit gauge** drawn with hand-built SVG, no chart library
- **Prototype preview** in a sandboxed iframe with Desktop and Phone views and one-click HTML download
- **Interactive pitch deck** in the generated brand colours, with keyboard navigation and fullscreen
- **Command palette (Ctrl+K)**, dark and light themes, shareable session links and Markdown report export
- **Session history:** every run is stored and can be replayed instantly
- **Resilient by design:** works without an API key (demo mode), degrades gracefully if the LLM fails, per-IP rate limiting

## Skills demonstrated

| Area | What is in this repo |
|---|---|
| **AI / LLM engineering** | Multi-agent orchestration, provider-agnostic client (Groq, Gemini, Anthropic, OpenRouter), structured JSON extraction with validation and fallbacks |
| **Data science** | Vectorised NumPy Monte Carlo, percentile fan charts, break-even and funding-risk distributions, churn sensitivity analysis |
| **Backend** | FastAPI, SSE streaming, SQLAlchemy ORM, PostgreSQL / SQLite, rate limiting, replayable sessions |
| **Frontend** | Next.js 14 (App Router), zero UI dependencies, accessible and responsive, theming, command palette |
| **DevOps** | Docker, docker-compose, GitHub Actions CI, Render blueprint, Vercel deploy |
| **Testing** | Pytest: simulation invariants and a full end-to-end streamed run with replay |

## Architecture

```mermaid
flowchart LR
  UI[Next.js UI on Vercel] -- POST /api/runs --> API[FastAPI on Render]
  UI -- SSE stream --> API
  API --> O[Orchestrator]
  O --> M[Mira: research] --> Q[Quill: Monte Carlo] --> N[Noor: brand] --> D[Dev: prototype] --> R[Rook: critique] --> P[Pitch deck]
  O --> LLM[(Groq / Gemini / Anthropic)]
  API --> DB[(PostgreSQL on Neon)]
```

## Tech stack

**Frontend:** Next.js 14, React 18, CSS variables, SVG · **Backend:** Python 3.12, FastAPI, SQLAlchemy, NumPy, httpx · **Data:** PostgreSQL (Neon), SQLite for local development · **AI:** Groq (Llama 3.3 70B) by default, swappable · **Infra:** Vercel, Render, Docker, GitHub Actions

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Status and current mode (`live` or `demo`) |
| `POST` | `/api/runs` | Create a session from `{ "idea": "..." }` |
| `GET` | `/api/runs/{id}/stream` | Stream the session as Server-Sent Events (replays if finished) |
| `GET` | `/api/runs` | Recent completed sessions |

## Run locally

```bash
# backend
cd backend && pip install -r requirements.txt
uvicorn app.main:app --reload            # http://localhost:8000

# frontend (new terminal)
cd frontend && npm install && npm run dev   # http://localhost:3000
```

With no API key the app runs in **demo mode**: agent text is templated, but the financial simulation is real. For live agents, get a free key at [console.groq.com](https://console.groq.com) and run:

```bash
LLM_PROVIDER=groq GROQ_API_KEY=your_key uvicorn app.main:app --reload
```

Or run everything with Docker: `docker compose up --build`

## Deployment

1. **Database:** free PostgreSQL on [Neon](https://neon.tech). Copy the connection string.
2. **API:** [Render](https://render.com) → New → Blueprint → select this repo (`render.yaml` is included). Set `DATABASE_URL` and `GROQ_API_KEY`.
3. **Web:** [Vercel](https://vercel.com) → import this repo, set Root Directory to `frontend`, add `NEXT_PUBLIC_API_URL` pointing at the Render URL.

Note: Render's free tier sleeps when idle, so the first request after a pause can take about 30 seconds. The UI shows a badge while the server wakes.

## Project structure

```
foundry/
├── backend/
│   ├── app/
│   │   ├── main.py        # API, SSE streaming, persistence, rate limiting
│   │   ├── agents.py      # multi-agent orchestration
│   │   ├── finance.py     # Monte Carlo simulation (NumPy)
│   │   └── llm.py         # provider-agnostic LLM client
│   └── tests/             # pytest suite
├── frontend/app/          # Next.js UI (page.js, globals.css)
├── .github/workflows/     # CI: backend tests + frontend build
├── docker-compose.yml
└── render.yaml
```

## Tests

```bash
cd backend && pytest
```

## Roadmap

- [ ] User accounts and saved workspaces
- [ ] PDF pitch-deck export
- [ ] RAG over uploaded market reports
- [ ] Parallel agent execution
- [ ] City Pulse: urban intelligence module

## Author

Built by [Muskan](https://github.com/Muskan136). If you find this useful, a star on the repo is appreciated.

## License

MIT
