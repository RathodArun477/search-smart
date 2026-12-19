import { useEffect, useState } from "react";
import { fetchCategories, fetchCompare, fetchProducts, fetchStats, fetchSuggest, trackProductSelect } from "./api.js";
import BenchmarkView from "./components/BenchmarkView.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import PixelScene from "./components/PixelScene.jsx";
import { PixelSprite } from "./components/PixelSprite.jsx";
import ProductCard, { getCategoryStyle, HighlightedText } from "./components/ProductCard.jsx";
import RaceRow from "./components/RaceRow.jsx";

const DEBOUNCE_MS = 120;
const CART_STORAGE_KEY = "searchsmart_cart";
const DEFAULT_SAMPLE_PREFIXES = ["organic", "adidas", "coffee", "nike", "wireless", "zxqv"];

function loadSavedCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("compare"); // "compare" | "trie" | "linear"
  const [sort, setSort] = useState("alpha"); // "alpha" | "freq"
  const [limit, setLimit] = useState(12);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [browseOffset, setBrowseOffset] = useState(0);

  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");
  const [categories, setCategories] = useState([]);
  const [samplePrefixes, setSamplePrefixes] = useState(DEFAULT_SAMPLE_PREFIXES);
  const [browseData, setBrowseData] = useState({ total: 0, items: [] });
  const [browseLoading, setBrowseLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [singleData, setSingleData] = useState(null);
  const [compareData, setCompareData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeOption, setActiveOption] = useState(-1);
  const [cart, setCart] = useState(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);
  const [activeTab, setActiveTab] = useState("store"); // "store" | "benchmarks"

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([fetchStats(controller.signal), fetchCategories(controller.signal)])
      .then(([statsRes, catsRes]) => {
        setStats(statsRes);
        setCategories(catsRes.categories || []);
        if (catsRes.samplePrefixes?.length) {
          setSamplePrefixes(catsRes.samplePrefixes);
        }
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
    if (cleaned) return;

    const controller = new AbortController();
    setBrowseLoading(true);
    fetchProducts({ category: selectedCategory, offset: browseOffset, limit }, controller.signal)
      .then((data) => {
        setBrowseData({ total: data.total, items: data.items || [] });
        setError("");
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message || "Could not load products");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBrowseLoading(false);
        }
      });

    return () => controller.abort();
  }, [query, selectedCategory, browseOffset, limit]);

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
          const data = await fetchCompare(cleaned, limit, selectedCategory, sort, controller.signal);
          if (data.query === cleaned) {
            setCompareData(data);
            setSingleData(null);
          }
        } else {
          const data = await fetchSuggest(cleaned, mode, limit, selectedCategory, sort, controller.signal);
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
  }, [query, mode, sort, limit, selectedCategory]);

  function handleSelectCategory(catName) {
    setSelectedCategory(catName);
    setBrowseOffset(0);
  }

  function handleAddToCart(product) {
    trackProductSelect(product.name);
    setCart((prev) =>
      prev.some((item) => item.name === product.name) ? prev : [...prev, product]
    );
  }

  function handleRemoveFromCart(name) {
    setCart((prev) => prev.filter((item) => item.name !== name));
  }

  function handleSelectSuggestion(suggestion) {
    trackProductSelect(suggestion);
    setQuery(suggestion);
    setDropdownOpen(false);
    setActiveOption(-1);
  }

  const cleanedQuery = query.trim().toLowerCase();
  const activeSearchItems = compareData
    ? compareData.items || []
    : singleData
    ? singleData.items || []
    : [];
  const categoryCounts = compareData
    ? compareData.categoryCounts || {}
    : singleData
    ? singleData.categoryCounts || {}
    : {};
  const dropdownItems = activeSearchItems.slice(0, limit);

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
      handleSelectSuggestion(dropdownItems[activeOption].name);
    } else if (e.key === "Escape") {
      setDropdownOpen(false);
      setActiveOption(-1);
    }
  }

  const speedup =
    compareData && compareData.trie.timeMs > 0
      ? (compareData.linear.timeMs / compareData.trie.timeMs).toFixed(1)
      : null;

  const displayedProducts = cleanedQuery ? activeSearchItems : browseData.items;
  const activeCategoryObj = categories.find((c) => c.name === selectedCategory);
  const totalPages = Math.max(1, Math.ceil(browseData.total / limit));
  const currentPage = Math.floor(browseOffset / limit) + 1;
  const cartNames = new Set(cart.map((item) => item.name));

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
                  ? `${stats.wordCount.toLocaleString()} products · ${categories.length} categories · ${stats.trieNodes.toLocaleString()} Trie nodes`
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
                      placeholder={
                        selectedCategory === "all"
                          ? "Search 25,000 products: organic, adidas, coffee, wireless…"
                          : `Search in ${selectedCategory}…`
                      }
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
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setBrowseOffset(0);
                    }}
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
                      <li key={item.name} role="option" aria-selected={idx === activeOption}>
                        <button
                          type="button"
                          className={`dropdown-item ${idx === activeOption ? "active-option" : ""}`}
                          onMouseDown={() => handleSelectSuggestion(item.name)}
                        >
                          <span className="dropdown-icon" aria-hidden="true">&gt;</span>
                          <span className="dropdown-text">
                            <HighlightedText text={item.name} prefix={cleanedQuery} />
                          </span>
                          <span className="dropdown-cat">{item.category}</span>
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

                <div className="mode-group" role="group" aria-label="Result ordering">
                  {[
                    { id: "alpha", label: "A–Z" },
                    { id: "freq", label: "Top Rated" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`mode-btn ${sort === item.id ? "active" : ""}`}
                      onClick={() => setSort(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="samples">
                  <span className="samples-label">Try:</span>
                  {samplePrefixes.map((p) => (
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

            {categories.length > 0 && (
              <section className="category-shelf" aria-label="Product categories">
                <div className="category-bar">
                  <button
                    type="button"
                    className={`cat-pill ${selectedCategory === "all" ? "active" : ""}`}
                    onClick={() => handleSelectCategory("all")}
                  >
                    <PixelSprite name="all" size={16} />
                    <span>All Categories</span>
                    <strong>{(stats?.wordCount ?? 25000).toLocaleString()}</strong>
                  </button>

                  {categories.map((cat) => {
                    const style = getCategoryStyle(cat.name);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className={`cat-pill ${selectedCategory === cat.name ? "active" : ""}`}
                        onClick={() => handleSelectCategory(cat.name)}
                      >
                        <PixelSprite name={style.sprite} size={16} />
                        <span>{cat.name}</span>
                        <strong>{cat.count.toLocaleString()}</strong>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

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
                      <span className="race-hint">
                        {selectedCategory === "all" ? "Full 25k catalog" : `Category: ${selectedCategory}`}
                      </span>
                      {compareData.fuzzyUsed && (
                        <span className="fuzzy-badge">✨ Typo fallback (1 edit)</span>
                      )}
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
                      {selectedCategory !== "all" ? ` in ${selectedCategory}` : ""}
                    </span>
                    {singleData.fuzzyUsed && (
                      <span className="fuzzy-badge">✨ Typo fallback (1 edit)</span>
                    )}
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
                      : `Results for "${cleanedQuery}" (${activeSearchItems.length})${
                          selectedCategory !== "all" ? ` · ${selectedCategory}` : ""
                        }`
                    : selectedCategory === "all"
                    ? `Browse All Categories (${browseData.total.toLocaleString()})`
                    : `${selectedCategory} (${(activeCategoryObj?.count ?? browseData.total).toLocaleString()})`}
                </h2>
                <div className="catalog-actions">
                  {cleanedQuery && selectedCategory !== "all" && (
                    <button
                      type="button"
                      className="clear-btn"
                      onClick={() => handleSelectCategory("all")}
                    >
                      All Categories
                    </button>
                  )}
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
              </div>

              {cleanedQuery && selectedCategory === "all" && Object.keys(categoryCounts).length > 1 && (
                <div className="match-cats">
                  <span className="samples-label">In results:</span>
                  {Object.entries(categoryCounts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([catName, count]) => (
                      <button
                        key={catName}
                        type="button"
                        className="match-cat-chip"
                        onClick={() => handleSelectCategory(catName)}
                      >
                        {catName} ({count})
                      </button>
                    ))}
                </div>
              )}

              {cleanedQuery && !loading && activeSearchItems.length === 0 ? (
                <div className="empty-card">
                  <h3>No matches</h3>
                  <p>
                    Nothing starts with <strong>&ldquo;{cleanedQuery}&rdquo;</strong>
                    {selectedCategory !== "all" ? ` in ${selectedCategory}` : ""}.
                  </p>
                  <p className="empty-hint">
                    {selectedCategory !== "all" ? (
                      <>
                        Switch to{" "}
                        <button
                          type="button"
                          className="inline-link-btn"
                          onClick={() => handleSelectCategory("all")}
                        >
                          All Categories
                        </button>{" "}
                        or try{" "}
                      </>
                    ) : (
                      "Try a prefix like "
                    )}
                    <code>organic</code>, <code>adidas</code>, <code>coffee</code>, or{" "}
                    <code>wireless</code>.
                  </p>
                </div>
              ) : browseLoading && !cleanedQuery && displayedProducts.length === 0 ? (
                <div className="empty-card">
                  <h3>Loading catalog<span className="blink">_</span></h3>
                </div>
              ) : (
                <>
                  <div className="product-grid">
                    {displayedProducts.map((item) => (
                      <ProductCard
                        key={item.name}
                        name={item.name}
                        category={item.category}
                        price={item.price}
                        rating={item.rating}
                        highlightPrefix={cleanedQuery}
                        onAddToCart={handleAddToCart}
                        inCart={cartNames.has(item.name)}
                      />
                    ))}
                  </div>

                  {!cleanedQuery && browseData.total > limit && (
                    <div className="pagination-bar">
                      <button
                        type="button"
                        className="clear-btn"
                        disabled={browseOffset === 0}
                        onClick={() => setBrowseOffset((prev) => Math.max(0, prev - limit))}
                      >
                        &lt; Prev
                      </button>
                      <span className="page-indicator">
                        Page {currentPage} of {totalPages.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        className="clear-btn"
                        disabled={browseOffset + limit >= browseData.total}
                        onClick={() => setBrowseOffset((prev) => prev + limit)}
                      >
                        Next &gt;
                      </button>
                    </div>
                  )}
                </>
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
