// Michelin Star's card (Legendary: full art, layered, tilting). The concept gate's pick (run 8, "the clam's star"): the
// sea floor at dusk, the light from the surface playing over the sand in caustics, kelp swaying either side. A giant
// clam lies half sunk in the sand. It opens slowly and inside, where the pearl would be, sits a small gold star on its
// blue mantle; its light floods the water and the shoal turns to look. A curious foot comes down through the surface,
// reaching for it with its toes, and the clam SNAPS on them: a critical hit, a star of light and bubbles bursting off
// the toes (harder hits, more crits, a wider reach). It tugs, pulls free and shoots back up; the sand settles, the
// clam lies shut with its light leaking from the lip, and opens again.
//
// Far to near: the water and the far sea floor (1), the surface from below (0.95), the kelp (0.7), the sand and its
// caustics (0.5), the seagrass (0.25), the clam and the foot (0.4, the top drawing: the foot goes between the valves),
// the shoal, the bubbles and the light (top). Reduced motion: the still (the reach: the clam wide open, the star
// blazing, the toes over it, the shoal looking).
//
// One loop, 8 s: shut, the light leaking; it opens; the shoal turns; the foot comes down and reaches in; the lid lifts a
// touch (anticipation) and slams; the burst; the tug; it pulls free and shoots up; the sand settles; shut.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { sand } from '../../art/scene/materials';
import { shellValve } from '../../art/scene/shell';
import { skyFill } from '../../art/scene/sky';
import { crag } from '../../art/scene/world';
import { texture } from '../../art/scene/texture';
import { goldStar } from '../../art/scene/treasure';
import { rimLit } from '../../art/scene/burn';
import { drawFigure, type Stance } from '../../art/style/figure';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('michelin');

const LOOP = 8;
/** The clam: its middle, its lip's line when shut, half its width, how far its lid rises open. */
const CX = 280;
const LIP = 258;
const HALF = 198;
const LID_H = 94;
const BOWL_H = 126;
/** The star on the mantle, just above the lip's middle (the lower lip dips there). */
const STAR = { x: CX, y: LIP - 23, r: 36 };
/** The foot: where its toes reach to (its sole's contact), its size. */
const FOOT = { x: 326, reach: 240, hover: 206, w: 112 };
/** The surface overhead (from below), and the far floor's horizon. */
const SURF = 58;
const HORIZON = 292;
const SAND_TOP = 270;
/** Ribs across the clam, and the zigzag where the valves lock. */
const RIBS = 5;
const ZIG = 13;

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const w = (rate: number) => loopRate(LOOP, rate);

// ——— the clam's outline ———

/** How far across the clam x is (−1 … 1). */
const across = (x: number) => (x - CX) / HALF;
/** The lip when shut: a rounded zigzag where the ribs meet, deeper in the middle; it dips under the star. */
function lipY(x: number): number {
  const q = across(x);
  const ph = (q + 1) * 0.5 * RIBS * Math.PI * 2;
  const env = Math.sqrt(sat(1 - q * q));
  // (rounded crests, sharper troughs: the lid's points come down into the bowl's dips)
  const c = Math.cos(ph);
  return LIP - ZIG * env * (c > 0 ? Math.pow(c, 0.7) : -Math.pow(-c, 1.3)) + 10 * q * q;
}
/** The bowl's bottom (sunk in the sand: the sand cuts it) and the lid's top (a dome falling back to the hinge). */
const bowlY = (x: number) => LIP + 10 * across(x) ** 2 + BOWL_H * Math.sqrt(sat(1 - across(x) ** 2));
const lidY = (x: number) => LIP + 10 * across(x) ** 2 - LID_H * Math.pow(sat(1 - across(x) ** 2), 0.62);

const LIGHT: [number, number, number] = [-0.2, -0.85, 0.5];
const SHELL = { base: '#d6cfc2', band: '#a08870', crust: '#a86a8a', weed: '#5a6a3a', light: '#cfeaff', shade: '#1c4a68' };

// ——— the clam's parts.v, painted once ———

const parts = C.slot<{ lid: HTMLCanvasElement; bowl: HTMLCanvasElement; inner: HTMLCanvasElement }>();
const LID_BOX = { x: CX - HALF - 6, y: LIP - LID_H - 24, w: HALF * 2 + 12, h: LID_H + 24 + ZIG + 18 };
const BOWL_BOX = { x: CX - HALF - 30, y: LIP - ZIG - 8, w: HALF * 2 + 60, h: BOWL_H + ZIG + 40 };
const INNER_BOX = { x: CX - HALF + 10, y: LIP - 82, w: HALF * 2 - 20, h: 100 };

/** Paint into a canvas laid over `b` (card units, 2 texels a unit for the detail). */
function onCanvas(b: { x: number; y: number; w: number; h: number }, paint: (x: Ctx) => void, res = 1): HTMLCanvasElement {
  const [c, x] = makeCanvas(Math.ceil(b.w * res), Math.ceil(b.h * res));
  x.scale(res, res);
  x.translate(-b.x, -b.y);
  paint(x);
  return c;
}

