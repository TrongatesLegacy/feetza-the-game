// Stampede's card (Rare: a still and one idle beat; the Rare gate, SP1, the bulls). Looking straight down a narrow
// Spanish street from a balcony high on a whitewashed house, red geraniums on the rails below us, the morning sun
// slanting across: three great warm-brown bulls come charging up the cobbles towards us in a cloud of dust, horns
// first, and three feet leap aside for their lives, mid-air against the walls with their shadows flung on the
// cobbles under them. Every few seconds the herd surges: the bulls lunge on with a thunder of dust and the leapers
// kick higher.
//
// Far to near: the street and its walls, balconies and doors (painted once), the leapers (painted once), the herd (a
// sprite that lunges), our own balcony's rail and flowers along the bottom (painted once). Live: the beat (the dust).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The street's two kerbs: from the top of the picture (far) down to the bottom (under us), x at y. */
const kerbL = (y: number) => 196 - (y / H) * 110;
const kerbR = (y: number) => 364 + (y / H) * 110;
/** The bulls, far to near: their heads' place, their size. */
const BULLS = [
  { x: 300, y: 92, s: 50 },
  { x: 236, y: 132, s: 62 },
  { x: 290, y: 196, s: 84 },
];
/** The leapers: where they hang in the air and where their shadows fall on the cobbles. */
const LEAP = [
  { id: 'bob', x: 176, y: 178, w: 50, sx: 200, sy: 222, tilt: -0.1 },
  { id: 'clara', x: 398, y: 150, w: 46, sx: 380, sy: 190, tilt: 0.1 },
  { id: 'patty', x: 360, y: 56, w: 34, sx: 346, sy: 84, tilt: 0.08 },
];

/** The morning sun slanting in from the left over the roofs. */
const SUN: FootLight = {
  key: { from: [-0.8, -0.5], lit: '#fff4e0', shade: '#a898b0' },
  wash: '#fffaf2',
  bounce: { col: '#e8c8a0', a: 0.3, h: 0.35 },
  rims: [{ from: [-0.8, -0.4], col: '#ffffff', a: 0.6, w: 1.6 }],
};

// ——— the street ———

