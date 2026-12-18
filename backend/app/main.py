import json, os, time, uuid
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import Column, DateTime, String, Text, create_engine, select
from sqlalchemy.orm import declarative_base, sessionmaker

from .agents import run_studio
from .llm import mode

url = os.getenv("DATABASE_URL", "sqlite:///./foundry.db")
if url.startswith("postgres://"):
    url = url.replace("postgres://", "postgresql+psycopg2://", 1)
elif url.startswith("postgresql://"):
    url = url.replace("postgresql://", "postgresql+psycopg2://", 1)
engine = create_engine(url, pool_pre_ping=True,
                       connect_args={"check_same_thread": False} if url.startswith("sqlite") else {})
Session = sessionmaker(engine)
Base = declarative_base()


class Run(Base):
    __tablename__ = "runs"
    id = Column(String, primary_key=True)
    idea = Column(Text, nullable=False)
    status = Column(String, default="pending")
    verdict = Column(String, nullable=True)
    events = Column(Text, default="[]")
    created = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


Base.metadata.create_all(engine)

app = FastAPI(title="Foundry API", version="1.0.0")
origins = os.getenv("CORS_ORIGINS", "*").split(",")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])

HITS: dict[str, list[float]] = {}
LIMIT = int(os.getenv("RUNS_PER_HOUR", "8"))


class NewRun(BaseModel):
    idea: str = Field(min_length=8, max_length=400)


def sse(event: dict) -> str:
    return f"data: {json.dumps(event)}\n\n"


@app.api_route("/api/health", methods=["GET", "HEAD"])
def health():
    return {"ok": True, "mode": mode()}


@app.post("/api/runs")
def create_run(body: NewRun, request: Request):
    ip = request.client.host if request.client else "x"
    now = time.time()
    recent = [t for t in HITS.get(ip, []) if now - t < 3600]
    if len(recent) >= LIMIT:
        raise HTTPException(429, "Hourly limit reached. Try again later.")
    HITS[ip] = recent + [now]
    rid = uuid.uuid4().hex[:10]
    with Session() as s:
        s.add(Run(id=rid, idea=body.idea.strip()))
        s.commit()
    return {"id": rid}


@app.get("/api/runs")
def list_runs():
    with Session() as s:
        rows = s.scalars(select(Run).where(Run.status == "done").order_by(Run.created.desc()).limit(15)).all()
        return [{"id": r.id, "idea": r.idea, "verdict": r.verdict} for r in rows]


@app.get("/api/runs/{rid}/stream")
async def stream(rid: str):
    with Session() as s:
        run = s.get(Run, rid)
        if not run:
            raise HTTPException(404, "Run not found")
        idea, status, stored = run.idea, run.status, run.events

    async def gen():
        if status != "pending":
            for e in json.loads(stored):
                yield sse(e)
            return
        events = []
        async for e in run_studio(idea):
            events.append(e)
            yield sse(e)
        with Session() as s:
            r = s.get(Run, rid)
            r.events = json.dumps(events)
            r.status = "done" if events[-1]["type"] == "done" else "failed"
            r.verdict = events[-1].get("verdict")
            s.commit()

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
