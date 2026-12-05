// Batch G, part 2: Act 4's new Old Town feet (Cobble Courier, Lamplighter Lou), drawn front-on in the style kit like
// every foot: one silhouette each, one light from the top left, materials.
// Their life in play: src/content/styleLive/act4.ts.

import type { FootArt } from '../../data/feet';
import { LIGHT, type PathFn, type Pose, ao, crease, glint, inkOf, softFill, softStroke, spec, texture } from '../../art/style/kit';
import { Sil } from '../../art/style/sil';
import { registerStyle } from '../../art/style/registry';
import { blotches, eyelet, rivet, stitches } from '../../art/style/details';
import { type Ctx, mix, rgba, shade } from '../../art/util';
import { CX, ell, glowDot, hgrad, piece, prop, rrect, vgrad, within } from './roster-kit';
import { DMAT, oneLight } from './acts-d-kit';

type Opts = { live: boolean; emissive?: boolean; heat?: boolean };
type P2 = [number, number];

/** A shoe's outline: collar half width `tw` at the top, `bw` at the ball (y `by`), its toe at `toe` (lifted by flex). */
const shoePath = (tw: number, bw: number, by: number, toe: number, flex: number, top = -6): PathFn => (c) => {
  const b = toe - flex * 6;
  c.beginPath();
  c.moveTo(CX - tw, top);
  c.bezierCurveTo(CX - tw - 4, top + 56, CX - bw + 2, by - 70, CX - bw, by);
  c.bezierCurveTo(CX - bw - 1, b - 16, CX - bw * 0.58, b + 1, CX, b);
  c.bezierCurveTo(CX + bw * 0.58, b + 1, CX + bw + 2, b - 16, CX + bw + 1, by);
  c.bezierCurveTo(CX + bw, by - 70, CX + tw + 4, top + 56, CX + tw, top);
  c.closePath();
};

const under = (path: PathFn, dy: number, sx = 0.98): PathFn => (c) => {
  c.save();
  c.translate(CX, 0);
  c.scale(sx, 1);
  c.translate(-CX, dy);
  path(c);
  c.restore();
};

function lightWash(g: Ctx, box: { x: number; y: number; w: number; h: number }, key = 0.12, dark = 0.36, tint = '#08060e'): void {
  const fl = g.createLinearGradient(CX - 100, 0, CX + 110, 240);
  fl.addColorStop(0, rgba(LIGHT.key, key));
  fl.addColorStop(0.45, rgba(LIGHT.key, 0));
  fl.addColorStop(1, rgba(tint, dark));
  g.fillStyle = fl;
  g.fillRect(box.x, box.y, box.w, box.h);
}

/** Laces crossing between pairs of eyelets at the given heights, half spacing dx(i). */
function laces(g: Ctx, ys: number[], dx: (i: number) => number, col: string, w = 3.4): void {
  ys.forEach((y, i) => {
    for (const s of [-1, 1]) eyelet(g, CX + s * dx(i), y, 3.6, '#e8dcc0');
    if (i === ys.length - 1) return;
    const y2 = ys[i + 1];
    for (const s of [-1, 1]) {
      const ax = CX + s * dx(i);
      const bx = CX - s * dx(i + 1);
      softStroke(g, (c) => { c.moveTo(ax, y + 2); c.lineTo(bx, y2 + 2); }, rgba('#0a0406', 0.45), w + 1.6, 2);
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = s < 0 ? col : shade(col, -0.12);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(ax, y);
      g.lineTo(bx, y2);
      g.stroke();
      g.strokeStyle = rgba('#ffffff', 0.5);
      g.lineWidth = w * 0.35;
      g.beginPath();
      g.moveTo(ax - 0.8, y - 0.8);
      g.lineTo(bx - 0.8, y2 - 0.8);
      g.stroke();
      g.restore();
    }
  });
}

// ════════════════════════ Cobble Courier ════════════════════════
// The old town's runner: an old-style leather running shoe in post-office red, a cream suede toe guard and side
// stripes, a gum sole worn smooth on the cobbles, white laces, a brass post-horn badge on the tongue. A brown-paper
// parcel tied with twine and sealed in red wax hangs off his far side on a strap. In play it bounces as he weaves.

