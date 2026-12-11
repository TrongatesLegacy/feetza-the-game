// Owner's Discount's card (Legendary: full art, layered, tilting): a quarter off everything (run 13's concept gate,
// OD3). A sunny valley at midday where everything has had a clean quarter taken out of it, as if someone cut a slice
// from it like a pizza: the sun itself, high and huge, is missing a wedge; so is the round cloud beside it, from which a
// manila price tag hangs on a string, stamped 25% OFF; the round tree on the hill, the hay bales in the field, and the
// windmill, which turns on three sails instead of four. Barefoot Bob skips along the lane through the middle of it,
// whole and delighted. A hot-air balloon drifts across the valley, and as it passes, it too quietly loses its quarter
// with a sparkle and floats on. Far to near: the sky, the sun and the cloud (depth 1), the hills (0.85), the valley,
// the lane and what's in it (0.6), the sails, the tag, the balloon and Bob (the top drawing).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, SPLIT, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { cloud } from '../../art/scene/sky';
import { twinkle } from '../../art/scene/treasure';
import { type Ground, farRidges, land, skyLight, wideSky } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('ownersdiscount');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

const HZ = 292;
/** The sun, its quarter gone (from straight up round to the right). */
const SUN = { x: 316, y: 156, r: 70 };
/** The cloud with its quarter gone, and the tag hanging from it. */
const CLOUD = { x: 168, y: 104, w: 140 };
const TAG = { x: 176, y: 146, len: 24 };
/** The windmill on the right-hand hill: its tower's foot, its height, the hub. */
const MILL = { x: 470, y: 268, h: 78 };
const HUB = { x: MILL.x, y: MILL.y - MILL.h + 6 };
const FOOT_ID = 'bob';
const BOB_W = 58;
const GROUND: Ground = { horizon: HZ, vx: 300, foot: H + 40, w: 900 };

// ——— a quarter off ———

/** A wedge from angle a0 to a1 about (x, y), reaching r. */
function wedgePath(ctx: Ctx, x: number, y: number, r: number, a0: number, a1: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, r, a0, a1);
  ctx.closePath();
}

/** Take a quarter out of what's painted on `c` (its centre and reach in its own pixels), and draw the cut's two clean
 *  edges in a faint paper white, as a slice taken leaves. */
function cutQuarter(c: HTMLCanvasElement, x: number, y: number, r: number, a0: number, edge = 0.7): void {
  const g = c.getContext('2d')!;
  g.save();
  g.globalCompositeOperation = 'destination-out';
  wedgePath(g, x, y, r * 1.6, a0, a0 + Math.PI / 2);
  g.fill();
  g.restore();
  if (edge <= 0) return;
  // (the edges: kept to what's left, a thin pale line along each cut)
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const lw = Math.max(1.4, r * 0.04);
  for (const [a, side] of [
    [a0, -1],
    [a0 + Math.PI / 2, 1],
  ] as const) {
    // (inward: away from the gap)
    const nx = Math.cos(a - (side * Math.PI) / 2);
    const ny = Math.sin(a - (side * Math.PI) / 2);
    g.strokeStyle = rgba('#3a2a1a', edge * 0.35);
    g.lineWidth = lw * 1.6;
    g.beginPath();
    g.moveTo(x + nx * lw * 1.6, y + ny * lw * 1.6);
    g.lineTo(x + Math.cos(a) * r * 1.6 + nx * lw * 1.6, y + Math.sin(a) * r * 1.6 + ny * lw * 1.6);
    g.stroke();
    g.strokeStyle = rgba('#fffaf0', edge);
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6);
    g.stroke();
  }
  g.restore();
}

// ——— the sky ———

function sky(ctx: Ctx, r: R): void {
  // (its light high overhead, off the card: the sun's our own)
  wideSky(ctx, r, { x: 0, y: 0, w: W, h: HZ + 4 }, { horizon: HZ, kind: 'noon', light: [0.6, -2.5], rows: 3, clouds: 0.75 });
}

