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

/* ---------- 8x8 pixel sprites ---------- */
const INK = "#0f1633";
const SPRITES = {
  kitchen: {
    art: [
      "..s..s..",
      ".s..s...",
      "cccccc..",
      "cwwwwcc.",
      "cwwwwc.c",
      "cwwwwcc.",
      ".cccccc.",
      "........",
    ],
    palette: { s: "#fff1e8", c: "#fff1e8", w: "#ab5236" },
  },
  sport: {
    art: [
      "....yyy.",
      "...yyy..",
      "..yyy...",
      ".yyyyyy.",
      "...yyy..",
      "..yyy...",
      "..yy....",
      ".y......",
    ],
    palette: { y: "#ffec27" },
  },
  office: {
    art: [
      ".....oo.",
      "....oyyo",
      "...oyyo.",
      "..oyyo..",
      ".oyyo...",
      "okyo....",
      "okko....",
      "oo......",
    ],
    palette: { o: INK, y: "#ffec27", k: "#ffccaa" },
  },
  tech: {
    art: [
      "..oooo..",
      ".o....o.",
      "o......o",
      "o......o",
      "hh....hh",
      "hh....hh",
      "hh....hh",
      "........",
    ],
    palette: { o: INK, h: "#ff004d" },
  },
  cart: {
    art: [
      "oo......",
      ".o......",
      ".oooooo.",
      ".owwwwo.",
      ".owwwwo.",
      "..oooo..",
      "..o..o..",
      "..oo.oo.",
    ],
    palette: { o: "#fff1e8", w: "#29adff" },
  },
};

function PixelSprite({ name, size = 64 }) {
  const { art, palette } = SPRITES[name];
  return (
    <svg
      className="sprite"
      viewBox="0 0 8 8"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {art.flatMap((row, y) =>
        [...row].map((ch, x) =>
          palette[ch] ? (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={palette[ch]} />
          ) : null
        )
      )}
    </svg>
  );
}

function getCategoryInfo(name) {
  const n = name.toLowerCase();
  if (/(coffee|espresso|air fryer|blender|toaster|kettle|cooker|vacuum|purifier|filter|skillet|knife|mug|thermostat)/.test(n)) {
    return { label: "Home & Kitchen", sprite: "kitchen", tone: "tone-amber" };
  }
  if (/(shoes|sneakers|hoodie|jacket|backpack|duffel|yoga|bottle|tennis|helmet|fitness|cap|socks|watch|gloves|poles)/.test(n)) {
    return { label: "Apparel & Sports", sprite: "sport", tone: "tone-green" };
  }
  if (/(notebook|pen|lamp|monitor arm|cable|card reader|drawing|ring light|shredder|sleeve|wrist|organizer|whiteboard)/.test(n)) {
    return { label: "Office", sprite: "office", tone: "tone-pink" };
  }
  return { label: "Electronics", sprite: "tech", tone: "tone-blue" };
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
        <PixelSprite name={category.sprite} size={64} />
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
          {inCart ? "✓ Added" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}

function RaceRow({ label, ms, maxMs, kind }) {
  const width = maxMs > 0 ? Math.max(3, (ms / maxMs) * 100) : 3;
  return (
    <div className="race-row">
      <span className="race-label">{label}</span>
      <div className="race-track">
        <div className={`race-fill ${kind}`} style={{ width: `${width}%` }} />
      </div>
      <span className="race-time">{ms.toFixed(4)} ms</span>
    </div>
  );
}

/* ---------- Pixel night-lake background ---------- */
function PixelArt({ art, palette, scale, style }) {
  const rows = art.length;
  const cols = art[0].length;
  const rects = [];
  art.forEach((row, y) => {
    let x = 0;
    while (x < cols) {
      const ch = row[x];
      let end = x;
      while (end + 1 < cols && row[end + 1] === ch) end += 1;
      if (palette[ch]) {
        rects.push(
          <rect key={`${x}-${y}`} x={x} y={y} width={end - x + 1} height="1" fill={palette[ch]} />
        );
      }
      x = end + 1;
    }
  });
  return (
    <svg
      className="sprite"
      style={style}
      viewBox={`0 0 ${cols} ${rows}`}
      width={cols * scale}
      height={rows * scale}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rects}
    </svg>
  );
}

