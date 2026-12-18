// Crust Shards' card (Rare: a still and one idle beat; the Rare gate, CS1, the stained glass). Inside a stone chapel,
// its tall pointed window glazed in crust: panes of golden, amber and toasted-brown glass in bold black leads round a
// rose of pizza slices. A foot has come crashing through it from outside, toes first, the sky blue through the hole,
// and the window bursts round it in big leaded shards. The window's coloured light falls down the nave on the stone,
// and three feet in the aisle flinch as the shards come down on them. Every few seconds the crash goes on: the foot
// drives in, the shards burst wider and flash in the sun, and the coloured light flares.
//
// Far to near: the chapel's stone, its window and the broken hole, the light down the nave, the pews and the three
// feet (painted once); the shards (a sprite that bursts wider) and the crashing foot (a sprite that drives in). Live:
// the beat (the flare, the glints).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, lightPool, solid, within } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, bump, flash, rareLive } from '../../art/scene/rare';
import { skyFill } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The window: its middle, half width, the spring of its pointed arch, its top and its sill. */
const WIN = { cx: 280, hw: 78, spring: 76, top: 6, sill: 196 };
/** The hole the foot came through, and the foot. */
const HOLE = { x: 282, y: 134, r: 50 };
const CRASH = { id: 'tony', x: 284, y: 180, w: 110 };
/** The three feet in the aisle, nearest first. */
const AISLE = [
  { id: 'clara', x: 206, y: 276, w: 62 },
  { id: 'harold', x: 362, y: 272, w: 58 },
  { id: 'baby', x: 286, y: 250, w: 40 },
];
/** The glass's colours: crust gold, amber, toasted brown, cream, a tomato red for the rose's sauce, basil green. */
const GLASS = ['#f0b040', '#e08a2a', '#b8641e', '#f8d888', '#d8401e', '#4a9a3a', '#ffc860'];

const winPath = (p: Path2D | CanvasPath, grow = 0) => {
  const { cx, hw, spring, top, sill } = WIN;
  const w = hw + grow;
  p.moveTo(cx - w, sill + grow);
  p.lineTo(cx - w, spring);
  p.quadraticCurveTo(cx - w, top - grow + 20, cx, top - grow);
  p.quadraticCurveTo(cx + w, top - grow + 20, cx + w, spring);
  p.lineTo(cx + w, sill + grow);
  p.closePath();
};

/** Coloured light on a foot: the window's amber from above and behind, the stone's cool in front. */
const NAVE: FootLight = {
  key: { from: [-0.2, -0.8], lit: '#fff0d8', shade: '#6a6080' },
  wash: '#fff4e8',
  bounce: { col: '#c89060', a: 0.2, h: 0.3 },
  rims: [{ from: [0, -1], col: '#ffc860', a: 0.9, w: 2 }],
  fade: [270, 222],
};
const SUNLIT: FootLight = {
  key: { from: [-0.4, -0.7], lit: '#fff4e0', shade: '#7a6a8a' },
  wash: '#fff8f0',
  bounce: { col: '#ffb860', a: 0.3, h: 0.4 },
  rims: [
    { from: [0.8, -0.5], col: '#ffffff', a: 0.9, w: 2.4 },
    { from: [-0.8, -0.5], col: '#ffe0a0', a: 0.7, w: 2 },
  ],
  fade: [270, 222],
};

// ——— the chapel ———

/** The window's glazing: panes in crust colours between bold leads, a rose of slices in the middle, a border of small
 *  squares; seen from inside, so the day glows through it. */
