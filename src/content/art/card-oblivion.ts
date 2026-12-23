// Oblivion Peel's card (Legendary: full art, layered, tilting): the pop-up book (run 10's concept gate, O1). We're down
// on the open page of an old pop-up storybook, at the paper kingdom's own height, in a study lit by one warm lamp: a
// castle of cut card with red cone roofs and its flags, hills and trees on the skyline, a village of paper houses, a
// windmill, a fence, and the river printed in silver foil winding down the page towards us; lines of type and a drop
// cap at our feet. Three paper feet stand on their tabs among the houses. A baker's peel of black glass comes down out
// of the dark, flattens and stamps the page: everything under it and a circle wider than itself (harder smacks, a
// wider reach) is gone: the houses fold flat, the ink, the foil and the print go, and the paper is left blank but for
// ghost ink, its edge burning violet with flecks of ink rising off it like ash. The peel lifts away; the page turns,
// and the village pops up again on the next. 8 s.
//
// The page and the room are still; the live code lays down the erased circle (a blank copy of the page cut to it), the
// pop-ups (each a sprite folding up and down about its base, its shadow on the page with it), the paper feet, the
// peel (its blade's face and its handle, turned and foreshortened as it tips), the turning leaf, the glints in the foil
// and the ash. Far to near: the room (depth 1), the page (0.6), the top drawing (0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate, stillMatched } from '../../art/scene/cardLive';
import { SPLIT, glowFast, lightPool } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('oblivion');

const W = 560;
const H = 600;
const LOOP = 8;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ——— the page in perspective: the camera one unit over the paper, looking along it ———

/** The horizon (the desk's far edge), the vanishing point, the lens. */
const HZ = 118;
const VX = 280;
const A = 470;
/** A point X across, Y up off the page, d away (camera heights) on the screen. */
const P = (X: number, Y: number, d: number): [number, number] => [VX + (A * X) / d, HZ + (A * (1 - Y)) / d];
/** The book's far edge (d) and its screen row. */
const FAR = 14;
const FAR_Y = HZ + A / FAR;
/** Where the peel stamps (on the page), its blade's radius and the circle it erases (wider than itself). */
const STAMP = { X: 0, d: 4.4 };
const BLADE = 1.0;
const ERASE = 1.38;
/** The lamp: up to the left, a little behind the book. */
const LAMP = { x: -60, y: -40 };
const PAPER = '#efe3c8';
const INK = '#3a2414';

/** The story's beats (s). */
const T = { down0: 0.9, down1: 2.0, stamp: 2.12, grow: 2.5, up0: 2.95, up1: 3.9, turn0: 4.7, turn1: 5.7 };

/** The circle on the page (radius R round the stamp), as a screen path. */
function circlePath(ctx: Ctx, R: number): void {
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const [x, y] = P(STAMP.X + Math.cos(a) * R, 0, STAMP.d + Math.sin(a) * R);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

// ——— the pop-ups ———

type Kind = 'castle' | 'hill' | 'tree' | 'pine' | 'house' | 'windmill' | 'fence';
interface Flat {
  kind: Kind;
  X: number;
  d: number;
  /** Size (camera heights). */
  w: number;
  h: number;
  col: string;
  seed: number;
}
const FLATS: Flat[] = [
  { kind: 'hill', X: -3.3, d: 12.5, w: 4.2, h: 1.2, col: '#7aa05a', seed: 1 },
  { kind: 'hill', X: 3.2, d: 12.8, w: 4.6, h: 1.4, col: '#86a862', seed: 2 },
  { kind: 'castle', X: -0.25, d: 11, w: 3.0, h: 3.7, col: '#a8b0c0', seed: 3 },
  { kind: 'pine', X: -2.3, d: 10, w: 0.8, h: 1.7, col: '#4a7a4a', seed: 4 },
  { kind: 'tree', X: 1.9, d: 9.6, w: 0.9, h: 1.4, col: '#6a9a4a', seed: 5 },
  { kind: 'house', X: -2.5, d: 6.3, w: 1.1, h: 1.05, col: '#e0b48a', seed: 6 },
  { kind: 'windmill', X: 2.15, d: 6.1, w: 1.0, h: 2.0, col: '#e8d8b8', seed: 7 },
  { kind: 'tree', X: 0.25, d: 5.5, w: 0.6, h: 1.05, col: '#6a9a4a', seed: 8 },
  { kind: 'house', X: -0.85, d: 4.95, w: 0.95, h: 0.95, col: '#d89a7a', seed: 9 },
  { kind: 'house', X: 0.5, d: 4.05, w: 1.0, h: 1.0, col: '#e8c890', seed: 10 },
  { kind: 'pine', X: -1.95, d: 3.7, w: 0.55, h: 1.15, col: '#4a7a4a', seed: 11 },
  { kind: 'fence', X: 1.75, d: 3.0, w: 1.1, h: 0.36, col: '#c8a070', seed: 12 },
  // (near: a tall pine at the left edge of the page, framing it)
  { kind: 'pine', X: -1.2, d: 2.05, w: 0.62, h: 1.3, col: '#3a6a3a', seed: 13 },
];
/** Is a flat inside the erased circle (it folds flat and goes with the stamp)? */
const erased = (f: Flat) => Math.hypot(f.X - STAMP.X, f.d - STAMP.d) < ERASE;
/** A flat's base on the screen, and its size there. */
const flatAt = (f: Flat) => {
  const [x, y] = P(f.X, 0, f.d);
  return { x, y, w: (A * f.w) / f.d, h: (A * f.h) / f.d };
};

/** A flat's outline in its own frame (0, 0 at its base's middle, up negative; px). */
function flatPath(g: Ctx, f: Flat, w: number, h: number, r: () => number): void {
  g.beginPath();
  const L = -w / 2;
  switch (f.kind) {
    case 'hill': {
      g.moveTo(L, 0);
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const y = -h * (0.55 + 0.45 * Math.sin(u * Math.PI)) * (0.85 + r() * 0.15);
        g.quadraticCurveTo(L + w * (u - 0.1), y - h * 0.1, L + w * u, y);
      }
      g.lineTo(-L, 0);
      break;
    }
    case 'castle': {
      // two round towers with cone roofs, a keep between with crenellations and a taller central tower
      const tw = w * 0.2;
      const pts: [number, number][] = [];
      const crenel = (x0: number, x1: number, y: number) => {
        const n = Math.max(2, Math.round((x1 - x0) / (w * 0.06)));
        for (let i = 0; i < n; i++) {
          const a = x0 + ((x1 - x0) * i) / n;
          const b = x0 + ((x1 - x0) * (i + 0.5)) / n;
          pts.push([a, y - h * 0.04], [b, y - h * 0.04], [b, y], [x0 + ((x1 - x0) * (i + 1)) / n, y]);
        }
      };
      pts.push([L, 0], [L, -h * 0.55], [L - tw * 0.1, -h * 0.55], [L + tw * 0.5, -h * 0.85], [L + tw * 1.1, -h * 0.55], [L + tw, -h * 0.55], [L + tw, -h * 0.42]);
      crenel(L + tw, -w * 0.12, -h * 0.42);
      pts.push([-w * 0.12, -h * 0.66], [-w * 0.15, -h * 0.66], [0, -h * 1.0], [w * 0.15, -h * 0.66], [w * 0.12, -h * 0.66], [w * 0.12, -h * 0.42]);
      crenel(w * 0.12, -L - tw, -h * 0.42);
      pts.push([-L - tw, -h * 0.55], [-L - tw * 1.1, -h * 0.55], [-L - tw * 0.5, -h * 0.85], [-L + tw * 0.1, -h * 0.55], [-L, -h * 0.55], [-L, 0]);
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      break;
    }
    case 'tree': {
      g.moveTo(-w * 0.08, 0);
      g.lineTo(-w * 0.07, -h * 0.4);
      for (let i = 0; i <= 9; i++) {
        const a = Math.PI * 0.62 - (i / 9) * Math.PI * 2.24;
        const rr = w * 0.5 * (0.85 + Math.sin(i * 2.3) * 0.12);
        g.quadraticCurveTo(Math.cos(a + 0.2) * rr * 1.15, -h * 0.68 - Math.sin(a + 0.2) * rr * 1.15, Math.cos(a) * rr, -h * 0.68 - Math.sin(a) * rr * 0.95);
      }
      g.lineTo(w * 0.07, -h * 0.4);
      g.lineTo(w * 0.08, 0);
      break;
    }
    case 'pine': {
      g.moveTo(-w * 0.07, 0);
      g.lineTo(-w * 0.07, -h * 0.12);
      for (let i = 0; i < 4; i++) {
        const y0 = -h * (0.12 + i * 0.2);
        const ww = w * (0.5 - i * 0.1);
        g.lineTo(-ww, y0);
        g.lineTo(-ww * 0.4, y0 - h * 0.22);
      }
      g.lineTo(0, -h);
      for (let i = 3; i >= 0; i--) {
        const y0 = -h * (0.12 + i * 0.2);
        const ww = w * (0.5 - i * 0.1);
        g.lineTo(ww * 0.4, y0 - h * 0.22);
        g.lineTo(ww, y0);
      }
      g.lineTo(w * 0.07, -h * 0.12);
      g.lineTo(w * 0.07, 0);
      break;
    }
    case 'house': {
      g.moveTo(L, 0);
      g.lineTo(L, -h * 0.55);
      g.lineTo(L - w * 0.06, -h * 0.55);
      g.lineTo(0, -h);
      g.lineTo(-L + w * 0.06, -h * 0.55);
      g.lineTo(-L, -h * 0.55);
      g.lineTo(-L, 0);
      // its chimney
      g.moveTo(w * 0.18, -h * 0.82);
      g.lineTo(w * 0.18, -h * 0.98);
      g.lineTo(w * 0.3, -h * 0.98);
      g.lineTo(w * 0.3, -h * 0.68);
      break;
    }
    case 'windmill': {
      g.moveTo(-w * 0.3, 0);
      g.lineTo(-w * 0.18, -h * 0.62);
      g.lineTo(0, -h * 0.74);
      g.lineTo(w * 0.18, -h * 0.62);
      g.lineTo(w * 0.3, 0);
      break;
    }
    case 'fence': {
      const n = 6;
      g.moveTo(L, 0);
      for (let i = 0; i < n; i++) {
        const x0 = L + (w / n) * i + w * 0.02;
        const x1 = x0 + (w / n) * 0.62;
        g.lineTo(x0, 0);
        g.lineTo(x0, -h * 0.85);
        g.lineTo((x0 + x1) / 2, -h);
        g.lineTo(x1, -h * 0.85);
        g.lineTo(x1, -h * 0.62);
        g.lineTo(x1 + (w / n) * 0.38, -h * 0.62);
        g.lineTo(x1 + (w / n) * 0.38, -h * 0.4);
        g.lineTo(x1, -h * 0.4);
        g.lineTo(x1, 0);
      }
      g.lineTo(-L, 0);
      break;
    }
  }
  g.closePath();
}

