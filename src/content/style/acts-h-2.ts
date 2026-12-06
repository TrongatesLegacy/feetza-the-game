// Batch H, part 2: Thanfoot's army in the Doom Lab (Outrunner Claws, Chitoeri Trooper, Ebony Toe, Obsidian Brute),
// drawn front-on in the style kit like every foot: one silhouette each, one light from the top left, materials. Close
// parodies of a comic titan's army, with nothing of theirs: their own shapes, colours and kit.
// Their life in play: src/content/styleLive/act7.ts.

import type { FootArt } from '../../data/feet';
import { type StyleToe, bareParts, cleft, onToe, poseToes } from '../../art/style/anatomy';
import { LIGHT, type PathFn, type Pose, ao, crease, glint, inkOf, softFill, softStroke, spec, texture } from '../../art/style/kit';
import { Sil, lobe } from '../../art/style/sil';
import { type PartDef, registerStyle } from '../../art/style/registry';
import { blotches, clawPath, paintClaw, rivet } from '../../art/style/details';
import { type Ctx, hashStr, mix, rgba, rng, shade } from '../../art/util';
import { CX, ell, hgrad, piece, prop, rrect, vgrad, within } from './roster-kit';
import { DMAT, glowOnly, oneLight } from './acts-d-kit';
import { HMAT, type Opts, type P2, facet, lightWash, shoePath, under } from './acts-h-kit';
import { MUZZLE, TROOPER_SOLE } from '../../core/acts/act7b';

// ════════════════════════ Outrunner Claws ════════════════════════
// The titan's kennel beasts: a pale, eyeless, six-toed foot, bone-grey and hairless, its long bony toes splayed and
// each tipped with a hooked black claw. Dark chitin plates armour the instep, sinews stand out under the skin, and
// it's mottled where the skin is thinnest. In play the toes flex and twitch and the claws scrape sparks on landing.

/** Six toes, little toe first: long and bony, splayed out, the middle ones longest. */
const RUNNER_TOES: StyleToe[] = [
  { cx: CX - 86, cy: 200, rx: 17, ry: 32, rot: 0.36 },
  { cx: CX - 54, cy: 214, rx: 18, ry: 37, rot: 0.2 },
  { cx: CX - 19, cy: 221, rx: 19, ry: 39, rot: 0.07 },
  { cx: CX + 17, cy: 222, rx: 19, ry: 39, rot: -0.05 },
  { cx: CX + 53, cy: 215, rx: 19, ry: 37, rot: -0.18 },
  { cx: CX + 88, cy: 201, rx: 18, ry: 32, rot: -0.34 },
];
const RUNNER_OPTS = { ankle: 44, ball: 1.0, w: 0, cleft: 0.7 };

/** Each toe's claw: its root on the toe tip, its angle (down, splayed with the toe), length and width. */
function runnerClaws(toes: StyleToe[], curl: number): { x: number; y: number; ang: number; len: number; w: number; hook: number }[] {
  return toes.map((t, i) => {
    const [x, y] = onToe(t, Math.PI / 2);
    const side = i < 3 ? -1 : 1;
    return { x, y: y - 8, ang: Math.PI / 2 - t.rot * 1.1, len: 32 - curl * 5 + (i === 2 || i === 3 ? 4 : 0), w: 14, hook: 0.3 * -side };
  });
}