/** The sun with its quarter gone: a white-gold disc in its bloom, the slice taken out of both. */
function sunCut(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SUN.x, SUN.y, SUN.r * 3, '#fff2c0', 0.22);
  glowAt(ctx, SUN.x, SUN.y, SUN.r * 1.5, '#fff8e0', 0.18);
  ctx.restore();
  const R = SUN.r + 6;
  const [c, x] = makeCanvas(R * 2, R * 2);
  const g = x.createRadialGradient(R - SUN.r * 0.25, R - SUN.r * 0.25, SUN.r * 0.1, R, R, SUN.r);
  g.addColorStop(0, '#fffef0');
  g.addColorStop(0.55, '#ffeea0');
  g.addColorStop(0.9, '#ffc848');
  g.addColorStop(1, '#f0a030');
  x.fillStyle = g;
  x.beginPath();
  x.arc(R, R, SUN.r, 0, TAU);
  x.fill();
  // (the slice: what the cut takes, lifted out a little up and to the right, its own two cut edges lit)
  const [sl, sx] = makeCanvas(R * 2, R * 2);
  sx.drawImage(c, 0, 0);
  sx.globalCompositeOperation = 'destination-in';
  wedgePath(sx, R, R, R * 1.6, -Math.PI / 2, 0);
  sx.fill();
  sx.globalCompositeOperation = 'source-atop';
  sx.strokeStyle = rgba('#fffaf0', 0.5);
  sx.lineWidth = 2.4;
  sx.beginPath();
  sx.moveTo(R, 0);
  sx.lineTo(R, R);
  sx.lineTo(R * 2, R);
  sx.stroke();
  cutQuarter(c, R, R, R, -Math.PI / 2, 0.9);
  ctx.drawImage(c, SUN.x - R, SUN.y - R);
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(sl, SUN.x - R + 22, SUN.y - R - 22);
  ctx.restore();
}

/** The round cloud with its quarter gone (its lower right), the tag's string tied under it. */
function cloudCut(ctx: Ctx, r: R): void {
  const S = CLOUD.w * 1.5;
  const [c, x] = makeCanvas(S, S);
  // (a heap of puffs, round overall)
  for (const [dx, dy, s] of [
    [0, 10, 1],
    [-34, 18, 0.7],
    [34, 16, 0.72],
    [-10, -14, 0.75],
    [18, -6, 0.6],
  ] as const) {
    cloud(x, r, S / 2 + dx, S / 2 + 30 + dy, CLOUD.w * 0.7 * s, CLOUD.w * 0.42 * s, { lit: '#ffffff', body: '#e4ecf6', shadow: '#9ab0cc', sunX: S / 2 + 40, sunY: -200, rim: 0.4, kind: 'cumulus', a: 1 });
  }
  cutQuarter(c, S / 2, S / 2 + 22, S * 0.5, -Math.PI / 2, 0.35);
  ctx.drawImage(c, CLOUD.x - S / 2, CLOUD.y - S / 2 - 18);
  // the string's knot under it
  ctx.strokeStyle = '#6a5a4a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(TAG.x, CLOUD.y + 22);
  ctx.lineTo(TAG.x, TAG.y - TAG.len + 6);
  ctx.stroke();
}

// ——— the land ———

function hills(ctx: Ctx, r: R): void {
  const L = skyLight({ x: 0, y: 0, w: W, h: HZ }, { horizon: HZ, kind: 'noon' });
  farRidges(ctx, r, -20, W + 20, { horizon: HZ, n: 3, h: 60, kind: 'hills', col: '#3e6a3a', air: L.air, light: [0.4, -1], lightCol: '#fff4d0' });
}

/** The lane: a dirt track winding from under us up the valley to the horizon. Its middle at y. */
const laneX = (y: number) => 300 + 46 * Math.sin((H - y) / 95 + 0.6) * sat((y - HZ) / 140 + 0.2);
const laneW = (y: number) => 4 + (y - HZ) * 0.42;