/** The windmill's sails (drawn apart: they turn). */
function sails(g: Ctx, x: number, y: number, len: number, ang: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.fillStyle = '#f4ead4';
    g.strokeStyle = rgba(INK, 0.85);
    g.lineWidth = 1;
    g.beginPath();
    g.rect(len * 0.12, -len * 0.09, len * 0.88, len * 0.18);
    g.fill();
    g.stroke();
    // its lattice
    g.beginPath();
    for (let k = 1; k < 5; k++) {
      g.moveTo(len * (0.12 + k * 0.176), -len * 0.09);
      g.lineTo(len * (0.12 + k * 0.176), len * 0.09);
    }
    g.lineWidth = 0.6;
    g.stroke();
  }
  g.fillStyle = '#5a3a20';
  g.beginPath();
  g.arc(0, 0, len * 0.08, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** A pop-up flat, painted once: printed card (a watercolour wash, the ink drawn over it, its details), cut out along
 *  its outline (the paper's thickness catching the lamp on its upper left), its fold tab, and its shadow cast on the
 *  page forward and to the right. Its base's middle at (ox, oy) on the canvas. */
const flatC = C.map<number, { c: HTMLCanvasElement; ox: number; oy: number }>();
function flatImg(i: number): { c: HTMLCanvasElement; ox: number; oy: number } {
  const got = flatC.get(i);
  if (got) return got;
  const f = FLATS[i];
  const { w: fw, h: fh } = flatAt(f);
  const pad = 6;
  const shX = fh * 0.5;
  const shY = fh * 0.16;
  const cw = Math.ceil(fw + shX + pad * 2 + 6);
  const ch = Math.ceil(fh * 1.05 + shY + pad * 2);
  const [c, g] = makeCanvas(cw, ch);
  const ox = pad + fw / 2 + 2;
  const oy = pad + fh * 1.05;
  const r = rng(f.seed * 97 + 13);
  const path = () => flatPath(g, f, fw, fh, rng(f.seed * 31 + 7));
  g.translate(ox, oy);
  // its shadow on the page: the outline laid down forward and to the right, soft, darkest at the base
  g.save();
  g.transform(1, 0, -0.5, -0.16, 0, 0);
  g.filter = `blur(${Math.max(1, fh * 0.03).toFixed(1)}px)`;
  path();
  const sg = g.createLinearGradient(0, 0, 0, -fh);
  sg.addColorStop(0, rgba('#2a1608', 0.42));
  sg.addColorStop(1, rgba('#2a1608', 0.12));
  g.fillStyle = sg;
  g.fill();
  g.restore();
  // the fold tab lying on the page under it
  g.fillStyle = shade(PAPER, -0.12);
  g.beginPath();
  g.moveTo(-fw * 0.42, 0);
  g.lineTo(fw * 0.42, 0);
  g.lineTo(fw * 0.46, fh * 0.035);
  g.lineTo(-fw * 0.38, fh * 0.035);
  g.closePath();
  g.fill();
  // the paper's edge: a cream line catching the lamp up and to the left, a dark one on the far side
  g.save();
  g.translate(-0.8, -0.8);
  path();
  g.fillStyle = '#fff6e0';
  g.fill();
  g.restore();
  g.save();
  g.translate(0.9, 0.6);
  path();
  g.fillStyle = shade(f.col, -0.6);
  g.fill();
  g.restore();
  // the wash: the paper, its colour laid in a wet wash pooling darker at its edges, lighter where the lamp falls
  g.save();
  path();
  g.clip();
  g.fillStyle = PAPER;
  g.fillRect(-fw, -fh * 1.2, fw * 2, fh * 1.4);
  const wash = g.createLinearGradient(-fw / 2, -fh, fw / 2, 0);
  wash.addColorStop(0, mix(f.col, '#fff4dc', 0.3));
  wash.addColorStop(1, shade(f.col, -0.18));
  g.globalAlpha = 0.85;
  g.fillStyle = wash;
  g.fillRect(-fw, -fh * 1.2, fw * 2, fh * 1.4);
  g.globalAlpha = 1;
  // blooms of the wash
  for (let k = 0; k < 7; k++) {
    const bx = (r() - 0.5) * fw;
    const by = -r() * fh;
    const br = fw * (0.15 + r() * 0.25);
    const bg = g.createRadialGradient(bx, by, 0, bx, by, br);
    const dk = r() < 0.5;
    bg.addColorStop(0, rgba(dk ? shade(f.col, -0.3) : '#fff8e8', 0.22));
    bg.addColorStop(1, rgba(dk ? shade(f.col, -0.3) : '#fff8e8', 0));
    g.fillStyle = bg;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  // the details printed on it
  g.strokeStyle = rgba(INK, 0.8);
  g.fillStyle = rgba(INK, 0.75);
  g.lineWidth = Math.max(0.6, fw * 0.008);
  detail(g, f, fw, fh, r);
  // the paper's grain
  texture(g, 'paper', (m) => m.fillRect(-fw, -fh * 1.2, fw * 2, fh * 1.4), { x: -fw, y: -fh * 1.2, w: fw * 2, h: fh * 1.4 }, { alpha: 0.5, scale: 90 });


  // the lamp along its upper left, the shade on its right
  const lg = g.createLinearGradient(-fw / 2, 0, fw / 2, 0);
  lg.addColorStop(0, rgba('#ffd890', 0.16));
  lg.addColorStop(0.6, rgba('#ffd890', 0));
  lg.addColorStop(1, rgba('#1a0c20', 0.22));
  g.fillStyle = lg;
  g.fillRect(-fw, -fh * 1.2, fw * 2, fh * 1.4);
  g.restore();
  // its ink outline, broken a little as printed line is
  path();
  g.strokeStyle = rgba(INK, 0.9);
  g.lineWidth = Math.max(0.8, fw * 0.012);
  g.stroke();
  const out = { c, ox, oy };
  flatC.set(i, out);
  return out;
}

/** What's printed on a flat. */
function detail(g: Ctx, f: Flat, w: number, h: number, r: () => number): void {
  const line = (pts: [number, number][]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  switch (f.kind) {
    case 'castle': {
      // the stone in courses, the roofs red, a gate, arrow slits, flags
      const roof = (x: number, y0: number, y1: number, hw: number) => {
        g.save();
        g.fillStyle = rgba('#c0402a', 0.85);
        g.beginPath();
        g.moveTo(x - hw, y0);
        g.lineTo(x, y1);
        g.lineTo(x + hw, y0);
        g.closePath();
        g.fill();
        g.strokeStyle = rgba('#5a1a10', 0.6);
        for (let k = 1; k < 5; k++) line([[x - hw * (k / 5), y0 - (y0 - y1) * (1 - k / 5)], [x, y0 + (y1 - y0) * 0.02]]);
        g.restore();
      };
      const tw = w * 0.2;
      roof(-w / 2 + tw * 0.5, -h * 0.55, -h * 0.85, tw * 0.6);
      roof(w / 2 - tw * 0.5, -h * 0.55, -h * 0.85, tw * 0.6);
      roof(0, -h * 0.66, -h * 1.0, w * 0.15);
      g.save();
      g.strokeStyle = rgba(INK, 0.28);
      for (let y = -h * 0.04; y > -h * 0.6; y -= h * 0.05) {
        const off = (Math.round(y / (h * 0.05)) % 2) * w * 0.03;
        line([[-w / 2, y], [w / 2, y]]);
        for (let x = -w / 2 + off; x < w / 2; x += w * 0.06) line([[x, y], [x, y - h * 0.05]]);
      }
      g.restore();
      g.fillStyle = rgba('#3a2010', 0.85);
      g.beginPath();
      g.moveTo(-w * 0.07, 0);
      g.lineTo(-w * 0.07, -h * 0.16);
      g.quadraticCurveTo(0, -h * 0.25, w * 0.07, -h * 0.16);
      g.lineTo(w * 0.07, 0);
      g.fill();
      for (const sx of [-w * 0.4, -w * 0.3, w * 0.3, w * 0.4, -w * 0.03, w * 0.03]) {
        g.fillRect(sx - w * 0.008, -h * (sx === -w * 0.03 || sx === w * 0.03 ? 0.55 : 0.45), w * 0.016, h * 0.05);
      }
      break;
    }
    case 'hill': {
      g.save();
      g.strokeStyle = rgba(shade(f.col, -0.5), 0.35);
      for (let k = 0; k < 18; k++) {
        const x = (r() - 0.5) * w * 0.9;
        const y = -r() * h * 0.6;
        line([[x, y], [x + w * 0.02, y - h * 0.04]]);
      }
      g.restore();
      break;
    }
    case 'tree':
    case 'pine': {
      g.save();
      g.fillStyle = rgba('#5a3a1a', 0.8);
      g.fillRect(-w * 0.07, -h * 0.4, w * 0.14, h * 0.4);
      g.strokeStyle = rgba(shade(f.col, -0.5), 0.5);
      for (let k = 0; k < 10; k++) {
        const x = (r() - 0.5) * w * 0.6;
        const y = -h * (0.5 + r() * 0.4);
        g.beginPath();
        g.arc(x, y, w * 0.07, Math.PI * 0.1, Math.PI * 0.9);
        g.stroke();
      }
      g.restore();
      break;
    }
    case 'house': {
      g.save();
      g.fillStyle = rgba('#a8402a', 0.85);
      g.beginPath();
      g.moveTo(-w / 2 - w * 0.06, -h * 0.55);
      g.lineTo(0, -h);
      g.lineTo(w / 2 + w * 0.06, -h * 0.55);
      g.closePath();
      g.fill();
      g.strokeStyle = rgba('#4a140a', 0.5);
      for (let k = 1; k < 4; k++) line([[-w / 2 + (w * k) / 8, -h * (0.55 + 0.09 * k)], [w / 2 - (w * k) / 8, -h * (0.55 + 0.09 * k)]]);
      g.restore();
      // a door and windows lit warm
      g.fillStyle = rgba('#5a3018', 0.9);
      g.fillRect(-w * 0.08, -h * 0.28, w * 0.16, h * 0.28);
      for (const wx of [-w * 0.3, w * 0.18]) {
        g.fillStyle = rgba('#ffd070', 0.9);
        g.fillRect(wx, -h * 0.45, w * 0.13, h * 0.13);
        g.strokeRect(wx, -h * 0.45, w * 0.13, h * 0.13);
        line([[wx + w * 0.065, -h * 0.45], [wx + w * 0.065, -h * 0.32]]);
      }
      break;
    }
    case 'windmill': {
      g.fillStyle = rgba('#5a3018', 0.9);
      g.fillRect(-w * 0.06, -h * 0.18, w * 0.12, h * 0.18);
      g.save();
      g.strokeStyle = rgba(INK, 0.3);
      for (let y = -h * 0.08; y > -h * 0.6; y -= h * 0.07) line([[-w * 0.28, y], [w * 0.28, y]]);
      g.restore();
      break;
    }
    case 'fence': {
      g.save();
      g.strokeStyle = rgba(INK, 0.35);
      for (let x = -w / 2; x < w / 2; x += w * 0.04) line([[x, -h * 0.05], [x, -h * 0.3]]);
      g.restore();
      break;
    }
  }
}

/** The paper feet: three of the roster on paper tabs, cut out with a white border. */
const PFEET = [
  { id: 'bob', X: -1.75, d: 5.3, w: 0.58 },
  { id: 'patty', X: 1.62, d: 4.75, w: 0.58 },
  { id: 'baby', X: 1.05, d: 6.6, w: 0.5 },
];
const pfootC = C.map<number, { c: HTMLCanvasElement; ox: number; oy: number }>();
function pfootImg(i: number): { c: HTMLCanvasElement; ox: number; oy: number } {
  const got = pfootC.get(i);
  if (got) return got;
  const pf = PFEET[i];
  const fw = (A * pf.w) / pf.d;
  const cw = Math.ceil(fw * 1.5);
  const chh = Math.ceil(fw * 1.6);
  const [fc, fx] = makeCanvas(cw, chh);
  const ox = cw / 2;
  const oy = chh - 6;
  drawFigure(fx, pf.id, STANCES.rest, ox, oy - fw * 0.06, fw, { leg: 40 });
  // (the leg ends in a cut edge: the cut-out stops part way up)
  // (the cut-out ends in a rounded top across the leg)
  fx.globalCompositeOperation = 'destination-in';
  fx.fillStyle = '#000';
  fx.beginPath();
  fx.moveTo(0, chh);
  fx.lineTo(0, fw * 0.5);
  fx.quadraticCurveTo(cw / 2, fw * 0.05, cw, fw * 0.5);
  fx.lineTo(cw, chh);
  fx.closePath();
  fx.fill();
  fx.globalCompositeOperation = 'source-over';
  const [c, g] = makeCanvas(cw, chh);
  // its shadow on the page
  g.save();
  g.translate(ox, oy);
  g.transform(1, 0, -0.5, -0.16, 0, 0);
  g.translate(-ox, -oy);
  g.filter = 'blur(1.2px)';
  g.globalAlpha = 0.35;
  g.drawImage(fc, 0, 0);
  g.restore();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = '#2a1608';
  g.fillRect(0, 0, cw, chh);
  g.globalCompositeOperation = 'source-over';
  // the white border: the figure's alpha spread a little, in paper
  const [bc, bx] = makeCanvas(cw, chh);
  for (let a = 0; a < 8; a++) bx.drawImage(fc, Math.cos((a / 8) * Math.PI * 2) * 2.2, Math.sin((a / 8) * Math.PI * 2) * 2.2);
  bx.globalCompositeOperation = 'source-in';
  bx.fillStyle = '#fbf3e2';
  bx.fillRect(0, 0, cw, chh);
  g.drawImage(bc, 0, 0);
  g.drawImage(fc, 0, 0);
  // its tab
  g.fillStyle = shade(PAPER, -0.12);
  g.fillRect(ox - fw * 0.35, oy, fw * 0.7, 3);
  const out = { c, ox, oy };
  pfootC.set(i, out);
  return out;
}

// ——— the room and the page ———

function room(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, FAR_Y + 10);
  g.addColorStop(0, '#0c0706');
  g.addColorStop(1, '#1c120c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, FAR_Y + 10);
  const r = rng(41);
  // shelves of books far off, out of focus: soft spines in the dark
  ctx.save();
  ctx.filter = 'blur(5px)';
  for (let row = 0; row < 3; row++) {
    const y0 = -10 + row * 46;
    let x = 160 + r() * 30;
    while (x < W + 20) {
      const bw = 8 + r() * 12;
      const bh = 30 + r() * 12;
      ctx.fillStyle = rgba(mix(['#5a2a1a', '#2a3a4a', '#4a3a1a', '#3a1a2a'][Math.floor(r() * 4)], '#1a1008', 0.4), 0.7);
      ctx.fillRect(x, y0 + 44 - bh, bw, bh);
      x += bw + 1 + (r() < 0.1 ? 14 : 0);
    }
    ctx.fillStyle = rgba('#3a2414', 0.8);
    ctx.fillRect(140, y0 + 44, W, 5);
  }
  ctx.restore();
  // the lamp up to the left, its glow
  lightPool(ctx, LAMP.x + 80, LAMP.y + 60, 260, 190, '#ffa850', 0.32);
  lightPool(ctx, LAMP.x + 70, LAMP.y + 50, 100, 80, '#fff0c8', 0.45);
  // bokeh off the brass and the glass
  for (let i = 0; i < 9; i++) glowFast(ctx, 160 + r() * 380, 10 + r() * 90, 6 + r() * 10, i % 3 ? '#ffc070' : '#c8a0ff', 0.12 + r() * 0.12);
  // the desk beyond the book's far edge
  const dg = ctx.createLinearGradient(0, HZ - 4, 0, FAR_Y);
  dg.addColorStop(0, '#24140c');
  dg.addColorStop(1, '#3a2214');
  ctx.fillStyle = dg;
  ctx.fillRect(0, HZ - 4, W, FAR_Y - HZ + 4);
  lightPool(ctx, 120, FAR_Y - 8, 260, 22, '#ffb060', 0.25);
}

/** The river's middle line on the page: from behind the castle, winding down the page past the stamp, out at our left. */
const RIVER: [number, number][] = [
  [0.9, 13],
  [1.3, 10],
  [0.6, 8.2],
  [-0.4, 6.8],
  [-0.2, 5.4],
  [0.5, 4.3],
  [0.3, 3.3],
  [-0.6, 2.4],
  [-1.6, 1.7],
  [-2.6, 1.1],
  [-3.6, 0.8],
];
const RIVER_W = 0.36;
function riverPath(ctx: Ctx): void {
  const side = (s: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < RIVER.length; i++) {
      const [X, d] = RIVER[i];
      const [X2, d2] = RIVER[Math.min(RIVER.length - 1, i + 1)];
      const [X0, d0] = RIVER[Math.max(0, i - 1)];
      const tx = X2 - X0;
      const td = d2 - d0;
      const l = Math.hypot(tx, td) || 1;
      const ww = RIVER_W * (0.7 + 0.3 * (1 - i / RIVER.length));
      pts.push(P(X + (-td / l) * ww * s, 0, d + (tx / l) * ww * s));
    }
    return pts;
  };
  const a = side(1);
  const b = side(-1).reverse();
  ctx.beginPath();
  [...a, ...b].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** The page's paper alone (its grain, the lamp's pool, the shade towards its far edge), from its own stream (so the
 *  blank copy under the erased circle matches it). */
function paper(ctx: Ctx): void {
  const r = rng(77);
  const box = { x: 0, y: FAR_Y, w: W, h: H - FAR_Y };
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  surface(ctx, r, box, PAPER, { vary: 0.35, warm: '#fff2d8', cool: '#c8b898', cells: 5, grain: 0.2, strokes: 0.1 });
  texture(ctx, 'paper', (m) => m.fillRect(box.x, box.y, box.w, box.h), box, { alpha: 0.55, scale: 160 });
  // the lamp's pool, warm, falling off to the right and towards the far edge
  lightPool(ctx, 150, 330, 420, 260, '#fff0c8', 0.35);
  const sh = ctx.createLinearGradient(0, 0, W, 0);
  sh.addColorStop(0, rgba('#1a0c08', 0));
  sh.addColorStop(0.55, rgba('#1a0c08', 0.04));
  sh.addColorStop(1, rgba('#1a0c08', 0.3));
  ctx.fillStyle = sh;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  const fg = ctx.createLinearGradient(0, FAR_Y, 0, FAR_Y + 70);
  fg.addColorStop(0, rgba('#2a1608', 0.4));
  fg.addColorStop(1, rgba('#2a1608', 0));
  ctx.fillStyle = fg;
  ctx.fillRect(box.x, FAR_Y, box.w, 70);
  ctx.restore();
}

/** The river's foil: silver leaf pressed into the page, crinkled into little facets, each catching the lamp or the dark
 *  of the room (painted pixel by pixel over the page below the far edge; the river's outline cuts it). */
function foil(): HTMLCanvasElement {
  const y0 = Math.floor(FAR_Y);
  const fw = W;
  const fh = H - y0;
  const [c, g] = makeCanvas(fw, fh);
  const img = g.createImageData(fw, fh);
  const d = img.data;
  // (value noise from a table of random values, 256 a side: no trig per lookup)
  const tr = rng(57);
  const TAB = new Float32Array(256 * 256).map(() => tr());
  const h = (i: number, j: number) => TAB[((j & 255) << 8) | (i & 255)];
  const n = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const a = h(xi, yi);
    const b = h(xi + 1, yi);
    const cc = h(xi, yi + 1);
    const dd = h(xi + 1, yi + 1);
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    return a + (b - a) * u + (cc - a) * v + (a - b - cc + dd) * u * v;
  };
  for (let j = 0; j < fh; j++) {
    const y = y0 + j;
    const dist = A / Math.max(1, y - HZ);
    for (let i = 0; i < fw; i++) {
      // (its crinkles in the page's own measure: finer with distance)
      const X = ((i - VX) * dist) / A;
      const u = X * 9;
      const v = dist * 9;
      const e = 0.05;
      const h0 = n(u, v) + 0.5 * n(u * 2.3, v * 2.3);
      const hx = n(u + e, v) + 0.5 * n((u + e) * 2.3, v * 2.3) - h0;
      const hy = n(u, v + e) + 0.5 * n(u * 2.3, (v + e) * 2.3) - h0;
      // (a facet turned towards the lamp's mirror image flashes; one turned away shows the dark room)
      const nx = (hx / e) * 0.35;
      const ny = (hy / e) * 0.35;
      const spec = Math.max(0, 1 - Math.hypot(nx + 0.35, ny - 0.15) * 1.6) ** 3;
      const base = 0.35 + 0.35 * (0.5 + nx * 0.4 - ny * 0.3);
      const warm = Math.max(0, 1 - Math.hypot((i - 130) / 260, (y - 430) / 140));
      const p = (j * fw + i) * 4;
      d[p] = Math.min(255, (base * 170 + 40 + spec * 255 + warm * 70) * 0.95);
      d[p + 1] = Math.min(255, base * 185 + 45 + spec * 240 + warm * 50);
      d[p + 2] = Math.min(255, base * 215 + 60 + spec * 210 + warm * 20);
      d[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** What's printed on the page: fields in washes, a road in ink, the foil river, the story's type and a drop cap. */
function print(ctx: Ctx, r: () => number, ghost = false): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, FAR_Y, W, H - FAR_Y);
  ctx.clip();
  // fields: washes laid in patches on the page
  const quad = (X0: number, d0: number, X1: number, d1: number, col: string, a: number) => {
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    const pts = [P(X0, 0, d0), P(X1, 0, d0), P(X1, 0, d1), P(X0, 0, d1)];
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  for (let i = 0; i < 60; i++) {
    const d0 = 1.0 + r() * 11;
    const X0 = (r() - 0.5) * 8;
    quad(X0, d0, X0 + 0.7 + r() * 1.3, d0 + 0.4 + r() * 1.2, ['#8ab060', '#d0b860', '#98c078', '#e0c880', '#a8a050'][i % 5], 0.22 + r() * 0.16);
  }
  // furrows across the fields, in ink, and little printed trees and tufts all over the countryside
  ctx.strokeStyle = rgba(INK, 0.22);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 120; i++) {
    const d = 2.4 + r() * 9;
    const X = (r() - 0.5) * 7;
    const [x0, y0] = P(X, 0, d);
    const [x1, y1] = P(X + 0.35, 0, d);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const d = 2.3 + r() * 9;
    const X = (r() - 0.5) * 7;
    const [x, y] = P(X, 0, d);
    const s = (A * 0.09) / d;
    ctx.fillStyle = rgba(['#5a8a40', '#4a7a3a', '#7a9a48'][i % 3], 0.7);
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.9, s * 0.7, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.35);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  // the road: a dashed ink line from the castle gate down to the fence
  ctx.strokeStyle = rgba(INK, 0.5);
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const d = lerp(10.8, 2.6, u);
    const X = -0.25 + Math.sin(u * 3.2) * 0.8 + u * 1.9;
    const [x, y] = P(X, 0, d);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // the river: silver foil pressed into the page, crinkled, catching the lamp in streaks and the dark room
  ctx.save();
  riverPath(ctx);
  ctx.clip();
  if (ghost) {
    ctx.fillStyle = '#8a9ab0';
    ctx.fillRect(0, FAR_Y, W, H - FAR_Y);
  } else ctx.drawImage(foil(), 0, Math.floor(FAR_Y));
  ctx.restore();
  riverPath(ctx);
  ctx.strokeStyle = rgba(INK, 0.55);
  ctx.lineWidth = 1;
  ctx.stroke();
  // the story's type: lines of it in perspective on the near page, a drop cap
  const STORY = ['nce upon a time, in a', 'kingdom made of paper,', 'there lived a village of brave', 'little feet. They stomped and', 'they hopped, and every night', 'the moon came out to watch', 'them dance by the river, until', 'the night the peel came down', 'and the page was left white.'];
  ctx.fillStyle = rgba('#2a1a10', 0.3);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = '40px Georgia, serif';
  STORY.forEach((line, k) => {
    const d = 2.0 - k * 0.105;
    const X = k < 3 ? 0.28 : -0.32;
    const [x0, y0] = P(X, 0, d);
    // (lying on the page: its width by the distance, its height by the distance squared)
    const sx = (A * 0.046) / d / 40;
    const sy = (A * 0.046) / (d * d) / 40;
    ctx.save();
    ctx.translate(x0, y0);
    ctx.scale(sx, sy * 1.6);
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });
  // the drop cap: a red O with a vine curling through it
  const [cx, cy] = P(-0.05, 0, 1.86);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.1, 0.45);
  ctx.font = 'bold 74px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = rgba('#a8281a', 0.8);
  ctx.fillText('O', 0, -10);
  ctx.strokeStyle = rgba('#3a6a2a', 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-40, 10);
  ctx.bezierCurveTo(-20, -40, 20, 30, 40, -30);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** The page as printed (the still's and the live page's). */
function page(ctx: Ctx): void {
  paper(ctx);
  print(ctx, rng(91));
  // the book's far edge: the stacked edges of its pages, lit
  ctx.fillStyle = '#d8c8a8';
  ctx.fillRect(0, FAR_Y - 1, W, 2);
  ctx.strokeStyle = rgba('#8a7458', 0.5);
  ctx.lineWidth = 0.6;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(0, FAR_Y + 1 + k * 1.2);
    ctx.lineTo(W, FAR_Y + 1 + k * 1.2);
    ctx.stroke();
  }
}

/** The erased circle's paper: the page's paper blank but for ghost ink (the print a breath of itself, the flats that
 *  stood there their outlines lying flat), painted once over the circle's box. */
const ER_BOX = (() => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(P(STAMP.X + Math.cos(a) * ERASE * 1.02, 0, STAMP.d + Math.sin(a) * ERASE * 1.02));
  }
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0])));
  const y0 = Math.floor(Math.min(...pts.map((p) => p[1])));
  return { x: x0, y: y0, w: Math.ceil(Math.max(...pts.map((p) => p[0]))) - x0 + 2, h: Math.ceil(Math.max(...pts.map((p) => p[1]))) - y0 + 2 };
})();
const blankC = C.slot<HTMLCanvasElement>();
function blankImg(): HTMLCanvasElement {
  if (blankC.v) return blankC.v;
  const b = ER_BOX;
  const [c, g] = makeCanvas(b.w, b.h);
  g.translate(-b.x, -b.y);
  paper(g);
  // the print, a ghost
  g.save();
  g.globalAlpha = 0.24;
  g.filter = 'grayscale(1) blur(0.6px)';
  print(g, rng(91), true);
  g.restore();
  // the flats that stood here, their outlines lying flat on the paper
  g.save();
  g.strokeStyle = rgba(INK, 0.32);
  g.lineWidth = 1;
  FLATS.forEach((f) => {
    if (!erased(f)) return;
    const at = flatAt(f);
    g.save();
    g.translate(at.x, at.y);
    g.scale(1, -0.18);
    flatPath(g, f, at.w, at.h, rng(f.seed * 31 + 7));
    g.stroke();
    g.restore();
  });
  g.restore();
  // (fresh paper, never printed: a breath brighter than the page round it)
  // (paper that was never printed: the page's own, a shade cleaner)
  // a faint violet bloom left in the paper
  lightPool(g, ...P(STAMP.X, 0, STAMP.d), 130, 34, '#c8a0ff', 0.12);
  blankC.v = c;
  return c;
}