function hashRand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const PINE_CACHE = {};
function getPine(tiers) {
  if (PINE_CACHE[tiers]) return PINE_CACHE[tiers];
  const cols = 2 * tiers + 3;
  const rows = [];
  for (let t = 0; t < tiers; t += 1) {
    for (const add of [1, 3, 5]) {
      const w = add + 2 * t;
      const pad = (cols - w) / 2;
      let body = "";
      for (let i = 0; i < w; i += 1) {
        body += i < Math.floor(w / 3) ? "l" : w >= 5 && i >= w - 2 ? "d" : "g";
      }
      rows.push(".".repeat(pad) + body + ".".repeat(pad));
    }
  }
  const side = ".".repeat((cols - 3) / 2);
  rows.push(`${side}ttt${side}`, `${side}ttt${side}`);
  PINE_CACHE[tiers] = rows;
  return rows;
}

/* Half moon: right half lit, left half in faint earthshine, stepped halo */
function makeMoon() {
  const size = 25;
  const c = 12;
  const craters = new Set(["14,8", "15,8", "16,9", "15,13", "16,13", "17,14", "14,17", "15,17", "18,11"]);
  const rows = [];
  for (let y = 0; y < size; y += 1) {
    let row = "";
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x - c, y - c);
      if (d <= 9.5) row += x >= c ? (craters.has(`${x},${y}`) ? "c" : "f") : "u";
      else if (d <= 11) row += "a";
      else if (d <= 12.4) row += "b";
      else row += ".";
    }
    rows.push(row);
  }
  return rows;
}

function makeRidge(n, peaks, base) {
  return Array.from({ length: n }, (_, i) => {
    let h = base;
    for (const p of peaks) {
      const raw = Math.abs(i - p.c);
      const d = Math.min(raw, n - raw);
      h = Math.max(h, p.h - Math.floor(d * p.s));
    }
    return h;
  });
}

const MOON_ART = makeMoon();
const MOON_PALETTE = { f: "#f6e9a8", c: "#d9c677", u: "#1c2350", a: "#2d3573", b: "#232b60" };
const PINE_PALETTE = { g: "#0a5a3a", l: "#138a52", d: "#063d2a", t: "#5a3322" };

const CABIN_ART = [
  ".......rr.......",
  "......rrrr......",
  ".....rrrrrr.....",
  "....rrrrrrrr....",
  "...rrrrrrrrrr...",
  "..rrrrrrrrrrrr..",
  ".rrrrrrrrrrrrrr.",
  "rrrrrrrrrrrrrrrr",
  ".wwwwwwwwwwwwww.",
  ".wyywwwwwwwwyyw.",
  ".wyywwwddwwwyyw.",
  ".wwwwwwddwwwwww.",
];
const CABIN_PALETTE = { r: "#5a2a2a", w: "#ab5236", y: "#ffec27", d: "#3a1a12" };

const CLOUD_A = [
  ".......pppp.........",
  "....ppppppppp.pp....",
  ".pppppppppppppppppp.",
  "oooooooooooooooooooo",
  "..oooooo....ooooo...",
];
const CLOUD_B = [
  "..ppppp.......",
  ".pppppppppp...",
  "ppppppppppppp.",
  "ooooooooooooo.",
  "...oooooo.....",
];
const CLOUD_PALETTE = { p: "#2b3068", o: "#8a4f4a" };
const CLOUDS = [
  { art: CLOUD_A, left: "5vw", top: "13vh", scale: 8 },
  { art: CLOUD_B, left: "30vw", top: "24vh", scale: 8 },
  { art: CLOUD_A, left: "44vw", top: "7vh", scale: 6 },
  { art: CLOUD_B, left: "80vw", top: "31vh", scale: 6 },
  { art: CLOUD_A, left: "84vw", top: "16vh", scale: 5 },
];

