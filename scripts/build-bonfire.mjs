/*
 * build-bonfire.mjs: turns "bonfire of dreams.png" into an ASCII Magic piece
 * (src/ascii/pieces/bonfire-of-dreams.data.js) on the same 192 x 108 square-cell
 * grid, palette scheme and level encoding as cliff-lighthouse-night.
 *
 *   node scripts/build-bonfire.mjs [--debug <dir>]
 *
 * Per cell it stores: a palette key (colour), a level 0-7 (ink, read back by the
 * dots look) and a role: s = blue sky backdrop, * = star, + = star halo, . = rest.
 */
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'bonfire of dreams.png');
const OUT = path.join(ROOT, 'src/ascii/pieces/bonfire-of-dreams.data.js');
const W = 192, H = 108;
const KEYS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const debugDir = process.argv.includes('--debug') ? process.argv[process.argv.indexOf('--debug') + 1] : null;

const { data: px, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const IW = info.width, IH = info.height;
const Y = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

// 1. per-cell area mean, plus the brightest pixel (stars are smaller than a cell)
const mean = new Float32Array(W * H * 3), peak = new Float32Array(W * H * 4); // r g b lum
for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
  const x0 = Math.floor((cx * IW) / W), x1 = Math.floor(((cx + 1) * IW) / W);
  const y0 = Math.floor((cy * IH) / H), y1 = Math.floor(((cy + 1) * IH) / H);
  let r = 0, g = 0, b = 0, n = 0, best = -1, br = 0, bg = 0, bb = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * IW + x) * 3, pr = px[i], pg = px[i + 1], pb = px[i + 2];
    r += pr; g += pg; b += pb; n++;
    const l = Y(pr, pg, pb);
    if (l > best) { best = l; br = pr; bg = pg; bb = pb; }
  }
  const c = cy * W + cx;
  mean[c * 3] = r / n; mean[c * 3 + 1] = g / n; mean[c * 3 + 2] = b / n;
  peak[c * 4] = br; peak[c * 4 + 1] = bg; peak[c * 4 + 2] = bb; peak[c * 4 + 3] = best;
}

// 2. the blue backdrop: strongly blue cells, flood-filled from the open sky so the
//    blue rim light on the trunk and the far hills stay out of it
const HORIZON = 87; // the far hills start here on the right
const blueish = (c) => {
  const r = mean[c * 3], g = mean[c * 3 + 1], b = mean[c * 3 + 2];
  return b >= 48 && b > r * 1.7 && b > g * 1.3;
};
const role = new Array(W * H).fill('.');
const stack = [];
for (let x = 0; x < W; x++) if (blueish(x)) stack.push(x); // top row
for (let y = 0; y < HORIZON; y++) for (const x of [0, W - 1]) if (blueish(y * W + x)) stack.push(y * W + x); // side edges
while (stack.length) {
  const c = stack.pop();
  if (role[c] === 's') continue;
  role[c] = 's';
  const x = c % W, y = (c / W) | 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || nx >= W || ny < 0 || ny >= HORIZON) continue;
    const n = ny * W + nx;
    if (role[n] !== 's' && blueish(n)) stack.push(n);
  }
}
// sky cells whose peak pixel is much brighter than the cell around it hold a star
const rgb = new Float32Array(W * H * 3);
rgb.set(mean);
const stars = [];
for (let c = 0; c < W * H; c++) {
  if (role[c] !== 's') continue;
  const lumMean = Y(mean[c * 3], mean[c * 3 + 1], mean[c * 3 + 2]);
  const lift = peak[c * 4 + 3] - lumMean;
  if (lift > 0.38) stars.push({ c, lift });
}
// keep one star per little cluster (the brightest), so each reads as one point
stars.sort((a, b) => b.lift - a.lift);
const taken = new Set();
const kept = [];
for (const s of stars) {
  const x = s.c % W, y = (s.c / W) | 0;
  let near = false;
  for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (taken.has((y + dy) * W + x + dx)) { near = true; break; }
  if (near) continue;
  taken.add(s.c); kept.push(s);
}
// The dots renderer scales each frame to its 98.5th-percentile brightness. Too many stars
// would become that percentile and cancel their own pulse, so keep the brightest few, as
// the lighthouse does (120), and let the lit foreground set the scale.
const MAX_STARS = Number(process.env.MAX_STARS || 170), BIG_STARS = 16;
kept.length = Math.min(kept.length, MAX_STARS);
const halo = [0x8a, 0xa0, 0xc8]; // the lighthouse's halo blue
for (const [rank, s] of kept.entries()) {
  const c = s.c, big = rank < BIG_STARS;
  // star colour: the peak pixel pushed toward white, like the lighthouse's pale stars
  const pr = peak[c * 4], pg = peak[c * 4 + 1], pb = peak[c * 4 + 2], mx = Math.max(pr, pg, pb, 1);
  for (let k = 0; k < 3; k++) rgb[c * 3 + k] = Math.min(255, [pr, pg, pb][k] * (232 / mx) * 0.8 + 238 * 0.2);
  role[c] = '*';
  if (!big) continue;
  const x = c % W, y = (c / W) | 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = (y + dy) * W + x + dx;
    if (x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H || role[n] !== 's') continue;
    for (let k = 0; k < 3; k++) rgb[n * 3 + k] = halo[k] * 0.7 + rgb[n * 3 + k] * 0.3;
    role[n] = '+';
  }
}

