// Space for the location kit: planets lit by a sun (oceans, land, weather, a terminator with city lights on the
// night side, a thin atmosphere glowing at the limb), nebulae painted as soft drifting light with dark dust lanes,
// and the airless ground of a moon (regolith, craters lit hard from one side); and the sky's great events: an eclipse,
// a black hole, a whirl drawn in to a point, a star blowing apart, a fireball's tail.

import { type Ctx, makeCanvas, mix, rgba, shade } from '../util';
import { type Box, type R } from './kit';
import { sparks } from './fx';
import { drift, lay, noiseMask, softly } from './paint';

export interface PlanetOpts {
  ocean: string;
  land: string;
  /** A second land tone (deserts, high ground) laid over part of the land. */
  land2?: string;
  cloud?: string;
  /** Cloud cover (0…1, default 0.5). */
  clouds?: number;
  /** The air at the limb (a blue for an Earth). */
  atmo: string;
  /** Direction towards the sun, as an angle (radians, screen space: 0 = right, -π/2 = up). */
  sunAng: number;
  /** How far the terminator sits across the disc towards the sun: −1 (all night) … 0 (half lit) … 1 (full). */
  phase?: number;
  /** City lights on the night side (0…1). */
  lights?: number;
  /** Paint only what shows in this box (a huge planet seen close up). */
  view?: Box;
  /** Size of the land masses relative to the disc (default 1; smaller for a close view). */
  scale?: number;
  /** Squash the land masses vertically (a close view near the limb sees them foreshortened): default 0.62. */
  flat?: number;
  seed?: number;
  /** Paint only the night side's lights (for a live layer that fades them in). */
  lightsOnly?: boolean;
}

/** A planet: a disc of ocean and land with weather over it, lit from the sun's side, night falling off across a soft
 * terminator (city lights there), the limb darkened and the atmosphere glowing as a thin rim on the lit side. */