const MID_RIDGE = makeRidge(
  240,
  [
    { c: 30, h: 14, s: 0.7 }, { c: 70, h: 20, s: 0.8 }, { c: 110, h: 24, s: 0.75 },
    { c: 150, h: 16, s: 0.8 }, { c: 190, h: 21, s: 0.7 }, { c: 225, h: 12, s: 0.9 },
  ],
  3
);
const FAR_RIDGE = makeRidge(
  240,
  [
    { c: 15, h: 10, s: 0.6 }, { c: 55, h: 14, s: 0.55 }, { c: 95, h: 11, s: 0.6 },
    { c: 135, h: 15, s: 0.5 }, { c: 175, h: 10, s: 0.6 }, { c: 210, h: 13, s: 0.55 },
  ],
  2
);
const FOREST_RIDGE = Array.from(
  { length: 480 },
  (_, i) => 2 + (i % 4 < 2 ? 1 : 0) + (hashRand(i + 500) > 0.72 ? 1 : 0)
);

const TREES = [
  { side: "left", o: 0, tiers: 6, scale: 8 },
  { side: "left", o: 3.2, tiers: 5, scale: 7 },
  { side: "left", o: 6, tiers: 4, scale: 6, dim: true },
  { side: "left", o: 8.5, tiers: 6, scale: 6, dim: true },
  { side: "left", o: 11.5, tiers: 4, scale: 5, dim: true },
  { side: "left", o: 14, tiers: 5, scale: 5, dim: true },
  { side: "left", o: 17, tiers: 3, scale: 5, dim: true },
  { side: "left", o: 19.5, tiers: 3, scale: 4, dim: true },
  { side: "right", o: 0, tiers: 7, scale: 8 },
  { side: "right", o: 4, tiers: 5, scale: 8 },
  { side: "right", o: 8, tiers: 6, scale: 7, dim: true },
  { side: "right", o: 11, tiers: 4, scale: 6, dim: true },
  { side: "right", o: 14, tiers: 6, scale: 6, dim: true },
  { side: "right", o: 17.5, tiers: 4, scale: 5, dim: true },
  { side: "right", o: 20.5, tiers: 5, scale: 5, dim: true },
  { side: "right", o: 23.5, tiers: 3, scale: 5, dim: true },
  { side: "right", o: 26, tiers: 3, scale: 4, dim: true },
];
const CABINS = [
  { side: "right", o: 7, scale: 6 },
  { side: "right", o: 12.5, scale: 5 },
  { side: "left", o: 7, scale: 4 },
  { side: "left", o: 12, scale: 3 },
];

const STARS = Array.from({ length: 80 }, (_, i) => ({
  x: `${(hashRand(i * 2) * 100).toFixed(1)}%`,
  y: `${(hashRand(i * 2 + 1) * 94).toFixed(1)}%`,
  big: i % 10 === 0,
  twinkle: i % 3 === 0,
  delay: `${(i % 5) * 0.6}s`,
}));
const LIGHTS = Array.from({ length: 16 }, (_, i) => ({
  x: `${(8 + hashRand(i * 3 + 900) * 84).toFixed(1)}%`,
  y: (i % 3) * 4,
}));
const MOON_BARS = [96, 64, 84, 48, 72, 36, 56, 24];

function Ridge({ id, heights, body, light, scale, className }) {
  const n = heights.length;
  const w = n * scale;
  const h = Math.max(...heights) * scale;
  return (
    <svg className={`scene-ridge ${className}`} width="100%" height={h} shapeRendering="crispEdges" aria-hidden="true">
      <defs>
        <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
          {heights.map((v, i) => {
            const top = h - v * scale;
            const lit = light && v > heights[(i + 1) % n];
            return (
              <g key={i}>
                <rect x={i * scale} y={top} width={scale} height={v * scale} fill={body} />
                {lit && <rect x={i * scale} y={top} width={scale} height={Math.min(2, v) * scale} fill={light} />}
              </g>
            );
          })}
        </pattern>
      </defs>
      <rect width="100%" height={h} fill={`url(#${id})`} />
    </svg>
  );
}