function valley(ctx: Ctx, r: R): void {
  const L = skyLight({ x: 0, y: 0, w: W, h: HZ }, { horizon: HZ, kind: 'noon' });
  land(ctx, r, { x: 0, y: HZ, w: W, h: H - HZ }, GROUND, { kind: 'plains', air: L.air, light: [0.4, -1], lightCol: '#fff4d0', col: '#5a8a34', seed: 11 });
  // the meadow's light: sunlit green, a warm wash
  const mg = ctx.createLinearGradient(0, HZ, 0, H);
  mg.addColorStop(0, rgba('#c8e890', 0.25));
  mg.addColorStop(0.5, rgba('#a8d070', 0.12));
  mg.addColorStop(1, rgba('#2a4a1a', 0.25));
  ctx.fillStyle = mg;
  ctx.fillRect(0, HZ, W, H - HZ);
  // rolling meadow: soft swells, lit on their crests, shaded on their near sides
  for (const [cx, cy, rx, ry, a] of [
    [120, HZ + 46, 260, 40, 1],
    [470, HZ + 60, 240, 44, 0.9],
    [280, HZ + 130, 420, 60, 0.8],
  ] as const) {
    const g = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    g.addColorStop(0, rgba('#d8f0a0', a * 0.7));
    g.addColorStop(0.35, rgba('#8ac058', a * 0.3));
    g.addColorStop(1, rgba('#1e3a14', a * 0.5));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.6, rx, ry * 1.6, 0, Math.PI, 0);
    ctx.fill();
  }
  // hedgerows across the fields, each a band of dark green lit on top
  for (const [y, x0, x1] of [
    [HZ + 18, 0, 230],
    [HZ + 30, 360, W],
    [HZ + 62, 0, 200],
    [HZ + 110, 380, W],
  ]) {
    const hh = 3 + (y - HZ) * 0.06;
    ctx.fillStyle = '#2a4a1e';
    ctx.beginPath();
    ctx.moveTo(x0, y);
    for (let x = x0; x <= x1; x += 6) ctx.lineTo(x, y - hh - Math.sin(x * 0.3) * hh * 0.3 - r() * hh * 0.3);
    ctx.lineTo(x1, y + 1);
    ctx.lineTo(x0, y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#a8d070', 0.5);
    ctx.fillRect(x0, y - hh * 1.1, x1 - x0, 1.2);
    const hs = ctx.createLinearGradient(0, y, 0, y + hh * 1.5);
    hs.addColorStop(0, rgba('#0e1e08', 0.45));
    hs.addColorStop(1, rgba('#0e1e08', 0));
    ctx.fillStyle = hs;
    ctx.fillRect(x0, y, x1 - x0, hh * 1.5);
  }
  // the lane
  ctx.fillStyle = '#c8a878';
  ctx.beginPath();
  for (let y = HZ + 2; y <= H + 10; y += 4) ctx.lineTo(laneX(y) - laneW(y) / 2, y);
  for (let y = H + 10; y >= HZ + 2; y -= 4) ctx.lineTo(laneX(y) + laneW(y) / 2, y);
  ctx.closePath();
  ctx.fill();
  // its ruts and its grassy crown, its edges soft into the grass
  for (const k of [-0.28, 0.28]) {
    ctx.strokeStyle = rgba('#8a6a48', 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let y = HZ + 6; y <= H + 10; y += 6) ctx.lineTo(laneX(y) + k * laneW(y), y);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#7aa048', 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = HZ + 30; y <= H + 10; y += 6) ctx.lineTo(laneX(y), y);
  ctx.stroke();
  // flowers in the near meadow: small, soft
  for (let i = 0; i < 220; i++) {
    const y = HZ + 30 + r() ** 0.7 * (H - HZ - 30);
    const x = r() * W;
    if (Math.abs(x - laneX(y)) < laneW(y) * 0.6) continue;
    const s = 0.6 + ((y - HZ) / (H - HZ)) * 2.2;
    ctx.fillStyle = ['#ffffff', '#ffe060', '#e8a0e0', '#ff8a8a'][i % 4];
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // grass in the near meadow: tufts of blades, taller and softer nearer us, lit on their tips
  for (let i = 0; i < 700; i++) {
    const v = r() ** 0.6;
    const y = HZ + 20 + v * (H - HZ - 10);
    const x = r() * W;
    if (Math.abs(x - laneX(y)) < laneW(y) * 0.45) continue;
    const h = 2 + v * 16;
    const lean = (r() - 0.5) * h * 0.5;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#3a6a22' : '#6aa040', 0.5 + v * 0.3);
    ctx.lineWidth = 0.6 + v * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h);
    ctx.stroke();
    if (r() < 0.3) {
      ctx.fillStyle = rgba('#d8f0a0', 0.4);
      ctx.fillRect(x + lean - 0.5, y - h - 0.5, 1, 1);
    }
  }
  // the far fields in the haze
  const hz = ctx.createLinearGradient(0, HZ, 0, HZ + 90);
  hz.addColorStop(0, rgba('#c8dcec', 0.55));
  hz.addColorStop(1, rgba('#c8dcec', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(0, HZ, W, 90);
  // the lane's edges: grass leaning over them, a shade along each
  for (const side of [-1, 1]) {
    ctx.strokeStyle = rgba('#5a3a1a', 0.3);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = HZ + 6; y <= H + 10; y += 6) ctx.lineTo(laneX(y) + side * laneW(y) * 0.48, y);
    ctx.stroke();
    for (let y = HZ + 20; y <= H; y += 5) {
      const ex = laneX(y) + side * laneW(y) * 0.5;
      const h = 1 + ((y - HZ) / (H - HZ)) * 9;
      ctx.strokeStyle = rgba(y % 2 ? '#4a7a2a' : '#7ab048', 0.45);
      ctx.lineWidth = 0.6 + ((y - HZ) / (H - HZ)) * 1.2;
      ctx.beginPath();
      ctx.moveTo(ex + side * 2, y);
      ctx.lineTo(ex - side * h * 0.5, y - h);
      ctx.stroke();
    }
  }
  // calmer under the text: the near meadow soft and a little darker
  const ng = ctx.createLinearGradient(0, 420, 0, H);
  ng.addColorStop(0, rgba('#1a2a10', 0));
  ng.addColorStop(1, rgba('#1a2a10', 0.4));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 420, W, H - 420);
}

/** The round tree on the left-hand hill, its quarter gone. */
function tree(ctx: Ctx, r: R): void {
  const T0 = { x: 56, y: 280, r: 32 };
  groundShadow(ctx, T0.x + 10, T0.y + 2, 30, 5, 0.4, '#1a2a10', 1);
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(T0.x - 3, T0.y - 30, 6, 32);
  const S = T0.r * 2 + 20;
  const [c, x] = makeCanvas(S, S);
  const cx = S / 2;
  const g = x.createRadialGradient(cx - 10, cx - 12, 4, cx, cx, T0.r);
  g.addColorStop(0, '#9ad060');
  g.addColorStop(0.6, '#4e8a30');
  g.addColorStop(1, '#2a5a1e');
  x.fillStyle = g;
  x.beginPath();
  x.arc(cx, cx, T0.r, 0, TAU);
  x.fill();
  // leaf clumps
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * T0.r * 0.85;
    const lx = cx + Math.cos(a) * d;
    const ly = cx + Math.sin(a) * d;
    x.fillStyle = rgba(ly < cx ? '#b8e078' : '#1e4a16', 0.35);
    x.beginPath();
    x.arc(lx, ly, 3 + r() * 4, 0, TAU);
    x.fill();
  }
  cutQuarter(c, cx, cx, T0.r, Math.PI, 0.8);
  ctx.drawImage(c, T0.x - cx, T0.y - 30 - T0.r - cx + T0.r);
}

