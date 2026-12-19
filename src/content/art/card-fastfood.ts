// Fast Food's card (Common: a still; Common batch 24, the gate's FF2, the speed camera). The card makes the combo last
// longer and scores more, so the picture is speed caught in the act: on a highway at night a roadside speed camera's
// flash freezes a pizza-topped burger zooming past, hot and steaming.
//
// Lit with the kit's lighting pass (keyLight): the one light is the camera's flash at the right edge, a hard
// blue-white burst. It lands on the burger's near right side (a hard cool key, crisp speculars on the glossy buns, the
// pizza's crust and the cheese), throws the burger's shadow left along the road, pools white on the asphalt under the
// camera, and lights the lane's dashes, the cat's eyes and the guardrail's reflectors. The burger's own melting cheese
// glows a hot gold (the contrast: warm against the flash's cool and the night's blue).
//
// Far to near: the night sky (shaped cloud streaks, a few stars), a tree line, the far verge and a steel guardrail
// with reflector posts; the road (textured asphalt, tar seams, the white lane dashes, cat's eyes); the near verge's
// grass. Traced pixel by pixel with march.ts as solids and inked: the burger (a glossy sesame bun, a seared patty, gold
// cheese melting down over it in drips, a pizza with its crust and pepperoni between the patty and the top bun).
// Then: the speed camera on its pole and its flash, crisp speed lines and steam streaming back off the burger.
//
// Scale: the burger about three fifths of the clear band's height, in its middle band.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0a14';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);

// ——— the camera (world units: z up, y away from us; the burger's middle at the origin) ———

const CAM = camera({ cx: 244, cy: 156, k: 700, pitch: 0.08, dist: 7 });
const EYE = CAM.eye;

/** The road's level under the burger, and its near and far edges (y). */
const ROAD = { z: -1.0, y0: -2.2, y1: 4.6 };
/** The flash: where it fires (world), and on the card. */
const FLASH: V3 = [1.4, -1.4, 0.6];
const FLASH_S = CAM.proj(FLASH);
/** The burger leans back a little against its speed (it zooms to the right): its axis tipped about y. */
const LEAN = -0.12;
const CL = Math.cos(LEAN);
const SL = Math.sin(LEAN);
/** And tips its top towards us, so the pizza's ring and the bun's crown show. */
const TIPX = -0.17;
const CX = Math.cos(TIPX);
const SX = Math.sin(TIPX);

/** The burger's layers (z, in its own leaned frame): the bottom bun, the patty, the cheese, the pizza, the top bun. */
const BUN = 0.98;
const L0 = { z0: -0.74, z1: -0.4 };
const PAT = { z0: -0.42, z1: -0.12, r: 1.0 };
const CHEESE = { z: -0.1, t: 0.05, r: 1.1 };
const PIZ = { z: -0.02, t: 0.06, r: 1.42 };
const TOP = { z0: 0.04, h: 0.6 };

/** A point in the burger's own frame (leaned). */
const BP: V3 = [0, 0, 0];
function local(p: V3): void {
  const x = p[0] * CL - p[2] * SL;
  const z = p[0] * SL + p[2] * CL;
  BP[0] = x;
  BP[1] = p[1] * CX - z * SX;
  BP[2] = p[1] * SX + z * CX;
}

/** The parts: the nearest's distance and which (1 the bottom bun, 2 the patty, 3 the cheese, 4 the pizza's crust and
 *  top, 5 the top bun). */