function drawRunner(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const skin = art.skin ?? '#c8cbc0';
  const claw = art.nails ?? '#2a2a2e';
  const c = Math.max(0, p.curl);
  const toes = poseToes(RUNNER_TOES, { ...p, wiggle: [...p.wiggle, p.wiggle[0] ?? 0] });
  const claws = runnerClaws(toes, c);
  const parts = [...bareParts(toes, RUNNER_OPTS), ...claws.map((k) => clawPath(k.x, k.y, k.ang, k.len, k.w, k.hook))];
  const box = { x: CX - 120, y: -8, w: 240, h: 292 };
  const sil = new Sil(ctx, parts, box);
  const g = sil.g;
  const tint = '#1a2030';
  const deep = mix(shade(skin, -0.5), tint, 0.5);
  sil.form({ base: skin, shadowTint: tint, ramp: 0.9, form: 0.6, formSize: 30, bevel: 0.35, rim: 0.55 });
  texture(g, 'pores', box, 0.3, 1.1, 'soft-light');
  // mottled where the skin is thin, and bruised blue-grey in the hollows
  blotches(g, box, '#5a6070', 0.22, 12, 0.6, 0.3, 7201, 'multiply');
  blotches(g, box, '#e8ecdc', 0.14, 8, 0.66, 0.25, 7203);
  // long sinews from the ankle to each toe, standing out under the skin
  toes.forEach((t, i) => {
    if (i === 0 || i === 5) return;
    const [tx, ty] = onToe(t, -Math.PI / 2);
    const sx = CX + (t.cx - CX) * 0.2;
    const draw = (c2: Ctx) => {
      c2.moveTo(sx, 16);
      c2.quadraticCurveTo(sx + (tx - sx) * 0.45, 100, tx, ty - 10);
    };
    softStroke(g, draw, rgba(LIGHT.key, 0.22), 6, 2.5);
    g.save();
    g.translate(4, 3);
    softStroke(g, draw, rgba(deep, 0.3), 4, 2.5);
    g.restore();
  });
  // the chitin plates over the instep: three overlapping bony shells, ridged and glossy, darker than the skin
  const r = rng(hashStr('outrunner-chitin'));
  for (let k = 0; k < 3; k++) {
    const y = 30 + k * 30;
    const hw = 34 + k * 10;
    const plate: PathFn = (cc) => {
      cc.beginPath();
      cc.moveTo(CX - hw, y + 6);
      cc.quadraticCurveTo(CX, y - 12, CX + hw, y + 6);
      cc.quadraticCurveTo(CX + hw * 0.6, y + 34, CX, y + 38);
      cc.quadraticCurveTo(CX - hw * 0.6, y + 34, CX - hw, y + 6);
      cc.closePath();
    };
    softFill(g, (cc) => { cc.save(); cc.translate(2, 4); plate(cc); cc.restore(); }, rgba('#0a0c14', 0.5), 4);
    piece(g, plate, { x: CX - hw, y: y - 12, w: hw * 2, h: 50 }, DMAT.gloss, mix(skin, '#4a5060', 0.6), { shadow: 0, size: 8, texA: 0.1 });
    within(g, plate, () => {
      for (let j = -2; j <= 2; j++) crease(g, (cc) => { cc.moveTo(CX + j * hw * 0.3, y - 2); cc.lineTo(CX + j * hw * 0.22, y + 30); }, 1.1, '#0a0c14', 0.45, 0.3);
      spec(g, CX - hw * 0.4, y + 4, hw * 0.35, 5, 0.55, -0.15);
    });
    if (r() < 2) glint(g, CX - hw * 0.5, y + 2, 1.8, 0.8);
  }
  // the toes: each a long bony volume, knuckles standing out
  const clefts = toes.slice(0, -1).map((t, i) => cleft(t, toes[i + 1]));
  toes.forEach((t, i) => {
    const xl = i > 0 ? clefts[i - 1][0] : -1000;
    const xr = i < clefts.length ? clefts[i][0] : 1000;
    lobe(g, (c2) => {
      c2.beginPath();
      c2.ellipse(t.cx, t.cy, t.rx, t.ry, t.rot, 0, Math.PI * 2);
    }, { x: xl, y: t.cy - t.ry - 4, w: xr - xl, h: t.ry * 2 + 8 }, t.cy - t.ry * 0.8, t.cy - t.ry * 0.1, deep, 0.55, Math.max(6, t.rx * 0.45), 0.32);
    // two bony knuckles down each toe
    for (const f2 of [0.42, 0.05]) {
      const [kx, ky] = onToe(t, -Math.PI / 2);
      const y = ky + t.ry * (1 - f2) + c * 3;
      spec(g, kx - 1 + (t.cx - kx) * 0.6, y - 2, t.rx * 0.5, 3.4, 0.35, t.rot, LIGHT.key);
      crease(g, (c2) => {
        c2.moveTo(t.cx - t.rx * 0.5, y + 3);
        c2.quadraticCurveTo(t.cx, y + 6 + c * 2, t.cx + t.rx * 0.5, y + 3);
      }, 1.3, deep, 0.4, 0.25);
    }
  });
  for (const [kx, ky] of clefts) {
    softStroke(g, (c2) => { c2.moveTo(kx, ky + 2); c2.quadraticCurveTo(kx - 1, ky - 14, kx - 2, ky - 30); }, rgba(deep, 0.55), 3, 1);
  }
  // ankle knobs
  for (const [ax, ay] of [[CX - 38, 22], [CX + 40, 30]] as const) {
    ao(g, ax + 4, ay + 12, 13, 6, 0.18, 0, deep);
    spec(g, ax - 2, ay - 2, 10, 7, 0.22, -0.6, LIGHT.key);
  }
  // the claws: black, hooked, glossy
  for (const k of claws) paintClaw(g, k.x, k.y, k.ang, k.len, k.w, k.hook, shade(claw, 0.35), '#050508');
  lightWash(g, box, 0.1, 0.3, '#060a14');
  oneLight(sil, '#060a14', 0.4, 18);
  sil.finish(inkOf(shade(skin, -0.45)), { openTop: -6.5, inner: 0.35 });
}

registerStyle('outrunner', {
  contactY: 260,
  halfWidth: 104,
  rig: { from: 150, to: 172 },
  leg: { kind: 'skin', hw: 46, join: 'blend', fade: 24 },
  draw(ctx, art, p, o) {
    drawRunner(ctx, art, p, o);
  },
});

// ════════════════════════ Chitoeri Trooper ════════════════════════
// The titan's foot soldier: a boot of segmented alien armour in a dull bronze-grey alloy, its plates overlapping like
// a beetle's, a raised spine running down its front and an angular cap of tarnished gold over the toes; thin cyan seams
// glow between the plates (its emissive layer). Its energy blaster hangs down its far side on two straps, a long
// ridged barrel with a forked muzzle (MUZZLE: the bolt starts there) and a glowing cell. In play the seams and the cell
// pulse, and the muzzle builds a glow as it charges (the view's).

const TROOP_TOE = 250;
const troopBody = (flex: number) => shoePath(58, 104, 160, TROOP_TOE, flex, -6);
/** The plates' lower edges, top to bottom (the seams glow between them). */
const PLATE_Y = [34, 68, 102, 136];
/** The blaster: its stock end, its muzzle (the core's MUZZLE), its half width. */
const GUN = { top: [CX + 84, 4] as P2, muzzle: [MUZZLE[0], MUZZLE[1]] as P2, hw: 14 };

const gunPath: PathFn = (c) => {
  const [x0, y0] = GUN.top;
  const [x1, y1] = GUN.muzzle;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const L = Math.hypot(x1 - x0, y1 - y0);
  c.save();
  c.translate(x0, y0);
  c.rotate(a);
  c.beginPath();
  // the stock, the receiver with its cell, the long barrel, the forked muzzle
  c.moveTo(-6, -GUN.hw);
  c.lineTo(L * 0.42, -GUN.hw - 4);
  c.lineTo(L * 0.5, -GUN.hw + 2);
  c.lineTo(L - 6, -GUN.hw + 4);
  c.lineTo(L + 6, -GUN.hw - 2);
  c.lineTo(L + 2, 0);
  c.lineTo(L + 6, GUN.hw + 2);
  c.lineTo(L - 6, GUN.hw - 4);
  c.lineTo(L * 0.5, GUN.hw - 2);
  c.lineTo(L * 0.42, GUN.hw + 6);
  c.lineTo(-6, GUN.hw);
  c.closePath();
  c.restore();
};
/** The gun's energy cell, in its local frame along the barrel. */
const gunCell = (): { x: number; y: number; a: number } => {
  const [x0, y0] = GUN.top;
  const [x1, y1] = GUN.muzzle;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const k = 0.28;
  return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, a };
};

