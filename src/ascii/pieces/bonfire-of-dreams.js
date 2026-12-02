/* bonfire-of-dreams: Berserk fanart, a swordsman resting under a great tree on a starry night.
 * Same build as cliff-lighthouse-night (192 x 108 square cells, a picked palette, levels
 * drawn with ▁▂▃▄▅▆▇█ so the dots look reads each cell's brightness back out). The picture
 * comes from scripts/build-bonfire.mjs; each frame adds three motions:
 *   - the blue backdrop breathes: its cells brighten and dim in a slow (~14 s), gentle wave, so the halftone
 *     grows denser (more, bigger dots) and sparser (dots drop out) across the sky
 *   - the stars swell and shrink together on the lighthouse beam's ~7.9 s cycle, the way
 *     the lighthouse's stars pulse as its beam sweeps past
 *   - the camp's fires burn, campfire-under-stars in miniature: small teardrop flames that
 *     leap and lick, the tents around each one flickering in its light, and sparks rising
 * Above the picture, EXT extra rows carry the canopy and the sky on upward and disperse
 * into black (the page behind it), reaching higher at the left and right edges. */
import { KEYS, clamp, gradient, noise2, fbm } from "ascii-magic-art/lib/kit.js";
import { palette, color, level, role, fires } from "./bonfire-of-dreams.data.js";

const W = 192, H0 = 108; // the picture
// The fade-out above it: EXT rows, dispersing to nothing REACH_MID rows up in the middle and
// REACH_EDGE rows up at the left and right edges, so the art hugs the black page behind it.
export const EXT = 60;
const REACH_MID = 20, REACH_EDGE = 58;
const H = H0 + EXT;
const LEVELS = "▁▂▃▄▅▆▇█";
const PULSE_BOTTOM = EXT + 76, PULSE_FADE = 8; // backdrop pulse: lowest row it reaches, rows it fades in over
// campfire-under-stars' flame colours, ember red to white-hot, after the picture's own palette
const FIRE_COLOURS = gradient(["#5a0a04", "#b02a08", "#ec5a10", "#ff9a2a", "#ffd25a", "#fff6c0"], 10);
const FIRE = palette.length; // key index of the first flame colour
const FLAME_H = 5, FLAME_W = 2.6; // flame height in rows, half-width at its base in cells
// per-fire size, left to right along the camp: the middle three burn larger
const FIRE_SIZE = [1, 1.1, 1.15, 1.1, 1];
// per-fire lift in rows (one row is about 1.6 dots at density 163): the middle fire sits 2 dots higher
const FIRE_RAISE = [0, 0, 1.25, 0, 0];
const SPARKS_PER_FIRE = 3;

// A fixed per-cell threshold, so a fractional level rounds up in some cells and down in
// others: the sky thins out dot by dot instead of in hard bands.
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The rows above the picture, built once. Both bands are EXT rows of cells borrowed from
// the picture, kept with a chance that falls away from the picture and shrinking as they
// thin, with a little fractal noise in that chance so the edge is ragged and natural. Sky
// stays sky (it keeps pulsing) and gets a few stars. Dropped cells are blank (role "_"):
// the renderer draws nothing there.
const starKeys = [];
for (let y = 0; y < H0; y++) for (let x = 0; x < W; x++) if (role[y][x] === "*") starKeys.push(color[y][x]);
const reachAt = (x) => { const side = Math.abs((2 * x) / (W - 1) - 1); return REACH_MID + (REACH_EDGE - REACH_MID) * side * side; }; // a soft parabola: low in the middle, rising to the sides
const keepAt = (x, u, seed) => clamp(1 - u / reachAt(x) + (fbm(x / 10, u / 6, 3, seed) - 0.5) * 0.7);
const dropped = (x, u, keep, seed) => hash(x, u + seed) >= Math.pow(keep, 1.4);
const shrink = (lv, keep) => String(Math.max(0, Math.round(lv * (0.45 + 0.55 * keep))));
const sprinkleStar = (x, u, seed) => starKeys.length && hash(x, u + seed) < 0.014 ? starKeys[Math.floor(hash(x, u + seed + 400) * starKeys.length)] : null;

