import { useEffect, useState } from "react";
import { fetchCompare, fetchStats, fetchSuggest } from "./api.js";

const DEBOUNCE_MS = 120;
const SAMPLE_PREFIXES = ["sony", "coffee", "nike", "compact", "wireless", "zxqv"];
const FEATURED_PRODUCTS = [
  "sony wireless headphones pro",
  "breville stainless steel coffee maker",
  "nike breathable running shoes",
  "logitech ergonomic mouse",
  "apple usb-c docking station",
  "keurig compact espresso machine",
  "garmin waterproof sports watch",
  "keychron mechanical keyboard",
];

function getCategoryInfo(name) {
  const n = name.toLowerCase();
  if (/(coffee|espresso|air fryer|blender|toaster|kettle|cooker|vacuum|purifier|filter|skillet|knife|mug|thermostat)/.test(n)) {
    return { label: "Home & Kitchen", icon: "☕", tone: "tone-amber" };
  }
  if (/(shoes|sneakers|hoodie|jacket|backpack|duffel|yoga|bottle|tennis|helmet|fitness|cap|socks|watch|gloves|poles)/.test(n)) {
    return { label: "Apparel & Sports", icon: "⚡", tone: "tone-green" };
  }
  if (/(notebook|pen|lamp|monitor arm|cable|card reader|drawing|ring light|shredder|sleeve|wrist|organizer|whiteboard)/.test(n)) {
    return { label: "Office", icon: "📎", tone: "tone-purple" };
  }
  return { label: "Electronics", icon: "🎧", tone: "tone-blue" };
}

function getDeterministicPrice(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 10000;
  }
  const dollars = 19 + (hash % 280);
  const cents = (hash % 2 === 0 ? "99" : "00");
  return `$${dollars}.${cents}`;
}

function getDeterministicRating(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 17 + name.charCodeAt(i)) % 100;
  }
  return (4.1 + (hash % 9) * 0.1).toFixed(1);
}

function HighlightedText({ text, prefix }) {
  if (!prefix || !text.startsWith(prefix)) {
    return <span>{text}</span>;
  }
  return (
    <span>
      <mark className="prefix-match">{text.slice(0, prefix.length)}</mark>
      {text.slice(prefix.length)}
    </span>
  );
}

