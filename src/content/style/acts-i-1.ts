// Batch I, part 1: the swarms of the themed feet's last batch (Raptor Claws, Seagull Feet, Penguin Paddlers), drawn
// front-on in the style kit like every foot: one silhouette each, one light from the top left, materials. Their life
// in play: src/content/styleLive/extras.ts.

import type { FootArt } from '../../data/feet';
import { LIGHT, type PathFn, type Pose, ao, crease, glint, inkOf, softFill, softStroke, spec, texture } from '../../art/style/kit';
import { Sil } from '../../art/style/sil';
import { type PartDef, registerStyle } from '../../art/style/registry';
import { clawPath, contact, paintClaw } from '../../art/style/details';
import { type Ctx, hashStr, mix, rgba, rng, shade } from '../../art/util';
import { CX, ell, hgrad, piece, prop, vgrad, within } from './roster-kit';
import { DMAT, LX, LY, oneLight } from './acts-d-kit';
import { lightWash } from './acts-h-kit';
import { type LToe, type Opts, type P2, featherPath, featherRows, ltoePath, paintFeather, paintScalyToe, reticulate, toeAng, toeAt, webPath } from './acts-i-kit';

/** A pose's curl drawing a long toe in towards its root (curled) or out (splayed), its tip bobbing by `w`. */
function poseLToe(t: LToe, p: Pose, i: number): LToe {
  const c = Math.max(0, p.curl);
  const s = Math.max(0, -p.curl);
  const w = p.wiggle[i] ?? 0;
  const k = 1 - 0.22 * c + 0.04 * s + 0.05 * w;
  return { ...t, x1: t.x0 + (t.x1 - t.x0) * k + (t.x1 - CX) * 0.12 * s, y1: t.y0 + (t.y1 - t.y0) * k };
}

/** A claw at a toe's tip, pointing on along the toe (turned out by `turn`). */
function tipClaw(t: LToe, len: number, w: number, hook: number, turn = 0): { x: number; y: number; ang: number; len: number; w: number; hook: number } {
  const tip = toeAt(t, 0.94);
  return { x: tip.x, y: tip.y, ang: toeAng(t) + turn, len, w, hook };
}

type Claw = ReturnType<typeof tipClaw>;
const clawOf = (k: Claw): PathFn => clawPath(k.x, k.y, k.ang, k.len, k.w, k.hook);

function drawClaw(g: Ctx, k: Claw, horn: string, dark: string): void {
  contact(g, (c) => {
    clawOf(k)(c);
    c.fill();
  }, 0.55, 2.2, 3);
  paintClaw(g, k.x, k.y, k.ang, k.len, k.w, k.hook, horn, dark);
  spec(g, k.x + Math.cos(k.ang) * k.len * 0.3 - 2, k.y + Math.sin(k.ang) * k.len * 0.3, 2, 5, 0.55, k.ang - Math.PI / 2);
}

// ════════════════════════ Raptor Claws ════════════════════════
// A pack hunter's foot, lean and fast: a tawny scaled shank barred with dark brown tiger stripes, a ruff of rust quills
// at the top, barred like a hawk's, and three toes: two splayed forward with hooked black claws, and the inner toe held
// up off the ground carrying the great curved killing claw. Pale cream scales under the toes. In play the toes twitch,
// the sickle claw taps, and claws scrape sparks off the floor as it lands.

const RAPTOR_TOES: LToe[] = [
  { x0: CX - 22, y0: 150, x1: CX - 78, y1: 224, w0: 30, w1: 18 },
  { x0: CX, y0: 152, x1: CX - 2, y1: 240, w0: 32, w1: 20 },
  // the inner toe, held up: short, its tip turned up to carry the sickle claw
  { x0: CX + 24, y0: 146, x1: CX + 62, y1: 182, w0: 30, w1: 22 },
];

/** The sickle claw's size: how high it stands off the raised toe and how thick it is at its root. */
export const SICKLE = { len: 72, w: 24 };

const raptorShank: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 34, 30);
  c.bezierCurveTo(CX - 32, 80, CX - 30, 126, CX - 44, 158);
  c.quadraticCurveTo(CX, 176, CX + 44, 156);
  c.bezierCurveTo(CX + 30, 124, CX + 32, 80, CX + 34, 30);
  c.closePath();
};

/** The ruff of quills over the shank's top: narrow at the leg, flaring into a jagged hem. */
const raptorRuff: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 50, -6);
  c.bezierCurveTo(CX - 54, 20, CX - 78, 36, CX - 82, 64);
  c.quadraticCurveTo(CX, 84, CX + 82, 64);
  c.bezierCurveTo(CX + 78, 36, CX + 54, 20, CX + 50, -6);
  c.closePath();
};

/** The ruff's hem: long rust quills hanging over the shank (root x, y, angle, length, width). */
const RAPTOR_HEM: [number, number, number, number, number][] = (() => {
  const r = rng(hashStr('raptor-hem'));
  const out: [number, number, number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const side = (u - 0.5) * 2;
    out.push([CX - 74 + u * 148, 56 + (1 - side * side) * 10 + (r() - 0.5) * 4, Math.PI / 2 - side * 0.45, 30 + Math.abs(side) * 8 + r() * 8, 15 + r() * 4]);
  }
  return out;
})();
const RAPTOR_ROWS = featherRows(rng(hashStr('raptor-rows')), 3, 6, 48, 54, 74, [30, 38], [20, 25], 0.55);

