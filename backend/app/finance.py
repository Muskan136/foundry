"""Monte Carlo startup financial model (vectorised NumPy)."""
import numpy as np

DEFAULTS = dict(price=29.0, start_customers=20.0, base_new=15.0,
                growth=0.06, churn=0.05, cac=60.0, cogs=0.2, fixed=6000.0)
BOUNDS = dict(price=(5, 500), start_customers=(0, 500), base_new=(1, 400),
              growth=(0.0, 0.25), churn=(0.01, 0.4), cac=(5, 2000),
              cogs=(0.0, 0.8), fixed=(500, 100000))


def clamp(a: dict | None) -> dict:
    out = dict(DEFAULTS)
    for k, (lo, hi) in BOUNDS.items():
        try:
            if a and k in a:
                out[k] = min(hi, max(lo, float(a[k])))
        except (TypeError, ValueError):
            pass
    return out


def simulate(a: dict, months: int = 36, n: int = 2000, seed: int = 7) -> dict:
    a = clamp(a)
    rng = np.random.default_rng(seed)
    cust = np.full(n, a["start_customers"], dtype=float)
    g = np.clip(rng.normal(a["growth"], a["growth"] * 0.5 + 1e-9, n), 0, None)
    c = np.clip(rng.normal(a["churn"], a["churn"] * 0.3, n), 0.005, 0.6)
    base = rng.lognormal(np.log(a["base_new"]), 0.35, n)
    cum = np.zeros(n)
    low = np.zeros(n)
    breakeven = np.full(n, np.nan)
    mrr, profit = [], np.zeros(n)
    for t in range(1, months + 1):
        new = cust * g + base
        cust = cust * (1 - c) + new
        rev = cust * a["price"]
        profit = rev - (a["fixed"] + a["cac"] * new + a["cogs"] * rev)
        cum += profit
        low = np.minimum(low, cum)
        breakeven[np.isnan(breakeven) & (profit > 0)] = t
        mrr.append(rev)
    m = np.array(mrr)
    p10, p50, p90 = np.percentile(m, [10, 50, 90], axis=1)
    need = -low
    be = breakeven[~np.isnan(breakeven)]
    return {
        "assumptions": a,
        "months": list(range(1, months + 1)),
        "p10": [round(float(v), 1) for v in p10],
        "p50": [round(float(v), 1) for v in p50],
        "p90": [round(float(v), 1) for v in p90],
        "prob_profitable": round(float((profit > 0).mean()), 3),
        "median_breakeven": int(np.median(be)) if len(be) else None,
        "mrr_final_p50": round(float(p50[-1]), 0),
        "funding_p50": round(float(np.percentile(need, 50)), 0),
        "funding_p90": round(float(np.percentile(need, 90)), 0),
        "runs": n,
    }
