// Batch G, part 1: Act 4's new Kitchen feet (Meat Mallet Boots, Oven Mitt Mitch, Stinky Cheese Clogs), drawn front-on
// in the style kit like every foot: one silhouette each, one light from the top left, materials.
// Their life in play: src/content/styleLive/act4.ts.

import type { FootArt } from '../../data/feet';
import { LIGHT, type PathFn, type Pose, ao, crease, glint, inkOf, softFill, softStroke, spec, texture } from '../../art/style/kit';
import { Sil } from '../../art/style/sil';
import { type PartDef, registerStyle } from '../../art/style/registry';
import { blotches, rivet, stitches } from '../../art/style/details';
import { type Ctx, hashStr, mix, rgba, rng, shade } from '../../art/util';
import { CX, ell, hgrad, piece, prop, rrect, vgrad, within } from './roster-kit';
import { DMAT, glowOnly, heatRise, hotLine, oneLight } from './acts-d-kit';

type Opts = { live: boolean; emissive?: boolean; heat?: boolean };
type P2 = [number, number];

/** A boot's outline: collar half width `tw` at the top, `bw` at the ball (y `by`), its toe at `toe` (lifted by flex). */
const bootPath = (tw: number, bw: number, by: number, toe: number, flex: number, top = -6): PathFn => (c) => {
  const b = toe - flex * 6;
  c.beginPath();
  c.moveTo(CX - tw, top);
  c.bezierCurveTo(CX - tw - 4, top + 56, CX - bw + 2, by - 70, CX - bw, by);
  c.bezierCurveTo(CX - bw - 1, b - 16, CX - bw * 0.58, b + 1, CX, b);
  c.bezierCurveTo(CX + bw * 0.58, b + 1, CX + bw + 2, b - 16, CX + bw + 1, by);
  c.bezierCurveTo(CX + bw, by - 70, CX + tw + 4, top + 56, CX + tw, top);
  c.closePath();
};

/** The same outline moved down and squeezed a little: the sole showing under it. */
const under = (path: PathFn, dy: number, sx = 0.98): PathFn => (c) => {
  c.save();
  c.translate(CX, 0);
  c.scale(sx, 1);
  c.translate(-CX, dy);
  path(c);
  c.restore();
};

/** The one light over a whole silhouette: the top left catches it, the bottom right falls away. */
function lightWash(g: Ctx, box: { x: number; y: number; w: number; h: number }, key = 0.12, dark = 0.36, tint = '#08060e'): void {
  const fl = g.createLinearGradient(CX - 100, 0, CX + 110, 240);
  fl.addColorStop(0, rgba(LIGHT.key, key));
  fl.addColorStop(0.45, rgba(LIGHT.key, 0));
  fl.addColorStop(1, rgba(tint, dark));
  g.fillStyle = fl;
  g.fillRect(box.x, box.y, box.w, box.h);
}

// ════════════════════════ Meat Mallet Boots ════════════════════════
// A butcher's heavy work boot of oxblood leather, laced through brass hooks, a padded collar in blue-and-white
// butcher's stripe, a thick lugged sole. Its steel toe cap is a meat tenderiser's head: a grid of pyramid studs. A
// meat mallet hangs off its far side on a leather loop. In play the mallet swings, and the cap cracks smack by smack
// as its armour comes off (the `cracks` part's frames).

const MALLET_TOE = 250;
const malletBody = (flex: number) => bootPath(64, 106, 156, MALLET_TOE, flex);
/** The steel cap's top edge: a dome over the toes. */
const CAP_TOP = (x: number): number => 150 + Math.pow((x - CX) / 104, 2) * 38;
const capPath = (flex: number): PathFn => (c) => {
  const b = MALLET_TOE - flex * 6;
  c.beginPath();
  c.moveTo(CX - 107, CAP_TOP(CX - 107));
  for (let x = CX - 100; x <= CX + 107; x += 7) c.lineTo(x, CAP_TOP(x));
  c.bezierCurveTo(CX + 108, b - 22, CX + 106 * 0.6, b + 1, CX, b);
  c.bezierCurveTo(CX - 106 * 0.6, b + 1, CX - 108, b - 22, CX - 107, CAP_TOP(CX - 107));
  c.closePath();
};
/** The tenderiser's studs on the cap: centre x, y and half size (smaller and squashed as the cap curves away). */
const STUDS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  const rows = [168, 186, 203, 218, 231];
  rows.forEach((y, j) => {
    const k = 1 - j * 0.12;
    const hw = 96 - j * j * 3.2;
    const n = 7 - (j > 2 ? 1 : 0);
    const step = (hw * 2) / n;
    for (let i = 0; i < n; i++) {
      const x = CX - hw + step * (i + 0.5);
      if (y < CAP_TOP(x) + 11) continue;
      out.push([x, y, 7.6 * (0.9 + k * 0.1), 0.62 + k * 0.38]);
    }
  });
  return out;
})();
/** Where the mallet's loop hangs from (its pivot), and the mallet's handle length and head. */
export const MALLET = { pivot: [CX + 94, 62] as P2, handle: 90, head: { w: 62, h: 36 }, tilt: -0.04 };
/** The cracks' paths over the cap (each a polyline), in the order they open as the armour comes off. */
const CRACKS: P2[][] = [
  [[CX - 40, 172], [CX - 30, 188], [CX - 36, 200], [CX - 24, 218]],
  [[CX + 52, 176], [CX + 40, 194], [CX + 50, 210], [CX + 38, 230]],
  [[CX - 4, 160], [CX + 6, 180], [CX - 6, 196], [CX + 8, 214], [CX - 2, 238]],
  [[CX - 80, 196], [CX - 66, 206], [CX - 74, 222]],
  [[CX + 84, 194], [CX + 70, 208], [CX + 80, 222]],
  [[CX - 30, 188], [CX - 12, 194]],
  [[CX + 40, 194], [CX + 18, 198]],
];