const D = [0, 0];
function nearest(p: V3): void {
  local(p);
  const [x, y, z] = BP;
  const r = len2(x, y);
  // the bottom bun: a squat rounded drum, its cut face flat on top
  const qr = r - (BUN - 0.14);
  const qz = Math.abs(z - (L0.z0 + L0.z1) / 2) - ((L0.z1 - L0.z0) / 2 - 0.14);
  let d = len2(Math.max(qr, 0), Math.max(qz, 0)) + Math.min(Math.max(qr, qz), 0) - 0.14;
  let who = 1;
  // the patty: a thick drum, its edge lumpy
  const lump = 0.03 * (fbm(Math.atan2(y, x) * 4 + 3, z * 8, 2) - 0.5);
  const pr = r - (PAT.r - 0.08 + lump);
  const pz = Math.abs(z - (PAT.z0 + PAT.z1) / 2) - ((PAT.z1 - PAT.z0) / 2 - 0.08);
  const dp = len2(Math.max(pr, 0), Math.max(pz, 0)) + Math.min(Math.max(pr, pz), 0) - 0.08;
  if (dp < d) {
    d = dp;
    who = 2;
  }
  // the cheese: a thin sheet a little wider than the patty, its corners sagging, with drips running down
  {
    const th = Math.atan2(y, x);
    const sag = 0.06 * smooth(0.7, 1.05, r);
    let dc = Math.max(Math.abs(z - CHEESE.z + sag) - CHEESE.t, r - CHEESE.r - 0.04 * Math.cos(th * 4));
    // drips: rounded runs down the patty's side at a few angles
    for (let i = 0; i < 5; i++) {
      const a = -2.75 + i * 0.52 + 0.25 * hash(i, 3);
      const len = 0.14 + 0.2 * hash(i, 4);
      const wd = 0.05 + 0.04 * hash(i, 6);
      const dx = x - Math.cos(a) * (PAT.r + 0.03);
      const dy = y - Math.sin(a) * (PAT.r + 0.03);
      const dz = Math.min(0, z - (CHEESE.z - 0.05 - len)) + Math.max(0, z - CHEESE.z);
      dc = Math.min(dc, Math.sqrt(dx * dx + dy * dy + dz * dz) - wd * (1 - 0.25 * sat((CHEESE.z - z) / (len + 0.05))) + 0.02 * smooth(0.0, 0.04, CHEESE.z - z));
    }
    if (dc < d) {
      d = dc;
      who = 3;
    }
  }
  // the pizza: a thin disc wider than the bun, a rolled crust rim
  {
    const disc = Math.max(Math.abs(z - PIZ.z) - PIZ.t * 0.5, r - PIZ.r);
    const crust = len2(r - (PIZ.r - 0.07), z - PIZ.z - 0.03) - 0.09;
    const dz = Math.min(disc, crust);
    if (dz < d) {
      d = dz;
      who = 4;
    }
  }
  // the top bun: a dome
  {
    const k = z - TOP.z0;
    const dome = len2(r / BUN, Math.max(k, 0) / TOP.h) * Math.min(BUN, TOP.h) - Math.min(BUN, TOP.h);
    const db = Math.max(dome, -k);
    const dbr = Math.max(db, -(k + 0.0)) ;
    if (dbr < d) {
      d = dbr;
      who = 5;
    }
  }
  D[0] = d;
  D[1] = who;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};
