import { PixelArt } from "./PixelSprite.jsx";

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

export default function PixelScene() {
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