// ——— the peel ———

/** Its blade's face (black glass: violet in its depths, the lamp in a broad warm sweep, a hard rim), painted once at its
 *  largest; and its handle. */
const BLADE_PX = 230;
const bladeC = C.slot<HTMLCanvasElement>();
function bladeImg(): HTMLCanvasElement {
  if (bladeC.v) return bladeC.v;
  const S = BLADE_PX;
  const [c, g] = makeCanvas(S, S);
  const R = S / 2 - 3;
  g.translate(S / 2, S / 2);
  // (a baker's peel: a broad blade, its front edge a little rounded, its shoulders drawn in to the handle's neck)
  const disc = () => {
    g.beginPath();
    g.moveTo(-R * 0.92, R * 0.2);
    g.quadraticCurveTo(-R * 0.96, R * 0.96, 0, R * 0.98);
    g.quadraticCurveTo(R * 0.96, R * 0.96, R * 0.92, R * 0.2);
    g.lineTo(R * 0.86, -R * 0.42);
    g.quadraticCurveTo(R * 0.72, -R * 0.86, R * 0.15, -R * 0.98);
    g.lineTo(-R * 0.15, -R * 0.98);
    g.quadraticCurveTo(-R * 0.72, -R * 0.86, -R * 0.86, -R * 0.42);
    g.closePath();
  };
  // the glass: a flat plate of polished obsidian, black with violet in its depths
  const body = g.createLinearGradient(-R, -R, R, R);
  body.addColorStop(0, '#1e1030');
  body.addColorStop(0.5, '#0a0512');
  body.addColorStop(1, '#040208');
  disc();
  g.fillStyle = body;
  g.fill();
  g.save();
  disc();
  g.clip();
  // what it mirrors: the lit page under it along its near edge, the lamp up to the left, the dark of the room
  const pg = g.createLinearGradient(0, R * 0.2, 0, R);
  pg.addColorStop(0, rgba('#f0e0c0', 0));
  pg.addColorStop(1, rgba('#f0e0c0', 0.26));
  g.fillStyle = pg;
  g.fillRect(-R, -R, R * 2, R * 2);
  g.save();
  g.filter = 'blur(6px)';
  g.fillStyle = rgba('#ffc878', 0.42);
  g.fillRect(-R * 0.75, -R * 0.62, R * 0.32, R * 0.42);
  g.restore();
  // two hard streaks across it (the window of the lamp's shade), parallel: a flat plate, not a dome
  g.save();
  g.rotate(-0.55);
  for (const [y, wd, a] of [
    [-R * 0.18, R * 0.07, 0.4],
    [-R * 0.02, R * 0.025, 0.3],
  ] as const) {
    const sg = g.createLinearGradient(0, y - wd, 0, y + wd);
    sg.addColorStop(0, rgba('#fff4e0', 0));
    sg.addColorStop(0.5, rgba('#fff4e0', a));
    sg.addColorStop(1, rgba('#fff4e0', 0));
    g.fillStyle = sg;
    g.fillRect(-R * 1.5, y - wd, R * 3, wd * 2);
  }
  g.restore();
  // its knapped edge: a bevel of shell-shaped chips all round, catching the light in scallops
  disc();
  g.lineWidth = R * 0.14;
  g.setLineDash([R * 0.1, R * 0.06]);
  g.strokeStyle = rgba('#c8a8ff', 0.18);
  g.stroke();
  g.lineDashOffset = R * 0.05;
  g.lineWidth = R * 0.07;
  g.strokeStyle = rgba('#000000', 0.45);
  g.stroke();
  g.setLineDash([]);
  // violet glowing up from inside at the edge
  disc();
  g.lineWidth = R * 0.22;
  g.strokeStyle = rgba('#6a2aff', 0.16);
  g.stroke();
  g.restore();
  // its edge: polished, white where the lamp is, violet round the rest
  disc();
  g.lineWidth = 3;
  const rim = g.createLinearGradient(-R, -R, R, R);
  rim.addColorStop(0, '#fff0e0');
  rim.addColorStop(0.35, '#b07aff');
  rim.addColorStop(1, '#3a1a6a');
  g.strokeStyle = rim;
  g.stroke();
  bladeC.v = c;
  return c;
}