export function planet(ctx: Ctx, r: R, x: number, y: number, rad: number, o: PlanetOpts): void {
  const seed = o.seed ?? 11;
  void r;
  const disc = { x: x - rad, y: y - rad, w: rad * 2, h: rad * 2 };
  const v = o.view ? inter(disc, o.view) : disc;
  if (!v) return;
  const sx = Math.cos(o.sunAng);
  const sy = Math.sin(o.sunAng);
  const phase = o.phase ?? 0.3;
  // the land masks are laid over a square of `side` px (so a close-up keeps continents a sensible size)
  const flat = o.flat ?? 0.62;
  const side = Math.max(rad * 2 * (o.scale ?? 1), v.w * 1.1, (v.h * 1.1) / flat);
  const mx = o.view ? v.x + v.w / 2 : x;
  const my = o.view ? v.y + v.h / 2 : y;
  const mbox = (k: number) => ({ x: mx - side / 2 + k * 37 - 40, y: my - (side * flat) / 2, w: side + 80, h: side * flat });
  const clipDisc = (c: Ctx) => {
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
    c.clip();
  };
  // the night: a gradient across the disc along the sun's direction, from full day to night past the terminator
  const night = (c: Ctx, a: number, col = '#02040c') => {
    const g = c.createLinearGradient(x + sx * rad, y + sy * rad, x - sx * rad, y - sy * rad);
    const t = Math.max(0.05, Math.min(0.95, 0.5 + phase * 0.5));
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(Math.max(0, t - 0.12), rgba(col, 0));
    g.addColorStop(Math.min(1, t + 0.1), rgba(col, a));
    g.addColorStop(1, rgba(col, a));
    c.fillStyle = g;
    c.fillRect(v.x, v.y, v.w, v.h);
  };
  if (o.lightsOnly) {
    ctx.save();
    clipDisc(ctx);
    cityLights(ctx, v, mbox(0), seed, o, x, y, rad, sx, sy, phase);
    ctx.restore();
    return;
  }
  ctx.save();
  clipDisc(ctx);
  // ocean: deeper away from the sun, a paler shelf near the land
  const og = ctx.createRadialGradient(x + sx * rad * 0.4, y + sy * rad * 0.4, rad * 0.1, x, y, rad);
  og.addColorStop(0, shade(o.ocean, 0.18));
  og.addColorStop(0.7, o.ocean);
  og.addColorStop(1, shade(o.ocean, -0.3));
  ctx.fillStyle = og;
  ctx.fillRect(v.x, v.y, v.w, v.h);
  lay(ctx, drift(shade(o.ocean, 0.22), shade(o.ocean, -0.25), 5, seed + 1, 256, 160), mbox(0), 0.35);
  // the shelf, then land, then the second tone (masks of the same noise at rising thresholds: coasts nest)
  lay(ctx, noiseMask(5, seed, { cover: 0.42, soft: 0.06, col: mix(o.ocean, '#9ad8e0', 0.35), w: 256, h: 160 }), mbox(0), 0.5);
  lay(ctx, noiseMask(5, seed, { cover: 0.4, soft: 0.02, col: o.land, w: 256, h: 160 }), mbox(0), 1);
  if (o.land2) lay(ctx, noiseMask(5, seed, { cover: 0.2, soft: 0.07, col: o.land2, w: 256, h: 160 }), mbox(0), 0.9);
  // high ground, darker, in the middle of the masses
  lay(ctx, noiseMask(5, seed, { cover: 0.1, soft: 0.08, col: shade(o.land, -0.3), w: 256, h: 160 }), mbox(0), 0.6);
  lay(ctx, drift(shade(o.land, 0.2), shade(o.land, -0.3), 18, seed + 3, 256, 160), mbox(0), 0.18);
  // weather: banks of cloud with swirls and long streamers, softly lit (no puffs)
  const cl = o.clouds ?? 0.5;
  if (cl > 0) {
    const cc = o.cloud ?? '#f4f8ff';
    lay(ctx, noiseMask(7, seed + 7, { cover: 0.3 * cl + 0.05, soft: 0.14, col: cc, w: 256, h: 160 }), mbox(1), 0.85);
    lay(ctx, noiseMask(11, seed + 9, { cover: 0.22 * cl, soft: 0.12, col: cc, w: 256, h: 160 }), mbox(2), 0.5);
  }
  // the sun's glint on the ocean
  const gx = x + sx * rad * 0.45;
  const gy = y + sy * rad * 0.45;
  const sg = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad * 0.35);
  sg.addColorStop(0, rgba('#fff8e8', 0.28));
  sg.addColorStop(1, rgba('#fff8e8', 0));
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = sg;
  ctx.fillRect(v.x, v.y, v.w, v.h);
  ctx.globalCompositeOperation = 'source-over';
  // night, with a warm band where the sun sets along the terminator
  night(ctx, 0.92);
  if (o.lights) cityLights(ctx, v, mbox(0), seed, o, x, y, rad, sx, sy, phase);
  // the limb darkens (light grazes the edge through more air), then the air itself glows
  const lg = ctx.createRadialGradient(x, y, rad * 0.75, x, y, rad);
  lg.addColorStop(0, rgba('#000008', 0));
  lg.addColorStop(1, rgba('#000008', 0.35));
  ctx.fillStyle = lg;
  ctx.fillRect(v.x, v.y, v.w, v.h);
  const ag = ctx.createRadialGradient(x, y, rad * 0.9, x, y, rad);
  ag.addColorStop(0, rgba(o.atmo, 0));
  ag.addColorStop(1, rgba(o.atmo, 0.55));
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = ag;
  ctx.fillRect(v.x, v.y, v.w, v.h);
  ctx.globalCompositeOperation = 'source-over';
  // (the atmosphere is lit only on the day side)
  night(ctx, 0.5, '#000006');
  ctx.restore();
  // the halo of air beyond the limb, on the lit side: a thin bright line fading out into space
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const hw = rad * 0.04 + 6;
  const hg = ctx.createRadialGradient(x, y, rad - 2, x, y, rad + hw);
  hg.addColorStop(0, rgba(mix(o.atmo, '#ffffff', 0.4), 0.85));
  hg.addColorStop(0.25, rgba(o.atmo, 0.45));
  hg.addColorStop(1, rgba(o.atmo, 0));
  ctx.beginPath();
  ctx.arc(x, y, rad + hw, 0, Math.PI * 2);
  ctx.arc(x, y, rad - 2, 0, Math.PI * 2, true);
  ctx.clip();
  ctx.fillStyle = hg;
  const ex = v.x - hw;
  const ey = v.y - hw;
  ctx.fillRect(ex, ey, v.w + hw * 2, v.h + hw * 2);
  // dark where the night side is
  ctx.globalCompositeOperation = 'destination-out';
  const ng = ctx.createLinearGradient(x + sx * rad, y + sy * rad, x - sx * rad, y - sy * rad);
  const t = Math.max(0.05, Math.min(0.95, 0.5 + phase * 0.5));
  ng.addColorStop(0, 'rgba(0,0,0,0)');
  ng.addColorStop(Math.min(1, t + 0.05), 'rgba(0,0,0,0)');
  ng.addColorStop(Math.min(1, t + 0.3), 'rgba(0,0,0,0.92)');
  ng.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = ng;
  ctx.fillRect(ex, ey, v.w + hw * 2, v.h + hw * 2);
  ctx.restore();
}

