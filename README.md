<div align="center">

# Foundry

### Test a startup idea with a team of five AI agents, in about a minute.

[![CI](https://github.com/Muskan136/foundry/actions/workflows/ci.yml/badge.svg)](https://github.com/Muskan136/foundry/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14-000?logo=nextdotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

**[Open the live app](https://foundry-dun-seven.vercel.app)** · [Source code](https://github.com/Muskan136/foundry) · [Report a problem](https://github.com/Muskan136/foundry/issues)

</div>

---

## In one minute

You type a business idea, for example *"An app that turns a photo of my fridge into a weekly meal plan"*.

Foundry then runs a small team of AI agents. Each one has one job, and you watch them work live:

| Agent | Job | What you get |
|---|---|---|
| **Mira** | Market researcher | Who the customers are, who the rivals are, where to start |
| **Quill** | Financial analyst | A forecast built from 2,000 simulated futures |
| **Noor** | Brand designer | A product name, tagline and colours |
| **Dev** | Prototype engineer | A landing page you can click and download |
| **Rook** | Skeptical investor | The three biggest risks, then a stress test |

At the end you get a 7-slide pitch deck and a verdict: **Build it**, **Validate first** or **Rethink it**.

## Try it

1. Open the **[live app](https://foundry-dun-seven.vercel.app)**.
2. Click an example idea, or type your own.
3. Press **Convene the studio** and watch the agents.
4. Open the **Financials** tab and drag the sliders. The forecast updates instantly.

> The first run can take about 30 seconds. The free server goes to sleep when nobody uses it, and the page shows a badge while it wakes up.

## Things you can do in the app

- Watch the agents work in real time, with a progress tracker
- Drag price, churn, growth and cost sliders and see the odds of profit change live
- Pin a scenario and compare it with a new one
- Preview the generated landing page on desktop and phone, then download it
- Flip through the pitch deck with arrow keys, or go fullscreen
- Press **Ctrl+K** (or **Cmd+K** on Mac) to search every action
- Switch between dark and light themes
- Copy a share link, export a report, or reopen any past session
- Works on phones

## How one session works

```mermaid
flowchart LR
  A[You type an idea] --> B[Mira researches]
  B --> C[Quill simulates finances]
  C --> D[Noor designs the brand]
  D --> E[Dev builds a prototype]
  E --> F[Rook attacks the idea]
  F --> G[Pitch deck and verdict]
```

Every step is sent to your screen the moment it finishes, so you never wait for the whole thing.

**How the forecast works.** Quill picks realistic numbers (price, churn, growth, cost to win a customer). The app then plays out the next 36 months 2,000 times with a little randomness each time. The result is a range of outcomes, not a single guess, and the share of runs that end profitable becomes the verdict.

## What is under the hood

```mermaid
flowchart LR
  UI[Website: Next.js on Vercel] -- start a session --> API[Server: FastAPI on Render]
  API -- streams results live --> UI
  API --> AI[(AI model: Groq Llama 3.3)]
  API --> DB[(Database: PostgreSQL on Neon)]
```

| Part | Technology | Why |
|---|---|---|
| Website | Next.js 14, React, plain CSS | Fast, no heavy UI libraries, works on phones |
| Server | Python 3.12, FastAPI | Simple, fast, great for streaming |
| Forecast | NumPy | Runs thousands of simulations in milliseconds |
| AI | Groq (Llama 3.3). Can be swapped for Gemini, Anthropic or OpenRouter | Free tier, very fast |
| Database | PostgreSQL (SQLite when running locally) | Stores sessions so they can be replayed and shared |
| Quality | Pytest tests, GitHub Actions on every push | Catches breakage automatically |
| Hosting | Vercel, Render, Neon, all free tiers | Costs nothing |

## Skills this project shows

- **AI engineering:** several agents working together, a provider-independent AI client, safe fallbacks when the AI fails or returns bad data
- **Data science:** Monte Carlo simulation, percentile charts, sensitivity analysis
- **Backend:** REST API, live streaming with Server-Sent Events, database storage, rate limiting
- **Frontend:** accessible and responsive UI, hand-drawn SVG charts, dark mode, command palette, animations that respect "reduce motion"
- **DevOps:** Docker, automated tests and builds, three free cloud services connected together

## Run it on your computer

You need Python 3.12 and Node.js 20.

```bash
# 1. Start the server
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload          # runs on http://localhost:8000

# 2. In a second terminal, start the website
cd frontend
npm install
npm run dev                            # open http://localhost:3000
```

**Demo mode vs live mode.** With no API key the app still works: the agent text is pre-written templates, but the financial simulation is real. For real AI answers, get a free key at [console.groq.com](https://console.groq.com) and start the server like this:

```bash
LLM_PROVIDER=groq GROQ_API_KEY=your_key_here uvicorn app.main:app --reload
```

Prefer Docker? Run `docker compose up --build`.

## Put your own copy online (free)

1. **Database:** create a free project on [Neon](https://neon.tech) and copy the connection string.
2. **Server:** on [Render](https://render.com) choose New, then Blueprint, and pick your fork. Python 3.12 is set in `render.yaml`. Add `DATABASE_URL` and `GROQ_API_KEY`.
3. **Website:** on [Vercel](https://vercel.com) import the repo, set Root Directory to `frontend`, and add `NEXT_PUBLIC_API_URL` set to your Render address (no trailing slash).

## Where things are

```
foundry/
├── backend/
│   ├── app/main.py        the API: starts sessions, streams results, saves history
│   ├── app/agents.py      the five agents and the order they work in
│   ├── app/finance.py     the 2,000-run forecast
│   ├── app/llm.py         talks to the AI provider
│   └── tests/             automated tests
├── frontend/app/
│   ├── page.js            the whole interface
│   └── globals.css        styling and themes
├── .github/workflows/     tests and build run on every push
├── docker-compose.yml     run everything with one command
└── render.yaml            server settings for Render
```

## API

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/health` | Tells you if the server is up and whether it is in live or demo mode |
| `POST` | `/api/runs` | Starts a session from `{ "idea": "..." }` |
| `GET` | `/api/runs/{id}/stream` | Streams the session live, or replays it if finished |
| `GET` | `/api/runs` | Lists recent sessions |

## Troubleshooting

| Problem | Fix |
|---|---|
| Badge says "Waking server" for a long time | Free servers sleep. Wait up to 30 seconds. |
| Badge says "Demo mode" | No AI key is set. Add `GROQ_API_KEY` and set `LLM_PROVIDER=groq`. |
| "Lost connection to the studio" | The server is asleep or `NEXT_PUBLIC_API_URL` is wrong. Open `<your server>/api/health` first. |
| Render build fails on `psycopg2` | Make sure Python 3.12 is used (`PYTHON_VERSION=3.12.7`). |

## Tests

```bash
cd backend && pytest
```

Checks that the forecast behaves sensibly and that a full session streams correctly and can be replayed.

## Honest limits

- The forecast is a scenario model, not a prediction. Its answers are only as good as the assumptions, which is why every one can be changed with the sliders.
- There are no user accounts yet. Sessions are stored by link, so please do not enter confidential ideas.
- In demo mode the agent text is templated.

## Roadmap

- [ ] User accounts and saved workspaces
- [ ] PDF export of the pitch deck
- [ ] Agents that read uploaded market reports
- [ ] Agents working in parallel

## Author

Built by [Muskan](https://github.com/Muskan136). A star on the repo is always appreciated.

MIT License