function paintGun(g: Ctx, glowOnlyPass: boolean): void {
  const [x0, y0] = GUN.top;
  const [x1, y1] = GUN.muzzle;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const L = Math.hypot(x1 - x0, y1 - y0);
  const cell = gunCell();
  if (glowOnlyPass) {
    const cg = g.createRadialGradient(cell.x, cell.y, 1, cell.x, cell.y, 16);
    cg.addColorStop(0, rgba('#e8ffff', 1));
    cg.addColorStop(0.5, rgba('#4ad8ff', 0.8));
    cg.addColorStop(1, rgba('#4ad8ff', 0));
    g.fillStyle = cg;
    g.fillRect(cell.x - 18, cell.y - 18, 36, 36);
    const mg = g.createRadialGradient(x1, y1, 1, x1, y1, 10);
    mg.addColorStop(0, rgba('#bff6ff', 0.8));
    mg.addColorStop(1, rgba('#4ad8ff', 0));
    g.fillStyle = mg;
    g.fillRect(x1 - 12, y1 - 12, 24, 24);
    return;
  }
  const box = { x: Math.min(x0, x1) - 20, y: y0 - 20, w: Math.abs(x1 - x0) + 40, h: y1 - y0 + 40 };
  piece(g, gunPath, box, 'iron', '#3a3a40', { shadow: 0.6, size: 6 });
  within(g, gunPath, () => {
    g.save();
    g.translate(x0, y0);
    g.rotate(a);
    // ridges down the barrel, a bronze band at the receiver
    for (let t = L * 0.52; t < L - 8; t += 7) {
      g.fillStyle = rgba('#0a0a10', 0.5);
      g.fillRect(t, -GUN.hw + 4, 2.4, GUN.hw * 2 - 8);
      g.fillStyle = rgba('#9aa0b0', 0.35);
      g.fillRect(t - 1.2, -GUN.hw + 4, 1.2, GUN.hw * 2 - 8);
    }
    g.fillStyle = hgrad(g, 0, 10, [[0, '#d8b870'], [1, '#6a5020']]);
    g.fillRect(L * 0.4, -GUN.hw - 6, 10, GUN.hw * 2 + 12);
    g.restore();
    spec(g, (x0 + x1) / 2 - 6, (y0 + y1) / 2 - 4, 4, 30, 0.35, a - Math.PI / 2);
  });
  // the cell: a glass capsule of cyan light in a bronze cradle
  const capsule = ell(cell.x, cell.y, 7.5, 12, cell.a - Math.PI / 2);
  piece(g, capsule, { x: cell.x - 8, y: cell.y - 12, w: 16, h: 24 }, 'glass', '#7ae8ff', { shadow: 0.4, size: 3 });
  within(g, capsule, () => {
    const cg = g.createRadialGradient(cell.x, cell.y, 1, cell.x, cell.y, 11);
    cg.addColorStop(0, '#f0ffff');
    cg.addColorStop(0.6, rgba('#4ad8ff', 0.7));
    cg.addColorStop(1, rgba('#1a6a9a', 0.6));
    g.fillStyle = cg;
    g.fillRect(cell.x - 12, cell.y - 12, 24, 24);
  });
  glint(g, cell.x - 3, cell.y - 5, 1.6, 0.9);
  // the two straps that hold it to the boot
  for (const k of [0.16, 0.62]) {
    const sx = x0 + (x1 - x0) * k;
    const sy = y0 + (y1 - y0) * k;
    const strap = rrect(sx - 22, sy - 4, 26, 8, 3);
    piece(g, strap, { x: sx - 22, y: sy - 4, w: 26, h: 8 }, 'leather', '#3a2a1a', { shadow: 0.5, size: 2 });
    rivet(g, sx - 18, sy, 2, '#c8a860');
  }
}

/** The cyan seams between the plates (and down the spine's sides), as lines to stroke. */
function troopSeams(c: Ctx): void {
  for (const y of PLATE_Y) {
    c.moveTo(CX - 100, y + 18);
    c.quadraticCurveTo(CX - 50, y - 6, CX - 14, y - 4);
    c.moveTo(CX + 14, y - 4);
    c.quadraticCurveTo(CX + 50, y - 6, CX + 100, y + 18);
  }
}

