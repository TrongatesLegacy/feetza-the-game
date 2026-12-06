// Batch H, part 1: Act 7's new Metropizza feet (Speedster Sneakers, Sidekick Slippers), drawn front-on in the style
// kit like every foot: one silhouette each, one light from the top left, materials. Close parodies of a comic's
// speedster and boy sidekick, with nothing of theirs: no emblem, bolt or letter, only the colours and the idea.
// Their life in play: src/content/styleLive/act7.ts.

import type { FootArt } from '../../data/feet';
import { type PathFn, type Pose, ao, crease, glint, inkOf, softFill, softStroke, spec, texture } from '../../art/style/kit';
import { Sil } from '../../art/style/sil';
import { registerStyle } from '../../art/style/registry';
import { blotches, stitches } from '../../art/style/details';
import { type Ctx, rgba, shade } from '../../art/util';
import { CX, ell, piece, prop, rrect, vgrad, within } from './roster-kit';
import { DMAT, oneLight } from './acts-d-kit';
import { HMAT, type Opts, type P2, laces, lightWash, shoePath, under } from './acts-h-kit';

// ════════════════════════ Speedster Sneakers ════════════════════════
// A crimson racing flat, cut low and narrow: a glossy synthetic upper, a white midsole with a gold stripe, gold laces
// and a gold rubber toe bumper. Three gold chevrons sweep back along each side like the wind going past, and a pair
// of swept gold fins flare out at the collar. The tongue's badge is three gold speed lines in a white ring. In play it
// leaves a red blur behind it and crackles with static.

const SPEED_TOE = 244;
const speedBody = (flex: number) => shoePath(50, 94, 162, SPEED_TOE, flex, -4);
/** The fins' roots at the collar, one either side. */
export const SPEED_FINS: P2[] = [
  [CX - 50, 20],
  [CX + 50, 20],
];

/** A swept fin, pointing out and up from (x, y) on side s (-1 left, 1 right). */
const finPath = (x: number, y: number, s: number): PathFn => (c) => {
  c.beginPath();
  c.moveTo(x, y + 26);
  c.bezierCurveTo(x + s * 18, y + 20, x + s * 34, y + 2, x + s * 44, y - 22);
  c.bezierCurveTo(x + s * 30, y - 12, x + s * 16, y - 6, x + s * 2, y - 4);
  c.closePath();
};

function paintFins(ctx: Ctx): void {
  const parts = SPEED_FINS.map(([x, y], i) => finPath(x, y, i ? 1 : -1));
  const box = { x: CX - 104, y: -36, w: 208, h: 72 };
  prop(ctx, parts, box, (g) => {
    SPEED_FINS.forEach(([x, y], i) => {
      const s = i ? 1 : -1;
      const fin = finPath(x, y, s);
      piece(g, fin, { x: x + (s < 0 ? -46 : 0), y: y - 24, w: 46, h: 50 }, 'gold', '#f2c230', { shadow: 0.2, size: 8 });
      within(g, fin, () => {
        // two grooves along it, catching the light on their upper edge
        for (const k of [0.35, 0.65]) {
          crease(g, (c) => {
            c.moveTo(x + s * 4, y + 22 - k * 20);
            c.quadraticCurveTo(x + s * 22, y + 8 - k * 14, x + s * 40, y - 18 + k * 6);
          }, 1.4, '#7a4a08', 0.5, 0.55);
        }
      });
      glint(g, x + s * 30, y - 10, 2, 0.8);
    });
  }, inkOf('#8a5a08'), { w: 3 });
}