/** Round hay bales in the field on the right, one with its quarter gone: a disc face of rolled hay, its side behind. */
function bales(ctx: Ctx, r: R): void {
  for (const [bx, by, br, cut] of [
    [420, 352, 17, true],
    [470, 366, 19, false],
    [372, 340, 13, false],
  ] as const) {
    groundShadow(ctx, bx + 6, by + br * 0.9, br * 1.2, 4, 0.45, '#1a2a10', 1);
    const S = br * 2 + 12;
    const [c, x] = makeCanvas(S * 1.6, S);
    const cx = S / 2 + 2;
    // its side (the cylinder going back) and its face
    x.fillStyle = '#b8902a';
    x.fillRect(cx, cx - br, br * 1.1, br * 2);
    x.beginPath();
    x.ellipse(cx + br * 1.1, cx, br * 0.45, br, 0, 0, TAU);
    x.fill();
    const g = x.createRadialGradient(cx - br * 0.3, cx - br * 0.3, 2, cx, cx, br);
    g.addColorStop(0, '#f8d870');
    g.addColorStop(1, '#c89a3a');
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(cx, cx, br * 0.5, br, 0, 0, TAU);
    x.fill();
    // the roll's spiral on its face
    x.strokeStyle = rgba('#8a6420', 0.6);
    x.lineWidth = 0.8;
    x.beginPath();
    for (let a = 0; a < TAU * 4; a += 0.2) {
      const rr = (a / (TAU * 4)) * br;
      x.lineTo(cx + Math.cos(a) * rr * 0.5, cx + Math.sin(a) * rr);
    }
    x.stroke();
    if (cut) cutQuarter(c, cx, cx, br * 1.4, -Math.PI / 2, 0.8);
    void r;
    ctx.drawImage(c, bx - cx, by - cx);
  }
}

