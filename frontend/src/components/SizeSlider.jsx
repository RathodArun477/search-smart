import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./SizeSlider.css";

const SIZE_STEPS = [1000, 2500, 5000, 10000, 15000, 20000, 25000];

const SCENARIOS = [
  {
    id: "alpha",
    label: "A–Z",
    prefixes: ["s", "co", "con", "comp", "zxqv"],
    note: "The Trie stops after 10 results, so its time barely changes as the dictionary grows.",
  },
  {
    id: "freq",
    label: "Top Rated",
    prefixes: ["s", "co", "con", "comp", "zxqv"],
    note: "Ranking by popularity forces the Trie to visit every word under the prefix before it can pick the top 10.",
  },
  {
    id: "fuzzy",
    label: "Typo fallback",
    prefixes: ["nke", "cofee", "wirless", "adids", "orgnic"],
    note: "Typos only trigger the fallback when the exact prefix has no match.",
  },
];

// ---- Backend call ----------------------------------------------------------
// Tries VITE_API_URL, then same-origin, then localhost:8000, and remembers the
// first one that answers with JSON.
const CANDIDATE_BASES = [import.meta.env.VITE_API_URL, "", "http://localhost:8000"].filter(
  (base) => base !== undefined && base !== null,
);
let workingBase = null;