function cityLights(ctx: Ctx, v: Box, mb: Box, seed: number, o: PlanetOpts, x: number, y: number, rad: number, sx: number, sy: number, phase: number): void {
  // speckle on the land only, on the night side only (an offscreen, cut by the land mask and the night)
  const k = 0.5;
  const [c, g] = makeCanvas(Math.max(1, v.w * k), Math.max(1, v.h * k));
  g.scale(k, k);
  g.translate(-v.x, -v.y);
  // towns: tight clusters of tiny warm points, a few cities glowing, roads of light strung between some
  let s = seed * 9301 + 49297;
  const rr = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = Math.round((v.w * v.h) / 700);
  for (let i = 0; i < n; i++) {
    const cx = v.x + rr() * v.w;
    const cy = v.y + rr() * v.h;
    const big = rr() < 0.08;
    const k2 = big ? 14 : 3 + Math.floor(rr() * 5);
    for (let j = 0; j < k2; j++) {
      const px = cx + (rr() - 0.5) * (big ? 26 : 10);
      const py = cy + (rr() - 0.5) * (big ? 10 : 4);
      g.fillStyle = rr() < 0.3 ? 'rgba(255,244,210,0.95)' : 'rgba(255,190,90,0.8)';
      g.fillRect(px, py, 1.6 + rr() * 1.4, 1.2 + rr());
    }
    if (big) {
      const gg = g.createRadialGradient(cx, cy, 0, cx, cy, 22);
      gg.addColorStop(0, 'rgba(255,190,90,0.45)');
      gg.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = gg;
      g.fillRect(cx - 22, cy - 22, 44, 44);
    }
  }
  g.globalCompositeOperation = 'destination-in';
  lay(g, noiseMask(5, seed, { cover: 0.36, soft: 0.06, col: '#000000', w: 256, h: 160 }), mb, 1);
  const ng = g.createLinearGradient(x + sx * rad, y + sy * rad, x - sx * rad, y - sy * rad);
  const t = Math.max(0.05, Math.min(0.95, 0.5 + phase * 0.5));
  ng.addColorStop(0, 'rgba(0,0,0,0)');
  ng.addColorStop(Math.min(1, t + 0.08), 'rgba(0,0,0,0)');
  ng.addColorStop(Math.min(1, t + 0.22), 'rgba(0,0,0,1)');
  ng.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = ng;
  g.fillRect(v.x, v.y, v.w, v.h);
  ctx.save();
  ctx.globalAlpha = o.lights ?? 0;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(c, v.x, v.y, v.w, v.h);
  ctx.restore();
}