/** The peel at time t: its blade's height over the page and its tip towards us (0 flat … ~1.1). */
function peelAt(t: number): { Y: number; tip: number; on: boolean; back: number } {
  if (t < T.down0 || t > T.up1 + 0.2) return { Y: 6, tip: 1, on: false, back: 0 };
  if (t < T.down1) {
    const u = (t - T.down0) / (T.down1 - T.down0);
    return { Y: lerp(5.2, 0.55, u * u * (2 - u)), tip: 1.05, on: true, back: 0 };
  }
  if (t < T.stamp) {
    const u = (t - T.down1) / (T.stamp - T.down1);
    return { Y: lerp(0.55, 0, u * u), tip: lerp(1.05, 0, u), on: true, back: 0 };
  }
  if (t < T.up0) return { Y: 0, tip: 0, on: true, back: 0 };
  const u = sstep(T.up0, T.up1, t);
  // (lifting up and back over the village, its face turning to us: the blank it left in front of it)
  return { Y: lerp(0, 4.2, u ** 1.4), tip: lerp(0, 1.15, Math.sqrt(u)), on: true, back: 3.2 * Math.sqrt(u) };
}

/** Draw the peel: its shadow on the page, its handle, its blade (foreshortened as it tips). */
function drawPeel(ctx: Ctx, t: number): void {
  const s = peelAt(t);
  if (!s.on) return;
  const d = STAMP.d + s.back;
  // its shadow on the page: wider and softer the higher it is
  const near = sat(1 - s.Y / 5);
  const [sx, sy] = P(STAMP.X + 0.25, 0, d + 0.15);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale((A * BLADE * (1 + s.Y * 0.25)) / d, ((A * BLADE * (1 + s.Y * 0.25)) / d) * 0.24);
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  sg.addColorStop(0, rgba('#1a0820', 0.5 * near));
  sg.addColorStop(0.7, rgba('#1a0820', 0.3 * near));
  sg.addColorStop(1, rgba('#1a0820', 0));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // the blade's plane: across, and along (u: tipped up towards us by `tip`)
  const ca = Math.cos(s.tip);
  const sa = Math.sin(s.tip);
  const at = (a: number, b: number): [number, number] => P(STAMP.X + a, s.Y + sa * b, d + ca * b);
  // the handle: from the blade's far edge on along its plane, black glass, off the card
  const [h0x, h0y] = at(0, BLADE * 0.95);
  const [h1x, h1y] = at(0, BLADE + 5);
  const hw0 = (A * 0.17) / (d + ca * BLADE);
  const hw1 = (A * 0.17) / (d + ca * (BLADE + 5));
  const ang = Math.atan2(h1y - h0y, h1x - h0x) + Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(h0x + Math.cos(ang) * hw0, h0y + Math.sin(ang) * hw0);
  ctx.lineTo(h1x + Math.cos(ang) * hw1, h1y + Math.sin(ang) * hw1);
  ctx.lineTo(h1x - Math.cos(ang) * hw1, h1y - Math.sin(ang) * hw1);
  ctx.lineTo(h0x - Math.cos(ang) * hw0, h0y - Math.sin(ang) * hw0);
  ctx.closePath();
  const hg = ctx.createLinearGradient(h0x + Math.cos(ang) * hw0, h0y + Math.sin(ang) * hw0, h0x - Math.cos(ang) * hw0, h0y - Math.sin(ang) * hw0);
  hg.addColorStop(0, '#3a2a4a');
  hg.addColorStop(0.3, '#fff0e0');
  hg.addColorStop(0.42, '#2a1a3a');
  hg.addColorStop(1, '#05020a');
  ctx.fillStyle = hg;
  ctx.fill();
  // the blade: an ellipse through its plane's corners
  const [cx] = at(0, 0);
  const [, ty] = at(0, BLADE);
  const [, by] = at(0, -BLADE);
  const rx = (A * BLADE) / d;
  const ry = Math.max(2, Math.abs(by - ty) / 2);
  const img = bladeImg();
  ctx.save();
  ctx.translate(cx, (ty + by) / 2);
  ctx.scale((rx * 2) / BLADE_PX, (ry * 2) / BLADE_PX);
  ctx.drawImage(img, -BLADE_PX / 2, -BLADE_PX / 2);
  ctx.restore();
  // its rim glowing violet as it comes down on the page and presses
  const press = t >= T.down1 && t < T.up0 + 0.3 ? sstep(T.down1, T.stamp, t) * (1 - sstep(T.up0, T.up0 + 0.3, t)) : 0;
  if (press > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#b07aff', 0.5 * press);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, (ty + by) / 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ——— the live state ———

/** How far the erased circle has spread (0: none, 1: its full reach), and its burning edge's heat. */
function eraseAt(t: number): { k: number; edge: number } {
  if (t < T.stamp || t > T.turn1 + 0.1) return { k: 0, edge: 0 };
  const u = sat((t - T.stamp) / (T.grow - T.stamp));
  const k = BLADE / ERASE + (1 - BLADE / ERASE) * (1 - (1 - u) ** 3);
  return { k, edge: 0.55 + 0.45 * Math.exp(-(t - T.stamp) * 0.9) };
}

/** The leaf turning: where its fold is across the card (a line sweeping from the right edge to the left, leaning a
 *  little with the page), or null. */
function foldAt(t: number): number | null {
  if (t < T.turn0 || t > T.turn1) return null;
  return lerp(W + 90, -140, sstep(T.turn0, T.turn1, t));
}
/** The fold's x on the screen at row y. */
const foldX = (xf: number, y: number) => xf + (y - FAR_Y) * 0.16;

/** When the fold crossed a point x on the screen at row y (for the new page's pop-ups), or null if it hasn't. */
function crossedAt(x: number, y: number, t: number): number | null {
  if (t < T.turn0) return null;
  if (t < T.turn1 && foldX(foldAt(t)!, y) > x) return null;
  // (invert the fold's sweep by bisection: it's monotonic)
  let lo = T.turn0;
  let hi = T.turn1;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (foldX(foldAt(m)!, y) > x) lo = m;
    else hi = m;
  }
  return hi;
}

/** A pop-up's fold (0 flat … 1 standing, with an overshoot as it springs up) at t. */
function standAt(x: number, y: number, isErased: boolean, t: number): number {
  // the new page: up after the fold's passed, staggered back to front
  const c = crossedAt(x, y, t);
  if (c !== null) {
    const u = sat((t - c - 0.12) / 0.5);
    if (u <= 0) return 0;
    // (an overshoot and a settle)
    return 1 + Math.sin(u * Math.PI * 1.5) * (1 - u) * 0.35 - (1 - u) ** 3;
  }
  if (!isErased || t < T.stamp - 0.02) return 1;
  // pressed flat by the stamp
  return 1 - sstep(T.stamp - 0.02, T.stamp + 0.14, t);
}

/** The page's left of the fold (the old page) as a clip, or nothing. */
function clipOld(ctx: Ctx, fx: number | null): void {
  if (fx === null) return;
  ctx.beginPath();
  ctx.moveTo(-60, -60);
  ctx.lineTo(foldX(fx, -60), -60);
  ctx.lineTo(foldX(fx, H + 60), H + 60);
  ctx.lineTo(-60, H + 60);
  ctx.closePath();
  ctx.clip();
}

/** The live sway (a skew about the base) of a pop-up at phase `ph`, `tall` its height over its distance: the warm air
 *  off the lamp rising over the page in slow swells, a quicker flutter on top (whole turns a loop: no join). Set per
 *  frame by `scene`'s clock. */
let draughtT = 0;
function draught(ph: number, tall: number): number {
  const t = draughtT;
  const k = Math.min(0.03, 0.008 + tall * 0.06);
  return k * (0.7 * Math.sin(t * w((Math.PI * 2) / LOOP) * 2 + ph) + 0.3 * Math.sin(t * w(5.5) + ph * 2.3));
}

/** Dust turning in the lamp's light over the page: motes riding the warm air up and across from the lamp on the
 *  left, each on its own lane, catching the light as they turn and lost as they leave it (whole turns a loop). */
function lampDust(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = rng(77);
  for (let i = 0; i < 48; i++) {
    const x0 = r() * 460;
    const y0 = 20 + r() * 190;
    const len = 70 + r() * 90;
    const ang = -0.5 + r() * 0.6;
    const turns = r() < 0.4 ? 2 : 1;
    const ph = r();
    const sz = 1.1 + r() * 1.5;
    const spin = Math.floor(2 + r() * 4);
    const u = (((t / LOOP) * turns + ph) % 1 + 1) % 1;
    const x = x0 + Math.cos(ang) * len * u + Math.sin(u * Math.PI * 4 + i) * 5;
    const y = y0 + Math.sin(ang) * len * u;
    // (lit by the lamp up to the left: brighter near it)
    const lit = 0.35 + 0.65 * Math.max(0, 1 - Math.hypot(x - (LAMP.x + 80), y - (LAMP.y + 60)) / 520);
    const glint = 0.55 + 0.45 * Math.sin(t * w((Math.PI * 2 * spin) / LOOP) + i * 2.7);
    const a = Math.sin(Math.PI * u) * lit * glint;
    if (a < 0.02) continue;
    glowFast(ctx, x, y, sz * 3, '#ffc878', a * 0.5);
    ctx.fillStyle = rgba('#fff0d0', Math.min(1, a * 1.1));
    ctx.beginPath();
    ctx.arc(x, y, sz * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The scene at t (everything the top drawing lays over the page). */
function scene(ctx: Ctx, t: number, still = false): void {
  draughtT = t;
  const fx = still ? null : foldAt(t);
  const er = eraseAt(t);
  // the erased circle (the old page's, so left of the fold while the leaf turns)
  if (er.k > 0) {
    ctx.save();
    clipOld(ctx, fx);
    circlePath(ctx, ERASE * er.k);
    ctx.clip();
    ctx.drawImage(blankImg(), ER_BOX.x, ER_BOX.y);
    ctx.restore();
  }
  // the pop-ups and the paper feet, far to near
  const items: { d: number; draw: () => void }[] = [];
  FLATS.forEach((f, i) => {
    items.push({
      d: f.d,
      draw: () => {
        const at = flatAt(f);
        const st = standAt(at.x, at.y, erased(f), t);
        if (st <= 0.01) return;
        const im = flatImg(i);
        // (live: the lamp's warm air rising off the page sways the pop-ups on their folds, each on its own beat, the
        // tall and the near ones more; the paper flexes a little as it goes)
        const sway = still ? 0 : draught(f.X * 1.7 + f.d * 0.9, f.h / f.d);
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.transform(1, 0, sway, 1, 0, 0);
        ctx.scale(1, st * (1 - Math.abs(sway) * 0.35));
        ctx.drawImage(im.c, -im.ox, -im.oy);
        if (f.kind === 'windmill') sails(ctx, 0, -at.h * 0.66, at.h * 0.48, still ? STILL_T * w(0.5) + 0.3 : stillMatched(t, w(2.4), w(0.5), STILL_T) + 0.3);
        ctx.restore();
      },
    });
  });
  PFEET.forEach((pf, i) => {
    items.push({
      d: pf.d,
      draw: () => {
        const [x, y] = P(pf.X, 0, pf.d);
        const st = standAt(x, y, false, t);
        if (st <= 0.01) return;
        const im = pfootImg(i);
        // a little hop now and then, and a big one at the stamp
        const hop = Math.max(0, Math.sin(t * w(1.5) + i * 2.1)) ** 6 * 3 + (t > T.stamp ? Math.sin(sat((t - T.stamp - i * 0.05) / 0.45) * Math.PI) * 12 : 0);
        ctx.save();
        ctx.translate(x, y - hop);
        if (!still) ctx.transform(1, 0, draught(pf.X * 1.7 + pf.d * 0.9 + 0.8, 0.3), 1, 0, 0);
        ctx.scale(1, st);
        ctx.drawImage(im.c, -im.ox, -im.oy);
        ctx.restore();
      },
    });
  });
  items.sort((a, b) => b.d - a.d);
  for (const it of items) it.draw();
  // the circle: pressed into the page (its far inner edge in shade, its near one catching the lamp), its rim scorched
  // and ragged, burning violet; and the ink rising off it as ash
  if (er.k > 0 && er.edge > 0.01) {
    const R = ERASE * er.k;
    ctx.save();
    clipOld(ctx, fx);
    ctx.save();
    circlePath(ctx, R);
    ctx.clip();

    const [, ty] = P(STAMP.X, 0, STAMP.d + R);
    const [, byy] = P(STAMP.X, 0, STAMP.d - R);
    const ig = ctx.createLinearGradient(0, ty, 0, byy);
    ig.addColorStop(0, rgba('#3a2010', 0.32));
    ig.addColorStop(0.22, rgba('#3a2010', 0));
    ig.addColorStop(0.85, rgba('#fff8e8', 0));
    ig.addColorStop(1, rgba('#fff8e8', 0.35));
    ctx.fillStyle = ig;
    ctx.fillRect(0, ty - 4, W, byy - ty + 8);
    ctx.restore();
    // (the rim, ragged: a scorched brown line, the violet burning along it)
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const rr = R * (1 + 0.007 * Math.sin(a * 29 + 1.3) + 0.005 * Math.sin(a * 53 + 0.4) + 0.004 * Math.sin(a * 7));
      const [x, y] = P(STAMP.X + Math.cos(a) * rr, 0, STAMP.d + Math.sin(a) * rr);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = rgba('#3a1808', 0.75);
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#9a5aff', 0.6 * er.edge);
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = rgba('#f4e8ff', 0.7 * er.edge);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

  }
  if (t > T.stamp && t < T.turn0 + 0.4) {
    const r = rng(5);
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2;
      const t0 = T.stamp + r() * 1.4;
      const life = 1.4 + r() * 0.8;
      const u = (t - t0) / life;
      if (u < 0 || u > 1) continue;
      const [x0, y0] = P(STAMP.X + Math.cos(a) * ERASE, 0, STAMP.d + Math.sin(a) * ERASE);
      const x = x0 + Math.sin(u * 5 + i) * 6 + u * 14;
      const y = y0 - u * (50 + r() * 50);
      ctx.fillStyle = rgba(i % 3 ? '#1a0c24' : '#b07aff', (1 - u) * 0.8);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(u * 6 + i);
      ctx.fillRect(-2, -1, 4, 2);
      ctx.restore();
    }
    ctx.restore();
  }
  // the lamp breathing on the page, glints running in the foil, dust turning in the lamp's light
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, 150, 330, 300, '#ffb860', 0.05 + 0.025 * Math.sin(t * w(0.9)) + 0.015 * Math.sin(t * w(2.3) + 1));
  for (let i = 0; i < RIVER.length - 1; i++) {
    for (const f of [0.3, 0.75]) {
      const [X0, d0] = RIVER[i];
      const [X1, d1] = RIVER[i + 1];
      const X = lerp(X0, X1, f) + Math.sin(i * 3.1 + f * 7) * RIVER_W * 0.5;
      const d = lerp(d0, d1, f);
      const [x, y] = P(X, 0, d);
      const tw = Math.max(0, Math.sin(t * w(1.25) + i * 1.9 + f * 4)) ** 10;
      if (tw > 0.02) glowFast(ctx, x, y, (A * 0.05) / d + 3, '#fff6e0', 0.85 * tw);
    }
  }
  ctx.restore();
  ctx.fillStyle = rgba('#ffe0a8', 0.5);
  for (let i = 0; i < 14; i++) {
    const x = 30 + ((i * 97) % 260) + 18 * Math.sin(t * w(0.25) + i * 2.3);
    const y = 40 + ((i * 53) % 200) + 14 * Math.sin(t * w(0.5) + i * 1.3);
    const a = 0.3 + 0.3 * Math.sin(t * w(0.75) + i);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  if (!still) lampDust(ctx, t);
  drawPeel(ctx, t);
  // the stamp's flash
  if (t > T.stamp - 0.02 && t < T.stamp + 0.5) {
    const u = (t - T.stamp + 0.02) / 0.52;
    const [cx, cy] = P(STAMP.X, 0, STAMP.d);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);
    ctx.scale(1, 0.3);
    glowFast(ctx, 0, 0, 220, '#8a4aff', 0.5 * (1 - u));
    ctx.restore();
  }
  if (fx !== null) leaf(ctx, fx);
}

/** The turning leaf: its back (cream paper, the next page's print a ghost through it) standing up off the fold and
 *  curling over to the left, lit along its curve, its shadow on the old page. */
function leaf(ctx: Ctx, xf: number): void {
  const u = sat((W + 90 - xf) / (W + 230));
  const lift = Math.sin(u * Math.PI);
  const reach = 50 + 95 * lift;
  const top = FAR_Y - 40 - 140 * lift;
  const fb = foldX(xf, H + 20);
  const ft = foldX(xf, FAR_Y);
  // its shadow on the old page, to its left
  ctx.save();
  const sg = ctx.createLinearGradient(ft - reach - 80, 0, ft, 0);
  sg.addColorStop(0, rgba('#1a0c08', 0));
  sg.addColorStop(1, rgba('#1a0c08', 0.4 * (0.4 + lift)));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(fb, H + 20);
  ctx.lineTo(ft, FAR_Y);
  ctx.lineTo(ft - reach - 80, FAR_Y);
  ctx.lineTo(fb - reach - 140, H + 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the leaf: up from the fold, its top edge curling over, its free edge falling back down to the page's near edge
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(fb, H + 20);
    ctx.lineTo(ft, FAR_Y);
    ctx.quadraticCurveTo(ft - reach * 0.2, top - 30, ft - reach, top);
    ctx.bezierCurveTo(ft - reach * 1.25, top + 120, fb - reach * 1.6, H - 160, fb - reach * 1.45, H + 20);
    ctx.closePath();
  };
  path();
  const lg = ctx.createLinearGradient(ft, 0, ft - reach * 1.4, 0);
  lg.addColorStop(0, '#a89070');
  lg.addColorStop(0.25, '#e8dcc0');
  lg.addColorStop(0.6, '#fff6e2');
  lg.addColorStop(1, '#d8c8a8');
  ctx.fillStyle = lg;
  ctx.fill();
  // (the next page's print, a ghost through the paper; the lamp along the curl)
  ctx.save();
  path();
  ctx.clip();
  ctx.strokeStyle = rgba('#5a4a3a', 0.08);
  ctx.lineWidth = 3;
  for (let k = 0; k < 14; k++) {
    ctx.beginPath();
    ctx.moveTo(fb - 10, H - k * 30);
    ctx.lineTo(fb - reach * 1.3, H - k * 30 - 30);
    ctx.stroke();
  }
  lightPool(ctx, ft - reach * 0.7, top + 40, reach * 0.8, 60, '#fff4d8', 0.4);
  ctx.restore();
  path();
  ctx.strokeStyle = rgba('#7a6040', 0.55);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // its curl: the edge rolling over (its underside in shade, its lip catching the lamp)
  const edge = () => {
    ctx.beginPath();
    ctx.moveTo(ft - reach * 0.1, top + 10);
    ctx.quadraticCurveTo(ft - reach * 0.55, top - 18, ft - reach, top);
    ctx.bezierCurveTo(ft - reach * 1.25, top + 120, fb - reach * 1.6, H - 160, fb - reach * 1.45, H + 20);
  };
  ctx.save();
  edge();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#6a5030', 0.4);
  ctx.lineWidth = 16;
  ctx.stroke();
  edge();
  ctx.strokeStyle = rgba('#c8b088', 0.9);
  ctx.lineWidth = 9;
  ctx.stroke();
  edge();
  ctx.strokeStyle = rgba('#fffaf0', 0.95);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

// ——— the card ———

const STILL_T = 3.3;

export const OBLIVION_CARD: CardSceneSpec = {
  id: 'oblivion',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 222, r: 110 },
  budget: 4.75 * 1048576,
  textures: ['paper'],
  layers: [
    { id: 'room', depth: 1, box: { x: 0, y: 0, w: W, h: FAR_Y + 10 }, draw: (ctx) => room(ctx) },
    { id: 'page', depth: 0.6, box: { x: 0, y: FAR_Y - 2, w: W, h: H - FAR_Y + 2 }, draw: (ctx) => page(ctx) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c8b0ff', 0.02, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#0a0408', 0.45),
};

registerCardScene(OBLIVION_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      for (let i = 0; i < FLATS.length; i++) {
        flatImg(i);
        yield;
      }
      for (let i = 0; i < PFEET.length; i++) {
        pfootImg(i);
        yield;
      }
      blankImg();
      yield;
      bladeImg();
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
