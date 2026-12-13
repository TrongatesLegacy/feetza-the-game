// Firecracker's card (Epic: a window, always moving): the hammock (the Epic gate, FC2). A lagoon at golden hour, low on
// the sand between two leaning palms: the sun going down into the sea in a glitter path, a reef's surf line, a far
// islet with its own palms. A striped hammock hangs between the trunks, and Barefoot Bob snoozes in it, snoring
// (Zzz), swaying. Under it a fat red firecracker sits in the sand, its fuse snaking away over the sand with a spark
// fizzing along it. BANG: a flash, a puff of smoke, red paper shreds, and Bob is flung up out of the hammock, wobbling,
// drops back in, bounces, sees stars, and nods off again; a little crab scuttles in pushing the next firecracker into
// place. On the sand: shells, footprints, a coconut cocktail with a paper umbrella.
//
// Far to near: the sky and the sun, the sea, the islet, the sand; live: the palms' fronds, the hammock and Bob, the
// fuse and its spark, the bang, the shreds, the crab and the next firecracker, the glitter, the Zzz.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { dizzy } from '../../art/scene/fx';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { sand } from '../../art/scene/materials';
import { cloud, sun } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('firecracker');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#2a160e';

/** The sea's horizon and the sand's edge. */
const HOR = 124;
const SHORE = 172;
/** The hammock: its two ends on the trunks, its sag's lowest point. */
const HAM = { x0: 92, y0: 128, x1: 470, y1: 120, sag: 214 };

/** The sleeper: Barefoot Bob (Flip-Flop Phil's flip-flop front-on read as a bulb with a V on it; bare toes read). */
const FOOT = { id: 'bob', x: 286, y: 222, w: 104 };
/** The firecracker in the sand under him, and its fuse. */
const CRACK = { x: 296, y: 258 };
/** The beats: the fuse lit, the bang, the top of the flight, back in, the bounces done, asleep, the crab. */
const B = { fuse0: 0.2, bang: 3.2, top: 3.75, land: 4.3, settle: 5.2, sleep: 6.0, crab0: 5.8, crab1: 7.0, crabOff: 7.85 };
/** The still: the bang, the cracker burst open in its flash, Bob jolted up out of the hammock. */
const STILL_T = 3.34;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HOR);
  g.addColorStop(0, '#3a4a8a');
  g.addColorStop(0.35, '#a85a8a');
  g.addColorStop(0.7, '#f08a5a');
  g.addColorStop(1, '#ffc870');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HOR + 2);
  // the sun going down, low over the sea, right of centre
  sun(ctx, 384, HOR - 14, 22, { disc: '#fff4c0', glow: '#ffb060', a: 0.7, squash: 0.6, clipY: HOR });
  // clouds lit from below: long strands, pink tops, gold bellies
  for (const [x, y, cw, ch] of [[110, 40, 170, 16], [430, 26, 190, 14], [250, 70, 150, 10], [520, 82, 90, 9]] as const) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#ffd8a0', body: '#c86a7a', shadow: '#6a4a7a', sunX: 384, sunY: HOR, rim: 1, kind: 'stratus', a: 0.85 });
  }
}

function sea(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HOR, 0, SHORE);
  g.addColorStop(0, '#d88a6a');
  g.addColorStop(0.25, '#5a7aa8');
  g.addColorStop(1, '#2aa8b8');
  ctx.fillStyle = g;
  ctx.fillRect(0, HOR, W, SHORE - HOR + 4);
  // the lagoon's shallows: turquoise near the sand
  const sg = ctx.createLinearGradient(0, SHORE - 18, 0, SHORE);
  sg.addColorStop(0, rgba('#5ae0d0', 0));
  sg.addColorStop(1, rgba('#7af0d8', 0.6));
  ctx.fillStyle = sg;
  ctx.fillRect(0, SHORE - 18, W, 20);
  // swells: lit crests and their shade, finer far away
  for (let i = 0; i < 60; i++) {
    const z = r();
    const y = HOR + 2 + z * z * (SHORE - HOR - 4);
    const x = r() * W;
    const l = 6 + z * 30;
    ctx.strokeStyle = rgba('#ffe8c0', 0.25 + z * 0.2);
    ctx.lineWidth = 0.6 + z;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + l / 2, y - 1, x + l, y);
    ctx.stroke();
  }
  // the reef's surf line far out
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, HOR + 8 + Math.sin(x * 0.05) * 1.2);
  ctx.stroke();
  // the islet: a hump of sand and green with two little palms, far off on the left
  ctx.fillStyle = '#5a4a5a';
  ctx.beginPath();
  ctx.ellipse(70, HOR + 1, 46, 7, 0, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a3a4a';
  ctx.beginPath();
  ctx.ellipse(66, HOR - 2, 30, 6, 0, Math.PI, TAU);
  ctx.fill();
  for (const [px, lean] of [[58, -0.3], [78, 0.2]] as const) {
    ctx.strokeStyle = '#2a2a3a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, HOR - 4);
    ctx.quadraticCurveTo(px + lean * 8, HOR - 14, px + lean * 12, HOR - 24);
    ctx.stroke();
    ctx.fillStyle = '#2a2a3a';
    for (let k = 0; k < 5; k++) {
      const a = Math.PI + (k / 4) * Math.PI;
      ctx.beginPath();
      ctx.ellipse(px + lean * 12 + Math.cos(a) * 6, HOR - 24 + Math.sin(a) * 2 + 2, 7, 1.6, a, 0, TAU);
      ctx.fill();
    }
  }
  // the sun's own reflection, a column of gold on the water (the glitter's live)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // (broken into ripples: short gold dashes, wider and fainter towards the shore, no hard edge)
  for (let y = HOR + 1; y < SHORE; y += 2.2) {
    const u = (y - HOR) / (SHORE - HOR);
    const half = 8 + u * 38;
    const n = 2 + Math.floor(u * 4);
    for (let i = 0; i < n; i++) {
      const x = 384 + (r() - 0.5) * 2 * half;
      const l = 4 + r() * (6 + u * 12);
      ctx.fillStyle = rgba('#fff0b0', (0.5 - u * 0.35) * (0.5 + r() * 0.5));
      ctx.fillRect(x - l / 2, y, l, 1 + u);
    }
  }
  ctx.restore();
}