function normalAtP(p: V3): V3 {
  const e = 0.0015;
  const a = sdf([p[0] + e, p[1] - e, p[2] - e]);
  const b = sdf([p[0] - e, p[1] - e, p[2] + e]);
  const c = sdf([p[0] - e, p[1] + e, p[2] - e]);
  const d = sdf([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

// ——— shading ———

/** The flash's light at p: its way and strength (hard, falling off with distance). */
function flashAt(p: V3): [V3, number] {
  const dx = FLASH[0] - p[0];
  const dy = FLASH[1] - p[1];
  const dz = FLASH[2] - p[2];
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  return [[dx / l, dy / l, dz / l], 7 / (1 + l * l * 0.9)];
}
/** The night's fill from the sky, and the cheese's glow (a warm light low in the burger). */
const NIGHT = norm([-0.4, 0.3, 0.85]);
const CHEESE_W: V3 = [0, -0.4, CHEESE.z];

function light(alb: RGB, p: V3, n: V3, rd: V3, spec: number, rough: number): RGB {
  const [ld, li] = flashAt(p);
  const nd = Math.max(0, dot(n, ld));
  // a hard key: a firm terminator rather than a soft roll-off
  const key = smooth(0.02, 0.09, nd) * (0.6 + 0.4 * nd);
  let c: RGB = [(alb[0] * 235 * key * li) / 255, (alb[1] * 240 * key * li) / 255, (alb[2] * 255 * key * li) / 255];
  c = add3(c, [(alb[0] * 70) / 255, (alb[1] * 80) / 255, (alb[2] * 150) / 255], 0.55 + 0.45 * Math.max(0, dot(n, NIGHT)));
  // the cheese's warm glow on whatever faces it
  const gx = CHEESE_W[0] - p[0];
  const gy = CHEESE_W[1] - p[1];
  const gz = CHEESE_W[2] - p[2];
  const gl = Math.sqrt(gx * gx + gy * gy + gz * gz);
  const gd = Math.max(0, (n[0] * gx + n[1] * gy + n[2] * gz) / gl);
  c = add3(c, [(alb[0] * 255) / 255, (alb[1] * 170) / 255, (alb[2] * 60) / 255], (gd * 1.6) / (1 + gl * gl * 2.5));
  // the road's warm bounce (the cheese's glow on the asphalt) up into undersides
  c = add3(c, [(alb[0] * 200) / 255, (alb[1] * 120) / 255, (alb[2] * 60) / 255], Math.max(0, -n[2]) * 0.35);
  const fr = 1 - Math.abs(dot(n, rd));
  c = add3(c, hx('#6a80d0'), smooth(0.55, 0.95, fr) * Math.max(0, dot(n, NIGHT) + 0.2) * 0.6);
  if (spec > 0) {
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, hx('#f4f8ff'), spec * Math.pow(Math.max(0, dot(n, hv)), rough) * li * 0.9);
  }
  // a hard cool rim on the edges facing the flash
  c = add3(c, hx('#e4eeff'), smooth(0.72, 0.9, fr) * smooth(0.1, 0.4, nd) * li * 0.9);
  return c;
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  local(p);
  const [x, y, z] = BP;
  const th = Math.atan2(y, x);
  if (id === 1 || id === 5) {
    // the bun: glossy golden brown, paler towards its cut, sesame seeds on the top
    let alb = lerp3(hx('#a8581c'), hx('#e09a48'), 0.5 + 0.4 * fbm(th * 3, z * 4, 2));
    // the crust's mottled browning and fine creases in its skin
    const mot = fbm(th * 7 + 2, z * 9, 3);
    if (mot > 0.62) alb = lerp3(alb, hx('#8a4414'), 0.45);
    if (Math.abs(fbm(th * 5 + 9, z * 7, 3) - 0.5) < 0.012) alb = mul3(alb, 0.7);
    if (id === 1 && z > L0.z1 - 0.05) alb = hx('#f0d8a8');
    if (id === 5) {
      alb = lerp3(alb, hx('#c06a24'), smooth(0.3, 0.7, (z - TOP.z0) / TOP.h) * 0.4);
      // the seeds: pale teardrops on a jittered grid over the dome
      const u = th * 1.6;
      const v = Math.acos(Math.min(1, Math.max(-1, (z - TOP.z0) / TOP.h))) * 2.4;
      const gu = Math.floor(u * 3);
      const gv = Math.floor(v * 3);
      for (let j = 0; j <= 1; j++) {
        for (let i = 0; i <= 1; i++) {
          const cu = (gu + i + 0.5 * hash(gu + i, gv + j)) / 3;
          const cv = (gv + j + 0.5 * hash(gv + j + 7, gu + i)) / 3;
          if (hash(gu + i + 3, gv + j + 9) > 0.45 && z - TOP.z0 > 0.1) {
            const sd = len2((u - cu) * 1.4, (v - cv) * 2.4);
            // each seed pale, with a small dark shadow on its lower side
            if (sd < 0.11) alb = hx('#fff2d0');
            else if (len2((u - cu) * 1.4, (v - cv - 0.035) * 2.4) < 0.12) alb = mul3(alb, 0.62);
          }
        }
      }
      // the glaze's base bloom where it meets the pizza
      if (z - TOP.z0 < 0.06) alb = mul3(alb, 0.75);
    }
    return light(alb, p, n, rd, 0.9, 30);
  }
  if (id === 2) {
    // the patty: seared dark brown, rough char texture, a few lighter crumbs
    const g = fbm(th * 9, z * 22, 3);
    let alb = lerp3(hx('#5a2a12'), hx('#9a5028'), g);
    if (fbm(th * 20 + 4, z * 40, 2) > 0.7) alb = lerp3(alb, hx('#a86030'), 0.6);
    if (fbm(th * 14, z * 30, 2) < 0.28) alb = mul3(alb, 0.6);
    return light(alb, p, n, rd, 0.5, 14);
  }
  if (id === 3) {
    // the cheese: molten gold, glowing hot from within, a wet sheen
    const lit = light(hx('#f0b020'), p, n, rd, 2.2, 50);
    // its underside and the drips' shaded flanks a deeper orange, so it reads as a thick molten sheet
    const under = smooth(0.0, -0.6, n[2]) + smooth(0.6, 0.95, 1 - Math.abs(dot(n, rd))) * 0.6;
    const hot = 0.95 + 0.3 * fbm(th * 6, z * 20, 2);
    let ch = add3(add3(mul3(lit, 0.6), hx('#ffb820'), hot), hx('#fff4c0'), smooth(0.5, 0.95, Math.max(0, n[2])) * 0.4);
    ch = lerp3(ch, hx('#d86a10'), sat(under) * 0.55);
    return ch;
  }
  // the pizza: its crust rim toasted with blisters; its top (where it shows round the bun) sauce, mozzarella, pepperoni
  const r = len2(x, y);
  if (r > PIZ.r - 0.16) {
    let alb = lerp3(hx('#b87030'), hx('#e8b060'), fbm(th * 12, z * 20, 2));
    if (fbm(th * 30 + 2, z * 30, 2) > 0.72) alb = mul3(alb, 0.55);
    return light(alb, p, n, rd, 0.6, 18);
  }
  let alb = hx('#c8301a');
  if (fbm(x * 6, y * 6, 2) > 0.45) alb = lerp3(hx('#ffe8a8'), hx('#f8c860'), fbm(x * 12, y * 12, 2));
  // pepperoni rounds on the ring that shows
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.3;
    const pd = len2(x - Math.cos(a) * 1.16, y - Math.sin(a) * 1.16);
    if (pd < 0.14) alb = pd > 0.12 ? hx('#6a1008') : lerp3(hx('#b02010'), hx('#e85030'), 0.5 + 0.5 * fbm(x * 20, y * 20, 2));
  }
  const top = light(alb, p, n, rd, 0.9, 24);
  // the mozzarella glows gold with the heat, like the cheese below
  return alb[1] > 150 ? add3(mul3(top, 0.7), hx('#ffb030'), 0.45) : top;
}

/** The burger's screen box. */
const BOX = { x: 100, y: 60, w: 300, h: 200 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 4.5, 10.0, 0.0012, 110);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = D[1];
  return { id, c: shade(id, p, rd) };
}

