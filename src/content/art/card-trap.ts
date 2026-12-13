// Mousetraps' card (Epic: a window, always moving): the mouse hole (the Epic gate, MT1). We look out from inside a
// mouse hole in the skirting of a farmhouse kitchen at night, through its ragged arched mouth: the floorboards run
// away in the moonlight from the window, a pizza sits on them, and in front of it a mousetrap is set, baited with
// cheese. Clumsy Clara's giant foot creeps in on tiptoe from the right, after the pizza, steps on the trap: SNAP, the
// bar slams down on her toes; she leaps and hops off out of sight shaking them. In the warm lamplight of the hole
// three cartoon mice duck, jump and cheer, then two scurry out, haul the bar back, set the trap again and scurry home.
// Around the hole's mouth: its gnawed plaster edge, warm inside, a thimble lamp; outside: the
// boards' gaps and grain, crumbs, the window's light lying on the floor in panes, the kitchen's dark beyond.
//
// Far to near: the kitchen's dark, the floor and the moonlight, the pizza, the hole's mouth and its inside; live: the
// trap, Clara, the mice, the lamp's flicker, motes in the moonbeam.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaOnTable } from './cardBits';

const C = cardCache('trap');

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
const INK = '#1a1010';

/** The floor's horizon (the skirting's foot across the room) and its vanishing point. */
const HZ = 92;
const VX = 250;
/** The hole's mouth: an arch over the card (what's outside it is clipped to it). */
const MOUTH = { x0: 58, x1: 502, top: 22, foot: 300 };
function mouthPath(): Path2D {
  const p = new Path2D();
  const { x0, x1, top, foot } = MOUTH;
  const cx = (x0 + x1) / 2;
  p.moveTo(x0, foot);
  p.lineTo(x0 + 4, 150);
  p.bezierCurveTo(x0 + 6, 60, cx - 150, top, cx, top);
  p.bezierCurveTo(cx + 150, top, x1 - 6, 60, x1 - 4, 150);
  p.lineTo(x1, foot);
  p.closePath();
  return p;
}
/** The trap on the boards: its base's middle, its width; the hinge line; the bait plate. */
const TRAP = { x: 282, y: 240, w: 184, d: 60 };
/** Clara: where she stops on the trap (her sole), how wide. */
const FOOT = { x: 312, y: 262, w: 138 };
/** The pizza beyond the trap. */
const PIZZA = { x: 160, y: 196, w: 150 };

/** The beats (seconds). */
const T = { creep1: 2.6, snap: 2.85, gone: 5.0, cheer0: 3.3, cheer1: 5.2, out0: 5.1, set: 6.2, home: 7.3 } as const;
/** The still: the instant of the snap, the bar on her toes, Clara flinching, the mice ducking. */
const STILL_T = 2.93;

// ——— the still world ———

/** Outside the hole: the kitchen's dark, its cabinets' kickboards and a chair's legs far off, the boards running at
 *  us in perspective with their gaps and grain, the window's moonlight lying on them in panes, crumbs. */
