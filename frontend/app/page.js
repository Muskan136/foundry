'use client';
import { useEffect, useMemo, useRef, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const CREW = {
  researcher: { name: 'Mira', role: 'Market researcher', color: '#2DD4BF', stage: 'Research', art: 'market', blurb: 'Sizes the market, names the rivals and finds the wedge.' },
  analyst: { name: 'Quill', role: 'Financial analyst', color: '#F5B53D', stage: 'Model', art: 'financials', blurb: 'Simulates 2,000 possible futures for your revenue.' },
  designer: { name: 'Noor', role: 'Brand designer', color: '#F472B6', stage: 'Brand', art: 'brand', blurb: 'Names the product and sets its look.' },
  engineer: { name: 'Dev', role: 'Prototype engineer', color: '#8B9BFF', stage: 'Build', art: 'prototype', blurb: 'Ships a clickable landing page you can download.' },
  skeptic: { name: 'Rook', role: 'Skeptical investor', color: '#FB7185', stage: 'Debate', art: 'pitch', blurb: 'Attacks the idea so you hear the hard questions first.' },
};
const EXAMPLES = [
  ['Meal planner', 'An app that turns a photo of my fridge into a weekly meal plan'],
  ['Lab equipment rental', 'A marketplace for renting specialised lab equipment between universities'],
  ['Contract reviewer', "An AI tool that reviews freelancers' contracts before they sign"],
];
const TABS = [['market', 'Market'], ['financials', 'Financials'], ['brand', 'Brand'], ['prototype', 'Prototype'], ['pitch', 'Pitch']];
const money = (v) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${Math.round(v)}`);

/* ---------- in-browser Monte Carlo for the what-if sliders ---------- */
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function simulate(a, n = 600, months = 36) {
  const r = rng(7);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const mrr = Array.from({ length: months }, () => []);
  const need = [], be = [];
  let prof = 0;
  for (let i = 0; i < n; i++) {
    let c = a.start_customers, cum = 0, low = 0, first = 0, last = 0;
    const g = Math.max(0, a.growth + gauss() * a.growth * 0.5);
    const ch = Math.min(0.6, Math.max(0.005, a.churn + gauss() * a.churn * 0.3));
    const base = a.base_new * Math.exp(gauss() * 0.35);
    for (let t = 0; t < months; t++) {
      const nw = c * g + base; c = c * (1 - ch) + nw;
      const rev = c * a.price;
      last = rev - (a.fixed + a.cac * nw + a.cogs * rev);
      cum += last; low = Math.min(low, cum);
      if (!first && last > 0) first = t + 1;
      mrr[t].push(rev);
    }
    if (last > 0) prof++;
    need.push(-low); if (first) be.push(first);
  }
  const q = (arr, p) => { const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0; };
  return {
    p10: mrr.map((m) => q(m, 0.1)), p50: mrr.map((m) => q(m, 0.5)), p90: mrr.map((m) => q(m, 0.9)),
    prob: prof / n, final: q(mrr[months - 1], 0.5), funding: q(need, 0.5), breakeven: be.length ? q(be, 0.5) : null,
  };
}

/* ---------- small pieces ---------- */
function Typed({ text, animate }) {
  const [n, setN] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (!animate) { setN(text.length); return; }
    setN(0);
    const step = Math.max(2, Math.ceil(text.length / 90));
    const id = setInterval(() => setN((v) => { if (v + step >= text.length) { clearInterval(id); return text.length; } return v + step; }), 16);
    return () => clearInterval(id);
  }, [text, animate]);
  return <>{text.slice(0, n)}</>;
}
const Inline = ({ text }) => text.split(/(\*\*[^*]+\*\*)/).map((p, i) => (p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
function Prose({ text }) {
  const lines = text.split('\n').filter((l) => l.trim());
  return (
    <div className="prose">
      {lines.filter((l) => !/^[-•]\s/.test(l)).map((l, i) => <p key={i}><Inline text={l} /></p>)}
      <ul>{lines.filter((l) => /^[-•]\s/.test(l)).map((l, i) => <li key={i}><Inline text={l.replace(/^[-•]\s/, '')} /></li>)}</ul>
    </div>
  );
}
function Gauge({ value, tone }) {
  const C = 2 * Math.PI * 44;
  return (
    <svg viewBox="0 0 110 110" className="gauge" role="img" aria-label={`${Math.round(value * 100)} percent chance of profit`}>
      <circle cx="55" cy="55" r="44" fill="none" className="g-bg" strokeWidth="10" />
      <circle cx="55" cy="55" r="44" fill="none" stroke={tone} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${C * value} ${C}`} transform="rotate(-90 55 55)" style={{ transition: 'stroke-dasharray .35s' }} />
      <text x="55" y="61" textAnchor="middle" fontSize="24" fontWeight="700" className="g-tx" fontFamily="var(--font-display)">{Math.round(value * 100)}%</text>
    </svg>
  );
}
function FanChart({ d, ghost, color }) {
  const W = 600, H = 250, P = { l: 52, r: 12, t: 12, b: 28 };
  const max = Math.max(...d.p90, ...(ghost || []), 1), n = d.p50.length;
  const x = (i) => P.l + (i / (n - 1)) * (W - P.l - P.r), y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);
  const line = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = line(d.p90) + d.p10.map((_, i) => { const j = n - 1 - i; return `L${x(j).toFixed(1)},${y(d.p10[j]).toFixed(1)}`; }).join('') + 'Z';
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenue forecast, 10th to 90th percentile">
      {[0, 0.5, 1].map((f) => <g key={f}><line x1={P.l} x2={W - P.r} y1={y(max * f)} y2={y(max * f)} className="gl" /><text x={P.l - 6} y={y(max * f) + 4} fontSize="11" textAnchor="end" className="ax">{money(max * f)}</text></g>)}
      {[0, 11, 23, 35].map((i) => <text key={i} x={x(i)} y={H - 8} fontSize="11" textAnchor="middle" className="ax">M{i + 1}</text>)}
      <path d={area} fill={color} opacity=".2" style={{ transition: 'd .3s' }} />
      {ghost && <path d={line(ghost)} fill="none" stroke="currentColor" opacity=".6" strokeWidth="1.5" strokeDasharray="5 4" />}
      <path d={line(d.p50)} fill="none" stroke={color} strokeWidth="2.8" />
    </svg>
  );
}
const Slider = ({ label, v, min, max, step, fmt, onChange }) => (
  <label className="sl"><span>{label}<b>{fmt(v)}</b></span>
    <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => onChange(+e.target.value)} /></label>
);
function Financials({ d, color }) {
  const base = d.assumptions;
  const [a, setA] = useState(base);
  const [pin, setPin] = useState(null);
  const live = useMemo(() => simulate(a), [a]);
  const set = (k) => (v) => setA((p) => ({ ...p, [k]: v }));
  const changed = JSON.stringify(a) !== JSON.stringify(base);
  const verdict = live.prob >= 0.6 ? 'Build it' : live.prob >= 0.35 ? 'Validate first' : 'Rethink it';
  const tone = live.prob >= 0.6 ? '#2DD4BF' : live.prob >= 0.35 ? '#F5B53D' : '#FB7185';
  return (
    <div>
      <div className="fin-top">
        <Gauge value={live.prob} tone={tone} />
        <div><h3 style={{ color: tone, fontSize: 30 }}>{verdict}</h3>
          <p className="muted">chance of being profitable by month 36, across {live.p50.length > 0 && '600'} simulated futures</p></div>
      </div>
      <FanChart d={live} ghost={pin || (changed ? d.p50 : null)} color={color} />
      <p className="muted small">Line is the median monthly revenue and the band is the 10th to 90th percentile.{changed && ' Dashed line shows the original.'}</p>
      <div className="stats">
        <div className="stat"><b><Count v={live.final} f={money} /></b><span>median revenue, month 36</span></div>
        <div className="stat"><b><Count v={live.funding} f={money} /></b><span>median cash needed to survive</span></div>
        <div className="stat"><b>{live.breakeven ? `Month ${live.breakeven}` : 'None'}</b><span>median break-even</span></div>
      </div>
      <div className="whatif">
        <div className="row"><h3>What if…</h3><div className="acts"><button className="link" onClick={() => setPin(live.p50)}>Pin as baseline</button>{(changed || pin) && <button className="link" onClick={() => { setA(base); setPin(null); }}>Reset</button>}</div></div>
        <Slider label="Price per month" v={a.price} min={5} max={200} step={1} fmt={(v) => `$${v}`} onChange={set('price')} />
        <Slider label="Monthly churn" v={a.churn} min={0.01} max={0.3} step={0.005} fmt={(v) => `${(v * 100).toFixed(1)}%`} onChange={set('churn')} />
        <Slider label="Monthly growth" v={a.growth} min={0} max={0.2} step={0.005} fmt={(v) => `${(v * 100).toFixed(1)}%`} onChange={set('growth')} />
        <Slider label="Cost to win a customer" v={a.cac} min={10} max={500} step={5} fmt={(v) => `$${v}`} onChange={set('cac')} />
      </div>
    </div>
  );
}
function Prototype({ html }) {
  const [mobile, setMobile] = useState(false);
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'prototype.html'; a.click(); };
  return (
    <div>
      <div className="row"><div className="seg">
        <button aria-pressed={!mobile} onClick={() => setMobile(false)}>Desktop</button>
        <button aria-pressed={mobile} onClick={() => setMobile(true)}>Phone</button></div>
        <button className="link" onClick={download}>Download HTML</button></div>
      <div className="frame"><iframe title="Generated prototype" sandbox="allow-scripts" srcDoc={html} style={{ maxWidth: mobile ? 390 : '100%' }} /></div>
    </div>
  );
}