function street(ctx: Ctx, r: R): void {
  // the cobbles: a warm grey river of setts in perspective, smaller further off
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#9a8a78');
  g.addColorStop(1, '#b8a48c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; ) {
    const k = 0.45 + (y / H) * 0.7;
    const sh = 7 * k;
    const sw = 12 * k;
    const x0 = kerbL(y) - 10;
    const x1 = kerbR(y) + 10;
    for (let x = x0 + ((y / sh) % 2) * sw * 0.5; x < x1; x += sw) {
      ctx.fillStyle = mix('#8a7a6a', '#c8b8a0', r());
      ctx.beginPath();
      ctx.roundRect(x + 0.8, y + 0.8, sw - 1.6, sh - 1.6, 2 * k);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.18);
      ctx.fillRect(x + 1.5, y + 1, sw - 3, 1);
    }
    y += sh;
  }
  // the morning sun across the street: the left wall's shadow lying over its left side
  ctx.fillStyle = rgba('#3a3050', 0.32);
  ctx.beginPath();
  ctx.moveTo(kerbL(0), 0);
  ctx.lineTo(kerbL(0) + 60, 0);
  ctx.lineTo(kerbL(H) + 90, H);
  ctx.lineTo(kerbL(H), H);
  ctx.closePath();
  ctx.fill();
  // the walls: whitewash on both sides, rising up towards us (their tops out of the picture), doors and barred
  // windows, balconies with flowers, the right wall in sun and the left in shade
  for (const side of [-1, 1] as const) {
    const wall = (p: Path2D | CanvasRenderingContext2D) => {
      if (side < 0) {
        p.moveTo(0, 0);
        p.lineTo(kerbL(0), 0);
        p.lineTo(kerbL(H), H);
        p.lineTo(0, H);
      } else {
        p.moveTo(W, 0);
        p.lineTo(kerbR(0), 0);
        p.lineTo(kerbR(H), H);
        p.lineTo(W, H);
      }
      p.closePath();
    };
    const wp = new Path2D();
    wall(wp);
    const wg = ctx.createLinearGradient(side < 0 ? 0 : W, 0, side < 0 ? kerbL(H) : kerbR(H), 0);
    wg.addColorStop(0, side < 0 ? '#b8b4cc' : '#fffaf0');
    wg.addColorStop(1, side < 0 ? '#d0cce0' : '#f0e6d4');
    ctx.fillStyle = wg;
    ctx.fill(wp);
    ctx.strokeStyle = '#3a3040';
    ctx.lineWidth = CARD_LINE;
    ctx.stroke(wp);
    // the whitewash's thin patches and drips
    for (let i = 0; i < 30; i++) {
      const y = r() * H;
      const x = side < 0 ? r() * kerbL(y) : kerbR(y) + r() * (W - kerbR(y));
      ctx.fillStyle = rgba(side < 0 ? '#9a94b0' : '#e0d4bc', 0.25);
      ctx.beginPath();
      ctx.ellipse(x, y, 6 + r() * 12, 3 + r() * 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // its foot: a grey plinth along the kerb, the wall's own shade at the corner
    ctx.strokeStyle = rgba('#5a5060', 0.5);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side < 0 ? kerbL(0) - 3 : kerbR(0) + 3, 0);
    ctx.lineTo(side < 0 ? kerbL(H) - 3 : kerbR(H) + 3, H);
    ctx.stroke();
    // doors and windows down the wall, getting bigger nearer us
    for (let k = 0; k < 4; k++) {
      const y = 20 + k * 70 + k * k * 4;
      const sc = 0.5 + (y / H) * 0.6;
      const x = side < 0 ? kerbL(y) - 26 * sc : kerbR(y) + 26 * sc;
      // a green door or a barred window, set in the wall (seen from above: a dark band along the wall)
      ctx.fillStyle = k % 2 ? '#2a5a3a' : '#3a2a20';
      ctx.fillRect(x - 6 * sc, y, 12 * sc, 30 * sc);
      // a balcony jutting out: its iron rail and a pot of red geraniums
      if (k % 2 === 0) {
        const bx = side < 0 ? x + 4 * sc : x - 30 * sc;
        solid(ctx, (p) => p.rect(bx, y + 4, 26 * sc, 22 * sc), { x: bx, y: y + 4, w: 26 * sc, h: 22 * sc }, 'stone', '#e8e0d0', { line: 1.4 });
        ctx.strokeStyle = '#2a2a2a';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx, y + 4, 26 * sc, 22 * sc);
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = j % 2 ? '#d82a2a' : '#3a7a2a';
          ctx.beginPath();
          ctx.arc(bx + 4 * sc + (j * 4 * sc), y + 6 + (j % 3) * 5 * sc, 3.4 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  // the dust the herd throws up, low behind them, lit by the sun
  softly(ctx, { x: 120, y: 0, w: 330, h: 260 }, (s) => {
    for (let i = 0; i < 30; i++) {
      const y = r() * 240;
      s.fillStyle = rgba('#d8c0a0', 0.35);
      s.beginPath();
      s.arc(kerbL(y) + 20 + r() * (kerbR(y) - kerbL(y) - 40), y, 20 + r() * 26, 0, Math.PI * 2);
      s.fill();
    }
  }, 0.3);
}

/** A leaper: a foot flung up off the cobbles against the wall, toes splayed, its shadow left behind on the setts. */
function leapers(ctx: Ctx): void {
  for (const f of LEAP) {
    groundShadow(ctx, f.sx, f.sy, f.w * 0.5, f.w * 0.16, 0.45, '#2a2030');
    const lf = litFoot(f.id, STANCES.thrown.pose, f.w, { leg: 120, light: { ...SUN, shin: { col: '#8a7a9a', a: 0.45, to: 380 }, fade: [380, 300] } });
    drawLitFoot(ctx, lf, { tilt: f.tilt, sx: 1, sy: 1, lift: 0 }, f.x, f.y, f.w);
    // speed lines: it's going sideways fast
    ctx.strokeStyle = rgba('#ffffff', 0.7);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    const dir = f.x < 280 ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(f.x + dir * (f.w * 0.5 + 4), f.y - f.w * (0.5 + k * 0.25));
      ctx.lineTo(f.x + dir * (f.w * 0.5 + 18), f.y - f.w * (0.5 + k * 0.25));
      ctx.stroke();
    }
  }
}

// ——— the herd ———

/** A bull charging up the street at us, seen from above and in front: its broad back and shoulder hump, its head down
 *  with the horns sweeping out, a white nose, its legs driving under it, the sun across its back. */
function bull(ctx: Ctx, x: number, y: number, s: number): void {
  groundShadow(ctx, x + s * 0.3, y + s * 0.15, s * 0.7, s * 0.25, 0.5, '#2a2018');
  // the legs, a blur of driving hooves under it
  for (const [lx, ly] of [[-0.46, 0.08], [0.46, 0.08], [-0.4, -0.62], [0.4, -0.62]] as const) {
    ctx.strokeStyle = '#3a2014';
    ctx.lineWidth = s * 0.12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + lx * s, y + ly * s);
    ctx.lineTo(x + lx * s * 1.15, y + ly * s + s * 0.18);
    ctx.stroke();
    ctx.fillStyle = '#1a1010';
    ctx.beginPath();
    ctx.ellipse(x + lx * s * 1.15, y + ly * s + s * 0.2, s * 0.07, s * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // its back: a big warm-brown oval running away from us, the hump high at the shoulders
  const body = (p: Path2D | CanvasRenderingContext2D) => p.ellipse(x, y - s * 0.4, s * 0.54, s * 0.52, 0, 0, Math.PI * 2);
  solid(ctx, body, { x: x - s * 0.54, y: y - s * 0.92, w: s * 1.08, h: s * 1.04 }, 'fur', '#8a3a1c', { line: CARD_LINE * 1.1 });
  const bp = new Path2D();
  body(bp);
  ctx.save();
  ctx.clip(bp);
  const lg = ctx.createLinearGradient(x - s * 0.5, 0, x + s * 0.5, 0);
  lg.addColorStop(0, rgba('#ffb070', 0.55));
  lg.addColorStop(0.45, rgba('#ff9050', 0.1));
  lg.addColorStop(1, rgba('#2a0a08', 0.5));
  ctx.fillStyle = lg;
  ctx.fillRect(x - s * 0.5, y - s * 1.3, s, s * 1.5);
  // the spine's ridge and the hump's light
  ctx.strokeStyle = rgba('#ffc890', 0.5);
  ctx.lineWidth = s * 0.05;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.04, y - s * 0.3);
  ctx.quadraticCurveTo(x - s * 0.06, y - s * 0.6, x, y - s * 0.88);
  ctx.stroke();
  ctx.restore();
  // the tail flicking up behind
  ctx.strokeStyle = '#3a1a10';
  ctx.lineWidth = s * 0.04;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.9);
  ctx.quadraticCurveTo(x + s * 0.3, y - s * 1.04, x + s * 0.24, y - s * 1.2);
  ctx.stroke();
  // the head: down and charging, a broad brow, the muzzle nearest us (big: it's nearest us)
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.3, 1.3);
  ctx.translate(-x, -y);
  const head = (p: Path2D | CanvasRenderingContext2D) => {
    p.moveTo(x - s * 0.3, y - s * 0.1);
    p.quadraticCurveTo(x - s * 0.34, y + s * 0.32, x - s * 0.14, y + s * 0.46);
    p.quadraticCurveTo(x, y + s * 0.52, x + s * 0.14, y + s * 0.46);
    p.quadraticCurveTo(x + s * 0.34, y + s * 0.32, x + s * 0.3, y - s * 0.1);
    p.closePath();
  };
  solid(ctx, head, { x: x - s * 0.34, y: y - s * 0.1, w: s * 0.68, h: s * 0.62 }, 'fur', '#7a3016', { line: CARD_LINE * 1.1 });
  // the brow's lit curls, the eyes under it, the pale muzzle and its nostrils
  ctx.fillStyle = rgba('#c87040', 0.6);
  ctx.beginPath();
  ctx.ellipse(x - s * 0.06, y + s * 0.04, s * 0.18, s * 0.08, -0.2, 0, Math.PI * 2);
  ctx.fill();
  for (const ex of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x + ex * s * 0.18, y + s * 0.15, s * 0.055, s * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a0a08';
    ctx.beginPath();
    ctx.arc(x + ex * s * 0.17, y + s * 0.16, s * 0.026, 0, Math.PI * 2);
    ctx.fill();
  }
  solid(ctx, (p) => p.ellipse(x, y + s * 0.38, s * 0.17, s * 0.1, 0, 0, Math.PI * 2), { x: x - s * 0.17, y: y + s * 0.28, w: s * 0.34, h: s * 0.2 }, 'skin', '#d8a890', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = '#4a2018';
  for (const nx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + nx * s * 0.07, y + s * 0.39, s * 0.03, s * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // a snort of breath
  ctx.fillStyle = rgba('#ffffff', 0.5);
  for (const nx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + nx * s * 0.12, y + s * 0.56, s * 0.05, 0, Math.PI * 2);
    ctx.arc(x + nx * s * 0.17, y + s * 0.62, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  // the horns: sweeping out and forward from the poll, pale to dark tips
  for (const hx of [-1, 1]) {
    const horn = (p: Path2D | CanvasRenderingContext2D) => {
      p.moveTo(x + hx * s * 0.2, y - s * 0.08);
      p.quadraticCurveTo(x + hx * s * 0.62, y - s * 0.1, x + hx * s * 0.56, y + s * 0.26);
      p.quadraticCurveTo(x + hx * s * 0.48, y + s * 0.04, x + hx * s * 0.22, y + s * 0.04);
      p.closePath();
    };
    solid(ctx, horn, { x: x + Math.min(hx * s * 0.2, hx * s * 0.62), y: y - s * 0.12, w: s * 0.44, h: s * 0.4 }, 'enamel', '#f0e4c8', { line: CARD_LINE * 0.8 });
    ctx.fillStyle = '#3a2a20';
    ctx.beginPath();
    ctx.arc(x + hx * s * 0.555, y + s * 0.22, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  // its ears
  for (const ex of [-1, 1]) {
    ctx.fillStyle = '#6a2810';
    ctx.beginPath();
    ctx.ellipse(x + ex * s * 0.36, y - s * 0.02, s * 0.1, s * 0.05, ex * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function herd(ctx: Ctx): void {
  for (const b of BULLS) bull(ctx, b.x, b.y, b.s);
}

/** Our own balcony along the bottom: its iron rail and the geraniums spilling over it. */
function balcony(ctx: Ctx, r: R): void {
  ctx.strokeStyle = '#1e1a1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-4, H - 10);
  ctx.lineTo(W + 4, H - 10);
  ctx.stroke();
  for (let x = 6; x < W; x += 18) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, H - 10);
    ctx.lineTo(x, H + 4);
    ctx.stroke();
  }
  // geraniums in pots at the corners, spilling red
  for (const [px, n] of [[40, 16], [520, 16]] as const) {
    for (let i = 0; i < n; i++) {
      const fx = px + (r() - 0.5) * 70;
      const fy = H - 18 + (r() - 0.5) * 22;
      ctx.fillStyle = mix('#2a6a22', '#4a8a2a', r());
      ctx.beginPath();
      ctx.ellipse(fx, fy + 4, 9, 6, r(), 0, Math.PI * 2);
      ctx.fill();
      if (r() < 0.6) {
        ctx.fillStyle = r() < 0.5 ? '#e82a2a' : '#ff4a4a';
        ctx.beginPath();
        ctx.arc(fx, fy - 2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.4);
        ctx.beginPath();
        ctx.arc(fx - 1.5, fy - 3.5, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export const STAMPEDE_CARD: CardSceneSpec = {
  id: 'stampede',
  frame: 'window',
  motion: 'idle',
  focus: { x: 280, y: 150, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'street', draw: (ctx, r) => street(ctx, r) },
    { id: 'leap', draw: (ctx) => leapers(ctx) },
    { id: 'herd', motion: 'sprite', box: { x: 160, y: 0, w: 220, h: 260 }, draw: (ctx) => herd(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
    { id: 'balcony', box: { x: 0, y: 260, w: W, h: 40 }, draw: (ctx, r) => balcony(ctx, r) },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff6e8', 0.03, { warm: '#ffd8a0', cool: '#8080b0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.26, '#1a1008', 0.55),
};

registerCardScene(
  STAMPEDE_CARD,
  rareLive({
    loop: 4.8,
    at: 2.4,
    dur: 1.3,
    sprites: { herd: 1 },
    setup(k) {
      const h = k.sprite('herd');
      h.pivot = [290, 196];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the herd surges on at us and settles back into its stride
          const v = bump(u, 0.3);
          h.y = v * 12;
          h.scaleX = h.scaleY = 1 + v * 0.06;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // a thunder of dust kicked up round their hooves
          const f = bump(u, 0.35);
          for (let i = 0; i < 10; i++) {
            const b = BULLS[i % 3];
            const a = (i / 10) * Math.PI * 2;
            const d = b.s * (0.5 + u * 0.6);
            const x = b.x + Math.cos(a) * d * 0.9;
            const y = b.y + h.y - b.s * 0.3 + Math.sin(a) * d * 0.5;
            ctx.fillStyle = rgba('#e0c8a8', 0.55 * f);
            ctx.beginPath();
            ctx.arc(x, y, b.s * (0.12 + u * 0.18), 0, Math.PI * 2);
            ctx.fill();
          }
          glowFast(ctx, 290, 196 + h.y, 40 * f, '#fff0d0', 0.2 * f);
        },
      };
    },
  }),
);
