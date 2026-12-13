// Hand of Dough's card (Legendary: full art, layered, tilting): the high striker (run 14's concept gate, HD1). A
// fairground at golden dusk, its lamps just come on: a colossal fist of dough comes down out of the sky on the left and
// slams the high striker's pad; the puck, Baby Toes strapped onto it, rockets up the tower past its marks and rings the
// bell so hard the bell flies off its bracket and away; the tower's bulbs blow one after another up its sides. Then
// the puck slides home, the bulbs come back on one by one, a new bell drops onto the bracket and the fist winds up.
// Far to near: the dusk sky and the fairground's rides and tents (depth 1), its crowd and the ground (0.7), the
// striker's tower (0.5), the fist (a sprite, 0.25), then the top drawing: the puck and Baby, the bell, the bulbs, the
// flour, the sparks.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { footCrowd } from '../../art/scene/crowd';
import { dizzy } from '../../art/scene/fx';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { type Ground, groundX, groundY, wideSky } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('handofdough');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The horizon (the fairground's ground meets the sky behind its rides); the ground plane. */
const HZ = 330;
const G: Ground = { horizon: HZ, vx: 300, foot: H + 40, w: W * 1.4 };
/** The striker: its tower's middle, its board's width, the bracket's top and the platform it stands on; the rail the
 *  puck rides; the bell's place; the pad the fist strikes. */
const TX = 360;
const TW = 58;
const T_TOP = 158;
const T_BASE = 414;
const PUCK_LOW = 384;
const PUCK_HIGH = 238;
const BELL = { x: TX, y: 142, r: 22 };
const PAD = { x: 214, y: 406 };
/** The fist at rest on the pad: the sculpt's origin (its base) and scale (card units a metre). */
const FIST = { x: 214, y: 408, k: 580 };
/** The beats: the wind-up and the slam, the puck's flight, the clang, the bulbs, the puck home, the new bell. */
const SLAM = 1.0;
const RING = 1.5;

const GOLD_SKY = '#ffb46a';
/** The Ferris wheel against the sky on the right: its hub and radius. */
const WHEEL = { x: 500, y: 190, r: 110 };

/** The Ferris wheel turning (a sixteenth of a turn a loop: its spokes come round to where they were), its gondolas
 *  hanging plumb, the rim's lamps just lit and a chase running round them. */
function wheel(ctx: Ctx, t: number): void {
  const { x: fx, y: fy, r: fr } = WHEEL;
  const rot = (t / LOOP) * (TAU / 16);
  ctx.strokeStyle = rgba('#1a1024', 0.9);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(fx, fy, fr, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(fx, fy, fr - 8, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + rot;
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
  }
  ctx.stroke();
  // (a gondola on every spoke: the wheel turns a spoke a loop, so any gap would jump along at the loop's end)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + rot + 0.1;
    const gx = fx + Math.cos(a) * fr;
    const gy = fy + Math.sin(a) * fr;
    ctx.fillStyle = '#1a1024';
    ctx.beginPath();
    ctx.roundRect(gx - 7, gy + 2, 14, 11, 3);
    ctx.fill();
    ctx.fillRect(gx - 0.6, gy, 1.2, 3);
    ctx.fillStyle = rgba('#ffc870', 0.6);
    ctx.fillRect(gx - 5, gy + 5, 10, 2);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU + rot;
    // (the chase by where a lamp is, not which: the wheel carries each two lamps on a loop)
    const ch = 0.55 + 0.45 * Math.max(0, Math.sin(t * w(6) - a * 3.06));
    glowFast(ctx, fx + Math.cos(a) * fr, fy + Math.sin(a) * fr, 5, '#ffe0a0', 0.55 * ch);
  }
  glowFast(ctx, fx, fy, 14, '#ffe0a0', 0.6);
  ctx.restore();
}

/** Dust and flour hanging in the low gold light, drifting (whole drifts a loop). */
function motes(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const ph = ((t / LOOP) * (1 + (i % 3)) + i * 0.137) % 1;
    const x = ((i * 97) % W) + Math.sin(ph * TAU + i) * 20;
    const y = HZ + 120 - ph * 260 + (i % 5) * 20;
    const a = Math.sin(ph * Math.PI) * 0.5;
    ctx.fillStyle = rgba('#ffe8c0', a);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.restore();
}
const BULB = '#ffe8a8';

// ——— the sky and the fairground ———

function sky(ctx: Ctx, r: R): void {
  wideSky(ctx, r, { x: 0, y: 0, w: W, h: HZ }, { horizon: HZ, kind: 'dusk', light: [0.12, -0.02], rows: 4, clouds: 0.7 });
  // the last of the sun just gone behind the rides on the left: a bloom
  glowFast(ctx, 60, HZ - 8, 220, '#ffcf80', 0.45);
  glowFast(ctx, 60, HZ - 4, 70, '#fff2c8', 0.6);
}

/** A string of lamps on a sagging wire from (x0, y0) to (x1, y1): the wire, each lamp a warm dot with its glow. */
function lampString(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, n: number, glow = 0.5): void {
  ctx.strokeStyle = '#1a1020';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1);
  ctx.stroke();
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = lerp(lerp(x0, (x0 + x1) / 2, t), lerp((x0 + x1) / 2, x1, t), t);
    const y = lerp(lerp(y0, (y0 + y1) / 2 + sag * 2, t), lerp((y0 + y1) / 2 + sag * 2, y1, t), t);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y + 2, 7, '#ffcf70', glow);
    ctx.restore();
    ctx.fillStyle = '#fff4d0';
    ctx.beginPath();
    ctx.arc(x, y + 2, 1.3, 0, TAU);
    ctx.fill();
  }
}

/** The fairground behind: a Ferris wheel against the sky on the right, its spokes and gondolas black, its rim lamps just
 *  lit; striped tent tops and booths along the horizon, pennants, the helter-skelter's cone; lamp strings looped across;
 *  the haze of the dusk over the far ones. */