function clamParts() {
  const g = clamPartsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** clamParts a part at a time (the live code makes them in idle moments: its prepare). */
function* clamPartsSteps(): Generator<void, { lid: HTMLCanvasElement; bowl: HTMLCanvasElement; inner: HTMLCanvasElement }> {
  if (parts.v) return parts.v;
  // the lid: its outer face, ribbed and frilled, lit from the surface; its own blue mantle hanging under its lip
  const lid = onCanvas(LID_BOX, (x) => {
    // (the mantle's frill along its lip: shows when it's open)
    x.save();
    x.beginPath();
    for (let px = CX - HALF + 8; px <= CX + HALF - 8; px += 3) x.lineTo(px, lipY(px) - 1);
    for (let px = CX + HALF - 8; px >= CX - HALF + 8; px -= 3) x.lineTo(px, lipY(px) + 9 + 3 * Math.sin(px * 0.5) * Math.sqrt(sat(1 - across(px) ** 2)));
    x.closePath();
    const mg = x.createLinearGradient(0, LIP - 20, 0, LIP + 20);
    mg.addColorStop(0, '#14285a');
    mg.addColorStop(0.5, '#2a5aa0');
    mg.addColorStop(1, '#3a8ab0');
    x.fillStyle = mg;
    x.fill();
    x.clip();
    for (let i = 0; i < 70; i++) {
      const px = CX - HALF + 10 + ((i * 53) % (HALF * 2 - 20));
      x.fillStyle = rgba(i % 3 ? '#9af0ff' : '#c8a0ff', 0.4);
      x.beginPath();
      x.arc(px, lipY(px) + 3 + ((i * 7) % 5), 1.1, 0, Math.PI * 2);
      x.fill();
    }
    x.restore();
    shellValve(x, {
      cx: CX,
      half: HALF,
      lip: lipY,
      far: lidY,
      side: 'upper',
      ribs: RIBS,
      ribAmp: 13,
      converge: 0.55,
      scutes: 7,
      scuteAmp: 4.5,
      light: LIGHT,
      lightCol: SHELL.light,
      shadeCol: SHELL.shade,
      base: SHELL.base,
      band: SHELL.band,
      crust: SHELL.crust,
      weed: SHELL.weed,
      fog: 0.18,
      fogCol: '#3a7a9a',
      seed: 5,
    });
  });
  // the bowl: its outer face below the lip, weedy where it goes into the sand; the sand heaped against its foot
  yield;
  const bowl = onCanvas(BOWL_BOX, (x) => {
    shellValve(x, {
      cx: CX,
      half: HALF,
      lip: lipY,
      far: bowlY,
      side: 'lower',
      ribs: RIBS,
      ribAmp: 14,
      converge: 0.4,
      scutes: 8,
      scuteAmp: 4.5,
      light: LIGHT,
      lightCol: SHELL.light,
      shadeCol: SHELL.shade,
      base: SHELL.base,
      band: SHELL.band,
      crust: SHELL.crust,
      weed: SHELL.weed,
      fog: 0.22,
      fogCol: '#2a6a8a',
      seed: 9,
    });
    // (sunk in the sand: darker towards it, then going into it along a ragged line, grains over the join)
    const r = rng(31);
    const top = (px: number) => LIP + BOWL_H * 0.6 + 12 * across(px) ** 2 - 5 * Math.sin(px * 0.05) - 5 * vnoise(px / 9, 1, 4);
    x.save();
    x.globalCompositeOperation = 'source-atop';
    const jg = x.createLinearGradient(0, LIP + BOWL_H * 0.3, 0, LIP + BOWL_H * 0.65);
    jg.addColorStop(0, rgba('#0a2030', 0));
    jg.addColorStop(1, rgba('#0a2030', 0.45));
    x.fillStyle = jg;
    x.fillRect(BOWL_BOX.x, LIP + BOWL_H * 0.3, BOWL_BOX.w, BOWL_H * 0.7);
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.moveTo(BOWL_BOX.x, BOWL_BOX.y + BOWL_BOX.h);
    for (let px = BOWL_BOX.x; px <= BOWL_BOX.x + BOWL_BOX.w; px += 3) x.lineTo(px, top(px));
    x.lineTo(BOWL_BOX.x + BOWL_BOX.w, BOWL_BOX.y + BOWL_BOX.h);
    x.closePath();
    x.filter = 'blur(2px)';
    x.fillStyle = '#000';
    x.fill();
    x.filter = 'none';
    x.restore();
    // (the sand heaped against it, a mound along its foot, ripples running round it)
    const mound = (px: number) => top(px) - 18 * Math.sqrt(sat(1 - across(px) ** 2 * 0.8)) + 3 * Math.sin(px * 0.07);
    x.save();
    x.beginPath();
    x.moveTo(CX - HALF - 26, top(CX - HALF) + 22);
    for (let px = CX - HALF - 26; px <= CX + HALF + 26; px += 3) {
      const e = sat(1 - (Math.abs(px - CX) - HALF + 30) / 56);
      x.lineTo(px, mound(px) * e + (top(CX - HALF) + 22) * (1 - e));
    }
    x.lineTo(CX + HALF + 26, top(CX + HALF) + 22);
    x.lineTo(CX + HALF + 26, BOWL_BOX.y + BOWL_BOX.h);
    x.lineTo(CX - HALF - 26, BOWL_BOX.y + BOWL_BOX.h);
    x.closePath();
    const sg = x.createLinearGradient(0, LIP + BOWL_H * 0.45, 0, LIP + BOWL_H * 0.85);
    sg.addColorStop(0, '#5e7e88');
    sg.addColorStop(0.45, '#486a78');
    sg.addColorStop(1, rgba('#3e5e6e', 0));
    x.fillStyle = sg;
    x.filter = 'blur(1px)';
    x.fill();
    x.filter = 'none';
    x.clip();
    for (let i = 0; i < 7; i++) {
      x.strokeStyle = rgba(i % 2 ? '#a8c8cc' : '#2a4a5a', 0.12);
      x.lineWidth = 1.2;
      x.beginPath();
      for (let px = CX - HALF - 20; px <= CX + HALF + 20; px += 6) x.lineTo(px, mound(px) + 5 + i * 4 + Math.sin(px * 0.05 + i) * 1.5);
      x.stroke();
    }
    x.restore();
    // (the crease where the shell goes into it)
    x.strokeStyle = rgba('#0a1a26', 0.5);
    x.lineWidth = 2;
    x.beginPath();
    for (let px = CX - HALF + 20; px <= CX + HALF - 20; px += 4) x.lineTo(px, mound(px) + 0.5);
    x.stroke();
    for (let i = 0; i < 240; i++) {
      const px = CX - HALF + r() * HALF * 2;
      const py = top(px) - 1 - r() * 7;
      x.fillStyle = rgba(r() < 0.5 ? '#9ab8b8' : '#2a4a58', 0.5 * r());
      x.fillRect(px, py, 1.3, 1.1);
    }
  });
  // inside: the nacre under the lid (pearly where it's near us at its lip, going dark into the hinge's depths behind the
  // star), and the mantle along the bowl's lip, fleshy lobes of electric blue and violet, spotted, wet
  yield;
  const inner = onCanvas(INNER_BOX, (x) => {
    const b = INNER_BOX;
    x.save();
    x.beginPath();
    x.ellipse(CX, LIP - 6, HALF - 10, 86, 0, 0, Math.PI * 2);
    x.clip();
    const ng = x.createLinearGradient(0, LIP - 82, 0, LIP);
    ng.addColorStop(0, '#d8d0e0');
    ng.addColorStop(0.3, '#a898b8');
    ng.addColorStop(0.62, '#3a3450');
    ng.addColorStop(1, '#0a0a18');
    x.fillStyle = ng;
    x.fillRect(b.x, b.y, b.w, b.h);
    // (the nacre's sheen: bands of colour round the hinge, strongest near its lip)
    for (let i = 0; i < 30; i++) {
      const rr = 30 + i * 6;
      x.strokeStyle = rgba(i % 3 === 0 ? '#a8f0f8' : i % 3 === 1 ? '#f8b8e0' : '#fff4d8', 0.1 + 0.1 * (i / 30));
      x.lineWidth = 2.6;
      x.beginPath();
      x.ellipse(CX + Math.sin(i * 1.7) * 8, LIP - 8, rr * 1.5, rr * 0.5, 0, Math.PI * 1.04, Math.PI * 1.96);
      x.stroke();
    }
    // (wet glints along the nacre near its lip)
    for (let i = 0; i < 9; i++) {
      const gx = CX - HALF * 0.75 + i * HALF * 0.19 + Math.sin(i * 2.3) * 8;
      const gy = LIP - 60 + Math.abs(gx - CX) * 0.12;
      const gg = x.createLinearGradient(gx - 18, gy, gx + 18, gy);
      gg.addColorStop(0, rgba('#ffffff', 0));
      gg.addColorStop(0.5, rgba('#ffffff', 0.45));
      gg.addColorStop(1, rgba('#ffffff', 0));
      x.fillStyle = gg;
      x.beginPath();
      x.ellipse(gx, gy, 18, 1.6, (gx - CX) * 0.002, 0, Math.PI * 2);
      x.fill();
    }
    // (the hinge's depth behind the star, dark)
    const dg = x.createRadialGradient(CX, LIP - 10, 4, CX, LIP - 10, 150);
    dg.addColorStop(0, rgba('#04040c', 0.85));
    dg.addColorStop(0.5, rgba('#04040c', 0.4));
    dg.addColorStop(1, rgba('#04040c', 0));
    x.save();
    x.translate(CX, LIP - 10);
    x.scale(1, 0.35);
    x.translate(-CX, -(LIP - 10));
    x.fillStyle = dg;
    x.fillRect(b.x, LIP - 160, b.w, 300);
    x.restore();
    // (the star's light on the nacre over it)
    x.globalCompositeOperation = 'lighter';
    glowAt(x, STAR.x, STAR.y - 26, 110, '#ffc060', 0.45, 0.5);
    x.restore();
    // the mantle: one fleshy band along the bowl's lip, its edge rolling in slow waves with small ruffles, lit along its
    // top, a dark fold under the roll, iridescent spots and streaks
    const r = rng(17);
    const top = (px: number) => {
      const env = Math.sqrt(sat(1 - across(px) ** 2));
      return lipY(px) - env * (11 + 5 * Math.sin(px * 0.085 + 1) + 1.6 * Math.sin(px * 0.5));
    };
    const band = new Path2D();
    band.moveTo(CX - HALF + 12, lipY(CX - HALF + 12) + 10);
    for (let px = CX - HALF + 12; px <= CX + HALF - 12; px += 2) band.lineTo(px, top(px));
    band.lineTo(CX + HALF - 12, lipY(CX + HALF - 12) + 10);
    band.closePath();
    const mg = x.createLinearGradient(0, LIP - 30, 0, LIP + 14);
    mg.addColorStop(0, '#46d8f0');
    mg.addColorStop(0.3, '#1e78d8');
    mg.addColorStop(0.65, '#3424a0');
    mg.addColorStop(1, '#100838');
    x.fillStyle = mg;
    x.fill(band);
    x.save();
    x.clip(band);
    // (the roll's lit top and the fold under it, following the edge)
    for (let px = CX - HALF + 12; px <= CX + HALF - 12; px += 2) {
      const ty = top(px);
      const sl = top(px + 2) - ty;
      x.fillStyle = rgba('#b8f8ff', 0.22 + Math.max(0, -sl) * 0.25);
      x.fillRect(px, ty, 2, 3);
      x.fillStyle = rgba('#0a0830', 0.35);
      x.fillRect(px, ty + 6 + Math.sin(px * 0.2) * 1.5, 2, 3);
    }
    // (patches of violet and teal along it, and its spots)
    for (let i = 0; i < 26; i++) {
      const px = CX - HALF + 20 + r() * (HALF * 2 - 40);
      const pg = x.createRadialGradient(px, top(px) + 12, 0, px, top(px) + 12, 14 + r() * 14);
      pg.addColorStop(0, rgba(r() < 0.5 ? '#8a4ae0' : '#2ad0c8', 0.35));
      pg.addColorStop(1, rgba('#2a60d0', 0));
      x.fillStyle = pg;
      x.fillRect(px - 30, top(px) - 20, 60, 60);
    }
    for (let i = 0; i < 280; i++) {
      const px = CX - HALF + 14 + r() * (HALF * 2 - 28);
      const py = top(px) + 4 + r() * 24;
      x.fillStyle = rgba(r() < 0.6 ? '#b0fbff' : '#e0a8ff', 0.2 + r() * 0.45);
      x.beginPath();
      x.arc(px, py, 0.6 + r() * 1.1, 0, Math.PI * 2);
      x.fill();
    }
    x.globalCompositeOperation = 'lighter';
    glowAt(x, STAR.x, STAR.y + 14, 90, '#ffb850', 0.45, 0.5);
    x.restore();
    // (its wet edge)
    x.strokeStyle = rgba('#e0ffff', 0.6);
    x.lineWidth = 1;
    x.beginPath();
    for (let px = CX - HALF + 14; px <= CX + HALF - 14; px += 2) x.lineTo(px, top(px) + 0.5);
    x.stroke();
  });
  parts.v = { lid, bowl, inner };
  return parts.v;
}

const starCache = C.slot<HTMLCanvasElement>();
const STAR_BOX = { x: STAR.x - STAR.r - 4, y: STAR.y - STAR.r - 4, w: STAR.r * 2 + 8, h: STAR.r * 2 + 8 };
/** The star: faceted gold, a hot glint on its top facets. */
function starImg(): HTMLCanvasElement {
  if (starCache.v) return starCache.v;
  starCache.v = onCanvas(STAR_BOX, (x) => {
    goldStar(x, STAR.x, STAR.y, STAR.r, 0.05);
    x.globalCompositeOperation = 'lighter';
    glowAt(x, STAR.x - STAR.r * 0.25, STAR.y - STAR.r * 0.35, STAR.r * 0.45, '#fffbe8', 0.7);
  }, 2);
  return starCache.v;
}
/** The star in the clam at its moment: its glow, the star breathing a little, a glint turning on its top point. */
function drawStar(ctx: Ctx, t: number, glow: number): void {
  const pulse = 1 + 0.035 * Math.sin(t * w(3));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, STAR.x, STAR.y, 76 * pulse, '#ffc040', 0.55 * glow + 0.1);
  glowFast(ctx, STAR.x, STAR.y, 34, '#fff0b0', 0.5 * glow + 0.1);
  ctx.restore();
  ctx.save();
  ctx.translate(STAR.x, STAR.y);
  ctx.scale(pulse, pulse);
  ctx.drawImage(starImg(), STAR_BOX.x - STAR.x, STAR_BOX.y - STAR.y, STAR_BOX.w, STAR_BOX.h);
  ctx.restore();
  // a four-point glint on its top point, flaring on its own beat
  const g = Math.max(0, Math.sin(t * w(1.5))) ** 4 * glow;
  if (g > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gx = STAR.x - 2;
    const gy = STAR.y - STAR.r + 2;
    ctx.fillStyle = rgba('#fffbe8', g);
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(gx - dx * 16, gy - dy * 16);
      ctx.lineTo(gx + dy * 1.6, gy + dx * 1.6);
      ctx.lineTo(gx + dx * 16, gy + dy * 16);
      ctx.lineTo(gx - dy * 1.6, gy - dx * 1.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// ——— the foot ———

/** Reaching for the star: toes reaching down and spread to grab. Caught: curled tight. */
const REACH: Stance = { pose: pose({ curl: -0.25, wiggle: [0.35, -0.2, 0.2, -0.25, 0.3] }), tilt: 0.04, sx: 0.98, sy: 1.04, lift: 0 };
const CAUGHT: Stance = { pose: pose({ curl: 0.8, wiggle: [0.6, -0.4, 0.5, -0.5, 0.4] }), tilt: -0.06, sx: 1.03, sy: 0.96, lift: 0 };
/** The toes wiggling as it reaches: the other half of the wiggle. */
const WIGGLE: Stance = { pose: pose({ curl: 0.1, wiggle: [-0.3, 0.25, -0.2, 0.3, -0.25] }), tilt: 0.02, sx: 0.98, sy: 1.04, lift: 0 };
const STANCE = { reach: REACH, wiggle: WIGGLE, caught: CAUGHT };
type Which = keyof typeof STANCE;
const FOOT_ID = 'patty';
const FOOT_BOX = { x: -80, y: -330, w: 160, h: 360 };
const feetCache = C.map<string, HTMLCanvasElement>();
/** The foot in the water (its sole's contact at (0, 0)): the surface's cool light on top, the water's blue thicker up
 *  its leg, its leg fading into the bright surface. */
function footImg(which: Which): HTMLCanvasElement {
  const got = feetCache.get(which);
  if (got) return got;
  const c = onCanvas(FOOT_BOX, (x) => {
    drawFigure(x, FOOT_ID, STANCE[which], 0, 0, FOOT.w, { leg: 460 });
    // (in the water: its colours through the sea's blue-green, multiplied so its own shading stays; the water's haze
    // thicker up its leg towards the surface)
    x.globalCompositeOperation = 'multiply';
    const mg = x.createLinearGradient(0, FOOT_BOX.y, 0, 0);
    mg.addColorStop(0, '#a8d0e0');
    mg.addColorStop(1, '#e4ecea');
    x.fillStyle = mg;
    x.fillRect(FOOT_BOX.x, FOOT_BOX.y, FOOT_BOX.w, FOOT_BOX.h);
    x.globalCompositeOperation = 'destination-in';
    drawFigure(x, FOOT_ID, STANCE[which], 0, 0, FOOT.w, { leg: 460 });
    x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, FOOT_BOX.y, 0, 0);
    g.addColorStop(0, rgba('#2a6a8a', 0.3));
    g.addColorStop(0.6, rgba('#1a5a80', 0.1));
    g.addColorStop(1, rgba('#1a5a80', 0));
    x.fillStyle = g;
    x.fillRect(FOOT_BOX.x, FOOT_BOX.y, FOOT_BOX.w, FOOT_BOX.h);
  });
  const lit = rimLit(c, [
    { from: [-0.5, -1], col: '#bff0ff', w: 3, soft: 1.4, a: 0.45 },
    { from: [0.8, 0.4], col: '#3a8ab0', w: 3, soft: 1.4, a: 0.35 },
  ]) as HTMLCanvasElement;
  feetCache.set(which, lit);
  return lit;
}
/** The star's warm light on its sole and toes (a copy of its lower part, tinted gold, laid on as light). */
const warmCache = C.map<string, HTMLCanvasElement>();
function footWarm(which: Which): HTMLCanvasElement {
  const got = warmCache.get(which);
  if (got) return got;
  const src = footImg(which);
  // (only its foot end, where the light reaches: the bottom fifth)
  const y0 = Math.floor(src.height * 0.78);
  const [c, x] = makeCanvas(src.width, src.height - y0);
  x.drawImage(src, 0, -y0);
  x.globalCompositeOperation = 'source-in';
  const g = x.createLinearGradient(0, src.height - y0, 0, src.height * 0.8 - y0);
  g.addColorStop(0, 'rgba(255,180,70,0.6)');
  g.addColorStop(1, 'rgba(255,180,70,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, src.width, src.height);
  warmCache.set(which, c);
  return c;
}

// ——— the timeline ———

const T = { open: -1.4, wide: 1.7, enter: 1.7, hover: 3.2, dip: 3.75, lift: 3.95, slam: 4.25, shut: 4.42, free: 4.95, gone: 5.6, burp: 5.45 };
/** How open the lid is (0 shut … 1 wide, a touch over in the anticipation; a rebound after the slam). */
function openAt(t: number): number {
  // (it starts opening again before the loop comes round: shut only from the snap to the chuckle)
  if (t >= LOOP + T.open) return sstep(LOOP + T.open, LOOP + T.wide, t);
  if (t < T.lift) return sstep(T.open, T.wide, t) - (t > T.dip ? 0.05 * Math.sin(((t - T.dip) / (T.lift - T.dip)) * Math.PI) : 0);
  if (t < T.slam) return 1 + 0.14 * sstep(T.lift, T.slam - 0.04, t);
  if (t < T.shut) {
    const u = (t - T.slam) / (T.shut - T.slam);
    return 1.14 * (1 - u * u);
  }
  // (a small rebound as it bites, then shut; it bites again with each tug)
  const tug = t < T.free ? Math.abs(Math.sin(((t - T.shut) / (T.free - T.shut)) * Math.PI * 3)) * 0.05 : 0;
  // (after the foot has gone it chuckles: two little lifts, a burp of bubbles each)
  const ch = t > T.burp && t < T.burp + 0.7 ? Math.abs(Math.sin(((t - T.burp) / 0.35) * Math.PI)) * 0.24 : 0;
  return Math.max(0, 0.1 * Math.sin(sat((t - T.shut) / 0.25) * Math.PI)) + tug + ch;
}
/** Where the foot's sole is (y), and whether it's caught. */
function footAt(t: number): { y: number; caught: boolean; vis: boolean; jolt: number } {
  if (t < T.enter || t > T.gone + 0.3) return { y: -400, caught: false, vis: false, jolt: 0 };
  if (t < T.hover) return { y: SURF - 40 + (FOOT.hover - SURF + 40) * sstep(T.enter, T.hover, t), caught: false, vis: true, jolt: 0 };
  if (t < T.dip) return { y: FOOT.hover + 4 * Math.sin((t - T.hover) * w(4)), caught: false, vis: true, jolt: 0 };
  if (t < T.slam) return { y: FOOT.hover + (FOOT.reach - FOOT.hover) * sstep(T.dip, T.slam - 0.05, t), caught: false, vis: true, jolt: 0 };
  if (t < T.free) {
    // (caught: it tugs three times, harder each time)
    const u = (t - T.slam) / (T.free - T.slam);
    const tug = Math.abs(Math.sin(u * Math.PI * 3)) * (6 + 8 * u);
    return { y: FOOT.reach - tug, caught: true, vis: true, jolt: 1 - sat(u * 3) };
  }
  // (free: it shoots back up, toes curled)
  const u = sstep(T.free, T.gone, t);
  return { y: FOOT.reach - 14 - u * 420, caught: false, vis: true, jolt: 0 };
}
/** The star's light (0…1): its glow in the water while it's open. */
const lightAt = (t: number) => Math.min(1, openAt(t) * 1.1);

// ——— the world ———

/** The water looking up from the sea bed at dusk: the surface overhead bright where the sky shows through it, the
 *  water deepening to blue-green down to the far floor, faint rays. */
function water(ctx: Ctx, r: () => number): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HORIZON + 30 }, [
    [0, '#7ab8c8'],
    [0.12, '#4a96b0'],
    [0.4, '#22688a'],
    [0.75, '#154c6c'],
    [1, '#123e5a'],
  ]);
  // (light falling through it: soft, many, faint: the surface's light, not a beam)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const x0 = 40 + r() * 480;
    const wd = 8 + r() * 26;
    const lean = (x0 - CX) * 0.35;
    const g = ctx.createLinearGradient(0, SURF, 0, HORIZON);
    g.addColorStop(0, rgba('#bfe8ff', 0.04 + r() * 0.04));
    g.addColorStop(1, rgba('#bfe8ff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - wd / 2, SURF);
    ctx.lineTo(x0 + wd / 2, SURF);
    ctx.lineTo(x0 + lean + wd * 1.6, HORIZON);
    ctx.lineTo(x0 + lean - wd * 1.6, HORIZON);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The surface from below: the sky at dusk through it, broken into a net of bright cells, the window brightest
 *  overhead, the edges going to the deep's reflection. */
function surface(ctx: Ctx, r: () => number): void {
  const g = ctx.createLinearGradient(0, 0, 0, SURF + 14);
  g.addColorStop(0, '#f0c8a0');
  g.addColorStop(0.45, '#a8d0d8');
  g.addColorStop(1, rgba('#4a96b0', 0));
  ctx.fillStyle = g;
  ctx.fillRect(-30, 0, W + 60, SURF + 14);
  // (the window: the sky's warm dusk in the middle)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, CX + 30, -10, 300, '#ffb070', 0.4, 0.22);
  ctx.restore();
  // the ripples: cells of light, flattened by the angle, smaller towards the far edge
  const fade = (m: Ctx) => {
    const fg = m.createLinearGradient(0, 0, 0, SURF + 12);
    fg.addColorStop(0, 'rgba(0,0,0,1)');
    fg.addColorStop(0.7, 'rgba(0,0,0,0.6)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = fg;
    m.fillRect(-30, 0, W + 60, SURF + 14);
  };
  ctx.save();
  ctx.translate(0, 0);
  ctx.scale(1, 0.32);
  texture(ctx, 'caustics', (m) => {
    m.save();
    m.scale(1, 1 / 0.32);
    fade(m);
    m.restore();
  }, { x: -30, y: 0, w: W + 60, h: (SURF + 14) / 0.32 }, { blend: 'lighter', alpha: 0.55, tint: '#fff0d8', scale: 120, offset: [r() * 100, r() * 100] });
  ctx.restore();
  // (the surface's underside darker in its troughs)
  for (let i = 0; i < 30; i++) {
    const x = r() * W;
    const y = 8 + r() * (SURF - 6);
    ctx.fillStyle = rgba('#2a5a78', 0.08 + r() * 0.08);
    ctx.beginPath();
    ctx.ellipse(x, y, 20 + r() * 40, 2 + r() * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The far floor: the sand rising away into the blue, low reefs and coral heads dim in the water. */
function farFloor(ctx: Ctx, r: () => number): void {
  const g = ctx.createLinearGradient(0, SAND_TOP - 30, 0, HORIZON + 30);
  g.addColorStop(0, rgba('#1e587a', 0));
  g.addColorStop(0.5, '#1e587a');
  g.addColorStop(1, '#2a6a80');
  ctx.fillStyle = g;
  ctx.fillRect(0, SAND_TOP - 30, W, HORIZON - SAND_TOP + 60);
  // reef mounds and coral heads: dim, bluer the further
  for (let layer = 0; layer < 2; layer++) {
    const far = layer === 0;
    for (let i = 0; i < (far ? 9 : 6); i++) {
      const x = r() * W;
      if (!far && Math.abs(x - CX) < 160) continue;
      const base = SAND_TOP + (far ? 6 : 18);
      const wd = (far ? 40 : 60) + r() * (far ? 60 : 80);
      const ht = (far ? 14 : 26) + r() * (far ? 16 : 30);
      const col = far ? '#2a6680' : '#245c74';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x - wd / 2, base);
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        ctx.lineTo(x - wd / 2 + u * wd, base - ht * Math.sin(u * Math.PI) * (0.75 + 0.35 * vnoise(x + k, i, 3)));
      }
      ctx.closePath();
      ctx.fill();
      // (lit on top from the surface)
      ctx.strokeStyle = rgba('#8ad0e8', far ? 0.18 : 0.25);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 2; k <= 6; k++) {
        const u = k / 8;
        ctx.lineTo(x - wd / 2 + u * wd, base - ht * Math.sin(u * Math.PI) * (0.75 + 0.35 * vnoise(x + k, i, 3)) + 1);
      }
      ctx.stroke();
      // a fan of coral on some
      if (!far && r() < 0.7) {
        ctx.strokeStyle = rgba('#3a7088', 0.8);
        ctx.lineWidth = 1;
        for (let b = 0; b < 9; b++) {
          const a = -Math.PI / 2 + (b - 4) * 0.16;
          ctx.beginPath();
          ctx.moveTo(x, base - ht * 0.8);
          ctx.lineTo(x + Math.cos(a) * ht * 1.1, base - ht * 0.8 + Math.sin(a) * ht * 1.1);
          ctx.stroke();
        }
      }
    }
  }
  // (the haze where the floor goes into the blue)
  const hz = ctx.createLinearGradient(0, SAND_TOP - 20, 0, SAND_TOP + 30);
  hz.addColorStop(0, rgba('#2a6a88', 0));
  hz.addColorStop(0.5, rgba('#2a6a88', 0.55));
  hz.addColorStop(1, rgba('#2a6a88', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(0, SAND_TOP - 20, W, 50);
}

/** The sand: ripples in perspective, blue-grey in the water, darker near us; shells and pebbles, a rock with a sea fan;
 *  the clam's shadow; the star's light on it (in the still; live it's a glow). */
function seabed(ctx: Ctx, r: () => number): void {
  const box = { x: 0, y: SAND_TOP + 4, w: W, h: H - SAND_TOP - 4 };
  sand(ctx, r, box, '#6a8a8c', { ripples: 140, light: '#cfeaf0', shadow: '#1a3a58', sparkle: 0.4, seed: 7 });
  // (deeper and bluer far off, darker near us under the text)
  const g = ctx.createLinearGradient(0, box.y, 0, H);
  g.addColorStop(0, rgba('#2a6a88', 0.65));
  g.addColorStop(0.25, rgba('#1e5470', 0.2));
  g.addColorStop(0.7, rgba('#0e2a40', 0.25));
  g.addColorStop(1, rgba('#081a2a', 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // long ripples running across, lit on their surface side
  for (let i = 0; i < 26; i++) {
    const t = (i + r() * 0.5) / 26;
    const y = box.y + 10 + t ** 1.5 * (box.h - 10);
    const amp = 2 + t * 6;
    const lw = 1 + t * 3;
    ctx.strokeStyle = rgba('#a8d0d8', 0.08 + t * 0.08);
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 8) ctx.lineTo(x, y + Math.sin(x * (0.02 / (0.4 + t)) + i * 1.7) * amp - lw);
    ctx.stroke();
    ctx.strokeStyle = rgba('#0a2236', 0.12 + t * 0.12);
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 8) ctx.lineTo(x, y + Math.sin(x * (0.02 / (0.4 + t)) + i * 1.7) * amp + lw);
    ctx.stroke();
  }
  // the clam's shadow round its foot
  ctx.save();
  ctx.translate(CX + 10, LIP + BOWL_H * 0.66);
  ctx.scale(1, 0.18);
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, HALF * 1.25);
  sg.addColorStop(0, rgba('#06141e', 0.75));
  sg.addColorStop(0.7, rgba('#06141e', 0.35));
  sg.addColorStop(1, rgba('#06141e', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(-HALF * 1.3, -HALF * 1.3, HALF * 2.6, HALF * 2.6);
  ctx.restore();
  // shells, pebbles and bits of coral strewn about, bigger near us
  for (let i = 0; i < 46; i++) {
    const t = r();
    const y = box.y + 20 + t ** 0.8 * (box.h - 30);
    const x = r() * W;
    if (Math.abs(x - CX) < HALF + 10 && y < LIP + BOWL_H * 0.8) continue;
    const s = 1.5 + t * 6 + r() * 2;
    const kind = r();
    ctx.save();
    ctx.translate(x, y);
    // (its shadow)
    ctx.fillStyle = rgba('#06141e', 0.35);
    ctx.beginPath();
    ctx.ellipse(s * 0.3, s * 0.35, s * 1.1, s * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    if (kind < 0.45) {
      // a pebble
      const pg = ctx.createRadialGradient(-s * 0.3, -s * 0.4, 0, 0, 0, s);
      pg.addColorStop(0, mix('#8aa0a0', '#a89888', r()));
      pg.addColorStop(1, '#2a4048');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(0, 0, s, s * 0.6, r() - 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind < 0.85) {
      // a small shell, ribbed fan
      ctx.rotate((r() - 0.5) * 1.2);
      const sc = ctx.createLinearGradient(0, -s, 0, s * 0.4);
      sc.addColorStop(0, '#e8dcd0');
      sc.addColorStop(1, '#7a8a90');
      ctx.fillStyle = sc;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.4);
      ctx.arc(0, s * 0.4, s, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#5a6a70', 0.6);
      ctx.lineWidth = 0.6;
      for (let k = 1; k < 6; k++) {
        const a = -Math.PI * 0.85 + (k / 6) * Math.PI * 0.7;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.4);
        ctx.lineTo(Math.cos(a) * s, s * 0.4 + Math.sin(a) * s);
        ctx.stroke();
      }
    } else {
      // a twig of dead coral
      ctx.strokeStyle = '#c8c0b8';
      ctx.lineWidth = s * 0.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.lineTo(s * 0.4, -s * 0.3);
      ctx.lineTo(s, -s * 0.9);
      ctx.moveTo(s * 0.4, -s * 0.3);
      ctx.lineTo(s * 0.9, 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }
  // sea urchins: dark spiny balls, lit on top, their spines catching the light
  for (const [ux, uy, us] of [
    [432, 452, 13],
    [462, 470, 9],
    [212, 440, 8],
    [500, 520, 15],
  ] as [number, number, number][]) {
    ctx.fillStyle = rgba('#06141e', 0.45);
    ctx.beginPath();
    ctx.ellipse(ux + 3, uy + us * 0.5, us * 1.4, us * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let k2 = 0; k2 < 46; k2++) {
      const a2 = -Math.PI * 1.05 + (k2 / 45) * Math.PI * 1.1 + (r() - 0.5) * 0.1;
      const len = us * (1.4 + r() * 0.8);
      const up = -Math.sin(a2);
      ctx.strokeStyle = mix('#1a0a24', '#7a5a9a', Math.max(0, up) * 0.8);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(ux + Math.cos(a2) * us * 0.5, uy + Math.sin(a2) * us * 0.4);
      ctx.lineTo(ux + Math.cos(a2) * len, uy + Math.sin(a2) * len * 0.85);
      ctx.stroke();
    }
    const ug = ctx.createRadialGradient(ux - us * 0.3, uy - us * 0.4, 0, ux, uy, us);
    ug.addColorStop(0, '#5a3a6a');
    ug.addColorStop(1, '#14081c');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.ellipse(ux, uy, us * 0.85, us * 0.62, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(ux + us * 0.85, uy + us * 0.15);
    ctx.lineTo(ux - us * 0.85, uy + us * 0.15);
    ctx.fill();
  }
  // a cowrie, glossy, on the sand to the right
  ctx.save();
  ctx.translate(372, 500);
  ctx.rotate(-0.25);
  ctx.fillStyle = rgba('#06141e', 0.4);
  ctx.beginPath();
  ctx.ellipse(4, 7, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const cw = ctx.createRadialGradient(-6, -6, 1, 0, 0, 20);
  cw.addColorStop(0, '#e8d8c0');
  cw.addColorStop(0.5, '#a07a5a');
  cw.addColorStop(1, '#3a2a24');
  ctx.fillStyle = cw;
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let k2 = 0; k2 < 18; k2++) {
    ctx.fillStyle = rgba('#f4ead8', 0.5);
    ctx.beginPath();
    ctx.arc(-14 + r() * 28, -7 + r() * 10, 0.8 + r() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.beginPath();
  ctx.ellipse(-6, -6, 6, 2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // a rock at the lower left, crusted pink with coralline, feather-duster worms on it (framing, near)
  const rock: [number, number][] = [
    [-30, H + 10],
    [-24, 470],
    [10, 436],
    [52, 424],
    [96, 432],
    [132, 458],
    [150, 500],
    [156, 560],
    [170, H + 10],
  ];
  crag(ctx, r, rock, { col: '#4a6a72', light: [-0.3, -1], lightCol: '#a8d8e8', facet: 34, edgeX: 100, wet: 0.3 });
  ctx.save();
  ctx.beginPath();
  rock.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 26; i++) {
    const x = -20 + r() * 170;
    const y = 430 + r() * 150;
    // (coralline crust: patches of pink, lumpy, soft-edged)
    const cg = ctx.createRadialGradient(x, y, 0, x, y, 8 + r() * 12);
    cg.addColorStop(0, rgba(r() < 0.6 ? '#b06a90' : '#a87a8a', 0.3 + r() * 0.2));
    cg.addColorStop(1, rgba('#b06a90', 0));
    ctx.fillStyle = cg;
    ctx.fillRect(x - 22, y - 22, 44, 44);
  }
  const dark = ctx.createLinearGradient(0, 440, 0, H);
  dark.addColorStop(0, rgba('#06141e', 0));
  dark.addColorStop(1, rgba('#06141e', 0.6));
  ctx.fillStyle = dark;
  ctx.fillRect(-30, 420, 200, H - 420);
  ctx.restore();
  for (const [fx0, fy0, fs] of [
    [40, 428, 13],
    [70, 424, 10],
    [118, 440, 11],
  ] as [number, number, number][]) {
    ctx.strokeStyle = '#3a2a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx0, fy0 + 6);
    ctx.lineTo(fx0, fy0 - fs * 0.6);
    ctx.stroke();
    for (let k2 = 0; k2 < 14; k2++) {
      const a2 = -Math.PI + (k2 / 13) * Math.PI;
      ctx.strokeStyle = rgba(k2 % 2 ? '#e8a0c0' : '#f0d8e0', 0.75);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(fx0, fy0 - fs * 0.6);
      ctx.quadraticCurveTo(fx0 + Math.cos(a2) * fs * 0.6, fy0 - fs * 0.6 + Math.sin(a2) * fs * 0.8, fx0 + Math.cos(a2) * fs, fy0 - fs * 0.6 + Math.sin(a2) * fs * 0.9);
      ctx.stroke();
    }
  }
}

// ——— seagrass ———

interface Tuft {
  x: number;
  base: number;
  n: number;
  h: number;
  spread: number;
}
const TUFTS: Tuft[] = [
  { x: 520, base: H + 6, n: 22, h: 150, spread: 70 },
  { x: 196, base: H + 6, n: 14, h: 110, spread: 46 },
];
const tuftBox = (f: Tuft) => ({ x: Math.round(f.x - f.spread - f.h * 0.5), y: Math.round(f.base - f.h - 10), w: Math.round(f.spread * 2 + f.h), h: Math.round(f.h + 10) });
/** A tuft of seagrass: long ribbon blades from one root, bending over with the current, dark at the root, lit along
 *  their tops by the surface. */
function tuft(ctx: Ctx, r: () => number, f: Tuft): void {
  for (let i = 0; i < f.n; i++) {
    const x0 = f.x + (r() - 0.5) * f.spread;
    const len = f.h * (0.55 + r() * 0.5);
    const bend = (r() - 0.35) * 0.9;
    const wd = 3 + r() * 2.5;
    const tipx = x0 + Math.sin(bend) * len;
    const tipy = f.base - Math.cos(bend) * len;
    const cx1 = x0 + Math.sin(bend) * len * 0.2;
    const cy1 = f.base - len * 0.7;
    const g = ctx.createLinearGradient(0, f.base, 0, tipy);
    g.addColorStop(0, '#0a1a14');
    g.addColorStop(0.6, '#2a4a2a');
    g.addColorStop(1, '#5a7a3a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - wd / 2, f.base);
    ctx.quadraticCurveTo(cx1 - wd / 2, cy1, tipx, tipy);
    ctx.quadraticCurveTo(cx1 + wd / 2, cy1, x0 + wd / 2, f.base);
    ctx.fill();
    ctx.strokeStyle = rgba('#a8d0a0', 0.35);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x0 + wd * 0.2, f.base - len * 0.3);
    ctx.quadraticCurveTo(cx1 + wd * 0.3, cy1, tipx, tipy);
    ctx.stroke();
  }
}

// ——— kelp ———

interface Frond {
  x: number;
  base: number;
  h: number;
  /** Its blades' length, how much the water's blue lies over it (further: more), its sway's phase. */
  blade: number;
  far: number;
  phase: number;
}
const FRONDS: Frond[] = [
  { x: 150, base: SAND_TOP + 4, h: 250, blade: 34, far: 0.75, phase: 0.6 },
  { x: 58, base: SAND_TOP + 14, h: 300, blade: 46, far: 0.45, phase: 0 },
  { x: 106, base: SAND_TOP + 10, h: 270, blade: 40, far: 0.55, phase: 1.7 },
  { x: 418, base: SAND_TOP + 4, h: 250, blade: 34, far: 0.75, phase: 2.4 },
  { x: 476, base: SAND_TOP + 10, h: 280, blade: 42, far: 0.55, phase: 3.1 },
  { x: 524, base: SAND_TOP + 16, h: 320, blade: 48, far: 0.4, phase: 4.2 },
];
const unionBox = (bs: { x: number; y: number; w: number; h: number }[]) => {
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
};
const frondBox = (f: Frond) => ({ x: Math.round(f.x - f.blade * 1.6 - 10), y: Math.max(0, Math.round(f.base - f.h - 30)), w: Math.round(f.blade * 3.2 + 30), h: Math.round(Math.min(f.h + 40, f.base + 10)) });
/** A kelp frond: a slender stipe rising to the surface, long ruffled blades streaming up off it on alternate sides, each
 *  from a small gas bladder; golden brown and translucent, the surface's light through the blades (brighter the
 *  higher), the water's blue over it with distance. */
function frond(ctx: Ctx, r: () => number, f: Frond): void {
  const top = f.base - f.h;
  const stipeAt = (u: number): [number, number] => [f.x + Math.sin(u * 4 + f.phase) * 5 + Math.sin(u * 9 + f.phase * 2) * 2, f.base - u * f.h];
  ctx.strokeStyle = '#4a3c18';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let u = 0; u <= 1; u += 0.02) ctx.lineTo(...stipeAt(u));
  ctx.stroke();
  const n = Math.round(f.h / 15);
  for (let i = 0; i < n; i++) {
    const u = 0.05 + (i / n) * 0.93;
    const [sx, sy] = stipeAt(u);
    const side = i % 2 ? 1 : -1;
    const len = f.blade * (0.8 + r() * 0.5) * (1 - u * 0.25);
    const bw = len * (0.17 + r() * 0.05);
    const th0 = -Math.PI / 2 + side * (0.75 + r() * 0.35);
    const th1 = -Math.PI / 2 + 0.25 + (r() - 0.5) * 0.3;
    // (its centre line: out from the stipe, then streaming up with the current)
    const pts: [number, number, number][] = [];
    let px = sx;
    let py = sy;
    const N = 14;
    for (let k = 0; k <= N; k++) {
      const s = k / N;
      const th = th0 + (th1 - th0) * Math.pow(s, 0.6);
      pts.push([px, py, th]);
      px += (Math.cos(th) * len) / N;
      py += (Math.sin(th) * len) / N;
    }
    const half = (s: number) => bw * 0.5 * Math.sin(Math.PI * Math.pow(s, 0.55)) * (1 + 0.2 * Math.sin(s * 26 + i * 1.3));
    const blade = new Path2D();
    pts.forEach(([x, y, th], k) => {
      const hw = half(k / N);
      const nx = -Math.sin(th);
      const ny = Math.cos(th);
      if (k === 0) blade.moveTo(x + nx * hw, y + ny * hw);
      else blade.lineTo(x + nx * hw, y + ny * hw);
    });
    for (let k = N; k >= 0; k--) {
      const [x, y, th] = pts[k];
      const hw = half(k / N);
      blade.lineTo(x + Math.sin(th) * hw, y - Math.cos(th) * hw);
    }
    blade.closePath();
    const [ex, ey] = pts[N];
    const lit = 0.55 + 0.45 * u;
    const bg = ctx.createLinearGradient(sx, sy, ex, ey);
    bg.addColorStop(0, '#4a3e16');
    bg.addColorStop(0.5, mix('#7a6424', '#b89a3a', lit * 0.6));
    bg.addColorStop(1, mix('#8a7430', '#d8c060', lit * 0.7));
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = bg;
    ctx.fill(blade);
    // (the light through it: brighter down its middle; its midrib)
    ctx.globalAlpha = 0.25 * lit;
    ctx.strokeStyle = '#f0e090';
    ctx.lineWidth = bw * 0.35;
    ctx.beginPath();
    pts.slice(2, N - 1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#3a2e10';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.globalAlpha = 1;
    // the bladder at its root
    const bl = ctx.createRadialGradient(sx - 0.8, sy - 1, 0, sx, sy, 3.4);
    bl.addColorStop(0, '#d8c070');
    bl.addColorStop(1, '#4a3a14');
    ctx.fillStyle = bl;
    ctx.beginPath();
    ctx.ellipse(sx + side * 2, sy - 1, 2.6, 3.4, side * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // (the water's blue over it, thicker the further and lower down)
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(0, top, 0, f.base);
  g.addColorStop(0, rgba('#4a9ab8', 0.15 + f.far * 0.35));
  g.addColorStop(1, rgba('#1e5a78', 0.3 + f.far * 0.45));
  ctx.fillStyle = g;
  const b = frondBox(f);
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.restore();
}

// ——— the shoal, bubbles, the burst ———

const fishImg = C.slot<HTMLCanvasElement>();
/** A small reef fish side on, facing right: blue-silver back, white belly, a yellow stripe, a forked tail. */
function fish(): HTMLCanvasElement {
  if (fishImg.v) return fishImg.v;
  const [c, x] = makeCanvas(56, 24);
  x.scale(2, 2);
  const body = new Path2D();
  body.moveTo(25, 6);
  body.bezierCurveTo(22, 1.5, 12, 1, 6, 5);
  body.lineTo(1, 1.5);
  body.lineTo(2.5, 6);
  body.lineTo(1, 10.5);
  body.lineTo(6, 7);
  body.bezierCurveTo(12, 11, 22, 10.5, 25, 6);
  const g = x.createLinearGradient(0, 1, 0, 11);
  g.addColorStop(0, '#1a3a5a');
  g.addColorStop(0.45, '#5a8aa8');
  g.addColorStop(0.62, '#b8ccd8');
  g.addColorStop(1, '#8aa0b0');
  x.fillStyle = g;
  x.fill(body);
  x.strokeStyle = 'rgba(255,214,90,0.9)';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(7, 5.2);
  x.quadraticCurveTo(15, 4.2, 23, 5.4);
  x.stroke();
  x.fillStyle = '#0a1420';
  x.beginPath();
  x.arc(21.5, 5.2, 0.9, 0, Math.PI * 2);
  x.fill();
  fishImg.v = c;
  return c;
}
/** The shoal: each fish's place round the shoal's middle and its own wander. */
const SHOAL = Array.from({ length: 22 }, (_, i) => {
  const r = rng(100 + i);
  return { ox: (r() - 0.5) * 100, oy: (r() - 0.5) * 64, s: 0.7 + r() * 0.5, ph: r() * Math.PI * 2, sp: 1 + Math.round(r() * 2) };
});
/** Where the shoal's middle is, how much they look at the star, how scattered. */
function shoalAt(t: number): { x: number; y: number; look: number; scatter: number } {
  const lookK = t >= LOOP + T.open + 0.4 ? sstep(LOOP + T.open + 0.4, LOOP + T.wide, t) : sstep(T.open + 0.4, T.wide, t) * (1 - sstep(T.slam, T.slam + 0.3, t));
  const scatter = sstep(T.slam - 0.05, T.slam + 0.25, t) * (1 - sstep(T.slam + 0.8, 7.4, t));
  // (circling slowly off to the right; drawn in towards the star while it shows; one lap a loop)
  const a = (t / LOOP) * Math.PI * 2;
  const x = 476 + Math.cos(a) * 26 - lookK * 14;
  const y = 104 + Math.sin(a) * 12 + lookK * 34;
  return { x, y, look: lookK, scatter };
}
function drawShoal(ctx: Ctx, t: number, glow: number): void {
  const img = fish();
  const s = shoalAt(t);
  const a = (t / LOOP) * Math.PI * 2;
  for (const f of SHOAL) {
    const wob = Math.sin(t * w(1.3) * f.sp + f.ph);
    let x = s.x + f.ox + Math.cos(t * w(0.8) + f.ph) * 8;
    let y = s.y + f.oy + wob * 5;
    // (scattered: thrown out from the shoal's middle and back)
    const ang0 = Math.atan2(f.oy, f.ox);
    x += Math.cos(ang0) * s.scatter * 90 * f.s;
    y += Math.sin(ang0) * s.scatter * 60 * f.s;
    // its heading: along the circle, turned to the star as it looks, away as it scatters
    const swim = a + Math.PI / 2 + wob * 0.2;
    const toStar = Math.atan2(STAR.y - y, STAR.x - x);
    let hd = swim + angDiff(swim, toStar) * s.look;
    hd = hd + angDiff(hd, ang0) * s.scatter;
    const vx = Math.cos(hd);
    const sz = 38 * f.s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hd);
    if (vx < 0) ctx.scale(1, -1);
    ctx.globalAlpha = 0.95;
    ctx.drawImage(img, -sz / 2, -sz * 0.22, sz, sz * 0.43);
    ctx.restore();
    // (the star's light catching their flanks)
    if (glow > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, x, y, sz * 0.4, '#ffc860', 0.12 * glow * s.look);
      ctx.restore();
    }
  }
}
const angDiff = (a: number, b: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

const bubbleImg = C.slot<HTMLCanvasElement>();
/** A bubble: clear, a bright rim lit from above, a glint. */
function bubble(): HTMLCanvasElement {
  if (bubbleImg.v) return bubbleImg.v;
  const [c, x] = makeCanvas(32, 32);
  const g = x.createRadialGradient(16, 16, 8, 16, 16, 15);
  g.addColorStop(0, 'rgba(200,240,255,0.08)');
  g.addColorStop(0.8, 'rgba(200,240,255,0.35)');
  g.addColorStop(1, 'rgba(230,250,255,0.9)');
  x.fillStyle = g;
  x.beginPath();
  x.arc(16, 16, 15, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,0.95)';
  x.beginPath();
  x.ellipse(11, 10, 4, 2.6, -0.6, 0, Math.PI * 2);
  x.fill();
  bubbleImg.v = c;
  return c;
}
/** The bubbles a burst throws: each its own size, angle and rise (made once). */
const BURST = Array.from({ length: 34 }, (_, i) => {
  const r = rng(300 + i);
  return { a: r() * Math.PI * 2, v: 60 + r() * 120, s: 2.5 + r() * 7, rise: 60 + r() * 70, wob: r() * 6, d: r() * 0.25 };
});
/** Bubbles off the toes at the snap, and again as it pulls free, rising and wobbling to the surface. */
function drawBubbles(ctx: Ctx, t: number, fx: number, fy: number): void {
  const img = bubble();
  for (const [t0, n, from] of [
    [T.slam, BURST.length, [fx, fy]],
    [T.free, 16, [fx, fy - 6]],
    [T.enter + 0.4, 12, [FOOT.x, SURF + 40]],
    [T.burp + 0.1, 10, [CX - 30, LIP - 6]],
    [T.burp + 0.45, 12, [CX + 40, LIP - 6]],
  ] as [number, number, [number, number]][]) {
    for (let i = 0; i < n; i++) {
      const b = BURST[i];
      const age = t - t0 - b.d;
      if (age <= 0 || age > 1.9) continue;
      const out = 1 - Math.exp(-age * 5);
      const x = from[0] + Math.cos(b.a) * b.v * 0.35 * out + Math.sin(age * 6 + b.wob) * 3;
      const y = from[1] + Math.sin(b.a) * b.v * 0.25 * out - b.rise * age * (0.6 + age * 0.5);
      if (y < SURF - 4) continue;
      const a = sat((1.9 - age) / 0.5) * sat(age * 8);
      ctx.globalAlpha = a;
      ctx.drawImage(img, x - b.s, y - b.s, b.s * 2, b.s * 2);
    }
  }
  ctx.globalAlpha = 1;
}
/** The crit: a star of light bursting off the toes (four long rays and four short, white at the heart, gold out). */
function critBurst(ctx: Ctx, x: number, y: number, k: number): void {
  if (k <= 0 || k >= 1) return;
  const grow = 1 - (1 - k) ** 3;
  const a = (1 - k) ** 1.5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 130 * grow + 30, '#ffd060', 0.8 * a);
  glowFast(ctx, x, y, 44 * grow + 14, '#fffbe0', a);
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const len = (i % 2 ? 50 : 150) * grow;
    const wd = i % 2 ? 6 : 12;
    const g = ctx.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.addColorStop(0, rgba('#fffbe8', a));
    g.addColorStop(0.4, rgba('#ffd060', a * 0.8));
    g.addColorStop(1, rgba('#ffa020', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang + Math.PI / 2) * wd, y + Math.sin(ang + Math.PI / 2) * wd);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.lineTo(x + Math.cos(ang - Math.PI / 2) * wd, y + Math.sin(ang - Math.PI / 2) * wd);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ——— the clam at a moment ———

/** The clam and the foot: the inside, the lid lifted by `open`, the foot, the bowl over its toes, the lid's lip over them
 *  when it's shut on them; the star's light spilling out. `rock` lifts the clam as the foot tugs. */
function clamScene(ctx: Ctx, t: number, open: number, foot: ReturnType<typeof footAt>, rock: number): void {
  const p = clamParts();
  ctx.save();
  ctx.translate(0, -rock);
  // inside (only the part between the lips shows)
  if (open > 0.01) {
    ctx.drawImage(p.inner, INNER_BOX.x, INNER_BOX.y, INNER_BOX.w, INNER_BOX.h);
    drawStar(ctx, t, lightAt(t));
  }
  // the lid: lifted and foreshortened as it swings back on its hinge
  const lift = open * 26;
  const sy = 1 - open * 0.4;
  const top = LID_BOX.y;
  ctx.save();
  ctx.translate(0, top - lift);
  ctx.scale(1, sy);
  ctx.translate(0, -top);
  ctx.drawImage(p.lid, LID_BOX.x, LID_BOX.y, LID_BOX.w, LID_BOX.h);
  ctx.restore();
  // its lip lit from inside while it's open
  const glow = lightAt(t);
  if (glow > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, STAR.x, LIP - 10 - open * 40, 150, '#ffb850', 0.26 * glow);
    ctx.restore();
  }
  ctx.restore();
  // the foot
  if (foot.vis) {
    const which: Which = foot.caught || t > T.slam ? 'caught' : 'reach';
    const img = footImg(which);
    const sq = 1 + foot.jolt * 0.05;
    // (it sways as it comes down, kicks as it shoots back up)
    const sway = t < T.slam ? Math.sin(t * w(2.2)) * 0.035 : Math.sin((t - T.free) * 22) * 0.08 * sat(1 - (t - T.free) / 0.6) * (t > T.free ? 1 : 0);
    const fx = FOOT.x + (t < T.slam ? Math.sin(t * w(1.1)) * 6 : 0);
    ctx.save();
    // (only below the surface: its leg goes up through it)
    ctx.beginPath();
    ctx.rect(0, SURF - 2, W, H);
    ctx.clip();
    ctx.translate(fx, foot.y);
    ctx.rotate(sway);
    ctx.scale(1 / sq, sq);
    ctx.drawImage(img, FOOT_BOX.x, FOOT_BOX.y, FOOT_BOX.w, FOOT_BOX.h);
    // (its toes wiggle as it reaches: the other pose laid over on a beat)
    if (which === 'reach') {
      const wg = Math.max(0, Math.sin(t * w(5)));
      if (wg > 0.02) {
        ctx.globalAlpha = wg;
        ctx.drawImage(footImg('wiggle'), FOOT_BOX.x, FOOT_BOX.y, FOOT_BOX.w, FOOT_BOX.h);
        ctx.globalAlpha = 1;
      }
    }
    const warm = glow * sat((foot.y - 120) / 80);
    if (warm > 0.02) {
      ctx.globalAlpha = warm * 0.55;
      ctx.globalCompositeOperation = 'lighter';
      const wm = footWarm(which);
      // (its foot end only: laid where it sits in the foot's box)
      ctx.drawImage(wm, FOOT_BOX.x, FOOT_BOX.y + FOOT_BOX.h * (1 - wm.height / footImg(which).height), FOOT_BOX.w, (FOOT_BOX.h * wm.height) / footImg(which).height);
    }
    ctx.restore();
    // (its leg above the surface, seen up through it: broken sideways at the water line, paler in the sky's light)
    ctx.save();
    ctx.globalAlpha = sat((foot.y - SURF - 10) / 40);
    ctx.beginPath();
    ctx.rect(0, 0, W, SURF - 2);
    ctx.clip();
    ctx.globalAlpha *= 0.28;
    ctx.translate(FOOT.x + 7 + Math.sin(t * w(2)) * 2, foot.y);
    ctx.scale(1.08, 1);
    ctx.drawImage(img, FOOT_BOX.x, FOOT_BOX.y, FOOT_BOX.w, FOOT_BOX.h);
    ctx.restore();
    // (where its leg goes through the surface: a ring of ruffled light round it)
    if (foot.y > SURF - 20) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#f0fcff', 0.3);
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 2; i++)
        for (const side of [-1, 1]) {
          const rx = 36 + i * 18 + 4 * Math.sin(t * w(3) + i);
          ctx.beginPath();
          ctx.ellipse(FOOT.x, SURF + 1, rx, 3 + i * 1.5, 0, side < 0 ? Math.PI * 0.6 : -Math.PI * 0.4, side < 0 ? Math.PI * 1.4 : Math.PI * 0.4);
          ctx.stroke();
        }
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(0, -rock);
  // the bowl, over the toes in the gap
  ctx.drawImage(p.bowl, BOWL_BOX.x, BOWL_BOX.y, BOWL_BOX.w, BOWL_BOX.h);
  // shut on the toes: the lid's lip over them
  if (foot.vis && foot.caught && open < 0.3) {
    const lift = open * 26;
    const sy = 1 - open * 0.4;
    ctx.save();
    ctx.translate(0, LID_BOX.y - lift);
    ctx.scale(1, sy);
    ctx.translate(0, -LID_BOX.y);
    // (only its lip: the band over the toes)
    ctx.beginPath();
    for (let px = CX - HALF; px <= CX + HALF; px += 4) ctx.lineTo(px, lipY(px) + 2);
    for (let px = CX + HALF; px >= CX - HALF; px -= 4) ctx.lineTo(px, lipY(px) - 24);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(p.lid, LID_BOX.x, LID_BOX.y, LID_BOX.w, LID_BOX.h);
    ctx.restore();
  }
  // (shut, the light leaks out along the lip)
  const leak = (1 - sat(open * 4)) * (0.5 + 0.5 * Math.sin(t * w(1.6)));
  if (leak > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35 * leak;
    glowFast(ctx, STAR.x, LIP + 8, 46, '#ffc860', 0.8);
    glowFast(ctx, STAR.x - 70, LIP + 4, 26, '#ffc860', 0.5);
    glowFast(ctx, STAR.x + 70, LIP + 4, 26, '#ffc860', 0.5);
    ctx.restore();
  }
  ctx.restore();
}

/** The sand thrown up from under the clam as it slams, settling. */
function sandPuffs(ctx: Ctx, t: number, puffs: HTMLCanvasElement[]): void {
  const age = t - T.slam;
  if (age <= 0 || age > 2.6) return;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const u = (i >> 1) / 5;
    const out = 1 - Math.exp(-age * 2.2);
    const x = CX + side * (HALF * (0.6 + u * 0.5) + out * (40 + u * 50));
    const y = LIP + BOWL_H * 0.62 - out * (14 + u * 24) - age * 4;
    const s = 30 + out * 50 + u * 20;
    ctx.globalAlpha = 0.5 * (1 - age / 2.6) * sat(age * 6);
    ctx.drawImage(puffs[i % puffs.length], x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}

// ——— the still ———

/** The still: the reach, the clam wide open on the star, the toes hovering over it, the shoal looking. */
const STILL_T = T.lift + 0.1;
function stillMoment(ctx: Ctx): void {
  const t = STILL_T;
  clamScene(ctx, t, openAt(t), { ...footAt(t), y: FOOT.hover - 8 }, 0);
  drawShoal(ctx, t, 1);
}

// ——— the card ———

export const MICHELIN_CARD: CardSceneSpec = {
  id: 'michelin',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 286, y: 214, r: 112 },
  // (6.5: the clam's parts and Patty's three stances its live code paints, 1.4 MB, counted since run 10)
  budget: 6.5 * 1048576,
  textures: ['caustics', 'stone'],
  layers: [
    { id: 'water', depth: 1, box: { x: 0, y: 0, w: W, h: HORIZON + 30 }, draw: (ctx, r) => water(ctx, r) },
    { id: 'far', depth: 1, box: { x: 0, y: SAND_TOP - 40, w: W, h: HORIZON - SAND_TOP + 80 }, draw: (ctx, r) => farFloor(ctx, r) },
    { id: 'surface', depth: 0.95, motion: 'sprite', box: { x: -30, y: 0, w: W + 60, h: SURF + 16 }, draw: (ctx, r) => surface(ctx, r) },
    { id: 'sand', depth: 0.5, box: { x: 0, y: SAND_TOP, w: W, h: H - SAND_TOP }, draw: (ctx, r) => seabed(ctx, r) },
    // the kelp either side, swaying together on the swell (a sprite a side)
    ...(['L', 'R'] as const).map((side) => {
      const fs = FRONDS.filter((f) => (side === 'L' ? f.x < CX : f.x > CX));
      return { id: `kelp${side}`, depth: 0.7, motion: 'sprite' as const, box: unionBox(fs.map(frondBox)), draw: (ctx: Ctx, r: () => number) => fs.forEach((f) => frond(ctx, r, f)) };
    }),
    // the surface's light playing over the sand: two nets of caustics drifting apart (light: they add)
    ...(['caustA', 'caustB'] as const).map((id, i) => ({
      id,
      depth: 0.5,
      motion: 'sprite' as const,
      blend: 'lighter' as GlobalCompositeOperation,
      res: 0.5,
      box: i ? { x: -40, y: SAND_TOP - 10, w: W + 80, h: 190 } : { x: -40, y: SAND_TOP - 10, w: W + 80, h: H - SAND_TOP + 20 },
      draw(ctx: Ctx, r: () => number) {
        const b = i ? { x: -40, y: SAND_TOP - 10, w: W + 80, h: 190 } : { x: -40, y: SAND_TOP - 10, w: W + 80, h: H - SAND_TOP + 20 };
        const fade = (m: Ctx) => {
          const g = m.createLinearGradient(0, b.y, 0, b.y + b.h);
          g.addColorStop(0, rgba('#000000', 0));
          g.addColorStop(0.15, rgba('#000000', 0.7));
          g.addColorStop(0.6, rgba('#000000', 0.5));
          g.addColorStop(1, rgba('#000000', 0.25));
          m.fillStyle = g;
          m.fillRect(b.x, b.y, b.w, b.h);
        };
        // (flattened by the angle we see the sand at)
        ctx.save();
        ctx.translate(0, b.y);
        ctx.scale(1, 0.45);
        ctx.translate(0, -b.y);
        texture(ctx, 'caustics', (m) => {
          m.save();
          m.translate(0, b.y);
          m.scale(1, 1 / 0.45);
          m.translate(0, -b.y);
          fade(m);
          m.restore();
        }, { x: b.x, y: b.y, w: b.w, h: b.h / 0.45 }, { blend: 'source-over', alpha: i ? 0.2 : 0.28, tint: i ? '#6ac8e8' : '#bff0ff', scale: i ? 150 : 210, rot: i ? 0.4 : -0.3, offset: [r() * 200, r() * 200] });
        ctx.restore();
      },
    })),
    ...TUFTS.map((f, i) => ({ id: `tuft${i}`, depth: 0.25, motion: 'sprite' as const, res: 0.75, box: tuftBox(f), draw: (ctx: Ctx, r: () => number) => tuft(ctx, r, f) })),
    {
      // the still's moment (reduced motion; live, the top drawing plays it)
      id: 'moment', stillOnly: true,
      depth: 0.4,
      motion: 'sprite',
      box: { x: CX - HALF - 30, y: 0, w: HALF * 2 + 90, h: LIP + BOWL_H + 30 },
      draw: (ctx) => stillMoment(ctx),
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#3a8ab0', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#020a12', 0.5),
};

registerCardScene(MICHELIN_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  const surf = k.sprite('surface');
  const ca = k.sprite('caustA');
  const cb = k.sprite('caustB');
  const kelp = (['L', 'R'] as const).map((side, i) => ({ s: k.sprite(`kelp${side}`), x: side === 'L' ? 100 : 470, phase: i * 2.1 }));
  for (const { s, x } of kelp) s.pivot = [x, SAND_TOP + 10];
  const tufts = TUFTS.map((f, i) => ({ f, s: k.sprite(`tuft${i}`) }));
  for (const { f, s } of tufts) s.pivot = [f.x, f.base];
  const puffs = billows('#6a8a90', true);
  let t = 0;
  return {
    loop: LOOP,
    // (what it paints for itself, a slice at a time in idle moments before it first moves: src/ui/cardArt.ts)
    *prepare() {
      yield* clamPartsSteps();
      yield;
      for (const w0 of ['reach', 'wiggle', 'caught'] as const) {
        footImg(w0);
        yield;
      }
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      if (k.calm) return;
      // the surface drifts, the caustics drift apart and back, the kelp sways on the swell
      surf.x = Math.sin(t * w(0.5)) * 14;
      ca.x = Math.sin(t * w(0.42)) * 18;
      ca.y = Math.cos(t * w(0.31)) * 6;
      cb.x = Math.sin(t * w(0.29) + 2) * -22;
      cb.y = Math.sin(t * w(0.37) + 1) * 7;
      ca.alpha = 0.85 + Math.sin(t * w(1.7)) * 0.15;
      cb.alpha = 0.8 + Math.sin(t * w(1.3) + 1) * 0.2;
      tufts.forEach(({ s }, i) => (s.rotation = Math.sin(t * w(0.8) + i * 2 + 1) * 0.05));
      for (const { s, phase } of kelp) s.rotation = Math.sin(t * w(0.8) + phase) * 0.03 + Math.sin(t * w(1.6) + phase * 2) * 0.007;
    },
    draw(ctx) {
      if (k.calm) return;
      const open = openAt(t);
      const foot = footAt(t);
      const glow = lightAt(t);
      // the star's light on the water and the sand
      ctx.save();
      ctx.translate(...k.shift(0.5));
      if (glow > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, STAR.x, STAR.y + 10, 300, '#ffb850', 0.26 * glow);
        glowFast(ctx, STAR.x, LIP + BOWL_H + 50, 300, '#ffc070', 0.2 * glow);
        ctx.globalCompositeOperation = 'source-over';
      }
      sandPuffs(ctx, t, puffs);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.4));
      // (the clam rocks up as the foot tugs at it)
      const hop = t > T.burp && t < T.burp + 0.7 ? Math.abs(Math.sin(((t - T.burp) / 0.35) * Math.PI)) * 4 : 0;
      const rock = (foot.caught ? Math.max(0, FOOT.reach - foot.y) * 0.25 : 0) + hop;
      clamScene(ctx, t, open, foot, rock);
      const toes: [number, number] = [FOOT.x - 4, foot.y - 12];
      critBurst(ctx, toes[0], toes[1], (t - T.slam) / 0.7);
      drawBubbles(ctx, t, toes[0], toes[1]);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.35));
      drawShoal(ctx, t, glow);
      ctx.restore();
    },
  };
});