function Count({ v, f }) {
  const [x, setX] = useState(v);
  const from = useRef(v);
  useEffect(() => {
    const s0 = from.current, t0 = performance.now(); let id;
    const tick = (t) => { const p = Math.min(1, (t - t0) / 450), e = 1 - Math.pow(1 - p, 3); setX(s0 + (v - s0) * e); if (p < 1) id = requestAnimationFrame(tick); else from.current = v; };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [v]);
  return <>{f(x)}</>;
}
const REEL = [
  ['researcher', 'The niche is crowded at the top and thin below it. Win one workflow first.'],
  ['analyst', '2,000 simulations: 62% profitable by month 36. Churn is the number to watch.'],
  ['designer', 'Name chosen, palette set, one accent colour reserved for actions.'],
  ['engineer', 'Prototype shipped. The signup flow works on phone and desktop.'],
  ['skeptic', 'Risk one: people may not switch away from their spreadsheets.'],
];
function Reel() {
  const [n, setN] = useState(1);
  useEffect(() => { const id = setInterval(() => setN((v) => (v >= REEL.length + 2 ? 1 : v + 1)), 2200); return () => clearInterval(id); }, []);
  return (
    <div className="reel" aria-label="Preview of a studio session">
      <div className="reel-bar"><i /><i /><i /><span>live preview</span></div>
      <div className="reel-body">
        {REEL.slice(0, Math.min(n, REEL.length)).map(([k, t]) => (
          <div className="msg pop" key={k} style={{ '--c': CREW[k].color }}>
            <span className="dot" style={{ background: CREW[k].color }}>{CREW[k].name[0]}</span>
            <div><div className="who">{CREW[k].name} <span>{CREW[k].stage}</span></div><div className="bubble">{t}</div></div>
          </div>))}
      </div>
    </div>
  );
}
function Deck({ slides, brand }) {
  const [i, setI] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => { if (e.key === 'ArrowRight') setI((v) => Math.min(slides.length - 1, v + 1)); if (e.key === 'ArrowLeft') setI((v) => Math.max(0, v - 1)); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [slides.length]);
  const c = brand?.colors || ['#F4F7FB', '#0B1F3A', '#2563EB', '#DCE7F7'];
  const s = slides[i];
  return (
    <div className="deck" ref={ref}>
      <div className="slide-big" key={i} style={{ background: c[1], color: c[0] }}>
        <small>{brand?.name} · {i + 1} / {slides.length}</small><h3>{s.title}</h3><p>{s.body}</p>
      </div>
      <div className="deck-nav">
        <button className="link" disabled={i === 0} onClick={() => setI(i - 1)} aria-label="Previous slide">Back</button>
        <div className="prog"><i style={{ width: `${((i + 1) / slides.length) * 100}%` }} /></div>
        <button className="link" disabled={i === slides.length - 1} onClick={() => setI(i + 1)} aria-label="Next slide">Next</button>
        <button className="link" onClick={() => ref.current?.querySelector('.slide-big')?.requestFullscreen?.()}>Fullscreen</button>
      </div>
      <p className="muted small">Use the left and right arrow keys to move through the deck.</p>
    </div>
  );
}
function Palette({ open, onClose, items }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  useEffect(() => { if (open) { setQ(''); setSel(0); } }, [open]);
  if (!open) return null;
  const list = items.filter((x) => x.label.toLowerCase().includes(q.toLowerCase()));
  const run = (x) => { onClose(); x.run(); };
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((v) => Math.min(list.length - 1, v + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((v) => Math.max(0, v - 1)); }
    else if (e.key === 'Enter' && list[sel]) run(list[sel]);
    else if (e.key === 'Escape') onClose();
  };
  return (
    <div className="pal-back" onClick={onClose}>
      <div className="pal" role="dialog" aria-label="Command palette" onClick={(e) => e.stopPropagation()}>
        <input autoFocus placeholder="Type a command or search sessions…" value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={key} />
        <ul>
          {list.map((x, i) => <li key={x.label}><button className={i === sel ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={() => run(x)}><span>{x.label}</span>{x.hint && <kbd>{x.hint}</kbd>}</button></li>)}
          {!list.length && <li className="muted nomatch">No matching command</li>}
        </ul>
      </div>
    </div>
  );
}


function burst() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const x = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
  const cols = ['#FF6B35', '#2DD4BF', '#F5B53D', '#F472B6', '#8B9BFF'];
  const ps = Array.from({ length: 130 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 15, vy: Math.random() * -13 - 4, s: Math.random() * 6 + 3, c: cols[(Math.random() * 5) | 0], r: Math.random() * 6 }));
  let f = 0;
  const go = () => { x.clearRect(0, 0, c.width, c.height); ps.forEach((p) => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.2; x.fillStyle = p.c; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); x.restore(); }); if (++f < 120) requestAnimationFrame(go); else c.remove(); };
  go();
}
const DEF = { price: 29, start_customers: 20, base_new: 15, growth: 0.06, churn: 0.05, cac: 60, cogs: 0.2, fixed: 6000 };
function MiniSim() {
  const [c, setC] = useState(0.05);
  const r = useMemo(() => simulate({ ...DEF, churn: c }, 300), [c]);
  const tone = r.prob >= 0.6 ? '#2DD4BF' : r.prob >= 0.35 ? '#F5B53D' : '#FB7185';
  return (
    <div className="mini">
      <Gauge value={r.prob} tone={tone} />
      <label className="sl"><span>Monthly churn<b>{(c * 100).toFixed(1)}%</b></span>
        <input type="range" min="0.01" max="0.15" step="0.005" value={c} onChange={(e) => setC(+e.target.value)} /></label>
    </div>
  );
}
function Metric({ to, suffix = '', label }) {
  const ref = useRef(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const tick = (t) => { const p = Math.min(1, (t - t0) / 1200); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    io.observe(ref.current); return () => io.disconnect();
  }, [to]);
  return <div ref={ref} className="metric"><b>{v.toLocaleString()}{suffix}</b><span>{label}</span></div>;
}
const STACK = ['Next.js', 'React', 'FastAPI', 'Python', 'NumPy', 'PostgreSQL', 'SQLAlchemy', 'Server-Sent Events', 'Groq Llama 3.3', 'Docker', 'GitHub Actions', 'Vercel', 'Render', 'Neon'];
const FAQ = [
  ['Is it free to use?', 'Yes. The site, the API and the database all run on free tiers, so the first request after a quiet period can take about 30 seconds while the server wakes.'],
  ['Are the agents really AI?', 'When a Groq key is configured the badge at the top says Live agents and every response is generated by a Llama 3.3 model for your idea. Without a key it runs in demo mode: the agent text is templated, but the financial simulation is still real.'],
  ['How accurate are the financials?', 'They are scenario models, not predictions. The assumptions (price, churn, growth, acquisition cost) come from the Analyst agent and you can change every one with the sliders to see how the outcome moves.'],
  ['Is my idea private?', 'Sessions are stored so they can be replayed and shared by link. Please do not enter confidential information.'],
];
function Landing({ idea, setIdea, start, error, history, stream }) {
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && x.target.classList.add('in')), { threshold: 0.12 });
    document.querySelectorAll('.rv').forEach((n) => io.observe(n));
    const mv = (e) => {
      document.documentElement.style.setProperty('--gx', `${e.clientX}px`); document.documentElement.style.setProperty('--gy', `${e.clientY}px`);
      const c = e.target.closest?.('.spot'); if (!c) return;
      const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    document.addEventListener('pointermove', mv);
    return () => { io.disconnect(); document.removeEventListener('pointermove', mv); };
  }, []);
  return (
    <>
      <main className="hero">
        <div className="hero-l">
          <span className="eyebrow">Multi-agent AI studio</span>
          <h1>Stress-test your startup idea <span className="hl">before you build it.</span></h1>
          <p className="lead">Describe it once. Five specialists research the market, simulate your finances, brand it, build a clickable prototype, then an investor tears it apart.</p>
          <div className="compose">
            <textarea aria-label="Startup idea" value={idea} maxLength={400} onChange={(e) => setIdea(e.target.value)}
              onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && start()} placeholder="Describe the product and who it is for…" />
            <div className="row"><small className="muted">{idea.length}/400 · Ctrl+Enter to run</small>
              <button className="primary" disabled={idea.trim().length < 8} onClick={start}>Convene the studio</button></div>
            {error && <p className="err" role="alert">{error}</p>}
          </div>
          <div className="ex">{EXAMPLES.map(([t, x]) => <button key={t} className="chip" onClick={() => setIdea(x)}><b>{t}</b><span>{x}</span></button>)}</div>
          {history.length > 0 && <div className="recent"><h3>Recent sessions</h3>
            {history.slice(0, 4).map((h) => <button key={h.id} onClick={() => stream(h.id)}><span>{h.idea}</span><em>{h.verdict}</em></button>)}</div>}
        </div>
        <Reel />
      </main>

      <section className="metrics rv">
        <Metric to={5} label="specialist agents" /><Metric to={2000} label="simulated futures per idea" />
        <Metric to={36} label="months forecast" /><Metric to={60} suffix=" s" label="to a full report" />
      </section>

      <section className="sec rv" id="features">
        <h2>Everything a first investor meeting asks for</h2>
        <div className="bento">
          <div className="spot bc b-a"><small className="muted">Live boardroom</small><h3>Watch five agents work in real time</h3>
            <p>Findings stream in as each agent finishes, with a stage tracker so you always know who is working.</p>
            <div className="mock">{Object.values(CREW).map((a) => <span key={a.name} className="dot" style={{ background: a.color }}>{a.name[0]}</span>)}</div></div>
          <div className="spot bc b-b"><small className="muted">Try it now</small><h3>Move one number, watch the odds change</h3><MiniSim /></div>
          <div className="spot bc b-c"><small className="muted">Prototype</small><h3>A landing page you can click</h3><p>Preview on desktop and phone, then download the HTML.</p></div>
          <div className="spot bc b-d"><small className="muted">Cross-examination</small><h3>An investor attacks the idea</h3><p>Three sharp risks, then a churn stress test on your own model.</p></div>
          <div className="spot bc b-e"><small className="muted">Pitch deck</small><h3>Seven slides in your brand colours</h3><p>Navigate with arrow keys or go fullscreen.</p></div>
          <div className="spot bc b-f"><small className="muted">Built for sharing</small><h3>Replay, share and export</h3>
            <p>Every session is saved. Copy a link, export a Markdown report, or jump anywhere with <kbd>Ctrl</kbd> <kbd>K</kbd>.</p></div>
        </div>
      </section>

      <section className="sec rv" id="how">
        <h2>How the studio works</h2>
        <ol className="tl">
          {Object.entries(CREW).map(([k, a]) => (
            <li key={k} style={{ '--c': a.color }}><span className="dot" style={{ background: a.color }}>{a.name[0]}</span>
              <b>{a.name}</b><span className="muted">{a.role}</span><p>{a.blurb}</p></li>))}
        </ol>
      </section>

      <div className="marq" aria-label="Technology stack"><div>{[...STACK, ...STACK].map((t, i) => <span key={i}>{t}</span>)}</div></div>

      <section className="sec rv" id="faq">
        <h2>Questions</h2>
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>

      <section className="cta rv"><h2>Have an idea? Find out if it survives.</h2>
        <button className="primary" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => document.querySelector('textarea')?.focus(), 400); }}>Test my idea</button></section>
      <footer className="foot"><span>Foundry · built by Muskan</span>
        <span><a href="https://github.com/Muskan136/foundry" target="_blank" rel="noreferrer">Source on GitHub</a></span></footer>
    </>
  );
}

