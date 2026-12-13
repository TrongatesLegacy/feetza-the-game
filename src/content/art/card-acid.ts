// Acid Sauce's card (Epic: a window, always moving): the crop duster (the Epic gate, AC2). A vineyard on a golden
// afternoon, low in the lane between two rows of vines, one-point down the dirt track with its tractor ruts to a stone
// farmhouse and its cypresses on the far hill; the rows fan out on both sides as far as the eye goes, grape clusters
// hanging under the leaves, posts and wires, the low sun throwing the left row's shade across the track. A red biplane
// crop duster swoops in low over the rows from the upper left, its boom spraying a curtain of glowing green sauce that
// drifts down over the lane; where it lands on the four feet standing in the track a glowing green bullseye blooms on
// each, one after another (they flinch, the sauce sizzling), and the marks hold, pulsing, while the plane turns far off
// over the hills and comes round for the next pass; the marks fade just before it does.
//
// Far to near: sky, hills, the farmhouse, the rows and the track: painted once. Live: the plane (a sprite painted once
// in prepare, its propeller spun live), its shadow racing over the rows, the spray, the settling haze, the feet and their
// marks, the sizzle, the far plane turning.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type Air, type R, airMix, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { cloud, skyFill, sun } from '../../art/scene/sky';
import { type Ground, farRidges, groundShade, groundX, groundY } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('acid');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#2a1a0e';
const ACID = '#a8ff3a';
const ACID_D = '#4ec21a';

/** The ground: the horizon, the vanishing point down the lane, the frame's foot. */
const HOR = 116;
const G: Ground = { horizon: HOR, vx: 300, foot: H, w: W };
const AIR: Air = { color: '#f2c890', far: 0.85 };
/** The low sun, off the frame at the upper left. */
const SUNP = { x: -60, y: 40 };
/** The vine rows (u at the frame's foot, ±): the lane's two either side of the track, then on out. */
const ROWS = [0.66, 1.32, 1.98, 2.64, 3.3, 3.96];
/** A vine's height (units at z = 1) and where the canopy starts. */
const VINE_H = 150;
const CANOPY = 0.42;
/** Where the rows end (the far headland). */
const Z_END = 13;

/** The four feet in the lane (id, its sole, its width; the near two's legs run up out of the picture). */
const FEET = [
  { id: 'patty', x: 188, y: 286, w: 78, flip: false, leg: true },
  { id: 'harold', x: 412, y: 272, w: 74, flip: true, leg: true },
  { id: 'baby', x: 304, y: 214, w: 54, flip: false, leg: false },
  { id: 'tina', x: 240, y: 178, w: 44, flip: true, leg: false },
];

/** The pass: the plane crosses from off the right to off the left over PASS seconds; the far turn from TURN0. */
const PASS = 4.0;
const TURN0 = 4.4;
const TURN1 = 8.0;
/** The marks fade from FADE (each a little after the last), gone by the plane's next pass. */
const FADE = 6.5;

// ——— the plane, built in 3D once and painted as a sprite ———

type V3 = [number, number, number];
/** The plane's model frame (x forward, y its right wing, z up) to the sprite's screen: the nose to the right and a
 *  little towards us, seen from a little below. */
const YAW = 0.5;
const EL = -0.32;
function proj(p: V3): [number, number, number] {
  const [x, y, z] = p;
  // heading: forward = R cos + V sin; right wing = R sin − V cos (away from us)
  const R = x * Math.cos(YAW) + y * Math.sin(YAW);
  const V = x * Math.sin(YAW) - y * Math.cos(YAW);
  // seen from below: tilt about the screen's x axis
  const sy = -(z * Math.cos(EL) - V * Math.sin(EL));
  const d = V * Math.cos(EL) + z * Math.sin(EL);
  return [R, sy, d];
}

const PLANE_S = 1.0;
/** The sprite's box (units) and the plane's centre in it. */
const PW = 260;
const PH = 150;
const PCX = 130;
const PCY = 70;

interface PlanePart {
  d: number;
  paint(x: Ctx): void;
}

function quad(pts: V3[]): { path: (p: Ctx) => void; box: { x: number; y: number; w: number; h: number }; d: number } {
  const q = pts.map(proj);
  const xs = q.map((p) => p[0] + PCX);
  const ys = q.map((p) => p[1] + PCY);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return {
    path: (p) => {
      p.moveTo(xs[0], ys[0]);
      for (let i = 1; i < xs.length; i++) p.lineTo(xs[i], ys[i]);
      p.closePath();
    },
    box: { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 },
    d: q.reduce((s, p) => s + p[2], 0) / q.length,
  };
}

/** The fuselage's radius along it (x from the tail at −82 to the cowling at 66). */
const fuseR = (x: number) => (x > 40 ? 15 - (x - 40) * 0.08 : x > -10 ? 15 : Math.max(3.5, 15 - (-10 - x) * 0.16));
/** Its centre's height along it (the tail sweeps up a little). */
const fuseZ = (x: number) => (x < -30 ? (-30 - x) * 0.12 : 0);