/** The sickle claw: a crescent standing up off the raised toe's end, sweeping out and up, its point hooking back in
 * over the foot. Its root (x, y), its height and how far it leans out (`lean`, a tap tips it). */
interface Sickle { x: number; y: number; len: number; w: number; lean: number }
function sickleClaw(t: LToe, curl: number, tap: number): Sickle {
  const tip = toeAt(t, 0.86);
  return { x: tip.x, y: tip.y - 2, len: SICKLE.len * (1 - curl * 0.1), w: SICKLE.w, lean: 1 + tap * 0.12 - curl * 0.1 };
}
/** Its outline: the outer edge bowing out, the inner edge tighter, both meeting at the hooked point. */
const sicklePath = (k: Sickle): PathFn => (c) => {
  const L = k.len;
  const tx = k.x - L * 0.12;
  const ty = k.y - L;
  c.beginPath();
  c.moveTo(k.x - k.w * 0.5, k.y);
  c.quadraticCurveTo(k.x - k.w * 0.2, k.y - L * 0.55, tx, ty);
  c.quadraticCurveTo(k.x + L * 0.5 * k.lean, k.y - L * 0.75, k.x + k.w * 0.55, k.y + 2);
  c.closePath();
};
function paintSickle(g: Ctx, k: Sickle, horn: string): void {
  const path = sicklePath(k);
  contact(g, (c) => { path(c); c.fill(); }, 0.6, 2.4, 3);
  within(g, path, () => {
    // dark keratin, a little paler at the root, black at the point
    g.fillStyle = vgrad(g, k.y - k.len, k.y + 4, [[0, '#050404'], [0.55, shade(horn, -0.2)], [1, horn]]);
    g.fillRect(k.x - k.len, k.y - k.len - 4, k.len * 2, k.len + 10);
    // its far (outer) side falls into shadow
    g.fillStyle = hgrad(g, k.x - k.w, k.x + k.len * 0.5, [[0, rgba(LIGHT.key, 0.18)], [0.5, rgba('#000000', 0)], [1, rgba('#000000', 0.5)]]);
    g.fillRect(k.x - k.len, k.y - k.len - 4, k.len * 2, k.len + 10);
    // growth ridges across it
    for (const f of [0.2, 0.36, 0.52]) softStroke(g, (c) => { c.moveTo(k.x - k.w * 0.4, k.y - k.len * f); c.quadraticCurveTo(k.x + k.w * 0.2, k.y - k.len * f + 4, k.x + k.w * 0.9, k.y - k.len * (f + 0.05)); }, rgba('#000000', 0.35), 1.2, 0.5);
  });
  // the hard lit edge along its inner (top-left) curve, and a glint near the point
  softStroke(g, (c) => { c.moveTo(k.x - k.w * 0.4, k.y - 4); c.quadraticCurveTo(k.x - k.w * 0.16, k.y - k.len * 0.55, k.x - k.len * 0.1, k.y - k.len * 0.95); }, rgba('#fff4e0', 0.75), 1.6, 0.5);
  glint(g, k.x - k.len * 0.06, k.y - k.len * 0.8, 2.4, 0.9);
}

/** Dark tiger stripes across a scaly part (inside it): irregular bands, barred slightly diagonally. */
function stripes(g: Ctx, box: { x: number; y: number; w: number; h: number }, col: string, r: () => number, step: number, a = 0.55): void {
  for (let y = box.y + r() * step; y < box.y + box.h; y += step * (0.8 + r() * 0.5)) {
    const w = 5 + r() * 6;
    const tilt = (r() - 0.5) * 12;
    const draw = (c: Ctx) => {
      c.moveTo(box.x, y + tilt);
      c.bezierCurveTo(box.x + box.w * 0.3, y - 4 + tilt * 0.5, box.x + box.w * 0.6, y + 6 - tilt * 0.3, box.x + box.w, y - tilt);
    };
    softStroke(g, draw, rgba(col, a), w, 2.5);
  }
}