function fair(ctx: Ctx, r: R): void {
  // the far booths and tents along the horizon
  const ink = '#2a1830';
  for (let i = 0; i < 9; i++) {
    const x = -20 + i * 70 + r() * 20;
    const wd = 50 + r() * 30;
    const h = 22 + r() * 20;
    ctx.fillStyle = ink;
    ctx.fillRect(x, HZ - h, wd, h + 4);
    // a striped peaked top, lit on its left by the afterglow
    ctx.beginPath();
    ctx.moveTo(x - 4, HZ - h);
    ctx.lineTo(x + wd / 2, HZ - h - 18 - r() * 10);
    ctx.lineTo(x + wd + 4, HZ - h);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = rgba(s % 2 ? '#c84a4a' : '#f0d8b0', 0.35);
      ctx.fillRect(x - 4 + (s * (wd + 8)) / 6, HZ - h - 30, (wd + 8) / 12, 32);
    }
    ctx.restore();
    // its lit front: a row of warm windows and a sign
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = rgba('#ffc870', 0.5 + r() * 0.4);
      ctx.fillRect(x + 6 + j * (wd / 4), HZ - h + 6, wd / 6, 3);
    }
  }
  // the helter-skelter on the left: a striped cone and its spiral
  const hx = 120;
  ctx.fillStyle = '#3a2230';
  ctx.beginPath();
  ctx.moveTo(hx - 22, HZ - 30);
  ctx.lineTo(hx, HZ - 150);
  ctx.lineTo(hx + 22, HZ - 30);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let s = 0; s < 8; s++) {
    ctx.fillStyle = rgba(s % 2 ? '#d85a4a' : '#f4e0b8', 0.4);
    ctx.fillRect(hx - 22, HZ - 150 + s * 15, 44, 7.5);
  }
  ctx.restore();
  ctx.strokeStyle = rgba('#ffcf80', 0.5);
  ctx.lineWidth = 1.2;
  for (let s = 0; s < 4; s++) {
    ctx.beginPath();
    ctx.ellipse(hx, HZ - 50 - s * 26, 24 - s * 3, 5, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  ctx.fillStyle = '#c84a4a';
  ctx.beginPath();
  ctx.moveTo(hx, HZ - 166);
  ctx.lineTo(hx + 12, HZ - 160);
  ctx.lineTo(hx, HZ - 155);
  ctx.fill();
  // the Ferris wheel's legs (the wheel itself turns: the live drawing)
  ctx.strokeStyle = rgba('#1a1024', 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(WHEEL.x - 50, HZ + 4);
  ctx.lineTo(WHEEL.x, WHEEL.y);
  ctx.lineTo(WHEEL.x + 50, HZ + 4);
  ctx.stroke();
  // the dusk's haze over the far fair
  const hg = ctx.createLinearGradient(0, HZ - 120, 0, HZ + 6);
  hg.addColorStop(0, rgba('#f0a070', 0));
  hg.addColorStop(1, rgba('#f0a070', 0.35));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HZ - 120, W, 126);
  // lamp strings looped across the sky to the striker's tower
  lampString(ctx, -10, 150, 250, 170, 20, 12);
  lampString(ctx, 250, 170, TX - TW / 2, 160, 10, 5);
  lampString(ctx, TX + TW / 2, 170, 580, 120, 18, 9);
}

/** The ground: packed earth and sawdust going back to the booths, trodden, lit gold by the dusk and warm under the
 *  striker's lamps; the crowd a few soft shapes at the back; near us scattered straw, popcorn and a ticket, the
 *  mallet nobody needed lying in the sawdust. */
function ground(ctx: Ctx, r: R): void {
  const box = { x: 0, y: HZ - 2, w: W, h: H - HZ + 2 };
  surface(ctx, r, box, '#7a5232', { warm: '#c8925a', cool: '#3a2430', cells: 4, mottle: 0.45, strokes: 0.3, grain: 0.5, seed: 61 });
  texture(ctx, 'wood', 'alpha', box, { scale: 120, alpha: 0.18 });
  // far is hazier and paler, near darker
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, rgba('#f0a878', 0.45));
  g.addColorStop(0.3, rgba('#f0a878', 0));
  g.addColorStop(1, rgba('#1a0c14', 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ - 2, W, H - HZ + 2);
  // the light from the striker's lamps pooled round its foot
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(TX - 40, T_BASE + 10);
  ctx.scale(1, 0.32);
  glowFast(ctx, 0, 0, 230, '#ffc070', 0.35);
  ctx.restore();
  // trodden paths and footprints in the sawdust
  for (let i = 0; i < 60; i++) {
    const y = HZ + 6 + r() ** 1.3 * (H - HZ - 6);
    const z = (y - HZ) / (H - HZ);
    ctx.fillStyle = rgba(r() < 0.5 ? '#3a2018' : '#f0c890', 0.12 + z * 0.12);
    ctx.beginPath();
    ctx.ellipse(r() * W, y, 4 + z * 14, 1.5 + z * 5, 0, 0, TAU);
    ctx.fill();
  }
  // straw and sawdust flecks
  for (let i = 0; i < 260; i++) {
    const y = HZ + 4 + r() * (H - HZ);
    const z = (y - HZ) / (H - HZ);
    ctx.strokeStyle = rgba(r() < 0.7 ? '#f0c878' : '#a87848', 0.35 + z * 0.4);
    ctx.lineWidth = 0.6 + z;
    const x = r() * W;
    const a = r() * Math.PI;
    const l = 2 + z * 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4);
    ctx.stroke();
  }
  // the crowd: a few soft shapes watching from the booths, backlit by the dusk
  footCrowd(ctx, {
    g: G,
    ids: ['bob', 'patty', 'harold', 'tina', 'clara', 'tony'],
    rows: 2,
    z0: 4.4,
    z1: 5.8,
    u0: -3,
    u1: 3,
    size: 110,
    density: 0.5,
    leg: 90,
    air: { color: '#f0a070', far: 0.7 },
    backlit: 0.45,
    shadowCol: '#3a1e2a',
    lightX: 60,
    lightCol: GOLD_SKY,
    seed: 7,
  });
  // the boardwalk: planks running from us back to the striker and on between the booths, grained and worn, lit gold
  // along their tops by the dusk, sawdust drifted on them, lamp posts along its edge with their pools
  boardwalk(ctx, r);
  // the tower's long shadow in the dusk, running right
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#2a1420';
  ctx.beginPath();
  ctx.moveTo(TX - 20, T_BASE + 6);
  ctx.lineTo(TX + 30, T_BASE + 6);
  ctx.lineTo(W + 40, T_BASE + 60);
  ctx.lineTo(W + 40, T_BASE + 30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // a hay bale at the left, lit along its top, straws sticking out
  bale(ctx, r, 54, 470);
  // popcorn spilt from a dropped carton, a ticket
  popcorn(ctx, r, 470, 540);
  ticket(ctx, 110, 560, -0.3);
  mallet(ctx, 430, 520);
}

function boardwalk(ctx: Ctx, r: R): void {
  const u0 = -0.62;
  const u1 = 0.08;
  const zs: number[] = [];
  for (let z = 0.9; z < 7; z *= 1.07) zs.push(z);
  for (let i = 0; i < zs.length - 1; i++) {
    const za = zs[i];
    const zb = zs[i + 1];
    const pts: [number, number][] = [
      [groundX(G, u0, za), groundY(G, za)],
      [groundX(G, u1, za), groundY(G, za)],
      [groundX(G, u1, zb), groundY(G, zb)],
      [groundX(G, u0, zb), groundY(G, zb)],
    ];
    const near = 1 / za;
    const k = 0.75 + r() * 0.3;
    ctx.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(100 * k)},${Math.round(62 * k)})`;
    ctx.beginPath();
    pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    // the gap between this plank and the next, and its lit front edge
    ctx.strokeStyle = rgba('#1a0c08', 0.7);
    ctx.lineWidth = Math.max(0.4, 1.6 * near);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd8a0', 0.35);
    ctx.lineWidth = Math.max(0.3, 0.8 * near);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1] - 1.5 * near);
    ctx.lineTo(pts[1][0], pts[1][1] - 1.5 * near);
    ctx.stroke();
    // nails at the joists
    for (const u of [u0 + 0.06, (u0 + u1) / 2, u1 - 0.06]) {
      ctx.fillStyle = rgba('#2a1a10', 0.7);
      ctx.fillRect(groundX(G, u, za) - 0.8 * near, groundY(G, za) - 3 * near, 1.6 * near, 1.4 * near);
    }
  }
  const all: [number, number][] = [
    [groundX(G, u0, 0.9), groundY(G, 0.9)],
    [groundX(G, u1, 0.9), groundY(G, 0.9)],
    [groundX(G, u1, 7), groundY(G, 7)],
    [groundX(G, u0, 7), groundY(G, 7)],
  ];
  ctx.save();
  ctx.beginPath();
  all.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  const bx = { x: 0, y: HZ, w: W, h: H - HZ };
  texture(ctx, 'wood', 'alpha', bx, { scale: 90, alpha: 0.45 });
  // the dusk along it and the haze far off
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, rgba('#f0a878', 0.5));
  g.addColorStop(0.25, rgba('#f0a878', 0));
  g.addColorStop(1, rgba('#1a0c14', 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ, W, H - HZ);
  ctx.restore();
  // its edge boards
  for (const u of [u0, u1]) {
    ctx.strokeStyle = '#3a2010';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(groundX(G, u, 0.9), groundY(G, 0.9));
    ctx.lineTo(groundX(G, u, 7), groundY(G, 7));
    ctx.stroke();
  }
  // lamp posts along its left edge, each with its warm pool
  for (const z of [1.9, 3.2]) {
    const x = groundX(G, u0 - 0.06, z);
    const y = groundY(G, z);
    const h = 170 / z;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x + 20 / z, y);
    ctx.scale(1, 0.3);
    glowFast(ctx, 0, 0, 120 / z, '#ffc070', 0.35);
    ctx.restore();
    ctx.fillStyle = '#1a1018';
    ctx.fillRect(x - 2 / z, y - h, 4 / z, h);
    ctx.fillRect(x - 2 / z, y - h, 16 / z, 3 / z);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x + 14 / z, y - h + 5 / z, 20 / z, '#ffe0a0', 0.8);
    ctx.restore();
    ctx.fillStyle = '#fff4d0';
    ctx.beginPath();
    ctx.arc(x + 14 / z, y - h + 5 / z, 3 / z, 0, TAU);
    ctx.fill();
  }
  void r;
}

function bale(ctx: Ctx, r: R, x: number, y: number): void {
  groundShadow(ctx, x + 10, y + 2, 60, 8, 0.5, '#1a0a08');
  const g = ctx.createLinearGradient(0, y - 46, 0, y);
  g.addColorStop(0, '#f0c878');
  g.addColorStop(0.5, '#c8964a');
  g.addColorStop(1, '#6a4420');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x - 56, y - 46, 112, 46, 6);
  ctx.fill();
  // its top in the dusk's light, its right end in shade
  ctx.fillStyle = rgba('#fff0c0', 0.35);
  ctx.beginPath();
  ctx.roundRect(x - 54, y - 46, 108, 8, 4);
  ctx.fill();
  const sg = ctx.createLinearGradient(x + 20, 0, x + 56, 0);
  sg.addColorStop(0, rgba('#2a1408', 0));
  sg.addColorStop(1, rgba('#2a1408', 0.55));
  ctx.fillStyle = sg;
  ctx.fillRect(x + 20, y - 46, 36, 46);
  for (let i = 0; i < 160; i++) {
    const sx = x - 54 + r() * 108;
    const sy = y - 44 + r() * 42;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#fff0b0' : '#7a5020', 0.5);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (r() - 0.5) * 10, sy + (r() - 0.5) * 3);
    ctx.stroke();
  }
  // its twine
  ctx.strokeStyle = '#4a2a10';
  ctx.lineWidth = 1.4;
  for (const tx of [x - 28, x + 26]) {
    ctx.beginPath();
    ctx.moveTo(tx, y - 46);
    ctx.lineTo(tx + 2, y);
    ctx.stroke();
  }
}

function popcorn(ctx: Ctx, r: R, x: number, y: number): void {
  // the carton on its side, red and white
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.3);
  ctx.fillStyle = rgba('#000000', 0.35);
  ctx.beginPath();
  ctx.ellipse(4, 14, 26, 6, 0, 0, TAU);
  ctx.fill();
  for (let s = 0; s < 5; s++) {
    ctx.fillStyle = s % 2 ? '#f4ecd8' : '#c8322a';
    ctx.beginPath();
    ctx.moveTo(-20, -10 + s * 4.6);
    ctx.lineTo(18, -14 + s * 5.6);
    ctx.lineTo(18, -14 + (s + 1) * 5.6);
    ctx.lineTo(-20, -10 + (s + 1) * 4.6);
    ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 26; i++) {
    const px = x - 40 + r() * 80;
    const py = y + 6 + r() * 26;
    const g = ctx.createRadialGradient(px - 1, py - 1, 0.5, px, py, 3.4);
    g.addColorStop(0, '#fffbe8');
    g.addColorStop(1, '#d8b070');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 2.4 + r() * 1.4, 0, TAU);
    ctx.fill();
  }
}

function ticket(ctx: Ctx, x: number, y: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = '#e8c860';
  ctx.fillRect(-14, -7, 28, 14);
  ctx.fillStyle = rgba('#8a5a10', 0.6);
  ctx.fillRect(-10, -3, 20, 1.4);
  ctx.fillRect(-10, 1, 14, 1.2);
  ctx.restore();
}

/** The striker's own mallet, left lying in the sawdust: a long handle, a big wooden head banded in iron. */
function mallet(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.25);
  groundShadow(ctx, 0, 12, 70, 8, 0.4, '#1a0a08');
  const hg = ctx.createLinearGradient(0, -3, 0, 3);
  hg.addColorStop(0, '#e8c08a');
  hg.addColorStop(1, '#8a5a30');
  ctx.fillStyle = hg;
  ctx.fillRect(-70, -3, 100, 6);
  const g = ctx.createLinearGradient(0, -14, 0, 14);
  g.addColorStop(0, '#d89a5a');
  g.addColorStop(0.5, '#a86a3a');
  g.addColorStop(1, '#5a3418');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(28, -15, 40, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#4a4248';
  ctx.fillRect(31, -15, 4, 30);
  ctx.fillRect(61, -15, 4, 30);
  ctx.fillStyle = rgba('#ffe0b0', 0.5);
  ctx.fillRect(28, -15, 40, 3);
  ctx.restore();
}

// ——— the striker ———

/** The high striker: a tall board of painted wood on its platform, red and cream bands up it and its marks (a scale of
 *  stars, the top one gold), a steel rail in front of it for the puck, the bracket and its sign at the top; the
 *  bulbs' sockets down both edges (the bulbs are lit live); the lever from the pad to its foot. */
function tower(ctx: Ctx, r: R): void {
  const x0 = TX - TW / 2;
  // its shadow on the ground, long towards us from the dusk on the left
  ctx.save();
  ctx.translate(TX + 20, T_BASE + 6);
  ctx.scale(1, 0.18);
  glowFast(ctx, 0, 0, 90, '#1a0c10', 0.6);
  ctx.restore();
  // the platform: planks on a low frame
  const pg = ctx.createLinearGradient(0, T_BASE - 6, 0, T_BASE + 14);
  pg.addColorStop(0, '#c89060');
  pg.addColorStop(0.4, '#8a5a34');
  pg.addColorStop(1, '#3a2014');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(TX - 160, T_BASE - 4);
  ctx.lineTo(TX + 70, T_BASE - 4);
  ctx.lineTo(TX + 76, T_BASE + 12);
  ctx.lineTo(TX - 166, T_BASE + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#2a160c', 0.6);
  ctx.lineWidth = 0.8;
  for (let x = TX - 160; x < TX + 70; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, T_BASE - 4);
    ctx.lineTo(x - 1, T_BASE + 12);
    ctx.stroke();
  }
  // the board: painted wood, bands of red and cream, worn at the edges; lit from the left by the dusk
  const box = { x: x0, y: T_TOP, w: TW, h: T_BASE - T_TOP };
  surface(ctx, r, box, '#e8d4a8', { warm: '#fff0c8', cool: '#8a6a58', cells: 2, mottle: 0.3, strokes: 0.2, grain: 0.3, seed: 71 });
  const n = 12;
  for (let i = 0; i < n; i++) {
    const y = T_TOP + 30 + (i * (T_BASE - T_TOP - 40)) / n;
    ctx.fillStyle = i % 2 ? '#c8322a' : '#e8d4a8';
    ctx.fillRect(x0, y, TW, (T_BASE - T_TOP - 40) / n + 0.5);
  }
  texture(ctx, 'wood', 'alpha', box, { scale: 60, alpha: 0.35, rot: Math.PI / 2 });
  // the marks: a star at each band's line, the top one gold, a painted rule across
  for (let i = 0; i < n; i++) {
    const y = T_TOP + 30 + (i * (T_BASE - T_TOP - 40)) / n;
    ctx.fillStyle = rgba('#2a1408', 0.7);
    ctx.fillRect(x0 + 4, y, TW - 8, 1.2);
    star(ctx, x0 + 10, y + 8, 4, i === 0 ? '#ffd040' : rgba('#2a1408', 0.55));
    star(ctx, x0 + TW - 10, y + 8, 4, i === 0 ? '#ffd040' : rgba('#2a1408', 0.55));
  }
  const lg = ctx.createLinearGradient(x0, 0, x0 + TW, 0);
  lg.addColorStop(0, rgba('#1a0810', 0.25));
  lg.addColorStop(0.18, rgba('#fff0d0', 0.35));
  lg.addColorStop(0.35, rgba('#fff0d0', 0.05));
  lg.addColorStop(0.65, rgba('#1a0810', 0.2));
  lg.addColorStop(1, rgba('#1a0810', 0.65));
  ctx.fillStyle = lg;
  ctx.fillRect(x0, T_TOP, TW, T_BASE - T_TOP);
  // the edges' trim and the bulbs' sockets
  for (const ex of [x0 - 3, x0 + TW - 1]) {
    ctx.fillStyle = '#5a3418';
    ctx.fillRect(ex, T_TOP + 20, 4, T_BASE - T_TOP - 20);
  }
  for (const y of bulbYs()) {
    for (const ex of [x0 - 1, x0 + TW + 1]) {
      ctx.fillStyle = '#3a2a20';
      ctx.beginPath();
      ctx.arc(ex, y, 3, 0, TAU);
      ctx.fill();
    }
  }
  // the steel rail in front, the guide wire's shine
  ctx.fillStyle = '#4a4a52';
  ctx.fillRect(TX - 2.5, T_TOP + 26, 5, T_BASE - T_TOP - 30);
  ctx.fillStyle = rgba('#ffffff', 0.6);
  ctx.fillRect(TX - 1.6, T_TOP + 26, 1, T_BASE - T_TOP - 30);
  // the top: a cap over the board, a gold ball either side; the sign along the platform's front
  const sy = T_TOP - 2;
  ctx.fillStyle = '#c8322a';
  ctx.beginPath();
  ctx.moveTo(x0 - 8, sy + 22);
  ctx.quadraticCurveTo(TX, sy + 6, x0 + TW + 8, sy + 22);
  ctx.lineTo(x0 + TW + 8, sy + 28);
  ctx.lineTo(x0 - 8, sy + 28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd040';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (const bx of [x0 - 8, x0 + TW + 8]) {
    const bg2 = ctx.createRadialGradient(bx - 1.5, sy + 17, 0.5, bx, sy + 19, 5);
    bg2.addColorStop(0, '#fff0b0');
    bg2.addColorStop(1, '#a86a10');
    ctx.fillStyle = bg2;
    ctx.beginPath();
    ctx.arc(bx, sy + 19, 4.5, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#c8322a';
  ctx.fillRect(TX - 150, T_BASE + 1, 200, 10);
  ctx.fillStyle = '#fff0c8';
  ctx.font = "9px 'Lilita One', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText('★ TEST YOUR MIGHT ★', TX - 50, T_BASE + 9.5);
  // the bracket: an iron arm, the bell's hook
  ctx.strokeStyle = '#2a2228';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(TX, sy + 14);
  ctx.lineTo(TX, BELL.y - BELL.r - 4);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(TX, BELL.y - BELL.r - 4, 4, Math.PI, TAU);
  ctx.stroke();
  // the lever: from the pad to the tower's foot, iron, a pivot block
  ctx.strokeStyle = '#2a2228';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(PAD.x + 20, PAD.y + 4);
  ctx.lineTo(TX, T_BASE - 10);
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8e0d8', 0.4);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(PAD.x + 20, PAD.y + 2);
  ctx.lineTo(TX, T_BASE - 12);
  ctx.stroke();
  ctx.fillStyle = '#4a3a30';
  ctx.fillRect(TX - 50, T_BASE - 14, 24, 12);
  // the pad: a block with a thick rubber cap (the fist's shadow round it: it rests on it most of the time)
  groundShadow(ctx, PAD.x + 16, PAD.y + 6, 92, 11, 0.55, '#1a0a08');
  const bg = ctx.createLinearGradient(0, PAD.y, 0, PAD.y + 16);
  bg.addColorStop(0, '#8a5a34');
  bg.addColorStop(1, '#3a2014');
  ctx.fillStyle = bg;
  ctx.fillRect(PAD.x - 34, PAD.y + 2, 68, 14);
  ctx.fillStyle = '#2a2a30';
  ctx.beginPath();
  ctx.ellipse(PAD.x, PAD.y + 2, 36, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#8a8a98', 0.6);
  ctx.beginPath();
  ctx.ellipse(PAD.x - 6, PAD.y, 24, 3, 0, Math.PI, TAU);
  ctx.fill();
}

function star(ctx: Ctx, x: number, y: number, s: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? s * 0.45 : s;
    if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

const BULBS = 13;
const bulbYs = (): number[] => Array.from({ length: BULBS }, (_, i) => T_BASE - 16 - (i * (T_BASE - T_TOP - 40)) / (BULBS - 1));
/** (worked out once: the live bulbs use them every frame) */
const BULB_YS = bulbYs();

// ——— the fist ———

/** The fist of dough, drawn as the game draws its feet: a cartoon thing, one chunky outlined silhouette shaded round
 *  with one light (the dusk from the upper left), not a human hand. A puffy mitten of raw dough in a hammer-fist: four
 *  fat finger rolls stacked on its front with soft creases, a stubby thumb laid over the top, a pinched-off puff of
 *  dough where a wrist would be (no arm: it comes down out of the sky on its own, trailing a wisp of flour), flour
 *  dusted over its top, a few air pits. Painted once; its base (where it meets the pad) at (FIST.x, FIST.y). */
const DOUGH = { hi: '#f8e4b4', body: '#e6c286', mid: '#cc9e5e', lo: '#94622e', ink: '#5a3618' };
const fistC = C.slot<{ canvas: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number } }>();
function fistImg(): { canvas: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number } } {
  if (fistC.v) return fistC.v;
  const box = { x: FIST.x - 92, y: FIST.y - 200, w: 184, h: 206 };
  // (a texel a unit: the live sprite never shows it bigger)
  const k = 1;
  const [c, x] = makeCanvas(box.w * k, box.h * k);
  x.scale(k, k);
  x.translate(FIST.x - box.x, FIST.y - box.y);
  const r = rng(91);
  const LINE = 2.6;
  /** A dough form: its path filled with the dough shaded round (light from the upper left), a rim of warm dusk on
   *  its right, its outline. */
  const form = (path: Path2D, bx: number, by: number, bw: number, bh: number, tone = 0) => {
    const g = x.createRadialGradient(bx + bw * 0.32, by + bh * 0.28, 1, bx + bw * 0.5, by + bh * 0.55, Math.max(bw, bh) * 0.75);
    g.addColorStop(0, DOUGH.hi);
    g.addColorStop(0.35, shadeHex(DOUGH.body, tone));
    g.addColorStop(0.8, shadeHex(DOUGH.mid, tone));
    g.addColorStop(1, shadeHex(DOUGH.lo, tone));
    x.fillStyle = g;
    x.fill(path);
    x.save();
    x.clip(path);
    // the striker's lamps warm on its right edge, the sky's violet under it
    const rg = x.createLinearGradient(bx + bw * 0.6, 0, bx + bw, 0);
    rg.addColorStop(0, rgba('#ffb060', 0));
    rg.addColorStop(1, rgba('#ffb060', 0.35));
    x.fillStyle = rg;
    x.fillRect(bx, by, bw, bh);
    const ug = x.createLinearGradient(0, by + bh * 0.6, 0, by + bh);
    ug.addColorStop(0, rgba('#6a4a7a', 0));
    ug.addColorStop(1, rgba('#6a4a7a', 0.25));
    x.fillStyle = ug;
    x.fillRect(bx, by, bw, bh);
    x.restore();
    x.strokeStyle = DOUGH.ink;
    x.lineWidth = LINE;
    x.lineJoin = 'round';
    x.stroke(path);
  };
  // (every edge a little lumpy: worked dough, never a clean glove)
  const lumpy = (pts: [number, number][], amt: number, sd: number) => {
    const p = new Path2D();
    const n = pts.length;
    for (let i = 0; i <= n; i++) {
      const [px, py] = pts[i % n];
      const [qx, qy] = pts[(i + 1) % n];
      const nx = qy - py;
      const ny = -(qx - px);
      const l = Math.hypot(nx, ny) || 1;
      const d = (Math.sin(i * 1.7 + sd) * 0.6 + Math.sin(i * 0.53 + sd * 3) * 0.4) * amt;
      const mx = (px + qx) / 2 + (nx / l) * d;
      const my = (py + qy) / 2 + (ny / l) * d;
      if (i === 0) p.moveTo(mx, my);
      else p.quadraticCurveTo(px, py, mx, my);
    }
    p.closePath();
    return p;
  };
  // the wrist's puff, pinched off, and the wisp of flour it trails up and away to the upper left
  x.save();
  x.globalAlpha = 0.5;
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    x.fillStyle = rgba('#fff8e8', 0.5 * (1 - t));
    x.beginPath();
    x.arc(-58 - t * 40 + Math.sin(t * 9) * 4, -150 - t * 50, 7 - t * 4, 0, TAU);
    x.fill();
  }
  x.restore();
  const puffPts: [number, number][] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    puffPts.push([-40 + Math.cos(a) * 34 * Math.cos(-0.5) - Math.sin(a) * 22 * Math.sin(-0.5), -138 + Math.cos(a) * 34 * Math.sin(-0.5) + Math.sin(a) * 22 * Math.cos(-0.5)]);
  }
  const puff = lumpy(puffPts, 2.5, 3);
  form(puff, -74, -160, 68, 44, -0.04);
  // the fist: one soft lumpy mass (a ball of dough pressed into a fist), its thumb a lobe along its top, its
  // bottom sagging out over the pad
  const backPts: [number, number][] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    const sx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.55);
    const sy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.6);
    let px = 0 + sx * 76;
    let py = -66 + sy * 64;
    if (sy > 0) px *= 1 + sy * 0.1;
    // (the thumb's lobe swelling up off the top towards the front)
    if (sy < -0.5 && sx > -0.3) py -= Math.sin(((sx + 0.3) / 1.3) * Math.PI) * 9;
    // (the four fingers' ends bulging out along its front edge: knuckles)
    if (sx > 0.6) px += Math.abs(Math.sin(((py + 134) / 132) * Math.PI * 4)) * 15 * (sx - 0.6) * 2.5;
    backPts.push([px, py]);
  }
  const back = lumpy(backPts, 2.6, 7);
  form(back, -80, -140, 160, 142);
  // the fingers: four fat rolls curled into the palm, each pressed apart from the next by a deep groove running in
  // from the front (dark in the groove, a lit lip on the roll under it), each roll's end a round knuckle bulging out
  for (const [gy, x0, x1] of [
    [-92, -6, 80],
    [-62, -10, 82],
    [-32, -8, 78],
  ] as [number, number, number][]) {
    x.strokeStyle = rgba(DOUGH.lo, 0.6);
    x.lineWidth = 6;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(x0, gy + 1);
    x.quadraticCurveTo((x0 + x1) / 2, gy - 4, x1, gy);
    x.stroke();
    x.strokeStyle = rgba(DOUGH.ink, 0.9);
    x.lineWidth = 2.6;
    x.beginPath();
    x.moveTo(x0 + 6, gy + 1);
    x.quadraticCurveTo((x0 + x1) / 2, gy - 4, x1, gy);
    x.stroke();
    x.strokeStyle = rgba(DOUGH.hi, 0.85);
    x.lineWidth = 1.8;
    x.beginPath();
    x.moveTo(x0 + 10, gy + 5);
    x.quadraticCurveTo((x0 + x1) / 2, gy + 1, x1 - 6, gy + 4.5);
    x.stroke();
  }
  for (const ky of [-106, -77, -47, -18]) {
    const kg = x.createRadialGradient(60, ky - 3, 1, 60, ky, 14);
    kg.addColorStop(0, rgba('#fff6dc', 0.8));
    kg.addColorStop(1, rgba('#fff6dc', 0));
    x.fillStyle = kg;
    x.fillRect(46, ky - 14, 28, 28);
  }
  // the thumb: its own fat roll of dough laid along the top and curling down over the front of the first finger,
  // outlined, so the shape reads as a fist (not a loaf)
  {
    const line: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      // (along the top from the back, then round and down over the front)
      const a = u * 1.45;
      line.push([-46 + Math.sin(a) * 92, -112 - Math.cos(a) * 10 + Math.max(0, u - 0.55) * 42 - Math.sin(u * Math.PI) * 6]);
    }
    const rad = (u: number) => 18 - u * 4 + Math.sin(u * Math.PI) * 2.5;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    line.forEach(([px, py], i) => {
      const [qx, qy] = line[Math.min(line.length - 1, i + 1)];
      const [ox, oy] = line[Math.max(0, i - 1)];
      const dx = qx - ox;
      const dy = qy - oy;
      const l = Math.hypot(dx, dy) || 1;
      const rr = rad(i / 12);
      left.push([px - (dy / l) * rr, py + (dx / l) * rr]);
      right.push([px + (dy / l) * rr, py - (dx / l) * rr]);
    });
    // (a round cap at its tip)
    const [tx, ty] = line[line.length - 1];
    const [lx, ly] = left[left.length - 1];
    const cap: [number, number][] = [];
    for (let k = 1; k < 6; k++) {
      const a = Math.atan2(ly - ty, lx - tx) - (k / 6) * Math.PI;
      cap.push([tx + Math.cos(a) * rad(1), ty + Math.sin(a) * rad(1)]);
    }
    const thumb = lumpy([...left, ...cap, ...right.reverse()], 1.4, 11);
    x.save();
    x.translate(2, 4);
    x.fillStyle = rgba(DOUGH.lo, 0.45);
    x.fill(thumb);
    x.restore();
    form(thumb, -62, -134, 132, 70, 0.04);
    x.fillStyle = rgba('#ffffff', 0.5);
    x.beginPath();
    x.ellipse(-8, -124, 22, 3.5, -0.05, 0, TAU);
    x.fill();
  }
  // a fold where the dough was pressed over, on its back
  x.strokeStyle = rgba(DOUGH.ink, 0.4);
  x.lineWidth = 1.6;
  x.beginPath();
  x.arc(-56, -60, 18, -1.2, 1.4);
  x.stroke();
  // flour lying thick on its top: soft white drifts
  for (const [fx, fy, fr] of [
    [-20, -124, 30],
    [30, -122, 20],
    [-60, -100, 16],
  ] as [number, number, number][]) {
    const fg = x.createRadialGradient(fx, fy, 0, fx, fy, fr);
    fg.addColorStop(0, rgba('#fffdf4', 0.75));
    fg.addColorStop(1, rgba('#fffdf4', 0));
    x.save();
    x.clip(back);
    x.fillStyle = fg;
    x.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
    x.restore();
  }
  // flour dusted over the tops, thicker on the thumb and the top roll; air pits; a fingerprint of flour
  x.save();
  x.clip(back);
  x.restore();
  for (let i = 0; i < 150; i++) {
    const px = -80 + r() * 160;
    const py = -150 + r() ** 1.8 * 150;
    x.fillStyle = rgba('#fffdf6', 0.2 + r() * 0.3);
    x.fillRect(px, py, 1 + r() * 1.2, 1 + r() * 1.2);
  }
  for (let i = 0; i < 22; i++) {
    const px = -60 + r() * 120;
    const py = -120 + r() * 110;
    x.fillStyle = rgba(DOUGH.lo, 0.5);
    x.beginPath();
    x.arc(px, py, 0.8 + r() * 1.2, 0, TAU);
    x.fill();
  }
  // a hot highlight on the top of the thumb and the top roll
  x.fillStyle = rgba('#ffffff', 0.55);
  x.beginPath();
  x.ellipse(-30, -124, 16, 3.5, -0.1, 0, TAU);
  x.ellipse(-10, -110, 12, 2.5, 0, 0, TAU);
  x.fill();
  fistC.v = { canvas: c, box };
  return fistC.v;
}
const shadeHex = (col: string, t: number) => (t === 0 ? col : shade(col, t));

// ——— Baby on the puck, the bell ———

const BABY_LIGHT: FootLight = {
  key: { from: [-0.8, -0.4], lit: '#ffd8b8', shade: '#5a3a4a' },
  bounce: { col: '#ffc070', a: 0.25, h: 0.35 },
  rims: [{ from: [1, -0.2], col: '#ffd890', w: 3, soft: 1.5, a: 0.6 }],
  fade: [292, 262],
};
const babyC = C.slot<LitFoot>();
function* babySteps(): Generator<void, LitFoot> {
  if (babyC.v) return babyC.v;
  const f = yield* litFootSteps('baby', STANCES.awe.pose, 72, { leg: 60, light: BABY_LIGHT });
  return (babyC.v = f);
}
function babyImg(): LitFoot {
  const g = babySteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The puck at y (its middle) with Baby Toes strapped on it: an iron slider gripping the rail, painted red, his foot
 *  standing on its top with a leather strap over his instep; `blur` streaks it as it flies. */
function puck(ctx: Ctx, y: number, blur: number): void {
  const b = babyImg();
  const s = 72 / 220;
  // the streak behind it
  if (blur > 0.05) {
    const g = ctx.createLinearGradient(0, y, 0, y + 90 * blur);
    g.addColorStop(0, rgba('#ffe8b0', 0.5 * blur));
    g.addColorStop(1, rgba('#ffe8b0', 0));
    ctx.fillStyle = g;
    ctx.fillRect(TX - 20, y, 40, 90 * blur);
  }
  // its shadow on the board behind it
  ctx.fillStyle = rgba('#1a0808', 0.35);
  ctx.beginPath();
  ctx.ellipse(TX + 6, y - 30, 30, 44, 0, 0, TAU);
  ctx.fill();
  // the slider
  const pg = ctx.createLinearGradient(TX - 18, 0, TX + 18, 0);
  pg.addColorStop(0, '#e85a4a');
  pg.addColorStop(0.5, '#b8221a');
  pg.addColorStop(1, '#5a0a08');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.roundRect(TX - 22, y - 7, 44, 16, 4);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.45);
  ctx.fillRect(TX - 15, y - 5, 18, 1.5);
  ctx.fillStyle = '#2a2228';
  ctx.fillRect(TX - 4, y - 8, 8, 18);
  // Baby on it, the strap over his instep
  const d = 1 / b.k;
  ctx.drawImage(b.canvas, TX - b.ox * d, y - 6 - b.oy * d, b.canvas.width * d, b.canvas.height * d);
  ctx.fillStyle = '#6a3a1a';
  ctx.fillRect(TX - 26, y - 6 - 120 * s, 52, 5);
  ctx.fillStyle = rgba('#e8c090', 0.6);
  ctx.fillRect(TX - 26, y - 6 - 120 * s, 52, 1.2);
  ctx.fillStyle = '#c8a040';
  ctx.fillRect(TX + 14, y - 7 - 120 * s, 5, 7);
}

/** The bell: polished brass, its mouth down, a lip, the sky's gold in it. At (x, y) its crown, turned `rot`. */
function bell(ctx: Ctx, x: number, y: number, rot: number, a = 1): void {
  if (a <= 0) return;
  const r = BELL.r;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(-r, 0, r, 0);
  g.addColorStop(0, '#fff0b0');
  g.addColorStop(0.25, '#e8b040');
  g.addColorStop(0.55, '#8a5a10');
  g.addColorStop(0.8, '#c88a2a');
  g.addColorStop(1, '#4a2a08');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-r * 0.3, -r);
  ctx.quadraticCurveTo(-r * 0.75, -r * 0.9, -r * 0.8, 0);
  ctx.quadraticCurveTo(-r * 0.85, r * 0.6, -r * 1.1, r * 0.8);
  ctx.lineTo(r * 1.1, r * 0.8);
  ctx.quadraticCurveTo(r * 0.85, r * 0.6, r * 0.8, 0);
  ctx.quadraticCurveTo(r * 0.75, -r * 0.9, r * 0.3, -r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a2004';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // its lip and its mouth's dark
  ctx.fillStyle = '#2a1404';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.8, r * 1.1, r * 0.22, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffd870';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.8, r * 1.1, r * 0.22, 0, Math.PI, TAU);
  ctx.stroke();
  // a hot glint
  ctx.fillStyle = rgba('#ffffff', 0.8);
  ctx.beginPath();
  ctx.ellipse(-r * 0.45, -r * 0.3, 2, r * 0.45, 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the live beats ———

/** The fist's place at t: winding up from rest (up and back, squashed tall), the slam down (stretched), the hit (a
 *  squash wide), the settle; resting on the pad after, kneading. [dx, dy, sx, sy] about its base. */
function fistAt(t: number): [number, number, number, number] {
  // (the slam from its wind-up over the pad; it rests and kneads, hauls itself off the pad and up out of the card
  // (LIFT0…LIFT1), and comes back down out of the sky to hover wound up (BACK0…BACK1), breathing, till the next slam)
  const leave = sstep(LIFT0, LIFT1, t);
  const hang = t > LIFT0 ? leave * (1 - sstep(BACK0, BACK1, t)) : 0;
  const up = t < SLAM ? 1 - sstep(0.82, SLAM, t) : sstep(BACK0, BACK1, t);
  let dy = -230 * up - 560 * hang * hang;
  if (t > SLAM - 0.02 && t < SLAM + 0.25) dy += Math.sin(((t - SLAM) / 0.25) * Math.PI) * 6;
  const dx = -60 * Math.max(up, t > LIFT0 ? leave : 0);
  // (stretched as it falls, squashed wide on the hit, a spring after; stretched tall as it pulls off the pad)
  const fall = t > 0.82 && t < SLAM ? (t - 0.82) / (SLAM - 0.82) : 0;
  const hit = t >= SLAM && t < LIFT0 + 0.5 ? Math.exp(-(t - SLAM) * 6) * Math.cos((t - SLAM) * 18) : 0;
  // (resting on the pad it squeezes, twice, as dough being worked)
  const knead = Math.sin(sstep(1.3, LIFT0, t) * Math.PI * 4) * 0.04;
  const pull = t > LIFT0 - 0.1 && t < LIFT0 + 0.35 ? Math.sin(((t - LIFT0 + 0.1) / 0.45) * Math.PI) * 0.16 : 0;
  // (hovering wound up it breathes, a whole number of breaths a loop, faded in and gone by the slam)
  const breath = Math.sin(t * w(3.1)) * 0.025 * sstep(BACK1, BACK1 + 0.4, t);
  const sy = 1 + fall * 0.14 - hit * 0.2 + up * 0.06 - knead + pull + breath;
  const sx = 1 - fall * 0.07 + hit * 0.16 + knead - pull * 0.4;
  return [dx, dy, sx, sy];
}
/** When the fist hauls itself off the pad and away. */
const LIFT0 = 2.4;
const LIFT1 = 3.1;
/** When it comes back down out of the sky to hover over the pad, wound up. */
const BACK0 = 3.9;
const BACK1 = 5.9;

/** The puck's height (y of its middle) and speed at t: rockets up from the slam, rings at RING, falls home, bounces. */
function puckAt(t: number): { y: number; blur: number } {
  if (t < SLAM) return { y: PUCK_LOW, blur: 0 };
  if (t < RING) {
    const k = (t - SLAM) / (RING - SLAM);
    const e = 1 - (1 - k) ** 2.2;
    return { y: lerp(PUCK_LOW, PUCK_HIGH, e), blur: 1 - k * 0.5 };
  }
  // a bounce off the bell, then it falls home under gravity, a small bounce at the foot
  const tf = t - RING;
  const fall = 0.25 * 900 * Math.max(0, tf - 0.15) ** 2;
  const y = Math.min(PUCK_LOW, PUCK_HIGH + Math.sin(Math.min(1, tf / 0.15) * Math.PI) * -6 + fall);
  if (y >= PUCK_LOW) {
    const tl = tf - (0.15 + Math.sqrt((PUCK_LOW - PUCK_HIGH) / 225));
    return { y: PUCK_LOW - Math.max(0, Math.sin(tl * 9) * 14 * Math.exp(-tl * 4)), blur: 0 };
  }
  return { y, blur: sat((y - PUCK_HIGH) / 300) * 0.6 };
}

/** Each bulb's light at t (0 dark … 1 lit): all lit till the clang; then blowing out from the foot up, each with a
 *  pop; dark a while; back on one by one from the foot; a chase running up them once they're all lit. */
function bulbAt(i: number, t: number): { on: number; pop: number } {
  const blowAt = RING + 0.05 + i * 0.05;
  const backAt = 3.2 + i * 0.16;
  if (t < blowAt) return { on: 1, pop: 0 };
  const pop = t < blowAt + 0.15 ? 1 - (t - blowAt) / 0.15 : 0;
  if (t < backAt) return { on: 0, pop };
  // (a flicker as each comes back, settling before the loop's end so it meets its start lit steady)
  const fl = 0.15 * (0.5 + 0.5 * Math.sin(t * w(30) + i)) * (1 - sstep(6.8, 7.6, t));
  return { on: sstep(backAt, backAt + 0.08, t) * (1 - fl), pop: 0 };
}

function bulbs(ctx: Ctx, t: number): void {
  const ys = BULB_YS;
  const x0 = TX - TW / 2;
  ctx.save();
  for (let i = 0; i < BULBS; i++) {
    const { on, pop } = bulbAt(i, t);
    // a chase up them while all lit, before the slam
    const ch = t < SLAM ? 1 : sstep(6.0, 6.4, t);
    const chase = 1 - ch * 0.4 * (1 - Math.max(0, Math.sin(t * w(10) - i * 0.9)));
    for (const ex of [x0 - 1, x0 + TW + 1]) {
      const y = ys[i];
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = on > 0.1 ? '#fff6d8' : '#4a3a30';
      ctx.beginPath();
      ctx.arc(ex, y, 2.6, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      if (on > 0) glowFast(ctx, ex, y, 9, BULB, 0.7 * on * chase);
      if (pop > 0) {
        glowFast(ctx, ex, y, 22 * pop + 4, '#ffffff', pop);
        ctx.fillStyle = rgba('#fff0b0', pop);
        for (let s = 0; s < 6; s++) {
          const a = s * 1.05 + i;
          const d = (1 - pop) * 22;
          ctx.fillRect(ex + Math.cos(a) * d, y + Math.sin(a) * d + (1 - pop) ** 2 * 12, 1.6, 1.6);
        }
      }
    }
  }
  ctx.restore();
}

/** The flour thrown up off the fist and the pad by the slam: a burst rolling out low, drifting and settling. */
function flourBurst(ctx: Ctx, t: number): void {
  const k = (t - SLAM) / 1.6;
  if (k < 0 || k > 1) return;
  const r = rng(77);
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + r() * Math.PI;
    const sp = 60 + r() * 120;
    const x = PAD.x + Math.cos(a) * sp * (1 - (1 - k) ** 3);
    const y = PAD.y - 10 + Math.sin(a) * sp * 0.35 * (1 - (1 - k) ** 3) + k * 10;
    const rad = (8 + r() * 14) * (0.6 + k);
    glowFast(ctx, x, y, rad, '#fff8ec', 0.5 * (1 - k) ** 1.5);
  }
  // the impact's flash on the pad
  if (k < 0.12) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, PAD.x, PAD.y, 60, '#fff0d0', 0.7 * (1 - k / 0.12));
    ctx.restore();
  }
}

/** The clang: rings of sound off the bell, a flash, sparks; the bell knocked off its hook and flying up out of the card
 *  turning, the next one dropping onto the hook later and swinging to rest. */
function bellLive(ctx: Ctx, t: number): void {
  const k = t - RING;
  if (k >= 0 && k < 0.9) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, BELL.x, BELL.y - 4, 44 + k * 30, '#fff0c0', 0.55 * Math.exp(-k * 5));
    ctx.restore();
    ctx.strokeStyle = rgba('#fff4d0', 0.8 * (1 - k / 0.9));
    ctx.lineWidth = 2;
    for (const d of [0, 0.18, 0.36]) {
      const kk = k - d;
      if (kk <= 0) continue;
      const rr = 26 + kk * 120;
      ctx.beginPath();
      ctx.arc(BELL.x, BELL.y, rr, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(BELL.x, BELL.y + 8, rr, Math.PI * 0.15, Math.PI * 0.35);
      ctx.stroke();
    }
    // sparks off the hit
    ctx.fillStyle = rgba('#fff0a0', 1 - k / 0.9);
    const r = rng(31);
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU;
      const d = k * (80 + r() * 100);
      ctx.fillRect(BELL.x + Math.cos(a) * d, BELL.y + 18 + Math.sin(a) * d + k * k * 120, 2, 2);
    }
  }
  if (t < RING) {
    // on its hook (dropped back on and swinging to rest at the loop's end, carried over its start)
    const sw = t < 0.6 ? Math.sin((t + 2) * 7) * 0.2 * Math.exp(-(t + 2) * 1.4) : 0;
    bell(ctx, BELL.x, BELL.y, sw);
  } else if (k < 1.2) {
    // knocked off: up and away, turning
    bell(ctx, BELL.x + k * 50, BELL.y - k * 190 + k * k * 40, k * 6, 1);
  } else if (t > 5.6) {
    // the new one dropped onto the hook, swinging
    const d = t - 5.6;
    const fall = Math.min(1, d / 0.45);
    const y = lerp(-40, BELL.y, fall * fall);
    const sw = d > 0.45 ? Math.sin((d - 0.45) * 7) * 0.2 * Math.exp(-(d - 0.45) * 1.4) : 0;
    bell(ctx, BELL.x, y, sw);
  }
}

/** Baby's cheeks of wind: speed lines either side of the rail while he flies. */
function speedLines(ctx: Ctx, y: number, blur: number): void {
  if (blur < 0.2) return;
  ctx.strokeStyle = rgba('#fff4e0', 0.5 * blur);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const x = TX + (i % 2 ? 1 : -1) * (34 + (i >> 1) * 9);
    ctx.beginPath();
    ctx.moveTo(x, y - 10 + i * 6);
    ctx.lineTo(x, y + 40 + i * 8);
    ctx.stroke();
  }
}

/** The striker's lamps' light on its board and round it, going with the bulbs. */
function towerGlow(ctx: Ctx, t: number): void {
  let lit = 0;
  for (let i = 0; i < BULBS; i++) lit += bulbAt(i, t).on;
  lit /= BULBS;
  if (lit <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(TX - TW, 0, TX + TW, 0);
  g.addColorStop(0, rgba('#ffc870', 0));
  g.addColorStop(0.25, rgba('#ffc870', 0.12 * lit));
  g.addColorStop(0.75, rgba('#ffc870', 0.12 * lit));
  g.addColorStop(1, rgba('#ffc870', 0));
  ctx.fillStyle = g;
  ctx.fillRect(TX - TW, T_TOP + 10, TW * 2, T_BASE - T_TOP - 10);
  ctx.restore();
}

/** As the fist lifts off the pad to wind up, the dough sticks: a strand stretches from the pad up to its base,
 *  thinning, sagging, and snaps, its two ends springing back as blobs. */
function doughStrand(ctx: Ctx, t: number): void {
  const k = (t - LIFT0 + 0.05) / 0.5;
  if (k <= 0 || k >= 1) return;
  const [dx, dy, sx] = fistAt(t);
  const bx = FIST.x + dx + 6 * sx;
  const by = FIST.y + dy - 2;
  const px = PAD.x + 6;
  const py = PAD.y - 2;
  ctx.save();
  if (k < 0.7) {
    // (stretching: thick at the ends, thin and sagging in the middle)
    const th = lerp(30, 6, k / 0.7);
    const mx = (bx + px) / 2 + 6;
    const my = (by + py) / 2 + 10 * (k / 0.7);
    const band = (w0: number, col: string) => {
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      for (const [a, b, w1] of [
        [0, 0.5, w0],
        [0.5, 1, w0],
      ] as [number, number, number][]) {
        ctx.lineWidth = w1;
        ctx.beginPath();
        ctx.moveTo(lerp(px, mx, a * 2 > 1 ? 1 : a * 2), lerp(py, my, a * 2 > 1 ? 1 : a * 2));
        if (b <= 0.5) ctx.lineTo(mx, my);
        else ctx.quadraticCurveTo(mx, my, bx, by);
        ctx.stroke();
      }
    };
    band(th, '#c8a070');
    band(th * 0.7, '#f4e2bc');
    ctx.strokeStyle = rgba('#fff8e8', 0.7);
    ctx.lineWidth = Math.max(0.8, th * 0.2);
    ctx.beginPath();
    ctx.moveTo(px - th * 0.2, py);
    ctx.quadraticCurveTo(mx - th * 0.2, my, bx - th * 0.2, by);
    ctx.stroke();
    // (a drip gathering at its low middle)
    ctx.fillStyle = '#ecd6aa';
    ctx.beginPath();
    ctx.ellipse(mx - 1, my + th * 0.3 + 2, th * 0.45 + 2, th * 0.55 + 3 + (k / 0.7) * 4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fff8e8', 0.6);
    ctx.beginPath();
    ctx.ellipse(mx - th * 0.2 - 1, my + th * 0.2, 1.4, 2, 0, 0, TAU);
    ctx.fill();
    // (thick blobs where it holds on at each end)
    for (const [x, y, rr] of [
      [px, py, th * 0.9 + 4],
      [bx, by, th * 0.7 + 3],
    ] as [number, number, number][]) {
      ctx.fillStyle = '#ecd6aa';
      ctx.beginPath();
      ctx.ellipse(x, y, rr, rr * 0.6, 0, 0, TAU);
      ctx.fill();
    }
  } else {
    // (snapped: the two ends spring back into blobs and settle)
    const q = (k - 0.7) / 0.3;
    const len = 18 * (1 - q) * (1 + Math.sin(q * 12) * 0.2);
    ctx.fillStyle = '#ecd6aa';
    ctx.strokeStyle = '#ecd6aa';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3 * (1 - q) + 1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 2, py - len);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - 2, by + len * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function scene(ctx: Ctx, t: number, o: { wheel?: boolean } = {}): void {
  if (o.wheel !== false) wheel(ctx, t);
  doughStrand(ctx, t);
  motes(ctx, t);
  towerGlow(ctx, t);
  bulbs(ctx, t);
  const p = puckAt(t);
  speedLines(ctx, p.y, p.blur);
  puck(ctx, p.y, p.blur);
  // home again, dazed: stars round his toes for a while
  const dz = sstep(2.9, 3.2, t) * (1 - sstep(5.6, 6.0, t));
  if (dz > 0) {
    ctx.save();
    ctx.globalAlpha = dz;
    dizzy(ctx, TX, p.y - 88, 28, 4, t * w(5));
    ctx.restore();
  }
  bellLive(ctx, t);
  flourBurst(ctx, t);
}

const STILL_T = RING + 0.24;

export const HAND_OF_DOUGH_CARD: CardSceneSpec = {
  id: 'handofdough',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 330, y: 170, r: 90 },
  // (the list row: the dough fist on the pad and the striker with Baby and the bell over it)
  row: { x: 120, y: 80, w: 320, h: 340 },
  budget: 4.75 * 1048576,
  textures: ['wood'],
  layers: [
    {
      id: 'far',
      depth: 1,
      box: { x: 0, y: 0, w: W, h: HZ + 6 },
      draw(ctx, r) {
        sky(ctx, r);
        fair(ctx, r);
      },
    },
    { id: 'ground', depth: 0.7, box: { x: 0, y: HZ - 4, w: W, h: H - HZ + 4 }, draw: (ctx, r) => ground(ctx, r) },
    { id: 'tower', depth: 0.5, box: { x: TX - 220, y: T_TOP - 40, w: 330, h: T_BASE - T_TOP + 70 }, draw: (ctx, r) => tower(ctx, r) },
    {
      // the fist: a sprite (it winds up and slams)
      id: 'fist',
      depth: 0.25,
      motion: 'sprite',
      box: { x: 100, y: 190, w: 230, h: 240 },
      draw(ctx) {
        const f = fistImg();
        groundShadow(ctx, FIST.x + 10, PAD.y + 4, 70, 9, 0.5, '#1a0a08');
        ctx.drawImage(f.canvas, f.box.x, f.box.y, f.box.w, f.box.h);
      },
    },
    { id: 'moment', stillOnly: true, depth: 0.4, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffd8a8', 0.05, { warm: '#ffc080', cool: '#5a4a9a', a: 0.18 }),
  shade: cardVignette({ frame: 'full' }, 0.35, '#1a0a14', 0.5),
};

registerCardScene(HAND_OF_DOUGH_CARD, (k) => {
  const moment = k.sprite('moment');
  const fist = k.sprite('fist');
  fist.pivot = [FIST.x, FIST.y];
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* babySteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      const [dx, dy, sx, sy] = fistAt(t);
      fist.x = dx;
      fist.y = dy;
      fist.scaleX = sx;
      fist.scaleY = sy;
    },
    draw(ctx) {
      if (k.calm) return;
      // (the wheel is as far back as the sky it's against)
      ctx.save();
      ctx.translate(...k.shift(1));
      wheel(ctx, t);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.4));
      scene(ctx, t, { wheel: false });
      ctx.restore();
    },
  };
});