/** The fuselage's outline on screen: every section's ring projected, the hull of them. */
function fuseOutline(): [number, number][] {
  const pts: [number, number][] = [];
  for (let x = -82; x <= 66; x += 4) {
    const r = fuseR(x);
    for (let a = 0; a < 16; a++) {
      const an = (a / 16) * TAU;
      const p = proj([x, Math.cos(an) * r, fuseZ(x) + Math.sin(an) * r]);
      pts.push([p[0] + PCX, p[1] + PCY]);
    }
  }
  // the convex hull (the fuselage is near enough convex seen from here)
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [];
  for (const p of pts) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  const up: [number, number][] = [];
  for (const p of pts.slice().reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

const RED = '#d8281e';
const CREAM = '#f4ecd8';

/** A wing (span y0..y1 at height z, chord from xl to xt at the root, tapering a little): its underside (we're below),
 *  its leading edge, a white stripe near the tip and the red-white roundel. */
function wing(y0: number, y1: number, z: number, xl: number, xt: number, under: string): PlanePart[] {
  const parts: PlanePart[] = [];
  const tip = (y: number) => (Math.abs(y) > Math.max(Math.abs(y0), Math.abs(y1)) - 6 ? 3 : 0);
  const body = quad([
    [xl - tip(y0), y0, z],
    [xl - tip(y1), y1, z],
    [xt + tip(y1), y1, z],
    [xt + tip(y0), y0, z],
  ]);
  parts.push({
    d: body.d,
    paint(x) {
      solid(x, body.path, body.box, 'enamel', under, { line: 1.4, ink: INK, formSize: 10 });
      // the ribs showing through the doped fabric
      x.save();
      x.beginPath();
      body.path(x);
      x.clip();
      x.strokeStyle = rgba('#000000', 0.12);
      x.lineWidth = 1;
      const n = Math.round(Math.abs(y1 - y0) / 12);
      for (let i = 1; i < n; i++) {
        const y = lerp(y0, y1, i / n);
        const a = proj([xl, y, z]);
        const b = proj([xt, y, z]);
        x.beginPath();
        x.moveTo(a[0] + PCX, a[1] + PCY);
        x.lineTo(b[0] + PCX, b[1] + PCY);
        x.stroke();
      }
      // a white stripe band near each tip
      for (const yy of [y0, y1]) {
        if (Math.abs(yy) < 20) continue;
        const s = Math.sign(yy);
        const band = quad([
          [xl, yy - s * 16, z],
          [xl, yy - s * 24, z],
          [xt, yy - s * 24, z],
          [xt, yy - s * 16, z],
        ]);
        x.fillStyle = rgba(CREAM, 0.92);
        x.beginPath();
        band.path(x);
        x.fill();
      }
      // the leading edge catching the sun
      const a = proj([xl, y0, z]);
      const b = proj([xl, y1, z]);
      x.strokeStyle = rgba('#fff0d8', 0.65);
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(a[0] + PCX, a[1] + PCY + 1);
      x.lineTo(b[0] + PCX, b[1] + PCY + 1);
      x.stroke();
      x.restore();
    },
  });
  return parts;
}

/** A strut between two points (a round tube: a dark line with a lit core). */
function strut(a: V3, b: V3, wd = 2.4): PlanePart {
  const p = proj(a);
  const q = proj(b);
  return {
    d: (p[2] + q[2]) / 2,
    paint(x) {
      x.lineCap = 'round';
      x.strokeStyle = INK;
      x.lineWidth = wd + 1.6;
      x.beginPath();
      x.moveTo(p[0] + PCX, p[1] + PCY);
      x.lineTo(q[0] + PCX, q[1] + PCY);
      x.stroke();
      x.strokeStyle = '#c8c0b0';
      x.lineWidth = wd;
      x.stroke();
      x.strokeStyle = rgba('#ffffff', 0.6);
      x.lineWidth = wd * 0.35;
      x.stroke();
    },
  };
}

function planeSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(PW * PLANE_S, PH * PLANE_S);
  x.scale(PLANE_S, PLANE_S);
  const parts: PlanePart[] = [];
  // the wings: the lower wing a little behind the upper (stagger), both seen from beneath
  parts.push(...wing(-112, 112, 30, 28, -6, '#b81e16'));
  parts.push(...wing(-100, 100, -12, 18, -14, '#a81a12'));
  // the interplane struts and the cabane
  for (const y of [-74, 74]) {
    parts.push(strut([20, y, -12], [26, y, 30]));
    parts.push(strut([-10, y, -12], [-4, y, 30]));
  }
  parts.push(strut([14, -10, 12], [22, -12, 30], 2));
  parts.push(strut([14, 10, 12], [22, 12, 30], 2));
  // the undercarriage: legs and wheels
  for (const y of [-22, 22]) {
    parts.push(strut([30, y * 0.4, -10], [32, y, -36], 2.6));
    parts.push(strut([12, y * 0.4, -10], [32, y, -36], 2));
    const wc = proj([32, y, -38]);
    parts.push({
      d: wc[2] + (y < 0 ? 4 : -4),
      paint(xx) {
        solid(xx, (p) => p.ellipse(wc[0] + PCX, wc[1] + PCY, 6.5, 10, 0, 0, TAU), { x: wc[0] + PCX - 7, y: wc[1] + PCY - 10, w: 14, h: 20 }, 'rubber', '#2a2420', { line: 1.2, ink: '#0a0806' });
        xx.fillStyle = '#c8c0b0';
        xx.beginPath();
        xx.ellipse(wc[0] + PCX, wc[1] + PCY, 2.4, 3.8, 0, 0, TAU);
        xx.fill();
      },
    });
  }
  // the spray boom along the lower wing's trailing edge, its nozzles, and the sauce tank under the belly
  const ba = proj([-16, -92, -15]);
  const bb = proj([-16, 92, -15]);
  parts.push({
    d: (ba[2] + bb[2]) / 2 + 1,
    paint(xx) {
      xx.lineCap = 'round';
      xx.strokeStyle = INK;
      xx.lineWidth = 4.4;
      xx.beginPath();
      xx.moveTo(ba[0] + PCX, ba[1] + PCY);
      xx.lineTo(bb[0] + PCX, bb[1] + PCY);
      xx.stroke();
      xx.strokeStyle = '#d8d0c0';
      xx.lineWidth = 2.6;
      xx.stroke();
      for (let i = 0; i <= 8; i++) {
        const n = proj([-16, lerp(-90, 90, i / 8), -18]);
        xx.fillStyle = '#3a3a3a';
        xx.fillRect(n[0] + PCX - 1.2, n[1] + PCY - 1, 2.4, 4);
      }
    },
  });
  const tk = proj([10, 0, -18]);
  parts.push({
    d: tk[2] + 2,
    paint(xx) {
      solid(xx, (p) => p.ellipse(tk[0] + PCX, tk[1] + PCY, 24, 9, -0.12, 0, TAU), { x: tk[0] + PCX - 24, y: tk[1] + PCY - 9, w: 48, h: 18 }, 'chrome', '#7ac83a', { line: 1.3, ink: INK });
      // the hazard band and its trefoil
      xx.fillStyle = '#f0d020';
      xx.beginPath();
      xx.ellipse(tk[0] + PCX + 2, tk[1] + PCY, 5.5, 7.5, 0, 0, TAU);
      xx.fill();
      xx.fillStyle = '#1a1a10';
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i / 3) * TAU;
        xx.beginPath();
        xx.moveTo(tk[0] + PCX + 2, tk[1] + PCY);
        xx.arc(tk[0] + PCX + 2, tk[1] + PCY, 5, a - 0.45, a + 0.45);
        xx.closePath();
        xx.fill();
      }
    },
  });
  // the tailplane and the fin
  const tail = quad([
    [-70, -30, 8],
    [-70, 30, 8],
    [-84, 30, 8],
    [-84, -30, 8],
  ]);
  parts.push({ d: tail.d, paint: (xx) => solid(xx, tail.path, tail.box, 'enamel', '#b81e16', { line: 1.2, ink: INK, formSize: 6 }) });
  const fin = quad([
    [-64, 0, 9],
    [-80, 0, 38],
    [-90, 0, 38],
    [-88, 0, 8],
  ]);
  parts.push({
    d: fin.d - 3,
    paint(xx) {
      solid(xx, fin.path, fin.box, 'enamel', RED, { line: 1.3, ink: INK, formSize: 8 });
      // the rudder's cream stripes
      xx.save();
      xx.beginPath();
      fin.path(xx);
      xx.clip();
      for (let i = 0; i < 3; i++) {
        const q = quad([
          [-80 - i * 3, 0, 12 + i * 9],
          [-80 - i * 3, 0, 16 + i * 9],
          [-96, 0, 16 + i * 9],
          [-96, 0, 12 + i * 9],
        ]);
        xx.fillStyle = rgba(CREAM, 0.85);
        xx.beginPath();
        q.path(xx);
        xx.fill();
      }
      xx.restore();
    },
  });
  // the fuselage: red with a cream flash along it, the cockpit and its windscreen, the cowling, exhausts
  const hull = fuseOutline();
  const hullBox = (() => {
    const xs = hull.map((p) => p[0]);
    const ys = hull.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  })();
  const hullPath = (p: Ctx) => {
    p.moveTo(hull[0][0], hull[0][1]);
    for (const q of hull) p.lineTo(q[0], q[1]);
    p.closePath();
  };
  const fz = proj([0, 0, 0]);
  parts.push({
    d: fz[2],
    paint(xx) {
      solid(xx, hullPath, hullBox, 'enamel', RED, { line: 1.6, ink: INK, formSize: 14 });
      xx.save();
      xx.beginPath();
      hullPath(xx);
      xx.clip();
      // the cream flash: a band along the near side
      xx.beginPath();
      for (let s = -76; s <= 60; s += 4) {
        const p = proj([s, -fuseR(s) * 0.95, fuseZ(s) + fuseR(s) * 0.05]);
        if (s === -76) xx.moveTo(p[0] + PCX, p[1] + PCY);
        else xx.lineTo(p[0] + PCX, p[1] + PCY);
      }
      for (let s = 60; s >= -76; s -= 4) {
        const p = proj([s, -fuseR(s) * 0.82, fuseZ(s) - fuseR(s) * 0.4]);
        xx.lineTo(p[0] + PCX, p[1] + PCY);
      }
      xx.closePath();
      xx.fillStyle = rgba(CREAM, 0.9);
      xx.fill();
      // the belly in shade, the back lit by the low sun
      const top = proj([0, 0, 16]);
      const bot = proj([0, 0, -16]);
      const g = xx.createLinearGradient(0, top[1] + PCY, 0, bot[1] + PCY);
      g.addColorStop(0, rgba('#fff2d0', 0.35));
      g.addColorStop(0.45, rgba('#fff2d0', 0));
      g.addColorStop(1, rgba('#2a0806', 0.45));
      xx.fillStyle = g;
      xx.fillRect(hullBox.x, hullBox.y, hullBox.w, hullBox.h);
      // panel lines
      xx.strokeStyle = rgba('#3a0a06', 0.45);
      xx.lineWidth = 0.9;
      for (const s of [-40, 4, 40]) {
        xx.beginPath();
        for (let a = 0; a <= 16; a++) {
          const an = Math.PI * 0.1 + (a / 16) * Math.PI * 1.2;
          const p = proj([s, Math.cos(an + Math.PI / 2) * fuseR(s), fuseZ(s) + Math.sin(an + Math.PI / 2) * fuseR(s)]);
          if (a === 0) xx.moveTo(p[0] + PCX, p[1] + PCY);
          else xx.lineTo(p[0] + PCX, p[1] + PCY);
        }
        xx.stroke();
      }
      xx.restore();
      // the cockpit: a dark opening, the pilot's leather helmet and goggles, the windscreen
      const ck = proj([-6, 0, 14]);
      xx.fillStyle = '#1a100a';
      xx.beginPath();
      xx.ellipse(ck[0] + PCX, ck[1] + PCY, 13, 4.5, -0.05, 0, TAU);
      xx.fill();
      solid(xx, (p) => p.arc(ck[0] + PCX - 2, ck[1] + PCY - 5, 7, 0, TAU), { x: ck[0] + PCX - 9, y: ck[1] + PCY - 12, w: 14, h: 14 }, 'leather', '#6a3a1a', { line: 1.1, ink: INK });
      xx.fillStyle = '#a8d8e8';
      xx.strokeStyle = INK;
      xx.lineWidth = 1;
      for (const dx of [1.5, 6]) {
        xx.beginPath();
        xx.arc(ck[0] + PCX + dx, ck[1] + PCY - 6, 2.4, 0, TAU);
        xx.fill();
        xx.stroke();
      }
      // a white scarf streaming back
      xx.fillStyle = '#f8f4ea';
      xx.beginPath();
      xx.moveTo(ck[0] + PCX - 6, ck[1] + PCY - 2);
      xx.quadraticCurveTo(ck[0] + PCX - 22, ck[1] + PCY - 8, ck[0] + PCX - 34, ck[1] + PCY - 2);
      xx.quadraticCurveTo(ck[0] + PCX - 22, ck[1] + PCY - 2, ck[0] + PCX - 6, ck[1] + PCY + 1);
      xx.fill();
      const ws = quad([
        [8, -8, 15],
        [8, 8, 15],
        [2, 9, 23],
        [2, -9, 23],
      ]);
      xx.fillStyle = rgba('#d8f0ff', 0.45);
      xx.beginPath();
      ws.path(xx);
      xx.fill();
      xx.strokeStyle = rgba(INK, 0.8);
      xx.stroke();
      // the cowling: a polished ring round the radial engine's cylinders
      const cw = proj([60, 0, 0]);
      solid(xx, (p) => p.ellipse(cw[0] + PCX, cw[1] + PCY, 9, 15.5, 0.1, 0, TAU), { x: cw[0] + PCX - 9, y: cw[1] + PCY - 16, w: 18, h: 32 }, 'chrome', '#b8b4ac', { line: 1.4, ink: INK });
      xx.fillStyle = '#2a2420';
      xx.beginPath();
      xx.ellipse(cw[0] + PCX + 2.5, cw[1] + PCY, 5, 10.5, 0.1, 0, TAU);
      xx.fill();
      for (let i = 0; i < 7; i++) {
        const an = (i / 7) * TAU;
        xx.fillStyle = '#6a6460';
        xx.beginPath();
        xx.ellipse(cw[0] + PCX + 2.5 + Math.cos(an) * 2.6, cw[1] + PCY + Math.sin(an) * 7, 1.6, 2.4, an, 0, TAU);
        xx.fill();
      }
      // the exhaust stack, sooty
      const ex = proj([46, -14, -6]);
      xx.fillStyle = '#3a3430';
      xx.fillRect(ex[0] + PCX - 10, ex[1] + PCY - 1.5, 14, 3);
      // the spinner
      const sp = proj([68, 0, 0]);
      solid(xx, (p) => p.ellipse(sp[0] + PCX + 3, sp[1] + PCY, 6, 6, 0, 0, TAU), { x: sp[0] + PCX - 3, y: sp[1] + PCY - 6, w: 12, h: 12 }, 'chrome', '#d8281e', { line: 1.1, ink: INK });
    },
  });
  // far to near
  parts.sort((a, b) => a.d - b.d);
  for (const p of parts) p.paint(x);
  return c;
}

