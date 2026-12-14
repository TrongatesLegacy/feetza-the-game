// Static Shock's card (Rare: a still and one idle beat; the Rare gate, SS1, the carpet). Down at foot height in a
// long hotel corridor, one-point: damask walls, numbered doors, brass sconces, the loud carpet, and at the far end the
// ice machine's blue glow. Three feet queue down the middle for ice; nearest us, Fireside Fay in her woolly socks has
// shuffled all the way along the carpet and stands beside a door, its brass knob a whisker from her. Every few
// seconds: SNAP, a white-blue spark jumps from the knob to her, and the zap leaps on down the queue, foot to foot, and
// they all jolt.
//
// Far to near: the corridor (ceiling, walls, doors, sconces, the carpet, the ice machine) and the queue (painted
// once); the queue and Fay (sprites that jolt). Live: the beat (the spark, the chain, the flash on the walls).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { bolt, strike } from '../../art/scene/fx';
import { RARE_BUDGET, flash, rareLive, spring } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The eye line, the vanishing point's x, the focal length, the camera's height and the corridor's half width and
 *  height (world units: a foot is about 34 across). */
const HY = 226;
const VX = 292;
const F = 300;
const CAM = 20;
const HW = 80;
const CEIL = 140;
/** World to picture. */
const px = (x: number, z: number) => VX + (x * F) / z;
const py = (y: number, z: number) => HY - ((y - CAM) * F) / z;
const sc = (z: number) => F / z;
/** The far end. */
const END = 720;
/** Fay, and the knob beside her (on the right wall's near door). */
const FAY = { id: 'fireside', x: 58, z: 104, w: 30 };
const KNOB = { z: 112, y: 44 };
/** The queue for ice, nearest first. */
const QUEUE = [
  { id: 'bob', x: -34, z: 132, w: 34 },
  { id: 'patty', x: 14, z: 176, w: 34 },
  { id: 'clara', x: -12, z: 236, w: 34 },
];
const ARC = { glow: '#7ab8ff', body: '#e0f0ff', core: '#ffffff' };

const at = (f: { x: number; z: number; w: number }) => ({ x: px(f.x, f.z), y: py(0, f.z), w: f.w * sc(f.z) });
const knob = () => ({ x: px(HW, KNOB.z) - 4, y: py(KNOB.y, KNOB.z) });

/** The corridor's warm light on a foot, a cool bounce off the ice machine's end. */
const HALL: FootLight = {
  key: { from: [-0.3, -0.8], lit: '#fff0d8', shade: '#7a6070' },
  wash: '#fff4ea',
  bounce: { col: '#a04060', a: 0.22, h: 0.3 },
  rims: [{ from: [0.2, -0.9], col: '#ffe0a8', a: 0.7, w: 1.6 }],
  fade: [270, 222],
};

// ——— the corridor ———