const COURIER_TOE = 246;
const courierBody = (flex: number) => shoePath(58, 100, 164, COURIER_TOE, flex);
/** The parcel: where its strap hangs from (its pivot), its centre and half size. */
export const PARCEL = { pivot: [CX + 90, 74] as P2, x: CX + 104, y: 140, hw: 26, hh: 22, tilt: -0.05 };

function paintParcel(ctx: Ctx): void {
  const { pivot, x, y, hw, hh, tilt } = PARCEL;
  const [px, py] = pivot;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(tilt);
  ctx.translate(-px, -py);
  const boxP = rrect(x - hw, y - hh, hw * 2, hh * 2, 4);
  const strap: PathFn = (c) => {
    c.beginPath();
    c.moveTo(px - 3, py);
    c.lineTo(px + 3, py);
    c.lineTo(x + 3, y - hh + 2);
    c.lineTo(x - 3, y - hh + 2);
    c.closePath();
  };
  const b = { x: x - hw - 4, y: py - 6, w: hw * 2 + 40, h: y + hh - py + 12 };
  prop(ctx, [strap, boxP], b, (g) => {
    piece(g, strap, b, 'leather', '#5a3a20', { shadow: 0, size: 3 });
    piece(g, boxP, { x: x - hw, y: y - hh, w: hw * 2, h: hh * 2 }, 'canvas', '#c8a06a', { shadow: 0.5, size: 8, texA: 0.35 });
    within(g, boxP, () => {
      // creased brown paper, folded over at the top
      blotches(g, { x: x - hw, y: y - hh, w: hw * 2, h: hh * 2 }, '#7a5a2a', 0.25, 6, 0.6, 0.3, 1101);
      crease(g, (c) => { c.moveTo(x - hw, y - hh + 8); c.lineTo(x - hw * 0.3, y - hh + 3); c.lineTo(x + hw, y - hh + 9); }, 1.6, '#5a3a10', 0.45, 0.4);
      // the twine, both ways round
      for (const [ax, ay, bx, by] of [[x - 2, y - hh, x + 2, y + hh], [x - hw, y + 2, x + hw, y - 2]] as const) {
        g.strokeStyle = rgba('#3a2a10', 0.45);
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(ax + 1, ay + 1);
        g.lineTo(bx + 1, by + 1);
        g.stroke();
        g.strokeStyle = '#e8d8a8';
        g.lineWidth = 2;
        g.setLineDash([2.2, 1.2]);
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.stroke();
        g.setLineDash([]);
      }
      // the address label
      const lab = rrect(x - hw + 5, y + 5, 18, 11, 1.5);
      piece(g, lab, { x: x - hw + 5, y: y + 5, w: 18, h: 11 }, 'linen', '#f4ecd8', { shadow: 0.4, size: 2 });
      g.strokeStyle = rgba('#3a3a5a', 0.6);
      g.lineWidth = 0.8;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(x - hw + 7, y + 8 + k * 2.8);
        g.lineTo(x - hw + 20 - k * 3, y + 8 + k * 2.8);
        g.stroke();
      }
    });
    // the red wax seal where the twine crosses
    const seal = ell(x, y, 6.5, 6);
    piece(g, seal, { x: x - 6.5, y: y - 6, w: 13, h: 12 }, DMAT.gloss, '#a8141a', { shadow: 0.5, size: 3 });
    glint(g, x - 2, y - 2.5, 1.6, 0.9);
  }, inkOf('#5a3a18'), { w: 3 });
  ctx.restore();
}

/** The brass post-horn badge. */
function postHorn(g: Ctx, x: number, y: number, s: number): void {
  const horn = (c: Ctx) => {
    c.moveTo(x - 9 * s, y - 2 * s);
    c.bezierCurveTo(x - 9 * s, y - 10 * s, x + 7 * s, y - 10 * s, x + 7 * s, y - 1 * s);
    c.bezierCurveTo(x + 7 * s, y + 6 * s, x - 3 * s, y + 6 * s, x - 3 * s, y);
    c.moveTo(x + 7 * s, y - 1 * s);
    c.lineTo(x + 12 * s, y + 5 * s);
  };
  softStroke(g, (c) => { c.save(); c.translate(1, 1.4); horn(c); c.restore(); }, rgba('#1a0804', 0.55), 3.4 * s, 1);
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = '#d8a83a';
  g.lineWidth = 2.6 * s;
  g.beginPath();
  horn(g);
  g.stroke();
  g.strokeStyle = rgba('#fff2c0', 0.8);
  g.lineWidth = 0.9 * s;
  g.beginPath();
  horn(g);
  g.stroke();
  // its bell
  g.fillStyle = '#d8a83a';
  g.beginPath();
  g.moveTo(x + 12 * s, y + 5 * s);
  g.lineTo(x + 16 * s, y + 2 * s);
  g.lineTo(x + 15 * s, y + 9 * s);
  g.closePath();
  g.fill();
  g.restore();
}

