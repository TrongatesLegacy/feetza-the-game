// A Common's values, measured (the Commons technique study, 2026-12-20): the numbers that separated the Commons that
// shipped at fidelity B from the ones that stalled at B-, worked out on a card's still so a painter sees them from
// the first paint instead of hearing them from a reviewer. Dev only: the card loop prints them (`--hero`); nothing in
// the game calls this.
//
// Measured on 6 shipped Commons (Slow Flyers, Bulk Buy, Lunch Rush, Napkin Ninja, Cast-Iron Peel, Spatula Swipe), 10
// stalled ones (batches 47 to 51) and the Epic and Rare references, each hero masked by hand. Every stalled card
// missed at least one of the hero's targets (crown, wash, hue shift); five of the six shipped missed none. All in
// CIE L* (0 black … 100 white) and C* (chroma), the hero's ink lines left out.
//
// Necessary, not sufficient: the study's two cards (Sugar High reworked over four passes, Napkin Snap painted fresh
// over two) met every target and still stopped at B- ("close to B"); what held them was finish the numbers don't see
// (the glaze's material marks, the secondaries' and the backdrop's detail). Meet the targets from the first paint so
// the review is about finish, not form. The Epics and Rares (feet, lit from outside) miss the hue and crown targets
// and pass: the targets are for a Common whose hero is its own light.
//
//   crown   the hero's brightest quarter, its mean L*: at least 86 (shipped 88–99; the stalled meatball, cheese wheel
//           and beetle 73–80: no hot core, the glow "one flat family").
//   shade   the hero's darkest quarter, its mean L*: at most 50, and 45 or more under the crown (shipped 5–47 and
//           52–88 under; Garlic Dip's pot 73 and 26: a lamp with no form).
//   hue     how far the hue turns from the hero's mid-light (its 50th–75th percentile) to its darkest quarter, in
//           degrees: at least 25 (shipped 28–67, gold to red-brown or plum; the stalled glazes 2–23: pink to dark
//           pink, orange to dark orange, "a step or two darker").
//   wash    the share of the hero that is pale near-white (L* 88+, C* under 25): at most 20% (shipped 5–19%; the
//           stalled glowing pot, bowl, canister, meringues and pins 26–51%: "near-white over most of the body").
//   marks   the share of the hero's inside (its outline eroded) with a hard edge (an L* gradient over 12 a pixel, by central differences: a clean
//           step of about 24 across two pixels) at the
//           205 px shop crop: at least 7% (shipped 8–31%; the stalled meatball's lumps 3%: lost at shop size).
//   lit     the share of everything but the hero brighter than L* 45: at least 12% (shipped 11–39%, the
//           references 12–55%; the stalled bowl, pins, wheel and meringues 5–10%: "a flat dark surround").
//   pool    the share of the picture's brightest 3% inside the 1.3:1 shop crop (its middle 390 × 300): at least
//           90% (the stalled pesto's pool 42%: outside the crop).
//   ramp    (the second study, 2026-12-20) of the hero's inside where its tone turns (a 9 × 9 patch, clear of its ink,
//           spanning 3 L* or more), the share that turns smoothly (no step across two pixels carrying half the
//           patch's change): at least 15 (five of the six shipped 16–91: Bulk Buy's egg 91, Slow Flyers' balloon 35, Lunch Rush's
//           coin 20; Hydra Peel, Pizza Drone and Sea Salt 26–34; the ten stalled 0–14, the first study's Sugar High
//           and Napkin Snap 2 and 6: glazes painted in six hard bands, "posterised", "banded"). A smooth glossy solid
//           (china, glaze, an egg, a coin, glass) wants 25 or more, its hard steps only at the terminator and its
//           marks; a carved or grained hero can sit lower (the sixth, Napkin Ninja's flesh, 10: its grain carries the form).
//           `form.ts` paints the smooth ramp.

/** A hero's mask: ellipses in the card's units (560 × 300 for a window card). */
export type HeroEllipse = [cx: number, cy: number, rx: number, ry: number];

export interface CardValues {
  crown: number;
  shade: number;
  hue: number;
  wash: number;
  marks: number;
  lit: number;
  pool: number;
  ramp: number;
  /** Not targets: the hero's pixels measured (0: the mask missed it, every hero measure 0) and whether its mid-light or
   *  darkest quarter is near-grey (its mean a*, b* under 5 from grey), the hue turn then meaningless. */
  heroPx?: number;
  hueGrey?: boolean;
}

type ValueKey = Exclude<keyof CardValues, 'heroPx' | 'hueGrey'>;