function Forest({ side, reflect }) {
  const trees = TREES.filter((t) => t.side === side);
  const cabins = CABINS.filter((c) => c.side === side);
  const place = (o, dim) => ({
    position: "absolute",
    [side]: `${o}vw`,
    ...(reflect ? { top: 0, transform: "scaleY(-1)" } : { bottom: "calc(30vh - 4px)" }),
    filter: dim ? "brightness(0.6)" : undefined,
  });
  const renderTree = (t, i) => (
    <PixelArt key={`t${i}`} art={getPine(t.tiers)} palette={PINE_PALETTE} scale={t.scale} style={place(t.o, t.dim)} />
  );
  return (
    <>
      {trees.filter((t) => t.dim).map(renderTree)}
      {cabins.map((c, i) => (
        <PixelArt key={`c${i}`} art={CABIN_ART} palette={CABIN_PALETTE} scale={c.scale} style={place(c.o, false)} />
      ))}
      {trees.filter((t) => !t.dim).map(renderTree)}
    </>
  );
}

function PixelScene() {
  return (
    <div className="scene" aria-hidden="true">
      <svg className="scene-stars" width="100%" height="100%" shapeRendering="crispEdges">
        {STARS.map((s, i) => (
          <svg
            key={i}
            x={s.x}
            y={s.y}
            overflow="visible"
            className={s.twinkle ? "star-tw" : undefined}
            style={s.twinkle ? { animationDelay: s.delay } : undefined}
          >
            {s.big ? (
              <>
                <rect x="-4" y="0" width="12" height="4" fill="#fff1e8" />
                <rect x="0" y="-4" width="4" height="12" fill="#fff1e8" />
              </>
            ) : (
              <rect width="4" height="4" fill="#c2c3c7" />
            )}
          </svg>
        ))}
      </svg>

      {CLOUDS.map((c, i) => (
        <PixelArt
          key={i}
          art={c.art}
          palette={CLOUD_PALETTE}
          scale={c.scale}
          style={{ position: "absolute", left: c.left, top: c.top }}
        />
      ))}

      <div className="scene-moon">
        <PixelArt art={MOON_ART} palette={MOON_PALETTE} scale={6} />
      </div>

      <Ridge id="ridge-far" heights={FAR_RIDGE} body="#2d3566" light="#5a4a82" scale={8} className="ridge-far" />
      <Ridge id="ridge-mid" heights={MID_RIDGE} body="#1c2350" light="#4a4478" scale={8} className="ridge-mid" />
      <Ridge id="ridge-forest" heights={FOREST_RIDGE} body="#0a1228" scale={4} className="ridge-forest" />

      <svg className="scene-lights" width="100%" height="16" shapeRendering="crispEdges">
        {LIGHTS.map((l, i) => (
          <rect key={i} x={l.x} y={l.y} width="4" height="4" fill="#ffa300" />
        ))}
      </svg>

      <div className="scene-lake" />
      <svg className="scene-lights-reflect" width="100%" height="24" shapeRendering="crispEdges">
        {LIGHTS.map((l, i) => (
          <rect key={i} x={l.x} y={l.y + 4} width="4" height="4" fill="#ffa300" opacity="0.4" />
        ))}
      </svg>
      <div className="scene-moon-reflect">
        {MOON_BARS.map((w, i) => (
          <span
            key={i}
            className="ripple"
            style={{ width: w, opacity: 0.6 - i * 0.05, animationDelay: `${i * 0.35}s` }}
          />
        ))}
      </div>

      <div className="scene-reflect reflect-left">
        <Forest side="left" reflect />
      </div>
      <div className="scene-reflect reflect-right">
        <Forest side="right" reflect />
      </div>

      <div className="scene-land land-left" />
      <div className="scene-land land-right" />
      <Forest side="left" />
      <Forest side="right" />
    </div>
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
          <div className="cart-pill" aria-label="Shopping cart">
            <PixelSprite name="cart" size={24} />
            <span>Cart</span>
            <strong>{cart.length}</strong>
          </div>
        </div>
      </nav>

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
                onChange={(e) => {
                  setQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                autoFocus
                aria-label="Search products"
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

          {dropdownOpen && cleanedQuery && activeResults.length > 0 && (
            <ul className="autocomplete-dropdown" role="listbox">
              {activeResults.slice(0, 6).map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    className="dropdown-item"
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
    </div>
    </>
  );
}