function inter(a: Box, b: Box): Box | null {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** A nebula: soft light drifting through a box in two or three colours (screened on), cut by dark lanes of dust,
 * a scatter of young stars in its brightest knots. */
export function nebula(ctx: Ctx, r: R, box: Box, cols: string[], a: number, seed = 5): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  cols.forEach((c, i) => {
    lay(ctx, noiseMask(3 + i, seed + i * 13, { cover: 0.4, soft: 0.35, col: c, w: 192, h: 108 }), box, a * (1 - i * 0.2));
    lay(ctx, noiseMask(8 + i * 3, seed + i * 7 + 2, { cover: 0.3, soft: 0.2, col: mix(c, '#ffffff', 0.25), w: 192, h: 108 }), box, a * 0.4);
  });
  ctx.globalCompositeOperation = 'source-over';
  // dust lanes: dark, wispy
  lay(ctx, noiseMask(6, seed + 40, { cover: 0.28, soft: 0.12, col: '#02030a', w: 192, h: 108 }), box, 0.55);
  lay(ctx, noiseMask(16, seed + 41, { cover: 0.2, soft: 0.04, kind: 'web', col: '#02030a', w: 192, h: 108 }), box, 0.35);
  ctx.restore();
  // young stars in it
  for (let i = 0; i < 14; i++) {
    const x = box.x + r() * box.w;
    const y = box.y + r() * box.h;
    const c = cols[Math.floor(r() * cols.length)];
    const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
    g.addColorStop(0, rgba('#ffffff', 0.8));
    g.addColorStop(0.2, rgba(mix(c, '#ffffff', 0.5), 0.4));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 10, y - 10, 20, 20);
  }
}

/** A bright star with diffraction spikes (seen through glass or a lens). */
export function starburst(ctx: Ctx, x: number, y: number, s: number, col = '#eaf2ff', a = 0.9): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(x, y, 0, x, y, s * 3);
  g.addColorStop(0, rgba('#ffffff', a));
  g.addColorStop(0.15, rgba(col, a * 0.5));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const lg = ctx.createLinearGradient(x - dx * s * 5, y - dy * s * 5, x + dx * s * 5, y + dy * s * 5);
    lg.addColorStop(0, rgba(col, 0));
    lg.addColorStop(0.5, rgba('#ffffff', a * 0.7));
    lg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = lg;
    ctx.fillRect(x - (dx ? s * 5 : 0.6), y - (dy ? s * 5 : 0.6), dx ? s * 10 : 1.2, dy ? s * 10 : 1.2);
  }
  ctx.restore();
}

/**
 * A crater on flat ground seen at a low angle (an ellipse), lit hard by a sun from the top left: a black crescent of
 * shadow thrown by the far-left rim across the floor, the near-right inner wall blazing, a raised lip lit on its far
 * side, a darker ring of ejecta round it.
 */