function glazing(ctx: Ctx, r: R): void {
  const { cx, hw, top, sill } = WIN;
  // the quarries: diamonds of glass, each its own crust colour, streaky
  const dw = 30;
  const dh = 40;
  const quarry = (x: number, y: number) => {
    const p = new Path2D();
    p.moveTo(x, y - dh / 2);
    p.lineTo(x + dw / 2, y);
    p.lineTo(x, y + dh / 2);
    p.lineTo(x - dw / 2, y);
    p.closePath();
    return p;
  };
  const qs: Path2D[] = [];
  for (let j = 0; j < 12; j++) {
    for (let i = -1; i < 7; i++) {
      const x = cx - hw + i * dw + (j % 2) * (dw / 2);
      const y = top + 10 + (j * dh) / 2;
      const q = quarry(x, y);
      qs.push(q);
      const col = GLASS[Math.floor(r() * 4)];
      const g = ctx.createLinearGradient(x - dw / 2, y - dh / 2, x + dw / 2, y + dh / 2);
      g.addColorStop(0, mix(col, '#fff8e0', 0.35));
      g.addColorStop(1, col);
      ctx.fillStyle = g;
      ctx.fill(q);
    }
  }
  // the rose up in the arch: a pizza of slices, sauce red and cheese gold, basil in the gaps
  const rx = cx;
  const ry = 50;
  const rr = 32;
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2;
    const a1 = ((k + 1) / 8) * Math.PI * 2;
    ctx.fillStyle = k % 2 ? GLASS[3] : GLASS[6];
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.arc(rx, ry, rr, a0, a1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = GLASS[4];
    ctx.beginPath();
    ctx.arc(rx + Math.cos((a0 + a1) / 2) * rr * 0.55, ry + Math.sin((a0 + a1) / 2) * rr * 0.55, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = GLASS[2];
  ctx.beginPath();
  ctx.arc(rx, ry, rr + 6, 0, Math.PI * 2);
  ctx.arc(rx, ry, rr, 0, Math.PI * 2, true);
  ctx.fill();
  // the day behind it: brighter at the top
  const g = ctx.createLinearGradient(0, top, 0, sill);
  g.addColorStop(0, rgba('#fff8e0', 0.35));
  g.addColorStop(1, rgba('#3a1a08', 0.15));
  ctx.fillStyle = g;
  ctx.fillRect(cx - hw, top, hw * 2, sill - top);
  // the leads: bold black round every quarry (not over the rose), the rose's rings and spokes
  ctx.strokeStyle = '#1a1210';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.save();
  const notRose = new Path2D();
  notRose.rect(cx - hw - 10, top - 10, hw * 2 + 20, sill - top + 20);
  notRose.arc(rx, ry, rr + 6, 0, Math.PI * 2, true);
  ctx.clip(notRose, 'evenodd');
  for (const q of qs) ctx.stroke(q);
  ctx.restore();
  ctx.lineWidth = 3.6;
  for (const rad of [rr + 6, rr]) {
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr);
    ctx.stroke();
  }
}

function chapel(ctx: Ctx, r: R): void {
  // the stone: warm ashlar in the window's light, cool in the corners
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#8a8090', { vary: 0.6, cells: 4, warm: '#b8a090', cool: '#4a4458', grain: 0.4, seed: 91 });
  ctx.strokeStyle = rgba('#2a2430', 0.45);
  ctx.lineWidth = 1.4;
  for (let y = 0, row = 0; y < 230; y += 26, row++) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    for (let x = (row % 2) * 30; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 26);
      ctx.stroke();
    }
  }
  // the window's glow on the wall round it
  lightPool(ctx, WIN.cx, 100, 240, 150, '#ffc060', 0.35, 'screen');
  // the window: a deep splayed reveal, then the glazing
  solid(ctx, (p) => winPath(p, 16), { x: WIN.cx - WIN.hw - 16, y: WIN.top - 16, w: (WIN.hw + 16) * 2, h: WIN.sill - WIN.top + 32 }, 'stone', '#a89888', { line: CARD_LINE });
  within(ctx, (p) => winPath(p), () => glazing(ctx, r));
  ctx.strokeStyle = '#1a1210';
  ctx.lineWidth = CARD_LINE;
  const wp = new Path2D();
  winPath(wp);
  ctx.stroke(wp);
  // the hole: jagged, blue day sky through it, a cloud's edge
  const hole = new Path2D();
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    const d = HOLE.r * (k % 2 ? 0.62 : 1.05) * (0.85 + r() * 0.3);
    const x = HOLE.x + Math.cos(a) * d;
    const y = HOLE.y + Math.sin(a) * d * 0.95;
    if (k) hole.lineTo(x, y);
    else hole.moveTo(x, y);
  }
  hole.closePath();
  ctx.save();
  ctx.clip(hole);
  skyFill(ctx, { x: HOLE.x - 70, y: HOLE.y - 70, w: 140, h: 140 }, [
    [0, '#3a8ae0'],
    [1, '#a8d8ff'],
  ]);
  glowFast(ctx, HOLE.x + 30, HOLE.y - 30, 50, '#ffffff', 0.7);
  ctx.restore();
  ctx.strokeStyle = '#1a1210';
  ctx.lineWidth = 2.4;
  ctx.stroke(hole);
  // cracks running out from the hole across the glass, white with a dark edge
  within(ctx, (p) => winPath(p), () => {
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + r() * 0.4;
      let x = HOLE.x + Math.cos(a) * HOLE.r * 0.9;
      let y = HOLE.y + Math.sin(a) * HOLE.r * 0.85;
      const pts: [number, number][] = [[x, y]];
      for (let s = 0; s < 4; s++) {
        x += Math.cos(a + (r() - 0.5) * 0.8) * (14 + r() * 14);
        y += Math.sin(a + (r() - 0.5) * 0.8) * (14 + r() * 14);
        pts.push([x, y]);
      }
      for (const [col, w] of [['#2a1a10', 2.6], ['#fffaf0', 1.2]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.stroke();
      }
    }
  });
  // the coloured light falling down the nave from it: broad slanting shafts
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let k = 0; k < 5; k++) {
    const x0 = WIN.cx - WIN.hw + 20 + k * 30;
    const col = GLASS[[0, 1, 4, 6, 3][k]];
    const g = ctx.createLinearGradient(0, WIN.sill - 40, 0, H);
    g.addColorStop(0, rgba(col, 0.32));
    g.addColorStop(1, rgba(col, 0.06));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, WIN.sill - 60);
    ctx.lineTo(x0 + 26, WIN.sill - 60);
    ctx.lineTo(x0 - 60 + k * 36 + 44, H);
    ctx.lineTo(x0 - 60 + k * 36, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The nave below the window: a stone floor in a narrow strip, pews either side in dark oak, the window's colours in
 *  patches across them. */
function nave(ctx: Ctx, r: R): void {
  const fy = 216;
  surface(ctx, r, { x: 0, y: fy, w: W, h: H - fy }, '#6a6070', { vary: 0.5, cells: 4, warm: '#9a8878', cool: '#3a3448', grain: 0.4, seed: 92 });
  for (let k = 0; k < 6; k++) lightPool(ctx, 160 + k * 46, 268, 28, 10, GLASS[k % GLASS.length], 0.5, 'screen');
  // the pews: dark oak ends with carved poppyheads, rows receding to the window
  for (const side of [-1, 1]) {
    for (let k = 3; k >= 0; k--) {
      const d = k / 3;
      const x = WIN.cx + side * (70 + (1 - d) * 150);
      const y = fy + 4 + (1 - d) * 70;
      const h = 34 + (1 - d) * 50;
      const w = 18 + (1 - d) * 24;
      const end = (p: Path2D | CanvasPath) => {
        p.moveTo(x - w / 2, y);
        p.lineTo(x - w / 2, y - h);
        p.quadraticCurveTo(x, y - h - w * 0.7, x + w / 2, y - h);
        p.lineTo(x + w / 2, y);
        p.closePath();
      };
      groundShadow(ctx, x, y, w * 0.8, 4, 0.5, '#100c14');
      solid(ctx, end, { x: x - w / 2, y: y - h - w * 0.7, w, h: h + w * 0.7 }, 'wood', mix('#4a2a1a', '#6a3a22', d), { line: CARD_LINE * (0.6 + (1 - d) * 0.4) });
      // the bench running off to the side
      // the bench's back running off to the side: a thick plank, its top lit
      const bx = side < 0 ? 0 : x + w / 2;
      const bw = side < 0 ? x - w / 2 : W - x - w / 2;
      ctx.fillStyle = mix('#2a1810', '#3a2214', d);
      ctx.fillRect(bx, y - h * 0.62, bw, h * 0.3);
      ctx.fillStyle = rgba('#e8a860', 0.45);
      ctx.fillRect(bx, y - h * 0.62, bw, 2);
      ctx.strokeStyle = rgba('#100c14', 0.8);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx, y - h * 0.62, bw, h * 0.3);
    }
  }
  // the three feet in the aisle, flinching from the shards
  for (const f of [...AISLE].reverse()) {
    groundShadow(ctx, f.x, f.y, f.w * 0.42, 4, 0.5, '#100c14');
    const ft = litFoot(f.id, STANCES.flinch.pose, f.w, { leg: 40, light: NAVE });
    drawLitFoot(ctx, ft, { ...STANCES.flinch, lift: 0 }, f.x, f.y, f.w);
  }
}

