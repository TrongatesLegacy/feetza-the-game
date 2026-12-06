// Batch I, part 2: Act 9's crew extras (Petrified Feet, Shade Slippers), drawn front-on in the style kit like every
// foot: one silhouette each, one light from the top left, materials. Their life in play: src/content/styleLive/extras.ts.

import type { FootArt } from '../../data/feet';
import { type StyleToe, bareParts, cleft, onToe, poseToes, restToes } from '../../art/style/anatomy';
import { type PathFn, type Pose, crease, glint, inkOf, softFill, softStroke, spec, texture } from '../../art/style/kit';
import { Sil, lobe } from '../../art/style/sil';
import { registerStyle } from '../../art/style/registry';
import { registerLegKind, wrapTile } from '../../art/style/legs';
import { blotches } from '../../art/style/details';
import { type Ctx, hashStr, mix, rgba, rng, shade } from '../../art/util';
import { CX, ell, hgrad, piece, vgrad, within } from './roster-kit';
import { LX, LY, glowOnly, oneLight } from './acts-d-kit';
import { lightWash } from './acts-h-kit';
import { type Opts, type P2, marbleVeins } from './acts-i-kit';
import type { Material } from '../../art/style/materials';

const M = (m: Material) => m;
/** Polished marble: pale, cool in its shadows, a hard bright polish. */
const MARBLE = M({ name: 'Marble', base: '#e8e4dc', shadowTint: '#3a4258', ramp: 0.75, form: 0.5, bevel: 0.45, rim: 0.6, tex: 'stone', texA: 0.12, texScale: 0.8, specA: 0.75, specSize: 0.12 });

// ════════════════════════ Petrified Feet ════════════════════════
// A hero who met Medusa's eye: a bare foot turned to polished white marble, grey veins wandering through it, the
// sandal it died in turned to stone with it (a strap across the toes, two crossing the instep, one round the ankle,
// their buckle a lump of stone). It's old: a crack runs up from the toes, the little toe is chipped, and lichen has
// crept into the hollows. The polish is mirror-bright (the glossy trait: the first smack slips off it). In play grit
// trickles from the crack, a glint runs over the polish, and it lands with a puff of stone dust.

const PET_OPTS = { ankle: 50, ball: 1.02, toe: 1.02 };

/** The sandal straps (stone now): over the toes, crossing the instep, round the ankle. */
const PET_STRAPS: { a: P2; c: P2; b: P2; w: number }[] = [
  { a: [CX - 92, 176], c: [CX, 196], b: [CX + 102, 168], w: 13 },
  { a: [CX - 78, 132], c: [CX + 6, 86], b: [CX + 52, 34], w: 12 },
  { a: [CX + 90, 128], c: [CX + 2, 92], b: [CX - 46, 34], w: 12 },
  { a: [CX - 54, 26], c: [CX, 40], b: [CX + 56, 24], w: 14 },
];
/** The crack up from the toes (and where grit trickles from it in play). */
export const PET_CRACK: P2[] = [[CX + 30, 222], [CX + 24, 200], [CX + 34, 182], [CX + 22, 160], [CX + 30, 140], [CX + 18, 118]];

const strapDraw = (s: (typeof PET_STRAPS)[number]) => (c: Ctx) => {
  c.moveTo(s.a[0], s.a[1]);
  c.quadraticCurveTo(s.c[0], s.c[1], s.b[0], s.b[1]);
};