function quad(ctx: Ctx, pts: [number, number][], fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function corridor(ctx: Ctx, r: R): void {
  const Z0 = 60;
  // the ceiling: cream, lit pools under its downlights
  quad(ctx, [[px(-HW, Z0), py(CEIL, Z0)], [px(HW, Z0), py(CEIL, Z0)], [px(HW, END), py(CEIL, END)], [px(-HW, END), py(CEIL, END)]], '#d8c8b0');
  ctx.fillStyle = '#d8c8b0';
  ctx.fillRect(0, 0, W, py(CEIL, END));
  // coffered: a beam across at each bay, a cornice along each wall
  for (let z = 85; z < END; z += 55) {
    ctx.strokeStyle = rgba('#8a7050', 0.45);
    ctx.lineWidth = Math.max(0.6, 3 * sc(z) * 0.4);
    ctx.beginPath();
    ctx.moveTo(px(-HW, z), py(CEIL, z));
    ctx.lineTo(px(HW, z), py(CEIL, z));
    ctx.stroke();
  }
  for (const X of [-HW, HW]) {
    ctx.strokeStyle = '#f4e8d0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(px(X, Z0), py(CEIL, Z0));
    ctx.lineTo(px(X, END), py(CEIL, END));
    ctx.stroke();
    ctx.strokeStyle = rgba('#5a3a2a', 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (let z = 140; z < END; z += 110) {
    const x = px(0, z);
    const y = py(CEIL, z);
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.ellipse(x, y + 2 * sc(z), 10 * sc(z), 2.6 * sc(z), 0, 0, Math.PI * 2);
    ctx.fill();
    glowFast(ctx, x, y + 4 * sc(z), 12 * sc(z), '#ffe8b0', 0.3);
  }
  // the walls: damask in dull gold and plum, a dado rail, a dark skirting
  for (const side of [-1, 1]) {
    const X = side * HW;
    const wall: [number, number][] = [[px(X, Z0), py(CEIL, Z0)], [px(X, END), py(CEIL, END)], [px(X, END), py(0, END)], [px(X, Z0), py(0, Z0)]];
    const g = ctx.createLinearGradient(side < 0 ? 0 : W, 0, VX, 0);
    g.addColorStop(0, '#a88a5a');
    g.addColorStop(1, '#6a5038');
    quad(ctx, wall, g);
    // the wallpaper's stripes and its damask motifs
    for (let z = Z0; z < END; z *= 1.07) {
      const x = px(X, z);
      ctx.strokeStyle = rgba('#5a3a2a', 0.35);
      ctx.lineWidth = Math.max(0.5, 2 * sc(z));
      ctx.beginPath();
      ctx.moveTo(x, py(CEIL, z));
      ctx.lineTo(x, py(38, z));
      ctx.stroke();
      ctx.fillStyle = rgba('#e8c890', 0.35);
      for (const y of [60, 90, 120]) {
        ctx.beginPath();
        ctx.ellipse(px(X, z * 1.035), py(y, z), 3 * sc(z) * 0.5, 6 * sc(z), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // the dado: plum below the rail
    quad(ctx, [[px(X, Z0), py(38, Z0)], [px(X, END), py(38, END)], [px(X, END), py(0, END)], [px(X, Z0), py(0, Z0)]], '#5a2a3a');
    ctx.strokeStyle = '#c8a060';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(X, Z0), py(38, Z0));
    ctx.lineTo(px(X, END), py(38, END));
    ctx.stroke();
    quad(ctx, [[px(X, Z0), py(6, Z0)], [px(X, END), py(6, END)], [px(X, END), py(0, END)], [px(X, Z0), py(0, Z0)]], '#2a1418');
    // the doors: dark wood in lit frames, brass numbers and knobs; sconces between
    for (const [k, z] of [110, 260, 430, 620].entries()) {
      const z1 = z + 40;
      const fr: [number, number][] = [[px(X, z), py(96, z)], [px(X, z1), py(96, z1)], [px(X, z1), py(0, z1)], [px(X, z), py(0, z)]];
      quad(ctx, [[px(X, z - 4), py(100, z - 4)], [px(X, z1 + 4), py(100, z1 + 4)], [px(X, z1 + 4), py(0, z1 + 4)], [px(X, z - 4), py(0, z - 4)]], '#e8dcc0');
      const dg = ctx.createLinearGradient(px(X, z), 0, px(X, z1), 0);
      dg.addColorStop(0, '#5a3020');
      dg.addColorStop(1, '#3a1e14');
      quad(ctx, fr, dg);
      ctx.strokeStyle = rgba('#1a0a08', 0.8);
      ctx.lineWidth = Math.max(0.8, 1.6 * sc(z));
      ctx.beginPath();
      fr.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      // the panels
      ctx.strokeStyle = rgba('#8a5a3a', 0.6);
      for (const [y0, y1] of [[54, 88], [10, 46]]) {
        ctx.beginPath();
        ctx.moveTo(px(X, z + 8), py(y1, z + 8));
        ctx.lineTo(px(X, z1 - 8), py(y1, z1 - 8));
        ctx.lineTo(px(X, z1 - 8), py(y0, z1 - 8));
        ctx.lineTo(px(X, z + 8), py(y0, z + 8));
        ctx.closePath();
        ctx.stroke();
      }
      // the number plate
      ctx.fillStyle = '#e8c060';
      ctx.fillRect(px(X, z + 16) - 4 * sc(z + 16) * 0.3, py(80, z + 16), 8 * sc(z + 16) * 0.3, 6 * sc(z + 16));
      // the knob (the near right one is the one: drawn bigger, later)
      if (!(side > 0 && k === 0)) {
        glowFast(ctx, px(X, z + 4) - side * 2, py(KNOB.y, z + 4), 3 * sc(z), '#ffd890', 0.6);
        ctx.fillStyle = '#d8a840';
        ctx.beginPath();
        ctx.arc(px(X, z + 4) - side * 2 * sc(z), py(KNOB.y, z + 4), 2.6 * sc(z + 4), 0, Math.PI * 2);
        ctx.fill();
      }
      // a sconce on the wall beyond the door
      const sz = z1 + 40;
      if (sz < END) {
        const sx = px(X, sz);
        const sy = py(78, sz);
        lightPool(ctx, sx, sy, 34 * sc(sz), 50 * sc(sz), '#ffd890', 0.45, 'screen');
        ctx.fillStyle = '#fff0c8';
        ctx.beginPath();
        ctx.moveTo(sx - 5 * sc(sz) * 0.5, sy);
        ctx.lineTo(sx + 5 * sc(sz) * 0.5, sy);
        ctx.lineTo(sx + 3 * sc(sz) * 0.5, sy - 8 * sc(sz));
        ctx.lineTo(sx - 3 * sc(sz) * 0.5, sy - 8 * sc(sz));
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // the far end: the ice machine glowing blue under its sign
  const ex0 = px(-HW, END);
  const ex1 = px(HW, END);
  quad(ctx, [[ex0, py(CEIL, END)], [ex1, py(CEIL, END)], [ex1, py(0, END)], [ex0, py(0, END)]], '#4a5a7a');
  const mx = px(0, END);
  solid(ctx, (p) => p.rect(mx - 10, py(64, END), 20, (64 * F) / END), { x: mx - 10, y: py(64, END), w: 20, h: (64 * F) / END }, 'chrome', '#9ab0d0', { line: 1 });
  glowFast(ctx, mx, py(40, END), 40, '#7ac8ff', 0.6);
  ctx.fillStyle = '#c8f0ff';
  ctx.font = 'bold 8px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ICE', mx, py(80, END));
  ctx.textAlign = 'start';
  glowFast(ctx, mx, py(82, END), 14, '#7ac8ff', 0.6);
  // the carpet: a loud hotel pattern, wine red with gold diamonds and a border, a runner of light down its middle
  const fl: [number, number][] = [[px(-HW, Z0), py(0, Z0)], [px(HW, Z0), py(0, Z0)], [px(HW, END), py(0, END)], [px(-HW, END), py(0, END)]];
  ctx.save();
  ctx.beginPath();
  fl.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  const cg = ctx.createLinearGradient(0, py(0, END), 0, H);
  cg.addColorStop(0, '#3a1420');
  cg.addColorStop(1, '#6a1e2a');
  ctx.fillStyle = cg;
  ctx.fillRect(0, py(0, END), W, H);
  for (let z = Z0; z < END; z *= 1.08) {
    for (let x = -HW + 10; x < HW; x += 20) {
      const s = sc(z);
      const cx = px(x, z);
      const cy = py(0, z);
      ctx.fillStyle = rgba('#d8a040', 0.55);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 1.2 * s * 0.25);
      ctx.lineTo(cx + 4 * s * 0.25, cy);
      ctx.lineTo(cx, cy + 1.2 * s * 0.25);
      ctx.lineTo(cx - 4 * s * 0.25, cy);
      ctx.fill();
    }
  }
  for (const X of [-HW + 8, HW - 8]) {
    ctx.strokeStyle = rgba('#d8a040', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(X, Z0), py(0, Z0));
    ctx.lineTo(px(X, END), py(0, END));
    ctx.stroke();
  }
  lightPool(ctx, VX, H, 160, 60, '#ffb890', 0.2, 'screen');
  ctx.restore();
  void r;
}

/** The near door's brass knob beside Fay, big and polished. */
function bigKnob(ctx: Ctx): void {
  const k = knob();
  const s = sc(KNOB.z) * 1.6;
  solid(ctx, (p) => p.ellipse(k.x + 2, k.y, 2.4 * s, 4.4 * s, 0, 0, Math.PI * 2), { x: k.x, y: k.y - 4.4 * s, w: 5 * s, h: 8.8 * s }, 'chrome', '#c89a40', { line: 1.4 });
  solid(ctx, (p) => p.arc(k.x - 2, k.y, 3.6 * s, 0, Math.PI * 2), { x: k.x - 2 - 3.6 * s, y: k.y - 3.6 * s, w: 7.2 * s, h: 7.2 * s }, 'chrome', '#e8c060', { line: 1.6 });
  glowFast(ctx, k.x - 4, k.y - 4, 2 * s, '#ffffff', 0.9);
}

function foot(ctx: Ctx, f: { id: string; x: number; z: number; w: number }, stance: keyof typeof STANCES): void {
  const a = at(f);
  groundShadow(ctx, a.x, a.y, a.w * 0.45, a.w * 0.06, 0.5, '#1a0a10');
  const lf = litFoot(f.id, STANCES[stance].pose, a.w, { leg: 50, light: HALL });
  drawLitFoot(ctx, lf, { tilt: 0, sx: 1, sy: 1, lift: 0 }, a.x, a.y, a.w);
}

function scene(ctx: Ctx, r: R): void {
  corridor(ctx, r);
  bigKnob(ctx);
}

function queue(ctx: Ctx): void {
  for (const f of [...QUEUE].reverse()) foot(ctx, f, 'rest');
}

const box = (fs: { x: number; z: number; w: number }[]) => {
  let x0 = W;
  let x1 = 0;
  let y0 = H;
  let y1 = 0;
  for (const f of fs) {
    const a = at(f);
    x0 = Math.min(x0, a.x - a.w * 0.75);
    x1 = Math.max(x1, a.x + a.w * 0.75);
    y0 = Math.min(y0, a.y - a.w * 1.5);
    y1 = Math.max(y1, a.y + a.w * 0.12);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

export const SHOCK_CARD: CardSceneSpec = {
  id: 'shock',
  frame: 'window',
  motion: 'idle',
  focus: { x: 360, y: 190, r: 110 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'corridor', draw: (ctx, r) => scene(ctx, r) },
    { id: 'queue', motion: 'sprite', box: box(QUEUE), draw: (ctx) => queue(ctx) },
    { id: 'fay', motion: 'sprite', box: box([FAY]), draw: (ctx) => foot(ctx, FAY, 'sneak') },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.04, { warm: '#ffc890', cool: '#6a80c0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#100810', 0.6),
};

/** A tiny seeded random for the live bolts: a new shape each frame of the zap, the same every loop. */
const lcg = (seed: number): R => {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

registerCardScene(
  SHOCK_CARD,
  rareLive({
    loop: 5,
    at: 2.8,
    dur: 1.3,
    sprites: { queue: 1, fay: 1 },
    setup(k) {
      const q = k.sprite('queue');
      const fay = k.sprite('fay');
      const fa = at(FAY);
      fay.pivot = [fa.x, fa.y];
      q.pivot = [VX, at(QUEUE[0]).y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // SNAP at 0.12: Fay jolts; the chain reaches the queue a beat after
          fay.y = -10 * spring(Math.max(0, (u - 0.12) / 0.88), 3, 0.03);
          fay.rotation = 0.06 * spring(Math.max(0, (u - 0.12) / 0.88), 4, 0.03);
          q.y = -6 * spring(Math.max(0, (u - 0.22) / 0.78), 3, 0.03);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          const kb = knob();
          // the knob crackles, then the spark jumps
          if (u < 0.12) {
            glowFast(ctx, kb.x - 4, kb.y, 10 + u * 80, ARC.glow, Math.min(1, u / 0.05) * (0.5 + u * 3));
            return;
          }
          const rr = lcg(1 + Math.floor(u * 30));
          const v = (u - 0.12) / 0.88;
          const f = flash(v, 0.5);
          // the flash on the corridor
          if (f > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.fillStyle = rgba('#a8d0ff', 0.35 * f);
            ctx.fillRect(0, 0, W, H);
            ctx.restore();
          }
          const fa2 = at(FAY);
          const touch: [number, number] = [fa2.x + fa2.w * 0.3, fa2.y - fa2.w * 0.55 + fay.y];
          const a = Math.max(0, 1 - Math.max(0, v - 0.4) / 0.6);
          if (a <= 0) return;
          ctx.save();
          ctx.globalAlpha = a;
          bolt(ctx, rr, kb.x - 4, kb.y, touch[0], touch[1], { w: 4, col: ARC, forks: 2, live: true });
          strike(ctx, rr, kb.x - 4, kb.y, 16, ARC);
          // on down the queue, foot to foot
          let from: [number, number] = [fa2.x - fa2.w * 0.2, fa2.y - fa2.w * 0.7 + fay.y];
          for (const [i, qf] of QUEUE.entries()) {
            if (v < 0.08 + i * 0.07) break;
            const b = at(qf);
            const to: [number, number] = [b.x, b.y - b.w * 0.6 + q.y];
            bolt(ctx, rr, from[0], from[1], to[0], to[1], { w: 3 - i * 0.6, col: ARC, forks: 1, live: true });
            strike(ctx, rr, to[0], to[1], 10 - i * 2, ARC);
            from = to;
          }
          ctx.restore();
        },
      };
    },
  }),
);
