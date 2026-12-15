"""Provider-agnostic LLM client. Falls back to None (=> demo mode) when no key."""
import os
import httpx

OPENAI_STYLE = {
    "groq": ("https://api.groq.com/openai/v1/chat/completions", "GROQ_API_KEY", "llama-3.3-70b-versatile"),
    "gemini": ("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "GEMINI_API_KEY", "gemini-2.0-flash"),
    "openrouter": ("https://openrouter.ai/api/v1/chat/completions", "OPENROUTER_API_KEY", "meta-llama/llama-3.3-70b-instruct:free"),
}


def provider() -> str:
    p = os.getenv("LLM_PROVIDER", "demo").lower()
    if p == "anthropic":
        return p if os.getenv("ANTHROPIC_API_KEY") else "demo"
    if p in OPENAI_STYLE:
        return p if os.getenv(OPENAI_STYLE[p][1]) else "demo"
    return "demo"


def mode() -> str:
    return "demo" if provider() == "demo" else "live"


async def complete(system: str, prompt: str, max_tokens: int = 600) -> str | None:
    p = provider()
    if p == "demo":
        return None
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            if p == "anthropic":
                r = await client.post(
                    "https://api.anthropic.com/v1/messages",
                    headers={"x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01"},
                    json={"model": os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5"), "max_tokens": max_tokens,
                          "system": system, "messages": [{"role": "user", "content": prompt}]})
                r.raise_for_status()
                return r.json()["content"][0]["text"]
            url, key_env, model = OPENAI_STYLE[p]
            r = await client.post(
                url, headers={"Authorization": f"Bearer {os.environ[key_env]}"},
                json={"model": os.getenv("LLM_MODEL", model), "max_tokens": max_tokens,
                      "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}]})
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]
    except Exception as exc:  # network/quota errors degrade gracefully to demo text
        print("LLM error:", exc)
        return None
