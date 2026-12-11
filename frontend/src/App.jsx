import { useEffect, useState } from "react";
import { fetchCompare, fetchStats, fetchSuggest } from "./api.js";

const SAMPLE_PREFIXES = ["s", "co", "con", "comp", "sm", "zxqv"];
const DEBOUNCE_MS = 120;

function HighlightedWord({ word, prefix }) {
  if (!prefix || !word.startsWith(prefix)) {
    return <span>{word}</span>;
  }
  return (
    <span>
      <mark className="prefix-match">{word.slice(0, prefix.length)}</mark>
      {word.slice(prefix.length)}
    </span>
  );
}

function ResultsList({ results, query }) {
  if (results.length === 0) {
    return <p className="empty-state">No matches found for &ldquo;{query}&rdquo;.</p>;
  }
  return (
    <ul className="results-list">
      {results.map((word) => (
        <li key={word} className="result-item">
          <HighlightedWord word={word} prefix={query} />
        </li>
      ))}
    </ul>
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("compare"); // "compare" | "trie" | "linear"
  const [limit, setLimit] = useState(10);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [singleData, setSingleData] = useState(null);
  const [compareData, setCompareData] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchStats(controller.signal)
      .then((data) => {
        setStats(data);
        setStatsError("");
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setStatsError("Backend offline — start FastAPI on http://localhost:8000");
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const cleaned = query.trim().toLowerCase();
    if (!cleaned) {
      setSingleData(null);
      setCompareData(null);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        if (mode === "compare") {
          const data = await fetchCompare(cleaned, limit, controller.signal);
          if (data.query === cleaned) {
            setCompareData(data);
            setSingleData(null);
          }
        } else {
          const data = await fetchSuggest(cleaned, mode, limit, controller.signal);
          if (data.query === cleaned) {
            setSingleData(data);
            setCompareData(null);
          }
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Search request failed");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, mode, limit]);

  const speedup =
    compareData && compareData.trie.timeMs > 0
      ? (compareData.linear.timeMs / compareData.trie.timeMs).toFixed(1)
      : null;

  return (
    <div className="page">
      <header className="header">
        <div>
          <h1>SearchSmart</h1>
          <p className="subtitle">
            Prefix autocomplete comparing <strong>Trie</strong> O(L) vs{" "}
            <strong>Linear Scan</strong> O(N)
          </p>
        </div>

        <div className="stats-bar">
          {stats ? (
            <>
              <span className="stat-pill">
                <strong>{stats.wordCount.toLocaleString()}</strong> words
              </span>
              <span className="stat-pill">
                <strong>{stats.trieNodes.toLocaleString()}</strong> Trie nodes
              </span>
              <span className="stat-pill">
                Build: <strong>{stats.buildTimeMs.toFixed(1)} ms</strong>
              </span>
            </>
          ) : (
            <span className="stat-pill offline">
              {statsError || "Connecting to API…"}
            </span>
          )}
        </div>
      </header>

      <section className="controls-card">
        <div className="search-row">
          <input
            type="search"
            className="search-input"
            placeholder="Type a prefix (e.g. comp, sm, co)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            aria-label="Search prefix"
          />
          <select
            className="limit-select"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            aria-label="Result limit"
          >
            {[5, 10, 20, 50].map((n) => (
              <option key={n} value={n}>
                Limit {n}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar">
          <div className="mode-group" role="group" aria-label="Search mode">
            {[
              { id: "compare", label: "Compare Both" },
              { id: "trie", label: "Trie Only" },
              { id: "linear", label: "Linear Only" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`mode-btn ${mode === item.id ? "active" : ""}`}
                onClick={() => setMode(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="samples">
            <span className="samples-label">Try:</span>
            {SAMPLE_PREFIXES.map((p) => (
              <button
                key={p}
                type="button"
                className="sample-chip"
                onClick={() => setQuery(p)}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && <div className="error-banner">{error}</div>}

      {!query.trim() && (
        <div className="placeholder-card">
          Start typing to query the backend with a {DEBOUNCE_MS} ms debounce and
          automatic stale-request cancellation.
        </div>
      )}

      {loading && query.trim() && <p className="loading-text">Searching…</p>}

      {compareData && (
        <section className="compare-section">
          <div className="compare-summary">
            <span className="parity-badge">
              {compareData.sameResults
                ? "✓ Identical results"
                : "✕ Results differ"}
            </span>
            {speedup && (
              <span className="speedup-badge">
                Trie is <strong>{speedup}x</strong> faster
              </span>
            )}
          </div>

          <div className="compare-grid">
            <div className="result-card trie-card">
              <div className="card-header">
                <h2>Trie</h2>
                <span className="time-badge">
                  {compareData.trie.timeMs.toFixed(4)} ms
                </span>
              </div>
              <ResultsList
                results={compareData.trie.results}
                query={compareData.query}
              />
            </div>

            <div className="result-card linear-card">
              <div className="card-header">
                <h2>Linear Scan</h2>
                <span className="time-badge">
                  {compareData.linear.timeMs.toFixed(4)} ms
                </span>
              </div>
              <ResultsList
                results={compareData.linear.results}
                query={compareData.query}
              />
            </div>
          </div>
        </section>
      )}

      {singleData && (
        <section className="result-card">
          <div className="card-header">
            <h2>
              {singleData.mode === "trie" ? "Trie" : "Linear Scan"} ({singleData.count})
            </h2>
            <span className="time-badge">{singleData.timeMs.toFixed(4)} ms</span>
          </div>
          <ResultsList results={singleData.results} query={singleData.query} />
        </section>
      )}
    </div>
  );
}
