"""Multi-agent orchestration: research -> model -> design -> build -> cross-examine -> pitch."""
import asyncio, hashlib, json, os, re
from .llm import complete, mode
from .finance import DEFAULTS, clamp, simulate

DELAY = float(os.getenv("DEMO_DELAY", "0.9"))

AGENTS = {
    "researcher": {"name": "Mira", "role": "Market researcher", "color": "#0F7B7D"},
    "analyst": {"name": "Quill", "role": "Financial analyst", "color": "#B7791F"},
    "designer": {"name": "Noor", "role": "Brand and UX designer", "color": "#B83280"},
    "engineer": {"name": "Dev", "role": "Prototype engineer", "color": "#4338CA"},
    "skeptic": {"name": "Rook", "role": "Skeptical investor", "color": "#B42318"},
}
SYS = {
    "researcher": "You are Mira, a sharp market researcher. Be concrete and specific. Short paragraphs and '- ' bullets. No filler.",
    "analyst": "You are Quill, a startup financial analyst. Output exactly what is asked, nothing else.",
    "designer": "You are Noor, a brand and UX designer. Output exactly what is asked, nothing else.",
    "engineer": "You are Dev, a front-end engineer. Output exactly what is asked, nothing else.",
    "skeptic": "You are Rook, a blunt but fair investor. Find the sharpest real risks. No pleasantries.",
}


def _seed(idea: str) -> int:
    return int(hashlib.sha256(idea.encode()).hexdigest()[:8], 16)


def _json(text):
    m = re.search(r"\{.*\}", text or "", re.S)
    try:
        return json.loads(m.group(0)) if m else None
    except Exception:
        return None


async def ask(agent, prompt, fallback, max_tokens=600):
    text = await complete(SYS[agent], prompt, max_tokens)
    if text:
        return text.strip()
    await asyncio.sleep(DELAY)
    return fallback


def msg(agent, text, phase):
    return {"type": "message", "agent": agent, "phase": phase, "content": text}


def thinking(agent):
    return {"type": "thinking", "agent": agent}


def art(kind, data):
    return {"type": "artifact", "kind": kind, "data": data}


def money(v):
    return f"${v/1000:.1f}k" if v >= 1000 else f"${v:.0f}"


def prototype_template(b):
    bg, ink, accent, soft = b["colors"]
    return f"""<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>*{{box-sizing:border-box}}body{{margin:0;font-family:system-ui,sans-serif;background:{bg};color:{ink}}}
nav,section{{max-width:960px;margin:auto;padding:24px}}nav{{display:flex;justify-content:space-between;font-weight:700}}
h1{{font-size:clamp(32px,6vw,56px);line-height:1.05;margin:40px 0 12px}}p{{max-width:560px;line-height:1.5}}
.btn{{background:{accent};color:#fff;border:0;padding:12px 20px;border-radius:8px;font-size:16px;cursor:pointer}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}}
.card{{background:{soft};padding:20px;border-radius:12px}}input{{padding:12px;border:1px solid #0003;border-radius:8px;font-size:16px;margin-right:8px}}</style></head>
<body><nav><span>{b['name']}</span><span>Pricing</span></nav>
<section><h1>{b['tagline']}</h1><p>Join the early-access list and be first to try {b['name']}.</p>
<form onsubmit="event.preventDefault();this.innerHTML='<b>Thanks, you are on the list.</b>'"><input type="email" placeholder="you@email.com" required><button class="btn">Get early access</button></form></section>
<section class="grid"><div class="card"><h3>Fast to start</h3><p>Set up in minutes, no training.</p></div>
<div class="card"><h3>Built around one job</h3><p>Does one thing and does it well.</p></div>
<div class="card"><h3>Priced fairly</h3><p>Free tier, then simple monthly plans.</p></div></section></body></html>"""


