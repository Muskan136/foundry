# Foundry: a studio of AI agents for your startup idea

Describe a startup idea. Five specialised agents research it, simulate its finances, brand it, build a clickable prototype, then cross-examine it, all streamed live into a boardroom UI.

## What it demonstrates
- **Multi-agent orchestration:** sequential pipeline with shared context, a debate round, graceful degradation
- **Data science:** vectorised NumPy Monte Carlo (2,000 paths x 36 months), percentile fan chart, break-even and funding-risk distributions, churn sensitivity analysis
- **LLM engineering:** provider-agnostic client (Groq, Gemini, Anthropic, OpenRouter), JSON-mode extraction with validation and fallbacks, demo mode with no key
- **Backend:** FastAPI, Server-Sent Events streaming, SQLAlchemy (SQLite locally, PostgreSQL in prod), per-IP rate limiting, replayable sessions
- **Frontend:** Next.js 14, zero UI dependencies, hand-built SVG charts, sandboxed iframe previews, accessible and responsive
- **DevOps:** Docker, docker-compose, GitHub Actions CI, Render blueprint

## Architecture
```mermaid
flowchart LR
  UI[Next.js UI] -- POST /api/runs --> API[FastAPI]
  UI -- SSE stream --> API
  API --> O[Orchestrator]
  O --> M[Mira: research] --> Q[Quill: Monte Carlo] --> N[Noor: brand] --> D[Dev: prototype] --> R[Rook: critique] --> P[Pitch]
  O --> LLM[(Groq / Gemini / Anthropic)]
  API --> DB[(PostgreSQL)]
```

## Run locally
```bash
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload
cd frontend && npm install && npm run dev      # http://localhost:3000
```
Without an API key it runs in **demo mode** (templated agent text, real simulation). For live agents:
`LLM_PROVIDER=groq GROQ_API_KEY=... uvicorn app.main:app` (free key at console.groq.com).

## Deploy free
1. **Database:** create a free Postgres at neon.tech and copy the connection string.
2. **API:** Render, New, Blueprint, pick this repo (uses `render.yaml`). Set `GROQ_API_KEY`, `DATABASE_URL`.
3. **Web:** Vercel, import repo, root directory `frontend`, env `NEXT_PUBLIC_API_URL=https://<your-render-url>`.
4. Set `CORS_ORIGINS` on Render to your Vercel URL.

## Tests
`cd backend && pytest`: simulation sanity and a full end-to-end streamed run with replay.

## Roadmap
Auth and saved workspaces, RAG over uploaded market reports, parallel agents, PDF pitch export, City Pulse module.