function paintPetrified(g: Ctx, sil: Sil, toes: StyleToe[], art: FootArt, box: { x: number; y: number; w: number; h: number }): void {
  const stone = art.skin ?? '#e8e4dc';
  const lichen = art.secondary ?? '#7a8a6a';
  const vein = '#7a7e8a';
  const deep = mix(shade(stone, -0.45), '#2a3448', 0.4);
  sil.form({ base: stone, shadowTint: MARBLE.shadowTint, ramp: 0.55, form: 0.32, formSize: 24, bevel: 0.45, rim: 0.6 });
  texture(g, 'stone', box, 0.14, 0.8, 'soft-light');
  const r = rng(hashStr('petrified'));
  // the veins wandering through the stone
  marbleVeins(g, box, r, vein, 8, 1.5);
  // the toes: each a polished lobe, a carved nail
  const clefts = toes.slice(0, -1).map((t, i) => cleft(t, toes[i + 1]));
  toes.forEach((t, i) => {
    const xl = i > 0 ? clefts[i - 1][0] : -1000;
    const xr = i < clefts.length ? clefts[i][0] : 1000;
    lobe(g, (c2) => { c2.beginPath(); c2.ellipse(t.cx, t.cy, t.rx, t.ry, t.rot, 0, Math.PI * 2); }, { x: xl, y: t.cy - t.ry - 4, w: xr - xl, h: t.ry * 2 + 8 }, t.cy - t.ry * 0.8, t.cy - t.ry * 0.1, deep, 0.28, Math.max(6, t.rx * 0.45), 0.45);
    // the nail, carved: a smooth plate set in a shallow groove
    const [nx, ny] = onToe(t, Math.PI / 2);
    const nail = ell(nx + (t.cx - nx) * 0.35, ny - t.ry * 0.38, t.rx * 0.55, t.ry * 0.34, t.rot);
    softStroke(g, (c) => { c.beginPath(); c.ellipse(nx + (t.cx - nx) * 0.35, ny - t.ry * 0.38, t.rx * 0.58, t.ry * 0.37, t.rot, Math.PI * 0.9, Math.PI * 2.1); }, rgba(deep, 0.45), 1.6, 0.8);
    within(g, nail, () => {
      g.fillStyle = rgba('#ffffff', 0.16);
      g.fillRect(t.cx - t.rx, t.cy - t.ry, t.rx * 2, t.ry * 2);
    });
    spec(g, nx + (t.cx - nx) * 0.35 - t.rx * 0.2, ny - t.ry * 0.46, t.rx * 0.22, t.ry * 0.1, 0.8, t.rot - 0.4);
    // the polish: a crisp streak down the toe's lit side
    spec(g, t.cx - t.rx * 0.45, t.cy - t.ry * 0.25, t.rx * 0.16, t.ry * 0.42, 0.7, t.rot + 0.1, '#ffffff');
  });
  for (const [kx, ky] of clefts) softStroke(g, (c2) => { c2.moveTo(kx, ky + 2); c2.quadraticCurveTo(kx - 1, ky - 12, kx - 2, ky - 26); }, rgba(deep, 0.5), 3, 1);
  // the little toe's chipped corner: rough grey stone where the polish broke away
  const lt = toes[0];
  const chip: PathFn = (c) => {
    c.beginPath();
    c.moveTo(lt.cx - lt.rx * 1.1, lt.cy + lt.ry * 0.05);
    c.lineTo(lt.cx - lt.rx * 0.3, lt.cy + lt.ry * 0.25);
    c.lineTo(lt.cx - lt.rx * 0.45, lt.cy + lt.ry * 0.6);
    c.lineTo(lt.cx - lt.rx * 0.1, lt.cy + lt.ry * 1.1);
    c.lineTo(lt.cx - lt.rx * 1.2, lt.cy + lt.ry * 1.1);
    c.closePath();
  };
  within(g, chip, () => {
    g.fillStyle = shade(stone, -0.28);
    g.fillRect(lt.cx - lt.rx * 1.4, lt.cy - lt.ry, lt.rx * 2.4, lt.ry * 2.4);
    texture(g, 'stone', { x: lt.cx - 30, y: lt.cy - 20, w: 60, h: 60 }, 0.6, 0.6, 'overlay');
  });
  softStroke(g, (c) => { c.moveTo(lt.cx - lt.rx * 1.1, lt.cy + lt.ry * 0.05); c.lineTo(lt.cx - lt.rx * 0.3, lt.cy + lt.ry * 0.25); c.lineTo(lt.cx - lt.rx * 0.45, lt.cy + lt.ry * 0.6); c.lineTo(lt.cx - lt.rx * 0.1, lt.cy + lt.ry * 1.1); }, rgba('#ffffff', 0.6), 1.2, 0.4);
  // the stone sandal: raised straps with a lit top edge and a shadow under, a lump of a buckle
  for (const s of PET_STRAPS) {
    softStroke(g, (c) => { c.save(); c.translate(2, 4); strapDraw(s)(c); c.restore(); }, rgba('#1a2030', 0.4), s.w + 4, 4);
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = shade(stone, -0.06);
    g.lineWidth = s.w;
    g.beginPath();
    strapDraw(s)(g);
    g.stroke();
    g.restore();
    softStroke(g, (c) => { c.save(); c.translate(-1, -s.w * 0.3); strapDraw(s)(c); c.restore(); }, rgba('#ffffff', 0.45), 2.2, 1);
    softStroke(g, (c) => { c.save(); c.translate(1, s.w * 0.35); strapDraw(s)(c); c.restore(); }, rgba(deep, 0.35), 2, 1);
    // a thong's stitching, carved
    g.save();
    g.setLineDash([4, 5]);
    g.strokeStyle = rgba(deep, 0.35);
    g.lineWidth = 1.2;
    g.beginPath();
    strapDraw(s)(g);
    g.stroke();
    g.restore();
  }
  const buckle = ell(CX + 4, 92, 13, 11);
  piece(g, buckle, { x: CX - 9, y: 81, w: 26, h: 22 }, MARBLE, shade(stone, -0.04), { shadow: 0.6, size: 6 });
  within(g, buckle, () => crease(g, (c) => { c.moveTo(CX - 4, 92); c.lineTo(CX + 12, 92); }, 2, deep, 0.5, 0.4));
  // the crack up from the toes: a dark fissure, its lit lip on the near side, a hairline branch
  const crack = (c: Ctx) => {
    c.moveTo(PET_CRACK[0][0], PET_CRACK[0][1]);
    for (const [x, y] of PET_CRACK.slice(1)) c.lineTo(x, y);
  };
  softStroke(g, crack, rgba('#1a1c24', 0.25), 6, 3);
  softStroke(g, crack, rgba('#14161c', 0.85), 1.8, 0.3);
  softStroke(g, (c) => { c.save(); c.translate(-1.5, -1); crack(c); c.restore(); }, rgba('#ffffff', 0.5), 1, 0.3);
  softStroke(g, (c) => { c.moveTo(PET_CRACK[2][0], PET_CRACK[2][1]); c.lineTo(PET_CRACK[2][0] + 16, PET_CRACK[2][1] - 4); c.lineTo(PET_CRACK[2][0] + 26, PET_CRACK[2][1] + 6); }, rgba('#14161c', 0.6), 1, 0.3);
  // lichen crept into the hollows: between the toes, round the ankle strap
  blotches(g, { x: CX - 70, y: 186, w: 150, h: 16 }, lichen, 0.5, 4, 0.66, 0.3, 9101);
  blotches(g, { x: CX - 64, y: 10, w: 60, h: 50 }, lichen, 0.7, 6, 0.52, 0.3, 9103);
  blotches(g, { x: CX + 56, y: 136, w: 48, h: 48 }, mix(lichen, '#c8b060', 0.4), 0.65, 5, 0.55, 0.3, 9105);
  // the polish: long, hard highlights along the top of each form (the glossy trait)
  spec(g, CX - 46, 70, 10, 36, 0.75, 0.25, '#ffffff');
  spec(g, CX - 30, 150, 8, 18, 0.6, 0.1, '#ffffff');
  glint(g, CX - 50, 52, 4, 0.9);
  glint(g, toes[4].cx - 8, toes[4].cy - 14, 3, 0.85);
  lightWash(g, box, 0.06, 0.18, '#101828');
  oneLight(sil, '#101828', 0.28, 20);
}