function paintStud(g: Ctx, x: number, y: number, h: number, sq: number, steel: string): void {
  const hy = h * sq;
  const tip: P2 = [x - h * 0.12, y - hy * 0.12];
  const face = (pts: P2[], col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(tip[0], tip[1]);
    for (const [px, py] of pts) g.lineTo(px, py);
    g.closePath();
    g.fill();
  };
  // its shadow on the cap, then the four facets lit from the top left
  ao(g, x + 2.5, y + hy * 0.8, h * 1.1, hy * 0.45, 0.5, 0, '#0a0c14');
  face([[x - h, y - hy], [x + h, y - hy]], shade(steel, 0.35));
  face([[x - h, y - hy], [x - h, y + hy]], shade(steel, 0.18));
  face([[x + h, y - hy], [x + h, y + hy]], shade(steel, -0.32));
  face([[x - h, y + hy], [x + h, y + hy]], shade(steel, -0.5));
  g.strokeStyle = rgba('#ffffff', 0.55);
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(x - h, y - hy);
  g.lineTo(tip[0], tip[1]);
  g.stroke();
}

/** The cracks in the cap up to `n` of them (0: none): dark fissures with a lit lip. */
function paintCracks(g: Ctx, n: number): void {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i < Math.min(n, CRACKS.length); i++) {
    const pts = CRACKS[i];
    const line = (dx: number, dy: number) => {
      g.beginPath();
      pts.forEach(([x, y], j) => (j ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
    };
    line(0.9, 1.1);
    g.strokeStyle = rgba('#f4f8ff', 0.6);
    g.lineWidth = 1.4;
    g.stroke();
    line(0, 0);
    g.strokeStyle = rgba('#0a0c14', 0.9);
    g.lineWidth = 2.2;
    g.stroke();
    // a chip knocked out where it starts
    const [x0, y0] = pts[0];
    g.fillStyle = rgba('#1a1c24', 0.85);
    g.beginPath();
    g.moveTo(x0 - 3, y0 - 2);
    g.lineTo(x0 + 3, y0 - 3);
    g.lineTo(x0 + 2, y0 + 3);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** The mallet on its own (it swings from its loop in play): a turned beech handle and a steel tenderiser head. */
function paintMallet(ctx: Ctx): void {
  const { pivot, handle, head, tilt } = MALLET;
  const [px, py] = pivot;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(tilt);
  ctx.translate(-px, -py);
  const hx = px + 2;
  const loop = (c: Ctx) => {
    c.beginPath();
    c.ellipse(px, py + 6, 6, 9, 0, 0, Math.PI * 2);
    c.ellipse(px, py + 6, 3, 5.5, 0, 0, Math.PI * 2);
  };
  const shaft = rrect(hx - 7, py + 12, 14, handle, 6);
  const knob = ell(hx, py + 14, 8, 6);
  const hy = py + 12 + handle;
  const headPath = rrect(hx - head.w / 2, hy - 2, head.w, head.h, 5);
  const box = { x: hx - head.w / 2 - 6, y: py - 6, w: head.w + 12, h: handle + head.h + 26 };
  prop(ctx, [shaft, knob, headPath], box, (g) => {
    piece(g, shaft, { x: hx - 6, y: py + 12, w: 12, h: handle }, 'wood', '#c89a5e', { shadow: 0, size: 4, texA: 0.5 });
    within(g, shaft, () => {
      g.fillStyle = hgrad(g, hx - 6, hx + 6, [[0, rgba(LIGHT.key, 0.35)], [0.35, rgba(LIGHT.key, 0)], [1, rgba('#2a1004', 0.45)]]);
      g.fillRect(hx - 6, py + 10, 12, handle + 4);
    });
    piece(g, knob, { x: hx - 8, y: py + 8, w: 16, h: 12 }, 'wood', '#b8844a', { shadow: 0.3, size: 4 });
    piece(g, headPath, { x: hx - head.w / 2, y: hy - 2, w: head.w, h: head.h }, 'chrome', '#b4bac4', { shadow: 0.6, size: 7 });
    // its face of studs, a band across where the handle goes in
    within(g, headPath, () => {
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) paintStud(g, hx - head.w / 2 + 7 + i * 10, hy + 7 + j * 11, 4.4, 0.85, '#a8aeb8');
    });
    piece(g, rrect(hx - 8, hy - 4, 16, 8, 2), { x: hx - 8, y: hy - 4, w: 16, h: 8 }, 'iron', '#5a606a', { shadow: 0.5, size: 3 });
    rivet(g, hx, hy, 1.8, '#d8dde4');
  }, inkOf('#3a2a1e'), { w: 3.4 });
  // the leather loop it hangs from
  prop(ctx, [loop], { x: px - 8, y: py - 4, w: 16, h: 20 }, (g) => {
    g.fillStyle = vgrad(g, py - 3, py + 15, [[0, '#7a3a22'], [1, '#3a160c']]);
    loop(g);
    g.fill('evenodd');
  }, inkOf('#3a160c'), { w: 2.4 });
  ctx.restore();
}

function drawMallet(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const leather = art.primary ?? '#6a2a22';
  const steel = art.secondary ?? '#c8ccd2';
  const flex = Math.max(0, p.curl);
  const body = malletBody(flex);
  const cap = capPath(flex);
  const sole = under(body, 18, 1.02);
  const box = { x: CX - 140, y: -10, w: 280, h: 300 };
  const sil = new Sil(ctx, [sole, body], box);
  const g = sil.g;
  // the lugged sole: dark rubber, its front edge broken into chunky lugs
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 200, 272, [[0, '#3a3638'], [1, '#121014']]);
    g.fillRect(box.x, 180, box.w, 100);
    texture(g, 'rubber', box, 0.4, 1.4);
    const b = MALLET_TOE - flex * 6 + 18;
    for (let x = CX - 96; x < CX + 100; x += 17) {
      const yb = b - Math.pow((x - CX) / 104, 2) * 30;
      g.fillStyle = rgba('#000000', 0.55);
      g.fillRect(x + 11, yb - 12, 5, 14);
      g.fillStyle = rgba('#8a8488', 0.35);
      g.fillRect(x, yb - 12, 2, 10);
    }
  });
  // the welt: a stitched band where the upper meets the sole
  softStroke(g, (c) => { under(body, 6, 1.0)(c); }, rgba('#0a0406', 0.5), 4, 2);
  // the oxblood leather: thick, oiled, scuffed
  piece(g, body, box, 'leather', leather, { shadow: 0, size: 24, texA: 0.4 });
  within(g, body, () => {
    blotches(g, box, '#1a0404', 0.3, 16, 0.55, 0.25, 811);
    blotches(g, box, '#c87a5a', 0.12, 7, 0.68, 0.15, 813);
    texture(g, 'leather', box, 0.2, 2.2, 'soft-light');
    // the vamp's flex creases above the cap
    for (const [y, w, a] of [[132, 80, 0.5], [143, 90, 0.4]] as const) {
      crease(g, (c) => {
        c.moveTo(CX - w, y + 6);
        c.quadraticCurveTo(CX - w * 0.4, y - 4, CX, y);
        c.quadraticCurveTo(CX + w * 0.45, y + 4, CX + w, y - 2);
      }, 2.4, '#1a0404', a, 0.3);
    }
    spec(g, CX - 64, 90, 16, 44, 0.3, 0.15);
  });
  // the tongue and laces up the throat: brass speed hooks, waxed cord crossing
  const tongue = rrect(CX - 30, -8, 60, 140, 22);
  within(g, body, () => {
    softFill(g, (c) => { c.save(); c.translate(2, 3); tongue(c); c.restore(); }, rgba('#0a0204', 0.5), 4);
    piece(g, tongue, { x: CX - 30, y: -8, w: 60, h: 140 }, 'leather', shade(leather, 0.08), { shadow: 0, size: 10 });
    // the throat's edges, folded and stitched, either side of the tongue
    for (const s of [-1, 1]) {
      crease(g, (c) => { c.moveTo(CX + s * 34, 0); c.quadraticCurveTo(CX + s * 40, 70, CX + s * 30, 138); }, 2.6, '#1a0404', 0.6, 0.35);
      stitches(g, (c) => { c.moveTo(CX + s * 42, 0); c.quadraticCurveTo(CX + s * 48, 70, CX + s * 38, 140); }, rgba('#e8c890', 0.8), 1.3, 4, 3);
    }
    const hooks: number[] = [16, 44, 72, 100, 126];
    hooks.forEach((y, i) => {
      const dx = 38 - i * 1.5;
      for (const s of [-1, 1]) {
        ao(g, CX + s * dx + 1, y + 2, 5, 3, 0.6, 0, '#0a0204');
        rivet(g, CX + s * dx, y, 3.6, '#d8a84a');
      }
      if (i === hooks.length - 1) return;
      const y2 = hooks[i + 1];
      for (const s of [-1, 1]) {
        const ax = CX + s * dx;
        const bx = CX - s * (38 - (i + 1) * 1.5);
        softStroke(g, (c) => { c.moveTo(ax, y + 2); c.lineTo(bx, y2 + 2); }, rgba('#0a0204', 0.5), 5, 2);
        g.save();
        g.lineCap = 'round';
        g.strokeStyle = s < 0 ? '#c8a878' : '#a88858';
        g.lineWidth = 3.6;
        g.beginPath();
        g.moveTo(ax, y);
        g.lineTo(bx, y2);
        g.stroke();
        g.strokeStyle = rgba('#fff0d0', 0.45);
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(ax - 0.8, y - 0.8);
        g.lineTo(bx - 0.8, y2 - 0.8);
        g.stroke();
        g.restore();
      }
    });
  });
  // the padded collar in butcher's stripe: navy and white ticking, rolled over the top
  const collar: PathFn = (c) => {
    c.beginPath();
    c.moveTo(CX - 68, -6);
    c.lineTo(CX + 68, -6);
    c.bezierCurveTo(CX + 72, 10, CX + 74, 22, CX + 70, 30);
    c.quadraticCurveTo(CX, 44, CX - 70, 30);
    c.bezierCurveTo(CX - 74, 22, CX - 72, 10, CX - 68, -6);
    c.closePath();
  };
  piece(g, collar, { x: CX - 74, y: -6, w: 148, h: 50 }, 'canvas', '#f2efe6', { shadow: 0.7, size: 10, texA: 0.25 });
  within(g, collar, () => {
    g.fillStyle = rgba(art.legAccent ?? '#2a5a9a', 0.92);
    for (let x = CX - 80; x < CX + 80; x += 12) g.fillRect(x, -8, 5, 56);
    g.fillStyle = vgrad(g, -6, 40, [[0, rgba(LIGHT.key, 0.3)], [0.4, rgba('#000000', 0)], [1, rgba('#0a0818', 0.45)]]);
    g.fillRect(CX - 80, -8, 160, 56);
    texture(g, 'canvas', { x: CX - 80, y: -8, w: 160, h: 56 }, 0.3, 1);
  });
  // the steel cap: brushed stainless, riveted along its top, studded like a tenderiser's face
  piece(g, cap, box, 'chrome', steel, { shadow: 0.8, size: 14, texA: 0.2 });
  within(g, cap, () => {
    for (const [x, y, h, sq] of STUDS) paintStud(g, x, y, h, sq, steel);
    // a broad reflection of the room across the dome, and the dark of the floor under its curve
    g.fillStyle = vgrad(g, 150, MALLET_TOE, [[0, rgba('#ffffff', 0.22)], [0.35, rgba('#ffffff', 0)], [0.8, rgba('#0a0c14', 0.1)], [1, rgba('#0a0c14', 0.45)]]);
    g.fillRect(box.x, 140, box.w, 120);
    blotches(g, { x: CX - 110, y: 150, w: 220, h: 110 }, '#5a3a2a', 0.18, 6, 0.7, 0.2, 817);
  });
  for (let x = CX - 92; x <= CX + 92; x += 23) {
    const y = CAP_TOP(x) + 6;
    rivet(g, x, y, 3.2, '#e4e8ee');
  }
  // a nick of meat juice and scuffs: the work it does
  blotches(g, { x: CX - 100, y: 200, w: 200, h: 60 }, '#7a1a14', 0.16, 5, 0.74, 0.2, 819);
  lightWash(g, box, 0.12, 0.38, '#0a0408');
  oneLight(sil, '#0a0408', 0.42, 20);
  sil.finish(inkOf(shade(leather, -0.2)), { openTop: -5, inner: 0.35 });
  if (!o.live) {
    paintCracks(ctx, 0);
    paintMallet(ctx);
  }

}