// ——— the road, the verge, the night ———

/** The burger's shadow on the road: thrown left from the flash, an ellipse a little longer than the burger. */
const SHADOW = { x: -0.9, y: 0.2, rx: 1.5, ry: 0.55 };

function road(px: number, py: number): RGB {
  // asphalt: coarse aggregate (lit chips and dark pits), tar-sealed cracks, patches, a polished tyre band in each lane
  const g = fbm(px * 2, py * 2, 3);
  let c = lerp3(hx('#1c1e28'), hx('#363844'), g);
  const chip = hash(Math.floor(px * 26), Math.floor(py * 26));
  if (chip > 0.84) c = mul3(c, 1.7);
  else if (chip < 0.14) c = mul3(c, 0.5);
  if (fbm(px * 0.4 + 9, py * 0.9, 3) > 0.64) c = lerp3(c, hx('#14161e'), 0.55);
  const crack = Math.abs(fbm(px * 0.7 + 3, py * 1.6, 3) - 0.5);
  if (crack < 0.01) c = hx('#08080e');
  // the tyre bands: two polished streaks along each lane
  for (const ty of [-1.2, -0.5, 0.55, 1.25, 2.6, 3.3]) if (Math.abs(py - ty) < 0.16) c = mul3(c, 1.3 + 0.15 * fbm(px * 3, py * 9, 2));
  // the dashed white lane line between the lanes, and the solid edge line on the far side, worn and chipped
  const dash = Math.abs(py - 1.9) < 0.09 && ((px + 40) % 2.4) < 1.4 && fbm(px * 6, py * 20, 2) < 0.68;
  const edge = Math.abs(py - (ROAD.y1 - 0.25)) < 0.08 && fbm(px * 6 + 3, py * 20, 2) < 0.7;
  if (dash || edge) c = lerp3(hx('#d0d4dc'), hx('#f4f6fc'), g);
  // the flash: a hard white pool on the road under the camera, a bright sheen streak where the wet asphalt mirrors it
  const fl = Math.exp(-len2((px - FLASH[0]) / 3.0, (py - FLASH[1] - 0.8) / 2.0));
  c = add3(c, hx('#a8c0ff'), fl * (dash || edge ? 1.6 : 0.7));
  c = add3(c, hx('#d8e4ff'), Math.exp(-Math.abs(px - FLASH[0] + 0.1) / 0.25) * smooth(-2.2, 1.0, py) * 0.35 * (0.6 + 0.8 * chip));
  // the burger's shadow: thrown left along the road from the flash, a firm core under it and a long tail
  const sd = len2((px - SHADOW.x) / SHADOW.rx, (py - SHADOW.y) / SHADOW.ry);
  c = mul3(c, 1 - 0.85 * smooth(1.02, 0.8, sd));
  const core = len2((px + 0.15) / 1.05, (py - 0.1) / 0.35);
  c = mul3(c, 1 - 0.85 * smooth(1.0, 0.7, core));
  // the cheese's warm glow on the road right under it
  c = add3(c, hx('#c07020'), Math.exp(-len2(px, py * 1.4) / 0.7) * 0.3);
  // cat's eyes along the lane line: small studs, the flash in them
  if (Math.abs(py - 1.9) < 0.07 && Math.abs(((px + 40) % 2.4) - 1.9) < 0.09) c = add3(hx('#f8faff'), hx('#a0c0ff'), fl);
  return c;
}