/** Where the propeller's hub is in the sprite. */
const HUB = (() => {
  const p = proj([70, 0, 0]);
  return { x: p[0] + PCX + 4, y: p[1] + PCY };
})();
/** Where the spray boom's ends are in the sprite. */
const BOOM = [proj([-16, -90, -18]), proj([-16, 90, -18])].map((p) => ({ x: p[0] + PCX, y: p[1] + PCY }));
const BOOM_MID = { x: (BOOM[0].x + BOOM[1].x) / 2, y: (BOOM[0].y + BOOM[1].y) / 2 };

/** The plane's shadow: its silhouette, darkened and softened, painted once. */
function shadowSprite(plane: HTMLCanvasElement): HTMLCanvasElement {
  const k = 0.25;
  const [s, sx] = makeCanvas(plane.width * k, plane.height * k);
  sx.drawImage(plane, 0, 0, s.width, s.height);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = '#2a1a0a';
  sx.fillRect(0, 0, s.width, s.height);
  return s;
}

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 4 }, [
    [0, '#4a7ab8'],
    [0.42, '#8ab0d0'],
    [0.75, '#f0d8a8'],
    [1, '#ffd8a0'],
  ]);
  sun(ctx, SUNP.x + 40, SUNP.y + 10, 26, { glow: '#ffd890', a: 0.55, bloom: 9 });
  for (const [cx, cy, cw, ch, d] of [
    [430, 40, 150, 34, 0.3],
    [540, 66, 110, 22, 0.5],
    [250, 84, 130, 18, 0.7],
    [120, 70, 90, 16, 0.6],
  ] as const) {
    cloud(ctx, r, cx, cy, cw, ch, { lit: '#fff0d8', body: '#e8c8b0', shadow: '#a890a8', sunX: SUNP.x, sunY: SUNP.y, rim: 0.6, depth: d, air: AIR, kind: 'cumulus', a: 0.85 });
  }
}