/** The windmill's tower: white, tapered, a cap, a door; the hub where its three sails turn. */
function millTower(ctx: Ctx): void {
  const { x, y, h } = MILL;
  groundShadow(ctx, x + 12, y + 2, 26, 5, 0.45, '#1a2a10', 1);
  const path = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - 16, y);
    c.lineTo(x - 10, y - h + 12);
    c.lineTo(x + 10, y - h + 12);
    c.lineTo(x + 16, y);
    c.closePath();
  };
  solid(ctx, path, { x: x - 16, y: y - h + 12, w: 32, h: h - 12 }, 'stone', '#f4f0e6', { form: 0.6, line: 1.2 });
  // the cap
  ctx.fillStyle = '#7a3a2a';
  ctx.beginPath();
  ctx.moveTo(x - 14, y - h + 14);
  ctx.quadraticCurveTo(x, y - h - 8, x + 14, y - h + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a2a1a';
  ctx.fillRect(x - 4, y - 16, 8, 16);
  ctx.fillStyle = '#3a5a7a';
  ctx.fillRect(x - 3, y - h + 30, 6, 8);
}

/** One sail (painted once): a lattice frame with canvas over it. */
const sailC = C.slot<HTMLCanvasElement>();
const SAIL = { len: 50, w: 13 };
function sailImg(): HTMLCanvasElement {
  if (sailC.v) return sailC.v;
  const [c, x] = makeCanvas(SAIL.w + 4, SAIL.len + 4);
  x.translate(2, 2);
  x.fillStyle = rgba('#f8f0e0', 0.92);
  x.fillRect(2, 6, SAIL.w - 2, SAIL.len - 6);
  x.strokeStyle = '#6a4a30';
  x.lineWidth = 1;
  x.strokeRect(2, 6, SAIL.w - 2, SAIL.len - 6);
  for (let y = 12; y < SAIL.len; y += 7) {
    x.beginPath();
    x.moveTo(2, y);
    x.lineTo(SAIL.w, y);
    x.stroke();
  }
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(1, 0);
  x.lineTo(1, SAIL.len);
  x.stroke();
  return (sailC.v = c);
}
function sails(ctx: Ctx, t: number): void {
  const img = sailImg();
  // (three sails, a third of a turn apart: a third of a turn a loop, so it repeats)
  const a0 = (t / LOOP) * (TAU / 3) * 2;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(HUB.x, HUB.y);
    ctx.rotate(a0 + (i * TAU) / 3);
    ctx.drawImage(img, -1, -SAIL.len - 2);
    ctx.restore();
  }
  ctx.fillStyle = '#4a2a1a';
  ctx.beginPath();
  ctx.arc(HUB.x, HUB.y, 3, 0, TAU);
  ctx.fill();
}