function kitchen(ctx: Ctx, r: R): void {
  // the far wall's foot: dark, a skirting, cabinet doors' bottoms
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#0c1020');
  g.addColorStop(1, '#1a2034');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ);
  surface(ctx, r, { x: 0, y: 0, w: W, h: HZ }, '#141a2c', { over: true, vary: 0.3, mottle: 0.3, strokes: 0.2, seed: 2 });
  for (let i = 0; i < 4; i++) {
    const x = 300 + i * 70;
    ctx.fillStyle = '#20283e';
    ctx.fillRect(x, 10, 62, HZ - 22);
    ctx.strokeStyle = rgba('#5a6a9a', 0.35);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 5, 16, 52, HZ - 34);
    ctx.fillStyle = rgba('#a8b8e0', 0.5);
    ctx.fillRect(x + 28, 40, 6, 2);
  }
  ctx.fillStyle = '#0a0c16';
  ctx.fillRect(0, HZ - 12, W, 12);
  ctx.fillStyle = rgba('#7a8ac0', 0.25);
  ctx.fillRect(0, HZ - 12, W, 1.2);
  // a chair's legs and rungs, far left, in silhouette
  ctx.strokeStyle = '#06080e';
  ctx.lineWidth = 5;
  for (const x of [96, 150]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 3, HZ + 6);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(98, 56);
  ctx.lineTo(151, 56);
  ctx.stroke();
  // the boards: running towards us from the vanishing point, each a shade apart, gaps between
  const gap = (u: number, y: number) => VX + u * (y - HZ + 200) * 1.1;
  ctx.fillStyle = '#3a3448';
  ctx.fillRect(0, HZ, W, H - HZ);
  for (let i = -18; i <= 18; i++) {
    const u0 = i * 0.09;
    const u1 = (i + 1) * 0.09;
    const col = shade('#4a4058', (hash(i + 30) - 0.5) * 0.25);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(gap(u0, HZ), HZ);
    ctx.lineTo(gap(u1, HZ), HZ);
    ctx.lineTo(gap(u1, H), H);
    ctx.lineTo(gap(u0, H), H);
    ctx.closePath();
    ctx.fill();
  }
  const floor = new Path2D();
  floor.rect(0, HZ, W, H - HZ);
  texture(ctx, 'wood', floor, { x: 0, y: HZ, w: W, h: H - HZ }, { scale: 80, rot: Math.PI / 2, alpha: 0.45 });
  for (let i = -18; i <= 19; i++) {
    const u = i * 0.09;
    ctx.strokeStyle = rgba('#0a0810', 0.8);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(gap(u, HZ), HZ);
    ctx.lineTo(gap(u, H), H);
    ctx.stroke();
  }
  // board ends: a staggered joint here and there, nail heads
  for (let i = 0; i < 26; i++) {
    const u = (Math.floor(r() * 36) - 18) * 0.09;
    const y = HZ + 8 + r() ** 0.8 * (H - HZ - 10);
    ctx.strokeStyle = rgba('#0a0810', 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gap(u, y), y);
    ctx.lineTo(gap(u + 0.09, y), y);
    ctx.stroke();
    ctx.fillStyle = rgba('#a8b0d0', 0.5);
    ctx.fillRect(gap(u + 0.03, y + 3), y + 3, 1.5, 1.2);
  }
  // the moonlight from the window (off to the left, behind us) lying on the boards in four panes
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const panes: [number, number][][] = [];
  for (let a = 0; a < 2; a++) {
    for (let b = 0; b < 2; b++) {
      const x0 = 150 + a * 92 + b * 20;
      const y0 = 150 + b * 56;
      panes.push([[x0, y0], [x0 + 82, y0], [x0 + 104, y0 + 50], [x0 + 18, y0 + 50]]);
    }
  }
  ctx.filter = 'blur(1.2px)';
  for (const p of panes) {
    ctx.fillStyle = rgba('#6a88d8', 0.32);
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }
  ctx.filter = 'none';
  ctx.restore();
  glowAt(ctx, 270, 200, 170, '#4a68c0', 0.25, 0.5);
  // crumbs scattered on the boards
  for (let i = 0; i < 40; i++) {
    const x = 120 + r() * 340;
    const y = HZ + 30 + r() * (H - HZ - 30);
    const s = 0.8 + r() * 1.6 * ((y - HZ) / (H - HZ));
    ctx.fillStyle = rgba(r() < 0.5 ? '#e8c890' : '#c88850', 0.8);
    ctx.fillRect(x, y, s * 1.4, s);
  }
}

/** The mouse hole's inside, round its mouth: the gnawed plaster edge, warm in the hole's lamplight; the hole's floor
 *  of packed dust and a thimble lamp. Clipped round the mouth. */