function drawCourier(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const red = art.primary ?? '#b8322a';
  const cream = art.secondary ?? '#f2e6c8';
  const flex = Math.max(0, p.curl);
  const body = courierBody(flex);
  const sole = under(body, 14, 1.01);
  const box = { x: CX - 130, y: -10, w: 260, h: 290 };
  const sil = new Sil(ctx, [sole, body], box);
  const g = sil.g;
  // the gum sole: amber rubber, translucent, worn smooth
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 190, 262, [[0, '#c8843a'], [0.6, '#9a5a20'], [1, '#5a300c']]);
    g.fillRect(box.x, 180, box.w, 100);
    texture(g, 'rubber', box, 0.25, 1.1);
    spec(g, CX - 40, COURIER_TOE + 8 - flex * 5, 34, 4, 0.35, 0, '#ffe8c0');
  });
  // the red leather upper
  piece(g, body, box, 'leather', red, { shadow: 0, size: 22, texA: 0.3 });
  within(g, body, () => {
    blotches(g, box, '#3a0806', 0.22, 14, 0.58, 0.25, 1103);
    // the cream side stripes, two either side, sweeping down and back
    for (const s of [-1, 1]) {
      for (const k of [0, 1]) {
        const stripe: PathFn = (c) => {
          const x0 = CX + s * (44 + k * 15);
          c.beginPath();
          c.moveTo(x0, 30);
          c.lineTo(x0 + s * 9, 30);
          c.lineTo(x0 + s * 36, 160);
          c.lineTo(x0 + s * 27, 160);
          c.closePath();
        };
        softFill(g, (c) => { c.save(); c.translate(1.4, 2); stripe(c); c.restore(); }, rgba('#1a0404', 0.45), 2.5);
        piece(g, stripe, { x: CX - 120, y: 40, w: 240, h: 120 }, 'suede', cream, { shadow: 0, size: 4, texA: 0.3 });
      }
    }
    // the cream suede toe guard round the front
    const guard: PathFn = (c) => {
      const b = COURIER_TOE - flex * 6;
      c.beginPath();
      c.moveTo(CX - 102, 176);
      c.quadraticCurveTo(CX - 60, 156, CX, 158);
      c.quadraticCurveTo(CX + 60, 156, CX + 104, 176);
      c.bezierCurveTo(CX + 104, b - 14, CX + 58, b + 2, CX, b + 2);
      c.bezierCurveTo(CX - 58, b + 2, CX - 104, b - 14, CX - 102, 176);
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(1.5, -2.5); guard(c); c.restore(); }, rgba('#1a0404', 0.5), 3);
    piece(g, guard, { x: CX - 104, y: 156, w: 208, h: 92 }, 'suede', cream, { shadow: 0, size: 26, texA: 0.4 });
    // the gum sole wrapping up round the toe as a ribbed bumper
    const bumper: PathFn = (c) => {
      const b = COURIER_TOE - flex * 6;
      c.beginPath();
      c.moveTo(CX - 104, 214);
      c.bezierCurveTo(CX - 70, 226, CX - 40, 230, CX, 230 - flex * 4);
      c.bezierCurveTo(CX + 40, 230, CX + 70, 226, CX + 106, 214);
      c.bezierCurveTo(CX + 106, b - 6, CX + 58, b + 4, CX, b + 4);
      c.bezierCurveTo(CX - 58, b + 4, CX - 104, b - 6, CX - 104, 214);
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(1, -2.5); bumper(c); c.restore(); }, rgba('#3a1a04', 0.4), 3);
    piece(g, bumper, { x: CX - 106, y: 210, w: 212, h: 44 }, DMAT.gloss, '#c8843a', { shadow: 0, size: 8, texA: 0.12 });
    within(g, bumper, () => {
      for (let x = CX - 100; x <= CX + 100; x += 6) {
        g.strokeStyle = rgba('#5a2a08', 0.4);
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x, 214);
        g.lineTo(x + (x - CX) * 0.04, 260);
        g.stroke();
      }
    });
    stitches(g, (c) => { c.moveTo(CX - 98, 178); c.quadraticCurveTo(CX - 58, 162, CX, 164); c.quadraticCurveTo(CX + 58, 162, CX + 100, 178); }, rgba('#7a5a3a', 0.8), 1.2, 3.2, 2.4);
    // its scuffs from the cobbles
    blotches(g, { x: CX - 100, y: 200, w: 200, h: 50 }, '#6a5a4a', 0.3, 4, 0.7, 0.2, 1105);
    // the quarters' perforations
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
      const x = CX + s * (42 + k * 2);
      const y = 120 + k * 7;
      g.fillStyle = rgba('#1a0404', 0.7);
      g.beginPath();
      g.arc(x, y, 1.5, 0, Math.PI * 2);
      g.fill();
    }
    spec(g, CX - 60, 86, 16, 40, 0.28, 0.15);
  });
  // the tongue and laces
  const tongue = rrect(CX - 26, -10, 52, 140, 18);
  within(g, body, () => {
    softFill(g, (c) => { c.save(); c.translate(2, 3); tongue(c); c.restore(); }, rgba('#0a0204', 0.5), 4);
    piece(g, tongue, { x: CX - 26, y: -10, w: 52, h: 140 }, 'suede', cream, { shadow: 0, size: 10, texA: 0.35 });
    for (const s of [-1, 1]) crease(g, (c) => { c.moveTo(CX + s * 30, -4); c.quadraticCurveTo(CX + s * 36, 60, CX + s * 28, 138); }, 2.4, '#1a0404', 0.55, 0.35);
    laces(g, [22, 46, 70, 94, 118], (i) => 33 - i * 1.2, '#f8f4ec', 3.2);
    // the brass post horn on the tongue, above the laces
    postHorn(g, CX - 4, 10, 1.45);
  });
  // the padded collar
  softStroke(g, (c) => { c.moveTo(CX - 62, 8); c.quadraticCurveTo(CX, 20, CX + 62, 8); }, rgba('#1a0404', 0.4), 6, 3);
  lightWash(g, box, 0.12, 0.34, '#0a0408');
  oneLight(sil, '#0a0408', 0.4, 18);
  sil.finish(inkOf(shade(red, -0.3)), { openTop: -5, inner: 0.35 });
  if (!o.live) paintParcel(ctx);
}