// 2b. the camp: warm, firelit cells in the bottom right (the tents), role f, and the
//     spots where its fires burn, the hottest points of the glow spread across the camp
const warm = (r, g, b) => r > 90 && r > b * 1.6 && r > g * 1.05;
for (let c = 0; c < W * H; c++) {
  const x = c % W, y = (c / W) | 0;
  if (role[c] === '.' && y >= 90 && x >= 100 && warm(mean[c * 3], mean[c * 3 + 1], mean[c * 3 + 2])) role[c] = 'f';
}
const heat = (x, y) => { // warm brightness, softened over a 3 x 3 block so one bright tent roof doesn't win
  let s = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const c = (y + dy) * W + x + dx;
    if (x + dx < 0 || x + dx >= W || y + dy >= H || role[c] !== 'f') continue;
    s += mean[c * 3] - mean[c * 3 + 2] * 0.5;
  }
  return s;
};
const spots = [];
for (let c = 0; c < W * H; c++) if (role[c] === 'f') spots.push({ x: c % W, y: (c / W) | 0, h: heat(c % W, (c / W) | 0) });
spots.sort((a, b) => b.h - a.h);
const NFIRES = 6, FIRE_GAP = 8;
const fires = [];
for (const s of spots) {
  if (fires.length >= NFIRES) break;
  if (fires.some((f) => Math.abs(f[0] - s.x) < FIRE_GAP)) continue; // spread along the camp
  fires.push([s.x, s.y]);
}
fires.sort((a, b) => a[0] - b[0]);

