// Tip Storm's card (Rare: a still and one idle beat; the Rare gate, TS2, the fountain). Lying on the bottom of a
// town fountain, looking up through the water: overhead the surface is a bright round window (the world above
// squeezed into it, the way water bends it: a blue sky, the square's ochre houses round its edge) and three tourists'
// feet stand on the basin's stone rim along its lower edge, peering in. Gold tip coins drift down through blue-green
// water on trails of bubbles, the light slanting after them, and lie scattered gleaming on the basin's worn stone
// floor. Every few seconds another coin is tossed in: a ring and a splash of bubbles at the surface, the coin
// plunging and wobbling down, glinting as it turns.
//
// Far to near: the water and the window (painted once, the window's world wobbled through the ripples), the floor
// and its coins, the coins hanging in the water (painted once). Live: the beat (the splash, the falling coin).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { cloud, skyFill } from '../../art/scene/sky';
import { coin, twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The window in the surface: its centre and radii (its lower edge at WIN.y + WIN.ry). */
const WIN = { x: 286, y: -40, rx: 300, ry: 194 };
/** Where the beat's coin breaks the surface, and where it sinks to (out of the picture's bottom). */
const DROP = { x: 236, y: 150 };
/** The feet on the rim, left to right (their soles on the window's lower edge). */
const FEET = [
  { id: 'dad', x: 176, w: 52 },
  { id: 'sneaker', x: 296, w: 58 },
  { id: 'flipflop', x: 404, w: 50 },
];
/** The window's lower edge at x. */
const rimY = (x: number) => WIN.y + WIN.ry * Math.sqrt(Math.max(0, 1 - ((x - WIN.x) / WIN.rx) ** 2));

/** A noon sun above the water, filtered to it. */
const NOON: FootLight = {
  key: { from: [-0.5, -0.8], lit: '#fffaf0', shade: '#a0a8c0' },
  wash: '#f4fbff',
  bounce: { col: '#7ad0d0', a: 0.4, h: 0.35 },
  rims: [{ from: [0.6, -0.8], col: '#ffffff', a: 0.6, w: 1.6 }],
};

// ——— the world above, squeezed into the window ———

/** What the window holds: the sky, clouds, the square's houses round its edge, the rim's stones (painted upright,
 *  then wobbled through the ripples). */
function above(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: 200 }, [
    [0, '#5aa6e8'],
    [0.6, '#9ad2f4'],
    [1, '#e8f6ff'],
  ]);
  glowFast(ctx, 150, 10, 150, '#ffffff', 0.55);
  cloud(ctx, r, 370, 34, 140, 30, { lit: '#ffffff', body: '#f2f8ff', shadow: '#b4c8e0', sunX: 0, sunY: 0, rim: 0.4 });
  cloud(ctx, r, 120, 60, 110, 22, { lit: '#ffffff', body: '#f2f8ff', shadow: '#b8cce4', sunX: 0, sunY: 0, rim: 0.4, a: 0.85 });
  // the square's houses round the window's edge: ochre and terracotta fronts with green shutters, a bell tower; each
  // leaning in towards the window's middle, the way the water bends the world above into it
  const fronts = ['#e8b070', '#d88a5a', '#f0cc88', '#c8704a', '#e8c49a', '#d8a060'];
  const house = (x: number, w: number, h: number, col: string, tower: boolean) => {
    const base = rimY(x) - 4;
    const turn = Math.atan2(WIN.x - x, base - WIN.y) * 0.75;
    ctx.save();
    ctx.translate(x, base);
    ctx.rotate(turn);
    solid(ctx, (p) => p.rect(-w / 2, -h, w, h + 8), { x: -w / 2, y: -h, w, h: h + 8 }, 'stone', col, { line: CARD_LINE * 0.6, depth: 0.35 });
    if (tower) {
      // the belfry's arch and its bell, a pointed tiled cap
      ctx.fillStyle = '#4a3226';
      ctx.beginPath();
      ctx.arc(0, -h + 22, w * 0.26, Math.PI, 0);
      ctx.rect(-w * 0.26, -h + 22, w * 0.52, 12);
      ctx.fill();
      ctx.fillStyle = '#d8a040';
      ctx.beginPath();
      ctx.arc(0, -h + 26, w * 0.14, Math.PI, 0);
      ctx.fill();
      solid(ctx, (p) => {
        p.moveTo(-w / 2 - 4, -h);
        p.lineTo(0, -h - w * 1.1);
        p.lineTo(w / 2 + 4, -h);
        p.closePath();
      }, { x: -w / 2 - 4, y: -h - w * 1.1, w: w + 8, h: w * 1.1 }, 'stone', '#b85a3a', { line: CARD_LINE * 0.6, depth: 0.35 });
    } else {
      // the roof's terracotta lip, its tiles' shadow under it
      ctx.fillStyle = '#9a4a2a';
      ctx.fillRect(-w / 2 - 3, -h - 5, w + 6, 6);
      ctx.fillStyle = rgba('#4a2010', 0.3);
      ctx.fillRect(-w / 2, -h + 1, w, 3);
      for (let row = 0; row < 3; row++)
        for (let c = 0; c < 2; c++) {
          const wx = -w / 2 + w * 0.2 + c * (w * 0.42);
          const wy = -h + 10 + row * 22;
          if (wy > -14) continue;
          ctx.fillStyle = '#2a4050';
          ctx.fillRect(wx, wy, 7, 11);
          ctx.fillStyle = '#4a8a5a';
          ctx.fillRect(wx - 3, wy, 3, 11);
          ctx.fillRect(wx + 7, wy, 3, 11);
        }
    }
    ctx.restore();
  };
  const spots: [number, number, number, boolean][] = [
    [6, 46, 96, false],
    [52, 44, 110, false],
    [100, 48, 88, false],
    [236, 46, 64, false],
    [352, 44, 70, false],
    [460, 26, 128, true],
    [500, 48, 92, false],
    [548, 46, 104, false],
  ];
  spots.forEach(([x, w, h, t], i) => house(x, w, h, fronts[i % fronts.length], t));
  // the rim: worn pale stone coping along the window's edge, lit on top
  const rim = (p: Path2D | CanvasRenderingContext2D) => {
    p.moveTo(0, rimY(0) - 9);
    for (let x = 0; x <= W; x += 8) p.lineTo(x, rimY(x) - 9 + Math.sin(x * 0.07) * 0.6);
    p.lineTo(W, rimY(W) + 12);
    for (let x = W; x >= 0; x -= 8) p.lineTo(x, rimY(x) + 12);
    p.closePath();
  };
  solid(ctx, rim, { x: 0, y: 60, w: W, h: 110 }, 'stone', '#e8dcc4', { line: CARD_LINE * 0.8, depth: 0.2 });
  // the coping's joints
  ctx.strokeStyle = rgba('#6a5a48', 0.6);
  ctx.lineWidth = 1.2;
  for (let x = 30; x < W; x += 58) {
    ctx.beginPath();
    ctx.moveTo(x, rimY(x) - 8);
    ctx.lineTo(x + 2, rimY(x) + 10);
    ctx.stroke();
  }
  // the feet on it, peering in
  for (const f of FEET) {
    const y = rimY(f.x) - 4;
    groundShadow(ctx, f.x + 4, y + 1, f.w * 0.46, 4, 0.4, '#5a4a3a');
    const lf = litFoot(f.id, STANCES.rest.pose, f.w, { leg: 420, light: { ...NOON, shin: { col: '#8a9ab8', a: 0.4, to: 600 } } });
    drawLitFoot(ctx, lf, { tilt: (f.x - WIN.x) * -0.0009, sx: 1, sy: 1, lift: 0 }, f.x, y, f.w);
  }
}