/** The tongue's badge: three gold speed lines in a white ring. */
function speedBadge(g: Ctx, x: number, y: number, r: number): void {
  const ring = ell(x, y, r, r);
  piece(g, ring, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, DMAT.gloss, '#f8f4ec', { shadow: 0.5, size: 4 });
  const inner = ell(x, y, r * 0.74, r * 0.74);
  piece(g, inner, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, DMAT.gloss, '#c81e24', { shadow: 0, size: 3 });
  within(g, inner, () => {
    for (let i = 0; i < 3; i++) {
      const yy = y - r * 0.36 + i * r * 0.36;
      const x0 = x - r * 0.5 + i * r * 0.14;
      g.fillStyle = '#f2c230';
      g.beginPath();
      g.moveTo(x0, yy - 1.6);
      g.lineTo(x + r * 0.62, yy - 2.2);
      g.lineTo(x + r * 0.62, yy + 2.2);
      g.lineTo(x0, yy + 1.6);
      g.closePath();
      g.fill();
    }
  });
  glint(g, x - r * 0.4, y - r * 0.45, 1.6, 0.9);
}

function drawSpeedster(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const red = art.primary ?? '#c81e24';
  const gold = art.secondary ?? '#f2c230';
  const flex = Math.max(0, p.curl);
  const body = speedBody(flex);
  const sole = under(body, 16, 1.02);
  const box = { x: CX - 124, y: -10, w: 248, h: 290 };
  const sil = new Sil(ctx, [sole, body], box);
  const g = sil.g;
  // the midsole: white foam with a gold stripe through it, a red outsole under
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 186, 266, [[0, '#f8f6f0'], [0.55, '#e0dcd4'], [0.7, gold], [0.78, shade(gold, -0.2)], [0.82, '#7a1014'], [1, '#3a0608']]);
    g.fillRect(box.x, 180, box.w, 100);
    texture(g, 'rubber', box, 0.2, 1);
    spec(g, CX - 40, SPEED_TOE + 4 - flex * 5, 36, 4, 0.4, 0, '#ffffff');
  });
  // the crimson upper: a glossy synthetic, lit from the top left
  piece(g, body, box, DMAT.gloss, red, { shadow: 0, size: 22, texA: 0.12 });
  within(g, body, () => {
    texture(g, 'grain', box, 0.12, 1.4, 'soft-light');
    blotches(g, box, '#3a0406', 0.2, 14, 0.62, 0.25, 7101);
    // three gold chevrons each side, sweeping back and up like wind going past
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const y0 = 92 + k * 26;
        const chev: PathFn = (c) => {
          const xi = CX + s * (46 + k * 4);
          const xo = CX + s * (96 - k * 2);
          c.beginPath();
          c.moveTo(xi, y0 + 18);
          c.lineTo(xo, y0 - 8);
          c.lineTo(xo + s * 2, y0 + 2);
          c.lineTo(xi + s * 6, y0 + 26);
          c.closePath();
        };
        softFill(g, (c) => { c.save(); c.translate(1.4, 2); chev(c); c.restore(); }, rgba('#2a0204', 0.5), 2.2);
        piece(g, chev, { x: CX - 100, y: 80, w: 200, h: 100 }, 'gold', gold, { shadow: 0, size: 3, spec: false });
      }
    }
    // the gold rubber bumper round the toe, ribbed
    const bumper: PathFn = (c) => {
      const b = SPEED_TOE - flex * 6;
      c.beginPath();
      c.moveTo(CX - 96, 196);
      c.bezierCurveTo(CX - 64, 210, CX - 30, 214, CX, 214 - flex * 4);
      c.bezierCurveTo(CX + 30, 214, CX + 64, 210, CX + 98, 196);
      c.bezierCurveTo(CX + 98, b - 8, CX + 56, b + 4, CX, b + 4);
      c.bezierCurveTo(CX - 56, b + 4, CX - 96, b - 8, CX - 96, 196);
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(1, -2.5); bumper(c); c.restore(); }, rgba('#2a0204', 0.4), 3);
    piece(g, bumper, { x: CX - 98, y: 194, w: 196, h: 56 }, DMAT.gloss, gold, { shadow: 0, size: 8, texA: 0.12 });
    within(g, bumper, () => {
      for (let x = CX - 92; x <= CX + 92; x += 7) {
        g.strokeStyle = rgba('#6a3a04', 0.35);
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(x, 200);
        g.lineTo(x + (x - CX) * 0.05, 254);
        g.stroke();
      }
    });
    stitches(g, (c) => { c.moveTo(CX - 92, 198); c.quadraticCurveTo(CX, 220, CX + 94, 198); }, rgba('#ffe8a0', 0.7), 1.1, 3, 2.4);
    // a broad window reflection down the lit side, and a hot glint on the toe
    spec(g, CX - 58, 120, 12, 58, 0.45, 0.12);
    spec(g, CX - 46, 186, 22, 7, 0.55, -0.2);
  });
  // the tongue and gold laces
  const tongue = rrect(CX - 24, -12, 48, 130, 16);
  within(g, body, () => {
    softFill(g, (c) => { c.save(); c.translate(2, 3); tongue(c); c.restore(); }, rgba('#1a0204', 0.5), 4);
    piece(g, tongue, { x: CX - 24, y: -12, w: 48, h: 130 }, DMAT.gloss, shade(red, -0.12), { shadow: 0, size: 10 });
    for (const s of [-1, 1]) crease(g, (c) => { c.moveTo(CX + s * 28, -4); c.quadraticCurveTo(CX + s * 34, 56, CX + s * 26, 126); }, 2.4, '#2a0204', 0.55, 0.35);
    laces(g, [34, 56, 78, 100, 120], (i) => 30 - i * 1.4, gold, 3.2, '#f2e2a0');
    speedBadge(g, CX, 12, 13);
  });
  softStroke(g, (c) => { c.moveTo(CX - 56, 8); c.quadraticCurveTo(CX, 20, CX + 56, 8); }, rgba('#1a0204', 0.4), 6, 3);
  lightWash(g, box, 0.12, 0.34, '#0a0408');
  oneLight(sil, '#0a0408', 0.4, 18);
  sil.finish(inkOf(shade(red, -0.35)), { openTop: -5, inner: 0.35 });
  paintFins(ctx);
}