function drawPetrified(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const toes = poseToes(restToes(PET_OPTS), p);
  const box = { x: CX - 120, y: -10, w: 240, h: 290 };
  const sil = new Sil(ctx, bareParts(toes, PET_OPTS), box);
  paintPetrified(sil.g, sil, toes, art, box);
  sil.finish(inkOf('#5a6070'), { openTop: -6.5, inner: 0.35 });
}

// A marble leg: pale, veined, polished, cool in its shadows.
registerLegKind('marble', {
  tint: '#3a4258',
  sheen: 0.4,
  draw(ctx, x0, w, H, base) {
    texture(ctx, 'stone', { x: x0, y: 0, w, h: H }, 0.12, 0.8, 'soft-light');
    const r = rng(hashStr('marble-leg'));
    wrapTile(ctx, H, () => {
      for (let k = 0; k < 3; k++) {
        let x = x0 + w * (0.2 + r() * 0.6);
        let y = r() * H;
        const pts: P2[] = [[x, y]];
        for (let i = 0; i < 8; i++) {
          x += (r() - 0.5) * 14;
          y += H / 10;
          pts.push([Math.max(x0, Math.min(x0 + w, x)), y]);
        }
        ctx.strokeStyle = rgba(mix(base, '#5a5e6a', 0.7), 0.4);
        ctx.lineWidth = 1 + r();
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py);
        ctx.stroke();
      }
    });
  },
});