function world(ctx: Ctx, r: R): void {
  // the water: deep blue-green, lighter towards the window, darkest low in the far corners
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a6a78');
  g.addColorStop(0.45, '#13505e');
  g.addColorStop(1, '#0c3440');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // the surface's underside beyond the window: the basin mirrored, darker, with bright ripple lines
  ctx.fillStyle = rgba('#3a8a90', 0.35);
  ctx.fillRect(0, 0, W, 40);
  // the window: the world above wobbled through the ripples, row by row
  const [up, ux] = makeCanvas(W, 200);
  above(ux, r);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(WIN.x, WIN.y, WIN.rx, WIN.ry, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let y = 0; y < 200; y += 2) {
    const dx = Math.sin(y * 0.21) * 1.6 + Math.sin(y * 0.053 + 1) * 1.2;
    ctx.drawImage(up, 0, y, W, 2, dx, y, W, 2);
  }
  // the bright ring at the window's edge (the surface catching the whole sky)
  ctx.lineWidth = 16;
  ctx.strokeStyle = rgba('#c8f4f0', 0.35);
  ctx.beginPath();
  ctx.ellipse(WIN.x, WIN.y, WIN.rx - 4, WIN.ry - 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  up.width = 0;
  // the ripples' bright lines across the surface outside the window
  ctx.strokeStyle = rgba('#a8f0ec', 0.3);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = 4 + r() * 60;
    if (((x - WIN.x) / WIN.rx) ** 2 + ((y - WIN.y) / WIN.ry) ** 2 < 1.05) continue;
    ctx.beginPath();
    ctx.ellipse(x, y, 16 + r() * 22, 3 + r() * 3, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  // the light slanting down from the window through the water
  for (let i = 0; i < 7; i++) {
    const x0 = 60 + i * 74 + r() * 24;
    const w0 = 18 + r() * 26;
    shaft(ctx, r, [x0, 120, x0 + w0, 120], [x0 - 110, H, x0 + w0 * 2 - 80, H], '#9af0e0', 0.16, { streaks: 5, motes: 8, moteCol: '#d8fff4' });
  }
  floor(ctx, r);
}

/** The basin's floor running away from us: worn pale stone flags in perspective, a dark band where it meets the
 *  basin's far wall, soft light in patches, coins lying on it. */
function floor(ctx: Ctx, r: R): void {
  const FY = 214;
  const fg = ctx.createLinearGradient(0, FY, 0, H);
  fg.addColorStop(0, '#2a5a5a');
  fg.addColorStop(1, '#4a7a70');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, FY + 8);
  ctx.quadraticCurveTo(W / 2, FY - 8, W, FY + 8);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  // the far wall's foot in shade
  ctx.fillStyle = rgba('#0a2a30', 0.45);
  ctx.beginPath();
  ctx.moveTo(0, FY + 8);
  ctx.quadraticCurveTo(W / 2, FY - 8, W, FY + 8);
  ctx.lineTo(W, FY + 14);
  ctx.quadraticCurveTo(W / 2, FY - 2, 0, FY + 14);
  ctx.closePath();
  ctx.fill();
  // the flags' joints, converging on a point far off up the middle
  ctx.strokeStyle = rgba('#163a3c', 0.55);
  ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 34, FY + 2);
    ctx.lineTo(W / 2 + i * 120, H + 10);
    ctx.stroke();
  }
  for (const y of [226, 242, 266]) {
    ctx.beginPath();
    ctx.moveTo(0, y + 4);
    ctx.quadraticCurveTo(W / 2, y - 3, W, y + 4);
    ctx.stroke();
  }
  // each flag its own worn tone: rows of slabs in perspective, paler where feet don't reach, a dark seam
  for (let row = 0; row < 4; row++) {
    const y0 = [FY + 2, 226, 242, 266][row];
    const y1 = [226, 242, 266, H + 4][row];
    for (let i = -8; i < 8; i++) {
      const t0 = (y0 - FY) / (H - FY);
      const t1 = (y1 - FY) / (H - FY);
      const xa = (t: number, j: number) => W / 2 + j * (34 + t * 86);
      ctx.fillStyle = rgba(r() < 0.5 ? '#8ac0b0' : '#1a4a4a', 0.08 + r() * 0.12);
      ctx.beginPath();
      ctx.moveTo(xa(t0, i), y0 + 1);
      ctx.lineTo(xa(t0, i + 1), y0 + 1);
      ctx.lineTo(xa(t1, i + 1), y1 - 1);
      ctx.lineTo(xa(t1, i), y1 - 1);
      ctx.closePath();
      ctx.fill();
    }
  }
  // soft light lying on it in patches, under the window's beams
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = FY + 10 + r() * (H - FY - 10);
    ctx.fillStyle = rgba('#a8f0d8', 0.06 + r() * 0.06);
    ctx.beginPath();
    ctx.ellipse(x, y, 20 + r() * 30, 3 + r() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the coins lying on it: flat, nearer ones bigger, a few in a heap
  for (let i = 0; i < 26; i++) {
    const y = FY + 8 + (r() ** 0.8) * (H - FY);
    const x = 20 + r() * (W - 40);
    const s = 3 + ((y - FY) / (H - FY)) * 9;
    groundShadow(ctx, x + 1, y + 1, s * 1.1, s * 0.3, 0.4, '#0a2020');
    coin(ctx, x, y, s, { turn: 1.25, rot: (r() - 0.5) * 0.3, glint: 0.6 });
  }
  // the water's tint over the floor, thicker far off
  const tg = ctx.createLinearGradient(0, FY - 6, 0, H);
  tg.addColorStop(0, rgba('#14505a', 0.6));
  tg.addColorStop(0.5, rgba('#14505a', 0.2));
  tg.addColorStop(1, rgba('#14505a', 0.1));
  ctx.fillStyle = tg;
  ctx.fillRect(0, FY - 14, W, H - FY + 14);
}