// ——— the tag ———

const tagC = C.slot<HTMLCanvasElement>();
const TAGB = { w: 62, h: 86 };
function tagImg(): HTMLCanvasElement {
  if (tagC.v) return tagC.v;
  const S = 2;
  const [c, x] = makeCanvas((TAGB.w + 6) * S, (TAGB.h + 6) * S);
  x.scale(S, S);
  x.translate(3, 3);
  x.beginPath();
  x.moveTo(TAGB.w / 2, 0);
  x.lineTo(TAGB.w, 16);
  x.lineTo(TAGB.w, TAGB.h);
  x.lineTo(0, TAGB.h);
  x.lineTo(0, 16);
  x.closePath();
  const g = x.createLinearGradient(0, 0, TAGB.w, TAGB.h);
  g.addColorStop(0, '#f8e4b4');
  g.addColorStop(1, '#d4b070');
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = '#8a6a3a';
  x.lineWidth = 1;
  x.stroke();
  // its shade down its right side (the sun's on its left)
  const sg = x.createLinearGradient(0, 0, TAGB.w, 0);
  sg.addColorStop(0.6, rgba('#6a4a20', 0));
  sg.addColorStop(1, rgba('#6a4a20', 0.25));
  x.fillStyle = sg;
  x.fill();
  // the eyelet
  x.fillStyle = '#b8b8b0';
  x.beginPath();
  x.arc(TAGB.w / 2, 12, 4.5, 0, TAU);
  x.fill();
  x.fillStyle = '#5a4a3a';
  x.beginPath();
  x.arc(TAGB.w / 2, 12, 2.2, 0, TAU);
  x.fill();
  // the stamp: 25% OFF in red, a little crooked, in a box
  x.save();
  x.translate(TAGB.w / 2, TAGB.h / 2 + 12);
  x.rotate(-0.1);
  x.fillStyle = '#c8202a';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 21px Fredoka, Arial, sans-serif';
  x.fillText('25%', 0, -9);
  x.font = 'bold 15px Fredoka, Arial, sans-serif';
  x.fillText('OFF', 0, 12);
  x.strokeStyle = rgba('#c8202a', 0.75);
  x.lineWidth = 1.6;
  x.strokeRect(-26, -24, 52, 48);
  x.restore();
  return (tagC.v = c);
}
/** The tag swinging on its string (a slow pendulum, twice a loop). */
function tag(ctx: Ctx, t: number): void {
  const a = Math.sin((t / LOOP) * TAU * 2) * 0.26;
  const img = tagImg();
  ctx.save();
  ctx.translate(TAG.x, TAG.y - TAG.len);
  ctx.rotate(a);
  ctx.strokeStyle = '#6a5a4a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, TAG.len);
  ctx.stroke();
  ctx.drawImage(img, -TAGB.w / 2 - 3, TAG.len - 12 - 3, TAGB.w + 6, TAGB.h + 6);
  ctx.restore();
}

// ——— the balloon ———