function sky(x: number, y: number): RGB {
  let c = lerp3(hx('#060a1c'), hx('#16204a'), smooth(0, 150, y));
  c = mul3(c, 0.9 + 0.2 * fbm(x * 0.05, y * 0.05, 3));
  // long cloud streaks, crisp, their edges lit faintly by the town's glow below
  const n = fbm(x * 0.008 + 2, y * 0.06, 4);
  if (n > 0.58) {
    c = lerp3(c, n > 0.62 ? hx('#26305a') : hx('#0a0e22'), 0.7);
    // their undersides catch the flash near it
    if (n > 0.62) c = add3(c, hx('#a8c0ff'), Math.exp(-len2(x - FLASH_S[0], (y - FLASH_S[1]) * 1.6) / 110) * smooth(0.7, 0.62, n) * 1.2);
  }
  // stars
  const sx = Math.floor(x / 11);
  const sy = Math.floor(y / 11);
  const h = hash(sx + 70, sy + 3);
  if (h > 0.96 && n < 0.56) {
    const r = len2(x - (sx + 0.5) * 11, y - (sy + 0.5) * 11);
    c = add3(c, hx('#e0e8ff'), smooth(1.3, 0.2, r) * (h - 0.96) * 25);
  }
  return c;
}

/** The far side: the verge's grass, a steel guardrail with reflector posts, a tree line, against the sky. */
function farSide(x: number, y: number, rd: V3): RGB | null {
  // the guardrail: a plane at the road's far edge, a rail between two heights
  const GY = ROAD.y1 + 0.5;
  const t = (GY - EYE[1]) / rd[1];
  const gx = EYE[0] + rd[0] * t;
  const gz = EYE[2] + rd[2] * t;
  if (gz > ROAD.z && gz < ROAD.z + 0.62) {
    const fl = Math.exp(-Math.abs(gx - FLASH[0]) / 2.6);
    // posts every 1.6, with a round reflector on each
    const pk = ((gx + 40) % 1.6) - 0.8;
    if (gz > ROAD.z + 0.32 && gz < ROAD.z + 0.52) {
      // the W-beam rail: two lit ridges, a dark groove
      const f = (gz - ROAD.z - 0.32) / 0.2;
      let c = lerp3(hx('#3a4050'), hx('#7a8498'), Math.abs(Math.sin(f * Math.PI * 2)));
      c = mul3(c, 0.6 + 0.2 * fbm(gx * 4, f * 3, 2));
      c = add3(c, hx('#c8d8ff'), fl * Math.abs(Math.sin(f * Math.PI * 2)) * 0.9);
      if (Math.abs(pk) < 0.05 && Math.abs(f - 0.5) < 0.3) c = add3(hx('#d03020'), hx('#ffa080'), fl);
      return c;
    }
    if (Math.abs(pk) < 0.04) return add3(mul3(hx('#2a2e38'), 0.8), hx('#8aa0e0'), fl * 0.5);
  }
  // the far verge: grass beyond the road up to the trees
  if (rd[2] < 0) {
    const tg = (ROAD.z - EYE[2]) / rd[2];
    const py = EYE[1] + rd[1] * tg;
    const px = EYE[0] + rd[0] * tg;
    if (py > ROAD.y1 && py < 10) {
      const bl = Math.sin(px * 30 + 6 * fbm(px * 0.5, py, 2));
      let c = lerp3(hx('#0c1612'), hx('#1c2a22'), fbm(px * 2, py * 2, 2));
      if (bl > 0.6) c = mul3(c, 1.4);
      return add3(c, hx('#6a80c0'), Math.exp(-Math.abs(px - FLASH[0]) / 2) * 0.2);
    }
  }
  // the tree line: dark crowns with ragged tops, a faint cool rim
  const top = 112 + 20 * fbm(x * 0.012 + 2, 1, 3) + 6 * Math.sin(x * 0.06);
  if (y > top + 4 * (fbm(x * 0.15, y * 0.15, 2) - 0.5)) {
    let c = lerp3(hx('#060c10'), hx('#121c24'), fbm(x * 0.07, y * 0.07, 3));
    if (fbm(x * 0.1 + 4, y * 0.12, 3) > 0.62) c = mul3(c, 1.5);
    return add3(c, hx('#3a4a80'), smooth(5, 0, y - top) * 0.6);
  }
  return null;
}

