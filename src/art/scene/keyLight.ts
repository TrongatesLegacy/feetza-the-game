// The lighting pass (Rare pilot, 2026-12-14): one strong light a card is built round, as the Epics that pass are lit.
//
// What Hydra Peel and Pizza Drone do in code, and the Rare runs' stills didn't (they were evenly lit, one brown value):
// - a dark, saturated surround: the walls and sky are painted near black in the light's own family (Hydra's walls
//   #2a1a22, Pizza Drone's sky #060a18) and a vignette of 0.45 in a coloured dark pulls the edges further down;
// - the light's glow laid over the world with 'lighter' at several radii (Hydra: 300 on the wall, 220 on the rug, the
//   globe's 1.3× spill), so the surfaces near it carry its colour and the far ones fall away;
// - every form near it lit on the side towards it and rimmed in its colour (the feet's VIOLET rims of a = 1, w = 5; the
//   pouffe's and the beanbag's violet gradients on the side facing the globe), a complementary colour in the shade
//   (Hydra's orange rug bounce against the violet; Pizza Drone's warm moon against the teal beam);
// - firm, dark contact shadows (groundShadow at 0.6–0.8 in a near-black), so nothing floats;
// - the subject the brightest and most saturated thing in the window, with a white-hot heart.
//
// `keyLight(source)` gives a card that whole treatment from one description of its light. Use, in order:
//   const L = keyLight({ x, y, col: '#ffb43a', reach: 260, dark: '#0a0812', fill: '#34407a' });
//   backdrop layers … then L.surround(ctx)       the world falls away into the dark from the light
//   L.bloom(ctx)                                 the light's own glow (wide colour haze, bloom, white-hot heart)
//   L.pool(ctx, x, y, rx, ry)                    where it lands on a floor or a wall
//   L.lit(ctx, box, (c) => prop(c))              a prop painted, then lit by it: its shade in the fill, its near side
//                                                in the light's colour falling off with distance, a rim on its edges
//                                                facing the light (call it per form, so every form gets its own rim)
//   L.contact(ctx, x, y, rx, ry)                 a firm contact shadow, thrown away from the light
//   L.cast(ctx, path, at, dist, soft)            a shape's shadow on the surface behind, thrown away from the light
//   L.foot([x, y])                               a FootLight for a roster foot standing there (litFoot's `light`)
//   grade: L.grade(frame), shade: L.shade(frame) the card's grade (warm towards the light, cool and richer away) and
//                                                its vignette centred on the light, in the surround's colour
// Everything is plain canvas work at paint time: nothing here runs a frame, so it costs a Rare's still nothing live.

import type { FootLight } from './litFoot';
import { type Box, type Ctx, H, type PathFn, W, ao, glowAt, lightPool, trace } from './kit';
import { pxPerUnit } from '../style/kit';
import { type RelightLight, relight } from './light';
import { mix, rgba } from '../util';

/** The one light a card is built round. */
export interface KeySource {
  /** Where it is (card units): the open chest's mouth, the globe's heart, the sun behind the snail. */
  x: number;
  y: number;
  /** Its colour, saturated (gold '#ffb43a', plasma '#c060ff', dawn '#ffa860'). Every colour here is '#rrggbb'. */
  col: string;
  /** How far it carries (card units): past this the world is in the surround. */
  reach: number;
  /** The surround: a deep dark in a colour of its own (a navy, a plum, a bottle green), never plain black or brown. */
  dark: string;
  /** The light in the shade (the sky's, the moon's): a cooler colour than `col`, mid-dark. */
  fill: string;
  /** The rim's colour (default `col` towards white; the rigs' `rim` options are strengths, 0…1) and the light's white-hot heart (default nearly white). */
  rimCol?: string;
  hot?: string;
}

export interface LitOpts {
  /** The light's strength on it (0…1, default 1) and how far it carries across it (default: to its far corner). */
  a?: number;
  reach?: number;
  /** The rim's strength (0…1, default 0.9) and width (card units, default 3). */
  rim?: number;
  rimW?: number;
  /** How much of the fill its shade keeps (0 black … 1 the fill as is; default 0.85). */
  shadeK?: number;
  /** No rim below this y (card units): where it goes on behind something in front. */
  cut?: number;
  /** Other lights on it besides the key (relight's): a cool fill rimming its far side, a fire's bounce. */
  also?: RelightLight[];
}