function drawTrooper(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.heat) return;
  const alloy = art.primary ?? '#6a6458';
  const glow = art.secondary ?? '#4ad8ff';
  const gold = art.legAccent ?? '#e0a828';
  const flex = Math.max(0, p.curl);
  const body = troopBody(flex);
  const sole = under(body, 16, 1.02);
  const box = { x: CX - 130, y: -10, w: 270, h: 292 };
  if (o.emissive) {
    glowOnly(ctx, [sole, body, gunPath], box, (g) => {
      g.save();
      g.lineCap = 'round';
      softStroke(g, troopSeams, rgba(glow, 0.55), 7, 4);
      g.strokeStyle = rgba('#c8f8ff', 0.95);
      g.lineWidth = 1.8;
      g.beginPath();
      troopSeams(g);
      g.stroke();
      g.restore();
      paintGun(g, true);
    });
    return;
  }
  const sil = new Sil(ctx, [sole, body], box);
  const g = sil.g;
  // the sole: dark iron, deep cleats
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 190, 270, [[0, '#3a3836'], [1, '#0c0a0a']]);
    g.fillRect(box.x, 180, box.w, 100);
    texture(g, 'cast', box, 0.35, 1.2);
    for (let x = CX - 96; x < CX + 100; x += 16) {
      const yb = TROOP_TOE - flex * 6 + 16 - Math.pow((x - CX) / 104, 2) * 28;
      g.fillStyle = rgba('#000000', 0.6);
      g.fillRect(x + 10, yb - 12, 5, 13);
    }
  });
  // the alloy shell, dull and scuffed
  piece(g, body, box, HMAT.alloy, alloy, { shadow: 0, size: 24, texA: 0.2 });
  within(g, body, () => {
    blotches(g, box, '#1a140a', 0.3, 14, 0.58, 0.25, 7205);
    blotches(g, box, '#a89a80', 0.12, 6, 0.7, 0.2, 7207);
    // the plates, each overlapping the one below: a lit lip, a dark gap where the seam glows
    for (const y of PLATE_Y) {
      const lip = (c: Ctx) => {
        c.moveTo(CX - 104, y + 18);
        c.quadraticCurveTo(CX - 50, y - 6, CX, y - 6);
        c.quadraticCurveTo(CX + 50, y - 6, CX + 104, y + 18);
      };
      g.save();
      g.translate(0, 4);
      softStroke(g, lip, rgba('#0a0806', 0.7), 6, 2.5);
      g.restore();
      softStroke(g, lip, rgba('#0a1418', 0.95), 3, 0.5);
      g.save();
      g.translate(0, -2.5);
      softStroke(g, lip, rgba('#e8dcc0', 0.45), 2, 1);
      g.restore();
      // rivets along each plate's edge
      for (const s of [-1, 1]) for (const dx of [40, 72]) rivet(g, CX + s * dx, y - 10 + (dx > 50 ? 6 : 0), 2.4, '#b8b0a0');
    }
    // the cyan seams, dim on the still art (the glow layer lights them in play)
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = rgba(glow, 0.75);
    g.lineWidth = 1.6;
    g.beginPath();
    troopSeams(g);
    g.stroke();
    g.restore();
    // the spine: a raised ridge of brighter metal down the front, bevelled
    const spine: PathFn = (c) => {
      c.beginPath();
      c.moveTo(CX - 10, -6);
      c.lineTo(CX + 10, -6);
      c.lineTo(CX + 14, 150);
      c.lineTo(CX, 170);
      c.lineTo(CX - 14, 150);
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(3, 3); spine(c); c.restore(); }, rgba('#0a0806', 0.55), 4);
    piece(g, spine, { x: CX - 14, y: -6, w: 28, h: 176 }, 'chrome', '#a8a290', { shadow: 0, size: 5 });
    within(g, spine, () => {
      g.fillStyle = hgrad(g, CX - 14, CX + 14, [[0, rgba(LIGHT.key, 0.4)], [0.5, rgba(LIGHT.key, 0)], [0.52, rgba('#000000', 0.25)], [1, rgba('#000000', 0.45)]]);
      g.fillRect(CX - 14, -6, 28, 176);
      for (const y of PLATE_Y) {
        g.fillStyle = rgba('#0a0806', 0.6);
        g.fillRect(CX - 14, y - 6, 28, 2.4);
      }
    });
    // the angular gold cap over the toes: three facets
    const b = TROOP_TOE - flex * 6;
    const capL: P2[] = [[CX - 104, 178], [CX - 4, 160], [CX - 4, b + 2], [CX - 70, b - 6], [CX - 102, 220]];
    const capR: P2[] = [[CX + 4, 160], [CX + 104, 178], [CX + 104, 220], [CX + 70, b - 6], [CX + 4, b + 2]];
    const capPath: PathFn = (c) => {
      c.beginPath();
      [...capL.slice(0, 2), [CX + 4, 160] as P2, ...capR.slice(1), ...capL.slice(2)].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    softFill(g, (c) => { c.save(); c.translate(2, -3); capPath(c); c.restore(); }, rgba('#0a0806', 0.5), 4);
    piece(g, capPath, { x: CX - 104, y: 160, w: 208, h: 100 }, 'gold', gold, { shadow: 0, size: 14, texA: 0.08 });
    within(g, capPath, () => {
      // its facets: the near one catching the light, the far one in shade, a bright ridge down the middle
      facet(g, capL, rgba('#fff0c0', 0.18), 0.9, 0.3);
      facet(g, capR, rgba('#1a1004', 0.32), 0.5, 0.3);
      facet(g, [[CX - 4, 160], [CX + 4, 160], [CX + 4, b + 2], [CX - 4, b + 2]], rgba('#fff4d0', 0.45), 0.8, 0.2);
      blotches(g, { x: CX - 104, y: 160, w: 208, h: 100 }, '#3a2a0a', 0.22, 6, 0.66, 0.25, 7209);
      // ridges cut across the cap
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
        const y = 196 + k * 22;
        crease(g, (c) => { c.moveTo(CX + s * 14, y + 4); c.lineTo(CX + s * (86 - k * 12), y - 8 + k * 4); }, 1.8, '#4a3008', 0.35, 0.6);
      }
      spec(g, CX - 54, 184, 30, 6, 0.75, -0.2, '#fff4d0');
      spec(g, CX - 30, 222, 12, 4, 0.6, -0.3, '#ffffff');
    });
    spec(g, CX - 64, 80, 12, 44, 0.25, 0.15);
  });
  lightWash(g, box, 0.12, 0.38, '#06080a');
  oneLight(sil, '#06080a', 0.42, 20);
  sil.finish(inkOf(shade(alloy, -0.45)), { openTop: -5, inner: 0.35 });
  // the blaster on its straps, over the far side
  prop(ctx, [gunPath], { x: GUN.top[0] - 24, y: GUN.top[1] - 24, w: GUN.muzzle[0] - GUN.top[0] + 50, h: GUN.muzzle[1] - GUN.top[1] + 50 }, (pg) => paintGun(pg, false), inkOf('#1a1a20'), { w: 3 });
}