function scene(ctx: Ctx, r: R): void {
  chapel(ctx, r);
  nave(ctx, r);
}

// ——— the shards and the foot ———

/** A shard of the window: an angular leaded piece of crust-coloured glass, the sun through it, a white glint edge. */
function shard(ctx: Ctx, r: R, x: number, y: number, s: number, a: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const n = 3 + Math.floor(r() * 3);
  const pts: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const t = (k / n) * Math.PI * 2 + (r() - 0.5) * 0.6;
    const d = s * (0.5 + r() * 0.6);
    pts.push([Math.cos(t) * d, Math.sin(t) * d * 0.8]);
  }
  const path = new Path2D();
  pts.forEach(([px, py], i) => (i ? path.lineTo(px, py) : path.moveTo(px, py)));
  path.closePath();
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, mix(col, '#ffffff', 0.45));
  g.addColorStop(1, mix(col, '#2a1208', 0.15));
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.strokeStyle = '#1a1210';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke(path);
  // a lead still across it
  ctx.save();
  ctx.clip(path);
  ctx.beginPath();
  ctx.moveTo(-s, (r() - 0.5) * s);
  ctx.lineTo(s, (r() - 0.5) * s);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * 0.8, pts[0][1] * 0.8);
  ctx.lineTo(pts[1][0] * 0.8, pts[1][1] * 0.8);
  ctx.stroke();
  ctx.restore();
}