registerStyle('petrified', {
  contactY: 262,
  halfWidth: 104,
  rig: { from: 140, to: 162 },
  leg: { kind: 'marble', hw: 50, join: 'blend', fade: 24, color: '#dedad2' },
  draw(ctx, art, p, o) {
    drawPetrified(ctx, art, p, o);
  },
});

// ════════════════════════ Shade Slippers ════════════════════════
// The slippers of the restless dead: a soft, low slipper of grey-blue grave cloth on a thin worn sole, a rolled cuff of
// the same cloth at the top, a seam down the vamp, wound with a cord; strips of the shroud hang off it in tatters, fraying
// pale towards their ends. On its toe sits the ferryman's coin, a worn bronze obol stamped with an owl. A cold light
// glows from its seams and under its hem (its emissive layer). In play it trails smoke and cold motes, and its phase
// (the trait) fades it nearly out and back.

const SHADE_TOE = 252;
/** The slipper: a narrow cuff widening into a broad, low toe box. */
const shadeBody = (flex: number): PathFn => (c) => {
  const b = SHADE_TOE - flex * 7;
  c.beginPath();
  c.moveTo(CX - 54, -6);
  c.bezierCurveTo(CX - 58, 50, CX - 92, 110, CX - 104, 176);
  c.bezierCurveTo(CX - 110, 222, CX - 70, b - 2, CX, b);
  c.bezierCurveTo(CX + 72, b - 2, CX + 112, 222, CX + 106, 174);
  c.bezierCurveTo(CX + 94, 108, CX + 58, 50, CX + 54, -6);
  c.closePath();
};
/** Its thin sole showing along the bottom edge. */
const shadeSole = (flex: number): PathFn => (c) => {
  const b = SHADE_TOE - flex * 7;
  c.beginPath();
  c.moveTo(CX - 104, 190);
  c.bezierCurveTo(CX - 104, 232, CX - 66, b + 6, CX, b + 7);
  c.bezierCurveTo(CX + 68, b + 6, CX + 108, 232, CX + 106, 188);
  c.lineTo(CX + 100, 200);
  c.bezierCurveTo(CX + 96, 230, CX + 64, b - 4, CX, b - 3);
  c.bezierCurveTo(CX - 64, b - 4, CX - 96, 230, CX - 98, 200);
  c.closePath();
};
/** The rolled cuff round the top. */
const shadeCuff: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 58, -6);
  c.lineTo(CX + 58, -6);
  c.bezierCurveTo(CX + 64, 14, CX + 66, 26, CX + 62, 34);
  c.quadraticCurveTo(CX, 46, CX - 62, 34);
  c.bezierCurveTo(CX - 66, 26, CX - 64, 14, CX - 58, -6);
  c.closePath();
};
/** The coin on the toe (and its glint in play). */
export const SHADE_COIN: P2 = [CX + 4, 206];