// Footer band: the picture's top rows carried on upward, nudged sideways so they don't read
// as stretched stripes, thinning as they rise. j = 0 is the top row; u counts rows up.
function footerBand() {
  const C = [], Lv = [], Ro = [];
  let shown = 0;
  for (let j = 0; j < EXT; j++) {
    const u = EXT - j;
    let cr = "", lr = "", rr = "";
    for (let x = 0; x < W; x++) {
      const keep = keepAt(x, u, 41);
      if (dropped(x, u, keep, 500)) { cr += " "; lr += "0"; rr += "_"; continue; }
      const sx = clamp(Math.round(x + (noise2(x / 4, u / 3, 43) - 0.5) * 8), 0, W - 1);
      let sy = Math.floor(hash(x, u + 900) * 6);
      while (sy > 0 && role[sy][sx] !== "s" && role[sy][sx] !== ".") sy--; // skip stars and halos
      const r = role[sy][sx] === "s" ? "s" : ".";
      const star = r === "s" && sprinkleStar(x, u, 1300);
      if (star) { cr += star; lr += "7"; rr += "*"; }
      else { cr += color[sy][sx]; rr += r; lr += shrink(level[sy].charCodeAt(sx) - 48, keep); }
      shown++;
    }
    C.push(cr); Lv.push(lr); Ro.push(rr);
  }
  return { C, Lv, Ro, shown };
}

// Crown band, for the top of the page (u counts rows down from the page's top edge). Its
// outline is the footer band's soft U turned over: dense along the top, thinning downward,
// reaching lower at both sides. Inside that, a dark canopy fills the top-left (deepest at
// the left edge, tapering out before the middle, with a clumpy leafy rim), its cells taken
// from the picture's own canopy; elsewhere, night sky and stars from the picture's top-right.
const CANOPY_DEPTH = 58, CANOPY_SPAN = 0.52; // rows deep at the left edge; share of the width it covers
function crownBand() {
  const C = [], Lv = [], Ro = [];
  let shown = 0;
  // the canopy's lower edge, in rows down: a rounded mass (a quarter ellipse), broken into
  // big leaf clumps by fractal noise and scalloped into small leaves along the rim
  const canopyEdge = (x) => {
    const f = x / (W * CANOPY_SPAN);
    if (f >= 1) return -1;
    const base = CANOPY_DEPTH * Math.sqrt(1 - f * f);
    const clumps = (fbm(x / 9, 0.5, 3, 51) - 0.5) * 18 * (0.4 + 0.6 * Math.sqrt(1 - f));
    const leaves = -Math.abs(Math.sin(x * 0.55 + noise2(x / 6, 2, 53) * 4)) * 3;
    return base + clumps + leaves;
  };
  for (let y = 0; y < EXT; y++) {
    const u = y + 1;
    let cr = "", lr = "", rr = "";
    for (let x = 0; x < W; x++) {
      // Whether a cell is drawn at all: the same soft U as the footer's band, thinning
      // downward and reaching lower at both sides, so the canopy's underside disperses too.
      const keep = keepAt(x, u, 61);
      if (dropped(x, u, keep, 2500)) { cr += " "; lr += "0"; rr += "_"; continue; }
      // What it shows: canopy inside the canopy's outline (with a few sky gaps near its rim),
      // sky everywhere else.
      const under = u - canopyEdge(x); // rows below the canopy's edge (negative inside it)
      if (under <= 0 && !(under > -5 && hash(x, u + 1900) < 0.18 * (1 + under / 5))) {
        // canopy: borrow a canopy cell from the picture's top rows (columns 20 to 150)
        const sx = 20 + (((Math.round(x * 0.85 + (noise2(x / 5, u / 4, 57) - 0.5) * 10) % 130) + 130) % 130);
        let sy = clamp(Math.round(u * 0.35 + (noise2(x / 4, u / 3, 59) - 0.5) * 6), 0, 18);
        while (sy > 0 && role[sy][sx] !== "." && role[sy][sx] !== "s") sy--;
        const r = role[sy][sx] === "s" ? "s" : ".";
        cr += color[sy][sx]; rr += r; lr += shrink(level[sy].charCodeAt(sx) - 48, keep);
        shown++;
        continue;
      }
      const star = sprinkleStar(x, u, 2900);
      if (star) { cr += star; lr += "7"; rr += "*"; shown++; continue; }
      // sky: borrow from the picture's top-right sky (columns 150 to 191, rows 0 to 45)
      const sx = 150 + (((Math.round(x + (noise2(x / 4, u / 3, 63) - 0.5) * 8) % 42) + 42) % 42);
      let sy = Math.floor(hash(x, u + 3300) * 30);
      while (sy < 45 && role[sy][sx] !== "s") sy++;
      if (role[sy][sx] !== "s") { cr += " "; lr += "0"; rr += "_"; continue; }
      cr += color[sy][sx]; rr += "s"; lr += shrink(level[sy].charCodeAt(sx) - 48, keep);
      shown++;
    }
    C.push(cr); Lv.push(lr); Ro.push(rr);
  }
  return { C, Lv, Ro, shown };
}