registerStyle('chitoeri', {
  contactY: TROOPER_SOLE,
  halfWidth: 106,
  rig: { from: 186, to: 204 },
  leg: { kind: 'plate', hw: 58, join: 'into', color: '#4a463e', accent: '#e0a828' },
  draw(ctx, art, p, o) {
    drawTrooper(ctx, art, p, o);
  },
});

// ════════════════════════ Ebony Toe ════════════════════════
// The titan's herald: a long, narrow slipper of silver-grey satin, its pointed toe peeking out from under the hem of a
// heavy charcoal robe that falls in deep folds, trimmed with a band of tarnished silver. A violet stone pins the robe at
// its front and the slipper's point glows with the same light (its emissive layer). In play bits of the lab (bolts,
// shards of glass, a nut) drift round it in its mind's grip.

const EBON_TOE = 252;
/** The robe: narrow at the top, falling to a wide hem with three soft points. */
const robePath = (sway: number): PathFn => (c) => {
  c.beginPath();
  c.moveTo(CX - 54, -6);
  c.bezierCurveTo(CX - 62, 60, CX - 96, 110, CX - 106, 168);
  c.quadraticCurveTo(CX - 76, 178 + sway, CX - 50, 170);
  c.quadraticCurveTo(CX - 24, 184 + sway, CX, 174);
  c.quadraticCurveTo(CX + 26, 186 - sway, CX + 54, 170);
  c.quadraticCurveTo(CX + 80, 180 - sway, CX + 108, 166);
  c.bezierCurveTo(CX + 98, 110, CX + 64, 60, CX + 54, -6);
  c.closePath();
};
/** The slipper's pointed toe under the hem. */
const ebonSlipper = (flex: number): PathFn => (c) => {
  const b = EBON_TOE - flex * 6;
  c.beginPath();
  c.moveTo(CX - 84, 150);
  c.bezierCurveTo(CX - 88, 196, CX - 50, b - 14, CX - 8, b - 2);
  c.quadraticCurveTo(CX, b + 2, CX + 8, b - 2);
  c.bezierCurveTo(CX + 50, b - 14, CX + 90, 196, CX + 86, 150);
  c.closePath();
};
/** The robe's brooch (a violet stone) and the toe's point, for the glow. */
export const EBON_STONE: P2 = [CX - 4, 62];

function ebonGlow(g: Ctx, flex: number): void {
  const [sx, sy] = EBON_STONE;
  const sg = g.createRadialGradient(sx, sy, 1, sx, sy, 26);
  sg.addColorStop(0, rgba('#f0e0ff', 1));
  sg.addColorStop(0.4, rgba('#a07aff', 0.7));
  sg.addColorStop(1, rgba('#a07aff', 0));
  g.fillStyle = sg;
  g.fillRect(sx - 28, sy - 28, 56, 56);
  const tx = CX;
  const ty = EBON_TOE - flex * 6 - 12;
  const tg = g.createRadialGradient(tx, ty, 1, tx, ty, 34);
  tg.addColorStop(0, rgba('#e8d8ff', 0.9));
  tg.addColorStop(0.45, rgba('#8a6ad8', 0.45));
  tg.addColorStop(1, rgba('#8a6ad8', 0));
  g.fillStyle = tg;
  g.fillRect(tx - 36, ty - 36, 72, 72);
}

function drawEbony(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.heat) return;
  const robe = art.primary ?? '#3a3a44';
  const satin = art.secondary ?? '#c8ccd8';
  const violet = art.legAccent ?? '#8a6ad8';
  const flex = Math.max(0, p.curl);
  const robeP = robePath(0);
  const slip = ebonSlipper(flex);
  const box = { x: CX - 124, y: -10, w: 248, h: 286 };
  if (o.emissive) {
    glowOnly(ctx, [slip, robeP], box, (g) => ebonGlow(g, flex));
    return;
  }
  const sil = new Sil(ctx, [slip, robeP], box);
  const g = sil.g;
  // the satin slipper: cool silver-grey, a long sheen down its point
  piece(g, slip, box, HMAT.satin, satin, { shadow: 0, size: 18 });
  within(g, slip, () => {
    // its pleats, gathered into the point
    for (const dx of [-44, -22, 0, 22, 44]) {
      crease(g, (c) => { c.moveTo(CX + dx * 1.3, 170); c.quadraticCurveTo(CX + dx * 0.7, 210, CX + dx * 0.12, EBON_TOE - flex * 6 - 6); }, 1.6, '#2a2a40', 0.35, 0.5);
    }
    spec(g, CX - 32, 206 - flex * 4, 8, 26, 0.7, 0.5, '#f4f6ff');
    spec(g, CX + 40, 196, 5, 16, 0.25, -0.4, '#d8dcff');
    // a thread of violet silk round its edge
    softStroke(g, (c) => { c.moveTo(CX - 82, 168); c.bezierCurveTo(CX - 80, 204, CX - 46, EBON_TOE - 18, CX, EBON_TOE - flex * 6 - 4); c.bezierCurveTo(CX + 46, EBON_TOE - 18, CX + 82, 204, CX + 84, 168); }, rgba(violet, 0.6), 1.6, 0.6);
  });
  // the robe: heavy charcoal wool, falling in deep folds from the shoulders of the foot
  softFill(g, (c) => { c.save(); c.translate(0, 8); robeP(c); c.restore(); }, rgba('#0a0a14', 0.6), 8);
  piece(g, robeP, box, 'knit', robe, { shadow: 0, size: 26, texA: 0.25 });
  within(g, robeP, () => {
    texture(g, 'canvas', box, 0.2, 0.8, 'soft-light');
    // the folds: long dark troughs with a lit ridge beside each
    for (const [x0, x1, a] of [[-30, -70, 0.55], [-8, -24, 0.45], [16, 28, 0.5], [36, 76, 0.55]] as const) {
      crease(g, (c) => { c.moveTo(CX + x0 * 0.6, 4); c.bezierCurveTo(CX + x0, 60, CX + x1 * 0.8, 120, CX + x1, 180); }, 5, '#08080e', a, 0.3);
    }
    // the silver trim band round the hem, worked with a faint key pattern
    const trim = (c: Ctx) => {
      c.moveTo(CX - 104, 156);
      c.quadraticCurveTo(CX - 76, 166, CX - 50, 158);
      c.quadraticCurveTo(CX - 24, 172, CX, 162);
      c.quadraticCurveTo(CX + 26, 174, CX + 54, 158);
      c.quadraticCurveTo(CX + 80, 168, CX + 106, 154);
    };
    softStroke(g, trim, rgba('#0a0a14', 0.6), 16, 3);
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = vgrad(g, 150, 176, [[0, '#d8dce4'], [0.5, '#8a8e9a'], [1, '#4a4e5a']]);
    g.lineWidth = 11;
    g.beginPath();
    trim(g);
    g.stroke();
    g.setLineDash([3, 4]);
    g.strokeStyle = rgba('#2a2a3a', 0.6);
    g.lineWidth = 2;
    g.beginPath();
    trim(g);
    g.stroke();
    g.setLineDash([]);
    g.restore();
    // a high collar opening at the top, the dark inside showing
    ao(g, CX, 4, 52, 10, 0.5, 0, '#04040a');
  });
  // the brooch: a violet stone in a silver claw setting, pinning the robe
  const [sx, sy] = EBON_STONE;
  const setting = ell(sx, sy, 15, 17);
  piece(g, setting, { x: sx - 15, y: sy - 17, w: 30, h: 34 }, 'chrome', '#c8ccd8', { shadow: 0.7, size: 4 });
  const stone = ell(sx, sy, 10, 12);
  piece(g, stone, { x: sx - 10, y: sy - 12, w: 20, h: 24 }, 'glass', violet, { shadow: 0.3, size: 3 });
  within(g, stone, () => {
    const sg = g.createRadialGradient(sx + 2, sy + 3, 1, sx, sy, 12);
    sg.addColorStop(0, '#f0e0ff');
    sg.addColorStop(0.5, violet);
    sg.addColorStop(1, shade(violet, -0.5));
    g.fillStyle = sg;
    g.fillRect(sx - 12, sy - 12, 24, 24);
  });
  glint(g, sx - 4, sy - 6, 2, 1);
  for (const a of [0.6, 2.5, 3.8, 5.6]) rivet(g, sx + Math.cos(a) * 14, sy + Math.sin(a) * 16, 2.2, '#e8ecf4');
  lightWash(g, box, 0.1, 0.36, '#06060e');
  oneLight(sil, '#06060e', 0.42, 20);
  sil.finish(inkOf(shade(robe, -0.4)), { openTop: -5, inner: 0.35 });
}