registerStyle('speedster', {
  contactY: 262,
  halfWidth: 98,
  rig: { from: 178, to: 196 },
  leg: { kind: 'tights', hw: 50, join: 'into', color: '#a8161c' },
  draw(ctx, art, p, o) {
    drawSpeedster(ctx, art, p, o);
  },
});

// ════════════════════════ Sidekick Slippers ════════════════════════
// The villains' eager little helper, in a sidekick's traffic-light colours: a soft green felt pixie slipper, its toe
// tipped up in a little curl, a red band across the vamp with a gold buckle, and a black domino mask painted across
// the toe (two white eyes looking up, as if it's peering at you). A short yellow cape is tied at its far side and
// flaps in play; a brown satchel of sticking plasters hangs at its near side, two plasters crossed on its flap, and a
// couple more are stuck on the slipper where it got scuffed.

const KICK_TOE = 246;
const kickBody = (flex: number): PathFn => (c) => {
  const b = KICK_TOE - flex * 6;
  c.beginPath();
  c.moveTo(CX - 54, -6);
  c.bezierCurveTo(CX - 58, 50, CX - 98, 100, CX - 100, 160);
  c.bezierCurveTo(CX - 101, b - 18, CX - 60, b, CX, b);
  c.bezierCurveTo(CX + 60, b, CX + 102, b - 18, CX + 101, 160);
  c.bezierCurveTo(CX + 98, 100, CX + 58, 50, CX + 54, -6);
  c.closePath();
};
/** The pixie tip curling up off the toe (front-on: a little horn rising over the toe's top). */
const kickTip = (flex: number): PathFn => (c) => {
  const y = 150 - flex * 4;
  c.beginPath();
  c.moveTo(CX - 18, y + 26);
  c.bezierCurveTo(CX - 16, y + 4, CX - 6, y - 16, CX + 8, y - 24);
  c.bezierCurveTo(CX + 16, y - 28, CX + 22, y - 22, CX + 16, y - 16);
  c.bezierCurveTo(CX + 10, y - 10, CX + 16, y + 6, CX + 20, y + 26);
  c.closePath();
};
/** Where the cape is tied (its pivot) and its size. */
export const CAPE = { pivot: [CX + 66, 30] as P2, w: 60, h: 112 };
/** The satchel on the near side. */
const SATCHEL = { x: CX - 104, y: 112, w: 40, h: 46 };