registerStyle('courier', {
  contactY: 262,
  halfWidth: 104,
  rig: { from: 180, to: 198 },
  leg: { kind: 'knit', hw: 54, join: 'into', pattern: 'hoops', color: '#f2e6c8', accent: '#b8322a' },
  parts: {
    parcel: { box: { x: PARCEL.pivot[0] - 18, y: PARCEL.pivot[1] - 8, w: 74, h: PARCEL.y + PARCEL.hh - PARCEL.pivot[1] + 30 }, frames: 1, pivot: PARCEL.pivot, draw: (g) => paintParcel(g) },
  },
  draw(ctx, art, p, o) {
    drawCourier(ctx, art, p, o);
  },
});

// ════════════════════════ Lamplighter Lou ════════════════════════
// An old town lamplighter's boot: black calf polished to a shine, a grey felt spat buttoned up its far side and
// smudged with soot, a brogued toe cap. His brass lantern hangs off a hook at his near side, its panes glowing. In play
// the lantern swings and flickers, and flares when he lights a lamp.

const LAMP_TOE = 248;
const lampBody = (flex: number) => shoePath(58, 98, 164, LAMP_TOE, flex);
/** The lantern: where it hangs from (its pivot), its centre and half size. */
export const LANTERN = { pivot: [CX - 72, 66] as P2, x: CX - 94, y: 134, hw: 20, hh: 30, tilt: 0.05 };
/** Where the spat ends over the vamp at x. */
const spatBottom = (x: number): number => 138 + Math.pow((x - CX) / 100, 2) * 26;