export interface KeyRig extends Required<KeySource> {
  /** The unit vector from (x, y) towards the light. */
  towards(x: number, y: number): [number, number];
  /** The world falls away into the surround from the light: multiplied over what's painted in `box` (default the window). */
  surround(ctx: Ctx, a?: number, box?: Box): void;
  /** The light's glow: a wide haze in its colour, a bloom and a white-hot heart (added). `r` the bloom's radius. */
  bloom(ctx: Ctx, a?: number, r?: number): void;
  /** Where it lands on a surface (added). */
  pool(ctx: Ctx, x: number, y: number, rx: number, ry: number, a?: number): void;
  /** A form painted by `paint` (inside `box`) and lit by the light: shade in the fill, the light's colour on the side
   *  towards it, a rim on the edges facing it. */
  lit(ctx: Ctx, box: Box, paint: (c: Ctx) => void, o?: LitOpts): void;
  /** A firm contact shadow where something meets the ground at (x, y): a tight dark core and a softer penumbra thrown
   *  away from the light. */
  contact(ctx: Ctx, x: number, y: number, rx: number, ry: number, a?: number): void;
  /** A shape's shadow on the surface behind it, thrown `dist` away from the light (`at`: the shape's centre). */
  cast(ctx: Ctx, path: PathFn, at: [number, number], dist: number, soft: number, a?: number): void;
  /** A roster foot's light standing at `at` (its sole): the key from the light's side, its shade in the fill, a rim. */
  foot(at: [number, number], o?: { rim?: number; bounce?: string; wash?: string }): FootLight;
  /** The card's grade: near the light warmed towards its colour, away from it cooled towards the fill and richer. */
  grade(frame: { w: number; h: number }, o?: { warm?: number; cool?: number; sat?: number }): (ctx: Ctx) => void;
  /** The card's vignette centred on the light, in the surround's colour (plain alpha: a card's `shade`). */
  shade(frame: { w: number; h: number }, a?: number, inner?: number): (ctx: Ctx) => void;
}

/** A card's lighting pass from its one light. See the top of this file. */
export function keyLight(s: KeySource): KeyRig {
  const L: Required<KeySource> = { ...s, rimCol: s.rimCol ?? mix(s.col, '#ffffff', 0.45), hot: s.hot ?? mix(s.col, '#ffffff', 0.82) };
  const towards = (x: number, y: number): [number, number] => {
    const dx = L.x - x;
    const dy = L.y - y;
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  return {
    ...L,
    towards,
    surround(ctx, a = 1, box = { x: 0, y: 0, w: W, h: H }) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.reach * 1.9);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, mix('#ffffff', mix(L.col, '#ffffff', 0.5), a));
      g.addColorStop(0.55, mix('#ffffff', L.fill, a * 0.9));
      g.addColorStop(1, mix('#ffffff', L.dark, a));
      ctx.fillStyle = g;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.restore();
    },
    bloom(ctx, a = 1, r = L.reach * 0.45) {
      glowAt(ctx, L.x, L.y, r * 3, L.col, 0.22 * a);
      glowAt(ctx, L.x, L.y, r * 1.4, L.col, 0.45 * a);
      glowAt(ctx, L.x, L.y, r * 0.55, L.hot, 0.8 * a);
    },
    pool(ctx, x, y, rx, ry, a = 0.5) {
      lightPool(ctx, x, y, rx, ry, L.col, a);
      lightPool(ctx, x, y, rx * 0.45, ry * 0.45, L.hot, a * 0.5);
    },
    lit(ctx, box, paint, o = {}) {
      const far = Math.max(...[[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].map(([x, y]) => Math.hypot(x - L.x, y - L.y)));
      const k = o.shadeK ?? 0.85;
      const dim = mix('#000000', mix(L.fill, '#ffffff', 0.15), k);
      relight(ctx, box, paint, {
        dim: [dim, mix(dim, L.dark, 0.25)],
        lights: [{ x: L.x, y: L.y, col: L.col, a: o.a ?? 1, reach: o.reach ?? far * 1.05, rim: o.rim ?? 0.9, rimW: o.rimW ?? 3 }, ...(o.also ?? [])],
        cut: o.cut,
      });
    },
    contact(ctx, x, y, rx, ry, a = 0.85) {
      const [tx, ty] = towards(x, y);
      // the penumbra, thrown away from the light; the core tight under it
      ao(ctx, x - tx * rx * 0.35, y - Math.min(0, ty) * ry * 0.2 + ry * 0.15, rx * 1.3, ry * 1.25, a * 0.6, 0, L.dark);
      ao(ctx, x, y, rx * 0.85, ry * 0.6, a, 0, L.dark);
      ao(ctx, x, y + ry * 0.1, rx * 0.55, ry * 0.32, Math.min(1, a * 1.1), 0, mix(L.dark, '#000000', 0.5));
    },
    cast(ctx, path, at, dist, soft, a = 0.55) {
      const [tx, ty] = towards(at[0], at[1]);
      const k = pxPerUnit(ctx);
      const OFF = 20000;
      for (const [d, sf, aa] of [[dist, soft, a * 0.7], [dist * 0.4, soft * 0.35, a * 0.5]] as const) {
        ctx.save();
        ctx.translate(-OFF, 0);
        ctx.shadowColor = rgba(L.dark, aa);
        ctx.shadowBlur = sf * k;
        ctx.shadowOffsetX = (OFF - tx * d) * k;
        ctx.shadowOffsetY = -ty * d * k;
        trace(ctx, path);
        ctx.fillStyle = '#000';
        ctx.fill();
        ctx.restore();
      }
    },
    foot(at, o = {}) {
      const [tx, ty] = towards(at[0], at[1]);
      return {
        key: { from: [tx, ty], lit: mix(L.col, '#ffffff', 0.6), shade: mix(L.fill, '#ffffff', 0.25) },
        wash: o.wash ?? mix(L.col, '#ffffff', 0.85),
        bounce: { col: o.bounce ?? L.col, a: 0.3, h: 0.35 },
        rims: [{ from: [tx, ty], col: L.rimCol, a: o.rim ?? 1, w: 5 }, { from: [-tx * 0.6, -0.8], col: mix(L.fill, '#ffffff', 0.5), a: 0.45, w: 3 }],
      };
    },
    grade(frame, o = {}) {
      return (ctx) => keyGrade(ctx, L, frame, o.warm ?? 0.28, o.cool ?? 0.3, o.sat ?? 0.12);
    },
    shade(frame, a = 0.5, inner = 0.3) {
      return (ctx) => {
        const R = Math.hypot(frame.w, frame.h) * 0.62;
        const g = ctx.createRadialGradient(L.x, L.y, R * inner, L.x, L.y, R * 1.15);
        g.addColorStop(0, rgba(L.dark, 0));
        g.addColorStop(0.55, rgba(L.dark, a * 0.35));
        g.addColorStop(1, rgba(L.dark, a));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, frame.w, frame.h);
      };
    },
  };
}

