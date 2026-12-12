import { useEffect, useState } from "react";
import { fetchCompare, fetchStats, fetchSuggest } from "./api.js";
import BenchmarkView from "./components/BenchmarkView.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import PixelScene from "./components/PixelScene.jsx";
import { PixelSprite } from "./components/PixelSprite.jsx";
import ProductCard, { HighlightedText } from "./components/ProductCard.jsx";
import RaceRow from "./components/RaceRow.jsx";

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
  const [activeOption, setActiveOption] = useState(-1);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("store"); // "store" | "benchmarks"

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
    setActiveOption(-1);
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

  function handleRemoveFromCart(name) {
    setCart((prev) => prev.filter((item) => item !== name));
  }

  function handleSelectSuggestion(suggestion) {
    setQuery(suggestion);
    setDropdownOpen(false);
    setActiveOption(-1);
  }

  const cleanedQuery = query.trim().toLowerCase();
  const activeResults = compareData
    ? compareData.trie.results
    : singleData
    ? singleData.results
    : [];
  const dropdownItems = activeResults.slice(0, 6);

  function handleSearchKeyDown(e) {
    if (!dropdownOpen || dropdownItems.length === 0) {
      if (e.key === "Escape") setDropdownOpen(false);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveOption((prev) => (prev + 1) % dropdownItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveOption((prev) => (prev <= 0 ? dropdownItems.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeOption >= 0) {
      e.preventDefault();
      handleSelectSuggestion(dropdownItems[activeOption]);
    } else if (e.key === "Escape") {
      setDropdownOpen(false);
      setActiveOption(-1);
    }
  }

  const speedup =
    compareData && compareData.trie.timeMs > 0
      ? (compareData.linear.timeMs / compareData.trie.timeMs).toFixed(1)
      : null;

  const displayedProducts = cleanedQuery ? activeResults : FEATURED_PRODUCTS;

  return (
    <>
      <PixelScene />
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
            <div className="nav-tabs" role="tablist" aria-label="View switcher">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "store"}
                className={`nav-tab-btn ${activeTab === "store" ? "active" : ""}`}
                onClick={() => setActiveTab("store")}
              >
                Store
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "benchmarks"}
                className={`nav-tab-btn ${activeTab === "benchmarks" ? "active" : ""}`}
                onClick={() => setActiveTab("benchmarks")}
              >
                Benchmarks
              </button>
            </div>

            <button
              type="button"
              className="cart-pill cart-trigger"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping cart with ${cart.length} items`}
            >
              <PixelSprite name="cart" size={24} />
              <span>Cart</span>
              <strong>{cart.length}</strong>
            </button>
          </div>
        </nav>

        {activeTab === "benchmarks" ? (
          <BenchmarkView />
        ) : (
          <>
            <section className="hero-search">
              <div className="search-wrapper">
                <div className="search-row">
                  <div className="search-field">
                    <span className="prompt" aria-hidden="true">&gt;</span>
                    <input
                      type="search"
                      className="search-input"
                      placeholder="Search products: sony, coffee, nike…"
                      value={query}
                      onFocus={() => setDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setDropdownOpen(false), 150)}
                      onKeyDown={handleSearchKeyDown}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setDropdownOpen(true);
                      }}
                      autoFocus
                      aria-label="Search products"
                      aria-expanded={dropdownOpen && cleanedQuery.length > 0 && dropdownItems.length > 0}
                    />
                  </div>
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

                {dropdownOpen && cleanedQuery && dropdownItems.length > 0 && (
                  <ul className="autocomplete-dropdown" role="listbox">
                    {dropdownItems.map((item, idx) => (
                      <li key={item} role="option" aria-selected={idx === activeOption}>
                        <button
                          type="button"
                          className={`dropdown-item ${idx === activeOption ? "active-option" : ""}`}
                          onMouseDown={() => handleSelectSuggestion(item)}
                        >
                          <span className="dropdown-icon" aria-hidden="true">&gt;</span>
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
                    { id: "compare", label: "Compare" },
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
                  <span className="samples-label">Try:</span>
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
                    <div className="race">
                      <RaceRow
                        label="Trie"
                        ms={compareData.trie.timeMs}
                        maxMs={Math.max(compareData.trie.timeMs, compareData.linear.timeMs)}
                        kind="trie-fill"
                      />
                      <RaceRow
                        label="Linear"
                        ms={compareData.linear.timeMs}
                        maxMs={Math.max(compareData.trie.timeMs, compareData.linear.timeMs)}
                        kind="linear-fill"
                      />
                    </div>
                    <div className="perf-side">
                      {speedup && (
                        <span className="speedup-pill">
                          <strong>{speedup}x</strong> faster
                        </span>
                      )}
                      <span className={`parity-text ${compareData.sameResults ? "" : "bad"}`}>
                        {compareData.sameResults ? "✓ Identical results" : "✕ Results differ"}
                      </span>
                      <span className="race-hint">Shorter bar = less time</span>
                    </div>
                  </>
                ) : (
                  <div className="perf-metrics">
                    <span className="perf-pill trie-pill">
                      {singleData.mode === "trie" ? "Trie" : "Linear scan"}:{" "}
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
                      ? <>Searching &ldquo;{cleanedQuery}&rdquo;<span className="blink">_</span></>
                      : `Results for "${cleanedQuery}" (${activeResults.length})`
                    : "Featured products"}
                </h2>
                {cleanedQuery && (
                  <button
                    type="button"
                    className="clear-btn"
                    onClick={() => setQuery("")}
                  >
                    Clear
                  </button>
                )}
              </div>

              {cleanedQuery && !loading && activeResults.length === 0 ? (
                <div className="empty-card">
                  <h3>No matches</h3>
                  <p>
                    Nothing starts with <strong>&ldquo;{cleanedQuery}&rdquo;</strong>.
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
          </>
        )}
      </div>

      {cartOpen && (
        <CartDrawer
          items={cart}
          onRemove={handleRemoveFromCart}
          onClear={() => setCart([])}
          onClose={() => setCartOpen(false)}
        />
      )}
    </>
  );
}