// 3. palette: k-means over the cell colours (stars weighted up so they get their own entries).
//    52 colours leaves 10 of the 62 keys for the flame colours the piece adds.
const NPAL = 52;
const samples = [];
for (let c = 0; c < W * H; c++) {
  const s = [rgb[c * 3], rgb[c * 3 + 1], rgb[c * 3 + 2]];
  samples.push(s);
  if (role[c] === '*') for (let k = 0; k < 6; k++) samples.push(s);
}
const dist = (p, q) => (p[0] - q[0]) ** 2 * 0.3 + (p[1] - q[1]) ** 2 * 0.59 + (p[2] - q[2]) ** 2 * 0.11;
// k-means++ seeding with a fixed generator, so rebuilding gives the same file
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const cent = [samples[Math.floor(rnd() * samples.length)].slice()];
const dmin = samples.map((s) => dist(s, cent[0]));
while (cent.length < NPAL) {
  let sum = 0; for (const d of dmin) sum += d;
  let r = rnd() * sum, i = 0;
  for (; i < samples.length - 1; i++) { r -= dmin[i]; if (r <= 0) break; }
  cent.push(samples[i].slice());
  for (let j = 0; j < samples.length; j++) dmin[j] = Math.min(dmin[j], dist(samples[j], cent[cent.length - 1]));
}
const assign = new Int32Array(samples.length);
for (let iter = 0; iter < 25; iter++) {
  const acc = cent.map(() => [0, 0, 0, 0]);
  for (let j = 0; j < samples.length; j++) {
    let best = 0, bd = Infinity;
    for (let k = 0; k < cent.length; k++) { const d = dist(samples[j], cent[k]); if (d < bd) { bd = d; best = k; } }
    assign[j] = best; const a = acc[best]; a[0] += samples[j][0]; a[1] += samples[j][1]; a[2] += samples[j][2]; a[3]++;
  }
  for (let k = 0; k < cent.length; k++) if (acc[k][3]) cent[k] = [acc[k][0] / acc[k][3], acc[k][1] / acc[k][3], acc[k][2] / acc[k][3]];
}
// sort dark to light so the keys read sensibly
cent.sort((p, q) => Y(...p) - Y(...q));
const PAL = cent.map((c) => c.map((v) => Math.round(Math.min(255, Math.max(0, v)))));
const LUM = PAL.map((c) => Y(...c));
const nearest = (r, g, b) => { let best = 0, bd = Infinity; for (let k = 0; k < PAL.length; k++) { const d = dist([r, g, b], PAL[k]); if (d < bd) { bd = d; best = k; } } return best; };

// 4. key + level per cell, the same rule the lighthouse uses in its finish()
const color = [], level = [], roles = [];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
for (let y = 0; y < H; y++) {
  let cr = '', lr = '', rr = '';
  for (let x = 0; x < W; x++) {
    const c = y * W + x, r = rgb[c * 3], g = rgb[c * 3 + 1], b = rgb[c * 3 + 2];
    const k = nearest(r, g, b), l = Y(r, g, b);
    const lv = l > 0.86 ? 7 : clamp(Math.round(5 + (l - LUM[k]) * 12), 3, 6);
    cr += KEYS[k]; lr += role[c] === '*' ? '7' : String(lv); rr += role[c];
  }
  color.push(cr); level.push(lr); roles.push(rr);
}

const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `/* Generated by scripts/build-bonfire.mjs from "bonfire of dreams.png". Do not edit by hand. */
export const palette = ${JSON.stringify(PAL.map(hex))};
export const color = ${JSON.stringify(color, null, 0).replace(/","/g, '",\n"')};
export const level = ${JSON.stringify(level, null, 0).replace(/","/g, '",\n"')};
export const role = ${JSON.stringify(roles, null, 0).replace(/","/g, '",\n"')};
/** Fire spots in the camp, [column, row] of each flame's base. */
export const fires = ${JSON.stringify(fires)};
`);
console.log(`wrote ${path.relative(ROOT, OUT)}: ${PAL.length} colours, ${role.filter((r) => r === 's').length} sky cells, ${kept.length} stars, ${role.filter((r) => r === 'f').length} camp cells, fires at ${JSON.stringify(fires)}`);

if (debugDir) { // mask preview: sky blue, stars white, halo cyan, rest from the picture dimmed
  const img = Buffer.alloc(W * H * 3);
  for (let c = 0; c < W * H; c++) {
    const v = role[c] === 's' ? [40, 60, 200] : role[c] === '*' ? [255, 255, 255] : role[c] === '+' ? [0, 200, 200] : role[c] === 'f' ? [255, 120, 0] : [mean[c * 3] * 0.5, mean[c * 3 + 1] * 0.5, mean[c * 3 + 2] * 0.5];
    img[c * 3] = v[0]; img[c * 3 + 1] = v[1]; img[c * 3 + 2] = v[2];
  }
  for (const [fx, fy] of fires) { const c = fy * W + fx; img[c * 3] = 255; img[c * 3 + 1] = 255; img[c * 3 + 2] = 0; }
  await sharp(img, { raw: { width: W, height: H, channels: 3 } }).resize(W * 5, H * 5, { kernel: 'nearest' }).png().toFile(path.join(debugDir, 'mask.png'));
}