const malletCracks: PartDef = {
  box: { x: CX - 100, y: 150, w: 200, h: 100 },
  frames: 5,
  draw: (g, _art, i) => paintCracks(g, [0, 2, 3, 5, 7][i]),
};

registerStyle('meatmallet', {
  contactY: 268,
  halfWidth: 108,
  // a steel-capped boot hardly flexes: only the very tip of the toe moves
  rig: { from: 232, to: 246 },
  leg: { kind: 'denim', hw: 62, join: 'into' },
  parts: {
    mallet: { box: { x: MALLET.pivot[0] - 44, y: MALLET.pivot[1] - 8, w: 96, h: MALLET.handle + MALLET.head.h + 34 }, frames: 1, pivot: MALLET.pivot, draw: (g) => paintMallet(g) },
    cracks: malletCracks,
  },
  draw(ctx, art, p, o) {
    drawMallet(ctx, art, p, o);
  },
});

// ════════════════════════ Oven Mitt Mitch ════════════════════════
// A foot in a quilted oven mitt, straight off the hot pan: cherry-red cotton quilted in diamonds, each one puffed, a
// white terry cuff with a hanging loop, the thumb sticking out at its side, and the toe end scorched brown and black
// where it held the pan. In play it smokes, and as it drops its char glows red-hot (its heat layer).