const BAL = { r: 26 };
interface BalloonImgs {
  whole: HTMLCanvasElement;
  cut: HTMLCanvasElement;
  piece: HTMLCanvasElement;
}
const balC = C.slot<BalloonImgs>();
function balloonImgs(): BalloonImgs {
  if (balC.v) return balC.v;
  const S = BAL.r * 2 + 12;
  const Hh = BAL.r * 3.4;
  const paint = (): [HTMLCanvasElement, Ctx] => {
    const [c, x] = makeCanvas(S, Hh);
    const cx = S / 2;
    const cy = BAL.r + 4;
    // the envelope: stripes of red and yellow round a teardrop
    x.save();
    x.beginPath();
    x.arc(cx, cy, BAL.r, Math.PI * 0.85, Math.PI * 0.15);
    x.quadraticCurveTo(cx + BAL.r * 0.5, cy + BAL.r * 1.3, cx + 6, cy + BAL.r * 1.55);
    x.lineTo(cx - 6, cy + BAL.r * 1.55);
    x.quadraticCurveTo(cx - BAL.r * 0.5, cy + BAL.r * 1.3, cx + Math.cos(Math.PI * 0.85) * BAL.r, cy + Math.sin(Math.PI * 0.85) * BAL.r);
    x.closePath();
    x.clip();
    for (let i = -4; i <= 4; i++) {
      x.fillStyle = i % 2 ? '#e8402a' : '#ffd040';
      x.beginPath();
      x.ellipse(cx, cy + 6, Math.abs(i) * 6.5 + 3.25, BAL.r * 1.6, 0, 0, TAU);
      x.fill();
    }
    for (let i = 4; i >= 0; i--) {
      x.fillStyle = i % 2 ? '#e8402a' : '#ffd040';
      x.beginPath();
      x.ellipse(cx, cy + 6, i * 6.5 + 3.25, BAL.r * 1.6, 0, 0, TAU);
      x.fill();
    }
    // its round form: lit from the top, shaded under
    const g = x.createRadialGradient(cx - BAL.r * 0.35, cy - BAL.r * 0.4, 2, cx, cy, BAL.r * 1.5);
    g.addColorStop(0, rgba('#ffffff', 0.35));
    g.addColorStop(0.5, rgba('#ffffff', 0));
    g.addColorStop(1, rgba('#3a1010', 0.45));
    x.fillStyle = g;
    x.fillRect(0, 0, S, Hh);
    x.restore();
    // the ropes and the basket
    x.strokeStyle = '#5a3a2a';
    x.lineWidth = 0.8;
    x.beginPath();
    x.moveTo(cx - 6, cy + BAL.r * 1.55);
    x.lineTo(cx - 5, cy + BAL.r * 1.95);
    x.moveTo(cx + 6, cy + BAL.r * 1.55);
    x.lineTo(cx + 5, cy + BAL.r * 1.95);
    x.stroke();
    x.fillStyle = '#8a5a2a';
    x.fillRect(cx - 6, cy + BAL.r * 1.95, 12, 9);
    return [c, x];
  };
  const [whole] = paint();
  const [cut] = paint();
  cutQuarter(cut, S / 2, BAL.r + 4, BAL.r * 1.2, -Math.PI / 2, 0.85);
  // the piece: what the cut took
  const [piece, px] = makeCanvas(S, Hh);
  px.drawImage(whole, 0, 0);
  px.globalCompositeOperation = 'destination-in';
  wedgePath(px, S / 2, BAL.r + 4, BAL.r * 2, -Math.PI / 2, 0);
  px.fill();
  return (balC.v = { whole, cut, piece });
}

/** The balloon across the valley once a loop: whole, then (as it passes the middle) its quarter lifts away with a
 *  sparkle and fades; it floats on, cut, and out of the picture. */
const CUT_T = 4.0;
function balloon(ctx: Ctx, t: number): void {
  const k = t / LOOP;
  const x = -40 + k * (W + 80);
  const y = 254 - k * 40 + Math.sin((t / LOOP) * TAU * 3) * 3;
  const { whole, cut, piece } = balloonImgs();
  const ox = whole.width / 2;
  const oy = BAL.r + 4;
  if (t < CUT_T) {
    ctx.drawImage(whole, x - ox, y - oy);
    return;
  }
  ctx.drawImage(cut, x - ox, y - oy);
  // the piece lifting away, turning, fading
  const u = (t - CUT_T) / 1.8;
  if (u < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - u * u;
    ctx.translate(x + u * 40, y - u * 46 + u * u * 20);
    ctx.rotate(u * 1.6);
    ctx.drawImage(piece, -ox, -oy);
    ctx.restore();
    // a small sparkle where it went
    const s = Math.sin(Math.min(1, u * 2) * Math.PI);
    if (s > 0.02) twinkle(ctx, x + 14, y - 12, 18 * s, s);
  }
}

// ——— Bob ———

