import os
os.environ["DEMO_DELAY"] = "0"
os.environ["DATABASE_URL"] = "sqlite:///./test.db"
import json
from fastapi.testclient import TestClient
from app.main import app
from app.finance import simulate, DEFAULTS


def test_simulation_is_sane():
    r = simulate(DEFAULTS)
    assert all(a <= b <= c for a, b, c in zip(r["p10"], r["p50"], r["p90"]))
    assert 0 <= r["prob_profitable"] <= 1 and len(r["months"]) == 36


def test_end_to_end_run():
    c = TestClient(app)
    rid = c.post("/api/runs", json={"idea": "An AI tool that plans meals from fridge photos"}).json()["id"]
    body = c.get(f"/api/runs/{rid}/stream").text
    events = [json.loads(l[6:]) for l in body.split("\n\n") if l.startswith("data: ")]
    kinds = {e.get("kind") for e in events if e["type"] == "artifact"}
    assert {"market", "financials", "brand", "prototype", "pitch"} <= kinds
    assert events[-1]["type"] == "done"
    assert c.get(f"/api/runs/{rid}/stream").text.count("data:") == len(events)  # replay
    assert any(r["id"] == rid for r in c.get("/api/runs").json())


def test_health_accepts_head_for_uptime_monitors():
    c = TestClient(app)
    assert c.get("/api/health").status_code == 200
    assert c.head("/api/health").status_code == 200