// A band on top of the picture, as one grid.
const withPicture = (b) => ({ COLOR: [...b.C, ...color], LEVEL: [...b.Lv, ...level], ROLE: [...b.Ro, ...role], shown: b.shown + W * H0 });
const FOOTER = withPicture(footerBand()), CROWN = withPicture(crownBand());

// The renderer sets its scale from percentiles of the shown cells. Scale them so the same
// number of cells as in the picture alone sit at the top and bottom, and the picture keeps
// exactly the brightness it had without a band.
const makeMeta = (rows, extra) => {
  const share = (W * H0) / rows.shown;
  return {
    slug: "bonfire-of-dreams", name: "Bonfire of Dreams", category: "landscapes",
    note: "A bandaged swordsman rests beneath a great tree while the night sky breathes and its stars pulse over a far-off camp.",
    tags: ["berserk", "fanart", "night", "stars", "tree", "swordsman", "halftone", "wallpaper"],
    cols: W, rows: H, fps: 15, cell: "square", look: "dots",
    // Softer than the lighthouse's tuning so the dots keep the drawing's own colours:
    // curve < 1 lifts the shadows (lower contrast), lower sat stops each dot being pushed
    // to full brightness. lo and hi are the 1% / 98.5% points of the picture alone.
    dots: { tone: { curve: 0.6, lo: 0.01 * share, hi: 1 - 0.015 * share, sat: 0.45 } },
    palette: Object.fromEntries([...palette, ...FIRE_COLOURS].map((c, i) => [KEYS[i], c])),
    ...extra,
  };
};

export const meta = makeMeta(FOOTER);
export default function create() { return makeDraw(FOOTER); }

/** The page-top band: the crown grid (crown band over the picture), to be cropped to its first EXT rows. */
export const crown = {
  meta: makeMeta(CROWN, { slug: "bonfire-of-dreams-crown", name: "Bonfire of Dreams (crown)" }),
  default: () => makeDraw(CROWN),
};