/** Noon: the sun high and a little behind on the right, the meadow's green bouncing up under him, the sky's blue in his
 *  shade. */
const LIGHT_NOON: FootLight = {
  key: { from: [-0.2, -1], lit: '#fffaf0', shade: '#c0c4dc' },
  bounce: { col: '#a8d070', a: 0.25, h: 0.3 },
  rims: [{ from: [0.5, -1], col: '#fffae0', w: 4, soft: 1.2, a: 0.8 }],
  fade: [260, 200],
};
const feetC = C.map<string, LitFoot>();
function* footSteps(stance: 'rest' | 'awe'): Generator<void, LitFoot> {
  const got = feetC.get(stance);
  if (got) return got;
  const f = yield* litFootSteps(FOOT_ID, STANCES[stance].pose, BOB_W, { leg: 220, light: LIGHT_NOON });
  feetC.set(stance, f);
  return f;
}
function footOf(stance: 'rest' | 'awe'): LitFoot {
  const g = footSteps(stance);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}

/** Bob skipping along the lane: a hop every half second, toes up with delight at the top of each. */
const BOB_Y = 384;
function bob(ctx: Ctx, t: number): void {
  const x = laneX(BOB_Y) + Math.sin((t / LOOP) * TAU) * 14;
  const ph = ((t / LOOP) * 12) % 1;
  const hop = Math.sin(ph * Math.PI);
  groundShadow(ctx, x + 4, BOB_Y + 1, BOB_W * (0.52 - hop * 0.14), 4, 0.75 - hop * 0.3, '#2a1a0a', 1);
  const f = hop > 0.5 ? footOf('awe') : footOf('rest');
  const land = (1 - hop) ** 6;
  drawLitFoot(ctx, f, { tilt: Math.sin((t / LOOP) * TAU * 8) * 0.06, sx: 1 + land * 0.06, sy: 1 - land * 0.08, lift: hop * 44 }, x, BOB_Y, BOB_W);
}

// ——— everything that moves ———

function cloudShadow(ctx: Ctx, t: number): void {
  const k = t / LOOP;
  const x = -160 + k * (W + 320);
  ctx.save();
  ctx.translate(x, 430);
  ctx.scale(2.4, 0.5);
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 80);
  g.addColorStop(0, rgba('#0e2a10', 0.22));
  g.addColorStop(1, rgba('#0e2a10', 0));
  ctx.fillStyle = g;
  ctx.fillRect(-80, -80, 160, 160);
  ctx.restore();
}

function scene(ctx: Ctx, t: number): void {
  cloudShadow(ctx, t);
  sails(ctx, t);
  balloon(ctx, t);
  tag(ctx, t);
  bob(ctx, t);
  // the sun's shimmer
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, SUN.x - 20, SUN.y + 20, SUN.r * 0.9, '#fff8d8', 0.06 + 0.04 * Math.sin((t / LOOP) * TAU * 2));
  ctx.restore();
}

/** The still: the balloon just after its quarter's gone, the tag mid-swing, Bob at the top of a skip. */
const STILL_T = 4.1;

export const OWNERS_DISCOUNT_CARD: CardSceneSpec = {
  id: 'ownersdiscount',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 196, r: 112 },
  budget: 4.5 * 1048576,
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: HZ + 4 }, draw: (ctx, r) => { sky(ctx, r); sunCut(ctx); cloudCut(ctx, r); } },
    { id: 'hills', depth: 0.85, box: { x: 0, y: HZ - 80, w: W, h: 90 }, draw: (ctx, r) => hills(ctx, r) },
    { id: 'valley', depth: 0.6, box: { x: 0, y: HZ - 90, w: W, h: H - HZ + 90 }, draw: (ctx, r) => { valley(ctx, r); tree(ctx, r); bales(ctx, r); millTower(ctx); } },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#fff0d0', 0.03, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.32, '#1a2410', 0.5),
};

registerCardScene(OWNERS_DISCOUNT_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps('rest');
      yield* footSteps('awe');
      sailImg();
      tagImg();
      yield;
      balloonImgs();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});