/** The near verge: grass at the frame's foot, lit by the flash on the right. */
function nearVerge(x: number, y: number): RGB | null {
  const top = 284 + 5 * Math.sin(x * 0.11) + 4 * fbm(x * 0.2, 1, 2);
  // grass blades: thin points rising above the top line
  const bladeH = 10 * hash(Math.floor(x / 2.2), 7);
  const bx = (x / 2.2) % 1;
  const blade = y > top - bladeH * (1 - Math.abs(bx - 0.5) * 2);
  if (!blade && y < top) return null;
  let c = lerp3(hx('#0e1a12'), hx('#24382a'), fbm(x * 0.3, y * 0.3, 2));
  if (bx < 0.2) c = mul3(c, 0.6);
  // a few blades lit at their tips: the cheese's gold near the burger, the flash's blue towards the camera
  if (hash(Math.floor(x / 2.2), 9) > 0.7 && y < top - bladeH * 0.4) c = add3(c, Math.abs(x - 250) < 120 ? hx('#c08030') : hx('#7088c0'), 0.6);
  c = add3(c, hx('#a8c0ff'), Math.exp(-(W - x) / 90) * 0.45 * smooth(top + 10, top - 8, y));
  return c;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  const nv = nearVerge(x, y);
  if (nv) {
    put(o, nv);
    return;
  }
  if (rd[2] < 0) {
    const t = (ROAD.z - EYE[2]) / rd[2];
    const py = EYE[1] + rd[1] * t;
    if (py < ROAD.y1) {
      put(o, road(EYE[0] + rd[0] * t, py));
      return;
    }
  }
  put(o, farSide(x, y, rd) ?? sky(x, y));
}