function paintCape(ctx: Ctx, art: FootArt): void {
  const yellow = art.secondary ?? '#f2c230';
  const [px, py] = CAPE.pivot;
  const { w, h } = CAPE;
  const cape: PathFn = (c) => {
    c.beginPath();
    c.moveTo(px - 8, py);
    c.bezierCurveTo(px + 6, py - 4, px + 16, py, px + 22, py + 4);
    c.bezierCurveTo(px + w * 0.7, py + h * 0.4, px + w, py + h * 0.75, px + w * 0.9, py + h);
    // the hem, cut in two points
    c.lineTo(px + w * 0.62, py + h * 0.9);
    c.lineTo(px + w * 0.42, py + h * 1.02);
    c.bezierCurveTo(px + w * 0.2, py + h * 0.7, px, py + h * 0.35, px - 8, py);
    c.closePath();
  };
  const knot = ell(px + 4, py + 2, 9, 7);
  const box = { x: px - 14, y: py - 10, w: w + 24, h: h + 24 };
  prop(ctx, [cape, knot], box, (g) => {
    piece(g, cape, box, 'canvas', yellow, { shadow: 0.2, size: 14, texA: 0.25 });
    within(g, cape, () => {
      // its folds, falling from the knot
      for (const [x1, y1, a] of [[0.45, 0.8, 0.45], [0.75, 0.86, 0.35]] as const) {
        crease(g, (c) => { c.moveTo(px + 8, py + 8); c.quadraticCurveTo(px + w * x1 * 0.7, py + h * 0.5, px + w * x1, py + h * y1); }, 3, '#7a4a04', a, 0.4);
      }
      // the red lining showing at the turned edge
      softStroke(g, (c) => { c.moveTo(px - 6, py + 4); c.bezierCurveTo(px + w * 0.2, py + h * 0.4, px + w * 0.32, py + h * 0.8, px + w * 0.42, py + h * 1.0); }, rgba('#c8323a', 0.8), 4, 1);
    });
    piece(g, knot, { x: px - 5, y: py - 5, w: 18, h: 14 }, 'canvas', shade(yellow, -0.08), { shadow: 0.4, size: 4 });
  }, inkOf('#8a5a08'), { w: 3 });
}

/** A sticking plaster at (x, y), turned a, length l. */
function plaster(g: Ctx, x: number, y: number, a: number, l: number, w = 9): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const strip = rrect(-l / 2, -w / 2, l, w, w / 2);
  softFill(g, (c) => { c.save(); c.translate(0.8, 1.2); strip(c); c.restore(); }, rgba('#2a1004', 0.45), 1.5);
  piece(g, strip, { x: -l / 2, y: -w / 2, w: l, h: w }, 'canvas', '#e8c8a0', { shadow: 0, size: 2, texA: 0.2, spec: false });
  // the pad in its middle and the breathing holes
  piece(g, rrect(-l * 0.2, -w * 0.32, l * 0.4, w * 0.64, 1.5), { x: -l * 0.2, y: -w * 0.32, w: l * 0.4, h: w * 0.64 }, 'canvas', '#f6eee0', { shadow: 0, size: 1.5, spec: false });
  g.fillStyle = rgba('#8a5a30', 0.5);
  for (const sx of [-1, 1]) for (const dy of [-1.8, 1.8]) {
    g.beginPath();
    g.arc(sx * l * 0.32, dy, 0.8, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function paintSatchel(g: Ctx): void {
  const { x, y, w, h } = SATCHEL;
  const bag = rrect(x, y, w, h, 6);
  const flap: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - 1, y + 2);
    c.lineTo(x + w + 1, y + 2);
    c.lineTo(x + w + 1, y + h * 0.44);
    c.quadraticCurveTo(x + w / 2, y + h * 0.62, x - 1, y + h * 0.44);
    c.closePath();
  };
  const strap: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x + w * 0.3, y + 2);
    c.lineTo(x + w * 0.42, y + 2);
    c.lineTo(CX - 40, 18);
    c.lineTo(CX - 48, 16);
    c.closePath();
  };
  piece(g, strap, { x: x, y: 10, w: 70, h: y - 8 }, 'leather', '#6a4224', { shadow: 0.4, size: 3 });
  piece(g, bag, { x, y, w, h }, 'leather', '#8a5a30', { shadow: 0.7, size: 9 });
  piece(g, flap, { x, y, w, h: h * 0.6 }, 'leather', '#7a4a26', { shadow: 0.5, size: 6 });
  stitches(g, (c) => { c.moveTo(x + 3, y + h * 0.4); c.quadraticCurveTo(x + w / 2, y + h * 0.56, x + w - 3, y + h * 0.4); }, rgba('#e8c890', 0.75), 1, 2.6, 2);
  // two plasters crossed on the flap: its sign
  plaster(g, x + w / 2, y + h * 0.26, 0.5, 26, 7);
  plaster(g, x + w / 2, y + h * 0.26, -0.5, 26, 7);
  blotches(g, { x, y, w, h }, '#2a1004', 0.25, 4, 0.66, 0.25, 7103);
}