/** The tatters: strips of shroud hanging from under the cuff, down past the slipper's sides, ragged at the end. */
const SHADE_TATTERS: { x: number; y: number; ang: number; len: number; w: number }[] = [
  { x: CX - 60, y: 30, ang: Math.PI / 2 + 0.18, len: 120, w: 22 },
  { x: CX + 62, y: 30, ang: Math.PI / 2 - 0.16, len: 132, w: 22 },
  { x: CX - 34, y: 36, ang: Math.PI / 2 + 0.05, len: 70, w: 16 },
];
const tatterPath = (t: (typeof SHADE_TATTERS)[number]): PathFn => (c) => {
  c.save();
  c.translate(t.x, t.y);
  c.rotate(t.ang - Math.PI / 2);
  c.beginPath();
  c.moveTo(-t.w / 2, 0);
  c.bezierCurveTo(-t.w * 0.62, t.len * 0.35, -t.w * 0.3, t.len * 0.7, -t.w * 0.42, t.len * 0.92);
  c.lineTo(-t.w * 0.22, t.len * 0.84);
  c.lineTo(-t.w * 0.08, t.len);
  c.lineTo(t.w * 0.08, t.len * 0.86);
  c.lineTo(t.w * 0.26, t.len * 0.96);
  c.lineTo(t.w * 0.34, t.len * 0.8);
  c.bezierCurveTo(t.w * 0.55, t.len * 0.5, t.w * 0.6, t.len * 0.3, t.w / 2, 0);
  c.closePath();
  c.restore();
};

function shadeGlow(g: Ctx, flex: number): void {
  // the cold light out of its seams and under its hem
  const y = SHADE_TOE - flex * 7;
  const hem = g.createLinearGradient(0, y - 60, 0, y + 6);
  hem.addColorStop(0, rgba('#9ad8ff', 0));
  hem.addColorStop(1, rgba('#c8f0ff', 0.6));
  g.fillStyle = hem;
  g.fillRect(CX - 120, y - 60, 240, 70);
  softStroke(g, (c) => { c.moveTo(CX, 44); c.bezierCurveTo(CX + 2, 110, CX - 2, 170, CX, y - 30); }, rgba('#bfeaff', 0.85), 2.6, 3);
  const [cx, cy] = SHADE_COIN;
  const cg = g.createRadialGradient(cx, cy, 2, cx, cy, 34);
  cg.addColorStop(0, rgba('#fff0c0', 0.5));
  cg.addColorStop(1, rgba('#ffd890', 0));
  g.fillStyle = cg;
  g.fillRect(cx - 36, cy - 36, 72, 72);
}

function paintCoin(g: Ctx, bronze: string): void {
  const [cx, cy] = SHADE_COIN;
  const coin = ell(cx, cy, 19, 15, -0.1);
  piece(g, coin, { x: cx - 19, y: cy - 15, w: 38, h: 30 }, 'gold', bronze, { shadow: 0.7, size: 6, texA: 0.2 });
  within(g, coin, () => {
    g.fillStyle = hgrad(g, cx - 19, cx + 19, [[0, rgba('#fff0c8', 0.35)], [0.4, rgba('#fff0c8', 0)], [1, rgba('#2a1404', 0.5)]]);
    g.fillRect(cx - 20, cy - 16, 40, 32);
    // verdigris in the worn rim
    blotches(g, { x: cx - 20, y: cy - 16, w: 40, h: 32 }, '#5aa890', 0.35, 4, 0.6, 0.3, 9301);
    // the stamp: an owl, two round eyes and a beak, worn smooth
    for (const dx of [-5, 5]) {
      softStroke(g, (c) => { c.beginPath(); c.arc(cx + dx, cy - 2, 4, 0, Math.PI * 2); }, rgba('#3a1e06', 0.55), 1.4, 0.3);
      softStroke(g, (c) => { c.beginPath(); c.arc(cx + dx - 0.6, cy - 2.6, 4, Math.PI * 1.1, Math.PI * 1.7); }, rgba('#fff4d0', 0.55), 1, 0.3);
    }
    softStroke(g, (c) => { c.moveTo(cx - 1.5, cy + 2); c.lineTo(cx, cy + 6); c.lineTo(cx + 1.5, cy + 2); }, rgba('#3a1e06', 0.5), 1.2, 0.3);
    softStroke(g, (c) => { c.beginPath(); c.ellipse(cx, cy, 15.5, 11.5, -0.1, 0, Math.PI * 2); }, rgba('#3a1e06', 0.3), 1, 0.3);
  });
  glint(g, cx - 9, cy - 7, 2.6, 0.9);
}