function drawRaptor(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const skin = art.skin ?? '#c08a4a';
  const dark = art.primary ?? '#4a3220';
  const belly = art.secondary ?? '#e8c890';
  const claw = art.nails ?? '#2a2420';
  const curl = Math.max(0, p.curl);
  const toes = RAPTOR_TOES.map((t, i) => poseLToe(t, p, i + 1));
  const claws = [tipClaw(toes[0], 34, 15, 0.4, 0.12), tipClaw(toes[1], 36, 16, 0.1)];
  const sickle = sickleClaw(toes[2], curl, p.wiggle[3] ?? 0);
  const hem = RAPTOR_HEM.map(([x, y, a, l, w]) => featherPath(x, y, a, l, w));
  const box = { x: CX - 130, y: -10, w: 260, h: 290 };
  const toePaths = toes.map((t) => ltoePath(t, 0.12));
  const parts = [raptorShank, ...toePaths, ...claws.map(clawOf), sicklePath(sickle), raptorRuff, ...hem];
  const sil = new Sil(ctx, parts, box);
  const g = sil.g;
  const r = rng(hashStr('raptor'));
  // the toes: the outer one first, then the raised inner one, then the middle one (nearest)
  for (const i of [0, 2, 1]) {
    const t = toes[i];
    piece(g, toePaths[i], { x: Math.min(t.x0, t.x1) - 24, y: t.y0 - 20, w: Math.abs(t.x1 - t.x0) + 48, h: Math.abs(t.y1 - t.y0) + 44 }, DMAT.hide, shade(skin, -0.1), { shadow: 0.75, size: 10, texA: 0.25 });
    within(g, toePaths[i], () => {
      stripes(g, { x: Math.min(t.x0, t.x1) - 30, y: t.y0 - 10, w: Math.abs(t.x1 - t.x0) + 60, h: Math.abs(t.y1 - t.y0) + 30 }, dark, r, 20, 0.45);
      // pale scales underneath, showing along its lower edge
      const a = toeAt(t, 0.5);
      softFill(g, (c) => { c.beginPath(); c.ellipse(a.x - a.nx * a.hw * 0.7, a.y - a.ny * a.hw * 0.7 + 4, a.hw * 0.7, Math.hypot(t.x1 - t.x0, t.y1 - t.y0) * 0.45, toeAng(t) - Math.PI / 2, 0, Math.PI * 2); }, rgba(belly, 0.4), 4);
    });
    paintScalyToe(g, t, toePaths[i], skin, r, { scutes: 6, pebbles: 14, knob: 0.12 });
    if (i < 2) drawClaw(g, claws[i], mix(claw, '#8a7a66', 0.35), '#050404');
  }
  // the sickle claw, held high: dark horn like the others, hooked, a hard lit edge
  paintSickle(g, sickle, mix(claw, '#8a7a66', 0.4));
  ao(g, sickle.x, sickle.y + 6, 10, 6, 0.55, 0, '#000000');
  // where the toes meet under the shank
  for (const [a, b] of [[0, 1], [1, 2]]) {
    const ta = toeAt(toes[a], 0.12);
    const tb = toeAt(toes[b], 0.12);
    ao(g, (ta.x + tb.x) / 2, (ta.y + tb.y) / 2 + 8, 11, 18, 0.85, 0, '#000000');
  }
  // the shank: tawny scutes down its front, small scales round its sides, barred dark
  ao(g, CX, 168, 48, 10, 0.7, 0, '#000000');
  piece(g, raptorShank, box, DMAT.hide, skin, { shadow: 0, size: 14, texA: 0.25 });
  within(g, raptorShank, () => {
    g.fillStyle = hgrad(g, CX - 40, CX + 40, [[0, rgba(LIGHT.key, 0.12)], [0.3, rgba(LIGHT.key, 0.04)], [0.7, rgba('#000000', 0.18)], [1, rgba('#000000', 0.45)]]);
    g.fillRect(CX - 46, 26, 92, 150);
    stripes(g, { x: CX - 46, y: 60, w: 92, h: 110 }, dark, r, 22, 0.55);
    for (let y = 74; y < 160; y += 11) {
      g.save();
      g.translate(CX, y);
      softStroke(g, (c) => { c.moveTo(-22, 2.5); c.quadraticCurveTo(0, 8.5, 22, 2.5); }, rgba('#000000', 0.45), 3, 1.4);
      softStroke(g, (c) => { c.moveTo(-22, -0.5); c.quadraticCurveTo(0, 5.5, 22, -0.5); }, rgba(shade(skin, 0.5), 0.5), 1.6, 0.6);
      g.restore();
    }
    for (let i = 0; i < 40; i++) {
      const side = r() < 0.5 ? -1 : 1;
      ao(g, CX + side * (26 + r() * 10) + 0.6, 60 + r() * 100, 2.4, 1.8, 0.4, 0, '#000000');
    }
  });
  // the ruff: rust quills with dark bars, the hem first, then the rows from the bottom up
  ao(g, CX, 80, 66, 12, 0.6, 0, '#000000');
  const rust = mix(skin, '#9a3a18', 0.55);
  for (const [x, y, a, l, w] of RAPTOR_HEM) paintFeather(g, x, y, a, l, w, rust, { bars: dark, tip: shade(rust, -0.3), tipAt: 0.75 });
  within(g, raptorRuff, () => {
    g.fillStyle = vgrad(g, -6, 80, [[0, shade(rust, -0.35)], [1, rust]]);
    g.fillRect(box.x, -10, box.w, 92);
  });
  for (const row of RAPTOR_ROWS) for (const [x, y, a, l, w] of row) paintFeather(g, CX + x, y, a, l, w, shade(rust, 0.06), { bars: dark });
  lightWash(g, box, 0.1, 0.32, '#140a04');
  sil.edge(rgba('#060300', 0.38), 16, LX * 9, LY * 9);
  sil.edge(rgba(LIGHT.rim, 0.5), 2.4, LX * 3, LY * 3);
  sil.finish(inkOf(shade(dark, -0.2)), { openTop: -5, inner: 0.3 });
}

registerStyle('raptor', {
  contactY: 262,
  halfWidth: 100,
  rig: { from: 170, to: 190 },
  leg: { kind: 'scales', hw: 46, join: 'blend', fade: 24 },
  draw(ctx, art, p, o) {
    drawRaptor(ctx, art, p, o);
  },
});

// ════════════════════════ Seagull Feet ════════════════════════
// A herring gull off the pier, front-on: a bib of white feathers over the top, its grey wings folded either side with
// black tips spotted white; under them a pink, reticulately scaled shank and three pink toes joined by webs, each with
// a small dark claw. A stolen chip is clamped across one web. In play its wings beat (harder when it's knocked about:
// the flutter trait), a white feather drifts off now and then, and it lands with a slap and a puff of sand.