/** The targets (see the header; the crown − shade gap is checked apart, in valueLines): a measure and whether it must be at least (1) or at most (-1) the value. */
export const VALUE_TARGETS: Record<ValueKey, [number, 1 | -1, string]> = {
  crown: [86, 1, "the hero's hottest quarter, L*"],
  shade: [50, -1, "its darkest quarter, L*"],
  hue: [25, 1, 'the hue turns into the shade, degrees'],
  wash: [20, -1, 'pale near-white on the hero, %'],
  marks: [7, 1, 'hard marks on the hero at shop size, %'],
  lit: [12, 1, 'the surround lit past L* 45, %'],
  pool: [90, 1, 'the brightest 3% inside the shop crop, %'],
  ramp: [15, 1, "the hero's tone turning smoothly, not in bands, %"],
};

/** sRGB (0–255) to CIE L*, a*, b* (D65), into the planes at i. */
function lab(r: number, g: number, b: number, Lp: Float32Array, Ap: Float32Array, Bp: Float32Array, i: number): void {
  const f = (c: number) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const R = f(r);
  const G = f(g);
  const B = f(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089;
  const h = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  Lp[i] = 116 * h(Y) - 16;
  Ap[i] = 500 * (h(X) - h(Y));
  Bp[i] = 200 * (h(Y) - h(Z));
}

/** L*, a*, b* planes of a canvas drawn at w × h. */
function planes(src: CanvasImageSource, w: number, h: number): { L: Float32Array; A: Float32Array; B: Float32Array } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h);
  const A = new Float32Array(w * h);
  const B = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) lab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], L, A, B, i);
  return { L, A, B };
}

const inside = (hero: HeroEllipse[], x: number, y: number): boolean =>
  hero.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);

/** A box filter's max (or min) over a (2r+1)² window, separable: rows then columns. */
function boxExtreme(src: Float32Array, w: number, h: number, r: number, max: boolean): Float32Array {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const pick = max ? Math.max : Math.min;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = src[y * w + x];
      for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) v = pick(v, src[y * w + i]);
      tmp[y * w + x] = v;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = tmp[y * w + x];
      for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++) v = pick(v, tmp[j * w + x]);
      out[y * w + x] = v;
    }
  }
  return out;
}

/** The ramp measure (see the header): of the hero's patches whose tone turns, the share where no step across two
 *  pixels (a central difference) carries half the patch's change. Patches within 5 px of an ink line or over L* 96
 *  (a white band, flat by design) are left out. */
function rampShare(L: Float32Array, mask: Uint8Array, W: number, H: number): number {
  const R = 4;
  const jump = new Float32Array(W * H);
  const inkF = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const gx = Math.abs(L[y * W + Math.min(W - 1, x + 1)] - L[y * W + Math.max(0, x - 1)]);
      const gy = Math.abs(L[Math.min(H - 1, y + 1) * W + x] - L[Math.max(0, y - 1) * W + x]);
      jump[i] = Math.max(gx, gy);
      inkF[i] = L[i] < 10 ? 1 : 0;
    }
  }
  const hi = boxExtreme(L, W, H, R, true);
  const lo = boxExtreme(L, W, H, R, false);
  const jm = boxExtreme(jump, W, H, R, true);
  // (dark ink within R + 1 px: a patch touching a line measures the line)
  const near = boxExtreme(inkF, W, H, R + 1, true);
  let turn = 0;
  let smoothN = 0;
  for (let i = 0; i < W * H; i++) {
    if (!mask[i] || near[i] || L[i] >= 96) continue;
    const rg = hi[i] - lo[i];
    if (rg < 3) continue;
    turn++;
    if (jm[i] < 0.5 * rg) smoothN++;
  }
  return (100 * smoothN) / Math.max(1, turn);
}