function ProductCard({ name, highlightPrefix, onAddToCart, inCart }) {
  const category = getCategoryInfo(name);
  const price = getDeterministicPrice(name);
  const rating = getDeterministicRating(name);

  return (
    <article className="product-card">
      <div className={`product-thumb ${category.tone}`}>
        <span className="thumb-icon" aria-hidden="true">
          {category.icon}
        </span>
        <span className="category-tag">{category.label}</span>
      </div>

      <div className="product-body">
        <h3 className="product-title">
          <HighlightedText text={name} prefix={highlightPrefix} />
        </h3>
        <div className="product-meta">
          <span className="product-price">{price}</span>
          <span className="product-rating">★ {rating}</span>
        </div>
        <button
          type="button"
          className={`cart-btn ${inCart ? "added" : ""}`}
          onClick={() => onAddToCart(name)}
        >
          {inCart ? "✓ Added" : "Add to Cart"}
        </button>
      </div>
    </article>
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("compare"); // "compare" | "trie" | "linear"
  const [limit, setLimit] = useState(12);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [singleData, setSingleData] = useState(null);
  const [compareData, setCompareData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [cart, setCart] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchStats(controller.signal)
      .then((data) => {
        setStats(data);
        setStatsError("");
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setStatsError("API offline (start FastAPI on :8000)");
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

  function handleAddToCart(name) {
    setCart((prev) => (prev.includes(name) ? prev : [...prev, name]));
  }

  function handleSelectSuggestion(suggestion) {
    setQuery(suggestion);
    setDropdownOpen(false);
  }

  const cleanedQuery = query.trim().toLowerCase();
  const activeResults = compareData
    ? compareData.trie.results
    : singleData
    ? singleData.results
    : [];

  const speedup =
    compareData && compareData.trie.timeMs > 0
      ? (compareData.linear.timeMs / compareData.trie.timeMs).toFixed(1)
      : null;

  const displayedProducts = cleanedQuery ? activeResults : FEATURED_PRODUCTS;

  return (
    <div className="page">
      <nav className="navbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">S</span>
          <div>
            <h1>SearchSmart Store</h1>
            <p className="brand-sub">
              {stats
                ? `${stats.wordCount.toLocaleString()} products · ${stats.trieNodes.toLocaleString()} Trie nodes`
                : statsError || "Connecting to catalog…"}
            </p>
          </div>
        </div>

        <div className="nav-right">
          <div className="cart-pill" aria-label="Shopping cart">
            🛒 Cart <strong>{cart.length}</strong>
          </div>
        </div>
      </nav>

      <section className="hero-search">
        <div className="search-wrapper">
          <div className="search-row">
            <input
              type="search"
              className="search-input"
              placeholder="Search 12,500+ products (e.g. sony, coffee, nike, compact)…"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onBlur={() => setTimeout(() => setDropdownOpen(false), 150)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              autoFocus
              aria-label="Search products"
            />
            <select
              className="limit-select"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              aria-label="Result limit"
            >
              {[6, 12, 24, 48].map((n) => (
                <option key={n} value={n}>
                  Show {n}
                </option>
              ))}
            </select>
          </div>

          {dropdownOpen && cleanedQuery && activeResults.length > 0 && (
            <ul className="autocomplete-dropdown" role="listbox">
              {activeResults.slice(0, 6).map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    className="dropdown-item"
                    onMouseDown={() => handleSelectSuggestion(item)}
                  >
                    <span className="dropdown-icon">⌕</span>
                    <HighlightedText text={item} prefix={cleanedQuery} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="toolbar">
          <div className="mode-group" role="group" aria-label="Search engine mode">
            {[
              { id: "compare", label: "Compare (Trie vs Linear)" },
              { id: "trie", label: "Trie O(L)" },
              { id: "linear", label: "Linear O(N)" },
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
            <span className="samples-label">Popular:</span>
            {SAMPLE_PREFIXES.map((p) => (
              <button
                key={p}
                type="button"
                className="sample-chip"
                onClick={() => {
                  setQuery(p);
                  setDropdownOpen(false);
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && <div className="error-banner">{error}</div>}

      {cleanedQuery && (compareData || singleData) && (
        <section className="perf-strip">
          {compareData ? (
            <>
              <div className="perf-metrics">
                <span className="perf-pill trie-pill">
                  Trie: <strong>{compareData.trie.timeMs.toFixed(4)} ms</strong>
                </span>
                <span className="perf-pill linear-pill">
                  Linear: <strong>{compareData.linear.timeMs.toFixed(4)} ms</strong>
                </span>
                {speedup && (
                  <span className="perf-pill speedup-pill">
                    ⚡ <strong>{speedup}x</strong> faster
                  </span>
                )}
              </div>
              <span className="parity-text">
                {compareData.sameResults
                  ? "✓ Identical results"
                  : "✕ Results differ"}
              </span>
            </>
          ) : (
            <div className="perf-metrics">
              <span className="perf-pill trie-pill">
                {singleData.mode === "trie" ? "Trie" : "Linear Scan"}:{" "}
                <strong>{singleData.timeMs.toFixed(4)} ms</strong>
              </span>
              <span className="perf-muted">
                {singleData.count} {singleData.count === 1 ? "match" : "matches"}
              </span>
            </div>
          )}
        </section>
      )}

      <section className="catalog-section">
        <div className="catalog-header">
          <h2>
            {cleanedQuery
              ? loading
                ? `Searching "${cleanedQuery}"…`
                : `Results for "${cleanedQuery}" (${activeResults.length})`
              : "Featured Products"}
          </h2>
          {cleanedQuery && (
            <button
              type="button"
              className="clear-btn"
              onClick={() => setQuery("")}
            >
              Clear search
            </button>
          )}
        </div>

        {cleanedQuery && !loading && activeResults.length === 0 ? (
          <div className="empty-card">
            <p>
              No products matched <strong>&ldquo;{cleanedQuery}&rdquo;</strong>.
            </p>
            <p className="empty-hint">
              Try a prefix like <code>sony</code>, <code>coffee</code>,{" "}
              <code>nike</code>, or <code>compact</code>.
            </p>
          </div>
        ) : (
          <div className="product-grid">
            {displayedProducts.map((product) => (
              <ProductCard
                key={product}
                name={product}
                highlightPrefix={cleanedQuery}
                onAddToCart={handleAddToCart}
                inCart={cart.includes(product)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