/* ---------- page ---------- */
export default function Home() {
  const [idea, setIdea] = useState('');
  const [events, setEvents] = useState([]);
  const [agents, setAgents] = useState(CREW);
  const [mode, setMode] = useState(null);
  const [server, setServer] = useState('waking');
  const [status, setStatus] = useState('idle');
  const [active, setActive] = useState(null);
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState('market');
  const [error, setError] = useState('');
  const [runId, setRunId] = useState(null);
  const [toast, setToast] = useState('');
  const es = useRef(null), thread = useRef(null);

  const [theme, setTheme] = useState('dark');
  const [pal, setPal] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { let t = 'dark'; try { t = localStorage.getItem('theme') || 'dark'; } catch {} setTheme(t); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('theme', theme); } catch {} }, [theme]);
  useEffect(() => { const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal((v) => !v); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  const say = (t) => { setToast(t); setTimeout(() => setToast(''), 2200); };
  const loadHistory = () => fetch(`${API}/api/runs`).then((r) => r.json()).then(setHistory).catch(() => {});

  const stream = (id) => {
    es.current?.close();
    setEvents([]); setStatus('running'); setActive(null); setError(''); setRunId(id); setTab('market');
    window.history.replaceState(null, '', `?run=${id}`);
    const src = new EventSource(`${API}/api/runs/${id}/stream`);
    es.current = src;
    let finished = false;
    src.onmessage = (m) => {
      const e = JSON.parse(m.data);
      if (e.type === 'start') { setAgents((p) => ({ ...p, ...e.agents })); setMode(e.mode); setIdea(e.idea); }
      else if (e.type === 'thinking') setActive(e.agent);
      else if (e.type === 'done') { if (e.verdict === 'Build it') burst(); finished = true; setActive(null); setStatus('done'); src.close(); loadHistory(); }
      else if (e.type === 'error') { finished = true; setStatus('error'); setError(e.message); src.close(); }
      else setEvents((p) => [...p, e]);
    };
    src.onerror = () => { src.close(); if (!finished) { setStatus('error'); setError('Lost connection to the studio. The free server may be waking up, so wait a few seconds and try again.'); } };
  };

  useEffect(() => {
    let alive = true;
    const ping = () => fetch(`${API}/api/health`).then((r) => r.json()).then((h) => { if (alive) { setServer('ready'); setMode(h.mode); } }).catch(() => alive && setTimeout(ping, 4000));
    ping(); loadHistory();
    const id = new URLSearchParams(window.location.search).get('run');
    if (id) stream(id);
    return () => { alive = false; es.current?.close(); };
    // eslint-disable-next-line
  }, []);
  useEffect(() => { const t = thread.current; if (t) t.scrollTop = t.scrollHeight; }, [events.length, active]);

  const start = async () => {
    if (idea.trim().length < 8 || status === 'running') return;
    setError('');
    try {
      const r = await fetch(`${API}/api/runs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idea }) });
      if (!r.ok) throw new Error((await r.json()).detail || 'Could not start a run');
      stream((await r.json()).id);
    } catch (e) { setStatus('error'); setError(e.message); }
  };
  const reset = () => { es.current?.close(); setEvents([]); setStatus('idle'); setActive(null); setRunId(null); setIdea(''); window.history.replaceState(null, '', '/'); };

  const arts = Object.fromEntries(events.filter((e) => e.type === 'artifact').map((e) => [e.kind, e.data]));
  const msgs = events.filter((e) => e.type === 'message');
  const running = status === 'running';
  const working = events.length > 0 || running;

  const report = () => {
    const f = arts.financials, s = (arts.pitch?.slides || []).map((x) => `## ${x.title}\n${x.body}`).join('\n\n');
    const md = `# ${arts.brand?.name || 'Startup report'}\n\n_${arts.brand?.tagline || ''}_\n\nIdea: ${idea}\n\n## Market\n${arts.market?.text || ''}\n\n## Financial outlook\n${f ? `Verdict: ${f.verdict}. ${Math.round(f.prob_profitable * 100)}% of ${f.runs} simulations profitable by month 36; median MRR ${money(f.mrr_final_p50)}; median cash needed ${money(f.funding_p50)}.` : ''}\n\n${s}\n`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = 'foundry-report.md'; a.click();
  };
  const share = () => { navigator.clipboard?.writeText(`${window.location.origin}?run=${runId}`); say('Link copied'); };

  const items = [
    { label: 'New idea', hint: 'N', run: reset },
    { label: 'Toggle dark or light theme', hint: 'T', run: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) },
    ...EXAMPLES.map(([t, x]) => ({ label: `Try example: ${t}`, hint: '', run: () => { reset(); setIdea(x); } })),
    ...TABS.filter(([k]) => arts[k]).map(([k, l]) => ({ label: `Open ${l} tab`, hint: '', run: () => setTab(k) })),
    ...(arts.pitch ? [{ label: 'Export report', hint: '', run: report }] : []),
    ...(runId && !running ? [{ label: 'Copy share link', hint: '', run: share }] : []),
    ...history.slice(0, 5).map((h) => ({ label: `Open session: ${h.idea.slice(0, 40)}`, hint: h.verdict || '', run: () => stream(h.id) })),
  ];

  return (
    <>
      <header className="top">
        <button className="logo" onClick={reset} aria-label="Foundry home"><span className="mark" />Foundry</button>
        {!working && <nav className={`nav ${menu ? 'open' : ''}`} onClick={() => setMenu(false)}><a href="#features">Features</a><a href="#how">How it works</a><a href="#faq">FAQ</a></nav>}
        <div className="top-r">
          {!working && <button className="link menu-btn" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>Menu</button>}
          <button className="link" onClick={() => setPal(true)}>Search <kbd>Ctrl K</kbd></button>
          <button className="link" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} aria-label="Toggle theme">{theme === 'dark' ? 'Light' : 'Dark'}</button>
          <span className={`badge ${server === 'ready' ? 'ok' : 'wait'}`}>{server === 'ready' ? (mode === 'live' ? 'Live agents' : 'Demo mode') : 'Waking server, up to 30 s'}</span>
          <a className="link" href="https://github.com/Muskan136/foundry" target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </header>

      {!working ? (
        <Landing idea={idea} setIdea={setIdea} start={start} error={error} history={history} stream={stream} />
      ) : (
        <main className="work">
          <div className="bar">
            <div className="bar-t"><small className="muted">{running ? 'Studio in session' : status === 'error' ? 'Stopped' : 'Session complete'}</small><h2>{idea}</h2></div>
            <div className="acts">
              <button className="link" onClick={reset}>New idea</button>
              <button className="link" disabled={!runId || running} onClick={share}>Share link</button>
              <button className="link" disabled={!arts.pitch} onClick={report}>Export report</button>
            </div>
          </div>
          <ol className="steps">
            {Object.entries(CREW).map(([k, c]) => {
              const a = agents[k] || c, done = !!arts[c.art], on = active === k && !done;
              return <li key={k} className={done ? 'done' : on ? 'on' : ''} style={{ '--c': a.color }}>
                <span className="dot" style={{ background: done || on ? a.color : 'var(--dim)' }}>{done ? '✓' : a.name[0]}</span><span>{c.stage}</span></li>;
            })}
          </ol>
          {error && <p className="err" role="alert">{error}</p>}
          <div className="cols">
            <section className="panel" aria-live="polite">
              <h2>Boardroom</h2>
              <div className="thread" ref={thread}>
                {msgs.map((m, i) => { const a = agents[m.agent] || {}; return (
                  <div className="msg" key={i} style={{ '--c': a.color }}>
                    <span className="dot" style={{ background: a.color }}>{a.name?.[0]}</span>
                    <div><div className="who">{a.name} <span>{m.phase}</span></div>
                      <div className="bubble"><Typed text={m.content} animate={running && i === msgs.length - 1} /></div></div>
                  </div>); })}
                {running && active && <div className="msg" style={{ '--c': agents[active]?.color }}>
                  <span className="dot" style={{ background: agents[active]?.color }}>{agents[active]?.name?.[0]}</span>
                  <div className="typing"><i /><i /><i /><span>{agents[active]?.name} is working</span></div></div>}
              </div>
            </section>
            <section className="panel">
              <div className="tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} disabled={!arts[k]} className="tab" onClick={() => setTab(k)}>{l}</button>)}</div>
              {!arts[tab] && <div className="skel" aria-label="Waiting for this deliverable"><i /><i /><i /></div>}
              {tab === 'market' && arts.market && <Prose text={arts.market.text} />}
              {tab === 'financials' && arts.financials && <Financials key={runId} d={arts.financials} color={agents.analyst?.color || '#F5B53D'} />}
              {tab === 'brand' && arts.brand && (
                <div><h3 style={{ fontSize: 38 }}>{arts.brand.name}</h3><p className="lead sm">{arts.brand.tagline}</p>
                  <div className="swatches">{arts.brand.colors.map((c, i) => <button key={i} className="sw" style={{ background: c, color: i === 1 ? '#fff' : '#000' }} onClick={() => { navigator.clipboard?.writeText(c); say(`Copied ${c}`); }}>{c}</button>)}</div>
                  <p className="muted small">Click a colour to copy it.</p></div>
              )}
              {tab === 'prototype' && arts.prototype && <Prototype html={arts.prototype.html} />}
              {tab === 'pitch' && arts.pitch && <Deck slides={arts.pitch.slides} brand={arts.brand} />}
            </section>
          </div>
        </main>
      )}
      <Palette open={pal} onClose={() => setPal(false)} items={items} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