const MITT_TOE = 248;
const mittBody = (flex: number): PathFn => (c) => {
  const b = MITT_TOE - flex * 6;
  c.beginPath();
  c.moveTo(CX - 62, -6);
  c.bezierCurveTo(CX - 64, 40, CX - 98, 96, CX - 100, 160);
  c.bezierCurveTo(CX - 102, b - 22, CX - 62, b + 2, CX, b);
  c.bezierCurveTo(CX + 64, b + 2, CX + 104, b - 22, CX + 102, 160);
  c.bezierCurveTo(CX + 100, 96, CX + 66, 40, CX + 64, -6);
  c.closePath();
};
/** The thumb, out at the mitt's near side. */
const mittThumb: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 92, 86);
  c.bezierCurveTo(CX - 118, 92, CX - 136, 118, CX - 134, 146);
  c.bezierCurveTo(CX - 132, 170, CX - 116, 182, CX - 100, 178);
  c.lineTo(CX - 96, 150);
  c.closePath();
};
const mittCuff: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 66, -6);
  c.lineTo(CX + 68, -6);
  c.bezierCurveTo(CX + 72, 12, CX + 76, 26, CX + 74, 38);
  c.quadraticCurveTo(CX, 52, CX - 72, 38);
  c.bezierCurveTo(CX - 74, 26, CX - 70, 12, CX - 66, -6);
  c.closePath();
};
/** The scorch marks: centre, radii, rotation (the heat layer lights these). */
export const MITT_CHAR: [number, number, number, number, number][] = [
  [CX + 12, 226, 70, 26, 0.04],
  [CX + 70, 190, 26, 34, -0.3],
  [CX - 64, 206, 30, 22, 0.4],
  [CX - 120, 150, 14, 22, 0.2],
  [CX + 30, 160, 18, 12, -0.2],
];