/** The beach: sand lit gold from the low sun, ripples, the wet edge, shells, footprints running off, the cocktail. */
function beach(ctx: Ctx, r: R): void {
  sand(ctx, r, { x: 0, y: SHORE, w: W, h: H - SHORE }, '#e8c890', { light: '#ffc878', shadow: '#8a6a9a', seed: 7 });
  // the wet edge where the lagoon laps
  const wg = ctx.createLinearGradient(0, SHORE, 0, SHORE + 12);
  wg.addColorStop(0, rgba('#8a7a6a', 0.5));
  wg.addColorStop(1, rgba('#8a7a6a', 0));
  ctx.fillStyle = wg;
  ctx.fillRect(0, SHORE, W, 12);
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, SHORE + 1 + Math.sin(x * 0.06) * 1.5);
  ctx.stroke();
  // the low sun's warmth across it, darker towards the front
  const lg = ctx.createLinearGradient(0, SHORE, 0, H);
  lg.addColorStop(0, rgba('#ffb060', 0.2));
  lg.addColorStop(1, rgba('#6a3a4a', 0.28));
  ctx.fillStyle = lg;
  ctx.fillRect(0, SHORE, W, H - SHORE);
  // footprints running off to the right along the shore
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const y = lerp(186, 292, u);
    const x = lerp(520, 430, u) + (i % 2 ? 8 : -8) * (0.5 + u);
    const s = 0.5 + u * 0.9;
    ctx.fillStyle = rgba('#8a6440', 0.4);
    ctx.beginPath();
    ctx.ellipse(x, y, 4 * s, 2 * s, 0.2, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(x - 3 * s + k * 2 * s, y - 3 * s, 0.8 * s, 0, TAU);
      ctx.fill();
    }
  }
  // the crab's tracks: two rows of little prongs from off the right towards the hammock
  ctx.fillStyle = rgba('#7a5a40', 0.35);
  for (let i = 0; i < 34; i++) {
    const x = 560 - i * 6.4;
    const y = 266 + Math.sin(i * 0.35) * 3 + i * 0.12;
    for (const dy of [-5, 5]) {
      ctx.fillRect(x + (i % 2) * 2, y + dy, 2.2, 1.2);
    }
  }
  // shells and a starfish
  for (const [x, y, s, kind] of [[60, 230, 1, 0], [92, 284, 1.2, 1], [34, 262, 0.9, 0], [228, 292, 1, 0], [196, 286, 1.3, 1], [520, 250, 1.1, 0], [380, 292, 1.4, 2], [248, 238, 0.8, 1]] as const) {
    groundShadow(ctx, x + 2, y + 2, 6 * s, 2 * s, 0.35, '#5a3a2a');
    if (kind === 2) {
      ctx.fillStyle = '#e8743a';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k / 10) * TAU;
        const rr = (k % 2 ? 3 : 8) * s;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a8401a';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } else {
      ctx.fillStyle = kind ? '#f4d8d0' : '#f8ece0';
      ctx.beginPath();
      ctx.moveTo(x - 6 * s, y);
      ctx.quadraticCurveTo(x, y - 9 * s, x + 6 * s, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#a87a6a', 0.7);
      ctx.lineWidth = 0.6;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + k * 2.4 * s, y - 6 * s + Math.abs(k) * 1.5 * s);
        ctx.stroke();
      }
    }
  }
  // the coconut cocktail in the sand, front left: a half coconut, a straw, a paper umbrella, a slice of lime
  const cx = 150;
  const cy = 272;
  groundShadow(ctx, cx + 8, cy + 6, 22, 5, 0.45, '#5a3a2a');
  ctx.fillStyle = '#5a3a20';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 18, 12, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#7a5030';
  ctx.beginPath();
  ctx.ellipse(cx - 3, cy + 2, 13, 7, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#f8f0e0';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 18, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f8a848';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 15, 3.6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 18, 5, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#e83a6a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy);
  ctx.lineTo(cx + 12, cy - 26);
  ctx.lineTo(cx + 18, cy - 29);
  ctx.stroke();
  // the umbrella
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 1);
  ctx.lineTo(cx - 12, cy - 30);
  ctx.stroke();
  for (let k = 0; k < 6; k++) {
    const a0 = Math.PI + (k / 6) * Math.PI;
    const a1 = Math.PI + ((k + 1) / 6) * Math.PI;
    ctx.fillStyle = k % 2 ? '#3ab8e8' : '#f8e05a';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 33);
    ctx.lineTo(cx - 12 + Math.cos(a0) * 15, cy - 30 + Math.sin(a0) * 6);
    ctx.lineTo(cx - 12 + Math.cos(a1) * 15, cy - 30 + Math.sin(a1) * 6);
    ctx.closePath();
    ctx.fill();
  }
  // the lime on the rim
  ctx.fillStyle = '#8ad84a';
  ctx.beginPath();
  ctx.arc(cx + 15, cy - 2, 5, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4a8a2a';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // the sun's rim on its lit side
  ctx.strokeStyle = rgba('#ffd890', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 18, 12, 0, 0.1, 1.2);
  ctx.stroke();
}