const GULL_TOES: LToe[] = [
  { x0: CX - 18, y0: 150, x1: CX - 82, y1: 222, w0: 22, w1: 14 },
  { x0: CX, y0: 152, x1: CX, y1: 240, w0: 23, w1: 15 },
  { x0: CX + 18, y0: 150, x1: CX + 82, y1: 222, w0: 22, w1: 14 },
];
/** The wings' roots (sway parts). */
export const GULL_WINGS: { s: number; root: P2 }[] = [
  { s: -1, root: [CX - 56, 40] },
  { s: 1, root: [CX + 56, 40] },
];

const gullShank: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 24, 70);
  c.bezierCurveTo(CX - 22, 100, CX - 22, 130, CX - 30, 156);
  c.quadraticCurveTo(CX, 168, CX + 30, 156);
  c.bezierCurveTo(CX + 22, 130, CX + 22, 100, CX + 24, 70);
  c.closePath();
};
const gullBib: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 52, -6);
  c.bezierCurveTo(CX - 58, 24, CX - 84, 40, CX - 86, 72);
  c.quadraticCurveTo(CX, 98, CX + 86, 72);
  c.bezierCurveTo(CX + 84, 40, CX + 58, 24, CX + 52, -6);
  c.closePath();
};
const GULL_HEM: [number, number, number, number, number][] = (() => {
  const r = rng(hashStr('gull-hem'));
  const out: [number, number, number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const side = (u - 0.5) * 2;
    out.push([CX - 78 + u * 156, 66 + (1 - side * side) * 12 + (r() - 0.5) * 4, Math.PI / 2 - side * 0.4, 24 + Math.abs(side) * 6 + r() * 5, 26 + r() * 4]);
  }
  return out;
})();
const GULL_ROWS = featherRows(rng(hashStr('gull-rows')), 4, 0, 60, 52, 80, [30, 36], [30, 36], 0.45);

/** A gull's wing, folded: grey coverts, then long primaries running out to black tips with white spots. */
function gullWingFeathers(s: number, root: P2): [number, number, number, number, number][] {
  const out: [number, number, number, number, number][] = [];
  const base = s < 0 ? Math.PI : 0;
  for (let i = 0; i < 6; i++) {
    const a = base + s * (0.95 + i * 0.1);
    out.push([root[0], root[1], a, 112 - i * 6, 19 - i * 0.6]);
  }
  return out;
}

function gullWing(ctx: Ctx, s: number, root: P2, grey: string): void {
  const feathers = gullWingFeathers(s, root);
  const base = s < 0 ? Math.PI : 0;
  const coverts: [number, number, number, number, number][] = [
    [root[0], root[1] - 4, base + s * 0.2, 52, 34],
    [root[0] + s * 4, root[1] + 2, base + s * 0.55, 46, 32],
    [root[0] + s * 2, root[1] - 2, base + s * 0.38, 34, 36],
  ];
  const paths = [...feathers, ...coverts].map(([x, y, a, l, w]) => featherPath(x, y, a, l, w));
  const box = { x: root[0] - 110, y: root[1] - 60, w: 220, h: 170 };
  prop(ctx, paths, box, (g, sil) => {
    for (let i = feathers.length - 1; i >= 0; i--) {
      const [x, y, a, l, w] = feathers[i];
      paintFeather(g, x, y, a, l, w, shade(grey, -i * 0.02), { tip: '#16161c', tipAt: 0.58 });
      // the white mirror near the tip
      const tx = x + Math.cos(a) * l * 0.84;
      const ty = y + Math.sin(a) * l * 0.84;
      g.fillStyle = rgba('#f8f8f4', 0.92);
      g.beginPath();
      g.ellipse(tx, ty, w * 0.22, w * 0.3, a, 0, Math.PI * 2);
      g.fill();
    }
    for (const [x, y, a, l, w] of coverts) paintFeather(g, x, y, a, l, w, shade(grey, 0.06), { shaft: shade(grey, 0.25) });
    // a white trailing edge along the coverts
    softStroke(g, (c) => { c.moveTo(root[0] + s * 8, root[1] + 30); c.quadraticCurveTo(root[0] + s * 30, root[1] + 46, root[0] + s * 46, root[1] + 40); }, rgba('#ffffff', 0.55), 4, 1.5);
    ao(g, root[0], root[1], 14, 12, 0.5, 0, '#000000');
    sil.edge(rgba('#000006', 0.3), 10, LX * 5, LY * 5);
    sil.edge(rgba(LIGHT.rim, 0.55), 2.2, LX * 2.6, LY * 2.6);
  }, inkOf('#3a3e48'), { w: 3 });
}

function gullWingPart(i: number): PartDef {
  const { s, root } = GULL_WINGS[i];
  return { box: { x: root[0] - 114, y: root[1] - 64, w: 228, h: 178 }, frames: 1, pivot: root, draw: (g, art) => gullWing(g, s, root, art.secondary ?? '#a8b0bc') };
}