function makeDraw({ COLOR, LEVEL, ROLE }) {
  const N = W * H, K = new Array(N), L = new Uint8Array(N), R = new Array(N), D = new Float32Array(N);
  const stars = [], sky = [], halo = [], camp = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    K[i] = COLOR[y][x]; L[i] = LEVEL[y].charCodeAt(x) - 48; R[i] = ROLE[y][x]; D[i] = hash(x, y) - 0.5;
    if (R[i] === "s") sky.push(i); else if (R[i] === "*") stars.push(i); else if (R[i] === "+") halo.push(i); else if (R[i] === "f") camp.push(i);
  }
  // each star gets a small phase offset so the field pulses as one, but not in lockstep
  const phase = new Float32Array(N), parent = new Int32Array(N);
  for (const i of stars) { phase[i] = (hash(i % W, (i / W) | 0) - 0.5) * 0.9; parent[i] = i; }
  for (const i of halo) { // a halo follows the star it surrounds
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + dy) * W + x + dx; if (R[n] === "*") { phase[i] = phase[n]; parent[i] = n; break; } }
  }
  // When the backdrop dims, the renderer rescales the frame and every star would light up.
  // So as the sky darkens, the stars outside the lit share fade out: at the darkest point
  // only STARS_LIT_WHEN_DARK of them light up. Which stars rest changes every breath; the
  // swap happens when the sky is at its midpoint (dark = 0), so nothing pops.
  const STARS_LIT_WHEN_DARK = 0.5;
  const gate = (i, dark, cycle) => (hash(parent[i] + cycle * 7919, 31) < STARS_LIT_WHEN_DARK ? 1 : 1 - dark);
  // The dots renderer scales every frame to its brightest 1.5% of cells. If the stars peak
  // above that scale they raise it, and the ground, tree and figure dim for a moment. So
  // each star and halo tops out at the highest level whose brightness stays under
  // STAR_PEAK, just below where the steady foreground holds the scale (about 0.346).
  // Anything at the scale already draws as a full dot, so stars still peak at full size.
  const STAR_PEAK = 0.33;
  const INK = [0.135, 0.257, 0.378, 0.51, 0.635, 0.757, 0.878, 1]; // the renderer's ink per level
  const lumOf = (k) => { const h = meta.palette[k], [r, g, b] = [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const top = new Uint8Array(N);
  for (const i of [...stars, ...halo]) {
    const l = lumOf(K[i]);
    let m = 0;
    while (m < 7 && INK[m + 1] * l <= STAR_PEAK) m++;
    top[i] = m;
  }
  // Fires stay under the same cap: brightness is aimed at a share of STAR_PEAK and the level
  // picked to hit it for the cell's colour, so a white-hot core is a full dot that still
  // never moves the scale.
  const lumKey = new Map();
  const lumK = (k) => { let v = lumKey.get(k); if (v === undefined) lumKey.set(k, (v = lumOf(k))); return v; };
  const levelFor = (k, target) => { const l = lumK(k); let m = 0; while (m < 7 && INK[m + 1] * l <= target) m++; return m; };
  // The scale is set by how many cells sit above it, so a flickering fire must never move a
  // cell across it, even for a frame (that resized every dot at once). Cells that start below
  // stay capped below STAR_PEAK; cells that start above (bright tents) stay at least as bright.
  const orig = new Float32Array(N);
  for (let i = 0; i < N; i++) orig[i] = R[i] === "_" ? 0 : INK[L[i]] * lumK(K[i]);
  const skyTop = new Uint8Array(N);
  for (const i of sky) skyTop[i] = levelFor(K[i], STAR_PEAK);
  const paint = (i, key, target) => {
    if (orig[i] <= STAR_PEAK) { ck[i] = key; lv[i] = levelFor(key, target); return; }
    const l = lumK(key);
    for (let m = 0; m < 8; m++) if (INK[m] * l >= orig[i]) { ck[i] = key; lv[i] = m; return; }
    // this flame colour can't get that bright: leave the cell as it is
  };
  // each fire flickers on its own clock; its light falls off across the tents around it
  const FIRES = fires.map(([x, y], n) => {
    const s = FIRE_SIZE[n] ?? 1;
    return { x, y: EXT + y - (FIRE_RAISE[n] ?? 0), fh: FLAME_H * s, fw: FLAME_W * s, a: hash(n, 3) * 6.28, b: hash(n, 5) * 6.28, seed: 11 + n * 7 };
  });
  const reach = camp.map((i) => FIRES.map((f) => Math.exp(-Math.hypot(i % W - f.x, ((i / W) | 0) - f.y) / 4)));
  const sparks = FIRES.flatMap((f, n) => Array.from({ length: SPARKS_PER_FIRE }, (_, j) => ({
    f, ph: hash(n, 20 + j) * 6.28, sp: 0.8 + hash(n, 40 + j) * 0.8, off: hash(n, 60 + j), sway: hash(n, 80 + j) - 0.5,
  })));
  const lv = new Uint8Array(N), ck = new Array(N);

  return (t) => {
    lv.set(L);
    for (let i = 0; i < N; i++) ck[i] = K[i];
    // 1. the backdrop: one slow breath across the whole sky with a softer wave rolling
    //    through it, pushing every sky cell's level up (denser) and down (sparser).
    //    The pulse sits in the upper sky: it ends PULSE_BOTTOM rows down (about 10% of the
    //    picture above the horizon, picture row 87) and fades in over PULSE_FADE rows above that,
    //    so the glow just over the hills holds steady.
    const breath = Math.sin(t * 0.44);
    for (const i of sky) {
      const x = i % W, y = (i / W) | 0;
      const e = clamp((PULSE_BOTTOM - y) / PULSE_FADE), reach = e * e * (3 - 2 * e);
      const roll = Math.sin(t * 0.28 - x * 0.045 + y * 0.03);
      const v = L[i] + reach * (-0.2 + 1.5 * (0.72 * breath + 0.28 * roll)) + D[i];
      const l = clamp(Math.round(v), 0, 7);
      // same side of the scale as it started, like the fires (see paint)
      lv[i] = orig[i] <= STAR_PEAK ? Math.min(l, skyTop[i]) : Math.max(l, L[i]);
    }
    // 2. the stars: full and bright, then shrinking to a speck, on the beam's 0.8 rad/s turn
    const dark = Math.max(0, -breath), cycle = Math.floor((t * 0.44) / (2 * Math.PI));
    for (const i of stars) {
      const p = (0.5 + 0.5 * Math.cos(t * 0.8 + phase[i])) * gate(i, dark, cycle);
      lv[i] = Math.round(top[i] * p * p);
    }
    for (const i of halo) {
      const p = (0.5 + 0.5 * Math.cos(t * 0.8 + phase[i])) * gate(i, dark, cycle);
      lv[i] = clamp(Math.round(Math.min(top[i], L[i]) - 4 + 4 * p), 0, top[i]);
    }
    // 3. the camp fires, after campfire-under-stars at a fifth of its size
    const flick = FIRES.map((f) => 0.85 + 0.15 * Math.sin(t * 13 + f.a) * Math.sin(t * 7.3 + f.b));
    //    the tents around each fire brighten and dim with its flicker
    camp.forEach((i, n) => {
      let glow = 0;
      for (let k = 0; k < FIRES.length; k++) glow += reach[n][k] * (flick[k] - 0.85) / 0.15;
      if (orig[i] > STAR_PEAK) return; // already above the scale: keep it steady
      lv[i] = Math.min(clamp(Math.round(L[i] + 1.4 * glow + D[i] * 0.8), 0, 7), levelFor(K[i], STAR_PEAK));
    });
    //    the flames: a noisy teardrop that leaps and licks, scrolling noise rising through it
    FIRES.forEach((f, k) => {
      for (let y = Math.floor(f.y - f.fh); y <= f.y; y++) for (let x = Math.floor(f.x - f.fw - 1); x <= Math.ceil(f.x + f.fw + 1); x++) {
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        const h = (f.y + 0.5 - y) / (f.fh + 0.5);
        if (h > 1) continue; // above the flame's tip (the teardrop has no width there)
        const width = (1 - h) * f.fw * (0.7 + 0.3 * h) + 0.35;
        const n = noise2(x * 0.9, y * 0.8 + t * 6, f.seed) * 0.6 + noise2(x * 1.8, y * 1.6 + t * 9, f.seed + 3) * 0.4;
        const e = 1 - Math.abs(x - f.x - Math.sin(t * 3 + y * 0.8 + f.a) * h * 0.8) / width;
        const v = e * 1.2 - h * 0.6 + (n - 0.5) * 0.9;
        if (v <= 0.05) continue;
        const i = y * W + x, key = KEYS[FIRE + clamp(Math.floor(v * 10 * flick[k]), 0, 9)];
        paint(i, key, STAR_PEAK * clamp(0.3 + 0.7 * v * flick[k]));
      }
    });
    //    sparks rising a little way and fading
    for (const s of sparks) {
      const life = (t * 0.35 * s.sp + s.off) % 1;
      const x = Math.round(s.f.x + Math.sin(s.ph + t * 1.5) * (0.5 + life * 1.5) + s.sway * life * 4);
      const y = Math.round(s.f.y - s.f.fh + 1 - life * 8);
      if (x < 0 || x >= W || y < 0 || Math.sin(t * 20 + s.ph * 7) <= -0.3) continue;
      const i = y * W + x, key = KEYS[FIRE + clamp(9 - Math.floor(life * 8), 3, 9)];
      paint(i, key, STAR_PEAK * (1 - life * 0.7));
    }
    const text = [], col = [];
    for (let y = 0; y < H; y++) {
      let tr = "", cr = "";
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (R[i] === "_") { tr += " "; cr += " "; } else { tr += LEVELS[lv[i]]; cr += ck[i]; }
      }
      text.push(tr); col.push(cr);
    }
    return { text: text.join("\n"), color: col.join("\n") };
  };
}