/** The far hills, the farmhouse on its rise with its cypresses, and the hedges of the far vineyards. */
function farLand(ctx: Ctx, r: R): void {
  farRidges(ctx, r, 0, W, { horizon: HOR + 2, n: 3, h: 30, kind: 'hills', col: '#7a8a4a', air: AIR, light: [0, 0.3], lightCol: '#ffd8a0' });
  // the rise at the end of the lane
  const ry = HOR + 2;
  ctx.fillStyle = airMix('#8a9a4a', 0.55, AIR);
  ctx.beginPath();
  ctx.moveTo(180, ry);
  ctx.quadraticCurveTo(300, ry - 22, 420, ry);
  ctx.closePath();
  ctx.fill();
  // the farmhouse: warm stone, a terracotta roof, a little tower, the low sun on its face
  const hx = 318;
  const hy = ry - 13;
  solid(ctx, (p) => p.rect(hx - 16, hy - 11, 32, 11), { x: hx - 16, y: hy - 11, w: 32, h: 11 }, 'stone', airMix('#e8c898', 0.45, AIR), { line: 0.8, depth: 0.6, air: AIR });
  solid(ctx, (p) => p.rect(hx + 6, hy - 19, 9, 8), { x: hx + 6, y: hy - 19, w: 9, h: 8 }, 'stone', airMix('#e8c898', 0.45, AIR), { line: 0.8, depth: 0.6, air: AIR });
  ctx.fillStyle = airMix('#b85a3a', 0.45, AIR);
  ctx.beginPath();
  ctx.moveTo(hx - 18, hy - 11);
  ctx.lineTo(hx - 12, hy - 15);
  ctx.lineTo(hx + 6, hy - 15);
  ctx.lineTo(hx + 6, hy - 11);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 5, hy - 19);
  ctx.lineTo(hx + 10.5, hy - 23);
  ctx.lineTo(hx + 16, hy - 19);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = airMix('#4a3020', 0.5, AIR);
  for (const dx of [-11, -4, 3]) ctx.fillRect(hx + dx, hy - 8, 2.5, 3.5);
  // the cypresses: dark flames, lit down their left
  for (const [cx, h] of [
    [268, 22],
    [278, 28],
    [288, 20],
    [350, 26],
    [360, 30],
    [372, 22],
    [140, 18],
    [470, 20],
  ] as const) {
    const by = ry + 2 - (Math.abs(cx - 300) < 120 ? 10 - Math.abs(cx - 300) * 0.08 : 0);
    ctx.fillStyle = airMix('#24361c', 0.5, AIR);
    ctx.beginPath();
    ctx.moveTo(cx, by - h);
    ctx.quadraticCurveTo(cx + 4.5, by - h * 0.5, cx + 2.5, by);
    ctx.lineTo(cx - 2.5, by);
    ctx.quadraticCurveTo(cx - 4.5, by - h * 0.5, cx, by - h);
    ctx.fill();
    ctx.fillStyle = rgba('#e8c070', 0.28);
    ctx.beginPath();
    ctx.moveTo(cx, by - h);
    ctx.quadraticCurveTo(cx - 4.5, by - h * 0.5, cx - 2.5, by);
    ctx.lineTo(cx - 0.5, by);
    ctx.quadraticCurveTo(cx - 2, by - h * 0.5, cx, by - h);
    ctx.fill();
  }
  // a band of olive trees along the headland
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    if (Math.abs(x - 300) < 30) continue;
    const y = ry + 1 + r() * 3;
    ctx.fillStyle = airMix(r() < 0.5 ? '#5a6a3a' : '#6a7a48', 0.55, AIR);
    ctx.beginPath();
    ctx.ellipse(x, y - 3, 5 + r() * 4, 3 + r() * 1.5, 0, 0, TAU);
    ctx.fill();
  }
}

/** The dirt track and the ground under the vines, painted pixel by pixel in the ground's own coordinates: tractor ruts
 *  either side of a grassy crown, dry clods and pebbles, grass and clover running under the rows. */
function groundShader(X: number, Z: number, fw: number): [number, number, number, number] {
  const n1 = fbmish(X / 30, Z / 30, 0);
  const n2 = fbmish(X / 9, Z / 9, 5) * (fw < 6 ? 1 : 0.4);
  const ax = Math.abs(X);
  // the track's dirt, warm in the low sun
  let r = 176 + n1 * 26 + n2 * 14;
  let g = 132 + n1 * 20 + n2 * 10;
  let b = 84 + n1 * 12 + n2 * 6;
  // the ruts: two grooves either side of the crown, a lit far wall and a shaded near one
  for (const c of [-52, 52]) {
    const d = (X - c) / 13;
    if (Math.abs(d) < 1.2) {
      const k = Math.cos((Math.min(1, Math.abs(d)) * Math.PI) / 2);
      const lit = d < 0 ? 0.25 : -0.35;
      r += k * (-48 + lit * 50);
      g += k * (-42 + lit * 42);
      b += k * (-30 + lit * 26);
      // tyre tread: bars across the groove
      if (fw < 3 && Math.abs(d) < 0.8 && Math.sin(Z * 1.6) > 0.55) {
        r -= 14;
        g -= 12;
        b -= 8;
      }
    }
  }
  // the grassy crown between the ruts and the verges under the vines
  const grass = Math.max(sstep(22, 10, ax) * 0.85, sstep(140, 175, ax));
  const gn = fbmish(X / 6, Z / 6, 9) * (fw < 5 ? 1 : 0.3);
  const gr = 110 + gn * 40;
  const gg = 128 + gn * 40;
  const gb = 56 + gn * 18;
  const k = sat(grass * (0.7 + n1 * 0.6));
  r = lerp(r, gr, k);
  g = lerp(g, gg, k);
  b = lerp(b, gb, k);
  return [r, g, b, 0];
}

const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** A cheap two-octave value noise (−0.5…0.5) for the ground shader. */
function fbmish(x: number, y: number, s: number): number {
  const v = (xx: number, yy: number) => {
    const xi = Math.floor(xx);
    const yi = Math.floor(yy);
    const xf = xx - xi;
    const yf = yy - yi;
    const h = (i: number, j: number) => hash(i * 57 + j * 131 + s * 17);
    const u = xf * xf * (3 - 2 * xf);
    const vv = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), vv);
  };
  return v(x, y) * 0.65 + v(x * 2.1 + 3, y * 2.1 + 7) * 0.35 - 0.5;
}

/** One vine row (u across at the frame's foot) from the far headland to past the frame's foot: its trunks and posts in
 *  the grass, the wires, the canopy's lane-facing side and its top in the sun, grape clusters hanging under it. */