function drawSidekick(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const green = art.primary ?? '#2f8a3a';
  const yellow = art.secondary ?? '#f2c230';
  const red = art.legAccent ?? '#c8323a';
  const flex = Math.max(0, p.curl);
  const body = kickBody(flex);
  const tip = kickTip(flex);
  const sole = under(body, 12, 1.0);
  const box = { x: CX - 118, y: -10, w: 236, h: 286 };
  const sil = new Sil(ctx, [sole, body, tip], box);
  const g = sil.g;
  // a thin soft sole of tan leather
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 200, 262, [[0, '#a8743e'], [1, '#4a2a10']]);
    g.fillRect(box.x, 190, box.w, 90);
    texture(g, 'leather', box, 0.3, 1.2);
  });
  // the green felt: soft, napped, no gloss
  piece(g, body, box, HMAT.felt, green, { shadow: 0, size: 24, texA: 0.45 });
  within(g, body, () => {
    texture(g, 'grain', box, 0.25, 0.8, 'soft-light');
    blotches(g, box, '#082010', 0.22, 16, 0.6, 0.3, 7105);
    // its felt seams, running down to the toe
    for (const s of [-1, 1]) stitches(g, (c) => { c.moveTo(CX + s * 30, 20); c.bezierCurveTo(CX + s * 40, 90, CX + s * 66, 160, CX + s * 60, 230); }, rgba('#a8e0a0', 0.6), 1.2, 3.4, 2.6);
    // the red band across the vamp, and its gold buckle
    const band: PathFn = (c) => {
      c.beginPath();
      c.moveTo(CX - 92, 104);
      c.quadraticCurveTo(CX, 86, CX + 94, 104);
      c.lineTo(CX + 96, 128);
      c.quadraticCurveTo(CX, 110, CX - 94, 128);
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(1.5, 3); band(c); c.restore(); }, rgba('#081004', 0.5), 3);
    piece(g, band, { x: CX - 96, y: 86, w: 192, h: 44 }, 'leather', red, { shadow: 0, size: 6, texA: 0.25 });
    const buckle = rrect(CX - 15, 92, 30, 24, 4);
    const hole = rrect(CX - 9, 98, 18, 12, 2);
    piece(g, buckle, { x: CX - 15, y: 92, w: 30, h: 24 }, 'gold', yellow, { shadow: 0.6, size: 4 });
    g.fillStyle = shade(red, -0.25);
    hole(g);
    g.fill();
    g.fillStyle = '#e8d8a0';
    g.fillRect(CX - 1.5, 97, 3, 14);
    glint(g, CX - 9, 95, 1.8, 0.9);
    // the domino mask across the toe: black, its eyes white and looking up at you
    const mask: PathFn = (c) => {
      const y = 182 - flex * 4;
      c.beginPath();
      c.moveTo(CX - 74, y - 6);
      c.bezierCurveTo(CX - 56, y - 22, CX - 22, y - 18, CX, y - 8);
      c.bezierCurveTo(CX + 22, y - 18, CX + 58, y - 22, CX + 76, y - 6);
      c.bezierCurveTo(CX + 72, y + 12, CX + 46, y + 22, CX + 20, y + 12);
      c.quadraticCurveTo(CX, y + 4, CX - 20, y + 12);
      c.bezierCurveTo(CX - 46, y + 22, CX - 72, y + 12, CX - 74, y - 6);
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(1.5, 3); mask(c); c.restore(); }, rgba('#041004', 0.5), 3);
    piece(g, mask, { x: CX - 76, y: 158, w: 152, h: 46 }, DMAT.gloss, '#1a1a22', { shadow: 0, size: 6 });
    for (const s of [-1, 1]) {
      const y = 182 - flex * 4;
      const eye = ell(CX + s * 38, y - 2, 15, 8, -s * 0.12);
      piece(g, eye, { x: CX + s * 38 - 15, y: y - 10, w: 30, h: 16 }, 'enamel', '#f8f8f4', { shadow: 0.3, size: 3 });
      // the pupils, looking up and a little in
      g.fillStyle = '#1a1a22';
      g.beginPath();
      g.ellipse(CX + s * 34, y - 4, 4.4, 4.8, 0, 0, Math.PI * 2);
      g.fill();
      glint(g, CX + s * 34 - 1.8, y - 6, 1.4, 1);
    }
    spec(g, CX - 46, 168 - flex * 4, 10, 3, 0.6, -0.2);
    // plasters stuck on where it got scuffed
    plaster(g, CX + 62, 150, -0.6, 30);
    plaster(g, CX - 50, 222 - flex * 5, 0.25, 26, 8);
    spec(g, CX - 60, 60, 14, 30, 0.12, 0.15);
  });
  // the pixie tip: the same felt, curling up off the toe
  piece(g, tip, { x: CX - 20, y: 120, w: 44, h: 60 }, HMAT.felt, shade(green, 0.06), { shadow: 0.6, size: 8 });
  within(g, tip, () => {
    crease(g, (c) => { c.moveTo(CX - 8, 172); c.bezierCurveTo(CX - 6, 150, CX + 2, 136, CX + 12, 130); }, 1.6, '#082010', 0.4, 0.45);
  });
  // a red cuff rolled over at the top
  const cuff: PathFn = (c) => {
    c.beginPath();
    c.moveTo(CX - 58, -6);
    c.lineTo(CX + 58, -6);
    c.bezierCurveTo(CX + 62, 6, CX + 62, 16, CX + 58, 24);
    c.quadraticCurveTo(CX, 36, CX - 58, 24);
    c.bezierCurveTo(CX - 62, 16, CX - 62, 6, CX - 58, -6);
    c.closePath();
  };
  piece(g, cuff, { x: CX - 62, y: -6, w: 124, h: 40 }, 'canvas', red, { shadow: 0.7, size: 8, texA: 0.3 });
  within(g, cuff, () => {
    // its yellow piping
    softStroke(g, (c) => { c.moveTo(CX - 60, 22); c.quadraticCurveTo(CX, 34, CX + 60, 22); }, rgba(yellow, 0.95), 3, 0.5);
  });
  ao(g, CX, 30, 60, 6, 0.3, 0, '#081004');
  paintSatchel(g);
  lightWash(g, box, 0.12, 0.34, '#040a06');
  oneLight(sil, '#040a06', 0.4, 18);
  sil.finish(inkOf(shade(green, -0.35)), { openTop: -5, inner: 0.35 });
  if (!o.live) paintCape(ctx, art);
}

registerStyle('sidekick', {
  contactY: 258,
  halfWidth: 102,
  rig: { from: 190, to: 208 },
  leg: { kind: 'tights', hw: 52, join: 'into', color: '#2a6a32' },
  parts: {
    cape: { box: { x: CAPE.pivot[0] - 16, y: CAPE.pivot[1] - 12, w: CAPE.w + 28, h: CAPE.h + 28 }, frames: 1, pivot: CAPE.pivot, draw: (g, art) => paintCape(g, art) },
  },
  draw(ctx, art, p, o) {
    drawSidekick(ctx, art, p, o);
  },
});