/** The lantern on its own: a brass frame, a pyramid roof and ring, four glass panes, a flame. `lit` is how bright. */
function paintLantern(ctx: Ctx, lit = 1): void {
  const { pivot, x, y, hw, hh, tilt } = LANTERN;
  const [px, py] = pivot;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(tilt);
  ctx.translate(-px, -py);
  const top = y - hh;
  const roof: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - hw - 4, top + 6);
    c.lineTo(x - 5, top - 14);
    c.lineTo(x + 5, top - 14);
    c.lineTo(x + hw + 4, top + 6);
    c.closePath();
  };
  const ring: PathFn = (c) => {
    c.beginPath();
    c.ellipse(x, top - 19, 6, 6, 0, 0, Math.PI * 2);
    c.ellipse(x, top - 19, 3.2, 3.2, 0, 0, Math.PI * 2);
  };
  const glass = rrect(x - hw, top + 6, hw * 2, hh * 2 - 14, 3);
  const base = rrect(x - hw - 3, y + hh - 9, hw * 2 + 6, 9, 3);
  const hook: PathFn = (c) => {
    c.beginPath();
    c.moveTo(px - 1.5, py);
    c.lineTo(px + 1.5, py);
    c.lineTo(x + 1.5, top - 24);
    c.lineTo(x - 1.5, top - 24);
    c.closePath();
  };
  const b = { x: x - hw - 8, y: py - 6, w: hw * 2 + 40, h: y + hh - py + 14 };
  prop(ctx, [hook, ring, roof, glass, base], b, (g) => {
    piece(g, hook, b, 'iron', '#3a3a40', { shadow: 0, size: 2 });
    g.fillStyle = vgrad(g, top - 25, top - 13, [[0, '#f0c860'], [1, '#8a5a18']]);
    ring(g);
    g.fill('evenodd');
    // the glass: warm light from the flame, brightest round it
    const lg = g.createRadialGradient(x, y + 2, 2, x, y, hh * 1.1);
    lg.addColorStop(0, mix('#fff8e0', '#fff4c0', 1 - lit));
    lg.addColorStop(0.3, mix('#ffc04a', '#d8b060', 1 - lit));
    lg.addColorStop(1, mix('#c8601a', '#5a4a30', 1 - lit));
    g.fillStyle = lg;
    glass(g);
    g.fill();
    // the flame on its wick
    const fl = (c: Ctx) => {
      c.beginPath();
      c.moveTo(x, y - 14);
      c.bezierCurveTo(x + 7, y - 2, x + 6, y + 8, x, y + 9);
      c.bezierCurveTo(x - 6, y + 8, x - 7, y - 2, x, y - 14);
      c.closePath();
    };
    g.fillStyle = vgrad(g, y - 14, y + 9, [[0, rgba('#ffffff', 0.95 * lit)], [0.5, rgba('#fff2a0', lit)], [1, rgba('#ff8a1a', 0.9 * lit)]]);
    fl(g);
    g.fill();
    glowDot(g, x, y, 22, '#ffd27a', 0.45 * lit);
    // the soot on the glass's top
    g.fillStyle = vgrad(g, top + 6, top + 20, [[0, rgba('#1a1008', 0.5)], [1, rgba('#1a1008', 0)]]);
    g.fillRect(x - hw, top + 6, hw * 2, 16);
    // its frame: corner posts and a bar across, and the glass's shine
    for (const sx of [-1, 0, 1]) {
      const bx = x + sx * (hw - 1.5);
      g.fillStyle = sx === 0 ? rgba('#8a5a18', 0.85) : '#a87a2a';
      g.fillRect(bx - (sx === 0 ? 1.2 : 2.5), top + 6, sx === 0 ? 2.4 : 5, hh * 2 - 14);
    }
    g.fillStyle = '#a87a2a';
    g.fillRect(x - hw, y + 2, hw * 2, 2.4);
    spec(g, x - hw * 0.55, top + 18, 3, 12, 0.7, 0.1);
    piece(g, roof, { x: x - hw - 4, y: top - 14, w: hw * 2 + 8, h: 20 }, DMAT.brass, '#c89a3a', { shadow: 0.3, size: 5 });
    within(g, roof, () => {
      for (let k = -2; k <= 2; k++) {
        g.fillStyle = rgba('#3a2004', 0.7);
        g.beginPath();
        g.arc(x + k * 5, top - 1, 1.4, 0, Math.PI * 2);
        g.fill();
      }
    });
    piece(g, base, { x: x - hw - 3, y: y + hh - 9, w: hw * 2 + 6, h: 9 }, DMAT.brass, '#b88a32', { shadow: 0.4, size: 3 });
  }, inkOf('#3a2408'), { w: 2.8 });
  ctx.restore();
}

