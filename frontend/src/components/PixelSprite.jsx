const INK = "#0f1633";

const SPRITES = {
  all: {
    art: [
      ".oo..oo.",
      ".oy..ob.",
      ".oo..oo.",
      "........",
      ".oo..oo.",
      ".og..op.",
      ".oo..oo.",
      "........",
    ],
    palette: { o: INK, y: "#ffec27", b: "#29adff", g: "#00e436", p: "#ff77a8" },
  },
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
  fashion: {
    art: [
      ".oo..oo.",
      "ooccccoo",
      "occcccco",
      ".occcco.",
      ".occcco.",
      ".occcco.",
      ".occcco.",
      ".oooooo.",
    ],
    palette: { o: INK, c: "#fff1e8" },
  },
  beauty: {
    art: [
      "...oo...",
      "..oyyo..",
      "...oo...",
      "..oooo..",
      ".oppppo.",
      ".oppppo.",
      ".oppppo.",
      "..oooo..",
    ],
    palette: { o: INK, y: "#ffec27", p: "#fff1e8" },
  },
  grocery: {
    art: [
      "....gg..",
      "...g....",
      ".oorroo.",
      "orrrrro.",
      "orrrrro.",
      "orrrrro.",
      ".orrrro.",
      "..oooo..",
    ],
    palette: { o: INK, r: "#ff004d", g: "#00e436" },
  },
  toys: {
    art: [
      "........",
      ".oooooo.",
      "occcccco",
      "ocyccryo",
      "occcccco",
      "oo....oo",
      "........",
      "........",
    ],
    palette: { o: INK, c: "#fff1e8", y: "#ffec27", r: "#ff004d" },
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

export function PixelSprite({ name, size = 64 }) {
  const sprite = SPRITES[name] || SPRITES.all;
  const { art, palette } = sprite;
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

export function PixelArt({ art, palette, scale, style }) {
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