registerStyle('ebonytoe', {
  contactY: 258,
  halfWidth: 106,
  rig: { from: 196, to: 214 },
  leg: { kind: 'wool', hw: 54, join: 'into', color: '#22222a' },
  draw(ctx, art, p, o) {
    drawEbony(ctx, art, p, o);
  },
});

// ════════════════════════ Obsidian Brute ════════════════════════
// A hulking boot of black volcanic glass, broad as two feet, its upper knapped into hard facets that throw back cold
// violet-blue reflections. Its toe is a sledgehammer's head: a squared striking face with bevelled edges across the
// whole front. A heavy iron chain is wrapped round its ankle. The glass cracks smack by smack as its armour comes off
// (the `cracks` part's five frames follow the armour left, from the brain's armor0).

const BRUTE_TOE = 258;
const bruteBody = (flex: number) => shoePath(70, 118, 150, BRUTE_TOE, flex, -6);
/** The hammer head's striking face (inner) and its bevel (outer), front-on. */
const HEAD = { x0: CX - 112, x1: CX + 112, y0: 146, inset: 16 };
const headOuter = (flex: number): PathFn => (c) => {
  const b = BRUTE_TOE - flex * 6 + 2;
  c.beginPath();
  c.moveTo(HEAD.x0 + 10, HEAD.y0);
  c.lineTo(HEAD.x1 - 10, HEAD.y0);
  c.lineTo(HEAD.x1 + 2, HEAD.y0 + 14);
  c.lineTo(HEAD.x1 + 2, b - 14);
  c.lineTo(HEAD.x1 - 10, b);
  c.lineTo(HEAD.x0 + 10, b);
  c.lineTo(HEAD.x0 - 2, b - 14);
  c.lineTo(HEAD.x0 - 2, HEAD.y0 + 14);
  c.closePath();
};
/** The cracks' paths over the hammer face, in the order they open as the armour comes off. */
const BRUTE_CRACKS: P2[][] = [
  [[CX - 50, 168], [CX - 38, 186], [CX - 46, 204], [CX - 30, 226]],
  [[CX + 60, 170], [CX + 46, 190], [CX + 58, 208], [CX + 44, 232]],
  [[CX - 2, 164], [CX + 10, 186], [CX - 4, 204], [CX + 8, 222], [CX - 2, 244]],
  [[CX - 92, 190], [CX - 74, 202], [CX - 84, 222], [CX - 70, 236]],
  [[CX + 94, 188], [CX + 78, 204], [CX + 88, 224]],
  [[CX - 38, 186], [CX - 14, 194], [CX - 4, 204]],
  [[CX + 46, 190], [CX + 22, 198], [CX + 10, 186]],
  [[CX - 46, 204], [CX - 66, 214]],
];