function shards(ctx: Ctx, r: R): void {
  // bursting out of the hole towards us, bigger the nearer they've come, some already falling on the aisle
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + r() * 0.3;
    const d = HOLE.r * (1.3 + r() * 1.05);
    const x = HOLE.x + Math.cos(a) * d * 1.25;
    const y = HOLE.y + Math.sin(a) * d * 0.95 + (Math.sin(a) > 0 ? d * 0.2 : 0);
    const s = 9 + (d / HOLE.r) * 8 + r() * 6;
    shard(ctx, r, x, y, s, r() * 6, GLASS[k % GLASS.length]);
  }
}

function crasher(ctx: Ctx): void {
  // a dark halo behind it so it stands clear of the busy glass
  const hx = CRASH.x;
  const hy = CRASH.y - CRASH.w * 0.55;
  const g = ctx.createRadialGradient(hx, hy, CRASH.w * 0.35, hx, hy, CRASH.w * 0.72);
  g.addColorStop(0, rgba('#1a1018', 0.55));
  g.addColorStop(1, rgba('#1a1018', 0));
  ctx.fillStyle = g;
  ctx.fillRect(hx - CRASH.w, hy - CRASH.w, CRASH.w * 2, CRASH.w * 2);
  const f = litFoot(CRASH.id, STANCES.thrown.pose, CRASH.w, { leg: 50, light: SUNLIT });
  drawLitFoot(ctx, f, { tilt: 0.12, sx: 1, sy: 1, lift: 0 }, CRASH.x, CRASH.y, CRASH.w);
}

export const SHARDS_CARD: CardSceneSpec = {
  id: 'shards',
  frame: 'window',
  motion: 'idle',
  focus: { x: 284, y: 140, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'chapel', draw: (ctx, r) => scene(ctx, r) },
    { id: 'foot', motion: 'sprite', box: { x: CRASH.x - 80, y: CRASH.y - 146, w: 160, h: 156 }, draw: (ctx) => crasher(ctx) },
    { id: 'shards', motion: 'sprite', box: { x: HOLE.x - 150, y: HOLE.y - 124, w: 300, h: 230 }, draw: (ctx, r) => shards(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e0', 0.04, { warm: '#ffc060', cool: '#6a6aa8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#0e0a14', 0.6),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.4;

registerCardScene(
  SHARDS_CARD,
  rareLive({
    loop: 5,
    at: 2.6,
    dur: DUR,
    sprites: { foot: 1, shards: 1 },
    setup(k) {
      const ft = k.sprite('foot');
      const sh = k.sprite('shards');
      ft.pivot = [CRASH.x, CRASH.y - 40];
      sh.pivot = [HOLE.x, HOLE.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          const b = bump(u, 0.18);
          ft.scaleX = ft.scaleY = 1 + 0.12 * b;
          ft.y = 8 * b;
          sh.scaleX = sh.scaleY = 1 + 0.22 * b;
          sh.rotation = 0.03 * b;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the sun through the hole flares, and glints spark on the shards
          const f = flash(u, 0.3, 0.1 / DUR);
          const b = bump(u, 0.18);
          glowFast(ctx, HOLE.x, HOLE.y, 120 + 80 * b, '#fff0c0', 0.5 * b + 0.4 * f);
          for (let i = 0; i < 9; i++) {
            const a = i * 0.7 + 0.3;
            const d = HOLE.r * (1.2 + (i % 3) * 0.5) * (1 + 0.22 * b);
            const x = HOLE.x + Math.cos(a) * d * 1.25;
            const y = HOLE.y + Math.sin(a) * d * 0.95;
            const tw = Math.max(0, Math.sin((u * 3 - i * 0.12) * Math.PI));
            glowFast(ctx, x, y, 10 * tw, '#ffffff', 0.9 * tw * b);
          }
        },
      };
    },
  }),
);