/** The quilting: a diamond grid of stitched channels, each cell puffed up and lit from the top left. */
function quilt(g: Ctx, box: { x: number; y: number; w: number; h: number }, cloth: string, size: number, ang = 0.62): void {
  const d = size;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  g.save();
  // puff each cell: a soft light in its upper left, a shade in its lower right
  for (let u = -12; u < 12; u++) {
    for (let v = -12; v < 12; v++) {
      const cx = CX + (u - v) * d * cos;
      const cy = 120 + (u + v) * d * sin;
      if (cx < box.x - d || cx > box.x + box.w + d || cy < box.y - d || cy > box.y + box.h + d) continue;
      const lg = g.createRadialGradient(cx - d * 0.3, cy - d * 0.35, 1, cx, cy, d * 1.05);
      lg.addColorStop(0, rgba(mix(cloth, '#ffe8e0', 0.45), 0.6));
      lg.addColorStop(0.55, rgba(cloth, 0));
      lg.addColorStop(1, rgba(mix(shade(cloth, -0.6), '#1a0418', 0.3), 0.55));
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(cx, cy - d * sin * 1.02);
      g.lineTo(cx + d * cos * 1.02, cy);
      g.lineTo(cx, cy + d * sin * 1.02);
      g.lineTo(cx - d * cos * 1.02, cy);
      g.closePath();
      g.fill();
    }
  }
  // the stitched channels between them
  const lines = (dx: number, dy: number, col: string, w: number, dash: number[]) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.beginPath();
    for (let k = -14; k <= 14; k++) {
      const ox = CX + k * d * cos * 2 + dx;
      g.moveTo(ox - 400 * cos, 120 - 400 * sin + dy);
      g.lineTo(ox + 400 * cos, 120 + 400 * sin + dy);
      g.moveTo(ox + 400 * cos, 120 - 400 * sin + dy);
      g.lineTo(ox - 400 * cos, 120 + 400 * sin + dy);
    }
    g.stroke();
  };
  // (the grid's lines pass through the cells' corners: shift by half a cell)
  g.translate(d * cos, 0);
  lines(0, 1.2, rgba('#1a0408', 0.55), 2.6, []);
  lines(0, 0, rgba('#fff2e8', 0.8), 1.1, [3, 2.6]);
  g.restore();
}

function charMarks(g: Ctx, hot: boolean): void {
  for (const [x, y, rx, ry, rot] of MITT_CHAR) {
    const cg = g.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
    if (hot) {
      cg.addColorStop(0, rgba('#ffe08a', 0.9));
      cg.addColorStop(0.35, rgba('#ff6a1a', 0.75));
      cg.addColorStop(0.75, rgba('#b8100a', 0.35));
      cg.addColorStop(1, rgba('#6a0804', 0));
    } else {
      cg.addColorStop(0, rgba('#120604', 0.92));
      cg.addColorStop(0.45, rgba('#2a1008', 0.8));
      cg.addColorStop(0.75, rgba('#7a3a14', 0.45));
      cg.addColorStop(1, rgba('#a8642a', 0));
    }
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(1, ry / rx);
    g.translate(-x, -y);
    g.fillStyle = cg;
    g.beginPath();
    g.arc(x, y, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

function drawMitt(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  const cloth = art.primary ?? '#c8302a';
  const terry = art.secondary ?? '#f4efe4';
  const flex = Math.max(0, p.curl);
  const body = mittBody(flex);
  const box = { x: CX - 150, y: -10, w: 300, h: 290 };
  const sole = under(body, 8, 0.97);
  if (o.emissive) return;
  if (o.heat) {
    // only the char, glowing, and the heat rising off the sole
    glowOnly(ctx, [body, mittThumb], box, (g) => {
      charMarks(g, true);
      heatRise(g, box, 150, MITT_TOE + 4, 905, '#ff5a1a', 0.7);
      for (const [x, y, rx] of MITT_CHAR.slice(0, 3)) {
        hotLine(g, (c) => { c.moveTo(x - rx * 0.6, y + 2); c.quadraticCurveTo(x, y - 6, x + rx * 0.5, y + 4); }, '#ff7a2a', 3, 0.7);
      }
    });
    return;
  }
  const sil = new Sil(ctx, [sole, body, mittThumb, mittCuff], box);
  const g = sil.g;
  // a silicone grip sole showing as a dark lip round the toe
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 200, 260, [[0, '#4a2a26'], [1, '#1a0c0a']]);
    g.fillRect(box.x, 180, box.w, 90);
    texture(g, 'rubber', box, 0.35, 1.2);
  });
  const quilted = (path: PathFn, b: { x: number; y: number; w: number; h: number }) => {
    piece(g, path, b, 'canvas', cloth, { shadow: 0, size: 22, texA: 0.2 });
    within(g, path, () => {
      quilt(g, b, cloth, 15);
      texture(g, 'canvas', b, 0.25, 0.9, 'soft-light');
    });
  };
  quilted(body, box);
  // the thumb: its own puffed lobe, shaded where it meets the mitt
  quilted(mittThumb, { x: CX - 140, y: 84, w: 50, h: 100 });
  within(g, mittThumb, () => {
    ao(g, CX - 98, 130, 14, 46, 0.6, 0, '#1a0408');
    spec(g, CX - 124, 118, 7, 16, 0.3, 0.2);
  });
  // the seam binding round the mitt's edge: a narrow white bias tape
  softStroke(g, (c) => { body(c); }, rgba('#1a0408', 0.35), 3, 2);
  within(g, body, () => {
    // its char where it held the hot pan, and the singed nap round it
    charMarks(g, false);
    blotches(g, { x: CX - 110, y: 170, w: 220, h: 90 }, '#2a1008', 0.3, 5, 0.66, 0.3, 907);
    blotches(g, { x: CX - 100, y: 150, w: 200, h: 100 }, '#d8a070', 0.12, 4, 0.74, 0.25, 909);
    spec(g, CX - 46, 110, 26, 54, 0.14, 0.1, '#ffe8e0');
  });
  within(g, mittThumb, () => charMarks(g, false));
  // the white terry cuff: thick loops, ribbed, rolled over the top
  piece(g, mittCuff, { x: CX - 76, y: -6, w: 152, h: 58 }, 'knit', terry, { shadow: 0.7, size: 12, texA: 0.25 });
  within(g, mittCuff, () => {
    texture(g, 'fleece', { x: CX - 80, y: -8, w: 160, h: 62 }, 0.35, 1.4);
    for (let x = CX - 76; x < CX + 78; x += 7) {
      softStroke(g, (c) => { c.moveTo(x, -6); c.lineTo(x + 1, 52); }, rgba('#5a5070', 0.16), 2, 1.5);
    }
    g.fillStyle = vgrad(g, -6, 48, [[0, rgba(LIGHT.key, 0.25)], [0.5, rgba('#000000', 0)], [1, rgba('#2a2040', 0.35)]]);
    g.fillRect(CX - 80, -8, 160, 60);
  });
  // a red piping where the cuff meets the quilt, and the label stitched on
  softStroke(g, (c) => { c.moveTo(CX - 72, 38); c.quadraticCurveTo(CX, 52, CX + 74, 38); }, rgba('#1a0408', 0.5), 5, 3);
  g.save();
  g.strokeStyle = shade(cloth, -0.1);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(CX - 72, 37);
  g.quadraticCurveTo(CX, 50, CX + 74, 37);
  g.stroke();
  g.restore();
  const label = rrect(CX + 34, 54, 26, 16, 2);
  piece(g, label, { x: CX + 34, y: 54, w: 26, h: 16 }, 'linen', '#f4ecd8', { shadow: 0.5, size: 3 });
  within(g, label, () => {
    // its woven mark: a little red flame and two printed lines, the cloth's weave over it, shade at its far edge
    g.fillStyle = shade(cloth, -0.05);
    g.beginPath();
    g.moveTo(CX + 40, 67);
    g.quadraticCurveTo(CX + 36, 61, CX + 40, 56);
    g.quadraticCurveTo(CX + 41, 60, CX + 43, 61);
    g.quadraticCurveTo(CX + 44, 64, CX + 40, 67);
    g.fill();
    g.fillStyle = rgba('#5a3020', 0.6);
    g.fillRect(CX + 46, 59, 11, 1.4);
    g.fillRect(CX + 46, 63, 8, 1.4);
    texture(g, 'canvas', { x: CX + 34, y: 54, w: 26, h: 16 }, 0.35, 0.6);
    g.fillStyle = hgrad(g, CX + 34, CX + 60, [[0, rgba(LIGHT.key, 0.2)], [1, rgba('#2a1010', 0.3)]]);
    g.fillRect(CX + 34, 54, 26, 16);
  });
  stitches(g, (c) => { label(c); }, rgba('#5a3020', 0.7), 0.9, 2, 1.6);
  lightWash(g, box, 0.1, 0.34, '#1a0410');
  oneLight(sil, '#1a0410', 0.4, 18);
  sil.finish(inkOf(shade(cloth, -0.35)), { openTop: -5, inner: 0.35 });
  if (!o.live) paintLoop(ctx);
}