/** A trail of bubbles rising behind something sinking. */
function bubbles(ctx: Ctx, x: number, y0: number, y1: number, n: number, s: number, a: number, ph = 0): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const bx = x + Math.sin(t * 9 + ph) * 3 * (1 - t);
    const by = y1 + (y0 - y1) * t;
    const br = s * (0.5 + t * 0.6) * (0.7 + ((i * 7) % 5) / 10);
    ctx.strokeStyle = rgba('#e8fff8', 0.7 * a);
    ctx.lineWidth = 0.9;
    ctx.fillStyle = rgba('#bff4ee', 0.18 * a);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.85 * a);
    ctx.beginPath();
    ctx.arc(bx - br * 0.35, by - br * 0.35, br * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The coins hanging in the water on their way down, tumbling at their angles, each with its bubbles and a glint. */
function sinking(ctx: Ctx, r: R): void {
  const COINS: [number, number, number, number, number][] = [
    [372, 150, 16, 0.5, 0.4],
    [112, 176, 12, 1.0, -0.6],
    [480, 196, 11, 0.2, 0.9],
    [286, 186, 9, 1.2, 0.2],
    [70, 118, 7, 0.7, -0.2],
    [520, 122, 6, 0.4, 0.5],
    [238, 150, 6, 0.9, -0.4],
    [160, 140, 8, 0.3, 0.7],
    [430, 160, 9, 1.1, -0.3],
    [330, 210, 12, 0.8, 0.5],
    [40, 196, 10, 0.4, 0.2],
    [196, 204, 10, 1.3, -0.8],
    [524, 168, 8, 0.6, 0.1],
    [402, 126, 6, 0.2, -0.5],
  ];
  for (const [x, y, s, turn, rot] of COINS) {
    bubbles(ctx, x, y - s * 0.8, y - s * 5, 5, s * 0.16, 0.9, x);
    glowFast(ctx, x, y, s * 2.4, '#ffd860', 0.25);
    coin(ctx, x, y, s, { turn, rot, glint: 1 });
    if (s > 10) twinkle(ctx, x - s * 0.4, y - s * 0.3, s * 0.9, 0.9, 0.2 + r() * 0.3);
  }
}

export const TIPSTORM_CARD: CardSceneSpec = {
  id: 'tipstorm',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 140, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'coins', box: { x: 10, y: 60, w: 545, h: 190 }, draw: (ctx, r) => sinking(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f0fff8', 0.04, { warm: '#ffe0a0', cool: '#60b0c0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#04161c', 0.55),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2.3;

registerCardScene(
  TIPSTORM_CARD,
  rareLive({
    loop: 5,
    at: 2.4,
    dur: DUR,
    setup() {
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the plop: a bright ring spreading on the surface, a burst of bubbles under it
          const ring = Math.min(1, u / 0.55);
          const fa = bump(u, 0.08);
          // (the ring and the bubbles in over the beat's first 0.1 s)
          const on = rise(u, 0.1 / DUR);
          ctx.strokeStyle = rgba('#f0fffa', 0.8 * (1 - ring) * on);
          ctx.lineWidth = 2.4 * (1 - ring) + 0.6;
          for (let k = 0; k < 2; k++) {
            ctx.beginPath();
            ctx.ellipse(DROP.x, DROP.y, 8 + ring * (60 - k * 22), 2 + ring * (9 - k * 3), 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          glowFast(ctx, DROP.x, DROP.y, 46, '#e8fff0', 0.7 * fa);
          // the coin plunging: fast at first, then wobbling down, turning to catch the light
          const v = Math.min(1, u / 0.95);
          const d = 0.3 * (1 - (1 - v) ** 3) + 0.7 * v;
          const cy = DROP.y + 6 + d * 210;
          const cx = DROP.x + Math.sin(v * 9) * 10 * v;
          const s = 15 + v * 4;
          const turn = 0.6 + Math.sin(v * 14) * 0.6;
          // its trail of bubbles back up to the plop, fading as it goes
          const ta = Math.min(1, (1 - u) * 2.4) * on;
          bubbles(ctx, cx, cy - s, Math.max(DROP.y + 6, cy - 90), 7, 2.6, ta, u * 6);
          // the burst of bubbles at the plop, rising and thinning
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2;
            const rr = 6 + u * 28 * (0.4 + (i % 3) * 0.3);
            const bx = DROP.x + Math.cos(a) * rr * 1.4;
            const by = DROP.y + 10 + Math.abs(Math.sin(a)) * rr - u * 18;
            ctx.strokeStyle = rgba('#f0fffa', 0.8 * (1 - u) * on);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2);
            ctx.stroke();
          }
          if (cy < H + 20) {
            ctx.globalAlpha = Math.min(1, u / 0.04) * Math.min(1, (1 - u) / 0.12);
            glowFast(ctx, cx, cy, s * 2.6, '#ffd860', 0.35);
            coin(ctx, cx, cy, s, { turn, rot: Math.sin(v * 7) * 0.5, glint: 1 });
            if (Math.sin(v * 14) > 0.7) twinkle(ctx, cx - s * 0.3, cy - s * 0.2, s * 1.3, 1, v);
            ctx.globalAlpha = 1;
          }
        },
      };
    },
  }),
);