/** The key's grade, per pixel by its distance from the light (in card units, so a baked piece matches the still):
 *  soft-light towards the light's colour near it, towards the fill far from it, and a little more saturation. */
function keyGrade(ctx: Ctx, L: Required<KeySource>, frame: { w: number; h: number }, warm: number, cool: number, sat: number): void {
  const c = ctx.canvas;
  const cw = c.width;
  const ch = c.height;
  const img = ctx.getImageData(0, 0, cw, ch);
  const d = img.data;
  const soft = (b: number, s: number) => (s <= 0.5 ? b - (1 - 2 * s) * b * (1 - b) : b + (2 * s - 1) * ((b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b)) - b));
  const rgb01 = (h: string) => {
    const n = parseInt(h.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  const delta = (col: string) => rgb01(col).map((s) => Float32Array.from({ length: 256 }, (_, v) => (soft(v / 255, s) - v / 255) * 255));
  const wd = delta(L.col);
  const cd = delta(L.fill);
  const m = ctx.getTransform();
  const ia = 1 / (m.a || 1);
  const id = 1 / (m.d || 1);
  const span = L.reach * 1.6;
  const diag = Math.hypot(frame.w, frame.h);
  for (let j = 0; j < ch; j++) {
    const y = (j - m.f) * id;
    const dy = y - L.y;
    for (let i = 0, p = j * cw * 4; i < cw; i++, p += 4) {
      if (d[p + 3] === 0) continue;
      const x = (i - m.e) * ia;
      const dist = Math.sqrt((x - L.x) * (x - L.x) + dy * dy);
      const u = dist / span;
      const kw = warm * (u < 1 ? 1 - u : 0);
      const kc = cool * Math.min(1, Math.max(0, (dist - L.reach * 0.6) / (diag * 0.5)));
      let r = d[p];
      let g = d[p + 1];
      let b = d[p + 2];
      r += wd[0][r] * kw + cd[0][r] * kc;
      g += wd[1][g] * kw + cd[1][g] * kc;
      b += wd[2][b] * kw + cd[2][b] * kc;
      if (sat) {
        const l = 0.3 * r + 0.59 * g + 0.11 * b;
        r += (r - l) * sat;
        g += (g - l) * sat;
        b += (b - l) * sat;
      }
      d[p] = r < 0 ? 0 : r > 255 ? 255 : r;
      d[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      d[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
  ctx.putImageData(img, 0, 0);
}