/** The cuff's hanging loop (a sway part in play). */
export const MITT_LOOP: P2 = [CX + 66, 18];
const loopPath: PathFn = (c) => {
  const [x, y] = MITT_LOOP;
  c.beginPath();
  c.moveTo(x - 3, y);
  c.bezierCurveTo(x + 6, y + 6, x + 20, y + 30, x + 12, y + 42);
  c.bezierCurveTo(x + 4, y + 50, x - 6, y + 42, x - 4, y + 30);
  c.lineTo(x + 2, y + 30);
  c.bezierCurveTo(x + 1, y + 38, x + 7, y + 41, x + 9, y + 36);
  c.bezierCurveTo(x + 12, y + 28, x + 2, y + 10, x - 3, y + 7);
  c.closePath();
};
function paintLoop(ctx: Ctx): void {
  const [x, y] = MITT_LOOP;
  prop(ctx, [loopPath], { x: x - 8, y: y - 2, w: 32, h: 54 }, (g) => {
    piece(g, loopPath, { x: x - 8, y: y - 2, w: 32, h: 54 }, 'canvas', '#c8302a', { shadow: 0, size: 4 });
  }, inkOf('#7a1414'), { w: 2.4 });
}

registerStyle('ovenmitt', {
  contactY: 258,
  halfWidth: 112,
  rig: { from: 186, to: 204 },
  leg: { kind: 'denim', hw: 60, join: 'into' },
  parts: {
    loop: { box: { x: MITT_LOOP[0] - 10, y: MITT_LOOP[1] - 4, w: 36, h: 58 }, frames: 1, pivot: MITT_LOOP, draw: (g) => paintLoop(g) },
  },
  draw(ctx, art, p, o) {
    drawMitt(ctx, art, p, o);
  },
});

// ════════════════════════ Stinky Cheese Clogs ════════════════════════
// A clog carved from a wheel of very ripe cheese: pale paste full of round holes, a sticky orange washed rind wrapping
// its sole and toe, a bloom of blue-green mould creeping up from the rind, worn over a mustard wool sock. A string of
// melted cheese droops off its side. In play green fumes rise off it and flies circle.