/** Measure a window card's still (`still` any size, drawn at 560 × 300), its hero the `hero` ellipses. */
export function cardValues(still: CanvasImageSource, hero: HeroEllipse[]): CardValues {
  const W = 560;
  const H = 300;
  const { L, A, B } = planes(still, W, H);
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = inside(hero, x + 0.5, y + 0.5) ? 1 : 0;
  // ink: a dark pixel (L* under 10) within 2 px of a lit one (a line, or a dark area's edge), left out of the hero
  const ink = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (L[y * W + x] >= 10) continue;
      let near = false;
      for (let j = -2; j <= 2 && !near; j++) {
        for (let i = -2; i <= 2; i++) {
          const xx = x + i;
          const yy = y + j;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H && L[yy * W + xx] >= 20) {
            near = true;
            break;
          }
        }
      }
      if (near) ink[y * W + x] = 1;
    }
  }
  let hN = 0;
  for (let i = 0; i < W * H; i++) if (mask[i] && !ink[i]) hN++;
  const sorted = new Float32Array(hN);
  for (let i = 0, k = 0; i < W * H; i++) if (mask[i] && !ink[i]) sorted[k++] = L[i];
  sorted.sort();
  const pct = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor((q / 100) * sorted.length))] ?? 0;
  const q25 = pct(25);
  const q50 = pct(50);
  const q75 = pct(75);
  let lo = 0;
  let loN = 0;
  let hi = 0;
  let hiN = 0;
  let wash = 0;
  const loAB = [0, 0];
  const midAB = [0, 0];
  let midN = 0;
  for (let i = 0; i < W * H; i++) {
    if (!mask[i] || ink[i]) continue;
    const l = L[i];
    if (l <= q25) {
      lo += l;
      loN++;
      loAB[0] += A[i];
      loAB[1] += B[i];
    }
    if (l >= q75) {
      hi += l;
      hiN++;
    }
    if (l >= q50 && l < q75) {
      midAB[0] += A[i];
      midAB[1] += B[i];
      midN++;
    }
    if (l >= 88 && Math.hypot(A[i], B[i]) < 25) wash++;
  }
  const ang = (v: number[]) => Math.atan2(v[1], v[0]);
  let dh = Math.abs(ang(loAB) - ang(midAB));
  if (dh > Math.PI) dh = 2 * Math.PI - dh;
  // the surround lit; the brightest 3%'s place
  let litN = 0;
  let sN = 0;
  for (let i = 0; i < W * H; i++) {
    if (mask[i]) continue;
    sN++;
    if (L[i] > 45) litN++;
  }
  const all = Float32Array.from(L).sort();
  const t97 = all[Math.floor(0.97 * all.length)];
  let hot = 0;
  let hotIn = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (L[y * W + x] < t97) continue;
      hot++;
      if (x >= 85 && x < 475) hotIn++;
    }
  }
  // marks at the shop crop's scale (its 390 card units at 205 px)
  const K = 205 / 390;
  const sw = Math.round(W * K);
  const sh = Math.round(H * K);
  const s = planes(still, sw, sh).L;
  let mN = 0;
  let mHit = 0;
  const E = 3;
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      // inside the hero by E px all round (its outline left out)
      let deep = true;
      for (const [i, j] of [
        [E, 0],
        [-E, 0],
        [0, E],
        [0, -E],
        [0, 0],
      ]) {
        if (!inside(hero, (x + i + 0.5) / K, (y + j + 0.5) / K)) {
          deep = false;
          break;
        }
      }
      if (!deep) continue;
      mN++;
      const gx = (s[y * sw + x + 1] - s[y * sw + x - 1]) / 2;
      const gy = (s[(y + 1) * sw + x] - s[(y - 1) * sw + x]) / 2;
      if (Math.hypot(gx, gy) > 12) mHit++;
    }
  }
  const ramp = rampShare(L, mask, W, H);
  return {
    crown: hiN ? hi / hiN : 0,
    shade: loN ? lo / loN : 0,
    hue: (dh * 180) / Math.PI,
    wash: (100 * wash) / Math.max(1, hN),
    marks: (100 * mHit) / Math.max(1, mN),
    lit: (100 * litN) / Math.max(1, sN),
    pool: (100 * hotIn) / Math.max(1, hot),
    ramp,
    heroPx: hN,
    hueGrey: Math.hypot(loAB[0], loAB[1]) / Math.max(1, loN) < 5 || Math.hypot(midAB[0], midAB[1]) / Math.max(1, midN) < 5,
  };
}

/** The card loop's lines: each measure against its target, a miss flagged. */
export function valueLines(v: CardValues): string[] {
  const miss: string[] = [];
  const parts = (Object.keys(VALUE_TARGETS) as ValueKey[]).map((k) => {
    const [t, dir] = VALUE_TARGETS[k];
    const ok = dir > 0 ? v[k] >= t : v[k] <= t;
    if (!ok) miss.push(`${k} (${VALUE_TARGETS[k][2]}: ${dir > 0 ? 'at least' : 'at most'} ${t})`);
    return `${k} ${v[k].toFixed(0)}${ok ? '' : '!'}`;
  });
  const gap = v.crown - v.shade;
  if (gap < 45) miss.push(`the crown only ${gap.toFixed(0)} over the shade (45 or more)`);
  if (v.heroPx === 0) miss.unshift('the hero mask is empty (check --hero): every hero measure reads 0');
  else if (v.hueGrey) miss.push('hue unreliable: the mid-light or darkest quarter is near-grey');
  return [`values: ${parts.join(', ')} (crown − shade ${gap.toFixed(0)})`, ...(miss.length ? [`  ← off target: ${miss.join('; ')}`] : [])];
}