/** The stolen chip, clamped across the web between the middle and right toes. */
function paintChip(g: Ctx, x: number, y: number, rot: number): void {
  const L = 58;
  const W = 15;
  const chip: PathFn = (c) => {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    c.moveTo(-L / 2, -W / 2 + 1);
    c.lineTo(L / 2 - 2, -W / 2);
    c.quadraticCurveTo(L / 2 + 1, 0, L / 2 - 2, W / 2);
    c.lineTo(-L / 2, W / 2 - 1);
    c.quadraticCurveTo(-L / 2 - 2, 0, -L / 2, -W / 2 + 1);
    c.closePath();
    c.restore();
  };
  piece(g, chip, { x: x - L / 2, y: y - L / 2, w: L, h: L }, 'crust', '#f0c050', { shadow: 0.6, size: 4, texA: 0.25 });
  within(g, chip, () => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = vgrad(g, -W / 2, W / 2, [[0, rgba('#fff0b0', 0.45)], [0.5, rgba('#fff0b0', 0)], [1, rgba('#8a4a10', 0.4)]]);
    g.fillRect(-L, -W, L * 2, W * 2);
    // crisp browned ends and a fleck of salt
    g.fillStyle = rgba('#a85a18', 0.55);
    g.fillRect(L / 2 - 6, -W, 8, W * 2);
    g.fillRect(-L / 2 - 2, -W, 5, W * 2);
    g.fillStyle = rgba('#ffffff', 0.85);
    for (const [sx, sy] of [[-10, -2], [4, 1], [12, -3]] as const) g.fillRect(sx, sy, 1.6, 1.6);
    g.restore();
  });
  spec(g, x - Math.cos(rot) * 8, y - Math.sin(rot) * 8 - 2, 7, 2, 0.6, rot);
}

/** Where the chip sits (between the middle and right toes, part way down). */
export const GULL_CHIP = { u: 0.62, rot: -0.45 };

function drawGull(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const pink = art.skin ?? '#e8907a';
  const white = art.primary ?? '#f2f0ea';
  const grey = art.secondary ?? '#a8b0bc';
  const nail = art.nails ?? '#3a2a28';
  if (!o.live) for (const w of GULL_WINGS) gullWing(ctx, w.s, w.root, grey);
  const toes = GULL_TOES.map((t, i) => poseLToe(t, p, i + 1));
  const claws = toes.map((t, i) => tipClaw(t, 16, 9, i === 0 ? 0.3 : i === 2 ? -0.3 : 0));
  const webs = [webPath(toes[0], toes[1], 0.84, 18), webPath(toes[1], toes[2], 0.84, 18)];
  const hem = GULL_HEM.map(([x, y, a, l, w]) => featherPath(x, y, a, l, w));
  const toePaths = toes.map((t) => ltoePath(t, 0.06));
  const box = { x: CX - 130, y: -10, w: 260, h: 290 };
  const parts = [gullShank, ...webs, ...toePaths, ...claws.map(clawOf), gullBib, ...hem];
  const sil = new Sil(ctx, parts, box);
  const g = sil.g;
  const r = rng(hashStr('gull'));
  // the webs: thin pink skin stretched between the toes, a little darker and veined, lit through at the scallop
  for (const w of webs) {
    piece(g, w, box, 'skin', shade(pink, -0.08), { shadow: 0.3, size: 8, texA: 0.15 });
    within(g, w, () => {
      for (let k = 0; k < 9; k++) {
        const x0 = CX - 70 + k * 18;
        softStroke(g, (c) => { c.moveTo(CX + (x0 - CX) * 0.2, 160); c.quadraticCurveTo(CX + (x0 - CX) * 0.6, 190, x0, 216); }, rgba(shade(pink, -0.4), 0.25), 1.2, 0.6);
      }
      softFill(g, (c) => { c.beginPath(); c.rect(box.x, 196, box.w, 40); }, rgba('#fff0e8', 0.12), 6);
    });
  }
  // the toes, the outer ones first, each a run of scutes with a small dark claw
  for (const i of [0, 2, 1]) {
    const t = toes[i];
    piece(g, toePaths[i], { x: Math.min(t.x0, t.x1) - 20, y: t.y0 - 20, w: Math.abs(t.x1 - t.x0) + 40, h: Math.abs(t.y1 - t.y0) + 40 }, 'skin', pink, { shadow: 0.5, size: 8, texA: 0.2 });
    paintScalyToe(g, t, toePaths[i], pink, r, { scutes: 7, pebbles: 10, knob: 0.06 });
    drawClaw(g, claws[i], mix(nail, '#7a6a66', 0.3), '#0a0606');
  }
  // the stolen chip, clamped across the right web
  const a = toeAt(toes[1], GULL_CHIP.u);
  const b = toeAt(toes[2], GULL_CHIP.u);
  paintChip(g, (a.x + b.x) / 2 + 2, (a.y + b.y) / 2 + 2, GULL_CHIP.rot);
  // the shank: pink, a net of small scales, lit down its near side
  ao(g, CX, 164, 40, 9, 0.6, 0, '#000000');
  piece(g, gullShank, box, 'skin', pink, { shadow: 0, size: 12, texA: 0.2 });
  within(g, gullShank, () => {
    reticulate(g, { x: CX - 30, y: 66, w: 60, h: 100 }, pink, r, 7, 0.55);
    g.fillStyle = hgrad(g, CX - 30, CX + 30, [[0, rgba(LIGHT.key, 0.15)], [0.35, rgba(LIGHT.key, 0)], [1, rgba('#3a0a10', 0.4)]]);
    g.fillRect(CX - 32, 66, 64, 104);
  });
  // the bib: white feathers, the hem first, then the rows from the bottom up, cool grey in their shadows
  ao(g, CX, 88, 70, 12, 0.5, 0, '#1a2030');
  for (const [x, y, ang, l, w] of GULL_HEM) paintFeather(g, x, y, ang, l, w, white, { shadow: 0.25 });
  within(g, gullBib, () => {
    g.fillStyle = vgrad(g, -6, 90, [[0, shade(white, -0.12)], [1, white]]);
    g.fillRect(box.x, -10, box.w, 100);
  });
  for (const row of GULL_ROWS) for (const [x, y, ang, l, w] of row) paintFeather(g, CX + x, y, ang, l, w, white, { shadow: 0.22 });
  within(g, gullBib, () => {
    // cool shade under the wings, either side
    for (const s of [-1, 1]) softFill(g, (c) => { c.beginPath(); c.ellipse(CX + s * 78, 40, 18, 50, 0, 0, Math.PI * 2); }, rgba('#5a6478', 0.25), 12);
  });
  lightWash(g, box, 0.08, 0.3, '#0a1020');
  sil.edge(rgba('#06080e', 0.3), 16, LX * 9, LY * 9);
  sil.edge(rgba(LIGHT.rim, 0.5), 2.4, LX * 3, LY * 3);
  sil.finish(inkOf('#4a3a40'), { openTop: -5, inner: 0.3 });
}