const CLOG_TOE = 250;
/** The clog: low and round, its throat cut across the instep at y ≈ 84. */
const clogPath = (flex: number): PathFn => (c) => {
  const b = CLOG_TOE - flex * 6;
  c.beginPath();
  c.moveTo(CX - 92, 92);
  c.quadraticCurveTo(CX, 66, CX + 94, 92);
  c.bezierCurveTo(CX + 108, 128, CX + 112, 176, CX + 108, 200);
  c.bezierCurveTo(CX + 104, b - 8, CX + 62, b + 2, CX, b);
  c.bezierCurveTo(CX - 62, b + 2, CX - 104, b - 8, CX - 106, 200);
  c.bezierCurveTo(CX - 110, 176, CX - 106, 128, CX - 92, 92);
  c.closePath();
};
/** The sock: the instep above the clog's throat. */
const sockPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 60, -6);
  c.lineTo(CX + 60, -6);
  c.bezierCurveTo(CX + 64, 40, CX + 84, 70, CX + 90, 100);
  c.lineTo(CX - 88, 100);
  c.bezierCurveTo(CX - 82, 70, CX - 62, 40, CX - 60, -6);
  c.closePath();
};
/** The rind's top edge at x: it wraps the sole and climbs up the toe. */
const rindTop = (x: number): number => 206 + Math.cos(((x - CX) / 108) * Math.PI * 0.5) * 8 - Math.pow((x - CX) / 108, 2) * 24;
/** The holes in the paste: x, y, radius. */
const HOLES: [number, number, number][] = [
  [CX - 50, 120, 13],
  [CX + 36, 112, 9],
  [CX + 70, 150, 12],
  [CX - 8, 156, 16],
  [CX - 76, 170, 9],
  [CX + 26, 186, 7],
  [CX - 42, 196, 6],
  [CX + 84, 108, 5],
  [CX - 22, 104, 5],
];
/** The melted string hanging off its side (a sway part). */
export const CHEESE_DRIP: P2 = [CX + 100, 160];
/** Where the fumes rise from (the live layer). */
export const CHEESE_FUMES: P2[] = [
  [CX - 60, 214],
  [CX + 10, 228],
  [CX + 70, 210],
  [CX - 90, 150],
];