PALETTES = [["#F4F7FB", "#0B1F3A", "#2563EB", "#DCE7F7"], ["#FBF6F3", "#2B1B17", "#C2410C", "#F6E3D8"],
            ["#F3F8F5", "#0F2A1E", "#15803D", "#DCEFE3"], ["#F8F5FC", "#1E1338", "#7C3AED", "#E9E0F8"]]


async def run_studio(idea: str):
    s = _seed(idea)
    try:
        yield {"type": "start", "agents": AGENTS, "mode": mode(), "idea": idea}

        # 1. Research
        yield thinking("researcher")
        text = await ask("researcher",
            f"Startup idea: {idea}\nWrite a market snapshot: target users, market shape, 2-3 named kinds of competitors, "
            "the wedge to win first, and distribution. Max 180 words.",
            f"**Market snapshot for:** {idea}\n- Target users: early adopters who feel this pain weekly and already pay for partial workarounds.\n"
            "- Market shape: crowded at the top, thin in the niche. Win by narrowing to one workflow.\n"
            "- Competitors: broad suites from incumbents, plus spreadsheets and manual processes (the real rival).\n"
            "- Wedge: ship the single task users repeat most, then expand outward.\n"
            "- Distribution: communities, founder-led outreach, and a free tier that produces a shareable result.")
        yield msg("researcher", text, "Research")
        yield art("market", {"text": text})

        # 2. Financial model (real Monte Carlo)
        yield thinking("analyst")
        fb = {"price": [19, 29, 49, 99][s % 4], "growth": 0.04 + ((s >> 3) % 5) * 0.01,
              "churn": 0.03 + ((s >> 6) % 4) * 0.01, "cac": 40 + (s % 5) * 20}
        raw = await complete(SYS["analyst"],
            f"Startup idea: {idea}\nReturn ONLY JSON with realistic numbers: "
            '{"price": monthly price USD, "growth": monthly organic growth 0-0.15, "churn": monthly churn 0.01-0.2, '
            '"cac": cost to acquire a customer USD, "base_new": new customers per month at start}', 250)
        if not raw:
            await asyncio.sleep(DELAY)
        a = clamp({**DEFAULTS, **fb, **(_json(raw) or {})})
        sim = simulate(a, seed=s % 100000)
        alt = simulate({**a, "churn": a["churn"] + 0.02}, seed=s % 100000)
        verdict = ("Build it" if sim["prob_profitable"] >= 0.6 else
                   "Validate first" if sim["prob_profitable"] >= 0.35 else "Rethink it")
        sim["verdict"] = verdict
        be = f"month {sim['median_breakeven']}" if sim["median_breakeven"] else "not within 36 months"
        yield msg("analyst",
            f"I ran {sim['runs']:,} Monte Carlo simulations over 36 months at ${a['price']:.0f}/mo with "
            f"{a['growth']*100:.0f}% monthly growth and {a['churn']*100:.0f}% churn. Median MRR at month 36 is "
            f"{money(sim['mrr_final_p50'])}, and {sim['prob_profitable']*100:.0f}% of paths are profitable by then. "
            f"Median break-even: {be}. Funding needed to survive the dip: {money(sim['funding_p50'])} median, "
            f"{money(sim['funding_p90'])} at the 90th percentile.", "Model")
        yield art("financials", sim)

        # 3. Brand
        yield thinking("designer")
        words = re.findall(r"[A-Za-z]{4,}", idea)
        base = (words[0] if words else "Nova").capitalize()[:8]
        brand_fb = {"name": base + ["ly", "ify", "hub", "base"][s % 4],
                    "tagline": "Do the one thing that matters, faster.", "colors": PALETTES[s % 4]}
        raw = await complete(SYS["designer"],
            f"Startup idea: {idea}\nReturn ONLY JSON: " '{"name": short brand name, "tagline": under 8 words, '
            '"colors": [background, ink, accent, soft] as 4 hex codes with strong text contrast}', 200)
        if not raw:
            await asyncio.sleep(DELAY)
        j = _json(raw) or {}
        cols = j.get("colors")
        ok = isinstance(cols, list) and len(cols) == 4 and all(re.fullmatch(r"#[0-9a-fA-F]{6}", str(c)) for c in cols)
        brand = {"name": str(j.get("name") or brand_fb["name"])[:24],
                 "tagline": str(j.get("tagline") or brand_fb["tagline"])[:80],
                 "colors": cols if ok else brand_fb["colors"]}
        yield msg("designer", f"Name: {brand['name']}. Tagline: \"{brand['tagline']}\". Palette is set for high contrast "
                  "and a single accent used only for actions.", "Brand")
        yield art("brand", brand)

        # 4. Prototype
        yield thinking("engineer")
        html = await complete(SYS["engineer"],
            f"Build a single-file HTML landing page for {brand['name']}: {idea}. Tagline: {brand['tagline']}. "
            f"Colors bg/ink/accent/soft: {brand['colors']}. Hero, 3 features, pricing, email signup that shows a thank-you "
            "message on submit. Inline CSS/JS only, no external resources, responsive. Return ONLY the HTML.", 2200)
        if html:
            html = re.sub(r"^```(?:html)?|```$", "", html.strip(), flags=re.M).strip()
        if not html or "<html" not in html.lower():
            await asyncio.sleep(DELAY)
            html = prototype_template(brand)
        yield msg("engineer", "Prototype is live in the Prototype tab: responsive landing page with a working signup flow. "
                  "It runs sandboxed, so you can click through it safely.", "Build")
        yield art("prototype", {"html": html})

        # 5. Cross-examination
        yield thinking("skeptic")
        risks = await ask("skeptic",
            f"Startup: {idea}. Market notes: {text[:400]}. Model: {sim['prob_profitable']*100:.0f}% profitable, churn {a['churn']*100:.0f}%.\n"
            "List the three sharpest risks as a numbered list, one sentence each.",
            "1. Customers may like the idea but not switch from their current workaround.\n"
            "2. Acquisition cost usually rises once early adopters are exhausted.\n"
            "3. A larger incumbent can copy the wedge feature within a quarter.")
        yield msg("skeptic", risks, "Cross-examination")

        yield thinking("analyst")
        d = (alt["prob_profitable"] - sim["prob_profitable"]) * 100
        await asyncio.sleep(0 if mode() == "live" else DELAY)
        yield msg("analyst", f"Fair points. I stress-tested churn: adding 2 points moves the chance of profit from "
                  f"{sim['prob_profitable']*100:.0f}% to {alt['prob_profitable']*100:.0f}% ({d:+.0f} pts). Retention is the "
                  "variable to validate first.", "Cross-examination")

        yield thinking("researcher")
        reply = await ask("researcher",
            f"The investor raised these risks for '{idea}':\n{risks}\nReply in 2 sentences with a concrete mitigation.",
            "Mitigation: run a 20-customer paid pilot before building more, and lock in switching value through data import "
            "and integrations, which also slows copycats.")
        yield msg("researcher", reply, "Cross-examination")

        # 6. Pitch
        summary = text.split("\n")[0][:160]
        slides = [
            {"title": "Problem", "body": summary},
            {"title": "Solution", "body": f"{brand['name']}: {brand['tagline']}"},
            {"title": "Market", "body": "\n".join(l for l in text.split("\n")[1:4] if l.strip())},
            {"title": "Business model", "body": f"${a['price']:.0f}/month per customer, {a['cogs']*100:.0f}% COGS, CAC ${a['cac']:.0f}."},
            {"title": "Traction target", "body": f"{money(sim['mrr_final_p50'])} MRR by month 36 (median), break-even {be}."},
            {"title": "Risks and plan", "body": risks[:300]},
            {"title": "The ask", "body": f"{money(sim['funding_p90'])} covers the 90th-percentile cash dip."},
        ]
        yield art("pitch", {"slides": slides})
        yield {"type": "done", "verdict": verdict}
    except Exception as exc:
        yield {"type": "error", "message": f"Studio run failed: {exc}"}