async function fetchSize({ n, prefix, scenario }) {
  const query = new URLSearchParams({ n: String(n), prefix, scenario });
  const bases = workingBase !== null ? [workingBase] : CANDIDATE_BASES;
  let lastError = null;

  for (const base of bases) {
    try {
      const res = await fetch(`${base.replace(/\/$/, "")}/benchmark/size?${query}`);
      if (!(res.headers.get("content-type") || "").includes("application/json")) continue;
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const err = new Error(body.detail || `Request failed (${res.status})`);
        err.fatal = true;
        throw err;
      }
      workingBase = base;
      return await res.json();
    } catch (err) {
      if (err.fatal) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error("Could not reach the backend. Is it running?");
}

function friendly(err) {
  const msg = err?.message || "";
  if (msg === "Not Found") {
    return "The backend has no /benchmark/size endpoint yet. Update backend/routes/benchmark.py and restart uvicorn.";
  }
  if (msg === "Failed to fetch") {
    return "Could not reach the backend. Is uvicorn running on port 8000?";
  }
  return msg || "Could not measure this size.";
}

// ---- Helpers ---------------------------------------------------------------
const keyOf = (scenario, prefix, n) => `${scenario}|${prefix}|${n}`;
const fmtUs = (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} ms` : `${v.toFixed(1)} µs`);
const fmtSize = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n));

/** Smallest size from which the Trie wins at every larger measured size. */
function crossover(points) {
  let start = null;
  for (let i = points.length - 1; i >= 0; i--) {
    if (points[i].speedup >= 1) start = points[i];
    else break;
  }
  return start;
}

function SizeChart({ points, currentSize }) {
  const width = 640;
  const height = 260;
  const pad = { top: 20, right: 24, bottom: 42, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxX = SIZE_STEPS[SIZE_STEPS.length - 1];
  const minLog = Math.log10(SIZE_STEPS[0]);
  const logSpan = Math.log10(maxX) - minLog;
  const maxY = Math.max(...points.map((p) => Math.max(p.trieUs, p.linearUs)), 10) * 1.1;
  // Log x-axis, like the Scaling Curve panel, so the two charts have the same shape.
  const mapX = (size) =>
    pad.left + ((Math.log10(Math.max(size, SIZE_STEPS[0])) - minLog) / logSpan) * plotW;
  const mapY = (v) => pad.top + plotH - (v / maxY) * plotH;

  const trieLine = points.map((p) => `${mapX(p.size)},${mapY(p.trieUs)}`).join(" ");
  const linearLine = points.map((p) => `${mapX(p.size)},${mapY(p.linearUs)}`).join(" ");
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxY * t);
  const markerX = mapX(Math.min(currentSize, maxX));

  return (
    <svg
      className="scaling-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Trie vs linear scan latency at the sizes measured so far"
    >
      {yTicks.map((val, i) => (
        <g key={i}>
          <line x1={pad.left} y1={mapY(val)} x2={width - pad.right} y2={mapY(val)} stroke="#2b3a7a" strokeWidth="1" strokeDasharray="4 4" />
          <text x={pad.left - 8} y={mapY(val) + 4} textAnchor="end" fill="#ffccaa" fontSize="12">
            {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val)}
          </text>
        </g>
      ))}

      {SIZE_STEPS.map((size) => (
        <text key={size} x={mapX(size)} y={height - 14} textAnchor="middle" fill="#ffccaa" fontSize="12">
          {fmtSize(size)}
        </text>
      ))}

      <line x1={markerX} y1={pad.top} x2={markerX} y2={pad.top + plotH} stroke="#ffec27" strokeWidth="2" strokeDasharray="6 4" />

      {points.length > 1 && (
        <>
          <polyline fill="none" stroke="#ff004d" strokeWidth="3" points={linearLine} />
          <polyline fill="none" stroke="#29adff" strokeWidth="3" points={trieLine} />
        </>
      )}

      {points.map((p) => (
        <g key={p.size}>
          <rect x={mapX(p.size) - 4} y={mapY(p.linearUs) - 4} width="8" height="8" fill="#ff004d" stroke="#0f1633" strokeWidth="2" />
          <rect x={mapX(p.size) - 4} y={mapY(p.trieUs) - 4} width="8" height="8" fill="#29adff" stroke="#0f1633" strokeWidth="2" />
        </g>
      ))}

      <text x={14} y={pad.top + plotH / 2} transform={`rotate(-90 14 ${pad.top + plotH / 2})`} textAnchor="middle" fill="#fff1e8" fontSize="12">
        Avg latency (µs)
      </text>
      <text x={pad.left + plotW / 2} y={height - 2} textAnchor="middle" fill="#fff1e8" fontSize="12">
        Dictionary size (entries)
      </text>
    </svg>
  );
}

export default function SizeSlider() {
  const [scenarioId, setScenarioId] = useState("alpha");
  const [prefix, setPrefix] = useState("s");
  const [idx, setIdx] = useState(2);
  const [measured, setMeasured] = useState({});
  const [loading, setLoading] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [error, setError] = useState("");

  const measuredRef = useRef(measured);
  measuredRef.current = measured;
  const inflight = useRef(new Map());
  const latestKey = useRef("");
  const sweepToken = useRef(0);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId);
  const n = SIZE_STEPS[idx];

  const measure = useCallback((sc, pre, size) => {
    const key = keyOf(sc, pre, size);
    if (inflight.current.has(key)) return inflight.current.get(key);
    const promise = fetchSize({ n: size, prefix: pre, scenario: sc })
      .then((data) => {
        setMeasured((prev) => ({ ...prev, [key]: data }));
        return data;
      })
      .finally(() => inflight.current.delete(key));
    inflight.current.set(key, promise);
    return promise;
  }, []);

  // Measure after the slider settles (not on every pixel of movement).
  useEffect(() => {
    if (sweeping) return undefined;
    const key = keyOf(scenarioId, prefix, n);
    latestKey.current = key;
    setError("");
    if (measuredRef.current[key]) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      measure(scenarioId, prefix, n)
        .catch((err) => {
          if (latestKey.current === key) setError(friendly(err));
        })
        .finally(() => {
          if (latestKey.current === key) setLoading(false);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [scenarioId, prefix, n, sweeping, measure]);

  useEffect(() => () => { sweepToken.current += 1; }, []);

  async function runSweep() {
    const token = ++sweepToken.current;
    setSweeping(true);
    setError("");
    try {
      for (let i = 0; i < SIZE_STEPS.length; i++) {
        if (sweepToken.current !== token) return;
        setIdx(i);
        setLoading(true);
        await measure(scenarioId, prefix, SIZE_STEPS[i]);
        setLoading(false);
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    } catch (err) {
      setError(friendly(err));
    } finally {
      if (sweepToken.current === token) {
        setSweeping(false);
        setLoading(false);
      }
    }
  }

  function stopSweep() {
    sweepToken.current += 1;
    setSweeping(false);
    setLoading(false);
  }

  function chooseScenario(next) {
    setScenarioId(next.id);
    setPrefix(next.prefixes[0]);
  }

  const current = measured[keyOf(scenarioId, prefix, n)];
  const points = useMemo(() => {
    const bySize = new Map();
    const start = `${scenarioId}|${prefix}|`;
    Object.entries(measured).forEach(([key, result]) => {
      if (key.startsWith(start)) bySize.set(result.size, result);
    });
    return [...bySize.values()].sort((a, b) => a.size - b.size);
  }, [measured, scenarioId, prefix]);

  let hint = "Move the slider, or press “Sweep all sizes”, to measure more sizes.";
  if (points.length > 1) {
    const start = crossover(points);
    if (!start) hint = `The linear scan is faster at every size measured. ${scenario.note}`;
    else if (start === points[0]) hint = `The Trie wins at every size measured so far. ${scenario.note}`;
    else hint = `The Trie overtakes the linear scan at about ${start.size.toLocaleString()} entries. ${scenario.note}`;
  }

  const maxBar = current ? Math.max(current.trieUs, current.linearUs, 0.001) : 1;

  return (
    <div className="bench-panel ss-panel">
      <div className="bench-panel-head">
        <div>
          <h2>Dictionary-Size Slider</h2>
          <p className="bench-sub">
            Each stop builds a Trie of that size on the server and times both algorithms live.
          </p>
        </div>
        <button type="button" className="run-bench-btn" onClick={sweeping ? stopSweep : runSweep}>
          {sweeping ? "Stop" : "Sweep all sizes"}
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="ss-controls">
        <div className="ss-group">
          <span className="samples-label">Mode:</span>
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={sweeping}
              className={`sample-chip ${scenarioId === s.id ? "active-chip" : ""}`}
              onClick={() => chooseScenario(s)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="ss-group">
          <span className="samples-label">Prefix:</span>
          {scenario.prefixes.map((p) => (
            <button
              key={p}
              type="button"
              disabled={sweeping}
              className={`sample-chip ${prefix === p ? "active-chip" : ""}`}
              onClick={() => setPrefix(p)}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="ss-slider-row">
        <label className="ss-size-label" htmlFor="ss-range">
          {(current ? current.size : n).toLocaleString()} words
        </label>
        <input
          id="ss-range"
          className="ss-range"
          type="range"
          min={0}
          max={SIZE_STEPS.length - 1}
          step={1}
          value={idx}
          disabled={sweeping}
          onChange={(e) => setIdx(Number(e.target.value))}
          aria-valuetext={`${n.toLocaleString()} words`}
        />
        <div className="ss-ticks" aria-hidden="true">
          {SIZE_STEPS.map((size) => (
            <span key={size}>{fmtSize(size)}</span>
          ))}
        </div>
      </div>

      {current ? (
        <>
          <div className={`ss-kpis ${loading ? "ss-loading" : ""}`}>
            <div className="kpi-card">
              <span className="kpi-label">Trie</span>
              <strong className="kpi-value">{fmtUs(current.trieUs)}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Linear scan</span>
              <strong className="kpi-value">{fmtUs(current.linearUs)}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Speedup</span>
              <strong className={`kpi-value ${current.speedup >= 1 ? "kpi-green" : "ss-red"}`}>
                {current.speedup}x
              </strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Trie nodes</span>
              <strong className="kpi-value">{current.trieNodes.toLocaleString()}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Nodes visited</span>
              <strong className="kpi-value kpi-amber">
                {current.trieNodesVisited} vs {current.linearNodesVisited.toLocaleString()}
              </strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Matches</span>
              <strong className="kpi-value">{current.matches.toLocaleString()}</strong>
            </div>
          </div>

          <div className="ss-bars" aria-hidden="true">
            <div className="ss-bar-row">
              <span>Trie</span>
              <div className="ss-bar-track">
                <div className="ss-bar ss-bar-trie" style={{ width: `${Math.max(2, (current.trieUs / maxBar) * 100)}%` }} />
              </div>
              <span className="ss-bar-val">{fmtUs(current.trieUs)}</span>
            </div>
            <div className="ss-bar-row">
              <span>Linear</span>
              <div className="ss-bar-track">
                <div className="ss-bar ss-bar-linear" style={{ width: `${Math.max(2, (current.linearUs / maxBar) * 100)}%` }} />
              </div>
              <span className="ss-bar-val">{fmtUs(current.linearUs)}</span>
            </div>
          </div>
        </>
      ) : (
        !error && <p className="ss-empty">{loading ? "Building a Trie and timing it…" : "No measurement yet."}</p>
      )}

      <p className="ss-hint">{hint}</p>

      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-swatch swatch-trie" /> Trie
        </span>
        <span className="legend-item">
          <span className="legend-swatch swatch-linear" /> Linear Scan
        </span>
      </div>

      <SizeChart points={points} currentSize={current ? current.size : n} />

      <p className="bench-sub">
        These numbers are measured live on the server (median of 20 runs). The Scaling Curve below
        shows saved results from run.py (average of 1,000 runs), so small differences are normal.
      </p>
    </div>
  );
}