// ——— the devices ———

/** Crisp lines: a dark stroke under a light one. */
function crisp(ctx: Ctx, path: () => void, col: string, w: number, a = 1): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = rgba(INK, 0.85 * a);
  ctx.lineWidth = w + 2.4;
  ctx.stroke();
  ctx.strokeStyle = rgba(col, a);
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.restore();
}

/** Speed lines streaming back (left) off the burger: long crisp strokes at its layers' heights. */
function speed(ctx: Ctx): void {
  const rows: [number, number, string, number][] = [
    [-0.62, 120, '#ffffff', 4.4],
    [-0.42, 160, '#ffd890', 3.6],
    [-0.22, 96, '#ffffff', 3.2],
    [-0.06, 140, '#ffe8a0', 4.6],
    [0.14, 110, '#ffffff', 3.6],
    [0.34, 84, '#e8f0ff', 3.4],
    [0.52, 60, '#ffffff', 3.0],
  ];
  for (const [z, len, col, w] of rows) {
    const [x0, y0] = CAM.proj([-1.05 - 0.15 * Math.abs(z), -0.2, z]);
    crisp(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x0 - 6, y0);
      ctx.lineTo(x0 - 6 - len, y0);
    }, col, w);
  }
}

/** Steam: crisp wisps streaming back off the burger's top, swept flat by its speed. */
function steam(ctx: Ctx): void {
  for (const [sx, sz, s] of [
    [-0.2, 0.7, 1],
    [0.25, 0.62, 0.85],
    [-0.6, 0.5, 0.8],
  ] as const) {
    const [x0, y0] = CAM.proj([sx, -0.3, sz]);
    const N = 18;
    const pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      pts.push([x0 - t * 130 * s, y0 - 22 * s * Math.sin(t * 1.4) - 8 * Math.sin(t * 7 + sx * 5) * t]);
    }
    const wAt = (t: number): number => (2.5 + 9 * Math.sin(t * Math.PI) ** 0.7) * s;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const [x, y] = pts[i];
      if (i === 0) ctx.moveTo(x, y - wAt(i / N));
      else ctx.lineTo(x, y - wAt(i / N));
    }
    for (let i = N; i >= 0; i--) {
      const [x, y] = pts[i];
      ctx.lineTo(x, y + wAt(i / N) * (0.6 + 0.4 * Math.cos(i)));
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(x0, 0, x0 - 130 * s, 0);
    g.addColorStop(0, rgba('#ffffff', 1));
    g.addColorStop(0.55, rgba('#e0e8fc', 0.92));
    g.addColorStop(1, rgba('#a8b8e0', 0.5));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

/** The camera box's scale on the card, and its lens (where the flash fires) on the card. */
const CAM_K = 1.35;
const LENS: [number, number] = [FLASH_S[0] - 6 * CAM_K, FLASH_S[1] - 8 * CAM_K];

/** The speed camera: a yellow box on a grey pole at the right edge, its lens and the flash's hard burst. */
function speedCam(ctx: Ctx): void {
  const [fx, fy] = FLASH_S;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.translate(fx, fy);
  ctx.scale(CAM_K, CAM_K);
  ctx.translate(-fx, -fy);
  // the pole, down to the verge
  ctx.beginPath();
  ctx.rect(fx + 12, fy + 10, 9, H - fy);
  ctx.fillStyle = '#4a5060';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(200,215,255,0.5)';
  ctx.fillRect(fx + 13.5, fy + 12, 2, H - fy);
  // the box: yellow, its front panel, a hood over the lens
  ctx.beginPath();
  ctx.roundRect(fx - 8, fy - 24, 42, 40, 4);
  const g = ctx.createLinearGradient(fx - 8, 0, fx + 34, 0);
  g.addColorStop(0, '#ffe27a');
  g.addColorStop(0.4, '#f0b820');
  g.addColorStop(1, '#8a6010');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // its black and white chequer band
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#f0f0f0' : '#1a1a20';
    ctx.fillRect(fx - 6 + i * 7.6, fy + 8, 7.6, 6);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(fx - 6, fy + 8, 38, 6);
  // the lens housing and the hood
  ctx.beginPath();
  ctx.roundRect(fx - 14, fy - 18, 16, 20, 3);
  ctx.fillStyle = '#2a2a34';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // the flash: one hard burst at the lens, rays, a white-hot core
  const [lx, ly] = LENS;
  glowAt(ctx, lx, ly, 170, '#b8ccff', 0.45);
  glowAt(ctx, lx, ly, 60, '#ffffff', 0.8);
  ctx.save();
  ctx.beginPath();
  const n = 12;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU + 0.13;
    const rr = i % 2 ? 9 : 26 + 18 * hash(i, 31) + (Math.abs(Math.cos(a)) > 0.9 ? 14 : 0);
    const px = lx + Math.cos(a) * rr;
    const py = ly + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const rg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 40);
  rg.addColorStop(0, '#ffffff');
  rg.addColorStop(0.5, '#f0f6ff');
  rg.addColorStop(1, '#a8c0ff');
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

const L = keyLight({ x: LENS[0], y: LENS[1], col: '#b8ccff', reach: 330, dark: '#04061a', fill: '#1e2a60', hot: '#ffffff', rimCol: '#e0eaff' });
const BURGER_S = CAM.proj([0, 0, 0]);

export const FASTFOOD_CARD: CardSceneSpec = {
  id: 'fastfood',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 156, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx, 2);
        L.surround(ctx, 0.3);
        // the cheese's gold glow round the burger
        glowAt(ctx, BURGER_S[0], BURGER_S[1] + 10, 150, '#ffb030', 0.22);
        steam(ctx);
        speed(ctx);
      },
    },
    {
      id: 'burger',
      draw: (ctx) => traceSolid(ctx, BOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3.2 : 1.6), hex(INK), 60),
    },
    {
      id: 'fx',
      draw: (ctx) => {
        // the molten cheese's gold glow, hot along its band
        const [cx, cy] = CAM.proj([0, -0.9, CHEESE.z - 0.05]);
        glowAt(ctx, cx, cy, 120, '#ffb020', 0.35, 0.35);
        glowAt(ctx, cx + 20, cy, 60, '#fff0b0', 0.25, 0.3);
        speedCam(ctx);
        L.bloom(ctx, 0.5, 40);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.25, 0.6),
};

registerCardScene(FASTFOOD_CARD);