function vineRow(ctx: Ctx, r: R, u: number): void {
  const side = Math.sign(u);
  // (the sun from the left: a row to the right of the lane turns its lit face to us; one to the left its shaded face)
  const lit = side > 0;
  const zs: number[] = [];
  for (let z = Z_END; z > 0.72; z /= 1.045) zs.push(z);
  // the trunks and posts, far to near
  for (const z of zs) {
    const x = groundX(G, u, z);
    const y = groundY(G, z);
    const s = 1 / z;
    if (x < -40 || x > W + 40) continue;
    const near = s > 0.3;
    if (r() < 0.55 || near) {
      // a gnarled trunk up to the canopy
      const th = VINE_H * CANOPY * s;
      ctx.strokeStyle = airMix('#4a3422', 1 - s, AIR);
      ctx.lineWidth = Math.max(0.8, 5 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 4 * s * side, y - th * 0.4, x - 5 * s * side, y - th * 0.7, x + (r() - 0.5) * 6 * s, y - th);
      ctx.stroke();
    }
  }
  // the posts every so far
  for (let z = Z_END; z > 0.72; z -= z > 4 ? 1.2 : z > 2 ? 0.5 : 0.32) {
    const x = groundX(G, u, z);
    const y = groundY(G, z);
    const s = 1 / z;
    if (x < -40 || x > W + 40) continue;
    const ph = VINE_H * 1.02 * s;
    solid(ctx, (p) => p.rect(x - 2.4 * s, y - ph, 4.8 * s, ph), { x: x - 2.4 * s, y: y - ph, w: 4.8 * s, h: ph }, 'wood', airMix('#8a6a4a', (1 - s) * 0.9, AIR), { line: Math.max(0.4, 1.2 * s), depth: 1 - s, air: AIR });
  }
  // the canopy: leaf clumps along the row, far to near, their sun side lit; grapes under them
  for (const z of zs) {
    const x = groundX(G, u, z);
    const y = groundY(G, z);
    const s = 1 / z;
    if (x < -60 || x > W + 60) continue;
    const depth = sat(1 - s * 1.05);
    const top = y - VINE_H * s;
    const bot = y - VINE_H * CANOPY * s;
    const n = Math.max(2, Math.round(6 * Math.min(1, s * 2.5)));
    for (let i = 0; i < n; i++) {
      const cy = lerp(top + 8 * s, bot - 4 * s, r());
      const cx = x + (r() - 0.5) * 14 * s - side * 4 * s;
      const rad = (9 + r() * 9) * s;
      const base = r() < 0.5 ? '#3e6a22' : '#4a7a2a';
      const body = airMix(lit ? base : shade(base, -0.25), depth, AIR);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad * 1.1, rad, r() * 3, 0, TAU);
      ctx.fill();
      // the lit part: the top and (for a lit row) the side towards the lane
      ctx.fillStyle = airMix(lit ? '#a8c858' : '#7a9a40', depth, AIR);
      ctx.beginPath();
      ctx.ellipse(cx - side * rad * 0.25, cy - rad * 0.35, rad * 0.6, rad * 0.45, 0, 0, TAU);
      ctx.fill();
      if (s > 0.25) {
        // single leaves at the clump's edge: five-lobed, veined
        for (let q = 0; q < 2; q++) {
          const lx = cx + (r() - 0.5) * rad * 1.6;
          const ly = cy + (r() - 0.5) * rad * 1.4;
          leaf(ctx, lx, ly, rad * 0.55, r() * TAU, airMix(lit ? '#8ab848' : '#5a8030', depth, AIR));
        }
      }
    }
    // grape clusters hanging under the canopy
    if (r() < (s > 0.3 ? 0.65 : 0.35) && s > 0.12) {
      const gx = x + (r() - 0.5) * 10 * s - side * 6 * s;
      grapes(ctx, r, gx, bot - 2 * s, 11 * s, depth, lit);
    }
  }
  // the wire along the canopy's foot
  ctx.strokeStyle = airMix('#c8c0b0', 0.4, AIR);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(groundX(G, u, Z_END), groundY(G, Z_END) - VINE_H * CANOPY * (1 / Z_END));
  ctx.lineTo(groundX(G, u, 0.75), groundY(G, 0.75) - VINE_H * CANOPY * (1 / 0.75));
  ctx.stroke();
}

/** A vine leaf: five lobes, a vein or two, its edge darker. */
function leaf(ctx: Ctx, x: number, y: number, s: number, rot: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + ((i - 2) / 2.5) * 1.3;
    ctx.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55 + s * 0.3, s * 0.45, s * 0.32, a, 0, TAU);
  }
  ctx.fill();
  ctx.strokeStyle = rgba('#1a3010', 0.4);
  ctx.lineWidth = Math.max(0.4, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.3);
  ctx.lineTo(0, -s * 0.5);
  ctx.moveTo(0, s * 0.2);
  ctx.lineTo(-s * 0.5, -s * 0.2);
  ctx.moveTo(0, s * 0.2);
  ctx.lineTo(s * 0.5, -s * 0.2);
  ctx.stroke();
  ctx.restore();
}

/** A bunch of grapes: berries heaped into a cone, each lit with a highlight, the bloom on them. */
function grapes(ctx: Ctx, r: R, x: number, y: number, s: number, depth: number, lit: boolean): void {
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const n = rows - row;
    for (let i = 0; i < n; i++) {
      const bx = x + (i - (n - 1) / 2) * s * 0.36 + (r() - 0.5) * s * 0.08;
      const by = y + row * s * 0.3;
      const br = s * 0.2;
      ctx.fillStyle = airMix(lit ? '#5a2a5a' : '#3a1a3e', depth, AIR);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fill();
      if (s > 3) {
        ctx.fillStyle = airMix('#9a6aa8', depth, AIR);
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.4, 0, TAU);
        ctx.fill();
      }
    }
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  farLand(ctx, r);
  groundShade(ctx, { x: 0, y: HOR, w: W, h: H - HOR }, G, AIR, groundShader);
  // the lane's left row throws its shade across the track's left (the sun low at the left)
  softly(ctx, { x: 0, y: HOR, w: W, h: H - HOR }, (g) => {
    g.fillStyle = rgba('#3a2a40', 0.42);
    g.beginPath();
    g.moveTo(groundX(G, -0.66, Z_END), groundY(G, Z_END));
    g.lineTo(groundX(G, -0.2, Z_END), groundY(G, Z_END));
    g.lineTo(groundX(G, -0.2, 0.8), groundY(G, 0.8));
    g.lineTo(groundX(G, -0.66, 0.8), groundY(G, 0.8));
    g.closePath();
    g.fill();
    // and the posts' long shadows over the dirt, falling down-right
    g.strokeStyle = rgba('#3a2a40', 0.3);
    g.lineCap = 'round';
    for (let z = 1.0; z < 6; z += 0.5) {
      const x = groundX(G, -0.66, z);
      const y = groundY(G, z);
      g.lineWidth = 3 / z;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 70 / z, y + 4 / z);
      g.stroke();
    }
  });
  // clods, pebbles and a few fallen leaves on the track (near ones bigger)
  for (let i = 0; i < 110; i++) {
    const z = 1 + r() ** 1.6 * 5;
    const u = (r() - 0.5) * 0.9;
    const x = groundX(G, u, z);
    const y = groundY(G, z);
    const s = 1 / z;
    if (r() < 0.2) {
      leaf(ctx, x, y, 4.5 * s, r() * TAU, r() < 0.5 ? '#c89a3a' : '#a86a2a');
      continue;
    }
    ctx.fillStyle = rgba('#3a2a1a', 0.35);
    ctx.beginPath();
    ctx.ellipse(x + 1.5 * s, y + 0.8 * s, 3 * s, 1.2 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = r() < 0.5 ? '#c8a070' : '#a88050';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.6 * s, 1.6 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#f8e0b0', 0.6);
    ctx.beginPath();
    ctx.ellipse(x - 0.8 * s, y - 0.6 * s, 1.1 * s, 0.6 * s, 0, 0, TAU);
    ctx.fill();
  }
  // the rows, outermost first (the lane's own two nearest us), each far to near
  for (const u of ROWS.slice().reverse()) {
    vineRow(ctx, r, -u);
    vineRow(ctx, r, u);
  }
  // the near corners: big leaves and bunches hanging into the frame, close to us
  for (const [x, y, sd] of [
    [20, 150, -1],
    [548, 140, 1],
  ] as const) {
    for (let i = 0; i < 9; i++) leaf(ctx, x + (r() - 0.5) * 60, y + r() * 70, 14 + r() * 8, r() * TAU, sd > 0 ? (r() < 0.5 ? '#7aa83a' : '#5a8a2a') : r() < 0.5 ? '#3e6a22' : '#4e7a2a');
    grapes(ctx, r, x - sd * 16, y + 54, 32, 0, sd > 0);
  }
  // the low sun's haze over it all
  const hg = ctx.createLinearGradient(0, 0, W, 0);
  hg.addColorStop(0, rgba('#ffd8a0', 0.22));
  hg.addColorStop(0.5, rgba('#ffd8a0', 0.04));
  hg.addColorStop(1, rgba('#ffd8a0', 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, H);
}

// ——— the feet ———

const SUN_L: FootLight = {
  key: { from: [-0.75, -0.6], lit: '#fff2dc', shade: '#9a88a0' },
  wash: '#fff6e8',
  bounce: { col: '#e8b070', a: 0.3 },
  rims: [{ from: [-0.8, -0.5], col: '#ffe0a0', a: 0.75, w: 2.5 }],
};

interface Parts {
  rest: LitFoot[];
  hit: LitFoot[];
  col: (HTMLCanvasElement | null)[];
  plane: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  puff: HTMLCanvasElement;
  sheetPat: CanvasPattern;
  jet: HTMLCanvasElement;
}

/** A sheet of falling sauce: fine streaks, brighter at its foot, soft at its ends; painted once. */
function sheetSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(64, 96);
  x.fillStyle = rgba('#5ad010', 0.42);
  x.fillRect(0, 0, 64, 96);
  for (let i = 0; i < 40; i++) {
    const sx = hash(i + 300) * 64;
    const y0 = hash(i + 304) * 96;
    const len = 18 + hash(i + 301) * 40;
    const a = 0.35 + hash(i + 302) * 0.5;
    x.strokeStyle = rgba(hash(i + 305) < 0.4 ? '#e8ffb0' : ACID, a);
    x.lineWidth = 0.8 + hash(i + 303) * 1.8;
    x.lineCap = 'round';
    for (const dy of [0, -96, 96]) {
      x.beginPath();
      x.moveTo(sx, y0 + dy);
      x.lineTo(sx + 1, y0 + len + dy);
      x.stroke();
    }
  }
  return c;
}