function paintBruteCracks(g: Ctx, n: number): void {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i < Math.min(n, BRUTE_CRACKS.length); i++) {
    const pts = BRUTE_CRACKS[i];
    const line = (dx: number, dy: number) => {
      g.beginPath();
      pts.forEach(([x, y], j) => (j ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
    };
    // glass fractures white: a bright frosted line with a dark hairline beside it
    line(0, 0);
    g.strokeStyle = rgba('#d8d0ff', 0.35);
    g.lineWidth = 5;
    g.stroke();
    line(0, 0);
    g.strokeStyle = rgba('#f4f0ff', 0.9);
    g.lineWidth = 1.6;
    g.stroke();
    line(1.2, 1.4);
    g.strokeStyle = rgba('#000000', 0.7);
    g.lineWidth = 1;
    g.stroke();
    // a chip flaked off where it starts
    const [x0, y0] = pts[0];
    g.fillStyle = rgba('#b8acf0', 0.7);
    g.beginPath();
    g.moveTo(x0 - 5, y0 - 3);
    g.lineTo(x0 + 4, y0 - 4);
    g.lineTo(x0 + 2, y0 + 4);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** The chain round the ankle: iron links, alternately face-on and edge-on. */
function paintChain(g: Ctx): void {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = CX - 70 + t * 140;
    const y = 34 + Math.sin(t * Math.PI) * 12;
    const face = i % 2 === 0;
    const link = face
      ? (c: Ctx) => {
          c.beginPath();
          c.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2);
          c.ellipse(x, y, 5.5, 3, 0, 0, Math.PI * 2);
        }
      : (c: Ctx) => {
          c.beginPath();
          c.roundRect(x - 10, y - 3, 20, 6, 3);
        };
    softFill(g, (c) => { c.save(); c.translate(1.5, 3); link(c); c.restore(); }, rgba('#000000', 0.6), 2.5);
    g.save();
    link(g);
    g.clip('evenodd');
    g.fillStyle = vgrad(g, y - 8, y + 8, [[0, '#9a9aa4'], [0.45, '#5a5a64'], [1, '#22222a']]);
    g.fillRect(x - 12, y - 9, 24, 18);
    texture(g, 'cast', { x: x - 12, y: y - 9, w: 24, h: 18 }, 0.35, 0.6);
    g.restore();
    g.strokeStyle = rgba('#08080c', 0.9);
    g.lineWidth = 1.4;
    link(g);
    g.stroke();
    if (face) glint(g, x - 5, y - 4, 1.4, 0.7);
  }
}

function drawBrute(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  if (o.emissive || o.heat) return;
  const glass = art.primary ?? '#16141c';
  const sheen = art.secondary ?? '#7a5ac8';
  const flex = Math.max(0, p.curl);
  const body = bruteBody(flex);
  const head = headOuter(flex);
  const sole = under(body, 14, 1.03);
  const box = { x: CX - 140, y: -10, w: 280, h: 296 };
  const sil = new Sil(ctx, [sole, body, head], box);
  const g = sil.g;
  // the sole: rough basalt
  within(g, sole, () => {
    g.fillStyle = vgrad(g, 190, 276, [[0, '#2a2830'], [1, '#08080c']]);
    g.fillRect(box.x, 180, box.w, 100);
    texture(g, 'stone', box, 0.45, 1.2);
  });
  // the upper: black glass knapped into facets, each lit by its angle to the light
  piece(g, body, box, HMAT.obsidian, glass, { shadow: 0, size: 26, texA: 0.05 });
  within(g, body, () => {
    const r = rng(hashStr('obsidian-facets'));
    // a loose grid of facets over the upper, jittered so it reads as knapped stone, not tiles
    const cols = 6;
    const rows = 4;
    const pts: P2[][] = [];
    for (let j = 0; j <= rows; j++) {
      const row: P2[] = [];
      for (let i = 0; i <= cols; i++) {
        const x = CX - 128 + (i / cols) * 256 + (i > 0 && i < cols ? (r() - 0.5) * 22 : 0);
        const y = -8 + (j / rows) * 160 + (j > 0 && j < rows ? (r() - 0.5) * 18 : 0);
        row.push([x, y]);
      }
      pts.push(row);
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = pts[j][i];
        const b = pts[j][i + 1];
        const c = pts[j + 1][i + 1];
        const d = pts[j + 1][i];
        // each cell split into two triangles, tilted differently
        const lit = (k: number) => {
          const v = r();
          // towards the top left the facets catch more light
          const bias = 1 - (i / cols) * 0.6 - (j / rows) * 0.4;
          return mix(shade(glass, -0.2 + v * 0.35 * bias + k * 0.05), sheen, v * 0.22 * bias);
        };
        if ((i + j) % 2) {
          facet(g, [a, b, c], lit(1), 0.16, 0.35);
          facet(g, [a, c, d], lit(0), 0.12, 0.35);
        } else {
          facet(g, [a, b, d], lit(1), 0.16, 0.35);
          facet(g, [b, c, d], lit(0), 0.12, 0.35);
        }
      }
    }
    // the glass's long cold reflections: a violet streak and a white one, across the facets
    for (const [x0, a, w, col] of [[-86, 0.55, 26, '#c8b8ff'], [-50, 0.5, 8, '#ffffff'], [30, 0.3, 16, sheen], [70, 0.2, 6, '#e8e0ff']] as const) {
      g.save();
      g.globalAlpha = a;
      g.globalCompositeOperation = 'screen';
      g.fillStyle = hgrad(g, CX + x0, CX + x0 + w, [[0, rgba(col, 0)], [0.5, rgba(col, 1)], [1, rgba(col, 0)]]);
      g.translate(CX + x0, 0);
      g.transform(1, 0, -0.35, 1, 0, 0);
      g.fillRect(0, -10, w, 170);
      g.restore();
    }
  });
  // the hammer head: a squared face of the same glass, its bevel lit along the top and left
  piece(g, head, box, HMAT.obsidian, shade(glass, 0.04), { shadow: 0.9, size: 14, texA: 0.04 });
  within(g, head, () => {
    const b = BRUTE_TOE - flex * 6 + 2;
    const i = HEAD.inset;
    // the bevel's four sides: lit top and left, dark right and bottom
    facet(g, [[HEAD.x0 + 10, HEAD.y0], [HEAD.x1 - 10, HEAD.y0], [HEAD.x1 - i, HEAD.y0 + i], [HEAD.x0 + i, HEAD.y0 + i]], mix(shade(glass, 0.8), sheen, 0.45), 0.9);
    facet(g, [[HEAD.x0 - 2, HEAD.y0 + 14], [HEAD.x0 + i, HEAD.y0 + i], [HEAD.x0 + i, b - i], [HEAD.x0 - 2, b - 14]], mix(shade(glass, 0.6), sheen, 0.4), 0.8);
    facet(g, [[HEAD.x1 + 2, HEAD.y0 + 14], [HEAD.x1 + 2, b - 14], [HEAD.x1 - i, b - i], [HEAD.x1 - i, HEAD.y0 + i]], shade(glass, -0.3), 0.3);
    facet(g, [[HEAD.x0 + 10, b], [HEAD.x1 - 10, b], [HEAD.x1 - i, b - i], [HEAD.x0 + i, b - i]], shade(glass, -0.4), 0.3);
    // the striking face: knapped flat, broad shallow facets of the same black glass (a hammer of stone, not a pane),
    // each lit by its angle, a little violet in the ones that face the light
    const fx0 = HEAD.x0 + i;
    const fx1 = HEAD.x1 - i;
    const fy0 = HEAD.y0 + i;
    const fy1 = b - i;
    const r = rng(hashStr('obsidian-face'));
    const cols = 5;
    const rows = 2;
    const grid: P2[][] = [];
    for (let j = 0; j <= rows; j++) {
      const row: P2[] = [];
      for (let k = 0; k <= cols; k++) {
        const x = fx0 + (k / cols) * (fx1 - fx0) + (k > 0 && k < cols ? (r() - 0.5) * 18 : 0);
        const y = fy0 + (j / rows) * (fy1 - fy0) + (j > 0 && j < rows ? (r() - 0.5) * 16 : 0);
        row.push([x, y]);
      }
      grid.push(row);
    }
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < cols; k++) {
        const [p00, p10, p11, p01] = [grid[j][k], grid[j][k + 1], grid[j + 1][k + 1], grid[j + 1][k]];
        const bias = 1 - (k / cols) * 0.55 - (j / rows) * 0.35;
        const tone = (n: number) => {
          const v = r();
          return mix(shade(glass, -0.15 + v * 0.3 * bias + n * 0.06), sheen, v * 0.2 * bias);
        };
        if ((j + k) % 2) {
          facet(g, [p00, p10, p11], tone(1), 0.2, 0.4);
          facet(g, [p00, p11, p01], tone(0), 0.14, 0.4);
        } else {
          facet(g, [p00, p10, p01], tone(1), 0.2, 0.4);
          facet(g, [p10, p11, p01], tone(0), 0.14, 0.4);
        }
      }
    }
    const face = rrect(fx0, fy0, fx1 - fx0, fy1 - fy0, 3);
    within(g, face, () => {
      // one cold reflection raking across the facets, and a faint violet bloom low on the face
      g.save();
      g.globalCompositeOperation = 'screen';
      g.translate(CX - 50, 0);
      g.transform(1, 0, -0.5, 1, 0, 0);
      g.fillStyle = hgrad(g, 0, 24, [[0, rgba('#ffffff', 0)], [0.5, rgba('#e8e0ff', 0.22)], [1, rgba('#ffffff', 0)]]);
      g.fillRect(0, HEAD.y0, 24, 120);
      g.restore();
      blotches(g, { x: HEAD.x0, y: HEAD.y0, w: HEAD.x1 - HEAD.x0, h: 110 }, '#5a4a8a', 0.12, 7, 0.66, 0.2, 7211, 'screen');
    });
    // the iron collar binding the head to the boot: a riveted strap across its top, under the bevel's lit edge
    const band = rrect(HEAD.x0 + 4, HEAD.y0 + i - 4, HEAD.x1 - HEAD.x0 - 8, 13, 3);
    softFill(g, (c) => { c.save(); c.translate(0, 3); band(c); c.restore(); }, rgba('#000000', 0.55), 3);
    g.fillStyle = vgrad(g, HEAD.y0 + i - 4, HEAD.y0 + i + 9, [[0, '#8a8a96'], [0.4, '#4a4a54'], [1, '#18181e']]);
    band(g);
    g.fill();
    texture(g, 'cast', { x: HEAD.x0, y: HEAD.y0 + i - 4, w: HEAD.x1 - HEAD.x0, h: 13 }, 0.35, 0.6);
    g.strokeStyle = rgba('#08080c', 0.9);
    g.lineWidth = 1.4;
    band(g);
    g.stroke();
    for (let k = 0; k < 6; k++) rivet(g, HEAD.x0 + 22 + k * ((HEAD.x1 - HEAD.x0 - 44) / 5), HEAD.y0 + i + 2.5, 3.2, '#9a9aa6');
    glint(g, HEAD.x0 + 22, HEAD.y0 + 6, 2.6, 1);
  });
  // the chain round the ankle
  paintChain(g);
  lightWash(g, box, 0.1, 0.32, '#04040a');
  oneLight(sil, '#04040a', 0.44, 22);
  sil.finish(inkOf(mix(glass, sheen, 0.15)), { openTop: -5, inner: 0.35 });
  if (!o.live) paintBruteCracks(ctx, 0);
}

const bruteCracks: PartDef = {
  box: { x: CX - 112, y: 150, w: 224, h: 110 },
  frames: 5,
  draw: (g, _art, i) => paintBruteCracks(g, [0, 2, 4, 6, 8][i]),
};

registerStyle('obsidian', {
  contactY: 270,
  halfWidth: 118,
  // a hammer-headed boot of glass hardly flexes: only the very bottom of the face moves
  rig: { from: 238, to: 252 },
  leg: { kind: 'basalt', hw: 70, join: 'into', color: '#1e1c24' },
  parts: { cracks: bruteCracks },
  draw(ctx, art, p, o) {
    drawBrute(ctx, art, p, o);
  },
});