function paintHole(g: Ctx, x: number, y: number, rr: number, paste: string): void {
  // a round eye in the paste: its far (top) wall in shadow, its near (bottom) lip catching the light
  const hg = g.createRadialGradient(x - rr * 0.1, y - rr * 0.25, rr * 0.1, x, y, rr);
  hg.addColorStop(0, mix(shade(paste, -0.4), '#5a3008', 0.3));
  hg.addColorStop(0.7, mix(shade(paste, -0.25), '#7a4a10', 0.2));
  hg.addColorStop(1, shade(paste, -0.05));
  g.fillStyle = hg;
  g.beginPath();
  g.ellipse(x, y, rr, rr * 0.86, 0, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.ellipse(x, y, rr, rr * 0.86, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = rgba('#3a1a04', 0.45);
  g.beginPath();
  g.ellipse(x, y - rr * 0.5, rr * 1.1, rr * 0.6, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.strokeStyle = rgba(mix(paste, '#fff8d8', 0.6), 0.85);
  g.lineWidth = 1.4;
  g.beginPath();
  g.ellipse(x, y, rr, rr * 0.86, 0, Math.PI * 0.15, Math.PI * 0.85);
  g.stroke();
  g.strokeStyle = rgba('#5a3008', 0.5);
  g.beginPath();
  g.ellipse(x, y, rr, rr * 0.86, 0, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
}

const dripPath: PathFn = (c) => {
  const [x, y] = CHEESE_DRIP;
  c.beginPath();
  c.moveTo(x - 9, y);
  c.bezierCurveTo(x - 4, y - 3, x + 6, y - 2, x + 9, y + 8);
  c.bezierCurveTo(x + 10, y + 30, x + 3, y + 46, x + 5, y + 62);
  c.bezierCurveTo(x + 10, y + 70, x + 6, y + 82, x, y + 80);
  c.bezierCurveTo(x - 7, y + 78, x - 7, y + 70, x - 3, y + 60);
  c.bezierCurveTo(x - 2, y + 44, x - 4, y + 24, x - 9, y);
  c.closePath();
};
function paintDrip(ctx: Ctx, art: FootArt): void {
  const [x, y] = CHEESE_DRIP;
  const paste = art.primary ?? '#f2c84a';
  const b = { x: x - 16, y: y - 4, w: 32, h: 90 };
  prop(ctx, [dripPath], b, (g) => {
    piece(g, dripPath, b, DMAT.gloss, mix(paste, '#ffb02a', 0.25), { shadow: 0, size: 5 });
    within(g, dripPath, () => {
      g.fillStyle = hgrad(g, x - 8, x + 10, [[0, rgba('#fff8d0', 0.5)], [0.4, rgba('#ffffff', 0)], [1, rgba('#7a3a08', 0.4)]]);
      g.fillRect(b.x, b.y, b.w, b.h);
    });
    glint(g, x - 1, y + 70, 2.4, 0.9);
  }, inkOf('#a8641a'), { w: 2.6 });
}

function drawCheese(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const paste = art.primary ?? '#f2c84a';
  const rind = art.secondary ?? '#d8742a';
  const sockCol = art.legColor ?? '#6a7a3a';
  const flex = Math.max(0, p.curl);
  const clog = clogPath(flex);
  const box = { x: CX - 140, y: -10, w: 280, h: 290 };
  const sil = new Sil(ctx, [sockPath, clog], box);
  const g = sil.g;
  const r = rng(hashStr('cheeseclog'));
  // the mustard wool sock over the instep, ribbed, bunched where it goes into the clog
  piece(g, sockPath, { x: CX - 92, y: -6, w: 184, h: 110 }, 'knit', mix(sockCol, '#c8a040', 0.45), { shadow: 0, size: 18, texA: 0.45 });
  within(g, sockPath, () => {
    for (let x = CX - 90; x < CX + 92; x += 9) {
      softStroke(g, (c) => { c.moveTo(x, -6); c.quadraticCurveTo(x + (x - CX) * 0.1, 50, x + (x - CX) * 0.22, 100); }, rgba('#2a2008', 0.18), 2.5, 1.5);
    }
    softStroke(g, (c) => { c.moveTo(CX - 70, 62); c.quadraticCurveTo(CX, 52, CX + 72, 62); }, rgba('#2a2008', 0.3), 6, 4);
  });
  // the paste: pale and waxy, a soft sheen, its eyes
  piece(g, clog, box, { ...DMAT.dough, name: 'Cheese', shadowTint: '#7a4a08', specA: 0.25 }, paste, { shadow: 0, size: 22, texA: 0.25 });
  within(g, clog, () => {
    blotches(g, box, '#c88a1a', 0.18, 12, 0.6, 0.3, 931);
    blotches(g, box, '#fff4c0', 0.16, 8, 0.66, 0.2, 933);
    for (const [x, y, rr] of HOLES) paintHole(g, x, y, rr, paste);
    // tiny crystals in the paste, catching the light
    for (let i = 0; i < 40; i++) {
      const x = CX - 90 + r() * 180;
      const y = 100 + r() * 100;
      g.fillStyle = rgba('#fffbe8', 0.5 + r() * 0.4);
      g.fillRect(x, y, 1.4, 1.4);
    }
    // the rind: sticky, washed orange, wrapping the sole and the toe, a crusty edge where it meets the paste
    const rindPath: PathFn = (c) => {
      c.beginPath();
      c.moveTo(CX - 120, rindTop(CX - 120));
      for (let x = CX - 116; x <= CX + 120; x += 6) c.lineTo(x, rindTop(x) + Math.sin(x * 0.4) * 1.6);
      c.lineTo(CX + 120, 300);
      c.lineTo(CX - 120, 300);
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(1, -3); rindPath(c); c.restore(); }, rgba('#5a2a04', 0.45), 4);
    piece(g, rindPath, { x: CX - 120, y: 180, w: 240, h: 80 }, DMAT.gloss, rind, { shadow: 0, size: 10, texA: 0.12 });
    within(g, rindPath, () => {
      texture(g, 'pores', { x: CX - 120, y: 180, w: 240, h: 80 }, 0.35, 0.9);
      blotches(g, { x: CX - 120, y: 180, w: 240, h: 80 }, '#8a3a08', 0.35, 6, 0.6, 0.3, 935);
      blotches(g, { x: CX - 120, y: 180, w: 240, h: 80 }, '#ffb060', 0.25, 4, 0.7, 0.2, 937);
      // the rind's wet sheen along its curve
      spec(g, CX - 40, CLOG_TOE - 14, 40, 6, 0.4, -0.05, '#fff0d0');
    });
    // the mould creeping up from the rind: blue-green spots with a white fuzz round them, thickest by the rind
    for (let i = 0; i < 26; i++) {
      const x = CX - 100 + r() * 200;
      const y = rindTop(x) - 4 - Math.pow(r(), 1.8) * 70;
      const rr = 2 + r() * 5;
      const fz = g.createRadialGradient(x, y, 0, x, y, rr * 2.4);
      fz.addColorStop(0, rgba('#f4fbf6', 0.55));
      fz.addColorStop(1, rgba('#f4fbf6', 0));
      g.fillStyle = fz;
      g.fillRect(x - rr * 2.5, y - rr * 2.5, rr * 5, rr * 5);
      // a ragged patch: a few overlapping soft specks, teal at heart
      for (let k = 0; k < 5; k++) {
        const px = x + (r() - 0.5) * rr * 1.6;
        const py = y + (r() - 0.5) * rr * 1.2;
        const pr = rr * (0.35 + r() * 0.45);
        const mg = g.createRadialGradient(px, py, 0, px, py, pr);
        mg.addColorStop(0, rgba(k % 2 ? '#4a8a7a' : '#2e5a5a', 0.7));
        mg.addColorStop(1, rgba('#2e5a5a', 0));
        g.fillStyle = mg;
        g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
    }
    blotches(g, { x: CX - 110, y: 150, w: 220, h: 70 }, '#e8f4ee', 0.22, 4, 0.8, 0.25, 939);
    spec(g, CX - 52, 140, 24, 40, 0.2, 0.15, '#fffbe8');
  });
  // the clog's throat: a cut edge over the sock, thick, its rind showing as a thin orange line
  softStroke(g, (c) => { c.moveTo(CX - 92, 96); c.quadraticCurveTo(CX, 70, CX + 94, 96); }, rgba('#3a2004', 0.55), 8, 4);
  g.save();
  g.strokeStyle = rgba(rind, 0.9);
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(CX - 90, 93);
  g.quadraticCurveTo(CX, 68, CX + 92, 93);
  g.stroke();
  g.strokeStyle = rgba('#fff0c0', 0.6);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(CX - 88, 91);
  g.quadraticCurveTo(CX, 66, CX + 90, 91);
  g.stroke();
  g.restore();
  lightWash(g, box, 0.1, 0.32, '#1a1004');
  oneLight(sil, '#1a1004', 0.4, 18);
  sil.finish(inkOf(shade(rind, -0.3)), { openTop: -5, inner: 0.35 });
  if (!o.live) paintDrip(ctx, art);
}

registerStyle('cheeseclog', {
  contactY: 256,
  halfWidth: 110,
  rig: { from: 214, to: 232 },
  leg: { kind: 'knit', hw: 58, join: 'blend', fade: 20 },
  parts: {
    drip: { box: { x: CHEESE_DRIP[0] - 18, y: CHEESE_DRIP[1] - 6, w: 36, h: 94 }, frames: 1, pivot: CHEESE_DRIP, draw: (g, art) => paintDrip(g, art) },
  },
  draw(ctx, art, p, o) {
    drawCheese(ctx, art, p, o);
  },
});