/** A soft puff of sauce mist, painted once. */
function puffSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(48, 48);
  const g = x.createRadialGradient(22, 21, 1, 24, 24, 23);
  g.addColorStop(0, rgba('#e8ffb0', 0.95));
  g.addColorStop(0.45, rgba(ACID, 0.6));
  g.addColorStop(1, rgba(ACID_D, 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest: LitFoot[] = [];
  const hit: LitFoot[] = [];
  const col: (HTMLCanvasElement | null)[] = [];
  for (const [i, f] of FEET.entries()) {
    const o = { leg: f.leg ? 40 : 90, light: f.leg ? SUN_L : { ...SUN_L, fade: [340, 296] as [number, number] }, flip: f.flip };
    let a = yield* litFootSteps(f.id, pose({ curl: 0.05, wiggle: [0.1, 0, 0.08, -0.05, 0.1 + i * 0.04] }), f.w, o);
    yield;
    let b = yield* litFootSteps(f.id, pose({ curl: 0.45, wiggle: [0.4, -0.3, 0.35, -0.35, 0.3] }), f.w, o);
    yield;
    if (f.leg) {
      a = legTop(a);
      b = legTop(b);
    }
    rest.push(a);
    hit.push(b);
    col.push(f.leg ? legColumn(a, { col: '#4a3a3a', a: 0.12 }, 60) : null);
  }
  const plane = planeSprite();
  yield;
  const shadow = shadowSprite(plane);
  const puff = puffSprite();
  const sheetPat = makeCanvas(1, 1)[1].createPattern(sheetSprite(), 'repeat')!;
  const [jet, jx] = makeCanvas(6, 32);
  const jg = jx.createLinearGradient(0, 0, 0, 32);
  jg.addColorStop(0, rgba('#f0ffc8', 0.9));
  jg.addColorStop(1, rgba(ACID, 0));
  jx.fillStyle = jg;
  jx.beginPath();
  jx.ellipse(3, 16, 2.4, 16, 0, 0, TAU);
  jx.fill();
  yield;
  return (partsC.v = { rest, hit, col, plane, shadow, puff, sheetPat, jet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** The plane over its pass (u 0…1): in from off the upper right, swooping low over the lane, climbing out left. */
function planeAt(u: number): { x: number; y: number; s: number; bank: number } {
  const e = u * 0.8 + ease(u) * 0.2;
  const x = lerp(880, -330, e);
  const y = lerp(30, 6, e) + Math.sin(e * Math.PI) ** 1.5 * 64;
  return { x, y, s: 1.75 - e * 0.6, bank: -0.1 + e * 0.28 };
}
/** When (in the pass) the plane's boom is over screen x. */
function passAt(x: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (planeAt(m).x > x) lo = m;
    else hi = m;
  }
  return lo * PASS;
}
/** Each foot's moment: when the falling sauce reaches it (the plane passed over it, the mist's fall). */
/** The spray's fall below the boom after a seconds (it's forced down, then drops) and its drift back. */
const fallAt = (a: number) => a * 240 + a * a * 120;
const DRIFT = 30;
/** Each foot's moment: when the spray shed over it reaches its instep. */
const HITS = FEET.map((f) => {
  let best = 0;
  let err = 1e9;
  for (let te = 0; te < PASS; te += 0.01) {
    const pl = planeAt(te / PASS);
    const bx = pl.x - (BOOM_MID.x - PCX) * pl.s;
    const by = pl.y + (BOOM_MID.y - PCY) * pl.s;
    const dy = f.y - f.w * 0.5 - by;
    if (dy <= 0) continue;
    const a = (-240 + Math.sqrt(240 * 240 + 4 * 120 * dy)) / 240;
    const e = Math.abs(bx + a * DRIFT - f.x);
    if (e < err) {
      err = e;
      best = te + a;
    }
  }
  return best;
});
const STILL_T = passAt(168);

/** The spray: puffs shed from the boom while the plane is over the frame; each drifts back, falls and spreads. */
const EMIT0 = passAt(620);
const EMIT1 = passAt(-60);
const EMIT_DT = 0.04;
const LIFE = 1.5;
function spray(ctx: Ctx, P: Parts, t: number): void {
  if (t > EMIT1 + LIFE) return;
  // the curtain: a sheet hanging under the plane's path, its top where the sauce has just left the boom, its foot where
  // the first of it has fallen to; each stretch between two sheddings its own quad, fading as it settles
  const pts: { x: number; top: number; bot: number; half: number; a: number }[] = [];
  for (let te = EMIT0; te < Math.min(t, EMIT1) + EMIT_DT; te += EMIT_DT) {
    const tt = Math.min(te, t, EMIT1);
    const a = t - tt;
    if (a > LIFE) continue;
    const pl = planeAt(tt / PASS);
    const x0 = pl.x - (BOOM[1].x - PCX) * pl.s;
    const x1 = pl.x - (BOOM[0].x - PCX) * pl.s;
    const by = pl.y + (BOOM_MID.y - PCY) * pl.s;
    pts.push({ x: (x0 + x1) / 2 + a * DRIFT, top: by + fallAt(Math.max(0, a - 0.3)), bot: by + fallAt(a), half: ((x1 - x0) / 2) * (1 + a * 0.4), a });
  }
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    const k = (p.a + q.a) / 2 / LIFE;
    // (the first and last stretches carry the boom's half-span past their ends)
    const px = p.x + (i === 1 ? p.half : 0);
    const qx = q.x - (i === pts.length - 1 ? q.half : 0);
    ctx.globalAlpha = 0.85 * (1 - k) ** 1.4 * sat(i / 3) * sat((pts.length - i) / 3);
    ctx.fillStyle = P.sheetPat;
    ctx.beginPath();
    ctx.moveTo(px, p.top);
    ctx.lineTo(qx, q.top);
    ctx.lineTo(qx, q.bot);
    ctx.lineTo(px, p.bot);
    ctx.closePath();
    ctx.fill();
  }
  // its leading foot: a bright wet edge of drops
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i];
    const k = p.a / LIFE;
    for (let q = 0; q < 3; q++) {
      const hx = hash(i * 7 + q);
      glowFast(ctx, p.x + (hx - 0.5) * p.half * 1.6, p.bot + hash(i * 7 + q + 3) * 8, 3 + hx * 3, ACID, 0.7 * (1 - k));
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // and where it reaches the vines and the track, a splash of mist
  for (let i = 0; i < pts.length; i += 3) {
    const p = pts[i];
    if (p.bot < 200) continue;
    const k = p.a / LIFE;
    const rad = 14 + (p.bot - 200) * 0.3;
    ctx.globalAlpha = 0.35 * (1 - k);
    ctx.drawImage(P.puff, p.x - rad * 1.4, p.bot - rad * 0.6, rad * 2.8, rad * 1.2);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The mist settling over the canopy after the pass, thinning out. */
function settle(ctx: Ctx, P: Parts, t: number): void {
  const k = (t - EMIT0 - 0.9) / 3.2;
  if (k < 0 || k > 1) return;
  const a = Math.sin(k * Math.PI) * 0.28;
  for (let q = 0; q < 9; q++) {
    const x = 40 + q * 62 + Math.sin(t * w(TAU * 0.25) + q) * 6;
    const y = 168 + (q % 3) * 14 + k * 14;
    const r = 46 + (q % 2) * 12;
    ctx.globalAlpha = a;
    ctx.drawImage(P.puff, x - r, y - r * 0.55, r * 2, r * 1.1);
  }
  ctx.globalAlpha = 1;
}

/** The plane: its shadow racing over the rows below it, the sprite banked along its path, the propeller spinning. */
function plane(ctx: Ctx, P: Parts, t: number): void {
  if (t >= PASS) return;
  const pl = planeAt(t / PASS);
  ctx.save();
  ctx.translate(pl.x, pl.y);
  ctx.rotate(pl.bank);
  ctx.scale(-pl.s, pl.s);
  ctx.drawImage(P.plane, -PCX, -PCY, PW, PH);
  // the jets out of the boom's nozzles while it's over the vines
  if (t > EMIT0 && t < EMIT1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const nx = lerp(BOOM[0].x, BOOM[1].x, u) - PCX;
      const ny = lerp(BOOM[0].y, BOOM[1].y, u) - PCY;
      const fl = 0.8 + 0.2 * Math.sin(t * w(TAU * 9) + i * 2.1);
      ctx.drawImage(P.jet, nx - 2, ny, 5, 30 * fl);
    }
    ctx.restore();
  }
  // the propeller: a blurred disc and two blades' streaks
  ctx.save();
  ctx.translate(HUB.x - PCX, HUB.y - PCY);
  ctx.scale(0.32, 1);
  ctx.fillStyle = rgba('#e8e0d0', 0.22);
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, TAU);
  ctx.fill();
  const ph = t * cyc(23) * TAU;
  ctx.strokeStyle = rgba('#2a2420', 0.55);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let b = 0; b < 2; b++) {
    const an = ph + b * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(an) * 4, Math.sin(an) * 4);
    ctx.lineTo(Math.cos(an) * 31, Math.sin(an) * 31);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#f0e8d8', 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 31, 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function planeShadow(ctx: Ctx, P: Parts, t: number): void {
  if (t >= PASS) return;
  const pl = planeAt(t / PASS);
  // (the low sun at the upper left: the shadow falls ahead and well below, squashed onto the rows)
  const sx = pl.x + 90;
  const sy = 214 + (pl.y - 70) * 0.4;
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.translate(sx, sy);
  ctx.scale(-pl.s * 0.95, pl.s * 0.3);
  ctx.drawImage(P.shadow, -PCX, -PCY, PW, PH);
  ctx.restore();
}

/** The far turn: the plane, small and hazy over the hills, banking round from the right to the left for its next
 *  pass. */
function farPlane(ctx: Ctx, P: Parts, t: number): void {
  if (t < TURN0 || t > TURN1) return;
  const u = (t - TURN0) / (TURN1 - TURN0);
  const x = lerp(-60, 600, u);
  const y = 84 + Math.sin(u * Math.PI) * 10;
  const s = 0.28 + Math.sin(u * Math.PI) * 0.06;
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(0.12);
  ctx.drawImage(P.plane, -PCX, -PCY, PW, PH);
  ctx.restore();
}

/** Foot i's stance: idle, the flinch as the sauce lands, a hop, then an uneasy shuffle under its mark. */
function footAt(i: number, t: number): { tilt: number; sx: number; sy: number; lift: number; hit: boolean } {
  const h = HITS[i];
  const idle = Math.sin(t * w(TAU * 0.5) + i * 1.7) * 0.02;
  const k = t - h;
  if (k >= 0 && k < 0.9) {
    const sq = k < 0.12 ? k / 0.12 : Math.max(0, 1 - (k - 0.12) / 0.3);
    const hop = k > 0.12 && k < 0.6 ? Math.sin(((k - 0.12) / 0.48) * Math.PI) * 70 : 0;
    return { tilt: idle + Math.sin(k * 30) * 0.05 * (1 - k), sx: 1 + sq * 0.12, sy: 1 - sq * 0.16, lift: hop, hit: true };
  }
  const marked = k >= 0.9 && t < FADE + i * 0.18;
  const shuffle = marked ? Math.sin(t * w(TAU * 2) + i) * 0.03 : 0;
  return { tilt: idle + shuffle, sx: 1, sy: 1, lift: 0, hit: marked && Math.sin(t * w(TAU * 0.75) + i) > 0.6 };
}

/** The mark's strength on foot i: blooming at its hit (with an overshoot), holding, fading before the next pass. */
function markAt(i: number, t: number): { a: number; bloom: number } {
  const k = t - HITS[i];
  if (k < 0) return { a: 0, bloom: 0 };
  const f0 = FADE + i * 0.18;
  const fade = t < f0 ? 1 : sat(1 - (t - f0) / 0.9);
  const bloom = k < 0.35 ? ease(k / 0.35) * 1.15 : k < 0.6 ? lerp(1.15, 1, (k - 0.35) / 0.25) : 1;
  return { a: fade, bloom };
}

/** The bullseye: on the ground round the foot (lying in perspective) and on the foot itself, glowing acid green, rings
 *  pulsing outwards; a splash of drops as it lands; the sauce sizzling off it in wisps. */
function mark(ctx: Ctx, P: Parts, i: number, t: number, onFoot: boolean): void {
  const f = FEET[i];
  const m = markAt(i, t);
  if (m.a <= 0 || m.bloom <= 0) return;
  const pulse = 0.85 + 0.15 * Math.sin(t * w(TAU * 1.5) + i * 1.3);
  const s = f.w / 90;
  if (!onFoot) {
    // the ground ring
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(1, 0.3);
    ctx.globalAlpha = m.a;
    glowFast(ctx, 0, 0, 80 * s * m.bloom, ACID, 0.45 * pulse);
    ctx.strokeStyle = rgba(ACID, 0.85);
    for (const [rr, lw] of [
      [70, 5],
      [48, 4],
    ] as const) {
      ctx.lineWidth = lw * s;
      ctx.beginPath();
      ctx.arc(0, 0, rr * s * m.bloom, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  // on the foot: the rings over its front, a dot at the centre
  const st = footAt(i, t);
  const cx = f.x;
  const cy = f.y - f.w * 0.42 - st.lift * (f.w / 220);
  const R = f.w * 0.31 * m.bloom * (0.7 + 0.3 * m.a);
  ctx.save();
  ctx.globalAlpha = m.a;
  glowFast(ctx, cx, cy, R * 1.9, ACID, 0.55 * pulse);
  // (laid over the foot's front: a little squashed, as the instep turns away at the top)
  ctx.translate(cx, cy);
  ctx.scale(1, 0.88);
  ctx.lineCap = 'round';
  // its shadow on the skin, down and right of it (the low sun at the left)
  ctx.strokeStyle = rgba('#3a2010', 0.35);
  ctx.lineWidth = f.w * 0.12;
  ctx.beginPath();
  ctx.arc(f.w * 0.025, f.w * 0.03, R, 0, TAU);
  ctx.stroke();
  for (const [rr, col, lw] of [
    [1, '#2a6a0a', 0.2],
    [1, ACID, 0.13],
    [0.62, '#2a6a0a', 0.15],
    [0.62, '#e8ffb0', 0.09],
  ] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = f.w * lw;
    ctx.beginPath();
    ctx.arc(0, 0, R * rr, 0, TAU);
    ctx.stroke();
  }
  // the wet sheen along its upper left
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.lineWidth = f.w * 0.025;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.02, Math.PI * 1.08, Math.PI * 1.45);
  ctx.stroke();
  ctx.fillStyle = ACID;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f4ffd8';
  ctx.beginPath();
  ctx.arc(-R * 0.07, -R * 0.07, R * 0.1, 0, TAU);
  ctx.fill();
  ctx.setTransform(ctx.getTransform().scale(1, 1 / 0.88).translate(-cx, -cy));
  // a ring travelling out from it every so often
  const ph = (t * cyc(0.7) + i * 0.3) % 1;
  ctx.strokeStyle = rgba(ACID, 0.6 * (1 - ph));
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, R * (1 + ph * 0.9), 0, TAU);
  ctx.stroke();
  ctx.restore();
  const k = t - HITS[i];
  // the splash as it lands: drops thrown out and falling
  if (k < 0.6) {
    for (let q = 0; q < 9; q++) {
      const an = -Math.PI * (0.1 + hash(q + i * 9) * 0.8);
      const sp = (60 + hash(q + 40) * 80) * s;
      const x = cx + Math.cos(an) * sp * k;
      const y = cy + Math.sin(an) * sp * k + 260 * k * k;
      glowFast(ctx, x, y, 4 * s, ACID, 1 - k / 0.6);
    }
  }
  // sizzle: wisps curling up off it
  if (m.a > 0.05) {
    for (let q = 0; q < 3; q++) {
      const ph2 = (t * cyc(0.8) + q / 3 + i * 0.2) % 1;
      const x = cx + (q - 1) * f.w * 0.2 + Math.sin(ph2 * 6 + q) * 4 * s;
      const y = cy - R * 0.5 - ph2 * 40 * s;
      ctx.globalAlpha = 0.35 * Math.sin(ph2 * Math.PI) * m.a;
      ctx.drawImage(P.puff, x - 7 * s, y - 7 * s, 14 * s, 14 * s);
    }
    ctx.globalAlpha = 1;
  }
}

/** A foot's soft shadow on the dirt (the low sun: thrown down-right), painted once and stretched. */
const footShadowC = C.slot<HTMLCanvasElement>();
function footShadow(): HTMLCanvasElement {
  if (footShadowC.v) return footShadowC.v;
  const [c, x] = makeCanvas(64, 32);
  const g = x.createRadialGradient(32, 16, 0.5, 32, 16, 32);
  g.addColorStop(0, rgba('#3a2420', 0.6));
  g.addColorStop(0.55, rgba('#3a2420', 0.35));
  g.addColorStop(1, rgba('#3a2420', 0));
  x.fillStyle = g;
  x.save();
  x.scale(1, 0.5);
  x.fillRect(0, 0, 64, 64);
  x.restore();
  return (footShadowC.v = c);
}

function foot(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FEET[i];
  const s = footAt(i, t);
  const lf = s.hit ? P.hit[i] : P.rest[i];
  const up = s.lift * (f.w / 220);
  ctx.globalAlpha = 1 / (1 + up / 20);
  ctx.drawImage(footShadow(), f.x - f.w * 0.45, f.y - f.w * 0.1, f.w * 1.5, f.w * 0.28);
  ctx.globalAlpha = 1;
  mark(ctx, P, i, t, false);
  const col = P.col[i];
  if (col) drawLegColumn(ctx, lf, col, s, f.x, f.y, f.w, 300);
  drawLitFoot(ctx, lf, s, f.x, f.y, f.w);
  mark(ctx, P, i, t, true);
}

/** The hold's living light: two cloud shadows sliding over the rows, golden motes drifting in the low sun. */
function ambient(ctx: Ctx, t: number): void {
  for (let q = 0; q < 2; q++) {
    const ph = (t * cyc(0.125) + q * 0.5) % 1;
    const x = -260 + ph * (W + 520);
    const y = 196 + q * 46;
    ctx.globalAlpha = 0.22;
    ctx.drawImage(footShadow(), x - 200, y - 40, 400, 80);
  }
  ctx.globalAlpha = 1;
  for (let q = 0; q < 14; q++) {
    const ph = (t * cyc(0.25) + hash(q + 500)) % 1;
    const x = (hash(q + 501) * W + ph * 60) % W;
    const y = 120 + hash(q + 502) * 120 - ph * 30;
    glowFast(ctx, x, y, 2.2, '#ffe8a0', 0.7 * Math.sin(ph * Math.PI));
  }
}

const FAR_FIRST = [3, 2, 1, 0];

function scene(ctx: Ctx, P: Parts, t: number): void {
  ambient(ctx, t);
  farPlane(ctx, P, t);
  planeShadow(ctx, P, t);
  settle(ctx, P, t);
  // far feet first
  for (const i of FAR_FIRST) foot(ctx, P, i, t);
  spray(ctx, P, t);
  plane(ctx, P, t);
}

export const ACID_CARD: CardSceneSpec = {
  id: 'acid',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 175, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff2dc', 0.04, { warm: '#ffc878', cool: '#5a6ab0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#1a0c06', 0.55),
};

registerCardScene(ACID_CARD, (k) => {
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

