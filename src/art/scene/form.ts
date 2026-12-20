// Smooth form shading (the Commons technique study 2, 2026-12-20): a broad smooth gradient across a primitive solid,
// with a crisp step only where light meets shade. The study measured the shipped heroes that read as B (Bulk Buy's
// egg, Slow Flyers' balloon, Lunch Rush's coin, and Hydra Peel's globe and Sea Salt's foot beside them) against the
// stalled glazes: the shipped glossy heroes turn their tone smoothly across the body (values.ts `ramp`: the egg 91,
// the balloon 35, the coin 20; Hydra Peel and Sea Salt 29 and 34) and keep their hard steps to the terminator and the
// marks; the study's stalled glazes were painted in six hard bands (`Math.round(heat * 6) / 6`; ramp 2 and 6), which reviewers called "posterised", "banded" and "painted, not china".
//
//   formTone(n, o, nv)     a lit solid's tone, 0 (its deepest shade) … 1 (its crown), from its normal: a broad eased
//                          ramp over the lit side, ONE crisp step at the terminator, a smooth shade side that lifts a
//                          little at its limb (the bounce)
//   rampOf(stops)          a colour ramp through (t, colour) stops, smooth (monotone cubic per channel, so no kinks
//                          for the eye to read as bands), baked to a 256-entry table: the hue turns through the stops
//   sheen(rv, dir, o)      a glint that isn't a sticker: a small crisp core inside a broad soft bloom, both 0…1; tint
//                          the bloom with the body's own colour
//   dither(x, y)           ±0.5 in a channel, by position: a slow ramp then doesn't contour into 8-bit bands
//
// Shade a glossy solid as `rampOf(stops)(formTone(n, o, nv))`, then lay its marks (cracks, creases, a mirrored band)
// and its glints over that. Keep anything that should read as a hard shape hard (the terminator, ink, marks, a
// mirrored band): what goes smooth is only the body between them. Costs a few multiplies a sample; the table is 3 KB.

import { type RGB, hash, sat } from './pixels';
import { type V3, dot } from './march';

export interface FormOpts {
  /** Towards the key light (unit). */
  key: V3;
  /** Where light meets shade, as N·L (default 0.1): the one crisp step. */
  at?: number;
  /** The step's width in N·L (default 0.05): crisp at the card's scale, never a stair of pixels. */
  edge?: number;
  /** The shade side's top tone (default 0.3); the lit side starts `drop` above it (default 0.18). */
  shadeTop?: number;
  drop?: number;
  /** The N·L at which the lit side reaches its crown (default 0.9; over `at`). */
  crown?: number;
  /** The lit ramp's ease (default 1.6): over 1 keeps more of the lit side in its upper tones, a broad lit body
   *  with the fall near the terminator. */
  ease?: number;
  /** How much the shade side lifts at the limb, where it turns from the view (0…1 of `shadeTop`, default 0.35). */
  bounce?: number;
}

/** A lit solid's tone at normal `n` (unit) seen with facing `nv` (−d·n, 0 at the limb … 1 facing us): 0 … 1. */
export function formTone(n: V3, o: FormOpts, nv = 1): number {
  const at = o.at ?? 0.1;
  const edge = o.edge ?? 0.05;
  const top = o.shadeTop ?? 0.3;
  const lo = top + (o.drop ?? 0.18);
  const crown = o.crown ?? 0.9;
  const ease = o.ease ?? 1.6;
  const l = dot(n, o.key);
  // the lit side: a broad eased ramp from the step to the crown
  const t = sat((l - at) / (crown - at));
  const lit = lo + (1 - lo) * (1 - (1 - t) ** ease);
  // the shade side: smooth from the far side up to its top at the step, lifted at the limb
  const s = sat((l + 1) / (1 + at));
  const lift = (o.bounce ?? 0.35) * (1 - sat(nv)) ** 2;
  const shade = top * Math.min(1, s * s * (1 - lift) + lift);
  // the one crisp step
  const k = sat((l - (at - edge / 2)) / edge);
  return shade + (lit - shade) * (k * k * (3 - 2 * k));
}

/** A smooth colour ramp through `stops` ([t, colour], two or more, t rising from 0 to 1; colours may run hot, over
 *  255): a monotone cubic through each channel (no overshoot, no kink at a stop), baked to 256 entries. */
export function rampOf(stops: [number, RGB][]): (t: number) => RGB {
  if (stops.length < 2) throw new Error('rampOf: two stops or more');
  const N = 256;
  const lut = new Float32Array(N * 3);
  const ts = stops.map((s) => s[0]);
  for (let c = 0; c < 3; c++) {
    const ys = stops.map((s) => s[1][c]);
    const m = ts.length;
    // Fritsch–Carlson slopes
    const dk: number[] = [];
    for (let i = 0; i < m - 1; i++) dk.push((ys[i + 1] - ys[i]) / (ts[i + 1] - ts[i] || 1));
    const sl: number[] = ts.map((_, i) => (i === 0 ? dk[0] : i === m - 1 ? dk[m - 2] : dk[i - 1] * dk[i] <= 0 ? 0 : (dk[i - 1] + dk[i]) / 2));
    for (let i = 0; i < m - 1; i++) {
      if (dk[i] === 0) {
        sl[i] = 0;
        sl[i + 1] = 0;
        continue;
      }
      const a = sl[i] / dk[i];
      const b = sl[i + 1] / dk[i];
      const h = a * a + b * b;
      if (h > 9) {
        const tau = 3 / Math.sqrt(h);
        sl[i] = tau * a * dk[i];
        sl[i + 1] = tau * b * dk[i];
      }
    }
    for (let q = 0; q < N; q++) {
      const t = q / (N - 1);
      let i = 0;
      while (i < m - 2 && t > ts[i + 1]) i++;
      const hseg = ts[i + 1] - ts[i] || 1;
      const u = sat((t - ts[i]) / hseg);
      const u2 = u * u;
      const u3 = u2 * u;
      lut[q * 3 + c] =
        (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * hseg * sl[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * hseg * sl[i + 1];
    }
  }
  return (t: number): RGB => {
    const f = sat(t) * (N - 1);
    const i = Math.min(N - 2, Math.floor(f));
    const u = f - i;
    const a = i * 3;
    return [lut[a] + (lut[a + 3] - lut[a]) * u, lut[a + 1] + (lut[a + 4] - lut[a + 1]) * u, lut[a + 2] + (lut[a + 5] - lut[a + 2]) * u];
  };
}

/** A glint along mirror ray `rv` from a light in direction `dir` (unit): [core, bloom], each 0…1. `core` is the
 *  crisp highlight's half-angle (radians, default 0.06), `bloom` the soft sheen's (default 0.28). Lay the bloom in the
 *  body's own colour, hotter, and the core near-white: a highlight that sits in the glaze, not on it. */
export function sheen(rv: V3, dir: V3, o: { core?: number; bloom?: number } = {}): [number, number] {
  const c = dot(rv, dir);
  const a = Math.acos(Math.max(-1, Math.min(1, c)));
  const core = o.core ?? 0.06;
  const bloom = o.bloom ?? 0.28;
  const kc = sat((core * 1.15 - a) / (core * 0.3));
  const kb = sat(1 - a / bloom);
  return [kc * kc * (3 - 2 * kc), kb * kb];
}

/** ±0.5 by position, a new value every quarter unit of what it's given (pass card units scaled up, e.g. × 90, for a
 *  value about every sample): add it to each channel of a slow ramp. */
export const dither = (x: number, y: number): number => hash(Math.floor(x * 4), Math.floor(y * 4)) - 0.5;