registerStyle('gull', {
  contactY: 262,
  halfWidth: 100,
  rig: { from: 172, to: 190 },
  leg: { kind: 'scales', hw: 44, join: 'blend', fade: 24, color: '#e08a76' },
  parts: { wingL: gullWingPart(0), wingR: gullWingPart(1) },
  draw(ctx, art, p, o) {
    drawGull(ctx, art, p, o);
  },
});

// ════════════════════════ Penguin Paddlers ════════════════════════
// A penguin's foot, front-on, under a waddling body: sleek black feathers in tight overlapping rows with a white bib
// down the front, a red knitted scarf wound round the top (one end hanging down the side), short black flippers either
// side, and under it all a stubby dark webbed foot, three thick toes with pinkish pads and short blunt claws. In play
// it waddles side to side, its flippers flap (wildly as it trips), its scarf end swings, and it lands in a puff of snow.

const PENGUIN_TOES: LToe[] = [
  { x0: CX - 22, y0: 132, x1: CX - 86, y1: 210, w0: 34, w1: 24 },
  { x0: CX, y0: 134, x1: CX, y1: 230, w0: 36, w1: 25 },
  { x0: CX + 22, y0: 132, x1: CX + 86, y1: 210, w0: 34, w1: 24 },
];
/** The flippers' roots and the scarf end's knot (sway parts). */
export const PENGUIN_FLIPPERS: { s: number; root: P2 }[] = [
  { s: -1, root: [CX - 74, 32] },
  { s: 1, root: [CX + 74, 32] },
];
export const PENGUIN_SCARF: P2 = [CX - 40, 22];

const penguinBody: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 70, -6);
  c.bezierCurveTo(CX - 74, 30, CX - 92, 70, CX - 88, 108);
  c.quadraticCurveTo(CX - 60, 144, CX, 146);
  c.quadraticCurveTo(CX + 60, 144, CX + 88, 108);
  c.bezierCurveTo(CX + 92, 70, CX + 74, 30, CX + 70, -6);
  c.closePath();
};
const penguinBib: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 26, 20);
  c.bezierCurveTo(CX - 52, 50, CX - 60, 104, CX - 40, 134);
  c.quadraticCurveTo(CX, 146, CX + 40, 134);
  c.bezierCurveTo(CX + 60, 104, CX + 52, 50, CX + 26, 20);
  c.quadraticCurveTo(CX, 30, CX - 26, 20);
  c.closePath();
};
/** The scarf's wrap round the top. */
const scarfWrap: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 74, 0);
  c.quadraticCurveTo(CX, 14, CX + 74, 0);
  c.lineTo(CX + 78, 30);
  c.quadraticCurveTo(CX, 46, CX - 78, 30);
  c.closePath();
};

function flipperPath(s: number, root: P2): PathFn {
  return (c) => {
    c.save();
    c.translate(root[0], root[1]);
    c.scale(s, 1);
    c.beginPath();
    c.moveTo(-6, -6);
    c.bezierCurveTo(16, -4, 34, 30, 40, 70);
    c.quadraticCurveTo(42, 92, 30, 94);
    c.bezierCurveTo(18, 80, 2, 40, -8, 16);
    c.closePath();
    c.restore();
  };
}

function flipper(ctx: Ctx, s: number, root: P2, black: string): void {
  const path = flipperPath(s, root);
  const box = { x: root[0] - 60, y: root[1] - 20, w: 120, h: 130 };
  prop(ctx, [path], box, (g, sil) => {
    piece(g, path, box, 'leather', black, { shadow: 0, size: 12, texA: 0.12 });
    within(g, path, () => {
      // fine scale-feathers, and the pale underside along its trailing edge
      texture(g, 'scales', box, 0.25, 0.6, 'soft-light');
      g.save();
      g.translate(root[0], root[1]);
      g.scale(s, 1);
      softStroke(g, (c) => { c.moveTo(-6, 18); c.bezierCurveTo(4, 44, 18, 78, 30, 92); }, rgba('#e8ecf0', 0.75), 6, 2);
      g.restore();
      spec(g, root[0] + s * 14, root[1] + 26, 5, 18, 0.35, s * -0.4);
    });
    sil.edge(rgba('#000000', 0.35), 8, LX * 4, LY * 4);
    sil.edge(rgba(LIGHT.rim, 0.6), 2, LX * 2.4, LY * 2.4);
  }, inkOf('#101014'), { w: 3 });
}