export function crater(ctx: Ctx, r: R, x: number, y: number, rx: number, ry: number, base: string, o: { shadow?: string; lit?: string; ejecta?: number } = {}): void {
  const sh = o.shadow ?? '#05060c';
  const lit = o.lit ?? shade(base, 0.35);
  // ejecta: a soft paler ring and a few rays
  if (o.ejecta ?? 0.5) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const eg = ctx.createRadialGradient(0, 0, rx * 0.9, 0, 0, rx * 1.9);
    eg.addColorStop(0, rgba(shade(base, 0.2), 0.35 * (o.ejecta ?? 0.5)));
    eg.addColorStop(1, rgba(shade(base, 0.2), 0));
    ctx.fillStyle = eg;
    ctx.fillRect(-rx * 2, -rx * 2, rx * 4, rx * 4);
    ctx.restore();
  }
  // the raised lip: its outer far-left slope lit, near-right slope in shadow
  ctx.save();
  ctx.lineWidth = Math.max(2, ry * 0.16);
  ctx.strokeStyle = rgba(lit, 0.55);
  ctx.beginPath();
  ctx.ellipse(x, y - ry * 0.04, rx * 1.06, ry * 1.1, 0, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();
  ctx.strokeStyle = rgba(sh, 0.3);
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.04, rx * 1.08, ry * 1.12, 0, Math.PI * 1.9, Math.PI * 2.85);
  ctx.stroke();
  ctx.restore();
  // the bowl
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  const bg = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
  bg.addColorStop(0, shade(base, -0.4));
  bg.addColorStop(0.6, shade(base, -0.1));
  bg.addColorStop(1, lit);
  ctx.fillStyle = bg;
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  // the shadow thrown by the far-left rim (a crescent: the bowl minus itself shifted along the light)
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.ellipse(x + rx * 0.22, y + ry * 0.3, rx * 0.96, ry * 0.92, 0, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  // the near-right inner wall catches the full sun
  const wg = ctx.createRadialGradient(x + rx * 0.5, y + ry * 0.7, 0, x + rx * 0.5, y + ry * 0.7, rx * 0.8);
  wg.addColorStop(0, rgba(lit, 0.6));
  wg.addColorStop(1, rgba(lit, 0));
  ctx.fillStyle = wg;
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  // a few boulders on the floor
  for (let i = 0; i < Math.round(rx / 30); i++) {
    const bx = x + (r() - 0.3) * rx;
    const by = y + (r() - 0.2) * ry * 0.8;
    const s = 1.5 + r() * rx * 0.03;
    ctx.fillStyle = rgba(sh, 0.7);
    ctx.beginPath();
    ctx.ellipse(bx + s * 0.8, by + s * 0.3, s * 1.6, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(lit, 0.8);
    ctx.beginPath();
    ctx.ellipse(bx, by, s, s * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ——— the sky's great events (a topping card's sky, a boss's) ———

/**
 * A total eclipse: the moon's black disc (`rad`) over the sun, the corona round it in long soft streamers, the
 * chromosphere's thin pink thread at the limb, and the diamond ring, the last bead of sun blazing at one edge (`bead`:
 * its angle, radians; null for none). `part` paints only the corona (light that adds: a sprite that breathes) or only
 * the disc and its bead.
 */
export function eclipse(ctx: Ctx, r: R, x: number, y: number, rad: number, o: { corona?: string; bead?: number | null; streamers?: number; part?: 'corona' | 'disc' } = {}): void {
  if (o.part !== 'disc') corona(ctx, r, x, y, rad, o.corona ?? '#e8e0ff', o.streamers ?? 18);
  if (o.part === 'corona') return;
  // the moon's disc, the faint earthshine on it, the chromosphere's pink thread at its limb
  ctx.save();
  const dg = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 0, x, y, rad);
  dg.addColorStop(0, '#1a1830');
  dg.addColorStop(1, '#04030a');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ff6a9a', 0.55);
  ctx.lineWidth = Math.max(0.8, rad * 0.035);
  ctx.beginPath();
  ctx.arc(x, y, rad * 1.01, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (o.bead !== null) {
    const b = o.bead ?? -2.3;
    starburst(ctx, x + Math.cos(b) * rad * 1.02, y + Math.sin(b) * rad * 1.02, rad * 0.16, '#fff6e0', 1);
  }
}

/** The corona round an eclipsed disc: a wide glow, long uneven streamers (longest along the equator), the bright
 * inner corona tight to the limb. Light that adds. */
function corona(ctx: Ctx, r: R, x: number, y: number, rad: number, col: string, streamers: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the corona: a wide soft glow, then the streamers, long and uneven, painted soft
  const g = ctx.createRadialGradient(x, y, rad * 0.9, x, y, rad * 3.4);
  g.addColorStop(0, rgba(col, 0.5));
  g.addColorStop(0.18, rgba(col, 0.2));
  g.addColorStop(0.5, rgba(mix(col, '#7a6ad8', 0.5), 0.1));
  g.addColorStop(1, rgba('#5a4ab8', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - rad * 3.4, y - rad * 3.4, rad * 6.8, rad * 6.8);
  const R0 = rad * 5;
  softly(
    ctx,
    { x: x - R0, y: y - R0, w: R0 * 2, h: R0 * 2 },
    (c) => {
      for (let i = 0; i < streamers; i++) {
        const a = (i / streamers) * Math.PI * 2 + (r() - 0.5) * 0.3;
        // (longest along the sun's equator, as a real corona's are)
        const eq = Math.abs(Math.cos(a)) ** 2;
        const len = rad * (1.4 + r() * 1.4 + eq * 1.8);
        const wd = rad * (0.12 + r() * 0.16);
        const ex = x + Math.cos(a) * len;
        const ey = y + Math.sin(a) * len;
        const mx = x + Math.cos(a) * (rad + len) * 0.5;
        const my = y + Math.sin(a) * (rad + len) * 0.5;
        const nx = Math.cos(a + Math.PI / 2) * wd;
        const ny = Math.sin(a + Math.PI / 2) * wd;
        const sg = c.createLinearGradient(x + Math.cos(a) * rad, y + Math.sin(a) * rad, ex, ey);
        sg.addColorStop(0, rgba(col, 0.34));
        sg.addColorStop(1, rgba(col, 0));
        c.fillStyle = sg;
        c.beginPath();
        c.moveTo(x + Math.cos(a + 0.5) * rad, y + Math.sin(a + 0.5) * rad);
        c.quadraticCurveTo(mx + nx, my + ny, ex, ey);
        c.quadraticCurveTo(mx - nx, my - ny, x + Math.cos(a - 0.5) * rad, y + Math.sin(a - 0.5) * rad);
        c.closePath();
        c.fill();
      }
    },
    0.5,
    'lighter',
  );
  // the inner corona: bright and tight to the limb
  const ig = ctx.createRadialGradient(x, y, rad, x, y, rad * 1.45);
  ig.addColorStop(0, rgba('#ffffff', 0.95));
  ig.addColorStop(0.25, rgba(col, 0.6));
  ig.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(x, y, rad * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * A black hole: its shadow (`rad`), the accretion disc round it seen nearly edge-on (squashed by `tilt`, turned by
 * `spin`), the disc's far side bent up over the top and under the bottom by its gravity, a thin photon ring at the
 * shadow's edge, the near side of the disc across its front. The side turning towards us (the left) is the brighter.
 * `cols`: the disc's heart, body and edge.
 */
export function blackHole(ctx: Ctx, r: R, x: number, y: number, rad: number, o: BlackHoleOpts = {}): void {
  const [heart, body, edge] = o.cols ?? ['#fff4d8', '#ffb050', '#c83a1a'];
  const tilt = o.tilt ?? 0.2;
  const rot = o.spin ?? -0.12;
  const colAt = (t: number) => (t < 0.5 ? mix(heart, body, t * 2) : mix(body, edge, (t - 0.5) * 2));
  /** One sweep of the disc's streaks between angles a0…a1. */
  const streaks = (a0: number, a1: number, n: number, k = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const t = r();
      const rr = rad * (1.35 + t * 1.6);
      const s = a0 + r() * (a1 - a0);
      const l = 0.3 + r() * 1.2;
      const beam = 0.55 + 0.45 * -Math.cos(s + l / 2);
      ctx.strokeStyle = rgba(colAt(t), (0.25 + r() * 0.5) * beam * k);
      ctx.lineWidth = rad * (0.03 + r() * 0.07) * (1.2 - t * 0.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, rr, rr * tilt, 0, s, Math.min(a1, s + l));
      ctx.stroke();
    }
    ctx.restore();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the glow it throws on the sky
  if (o.glow !== false) blackHoleGlow(ctx, x, y, rad, o.cols);
  // the disc's back half (behind the hole)
  streaks(Math.PI, Math.PI * 2, 140);
  // its far side lensed up over the top of the shadow and, thinner, under it
  for (const [up, k] of [
    [true, 1],
    [false, 0.45],
  ] as const) {
    for (let i = 0; i < 26; i++) {
      const t = r() * 0.8;
      const rr = rad * (1.06 + t * 0.55);
      ctx.strokeStyle = rgba(colAt(t), (0.2 + r() * 0.45) * k);
      ctx.lineWidth = rad * (0.03 + r() * 0.06);
      ctx.beginPath();
      if (up) ctx.arc(x, y, rr, Math.PI + 0.05 + r() * 0.2, Math.PI * 2 - 0.05 - r() * 0.2);
      else ctx.arc(x, y, rr * 0.92, 0.25 + r() * 0.2, Math.PI - 0.25 - r() * 0.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // the shadow, and the photon ring at its edge
  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(heart, 0.9);
  ctx.lineWidth = Math.max(0.8, rad * 0.04);
  ctx.beginPath();
  ctx.arc(x, y, rad * 1.03, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba(body, 0.35);
  ctx.lineWidth = rad * 0.12;
  ctx.stroke();
  // the near half of the disc, across the front
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const fg = ctx.createRadialGradient(0, 0, rad * 1.2, 0, 0, rad * 3);
  fg.addColorStop(0, rgba(heart, 0.5));
  fg.addColorStop(0.5, rgba(body, 0.3));
  fg.addColorStop(1, rgba(edge, 0));
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(0, 0, rad * 3, rad * 3 * tilt, 0, 0, Math.PI);
  ctx.ellipse(0, 0, rad * 1.3, rad * 1.3 * tilt, 0, Math.PI, 0, true);
  ctx.fill();
  ctx.restore();
  streaks(0, Math.PI, 160, 1.2);
  // (the near disc where it crosses the shadow, dimmed: a pale bar across the dark reads as a lid, not a disc)
  const front = o.front ?? 1;
  if (front < 1) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(x, y, rad * 0.97, 0, Math.PI * 2);
    ctx.fillStyle = rgba('#000000', 1 - front);
    ctx.fill();
  }
  ctx.restore();
}

export interface BlackHoleOpts {
  /** The heart's, the body's and the edge's colours of the disc. */
  cols?: [string, string, string];
  /** The disc's height over its width as we see it, and its turn (radians). */
  tilt?: number;
  spin?: number;
  /** The glow it throws on the sky (default on; off to paint it in a layer of its own: `blackHoleGlow`). */
  glow?: boolean;
  /** How much of the near disc shows across the shadow (0…1, default 1). */
  front?: number;
}

/** The glow a black hole's disc throws on the sky round it (4 radii out). */
export function blackHoleGlow(ctx: Ctx, x: number, y: number, rad: number, cols?: [string, string, string]): void {
  const [, body, edge] = cols ?? ['#fff4d8', '#ffb050', '#c83a1a'];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, rad, x, y, rad * 4);
  g.addColorStop(0, rgba(body, 0.4));
  g.addColorStop(0.4, rgba(edge, 0.14));
  g.addColorStop(1, rgba(edge, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - rad * 4, y - rad * 4, rad * 8, rad * 8);
  ctx.restore();
}

/**
 * A whirl drawn in to a point (a vortex of ink, a galaxy's arms): `arms` spiral arms of many strands winding `turns`
 * times in to (x, y), squashed by `squash` (seen at a slant), thick and dark at the rim, thin and bright at the eye.
 * `cols`: the rim's, the body's and the eye's colours.
 */
export function vortex(ctx: Ctx, r: R, x: number, y: number, rad: number, cols: [string, string, string], o: { arms?: number; turns?: number; squash?: number; strands?: number } = {}): void {
  const arms = o.arms ?? 4;
  const turns = o.turns ?? 1.4;
  const [rim, body, eye] = cols;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, o.squash ?? 0.55);
  ctx.lineCap = 'round';
  // the dark body of the whirl under its arms
  const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
  bg.addColorStop(0, rgba(body, 0.9));
  bg.addColorStop(0.6, rgba(rim, 0.6));
  bg.addColorStop(1, rgba(rim, 0));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();
  const strands = o.strands ?? 7;
  const steps = 40;
  for (let a = 0; a < arms; a++) {
    for (let s = 0; s < strands; s++) {
      const a0 = (a / arms) * Math.PI * 2 + (s - strands / 2) * 0.07 + (r() - 0.5) * 0.08;
      const bright = r();
      let px = 0;
      let py = 0;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        // from the rim (t 0) in to the eye (t 1)
        const rr = rad * (1 - t) ** 1.3 * (0.92 + s * 0.012);
        const th = a0 + t * turns * Math.PI * 2;
        const nx = Math.cos(th) * rr;
        const ny = Math.sin(th) * rr;
        if (i) {
          ctx.strokeStyle = rgba(mix(mix(rim, body, Math.min(1, t * 1.6)), eye, Math.max(0, t * 1.4 - 0.4) * (0.5 + bright * 0.5)), (0.25 + bright * 0.5) * Math.sin(t * Math.PI) ** 0.5);
          ctx.lineWidth = rad * 0.05 * (1 - t) + 0.6;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
        px = nx;
        py = ny;
      }
    }
  }
  // the eye: a hot point it all pours into
  ctx.globalCompositeOperation = 'lighter';
  const eg = ctx.createRadialGradient(0, 0, 0, 0, 0, rad * 0.3);
  eg.addColorStop(0, rgba('#ffffff', 0.9));
  eg.addColorStop(0.3, rgba(eye, 0.6));
  eg.addColorStop(1, rgba(eye, 0));
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * A star blowing itself apart: a white-hot heart with long spikes, the blast's shell rushing out in a ragged ring of
 * glowing filaments, the light it throws round it. `cols`: the heart's, the shell's and its outer edge's. Light that
 * adds.
 */
export function nova(ctx: Ctx, r: R, x: number, y: number, rad: number, cols: [string, string, string] = ['#fffbe8', '#ffd040', '#ff6a2a']): void {
  const [heart, shell, edge] = cols;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad * 2.4);
  g.addColorStop(0, rgba(heart, 0.9));
  g.addColorStop(0.15, rgba(shell, 0.55));
  g.addColorStop(0.45, rgba(edge, 0.18));
  g.addColorStop(1, rgba(edge, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - rad * 2.4, y - rad * 2.4, rad * 4.8, rad * 4.8);
  // the shell: filaments in a ragged ring
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2;
    const d = rad * (0.82 + r() * 0.3);
    const l = rad * (0.08 + r() * 0.25);
    ctx.strokeStyle = rgba(r() < 0.5 ? shell : edge, 0.25 + r() * 0.45);
    ctx.lineWidth = rad * (0.015 + r() * 0.035);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    ctx.quadraticCurveTo(x + Math.cos(a + 0.05) * (d + l * 0.5), y + Math.sin(a + 0.05) * (d + l * 0.5), x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l));
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(shell, 0.35);
  ctx.lineWidth = rad * 0.14;
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.95, 0, Math.PI * 2);
  ctx.stroke();
  // the spikes: six long, six short
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const l = rad * (i % 2 ? 0.9 : 2.1) * (0.85 + r() * 0.3);
    const wd = rad * (i % 2 ? 0.05 : 0.08);
    const sg = ctx.createLinearGradient(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
    sg.addColorStop(0, rgba(heart, 0.95));
    sg.addColorStop(1, rgba(shell, 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a + Math.PI / 2) * wd, y + Math.sin(a + Math.PI / 2) * wd);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.lineTo(x + Math.cos(a - Math.PI / 2) * wd, y + Math.sin(a - Math.PI / 2) * wd);
    ctx.closePath();
    ctx.fill();
  }
  const hg = ctx.createRadialGradient(x, y, 0, x, y, rad * 0.4);
  hg.addColorStop(0, rgba('#ffffff', 1));
  hg.addColorStop(0.5, rgba(heart, 0.8));
  hg.addColorStop(1, rgba(heart, 0));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * A fireball's tail streaming back from its head at (x, y) along `ang` (the way it came), `len` long, `w` wide at the
 * head: layered tongues of flame, dark red at the edge to a white-hot core, smoke peeling off behind, sparks shed
 * along it. Paint the head over it.
 */
export function fireTail(ctx: Ctx, r: R, x: number, y: number, w: number, ang: number, len: number, cols: [string, string, string] = ['#c8321a', '#ff9f1c', '#fff3c4']): void {
  const [edge, body, heart] = cols;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // smoke trailing off it, behind the fire
  for (let i = 0; i < 9; i++) {
    const t = 0.25 + r() * 0.75;
    ctx.fillStyle = rgba('#2a1e1c', 0.25 * (1 - t) + 0.05);
    ctx.beginPath();
    ctx.ellipse(len * t, (r() - 0.5) * w * (0.6 + t), w * (0.3 + t * 0.6), w * (0.25 + t * 0.4), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const [k, col, a] of [
    [1, edge, 0.7],
    [0.72, body, 0.8],
    [0.42, heart, 0.9],
  ] as const) {
    for (let j = 0; j < 4; j++) {
      const l = len * k * (0.7 + r() * 0.35);
      const wd = w * 0.5 * k * (0.85 + r() * 0.3);
      const off = (r() - 0.5) * w * 0.2;
      const g = ctx.createLinearGradient(0, 0, l, 0);
      g.addColorStop(0, rgba(col, a));
      g.addColorStop(0.6, rgba(col, a * 0.45));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-w * 0.1, -wd);
      ctx.bezierCurveTo(l * 0.3, -wd * 1.1 + off, l * 0.7, -wd * 0.3 + off, l, off);
      ctx.bezierCurveTo(l * 0.7, wd * 0.3 + off, l * 0.3, wd * 1.1 + off, -w * 0.1, wd);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  sparks(ctx, r, x + Math.cos(ang) * len * 0.4, y + Math.sin(ang) * len * 0.4, 12, len * 0.5, '#ffd27a', Math.max(1, w * 0.05));
}
