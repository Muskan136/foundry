'use client';
import { useEffect, useRef, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const EXAMPLES = [
  'An app that turns a photo of my fridge into a weekly meal plan',
  'A marketplace for renting specialised lab equipment between universities',
  'An AI tool that reviews freelancers\' contracts before they sign',
];
const TABS = [['market', 'Market'], ['financials', 'Financials'], ['brand', 'Brand'], ['prototype', 'Prototype'], ['pitch', 'Pitch']];
const money = (v) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${Math.round(v)}`);

function Inline({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/).map((p, i) => (p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
}
function Prose({ text }) {
  const lines = text.split('\n').filter((l) => l.trim());
  const bullets = lines.filter((l) => /^[-•]\s/.test(l));
  const rest = lines.filter((l) => !/^[-•]\s/.test(l));
  return (
    <div className="prose">
      {rest.map((l, i) => <p key={i}><Inline text={l} /></p>)}
      {bullets.length > 0 && <ul>{bullets.map((l, i) => <li key={i}><Inline text={l.replace(/^[-•]\s/, '')} /></li>)}</ul>}
    </div>
  );
}

function FanChart({ d, color }) {
  const W = 600, H = 240, P = { l: 52, r: 12, t: 12, b: 28 };
  const max = Math.max(...d.p90, 1);
  const n = d.months.length;
  const x = (i) => P.l + (i / (n - 1)) * (W - P.l - P.r);
  const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);
  const line = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = line(d.p90) + d.p10.map((_, i) => { const j = n - 1 - i; return `L${x(j).toFixed(1)},${y(d.p10[j]).toFixed(1)}`; }).join('') + 'Z';
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Monthly recurring revenue forecast, 10th to 90th percentile">
      {[0, 0.5, 1].map((f) => (
        <g key={f}><line x1={P.l} x2={W - P.r} y1={y(max * f)} y2={y(max * f)} stroke="#CBD3DE" />
          <text x={P.l - 6} y={y(max * f) + 4} fontSize="11" textAnchor="end" fill="#5B6678">{money(max * f)}</text></g>
      ))}
      {[0, 11, 23, 35].map((i) => <text key={i} x={x(i)} y={H - 8} fontSize="11" textAnchor="middle" fill="#5B6678">M{d.months[i]}</text>)}
      <path d={area} fill={color} opacity=".18" />
      <path d={line(d.p50)} fill="none" stroke={color} strokeWidth="2.5" />
    </svg>
  );
}

function Financials({ d, color }) {
  const tone = d.verdict === 'Build it' ? '#14532D' : d.verdict === 'Validate first' ? '#92400E' : '#B42318';
  return (
    <div>
      <div className="verdict"><h3 style={{ color: tone }}>{d.verdict}</h3><span className="badge">{d.runs.toLocaleString()} simulations</span></div>
      <FanChart d={d} color={color} />
      <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>Monthly recurring revenue: line is the median, band spans the 10th to 90th percentile.</p>
      <div className="stats">
        <div className="stat"><b>{Math.round(d.prob_profitable * 100)}%</b><span>of paths profitable by month 36</span></div>
        <div className="stat"><b>{money(d.mrr_final_p50)}</b><span>median MRR at month 36</span></div>
        <div className="stat"><b>{money(d.funding_p50)}</b><span>median funding to survive the dip</span></div>
        <div className="stat"><b>{d.median_breakeven ? `Month ${d.median_breakeven}` : 'None'}</b><span>median break-even</span></div>
      </div>
    </div>
  );
}

function Prototype({ html }) {
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = 'prototype.html';
    a.click();
  };
  return (
    <div>
      <iframe title="Generated prototype" sandbox="allow-scripts" srcDoc={html} />
      <button className="link" onClick={download}>Download HTML</button>
    </div>
  );
}

export default function Home() {
  const [idea, setIdea] = useState('');
  const [events, setEvents] = useState([]);
  const [agents, setAgents] = useState({});
  const [mode, setMode] = useState(null);
  const [status, setStatus] = useState('idle');
  const [active, setActive] = useState(null);
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState('market');
  const [error, setError] = useState('');
  const es = useRef(null);
  const end = useRef(null);

  const loadHistory = () => fetch(`${API}/api/runs`).then((r) => r.json()).then(setHistory).catch(() => {});
  useEffect(() => { loadHistory(); fetch(`${API}/api/health`).then((r) => r.json()).then((h) => setMode(h.mode)).catch(() => {}); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [events.length]);

  const stream = (id) => {
    es.current?.close();
    setEvents([]); setStatus('running'); setActive(null); setError('');
    const src = new EventSource(`${API}/api/runs/${id}/stream`);
    es.current = src;
    let finished = false;
    src.onmessage = (m) => {
      const e = JSON.parse(m.data);
      if (e.type === 'start') { setAgents(e.agents); setMode(e.mode); setIdea(e.idea); }
      else if (e.type === 'thinking') setActive(e.agent);
      else if (e.type === 'done') { finished = true; setActive(null); setStatus('done'); src.close(); loadHistory(); }
      else if (e.type === 'error') { finished = true; setStatus('error'); setError(e.message); src.close(); }
      else { setEvents((p) => [...p, e]); if (e.type === 'artifact' && e.kind === 'market') setTab('market'); }
    };
    src.onerror = () => { src.close(); if (!finished) { setStatus('error'); setError('Lost connection to the studio. Check the API is running and try again.'); } };
  };

  const start = async () => {
    setError('');
    try {
      const r = await fetch(`${API}/api/runs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idea }) });
      if (!r.ok) throw new Error((await r.json()).detail || 'Could not start a run');
      stream((await r.json()).id);
    } catch (e) { setStatus('error'); setError(e.message); }
  };

  const arts = Object.fromEntries(events.filter((e) => e.type === 'artifact').map((e) => [e.kind, e.data]));
  const msgs = events.filter((e) => e.type === 'message');
  const running = status === 'running';

  return (
    <>
      <header className="top">
        <span className="logo">Foundry</span>
        {mode && <span className={`badge ${mode === 'live' ? 'live' : ''}`}>{mode === 'live' ? 'Live agents' : 'Demo mode: templated agent text, real simulation'}</span>}
      </header>
      <main className="shell">
        <aside className="panel rail">
          <h2>Your idea</h2>
          <textarea aria-label="Startup idea" value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Describe the product and who it is for." />
          <button className="primary" disabled={running || idea.trim().length < 8} onClick={start}>{running ? 'Agents at work…' : 'Convene the studio'}</button>
          {error && <p className="err" role="alert">{error}</p>}
          <div className="chips">{EXAMPLES.map((x) => <button key={x} className="chip" onClick={() => setIdea(x)}>{x}</button>)}</div>
          {history.length > 0 && (
            <div className="hist"><h2>Past sessions</h2>
              {history.map((h) => <button key={h.id} onClick={() => stream(h.id)}>{h.idea.slice(0, 54)}{h.idea.length > 54 ? '…' : ''}<br /><small>{h.verdict}</small></button>)}
            </div>
          )}
        </aside>

        <section className="panel" aria-live="polite">
          <h2>Boardroom</h2>
          {Object.keys(agents).length > 0 && (
            <div className="crew">
              {Object.entries(agents).map(([k, a]) => (
                <div key={k} className={`agent ${active === k ? 'on' : ''}`} style={{ '--c': a.color }}>
                  <span className="dot" style={{ background: a.color }}>{a.name[0]}</span>{a.name}, {a.role.toLowerCase()}
                </div>
              ))}
            </div>
          )}
          {msgs.length === 0 && !running ? (
            <div className="empty"><h3>Five agents, one idea.</h3>
              <p>They research the market, simulate 2,000 futures for your revenue, name and style the brand, build a clickable prototype, then an investor tears it apart.</p></div>
          ) : (
            <div className="thread">
              {msgs.map((m, i) => { const a = agents[m.agent] || {}; return (
                <div className="msg" key={i} style={{ '--c': a.color }}>
                  <span className="dot" style={{ background: a.color }}>{a.name?.[0]}</span>
                  <div><div className="who">{a.name} <span>{m.phase}</span></div><div className="bubble">{m.content}</div></div>
                </div>); })}
              <div ref={end} />
            </div>
          )}
        </section>

        <section className="panel">
          <h2>Deliverables</h2>
          <div className="tabs" role="tablist">
            {TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} disabled={!arts[k]} className="tab" onClick={() => setTab(k)}>{label}</button>)}
          </div>
          {!arts[tab] && <p className="empty">Each deliverable appears here the moment its agent finishes it.</p>}
          {tab === 'market' && arts.market && <Prose text={arts.market.text} />}
          {tab === 'financials' && arts.financials && <Financials d={arts.financials} color={agents.analyst?.color || '#B7791F'} />}
          {tab === 'brand' && arts.brand && (
            <div><h3 style={{ fontSize: 34 }}>{arts.brand.name}</h3><p>{arts.brand.tagline}</p>
              <div className="swatches">{arts.brand.colors.map((c, i) => <div key={i} className="sw" style={{ background: c, color: i === 1 ? '#fff' : '#000' }}>{c}</div>)}</div></div>
          )}
          {tab === 'prototype' && arts.prototype && <Prototype html={arts.prototype.html} />}
          {tab === 'pitch' && arts.pitch && arts.pitch.slides.map((s, i) => (
            <div className="slide" key={i}><small>{i + 1} of {arts.pitch.slides.length}</small><h3>{s.title}</h3>{s.body}</div>
          ))}
        </section>
      </main>
    </>
  );
}