function flipperPart(i: number): PartDef {
  const { s, root } = PENGUIN_FLIPPERS[i];
  return { box: { x: root[0] - 64, y: root[1] - 24, w: 128, h: 138 }, frames: 1, pivot: root, draw: (g, art) => flipper(g, s, root, art.primary ?? '#1c1c24') };
}

/** The scarf's loose end, hanging from its knot, fringed. */
function scarfEndPath(k: P2): PathFn {
  return (c) => {
    c.beginPath();
    c.moveTo(k[0] - 8, k[1]);
    c.bezierCurveTo(k[0] - 16, k[1] + 30, k[0] - 22, k[1] + 64, k[0] - 26, k[1] + 92);
    c.lineTo(k[0] - 4, k[1] + 96);
    c.bezierCurveTo(k[0] - 2, k[1] + 66, k[0] + 6, k[1] + 30, k[0] + 12, k[1] + 2);
    c.closePath();
  };
}

/** Knit stripes and ribbing over a scarf piece (inside it). */
function knit(g: Ctx, box: { x: number; y: number; w: number; h: number }, red: string, horiz: boolean): void {
  texture(g, 'knit', box, 0.55, 1.1, 'overlay');
  g.fillStyle = rgba('#f4f0e8', 0.85);
  if (horiz) {
    for (const y of [box.y + box.h * 0.34, box.y + box.h * 0.6]) g.fillRect(box.x, y, box.w, 4);
  } else {
    for (const y of [box.y + box.h * 0.3, box.y + box.h * 0.5, box.y + box.h * 0.7]) g.fillRect(box.x, y, box.w, 5);
  }
  g.fillStyle = rgba(shade(red, -0.4), 0.18);
  for (let x = box.x; x < box.x + box.w; x += 5) g.fillRect(x, box.y, 1.2, box.h);
}

function scarfEnd(ctx: Ctx, k: P2, red: string): void {
  const path = scarfEndPath(k);
  const box = { x: k[0] - 34, y: k[1] - 6, w: 56, h: 112 };
  // its fringe: short tassels off the bottom
  const fringe: PathFn[] = [];
  for (let i = 0; i < 5; i++) {
    const fx = k[0] - 25 + i * 5;
    fringe.push((c) => { c.beginPath(); c.rect(fx - 1.6, k[1] + 92 + (i % 2), 3.2, 12); });
  }
  prop(ctx, [path, ...fringe], box, (g, sil) => {
    piece(g, path, box, 'knit', red, { shadow: 0, size: 10 });
    within(g, path, () => knit(g, box, red, false));
    for (const f of fringe) piece(g, f, box, 'knit', shade(red, 0.05), { shadow: 0.2, size: 2, texA: 0.2 });
    sil.edge(rgba('#200006', 0.35), 6, LX * 3, LY * 3);
  }, inkOf(shade(red, -0.5)), { w: 2.6 });
}