function drawLamp(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  const black = art.primary ?? '#1e1c22';
  const felt = '#8a8a90';
  const flex = Math.max(0, p.curl);
  const body = lampBody(flex);
  const sole = under(body, 10, 0.99);
  const box = { x: CX - 130, y: -10, w: 260, h: 290 };
  if (o.heat) return;
  if (o.emissive) return;
  const sil = new Sil(ctx, [sole, body], box);
  const g = sil.g;
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 190, 262, [[0, '#4a3020'], [1, '#140a06']]);
    g.fillRect(box.x, 180, box.w, 100);
    texture(g, 'leather', box, 0.3, 1.2);
  });
  // the black calf: deep, polished, the room's light sliding over it
  piece(g, body, box, 'patent', black, { shadow: 0, size: 24, texA: 0.08 });
  within(g, body, () => {
    // the brogued toe cap: its seam punched with a row of holes, a medallion on the toe
    const capY = (x: number) => 178 + Math.pow((x - CX) / 100, 2) * 30;
    crease(g, (c) => {
      c.moveTo(CX - 102, capY(CX - 102));
      for (let x = CX - 96; x <= CX + 102; x += 6) c.lineTo(x, capY(x));
    }, 2.4, '#000000', 0.7, 0.3);
    for (let x = CX - 90; x <= CX + 90; x += 7) {
      const y = capY(x) + 6;
      g.fillStyle = rgba('#000000', 0.95);
      g.beginPath();
      g.arc(x, y, 2.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = rgba('#a8a8c0', 0.55);
      g.beginPath();
      g.arc(x + 0.5, y + 0.8, 1.1, 0, Math.PI * 2);
      g.fill();
    }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      g.fillStyle = rgba('#000000', 0.85);
      g.beginPath();
      g.arc(CX + Math.cos(a) * 11, 218 + Math.sin(a) * 7, 1.4, 0, Math.PI * 2);
      g.fill();
    }
    // the polish: a long window reflection over the toe, a hard glint, the rim of cool light
    spec(g, CX - 46, 200 - flex * 4, 32, 9, 0.6, -0.3, '#eef2ff');
    spec(g, CX - 74, 186, 8, 16, 0.4, 0.3, '#eef2ff');
    glint(g, CX - 60, 196, 3, 0.85);
    // soot on the toe where he knelt at the lamp posts
    blotches(g, { x: CX - 100, y: 200, w: 200, h: 50 }, '#5a5a5a', 0.2, 4, 0.72, 0.25, 1201);
  });
  // the grey felt spat over the instep, buttoned up the far side, soot smudged
  const spat: PathFn = (c) => {
    c.beginPath();
    c.moveTo(CX - 62, -6);
    c.lineTo(CX + 62, -6);
    c.bezierCurveTo(CX + 66, 50, CX + 96, 100, CX + 100, spatBottom(CX + 100));
    for (let x = CX + 96; x >= CX - 100; x -= 6) c.lineTo(x, spatBottom(x));
    c.bezierCurveTo(CX - 96, 100, CX - 66, 50, CX - 62, -6);
    c.closePath();
  };
  within(g, body, () => {
    softFill(g, (c) => { c.save(); c.translate(1.5, 4); spat(c); c.restore(); }, rgba('#000000', 0.6), 4);
    piece(g, spat, { x: CX - 100, y: -6, w: 200, h: 170 }, { ...DMAT.plush, name: 'Felt', shadowTint: '#141420', rim: 0.35, tex: 'grain', texA: 0.35, texScale: 1.6 }, felt, { shadow: 0, size: 26 });
    within(g, spat, () => {
      // the felt's soft folds round the ankle
      for (const [y, a] of [[30, 0.3], [74, 0.22]] as const) {
        softStroke(g, (c) => { c.moveTo(CX - 74, y + 8); c.quadraticCurveTo(CX - 20, y - 4, CX + 10, y + 2); c.quadraticCurveTo(CX + 40, y + 6, CX + 70, y); }, rgba('#141420', a), 7, 5);
      }
      blotches(g, { x: CX - 100, y: -6, w: 200, h: 170 }, '#1a1a1e', 0.22, 10, 0.68, 0.3, 1203);
      blotches(g, { x: CX - 100, y: 60, w: 200, h: 100 }, '#0a0a0c', 0.25, 5, 0.72, 0.25, 1205);
      // its strap's shadow along the bottom edge
      softStroke(g, (c) => {
        c.moveTo(CX - 100, spatBottom(CX - 100) - 3);
        for (let x = CX - 94; x <= CX + 100; x += 6) c.lineTo(x, spatBottom(x) - 3);
      }, rgba('#1a1a24', 0.45), 5, 3);
      stitches(g, (c) => {
        c.moveTo(CX - 96, spatBottom(CX - 96) - 7);
        for (let x = CX - 90; x <= CX + 96; x += 6) c.lineTo(x, spatBottom(x) - 7);
      }, rgba('#d8d4c8', 0.6), 1, 3, 2.4);
      // the felt's nap: fine vertical fibres, lit on the near side and falling into shade on the far one
      for (let x = CX - 96; x < CX + 100; x += 3.2) {
        g.strokeStyle = rgba(x < CX ? '#d8d8e0' : '#2a2a34', 0.06 + Math.abs(x - CX) / 2400);
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, -6);
        g.lineTo(x + (x - CX) * 0.12, spatBottom(x));
        g.stroke();
      }
      g.fillStyle = hgrad(g, CX - 100, CX + 100, [[0, rgba(LIGHT.key, 0.22)], [0.35, rgba(LIGHT.key, 0.04)], [0.7, rgba('#0a0a14', 0.12)], [1, rgba('#0a0a14', 0.4)]]);
      g.fillRect(CX - 104, -8, 208, 172);
      spec(g, CX - 52, 46, 24, 44, 0.22, 0.15, '#f0f0ff');
    });
    // the button stand up its far side: a placket and five black boot buttons
    crease(g, (c) => { c.moveTo(CX + 52, -4); c.quadraticCurveTo(CX + 64, 70, CX + 84, 140); }, 2.2, '#1a1a24', 0.6, 0.35);
    for (let k = 0; k < 5; k++) {
      const u = k / 4;
      const bx = CX + 58 + u * 22;
      const by = 6 + u * 120;
      ao(g, bx + 1.5, by + 2, 6, 4, 0.6, 0, '#000000');
      const bg = g.createRadialGradient(bx - 1.5, by - 1.5, 0.5, bx, by, 5);
      bg.addColorStop(0, '#6a6a78');
      bg.addColorStop(0.5, '#1a1a20');
      bg.addColorStop(1, '#050508');
      g.fillStyle = bg;
      g.beginPath();
      g.arc(bx, by, 4.6, 0, Math.PI * 2);
      g.fill();
      glint(g, bx - 1.6, by - 1.8, 1.4, 0.9);
    }
    // a small brass hook on the near side, for the lantern
    rivet(g, LANTERN.pivot[0], LANTERN.pivot[1], 3.6, '#d8a84a');
  });
  lightWash(g, box, 0.1, 0.3, '#04040a');
  oneLight(sil, '#04040a', 0.38, 18);
  sil.finish(inkOf(shade(black, -0.1)), { openTop: -5, inner: 0.35 });
  if (!o.live) paintLantern(ctx);
}

registerStyle('lamplighter', {
  contactY: 258,
  halfWidth: 104,
  rig: { from: 186, to: 204 },
  leg: { kind: 'wool', hw: 62, join: 'hem' },
  parts: {
    lantern: { box: { x: LANTERN.x - LANTERN.hw - 20, y: LANTERN.pivot[1] - 8, w: LANTERN.hw * 2 + 50, h: LANTERN.y + LANTERN.hh - LANTERN.pivot[1] + 26 }, frames: 1, pivot: LANTERN.pivot, draw: (g) => paintLantern(g) },
  },
  draw(ctx, art, p, o) {
    drawLamp(ctx, art, p, o);
  },
});