function hole(ctx: Ctx, r: R): void {
  const m = mouthPath();
  ctx.save();
  const all = new Path2D();
  all.rect(0, 0, W, H);
  all.addPath(m);
  ctx.clip(all, 'evenodd');
  const g = ctx.createRadialGradient(80, 270, 10, 120, 240, 420);
  g.addColorStop(0, '#a8642e');
  g.addColorStop(0.4, '#5a3020');
  g.addColorStop(1, '#1e1010');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#4a2a1a', { over: true, vary: 0.5, mottle: 0.5, strokes: 0.5, seed: 9 });
  texture(ctx, 'stone', (c) => c.fillRect(0, 0, W, H), { x: 0, y: 0, w: W, h: H }, { scale: 60, alpha: 0.4 });
  ctx.restore();
  // the hole's warm lamplight spilling out onto the boards just past the mouth's foot
  ctx.save();
  ctx.clip(m);
  glowAt(ctx, 80, 300, 230, '#ffa040', 0.55, 0.5);
  glowAt(ctx, 470, 300, 120, '#ffa850', 0.22, 0.5);
  // the mouth's depth: the plaster's thickness in shade just inside the lip
  ctx.lineWidth = 22;
  ctx.strokeStyle = rgba('#120808', 0.55);
  ctx.stroke(m);
  ctx.restore();
  // the gnawed edge: a ragged lit lip round the mouth (tooth marks), the plaster's depth
  ctx.save();
  ctx.strokeStyle = '#c8884a';
  ctx.lineWidth = 7;
  ctx.stroke(m);
  ctx.strokeStyle = rgba('#ffd090', 0.6);
  ctx.lineWidth = 2;
  ctx.stroke(m);
  // tooth marks gnawed into the lip: little dark bites along it
  for (let i = 0; i < 40; i++) {
    const u = i / 39;
    const { x0, x1, top } = MOUTH;
    const cx = (x0 + x1) / 2;
    const ang = Math.PI * (1 - u);
    const px = cx + Math.cos(ang) * (cx - x0);
    const py = 150 - Math.sin(ang) * (150 - top);
    ctx.fillStyle = rgba('#2a160e', 0.7);
    ctx.beginPath();
    ctx.arc(px + (hash(i) - 0.5) * 3, py, 1.6 + hash(i + 7) * 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = CARD_LINE;
  ctx.stroke(m);
  ctx.restore();
  // the hole's floor in front (the near corners): packed dust and a thimble
  ctx.fillStyle = '#3a2216';
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.quadraticCurveTo(40, 262, MOUTH.x0 + 8, 280);
  ctx.lineTo(MOUTH.x0 + 4, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  // the thimble lamp (lower left inside): a brass thimble with a stub of candle
  ctx.save();
  ctx.translate(30, 262);
  const tg = ctx.createLinearGradient(-10, 0, 10, 0);
  tg.addColorStop(0, '#6a4a1a');
  tg.addColorStop(0.4, '#f0c870');
  tg.addColorStop(1, '#7a5420');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(-8, -18);
  ctx.quadraticCurveTo(0, -22, 8, -18);
  ctx.lineTo(10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = rgba('#3a2a0a', 0.5);
    ctx.fillRect(-7 + (i % 4) * 4, -15 + Math.floor(i / 4) * 4, 1.4, 1.4);
  }
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(-3, -30, 6, 10);
  ctx.restore();
  glowAt(ctx, 30, 232, 90, '#ffb860', 0.45);
}

// ——— the live parts ———

/** Clara in two lights: the hole's warm lamp on her near side (it's behind us, low on the left) and the moon on her far
 *  side (a cool shade, a bright rim off the window), so she has a lit side, a shade side and an edge: a round foot, not
 *  a flat pale one. */
const CLARA_LIGHT: FootLight = {
  key: { from: [-0.8, 0.15], lit: '#fff0dc', shade: '#5a6098' },
  wash: '#f2f0fa',
  bounce: { col: '#ffb070', a: 0.28, h: 0.3 },
  rims: [
    { from: [0.85, -0.5], col: '#c8d8ff', a: 0.95, w: 4.5 },
    { from: [-0.9, 0.1], col: '#ffc888', a: 0.5, w: 2.5 },
  ],
};
/** Her leg: as long as her leap needs to stay out of the top of the card. */
const LEG_LEN = 340;
/** The far hop: once off the trap she hops back across the far boards from right to left, small, shaking her toes. */
const FAR = { y: 168, w: 84, x0: W + 50, x1: -70 } as const;

interface Parts {
  sneak: LitFoot;
  ouch: LitFoot;
  leg: HTMLCanvasElement;
  far: LitFoot;
  farLeg: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const sneak = legTop(yield* litFootSteps('clara', STANCES.sneak.pose, FOOT.w, { leg: 200, light: CLARA_LIGHT }));
  yield;
  const ouch = legTop(yield* litFootSteps('clara', STANCES.flinch.pose, FOOT.w, { leg: 200, light: CLARA_LIGHT }));
  yield;
  const shape = { key: -1, lit: '#ffe4c0', litA: 0.26, shade: '#283068', shadeA: 0.5, rim: { col: '#c8d8ff', a: 0.55 }, dark: { col: '#0a0c18', a: 0.45 } } as const;
  const leg = shapedLeg(sneak, LEG_LEN, shape);
  yield;
  const far = legTop(yield* litFootSteps('clara', STANCES.flinch.pose, FAR.w, { leg: 200, light: { ...CLARA_LIGHT, wash: '#c8d0ee' } }));
  yield;
  const farLeg = shapedLeg(far, 200, { ...shape, dark: { col: '#0a0c18', a: 0.6 } });
  return (partsC.v = { sneak, ouch, leg, far, farLeg });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The trap's bar: its turn about the hinge (0 set, lying back; π sprung, lying forward) at t, with the snap's bounce. */
function barAt(t: number): number {
  if (t < T.snap) return 0;
  // (sprung at the snap, bouncing on the toes; hauled back by the mice from `set` - 0.6)
  const k = t - T.snap;
  const sprung = Math.PI - Math.exp(-k * 14) * Math.cos(k * 40) * 0.25 * (k < 0.4 ? 1 : 0);
  const back = sstep(T.set - 0.7, T.set, t);
  return lerp(sprung, 0, back);
}

/** The trap: a pine base in perspective (grain, the maker's stamp, staples), the spring coiled at the hinge, the bait
 *  plate with its wedge of cheese, the bar (a wire loop) at its turn. */
function trap(ctx: Ctx, t: number, front: boolean): void {
  const { x, y, w: tw, d } = TRAP;
  const hop = t > T.snap && t < T.snap + 0.35 ? Math.sin(((t - T.snap) / 0.35) * Math.PI) * 10 : 0;
  ctx.save();
  ctx.translate(0, -hop);
  if (!front) {
    groundShadow(ctx, x + 4, y + d * 0.55 + hop, tw * 0.55, 6, 0.6, '#04040a');
    // the base: its top a parallelogram in perspective (lit from the far side by the moon, warm at the near edge from
    // the lamp), its front edge's thickness in shade, grain along it, staples, the maker's stamp
    const top = [[x - tw / 2 + 8, y - d / 2], [x + tw / 2 + 8, y - d / 2], [x + tw / 2, y + d / 2], [x - tw / 2, y + d / 2]] as const;
    const tg = ctx.createLinearGradient(0, y - d / 2, 0, y + d / 2);
    tg.addColorStop(0, '#e2c08a');
    tg.addColorStop(0.5, '#c89c62');
    tg.addColorStop(1, '#d8a060');
    ctx.fillStyle = tg;
    ctx.beginPath();
    top.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 13; i++) {
      ctx.strokeStyle = rgba(i % 3 ? '#8a5a2a' : '#6a3e18', i % 3 ? 0.3 : 0.45);
      ctx.lineWidth = i % 3 ? 0.7 : 1.1;
      const yy = y - d / 2 + 2 + i * (d / 13);
      ctx.beginPath();
      ctx.moveTo(x - tw / 2, yy + 1);
      ctx.bezierCurveTo(x - 30, yy + 3 + Math.sin(i) * 2, x + 26, yy - 2, x + tw / 2 + 8, yy + 1);
      ctx.stroke();
    }
    // a knot, the maker's stamp, the moon's sheen along the far half
    ctx.fillStyle = rgba('#6a3e18', 0.5);
    ctx.beginPath();
    ctx.ellipse(x - tw * 0.3, y + d * 0.18, 5, 2.4, 0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#7a2a18', 0.55);
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SNAPPER', x + tw * 0.24, y + d * 0.32);
    const sh = ctx.createLinearGradient(0, y - d / 2, 0, y);
    sh.addColorStop(0, rgba('#e8eeff', 0.35));
    sh.addColorStop(1, rgba('#e8eeff', 0));
    ctx.fillStyle = sh;
    ctx.fillRect(x - tw / 2, y - d / 2, tw + 10, d / 2);
    ctx.restore();
    const fe = ctx.createLinearGradient(0, y + d / 2, 0, y + d / 2 + 10);
    fe.addColorStop(0, '#8a5a30');
    fe.addColorStop(1, '#4a2e18');
    ctx.fillStyle = fe;
    ctx.fillRect(x - tw / 2, y + d / 2, tw, 10);
    ctx.fillStyle = rgba('#ffb060', 0.25);
    ctx.fillRect(x - tw / 2, y + d / 2, tw * 0.4, 10);
    ctx.strokeStyle = rgba(INK, 0.9);
    ctx.lineWidth = CARD_LINE * 0.8;
    ctx.beginPath();
    top.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.stroke();
    ctx.strokeRect(x - tw / 2, y + d / 2, tw, 10);
    ctx.strokeStyle = rgba('#e8eeff', 0.7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - tw / 2 + 8, y - d / 2 + 0.8);
    ctx.lineTo(x + tw / 2 + 8, y - d / 2 + 0.8);
    ctx.stroke();
    // the staples holding the bar's hinge, their glints
    for (const sx of [-50, -6, 40]) {
      ctx.strokeStyle = '#7a7e90';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + sx - 4, y + 2);
      ctx.lineTo(x + sx - 4, y - 2);
      ctx.lineTo(x + sx + 4, y - 2);
      ctx.lineTo(x + sx + 4, y + 2);
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.8);
      ctx.fillRect(x + sx - 1, y - 3, 2, 1);
    }
    // the catch: the long wire from the far end to the bait plate (set, it holds the bar back; sprung, it's flung aside)
    const sprung = t >= T.snap && t < T.set - 0.2;
    ctx.strokeStyle = '#c8ccd8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - tw * 0.42 + 6, y - d * 0.34);
    if (sprung) ctx.lineTo(x - tw * 0.42 - 16, y - d * 0.05);
    else ctx.lineTo(x + 14, y - 4);
    ctx.stroke();
    // the bait plate and its cheese (gone once sprung: knocked off)
    ctx.fillStyle = '#a8a8b8';
    ctx.fillRect(x + 12, y - 6, 22, 12);
    if (t < T.snap || t > T.set - 0.2) {
      ctx.fillStyle = '#ffd860';
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 2);
      ctx.lineTo(x + 34, y + 2);
      ctx.lineTo(x + 30, y - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8a830';
      ctx.beginPath();
      ctx.arc(x + 26, y - 3, 1.6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(INK, 0.8);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // the spring coiled at the hinge
    ctx.strokeStyle = '#d8d8e8';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(x - 22 + i * 4, y, 2.4, 4, 0, 0, TAU);
      ctx.stroke();
    }
  }
  // the bar: a wire loop from the hinge, at its turn (set: lying back over the far half; sprung: forward)
  const a = barAt(t);
  const isFront = Math.cos(a) < 0;
  if (isFront === front) {
    const L = 40;
    const ey = y - L * Math.sin(a) * 1.4 - (L * 0.45) * Math.cos(a);
    const bar = () => {
      ctx.beginPath();
      ctx.moveTo(x - 64, y);
      ctx.lineTo(x - 64 - 2 * Math.cos(a), ey);
      ctx.lineTo(x + 64 - 2 * Math.cos(a), ey);
      ctx.lineTo(x + 64, y);
    };
    ctx.lineJoin = 'round';
    // (its shadow on the base, its dark outline, the steel, the moon's glint along its top)
    if (!front) {
      ctx.save();
      ctx.translate(4, 4);
      ctx.strokeStyle = rgba('#2a1808', 0.45);
      ctx.lineWidth = 4;
      bar();
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = rgba(INK, 0.95);
    ctx.lineWidth = 5.4;
    bar();
    ctx.stroke();
    ctx.strokeStyle = '#a8aec4';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.save();
    ctx.translate(-0.6, -0.8);
    ctx.strokeStyle = rgba('#ffffff', 0.85);
    ctx.lineWidth = 1.2;
    bar();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Clara: creeping in on tiptoe, her toes onto the trap, the snap (a flinch, a leap, toes flung), hopping off. */
function footAt(t: number): { x: number; lift: number; tilt: number; ouch: boolean; sx: number; sy: number } | null {
  if (t < T.creep1) {
    const e = 1 - (1 - sat(t / T.creep1)) ** 2;
    const tip = Math.abs(Math.sin(t * w(2.6))) * 20 * (1 - e * 0.6);
    return { x: lerp(W + 60, FOOT.x, e), lift: tip, tilt: 0.12 + Math.sin(t * w(2.6)) * 0.08, ouch: false, sx: 1, sy: 1 + Math.abs(Math.sin(t * w(2.6))) * 0.04 };
  }
  if (t < T.snap) return { x: FOOT.x, lift: lerp(4, 0, sstep(T.creep1, T.snap, t)), tilt: 0.12, ouch: false, sx: 1, sy: 1 };
  const k0 = t - T.snap;
  if (t > T.gone) return null;
  // (caught a beat on the trap, the bar on her toes, toes flung; then the leap: straight up with a jolt, then hopping
  // off to the right and away)
  const k = Math.max(0, k0 - 0.14);
  const leap = Math.sin(sat(k / 0.5) * Math.PI) * 70;
  const off = sstep(0.45, T.gone - T.snap, k);
  const hops = Math.abs(Math.sin(k * 9)) * 26 * off;
  const jolt = Math.exp(-k * 6);
  return { x: FOOT.x + off * 330, lift: leap + hops, tilt: -0.2 * jolt + Math.sin(k * 18) * 0.12 * (1 - off * 0.5), ouch: true, sx: 1 - jolt * 0.05, sy: 1 + jolt * 0.08 };
}

function foot(ctx: Ctx, P: Parts, t: number): void {
  const h = footAt(t);
  if (!h) return;
  const img = h.ouch ? P.ouch : P.sneak;
  const st = { tilt: h.tilt, lift: h.lift * (220 / FOOT.w), sx: h.sx, sy: h.sy };
  groundShadow(ctx, h.x + 8, FOOT.y + 2, FOOT.w * 0.4 * sat(1 - h.lift / 140), 7, 0.85, '#020208');
  groundShadow(ctx, h.x + 2, FOOT.y, FOOT.w * 0.3 * sat(1 - h.lift / 60), 3.5, 0.9, '#020208');
  // (the lamp's warm pool on the boards round her toes, as she comes into it)
  if (h.x < W) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(h.x - 10, FOOT.y);
    ctx.scale(1, 0.32);
    glowFast(ctx, 0, 0, FOOT.w * 0.7, '#ffb060', 0.16 * sat(1 - h.lift / 90));
    ctx.restore();
  }
  drawLegColumn(ctx, img, P.leg, st, h.x, FOOT.y, FOOT.w, LEG_LEN);
  drawLitFoot(ctx, img, st, h.x, FOOT.y, FOOT.w);
}

/** Her hop home across the far boards (right to left, small, in the moonlight), shaking her toes, little stars round
 *  them: the loop's back half isn't the mice alone. */
function farHop(ctx: Ctx, P: Parts, t: number): void {
  const k = (t - (T.gone + 0.1)) / (LOOP - 0.25 - T.gone);
  if (k <= 0 || k >= 1) return;
  const x = lerp(FAR.x0, FAR.x1, k);
  const ph = k * 7 * Math.PI;
  const hop = Math.abs(Math.sin(ph));
  const land = Math.max(0, 1 - hop * 4);
  const st = { tilt: Math.sin(ph * 2) * 0.14, lift: (hop * 18 * 220) / FAR.w, sx: 1 + land * 0.08, sy: 1 - land * 0.1 };
  groundShadow(ctx, x + 3, FAR.y + 1, FAR.w * 0.42 * (1 - hop * 0.5), 4, 0.85, '#020208');
  drawLegColumn(ctx, P.far, P.farLeg, st, x, FAR.y, FAR.w, 200);
  drawLitFoot(ctx, P.far, st, x, FAR.y, FAR.w);
  // the stars round her sore toes
  const ty = FAR.y - hop * 18 - FAR.w * 0.32;
  for (let i = 0; i < 3; i++) {
    const a = t * w(3) + (i * TAU) / 3;
    const sx = x + Math.cos(a) * FAR.w * 0.42;
    const sy = ty + Math.sin(a) * 6;
    ctx.fillStyle = rgba('#ffe880', 0.85);
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const rr = j % 2 ? 1.6 : 4;
      const aa = (j / 10) * TAU + a;
      if (j) ctx.lineTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr);
      else ctx.moveTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }
}

/** The snap's burst on her toes: a white star, the word, little stars spinning off. */
function snapFx(ctx: Ctx, t: number): void {
  const k = t - T.snap;
  if (k < 0 || k > 0.7) return;
  const a = 1 - k / 0.7;
  const x = TRAP.x;
  const y = TRAP.y + 16 - k * 10;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 40, '#ffffff', 0.5 * a);
  ctx.restore();
  ctx.fillStyle = rgba('#fffbe8', a);
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 ? 6 : 16 + k * 26;
    const ang = (i / 16) * TAU;
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr * 0.8;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = rgba('#3a1010', a);
  ctx.strokeText('SNAP!', x + 70, y - 70 - k * 20);
  ctx.fillStyle = rgba('#ffe060', a);
  ctx.fillText('SNAP!', x + 70, y - 70 - k * 20);
}

/** A cartoon mouse at (x, y) (its feet), size s, facing f (1 right), its pose: 'sit' (watching), 'cheer' (up on its
 *  hind legs, arms up), 'run' (low, stretched), 'pull' (leaning back, arms out); `bob` its body's lift. Grey-brown fur
 *  lit warm from the lamp behind it, pink ears lit through, a long tail. */
function mouse(ctx: Ctx, x: number, y: number, s: number, f: number, pose: 'sit' | 'cheer' | 'run' | 'pull', ph: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * f, s);
  const up = pose === 'cheer' ? 1 : pose === 'sit' ? 0.5 : 0;
  const lean = pose === 'pull' ? -0.35 : pose === 'run' ? 0.5 : 0;
  // the tail
  ctx.strokeStyle = '#c88a80';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -6);
  ctx.bezierCurveTo(-26, -4 + Math.sin(ph) * 4, -30, -20, -40, -14 + Math.sin(ph + 1) * 5);
  ctx.stroke();
  ctx.rotate(lean);
  // the body: a pear, fur grey-brown, the lamp's warm rim on its back
  const bh = 18 + up * 8;
  // (flat fills, no gradient a frame: its fur, its lit back, its shade side)
  ctx.fillStyle = '#6a5a52';
  ctx.beginPath();
  ctx.ellipse(0, -bh * 0.5, 11 - up * 1.5, bh * 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#9a8a80';
  ctx.beginPath();
  ctx.ellipse(2, -bh * 0.62, 6.5 - up, bh * 0.36, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#2a201c', 0.45);
  ctx.beginPath();
  ctx.ellipse(-4, -bh * 0.35, 6, bh * 0.38, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -bh * 0.5, 11 - up * 1.5, bh * 0.55, 0, 0, TAU);
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb868', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -bh * 0.5, 10 - up * 1.5, bh * 0.5, 0, Math.PI * 0.75, Math.PI * 1.3);
  ctx.stroke();
  // belly
  ctx.fillStyle = rgba('#e8d8c8', 0.8);
  ctx.beginPath();
  ctx.ellipse(3, -bh * 0.42, 5, bh * 0.32, 0, 0, TAU);
  ctx.fill();
  // arms
  ctx.strokeStyle = '#5a4a44';
  ctx.lineWidth = 2.4;
  const ay = -bh * 0.7;
  const armA = pose === 'cheer' ? -1.9 + Math.sin(ph * 2) * 0.3 : pose === 'pull' ? 0.1 : 0.9;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 6, ay);
    ctx.lineTo(sd * 6 + Math.cos(armA * sd + (sd < 0 ? Math.PI : 0)) * 9 * -sd + sd * 2, ay + Math.sin(armA) * 9);
    ctx.stroke();
  }
  // the head: round, a pointed snout, big ears
  const hy = -bh - 6;
  ctx.fillStyle = '#7a6a60';
  ctx.beginPath();
  ctx.ellipse(2, hy, 9, 8, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, hy - 3);
  ctx.quadraticCurveTo(18, hy + 1, 9, hy + 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(2, hy, 9, 8, 0, 0, TAU);
  ctx.stroke();
  for (const ex of [-5, 6]) {
    ctx.fillStyle = '#6a5a52';
    ctx.beginPath();
    ctx.arc(ex, hy - 8, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f0a0a8';
    ctx.beginPath();
    ctx.arc(ex, hy - 8, 3.8, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.9);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ex, hy - 8, 6, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = '#1a1010';
  ctx.beginPath();
  ctx.arc(7, hy - 1, 1.6, 0, TAU);
  ctx.arc(16, hy + 1.5, 1.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(7.3, hy - 2, 0.8, 0.8);
  ctx.strokeStyle = rgba('#e8e0d8', 0.7);
  ctx.lineWidth = 0.5;
  for (const dy of [-1, 1.5]) {
    ctx.beginPath();
    ctx.moveTo(14, hy + 1.5);
    ctx.lineTo(24, hy + dy * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The mice: three in the hole's mouth watching (ducking at the snap), cheering, two scurrying out to haul the bar
 *  back and home again. */
function mice(ctx: Ctx, t: number): void {
  const cheer = t > T.cheer0 && t < T.cheer1;
  const duck = t > T.snap && t < T.snap + 0.5;
  // the one who stays: lower left of the mouth
  const hopA = cheer ? Math.abs(Math.sin(t * w(7))) * 12 : 0;
  mouse(ctx, 128, 290 - hopA - (duck ? -8 : 0), 1.9, 1, cheer ? 'cheer' : 'sit', t * w(6));
  // the two who go out: from the lower right of the mouth to the trap's bar ends and back
  for (let i = 0; i < 2; i++) {
    const hx = 396 + i * 46;
    const hy = 292 - i * 6;
    const tx = TRAP.x - 60 + i * 120;
    const ty = TRAP.y + 2;
    const go = sstep(T.out0 + i * 0.1, T.set - 0.7, t);
    const back = sstep(T.set + 0.1, T.home, t);
    const e = go * (1 - back);
    const x = lerp(hx, tx, e);
    const y = lerp(hy, ty, e);
    const s = lerp(1.8, 0.9, e);
    const moving = (go > 0 && go < 1) || (back > 0 && back < 1);
    const pulling = go >= 1 && back <= 0;
    // (facing the trap going out and pulling, home again on the way back: the same way at home at both ends of the loop)
    const facing = back > 0 && back < 1 ? 1 : -1;
    const hop = cheer && e === 0 ? Math.abs(Math.sin(t * w(7) + 1 + i)) * 10 : moving ? Math.abs(Math.sin(t * w(16) + i)) * 4 : 0;
    mouse(ctx, x, y - hop + (duck ? 8 : 0), s, facing, moving ? 'run' : pulling ? 'pull' : cheer ? 'cheer' : 'sit', t * w(6) + i);
  }
}

/** The lamp's flicker in the hole, motes in the moonlight outside. */
function airLight(ctx: Ctx, t: number): void {
  const fl = 0.8 + 0.2 * Math.sin(t * w(9)) * Math.sin(t * w(13));
  glowFast(ctx, 30, 228, 60 * fl, '#ffc070', 0.35 * fl);
  ctx.fillStyle = '#ffe8a0';
  ctx.beginPath();
  ctx.ellipse(30, 228, 2.4, 5 * fl, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 10; i++) {
    const x = 160 + hash(i) * 220 + Math.sin(t * w(0.4) + i) * 10;
    const ph = ((t * 5 + i * 12) % 40) / 40;
    const y = 120 + hash(i + 3) * 120 - ph * 40;
    // (each fades out at the top of its rise and in at its foot, so the wrap never shows)
    ctx.fillStyle = rgba('#c8d8ff', 0.4 * Math.sin(ph * Math.PI) * Math.max(0, Math.sin(t * w(0.6) + i)));
    ctx.fillRect(x, y, 1.2, 1.2);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  ctx.save();
  ctx.clip(mouthPath());
  airLight(ctx, t);
  farHop(ctx, P, t);
  trap(ctx, t, false);
  foot(ctx, P, t);
  trap(ctx, t, true);
  snapFx(ctx, t);
  ctx.restore();
  mice(ctx, t);
}

export const TRAP_CARD: CardSceneSpec = {
  id: 'trap',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 196, r: 100 },
  budget: 2.25 * 1048576,
  textures: ['wood', 'stone'],
  layers: [
    { id: 'kitchen', draw: (ctx, r) => {
      kitchen(ctx, r);
      groundShadow(ctx, PIZZA.x + 6, PIZZA.y + 14, PIZZA.w * 0.55, 10, 0.75, '#04040a');
      pizzaOnTable(ctx, 'pepperoni', PIZZA.x, PIZZA.y, PIZZA.w, 0.3);
      hole(ctx, r);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f0f0ff', 0.03, { warm: '#ffb868', cool: '#5a6ad0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.35, '#0a0608', 0.5),
};

registerCardScene(TRAP_CARD, (k) => {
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