function drawPenguin(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const skin = art.skin ?? '#3a3a44';
  const black = art.primary ?? '#1c1c24';
  const red = art.secondary ?? '#d8343f';
  const white = art.legAccent ?? '#f4f2ec';
  const nail = art.nails ?? '#1c1c22';
  if (!o.live) for (const f of PENGUIN_FLIPPERS) flipper(ctx, f.s, f.root, black);
  const toes = PENGUIN_TOES.map((t, i) => poseLToe(t, p, i + 1));
  const claws = toes.map((t, i) => tipClaw(t, 14, 13, i === 0 ? 0.2 : i === 2 ? -0.2 : 0));
  const webs = [webPath(toes[0], toes[1], 0.8, 14), webPath(toes[1], toes[2], 0.8, 14)];
  const toePaths = toes.map((t) => ltoePath(t, 0.05));
  const box = { x: CX - 120, y: -10, w: 240, h: 280 };
  const parts = [...webs, ...toePaths, ...claws.map(clawOf), penguinBody, scarfWrap];
  const sil = new Sil(ctx, parts, box);
  const g = sil.g;
  const r = rng(hashStr('penguin'));
  // the webs: dark leathery skin between the toes
  for (const w of webs) {
    piece(g, w, box, 'leather', shade(skin, -0.15), { shadow: 0.35, size: 8, texA: 0.25 });
    within(g, w, () => texture(g, 'leather', box, 0.3, 0.8, 'soft-light'));
  }
  // the toes: thick, dark and leathery, pinkish-grey pads showing at the tips, short blunt claws
  for (const i of [0, 2, 1]) {
    const t = toes[i];
    piece(g, toePaths[i], { x: Math.min(t.x0, t.x1) - 24, y: t.y0 - 20, w: Math.abs(t.x1 - t.x0) + 48, h: Math.abs(t.y1 - t.y0) + 44 }, 'leather', skin, { shadow: 0.5, size: 10, texA: 0.3 });
    within(g, toePaths[i], () => {
      const tip = toeAt(t, 0.85);
      softFill(g, (c) => { c.beginPath(); c.ellipse(tip.x, tip.y + 4, tip.hw * 0.8, tip.hw * 0.7, 0, 0, Math.PI * 2); }, rgba('#a07a84', 0.45), 5);
    });
    paintScalyToe(g, t, toePaths[i], shade(skin, 0.1), r, { scutes: 3, pebbles: 0, knob: 0.05 });
    // a cool rim along its lit side, so the dark foot reads against the snow and the dark alike
    within(g, toePaths[i], () => {
      const a = toeAt(t, 0.5);
      softStroke(g, (c) => { c.moveTo(t.x0 + a.nx * a.hw * 0.9 - 2, t.y0 - 6); c.lineTo(t.x1 + a.nx * a.hw * 0.7 - 2, t.y1 - 4); }, rgba('#c8d4e8', 0.45), 3, 2);
    });
    within(g, toePaths[i], () => texture(g, 'pores', box, 0.35, 0.9, 'soft-light'));
    drawClaw(g, claws[i], mix(nail, '#5a5a66', 0.3), '#040406');
  }
  // the body: sleek black feathers in tight rows, a white bib down the front
  ao(g, CX, 146, 76, 12, 0.7, 0, '#000000');
  piece(g, penguinBody, box, 'leather', black, { shadow: 0, size: 22, texA: 0.05 });
  within(g, penguinBody, () => {
    // the white bib, its edge feathered into the black
    softFill(g, penguinBib, white, 3);
    within(g, penguinBib, () => {
      g.fillStyle = vgrad(g, 20, 146, [[0, rgba('#c8ccd8', 0.6)], [0.4, rgba('#ffffff', 0)], [1, rgba('#a8b0c0', 0.35)]]);
      g.fillRect(CX - 70, 16, 140, 132);
      g.fillStyle = hgrad(g, CX - 60, CX + 60, [[0, rgba(LIGHT.key, 0.2)], [0.4, rgba(LIGHT.key, 0)], [1, rgba('#3a4060', 0.35)]]);
      g.fillRect(CX - 70, 16, 140, 132);
    });
    // the feathers: short overlapping scales, darker in their shadows, catching the light along their edges
    for (let y = 2; y < 150; y += 9) {
      const off = (Math.round(y / 9) % 2) * 6;
      for (let x = CX - 96 + off; x < CX + 96; x += 12) {
        const inBib = Math.abs(x - CX) < 34 - (y < 40 ? (40 - y) * 0.4 : 0) && y > 24;
        const tone = inBib ? '#8a90a0' : '#000000';
        g.strokeStyle = rgba(tone, inBib ? 0.14 : 0.35);
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, 6, Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
        if (!inBib && r() < 0.5) {
          g.strokeStyle = rgba('#8a96b8', 0.18);
          g.beginPath();
          g.arc(x - 1, y - 1, 5, Math.PI * 1.1, Math.PI * 1.6);
          g.stroke();
        }
      }
    }
    // a glossy sheen on the near side of the black
    spec(g, CX - 64, 70, 10, 34, 0.35, 0.3, '#c8d4ff');
  });
  // the scarf wound round the top: red knit with cream stripes
  softFill(g, (c) => { c.save(); c.translate(0, 6); scarfWrap(c); c.restore(); }, rgba('#000000', 0.45), 6);
  piece(g, scarfWrap, { x: CX - 70, y: -4, w: 140, h: 52 }, 'knit', red, { shadow: 0, size: 10 });
  within(g, scarfWrap, () => {
    knit(g, { x: CX - 70, y: 0, w: 140, h: 44 }, red, true);
    // where it's wound: a fold across it
    crease(g, (c) => { c.moveTo(CX - 66, 16); c.quadraticCurveTo(CX, 30, CX + 66, 16); }, 2, shade(red, -0.5), 0.35, 0.25);
  });
  // its knot on the near side
  const [kx, ky] = PENGUIN_SCARF;
  const knot = ell(kx, ky + 4, 13, 11, 0.3);
  piece(g, knot, { x: kx - 14, y: ky - 8, w: 28, h: 24 }, 'knit', shade(red, 0.04), { shadow: 0.6, size: 6 });
  within(g, knot, () => texture(g, 'knit', { x: kx - 14, y: ky - 8, w: 28, h: 24 }, 0.6, 1.1));
  lightWash(g, box, 0.1, 0.32, '#04040c');
  oneLight(sil, '#04040c', 0.35, 18);
  sil.finish(inkOf('#101016'), { openTop: -5, inner: 0.35 });
  // its loose end hangs over the side, outside the body
  if (!o.live) scarfEnd(ctx, PENGUIN_SCARF, red);
}

registerStyle('penguin', {
  contactY: 252,
  halfWidth: 100,
  rig: { from: 160, to: 180 },
  leg: { kind: 'fur', hw: 70, join: 'blend', fade: 24 },
  parts: {
    flipL: flipperPart(0),
    flipR: flipperPart(1),
    scarf: { box: { x: PENGUIN_SCARF[0] - 40, y: PENGUIN_SCARF[1] - 10, w: 70, h: 124 }, frames: 1, pivot: PENGUIN_SCARF, draw: (g, art) => scarfEnd(g, PENGUIN_SCARF, art.secondary ?? '#d8343f') },
  },
  draw(ctx, art, p, o) {
    drawPenguin(ctx, art, p, o);
  },
});