/** Paint grave cloth inside a path: a matte weave, soft folds, darker in its hollows. */
function graveCloth(g: Ctx, path: PathFn, box: { x: number; y: number; w: number; h: number }, base: string, seed: number): void {
  piece(g, path, box, 'canvas', base, { shadow: 0, size: 18, texA: 0.28, spec: false });
  within(g, path, () => {
    texture(g, 'canvas', box, 0.25, 0.8, 'soft-light');
    blotches(g, box, '#04060c', 0.25, 10, 0.7, 0.4, seed, 'multiply');
  });
}

function drawShade(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.heat) return;
  const cloth = art.primary ?? '#5a6478';
  const pale = art.skin ?? '#9aa8b8';
  const bronze = art.secondary ?? '#c9a24a';
  const flex = Math.max(0, p.curl);
  const body = shadeBody(flex);
  const sole = shadeSole(flex);
  const tatters = SHADE_TATTERS.map(tatterPath);
  const box = { x: CX - 130, y: -10, w: 260, h: 290 };
  if (o.emissive) {
    glowOnly(ctx, [sole, body, ...tatters], box, (g) => shadeGlow(g, flex));
    return;
  }
  const sil = new Sil(ctx, [sole, body, shadeCuff, ...tatters], box);
  const g = sil.g;
  // the worn sole under it, dark leather gone grey
  piece(g, sole, box, 'leather', '#2a2a30', { shadow: 0, size: 6, texA: 0.3 });
  // the slipper: grave cloth, soft and matte, lit from the top left
  graveCloth(g, body, box, cloth, 9311);
  within(g, body, () => {
    // soft folds where the cloth creases over the instep and gathers at the toe
    const fr = rng(hashStr('shade-folds'));
    for (let k = 0; k < 4; k++) {
      const y0 = 70 + k * 34 + fr() * 10;
      const tilt = (fr() - 0.5) * 30;
      crease(g, (c) => { c.moveTo(CX - 96, y0 + tilt); c.bezierCurveTo(CX - 40, y0 - 8 + fr() * 16, CX + 30, y0 + fr() * 16, CX + 96, y0 - tilt); }, 3 + fr() * 2, '#0a0e18', 0.25, 0.22);
    }
    for (const dx of [-46, -24, 24, 46]) crease(g, (c) => { c.moveTo(CX + dx * 1.5, 190); c.quadraticCurveTo(CX + dx * 0.9, 226, CX + dx * 0.3, SHADE_TOE - flex * 7 - 4); }, 1.4, '#0a0e18', 0.32, 0.3);
    // the seam down the vamp, whip-stitched
    softStroke(g, (c) => { c.moveTo(CX, 40); c.bezierCurveTo(CX + 2, 110, CX - 2, 170, CX, SHADE_TOE - flex * 7 - 30); }, rgba('#0a0e18', 0.45), 2.4, 0.8);
    g.save();
    g.setLineDash([3, 5]);
    g.strokeStyle = rgba('#c8d4e4', 0.5);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(CX + 3, 44);
    g.bezierCurveTo(CX + 5, 110, CX + 1, 170, CX + 3, SHADE_TOE - flex * 7 - 32);
    g.stroke();
    g.restore();
    // a cord wound round it
    const cord = (c: Ctx) => { c.moveTo(CX - 100, 156); c.quadraticCurveTo(CX, 182, CX + 100, 152); };
    softStroke(g, (c) => { c.save(); c.translate(0, 3); cord(c); c.restore(); }, rgba('#000000', 0.45), 6, 2);
    softStroke(g, cord, '#3a3226', 4.5, 0.4);
    softStroke(g, (c) => { c.save(); c.translate(0, -1.2); cord(c); c.restore(); }, rgba('#b8a888', 0.5), 1.4, 0.3);
    // the matte sheen of the light on cloth: broad and soft, no highlight
    softFill(g, ell(CX - 50, 120, 30, 60, 0.3), rgba('#dce8f4', 0.16), 24);
    // cold and pale towards the hem, where its light shows through
    g.fillStyle = vgrad(g, 170, SHADE_TOE, [[0, rgba('#c8e4ff', 0)], [1, rgba('#c8e4ff', 0.26)]]);
    g.fillRect(box.x, 170, box.w, 90);
  });
  // the tatters, over its sides: thinner cloth, paler and fraying towards their ends
  SHADE_TATTERS.forEach((t, i) => {
    const tp = tatters[i];
    softFill(g, (c) => { c.save(); c.translate(2, 3); tp(c); c.restore(); }, rgba('#02030a', 0.35), 4);
    graveCloth(g, tp, { x: t.x - 40, y: t.y - 4, w: 80, h: t.len + 10 }, mix(cloth, pale, 0.25), 9320 + i);
    within(g, tp, () => {
      g.save();
      g.translate(t.x, t.y);
      g.rotate(t.ang - Math.PI / 2);
      g.fillStyle = vgrad(g, t.len * 0.35, t.len, [[0, rgba('#dce8f4', 0)], [1, rgba('#dce8f4', 0.55)]]);
      g.fillRect(-t.w, 0, t.w * 2, t.len + 4);
      for (const dx of [-0.2, 0.18]) crease(g, (c) => { c.moveTo(t.w * dx, 4); c.lineTo(t.w * dx * 0.6, t.len * 0.8); }, 1, '#1a2030', 0.3, 0.25);
      g.restore();
    });
  });
  // the rolled cuff: a thick fold of the same cloth, lit along its roll
  graveCloth(g, shadeCuff, { x: CX - 66, y: -8, w: 132, h: 56 }, mix(cloth, pale, 0.15), 9330);
  within(g, shadeCuff, () => {
    g.fillStyle = vgrad(g, -6, 40, [[0, rgba('#000000', 0.25)], [0.45, rgba('#dce8f4', 0.18)], [1, rgba('#000000', 0.3)]]);
    g.fillRect(CX - 70, -8, 140, 50);
  });
  paintCoin(g, bronze);
  lightWash(g, box, 0.08, 0.34, '#04060e');
  oneLight(sil, '#04060e', 0.38, 20);
  sil.edge(rgba('#bfe6ff', 0.3), 6, -LX * 3, -LY * 3);
  sil.finish(inkOf(shade(cloth, -0.45)), { openTop: -5, inner: 0.3 });
}

// Grave cloth wound round the leg: grey-blue bands overlapping, frayed at their edges.
registerLegKind('shroud', {
  tint: '#0a0e18',
  sheen: 0.15,
  draw(ctx, x0, w, H, base) {
    texture(ctx, 'canvas', { x: x0, y: 0, w, h: H }, 0.3, 0.9, 'soft-light');
    const n = Math.max(1, Math.round(H / 26));
    wrapTile(ctx, H, () => {
      for (let i = 0; i < n; i++) {
        const y = (i / n) * H;
        ctx.strokeStyle = rgba('#05070e', 0.4);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x0, y + 10);
        ctx.lineTo(x0 + w, y);
        ctx.stroke();
        ctx.strokeStyle = rgba(mix(base, '#dce8f4', 0.5), 0.35);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x0, y + 8);
        ctx.lineTo(x0 + w, y - 2);
        ctx.stroke();
      }
    });
  },
});

registerStyle('shade', {
  contactY: 256,
  halfWidth: 104,
  rig: { from: 186, to: 206 },
  leg: { kind: 'shroud', hw: 50, join: 'into', color: '#3a4252' },
  draw(ctx, art, p, o) {
    drawShade(ctx, art, p, o);
  },
});