/** A palm's trunk: one tapering, curving column of bark, rounded by a shade across it, ringed with leaf scars that
 *  curve round it, backlit by the low sun (a gold rim down its sun side). */
function trunk(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, bend: number, wd: number, sunSide: number): void {
  const n = 28;
  const pt = (u: number) => [lerp(x0, x1, u) + Math.sin(u * Math.PI) * bend, lerp(y0, y1, u)] as const;
  const half = (u: number) => wd * (1 - u * 0.38) * (1 + 0.06 * Math.sin(u * 40));
  const L: [number, number][] = [];
  const Rr: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const [x, y] = pt(u);
    const [xa, ya] = pt(Math.min(1, u + 0.01));
    const [xb, yb] = pt(Math.max(0, u - 0.01));
    const dx = xa - xb;
    const dy = ya - yb;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const hw = half(u);
    L.push([x - nx * hw, y - ny * hw]);
    Rr.push([x + nx * hw, y + ny * hw]);
  }
  const body = () => {
    ctx.beginPath();
    L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = n; i >= 0; i--) ctx.lineTo(Rr[i][0], Rr[i][1]);
    ctx.closePath();
  };
  const xm = (x0 + x1) / 2 + bend * 0.6;
  const g = ctx.createLinearGradient(xm - wd * 1.2, 0, xm + wd * 1.2, 0);
  const lit = '#b8845a';
  const dark = '#3a2630';
  g.addColorStop(0, sunSide < 0 ? lit : dark);
  g.addColorStop(0.45, '#6a4a3a');
  g.addColorStop(1, sunSide > 0 ? lit : dark);
  body();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  // the leaf scars: rings curving round the trunk (bowed down towards us), each with a lit lip and a shade under it
  for (let i = 1; i < 30; i++) {
    const u = i / 30;
    const [x, y] = pt(u);
    const hw = half(u);
    ctx.strokeStyle = rgba('#24161a', 0.55);
    ctx.lineWidth = 1.6 - u * 0.6;
    ctx.beginPath();
    ctx.ellipse(x, y, hw * 1.02, hw * 0.32, 0, 0.05, Math.PI - 0.05);
    ctx.stroke();
    ctx.strokeStyle = rgba('#e8b080', 0.32);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x, y - 1.6, hw * 1.02, hw * 0.32, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // fibre: fine vertical strands
  for (let k = 0; k < 14; k++) {
    const f = (k / 13 - 0.5) * 1.7;
    ctx.strokeStyle = rgba(k % 2 ? '#2a1a1a' : '#c89a70', 0.16);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i <= n; i += 2) {
      const u = i / n;
      const [x, y] = pt(u);
      if (i) ctx.lineTo(x + f * half(u) * 0.55, y);
      else ctx.moveTo(x + f * half(u) * 0.55, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // the sun's rim down its lit edge, and the ink outline
  const rim = sunSide > 0 ? Rr : L;
  ctx.strokeStyle = rgba('#ffd890', 0.85);
  ctx.lineWidth = 2;
  ctx.beginPath();
  rim.forEach(([x, y], i) => (i ? ctx.lineTo(x - sunSide * 1.5, y) : ctx.moveTo(x - sunSide * 1.5, y)));
  ctx.stroke();
  body();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.stroke();
}

function palms(ctx: Ctx): void {
  // left: rooted in the sand bottom left, leaning out and up past the frame's top
  groundShadow(ctx, 70, 298, 40, 7, 0.4, '#4a2a2a');
  trunk(ctx, 46, 310, 96, -20, -30, 13, 1);
  // right: from the right edge, leaning in
  groundShadow(ctx, 500, 294, 38, 7, 0.4, '#4a2a2a');
  trunk(ctx, 512, 310, 468, -20, 26, 12, 1);
  // coconuts in the crowns
  for (const [x, y] of [[96, 12], [104, 18], [466, 14], [458, 20]] as const) {
    ctx.fillStyle = '#5a3a20';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#e8a860', 0.6);
    ctx.beginPath();
    ctx.arc(x + 2, y - 2, 3, 0, TAU);
    ctx.fill();
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  sea(ctx, r);
  beach(ctx, r);
  palms(ctx);
}

// ——— the live parts ———

/** A palm frond from its crown at (x, y), along `ang`, `len` long: a midrib arching down and leaflets combed off it,
 *  backlit: dark green, gold along its upper edge. */
function frond(ctx: Ctx, x: number, y: number, ang: number, len: number, droop: number): void {
  const n = 16;
  const pt = (u: number) => {
    const a = ang + droop * u * u;
    return [x + Math.cos(ang) * len * u + Math.cos(a) * 0 , y + Math.sin(ang) * len * u + droop * len * u * u * 0.5] as const;
  };
  ctx.strokeStyle = '#2a3a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const [px, py] = pt(i / n);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const [px, py] = pt(u);
    const ll = len * 0.32 * Math.sin(u * Math.PI * 0.9 + 0.2);
    for (const s of [-1, 1]) {
      const a = ang + s * 1.1 + 0.5;
      const ex = px + Math.cos(a) * ll;
      const ey = py + Math.sin(a) * ll + ll * 0.4;
      ctx.strokeStyle = s < 0 ? '#3a5a2a' : '#22341a';
      ctx.lineWidth = 2.4 - u;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo((px + ex) / 2, Math.min(py, ey) - 3, ex, ey);
      ctx.stroke();
      if (s < 0) {
        ctx.strokeStyle = rgba('#ffc870', 0.55);
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }
  }
}

function crowns(ctx: Ctx, t: number): void {
  for (const [cx, cy, side] of [[98, 8, 1], [462, 8, -1]] as const) {
    for (let k = 0; k < 7; k++) {
      const base = side > 0 ? -0.3 + k * 0.55 : Math.PI + 0.3 - k * 0.55;
      const sway = Math.sin(t * w(1.2) + k * 0.9) * 0.05 + (side > 0 ? 0.02 : -0.02) * Math.sin(t * w(2.1) + k);
      frond(ctx, cx, cy, base + sway, 80 + (k % 3) * 14, 0.8);
    }
  }
}

/** Where the hammock's bed is at t: its sag (deeper under Bob's weight, snapping up when he's flung off, bouncing as
 *  he lands) and its sway. */
function hamAt(t: number): { sag: number; sway: number } {
  let sag = HAM.sag;
  // flung off: it snaps up and wobbles
  const off = t > B.bang && t < B.land;
  if (off) {
    const k = t - B.bang;
    sag -= 22 * Math.exp(-k * 3) * Math.cos(k * 18) + 14 * sstep(0, 0.15, k);
  }
  if (t >= B.land) {
    const k = t - B.land;
    sag += 18 * Math.exp(-k * 3.2) * Math.cos(k * 14);
  }
  const sway = Math.sin(t * w(1)) * 4;
  return { sag, sway };
}

/** Bob's lift above his rest in the hammock at t, and his wobble. */
function philAt(t: number): { lift: number; tilt: number; hot: boolean; breathe: number } {
  let lift = 0;
  let tilt = 0;
  const hot = t > B.bang - 0.02 && t < B.settle;
  if (t > B.bang && t < B.land) {
    const u = (t - B.bang) / (B.land - B.bang);
    lift = 4 * u * (1 - u) * 122;
    tilt = Math.sin(u * TAU * 1.5) * 0.12;
  }
  const h = hamAt(t);
  if (t >= B.land) lift = -(h.sag - HAM.sag) * 0.9;
  const breathe = t < B.bang || t > B.sleep ? Math.sin(t * w(1.5)) : 0;
  return { lift, tilt, hot, breathe };
}

/** How much Bob's weight is in the hammock: all of it but for his flight. */
function inHammock(t: number): number {
  return 1 - sstep(B.bang, B.bang + 0.12, t) + sstep(B.land - 0.1, B.land, t);
}

/** The hammock's back half (the bed behind Bob's sole) or its front lip (over it), between its ropes. */
function hammock(ctx: Ctx, t: number, front: boolean): void {
  const h = hamAt(t);
  const mid = (HAM.x0 + HAM.x1) / 2 + h.sway;
  const press = 9 * Math.min(1, inHammock(t));
  const bed = (u: number, dy: number) => {
    const x = lerp(HAM.x0 + 30, HAM.x1 - 30, u) + Math.sin(u * Math.PI) * h.sway;
    const dip = press * Math.exp(-(((u - 0.5) / 0.14) ** 2));
    const y = lerp(HAM.y0 + 10, HAM.y1 + 10, u) + Math.sin(u * Math.PI) * (h.sag - (HAM.y0 + HAM.y1) / 2 - 10) + dy * Math.sin(u * Math.PI) + dip;
    return [x, y] as const;
  };
  if (!front) {
    // the ropes from the trunks to the spreader bars
    ctx.strokeStyle = '#e8d8b0';
    ctx.lineWidth = 1;
    for (const [tx, ty, bx] of [[HAM.x0, HAM.y0, HAM.x0 + 30], [HAM.x1, HAM.y1, HAM.x1 - 30]] as const) {
      for (let k = -3; k <= 3; k++) {
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(bx, ty + 10 + k * 2.4);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a5a30';
      ctx.fillRect(bx - 1.5, ty + 1, 3, 18);
      ctx.fillStyle = '#e8d8b0';
      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, TAU);
      ctx.fill();
    }
    // the bed's far edge and its inside, in the stripes' shade
    const stripes = ['#e8402a', '#f8c040', '#2aa8c8', '#f8f0e0', '#3ab86a'];
    const n = 20;
    for (let i = 0; i < n; i++) {
      const u0 = i / n;
      const u1 = (i + 1) / n;
      const [ax, ay] = bed(u0, -26);
      const [bx, by] = bed(u1, -26);
      const [cx, cy] = bed(u1, 8);
      const [dx, dy] = bed(u0, 8);
      ctx.fillStyle = mix(stripes[i % 5], '#3a2030', 0.45);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx, cy);
      ctx.lineTo(dx, dy);
      ctx.closePath();
      ctx.fill();
    }
    void mid;
    return;
  }
  // the front lip: the stripes running along the cloth, lit gold by the low sun, a fringe hanging off its edge
  const stripes = ['#e8402a', '#f8c040', '#2aa8c8', '#f8f0e0', '#3ab86a'];
  const n = 24;
  for (let s = 0; s < 5; s++) {
    ctx.fillStyle = stripes[s];
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = bed(i / n, 2 + s * 4.4);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    for (let i = n; i >= 0; i--) {
      const [x, y] = bed(i / n, 6.4 + s * 4.4);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  // its roundness: a shade along its lower edge, the sun along its top
  ctx.strokeStyle = rgba('#ffe0a0', 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const [x, y] = bed(i / n, 2);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.7;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const [x, y] = bed(i / n, 2);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  for (let i = n; i >= 0; i--) {
    const [x, y] = bed(i / n, 24.4);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  // the fringe
  ctx.strokeStyle = '#f8e8c0';
  ctx.lineWidth = 1;
  for (let i = 1; i < 30; i++) {
    const u = i / 30;
    const [x, y] = bed(u, 24.4);
    const sw = Math.sin(t * w(2) + i) * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + sw, y + 6);
    ctx.stroke();
  }
  // its shadow on the sand below
  void mid;
}

/** The fuse: from the firecracker off across the sand to the right, burnt behind the spark; the spark fizzing. */
function fusePath(u: number, cx: number, cy: number): [number, number] {
  const x = cx + 10 + u * 210;
  const y = cy + 4 + Math.sin(u * 7) * 8 + u * 14;
  return [x, y];
}

/** A firecracker lying in the sand at (x, y): a fat red paper tube with gold bands and a label, its fuse. */
function cracker(ctx: Ctx, x: number, y: number, burnt: number, fuseLen = 1): void {
  groundShadow(ctx, x + 6, y + 13, 46, 7, 0.45, '#5a2a2a');
  // the fuse, burnt up to `burnt`
  ctx.lineCap = 'round';
  for (const [a, b, col, lw] of [[0, burnt, '#3a3030', 1.8], [burnt, fuseLen, '#e8d8b0', 2.6]] as const) {
    if (b <= a) continue;
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) {
      const u = lerp(a, b, k / 20);
      const [px, py] = fusePath(u, x, y);
      if (k) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  // the tube: lying at a slant, its near end cap toward us
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.12);
  ctx.scale(1.35, 1.35);
  const g = ctx.createLinearGradient(0, -12, 0, 12);
  g.addColorStop(0, '#ff7a5a');
  g.addColorStop(0.35, '#e8241a');
  g.addColorStop(1, '#7a0a10');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-34, -11, 58, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#f0c040';
  ctx.fillRect(-28, -11, 4, 22);
  ctx.fillRect(14, -11, 4, 22);
  ctx.fillStyle = '#fff4d0';
  ctx.fillRect(-18, -6, 26, 10);
  ctx.fillStyle = '#c8241a';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOOM', -5, -0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-34, -11, 58, 22, 3);
  ctx.stroke();
  // its end cap
  ctx.fillStyle = '#a8140e';
  ctx.beginPath();
  ctx.ellipse(-34, 0, 4, 11, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.35);
  ctx.fillRect(-30, -8, 50, 2.5);
  ctx.restore();
}

/** The spark fizzing on the fuse: a bright head, sparks spitting off it, a curl of smoke behind. */
function spark(ctx: Ctx, x: number, y: number, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 24, '#ffb040', 0.8);
  glowFast(ctx, x, y, 7, '#fffbe8', 1);
  ctx.strokeStyle = rgba('#ffe080', 0.9);
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = hash(i + Math.floor(t * 20) * 13) * TAU;
    const l = 4 + hash(i * 7 + Math.floor(t * 20)) * 9;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l - 2);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const ph = ((t * 1.5 + i / 3) % 1);
    ctx.fillStyle = rgba('#c8c0c8', 0.35 * (1 - ph));
    ctx.beginPath();
    ctx.arc(x + ph * 8 + Math.sin(ph * 6 + i) * 3, y - 4 - ph * 22, 2 + ph * 5, 0, TAU);
    ctx.fill();
  }
}

/** The bang: a white-gold flash, a ball of smoke rolling up, BANG! lettered, shreds of red paper fluttering down. */
function bang(ctx: Ctx, t: number, front: boolean): void {
  const k = t - B.bang;
  if (k < 0 || k > 2.6) return;
  const x = CRACK.x - 6;
  const y = CRACK.y - 4;
  if (front) {
    bangFront(ctx, k, x, y);
    return;
  }
  // the flash
  const fl = 1 - sstep(0, 0.3, k);
  if (fl > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 110, '#ffd070', 0.95 * fl);
    glowFast(ctx, x, y, 34, '#ffffff', fl);
    ctx.restore();
  }
  // the smoke ball rolling up and spreading
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const d = 8 + k * 26;
    const rr = 12 + k * 18;
    const sx = x + Math.cos(a) * d + k * 10;
    const sy = y - 6 - k * 30 + Math.sin(a) * d * 0.5;
    const al = 0.75 * (1 - sstep(0.6, 2.4, k)) * sstep(0, 0.08, k);
    const g = ctx.createRadialGradient(sx - rr * 0.3, sy - rr * 0.3, rr * 0.1, sx, sy, rr);
    const hotK = 1 - sstep(0, 0.5, k);
    g.addColorStop(0, rgba(mix('#f8ecd8', '#ffd070', hotK), al));
    g.addColorStop(0.6, rgba(mix('#b8a0a0', '#f08a4a', hotK * 0.8), al * 0.8));
    g.addColorStop(1, rgba('#8a7080', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, rr, 0, TAU);
    ctx.fill();
  }
}

/** The bang's lettering and its shreds of paper, over everything. */
function bangFront(ctx: Ctx, k: number, x: number, y: number): void {
  // BANG!, popping big and fading
  const pk = sstep(0, 0.1, k) * (1 - sstep(0.7, 1.1, k));
  if (pk > 0) {
    ctx.save();
    ctx.translate(x - 84, y - 34);
    ctx.rotate(0.12);
    const s = 0.7 + 0.3 * sstep(0, 0.12, k);
    ctx.scale(s, s);
    ctx.globalAlpha = pk;
    ctx.font = 'bold 25px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#5a0a08';
    ctx.lineWidth = 6;
    ctx.strokeText('BANG!', 0, 0);
    ctx.fillStyle = '#ffd040';
    ctx.fillText('BANG!', 0, 0);
    ctx.restore();
  }
  // the shreds: red paper and gold flecks thrown up and fluttering down onto the sand
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (hash(i + 5) - 0.5) * 2.6;
    const v = 120 + hash(i + 9) * 120;
    const tt = Math.min(k, 2.4);
    const px = x + Math.cos(a) * v * Math.min(tt, 0.5) + Math.sin(tt * 5 + i) * 6 * tt;
    const fall = tt > 0.5 ? (tt - 0.5) * 40 : 0;
    const py = y + Math.sin(a) * v * Math.min(tt, 0.5) + 160 * Math.min(tt, 0.5) ** 2 + fall;
    if (py > 296) continue;
    const spin = tt * 9 + i;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(spin);
    ctx.scale(Math.cos(spin * 0.7), 1);
    ctx.fillStyle = i % 4 === 0 ? '#f0c040' : '#e8241a';
    ctx.globalAlpha = 1 - sstep(1.8, 2.5, k);
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
}

/** The crab, scuttling in sideways from the right pushing the next firecracker into place. */
function crab(ctx: Ctx, x: number, y: number, t: number): void {
  const step = Math.sin(t * w(40));
  groundShadow(ctx, x + 2, y + 6, 14, 3, 0.4, '#5a2a2a');
  // legs
  ctx.strokeStyle = '#c83a1a';
  ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const lx = x + s * (6 + k * 3);
      ctx.beginPath();
      ctx.moveTo(lx, y);
      ctx.lineTo(lx + s * 5, y - 3 + (k % 2 ? step : -step) * 1.5);
      ctx.lineTo(lx + s * 8, y + 5);
      ctx.stroke();
    }
  }
  // body
  const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 12);
  g.addColorStop(0, '#ff8a5a');
  g.addColorStop(1, '#b8281a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, 12, 7, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // claws reaching forward (left) to the cracker
  for (const dy of [-3, 3]) {
    ctx.fillStyle = '#e8482a';
    ctx.beginPath();
    ctx.ellipse(x - 16, y + dy - 2, 5, 3.5, -0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // eyes on stalks
  for (const dx of [-4, 3]) {
    ctx.strokeStyle = '#b8281a';
    ctx.beginPath();
    ctx.moveTo(x + dx, y - 5);
    ctx.lineTo(x + dx, y - 11);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + dx, y - 12, 2.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1010';
    ctx.beginPath();
    ctx.arc(x + dx - 0.6, y - 12, 1, 0, TAU);
    ctx.fill();
  }
}

/** The cracker just after it goes off: its tube split open at both ends into curled red petals, smoking, fading. */
function burst(ctx: Ctx, t: number): void {
  const k = t - B.bang;
  const a = 1 - sstep(1.2, B.crab0 - B.bang, k);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(CRACK.x - 4, CRACK.y + 2);
  ctx.rotate(-0.12);
  ctx.scale(1.35, 1.35);
  // the tube, still whole in the middle (its red paper, a gold band, its scorched label), blown ragged at both ends
  const rag = (sd: number) => {
    for (let i = 0; i <= 6; i++) {
      const yy = -11 + (i / 6) * 22;
      ctx.lineTo(sd * (25 + (i % 2 ? 7 : 0) + hash(i * 3 + sd) * 4), yy);
    }
  };
  const tube = () => {
    ctx.beginPath();
    ctx.moveTo(-25, 11);
    ctx.lineTo(-25, 11);
    for (let i = 6; i >= 0; i--) ctx.lineTo(-(25 + (i % 2 ? 7 : 0) + hash(i * 3 - 1) * 4), -11 + (i / 6) * 22);
    rag(1);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, -11, 0, 11);
  g.addColorStop(0, '#ff7a5a');
  g.addColorStop(0.35, '#e8241a');
  g.addColorStop(1, '#7a0a10');
  ctx.fillStyle = g;
  tube();
  ctx.fill();
  ctx.fillStyle = '#f0c040';
  ctx.fillRect(-20, -10, 4, 20);
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(-12, -6, 22, 10);
  // the scorch spreading in from its torn ends
  for (const sd of [-1, 1]) {
    const sg = ctx.createLinearGradient(sd * 34, 0, sd * 12, 0);
    sg.addColorStop(0, rgba('#1a0a08', 0.95));
    sg.addColorStop(1, rgba('#1a0a08', 0));
    ctx.fillStyle = sg;
    tube();
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  tube();
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.3);
  ctx.fillRect(-18, -8, 34, 2.2);
  // embers still glowing in the torn edges
  ctx.fillStyle = '#ffb040';
  for (let i = 0; i < 6; i++) {
    const sd = i % 2 ? 1 : -1;
    const on = Math.max(0, Math.sin(k * 14 + i * 2)) * (1 - sstep(0.4, 1.6, k));
    if (on <= 0) continue;
    ctx.globalAlpha = a * on;
    ctx.fillRect(sd * (27 + hash(i) * 6), -8 + hash(i + 4) * 16, 2, 2);
  }
  ctx.globalAlpha = a;
  ctx.restore();
  // a thin smoke curl off it
  for (let i = 0; i < 4; i++) {
    const ph = (k * 0.8 + i / 4) % 1;
    ctx.fillStyle = rgba('#d8c8c8', 0.4 * (1 - ph) * a);
    ctx.beginPath();
    ctx.arc(CRACK.x - 4 + Math.sin(ph * 5 + i) * 6, CRACK.y - 8 - ph * 40, 3 + ph * 7, 0, TAU);
    ctx.fill();
  }
}

/** The firecracker and its fuse through the loop: lit, burning down, gone with the bang; the next one pushed in by the
 *  crab, in place by the loop's end. */
function fuseAndCracker(ctx: Ctx, t: number): void {
  if (t < B.bang) {
    const burnt = sstep(B.fuse0, B.bang, t) ** 0.9;
    // (the spark runs from the fuse's far end to the cracker: `burnt` measured from the far end)
    const at = 1 - burnt;
    cracker(ctx, CRACK.x, CRACK.y, 0, at);
    // the burnt fuse behind the spark (from it out to the far end)
    ctx.strokeStyle = '#3a3030';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) {
      const [px, py] = fusePath(lerp(at, 1, k / 20), CRACK.x, CRACK.y);
      if (k) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
    if (t > B.fuse0) {
      const [sx, sy] = fusePath(at, CRACK.x, CRACK.y);
      spark(ctx, sx, sy, t);
    }
    return;
  }
  // after the bang: a scorch in the sand, the burst tube, the crab bringing the next one
  const sk = 1 - sstep(B.crab0, B.crab1, t);
  ctx.fillStyle = rgba('#2a1a14', 0.45 * sk);
  ctx.beginPath();
  ctx.ellipse(CRACK.x - 6, CRACK.y + 6, 36, 9, 0, 0, TAU);
  ctx.fill();
  if (t < B.crab0) burst(ctx, t);
  if (t > B.crab0) {
    const u = sstep(B.crab0, B.crab1, t);
    const off = (1 - u) * 300;
    cracker(ctx, CRACK.x + off, CRACK.y, 0, 1);
    // its job done, the crab scuttles back off to the right before the loop comes round
    const away = sstep(B.crab1 + 0.1, B.crabOff, t) * 260;
    if (away < 250) crab(ctx, CRACK.x + off + 46 + away, CRACK.y + 2 + away * 0.05, t);
  }
}

const GOLD: FootLight = {
  key: { from: [0.7, -0.5], lit: '#fff0d8', shade: '#8a5a80' },
  wash: '#fff4ec',
  bounce: { col: '#f0b070', a: 0.3 },
  rims: [
    { from: [0.8, -0.4], col: '#ffd890', a: 1, w: 5 },
    { from: [-0.9, -0.2], col: '#c890d8', a: 0.6, w: 3 },
  ],
};
interface Parts {
  rest: LitFoot;
  hot: LitFoot;
  col: HTMLCanvasElement;
  colHot: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest = legTop(yield* litFootSteps(FOOT.id, pose({ curl: 0.25, wiggle: [0.1, 0.05, -0.05, 0.1, 0] }), FOOT.w, { leg: 120, light: GOLD }));
  yield;
  const hot = legTop(yield* litFootSteps(FOOT.id, STANCES.thrown.pose, FOOT.w, { leg: 120, light: GOLD }));
  yield;
  // (round legs: the low sun on his right, the dusk's violet in the shade on his left, a gold rim)
  const shape = { key: 1, lit: '#fff0d0', litA: 0.26, shade: '#4a2448', shadeA: 0.42, rim: { col: '#ffd890', a: 0.5 }, dark: { col: '#5a3050', a: 0.3 }, calf: 0.14 } as const;
  const col = shapedLeg(rest, 300, shape);
  yield;
  return (partsC.v = { rest, hot, col, colHot: shapedLeg(hot, 300, shape) });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** Bob: in the hammock, breathing, flung, back. */
function phil(ctx: Ctx, P: Parts, t: number): void {
  const s = philAt(t);
  const f = s.hot ? P.hot : P.rest;
  const st = { tilt: s.tilt, sx: 1 + s.breathe * 0.012, sy: 1 - s.breathe * 0.012, lift: (s.lift * 220) / FOOT.w };
  drawLegColumn(ctx, f, s.hot ? P.colHot : P.col, st, FOOT.x, FOOT.y, FOOT.w, 300);
  drawLitFoot(ctx, f, st, FOOT.x, FOOT.y, FOOT.w);
}

/** Zzz drifting up off him while he sleeps. */
function zzz(ctx: Ctx, t: number): void {
  const asleep = (1 - sstep(B.bang - 0.3, B.bang, t)) + sstep(B.sleep, B.sleep + 0.5, t);
  if (asleep <= 0) return;
  ctx.save();
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const ph = ((t / LOOP) * 4 + i / 3) % 1;
    const x = FOOT.x + 60 + ph * 40 + Math.sin(ph * 6 + i) * 6;
    const y = FOOT.y - 120 - ph * 60;
    const s = 0.6 + ph * 0.8;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * Math.min(1, asleep);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = '#3a2a5a';
    ctx.lineWidth = 3;
    ctx.strokeText('Z', 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Z', 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/** The sun's glitter path breaking and re-forming on the lagoon. */
function glitter(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const z = hash(i + 1);
    const y = HOR + 3 + z * z * (SHORE - HOR - 6);
    const half = 6 + z * 40;
    const x = 384 + (hash(i + 2) - 0.5) * 2 * half;
    const on = Math.max(0, Math.sin(t * w(3 + (i % 4)) + i * 1.7));
    ctx.fillStyle = rgba('#fff4c8', 0.8 * on);
    ctx.fillRect(x - 2 - z * 3, y, 4 + z * 6, 1 + z);
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  glitter(ctx, t);
  // the hammock's shadow on the sand
  const h = hamAt(t);
  groundShadow(ctx, 300 + h.sway, 250, 150, 12, 0.3, '#5a3040');
  bang(ctx, t, false);
  fuseAndCracker(ctx, t);
  // Bob's shadow on the sand while he's up, small and faint the higher he goes
  const up = philAt(t).lift;
  if (up > 4) groundShadow(ctx, FOOT.x, 252, FOOT.w * 0.6 * (1 - up / 260), 6, 0.4 * (1 - up / 200), '#4a2030');
  hammock(ctx, t, false);
  hammock(ctx, t, true);
  // the cloth pressed under him: a soft dent's shade round his sole while he's in it
  const inIt = inHammock(t);
  if (inIt > 0) {
    const sh = ctx.createRadialGradient(FOOT.x, FOOT.y + 4, 4, FOOT.x, FOOT.y + 4, FOOT.w * 0.75);
    sh.addColorStop(0, rgba('#2a1020', 0.65 * Math.min(1, inIt)));
    sh.addColorStop(1, rgba('#2a1020', 0));
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(FOOT.x, FOOT.y + 4, FOOT.w * 0.75, 14, 0, 0, TAU);
    ctx.fill();
  }
  phil(ctx, P, t);
  bang(ctx, t, true);
  if (t > B.land && t < B.sleep + 0.3) {
    const a = sstep(B.land, B.land + 0.2, t) * (1 - sstep(B.sleep - 0.2, B.sleep + 0.3, t));
    ctx.save();
    ctx.globalAlpha = a;
    dizzy(ctx, FOOT.x, FOOT.y - FOOT.w * 1.05 + philAt(t).lift * -1, 34, 4, t * w(4));
    ctx.restore();
  }
  // speed lines under his sole on the way up
  const rise = sstep(B.bang, B.bang + 0.08, t) * (1 - sstep(B.bang + 0.3, B.top, t));
  if (rise > 0) {
    const ly = FOOT.y - philAt(t).lift;
    ctx.strokeStyle = rgba('#3a1420', 0.75 * rise);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const lx = FOOT.x + (i - 1.5) * FOOT.w * 0.28;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 10 + (i % 2) * 6);
      ctx.lineTo(lx, ly + 34 + (i % 2) * 10);
      ctx.stroke();
    }
  }
  zzz(ctx, t);
  crowns(ctx, t);
}

export const FIRECRACKER_CARD: CardSceneSpec = {
  id: 'firecracker',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 170, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#ffe8d0', 0.04, { warm: '#ffb070', cool: '#6a5ac8', a: 0.16 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#2a1020', 0.5),
};

registerCardScene(FIRECRACKER_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
