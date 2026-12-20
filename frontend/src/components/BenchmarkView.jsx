import { useEffect, useState } from "react";
import { fetchBenchmarkLive, fetchBenchmarkScaling } from "../api.js";
import SizeSlider from "./SizeSlider.jsx";

function ScalingChart({ points }) {
  if (!points.length) return null;

  const width = 640;
  const height = 260;
  const pad = { top: 20, right: 24, bottom: 42, left: 58 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxY = Math.max(...points.map((p) => Math.max(p.trieAvgUs, p.linearAvgUs)), 10);
  const minX = Math.log10(points[0].size);
  const maxX = Math.log10(points[points.length - 1].size || 10);
  const xSpan = Math.max(maxX - minX, 1);

  const mapX = (size) =>
    pad.left + ((Math.log10(size) - minX) / xSpan) * plotW;
  const mapY = (val) =>
    pad.top + plotH - (val / maxY) * plotH;

  const trieLine = points.map((p) => `${mapX(p.size)},${mapY(p.trieAvgUs)}`).join(" ");
  const linearLine = points.map((p) => `${mapX(p.size)},${mapY(p.linearAvgUs)}`).join(" ");
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxY * t));

  return (
    <svg className="scaling-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Trie vs Linear latency scaling chart">
      {yTicks.map((val) => {
        const y = mapY(val);
        return (
          <g key={val}>
            <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#2b3a7a" strokeWidth="1" strokeDasharray="4 4" />
            <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="#ffccaa" fontSize="12">
              {val}
            </text>
          </g>
        );
      })}

      {points.map((p) => {
        const x = mapX(p.size);
        return (
          <text key={p.size} x={x} y={height - 14} textAnchor="middle" fill="#ffccaa" fontSize="12">
            {p.size >= 1000 ? `${p.size / 1000}k` : p.size}
          </text>
        );
      })}

      <polyline fill="none" stroke="#ff004d" strokeWidth="3" points={linearLine} />
      <polyline fill="none" stroke="#29adff" strokeWidth="3" points={trieLine} />

      {points.map((p) => (
        <g key={`pts-${p.size}`}>
          <rect x={mapX(p.size) - 4} y={mapY(p.linearAvgUs) - 4} width="8" height="8" fill="#ff004d" stroke="#0f1633" strokeWidth="2" />
          <rect x={mapX(p.size) - 4} y={mapY(p.trieAvgUs) - 4} width="8" height="8" fill="#29adff" stroke="#0f1633" strokeWidth="2" />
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

const SCENARIO_TABS = [
  { id: "alpha", label: "A–Z (Alpha)" },
  { id: "freq", label: "Top Rated (Freq)" },
  { id: "fuzzy", label: "Typo Fallback (Fuzzy)" },
];

export default function BenchmarkView() {
  const [scenario, setScenario] = useState("alpha");
  const [scaling, setScaling] = useState(null);
  const [selectedPrefix, setSelectedPrefix] = useState("s");
  const [live, setLive] = useState(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLive(null);
    fetchBenchmarkScaling(scenario, controller.signal)
      .then((data) => {
        setScaling(data);
        if (data.prefixes.length && !data.prefixes.includes(selectedPrefix)) {
          setSelectedPrefix(data.prefixes[0]);
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message || "Could not load scaling data");
        }
      });
    return () => controller.abort();
  }, [scenario]);

  async function handleRunLive() {
    setLiveLoading(true);
    setError("");
    try {
      const data = await fetchBenchmarkLive(scenario);
      setLive(data);
    } catch (err) {
      setError(err.message || "Live benchmark failed");
    } finally {
      setLiveLoading(false);
    }
  }

  const prefixPoints = scaling
    ? scaling.points.filter((p) => p.prefix === selectedPrefix)
    : [];
  const latest = prefixPoints[prefixPoints.length - 1];
  const memRatio =
    latest && latest.listBytes > 0
      ? (latest.trieBytes / latest.listBytes).toFixed(1)
      : null;

  return (
    <section className="bench-section">
      <div className="mode-group" role="group" aria-label="Benchmark scenario">
        {SCENARIO_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`mode-btn ${scenario === tab.id ? "active" : ""}`}
            onClick={() => setScenario(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}

      {latest && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Speedup ({latest.size.toLocaleString()} words)</span>
            <strong className="kpi-value kpi-green">{latest.speedup}x</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Trie Nodes</span>
            <strong className="kpi-value">{latest.trieNodes.toLocaleString()}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Build Time</span>
            <strong className="kpi-value">{latest.buildMs} ms</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Memory vs List</span>
            <strong className="kpi-value kpi-amber">{memRatio}x</strong>
          </div>
        </div>
      )}

      <SizeSlider />

      {scaling && (
        <div className="bench-panel">
          <div className="bench-panel-head">
            <div>
              <h2>Scaling Curve (limit = 10)</h2>
              <p className="bench-sub">
                Trie stays O(L) while Linear Scan grows linearly with N.
              </p>
            </div>
            <div className="samples">
              <span className="samples-label">Prefix:</span>
              {scaling.prefixes.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`sample-chip ${selectedPrefix === p ? "active-chip" : ""}`}
                  onClick={() => setSelectedPrefix(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-swatch swatch-trie" /> Trie (µs)
            </span>
            <span className="legend-item">
              <span className="legend-swatch swatch-linear" /> Linear Scan (µs)
            </span>
          </div>

          <ScalingChart points={prefixPoints} />
        </div>
      )}

      <div className="bench-panel">
        <div className="bench-panel-head">
          <div>
            <h2>Live Server Benchmark</h2>
            <p className="bench-sub">
              Runs 20 timed iterations per prefix against the loaded catalog.
            </p>
          </div>
          <button
            type="button"
            className="run-bench-btn"
            onClick={handleRunLive}
            disabled={liveLoading}
          >
            {liveLoading ? "Running..." : "Run Live Benchmark"}
          </button>
        </div>

        {live ? (
          <div className="table-wrap">
            <table className="bench-table">
              <thead>
                <tr>
                  <th>Prefix</th>
                  <th>Matches</th>
                  <th>Trie (µs)</th>
                  <th>Linear (µs)</th>
                  <th>Speedup</th>
                  <th>Nodes Visited (Trie vs Linear)</th>
                </tr>
              </thead>
              <tbody>
                {live.results.map((row) => (
                  <tr key={row.prefix}>
                    <td><code>{row.prefix}</code></td>
                    <td>{row.matches.toLocaleString()}</td>
                    <td className="cell-trie">{row.trieUs.toFixed(2)}</td>
                    <td className="cell-linear">{row.linearUs.toFixed(2)}</td>
                    <td className="cell-speed">{row.speedup}x</td>
                    <td>
                      {row.trieNodesVisited} vs {row.linearNodesVisited.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="bench-empty">
            Click &ldquo;Run Live Benchmark&rdquo; to measure real-time latency and nodes visited on this machine.
          </p>
        )}
      </div>
    </section>
  );
}
