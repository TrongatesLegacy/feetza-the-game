// Mimic Whisperer's card (Legendary: full art, layered, tilting): the snake charmer (batch 5's concept gate, MW1).
// A desert city's market square at dusk: the old walls and towers a soft skyline against the afterglow, their tops
// catching the last red-gold; food stalls along the far side under strings of coloured lanterns, their smoke rising;
// near us a kilim rug on the trodden earth. Hairy Harold sits on a tasselled cushion playing a charmer's pipe held in
// his toes; before him a wicker basket. Its lid lifts back and out rises a pizza box mimic like a cobra: a neck of
// pizza boxes swaying, its head a box with its lid flung up like a hood, teeth, two yellow eyes in the dark of its
// mouth, a forked tongue flicking. Charmed, it sways to the tune, bows to him and coughs up its drop (a jewelled
// peel) into the sack of peels by his cushion; then it sinks back and the lid drops shut.
//
// Far to near: the sky (0.95), the square, the rug, the city and the stalls (0.6), the props (0.3: sacks of spice, the
// brass lantern, the tea tray, the cushion); live: the smoke and the lantern strings' glow (at the stalls' depth), the
// brass lantern's flicker, the basket and its lid, the mimic, Harold and his pipe, the notes, the peel and the sack (at
// the props' depth).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { cloud, stars } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { type Ground, groundShade } from '../../art/scene/world';
import { type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('mimicwhisperer');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The horizon (we sit low on the rug), the ground plane. */
const HZ = 272;
const G: Ground = { horizon: HZ, vx: 300, foot: H + 60, w: W * 1.2 };
/** Harold on his cushion (his sole), the basket (its middle, its rim, its base), the sack of peels. */
const HAROLD = { x: 180, y: 328, w: 132 };
const BASKET = { x: 384, rim: 270, base: 340, rx: 70, ry: 15 };
const SACK = { x: 266, y: 388, k: 0.8 };
/** The lantern on the rug (its base), the near spice sacks. */
const LAMP = { x: 500, y: 452 };
/** The afterglow's heart, low behind the walls on the left. */
const SUNX = 150;

// ——— the sky and the city ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#1c1a3e');
  g.addColorStop(0.35, '#3a2c5c');
  g.addColorStop(0.62, '#7a4468');
  g.addColorStop(0.82, '#c8605a');
  g.addColorStop(1, '#f09a5c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 4);
  // the afterglow: warm and low behind the walls on the left
  const ag = ctx.createRadialGradient(SUNX, HZ, 0, SUNX, HZ, 300);
  ag.addColorStop(0, rgba('#ffd08a', 0.75));
  ag.addColorStop(0.35, rgba('#ff9a5a', 0.35));
  ag.addColorStop(1, rgba('#ff9a5a', 0));
  ctx.fillStyle = ag;
  ctx.fillRect(0, 0, W, HZ + 4);
  // stars coming out high up, the evening star bright on the right
  stars(ctx, r, { x: 0, y: 0, w: W, h: 110 }, 70, '#f4eaff');
  glowFast(ctx, 470, 64, 10, '#fff4e0', 0.6);
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(470, 64, 1.8, 0, TAU);
  ctx.fill();
  // long bars of cloud lit from under by the set sun, violet above
  for (const [x, y, cw, ch] of [
    [120, 150, 300, 22],
    [360, 118, 260, 16],
    [60, 206, 220, 14],
    [420, 196, 240, 18],
    [250, 228, 200, 10],
  ] as [number, number, number, number][]) {
    cloud(ctx, r, x, y, cw, ch, { kind: 'stratus', lit: '#ffb07a', body: '#8a5a7a', shadow: '#4a3660', sunX: SUNX, sunY: HZ + 30, rim: 0.8, a: 0.9 });
  }
}

/** The old city across the square: a crenellated wall with towers and a gate, flat roofs and domes behind it, palms;
 *  all in the dusk's shade facing us, the tops catching the last red-gold, a few windows and lamps lit. */
function city(ctx: Ctx, r: R): void {
  const base = HZ + 8;
  const far = '#6a4660';
  const near = '#5a3a54';
  // the roofs behind the wall: flat-topped houses, a couple of domes
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, base);
  let x = 0;
  while (x < W) {
    const bw = 22 + r() * 40;
    const bh = 34 + r() * 30;
    ctx.lineTo(x, base - bh);
    ctx.lineTo(x + bw, base - bh);
    x += bw;
  }
  ctx.lineTo(W, base);
  ctx.closePath();
  ctx.fill();
  for (const [dx, dy, dr] of [
    [300, 224, 26],
    [96, 236, 16],
    [508, 232, 18],
  ] as [number, number, number][]) {
    ctx.fillStyle = far;
    ctx.beginPath();
    ctx.ellipse(dx, dy + dr * 0.4, dr, dr * 1.05, 0, Math.PI, TAU);
    ctx.lineTo(dx + dr, dy + 40);
    ctx.lineTo(dx - dr, dy + 40);
    ctx.fill();
    // its curve lit along the top on the sunset's side
    ctx.strokeStyle = rgba('#ff9a6a', 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(dx, dy + dr * 0.4, dr - 1, dr * 1.05 - 1, 0, Math.PI * 1.08, Math.PI * 1.55);
    ctx.stroke();
    ctx.fillStyle = '#e8b060';
    ctx.fillRect(dx - 0.8, dy + dr * 0.4 - dr * 1.05 - 9, 1.6, 9);
  }
  // the wall and its towers
  const wallTop = base - 30;
  const towers = [
    [34, 46, 64],
    [222, 40, 54],
    [452, 50, 70],
  ];
  const wallPath = new Path2D();
  wallPath.moveTo(0, base + 2);
  wallPath.lineTo(0, wallTop);
  let cx = 0;
  const merlon = (x0: number, x1: number, y: number) => {
    for (let mx = x0; mx < x1; mx += 12) {
      wallPath.lineTo(mx, y);
      wallPath.lineTo(mx, y - 6);
      wallPath.lineTo(Math.min(x1, mx + 6), y - 6);
      wallPath.lineTo(Math.min(x1, mx + 6), y);
    }
    wallPath.lineTo(x1, y);
  };
  for (const [tx, tw, th] of towers) {
    merlon(cx, tx - tw / 2, wallTop);
    wallPath.lineTo(tx - tw / 2, base - th);
    merlon(tx - tw / 2, tx + tw / 2, base - th);
    wallPath.lineTo(tx + tw / 2, wallTop);
    cx = tx + tw / 2;
  }
  merlon(cx, W, wallTop);
  wallPath.lineTo(W, base + 2);
  wallPath.closePath();
  ctx.fillStyle = near;
  ctx.fill(wallPath);
  ctx.save();
  ctx.clip(wallPath);
  // the mud brick's drift and courses, darker towards the foot, and the sunset's red along every top
  softly(ctx, { x: 0, y: base - 80, w: W, h: 90 }, (c) => {
    for (let i = 0; i < 60; i++) {
      c.fillStyle = rgba(r() < 0.5 ? '#7a4a5a' : '#4a3048', 0.25);
      c.beginPath();
      c.ellipse(r() * W, base - 70 + r() * 70, 20 + r() * 40, 6 + r() * 10, 0, 0, TAU);
      c.fill();
    }
  }, 0.25);
  ctx.strokeStyle = rgba('#3a2440', 0.25);
  ctx.lineWidth = 0.6;
  for (let y = base - 66; y < base; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  const fg = ctx.createLinearGradient(0, base - 30, 0, base);
  fg.addColorStop(0, rgba('#2a1830', 0));
  fg.addColorStop(1, rgba('#2a1830', 0.45));
  ctx.fillStyle = fg;
  ctx.fillRect(0, base - 30, W, 32);
  ctx.restore();
  // the last light on the tops: a red-gold line along each merlon and tower top, stronger towards the glow
  ctx.save();
  ctx.translate(0, 1.2);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, base);
  ctx.clip();
  ctx.strokeStyle = '#ff9a5a';
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.8;
  ctx.stroke(wallPath);
  ctx.restore();
  // the gate: a horseshoe arch, lamplit inside
  const gx = 330;
  ctx.fillStyle = '#2a1a2a';
  ctx.beginPath();
  ctx.moveTo(gx - 13, base);
  ctx.lineTo(gx - 13, base - 18);
  ctx.ellipse(gx, base - 18, 14, 13, 0, Math.PI * 0.95, Math.PI * 2.05);
  ctx.lineTo(gx + 13, base);
  ctx.fill();
  glowFast(ctx, gx, base - 6, 16, '#ffb050', 0.55);
  // windows and lamps: small warm squares here and there, a lamp on each tower
  for (let i = 0; i < 16; i++) {
    const wx = 10 + r() * (W - 20);
    const wy = base - 40 - r() * 30;
    ctx.fillStyle = rgba('#ffc070', 0.5 + r() * 0.4);
    ctx.fillRect(wx, wy, 2.2, 3);
  }
  for (const [tx, , th] of towers) glowFast(ctx, tx, base - th + 12, 8, '#ffb050', 0.5);
  // palms over the wall, black against the glow
  for (const [px, ph, lean] of [
    [128, 84, -0.1],
    [404, 76, 0.12],
    [540, 92, -0.05],
  ] as [number, number, number][]) palm(ctx, px, base - 10, ph, lean);
}

/** A date palm in silhouette: a curving trunk, its crown of fronds drooping. */
function palm(ctx: Ctx, x: number, y: number, h: number, lean: number): void {
  const tx = x + Math.sin(lean) * h;
  const ty = y - h;
  ctx.strokeStyle = '#2a1a2c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * h * 0.2, y - h * 0.6, tx, ty);
  ctx.stroke();
  ctx.fillStyle = '#2a1a2c';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + ((i - 4) / 4) * 1.9;
    const len = 22 + (i % 3) * 4;
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.6 + len * 0.35;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty + Math.sin(a) * len * 0.6 - 6, ex, ey);
    ctx.quadraticCurveTo(tx + Math.cos(a) * len * 0.5, ty + Math.sin(a) * len * 0.5 - 1, tx, ty + 2);
    ctx.fill();
  }
}

// ——— the square: its stalls, lanterns and the rug ———

/** The food stalls along the far side of the square: awnings striped and lit from under by their lamps, counters with
 *  their smoke's glow, the lantern strings over them. */
const STALLS: [number, number, string][] = [
  [62, 74, '#c8402a'],
  [168, 60, '#e8c060'],
  [262, 56, '#3a7a6a'],
  [470, 80, '#d8603a'],
];
/** Where the smoke rises (live): over the grills of two stalls. */
const SMOKE = [
  { x: 72, y: HZ + 12 },
  { x: 482, y: HZ + 14 },
];
function stalls(ctx: Ctx, r: R): void {
  const base = HZ + 22;
  for (const [sx, sw, col] of STALLS) {
    const top = base - 46;
    // the stall's dark body and counter
    ctx.fillStyle = '#3a2430';
    ctx.fillRect(sx - sw / 2, top + 10, sw, base - top - 10);
    // its light inside, glowing out under the awning
    glowFast(ctx, sx, base - 14, sw * 0.6, '#ffb860', 0.55);
    ctx.fillStyle = rgba('#ffc878', 0.55);
    ctx.fillRect(sx - sw / 2 + 4, base - 22, sw - 8, 8);
    // goods on the counter: little bowls and pots catching the light
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = mix('#c87a3a', '#ffe0a0', r() * 0.5);
      ctx.beginPath();
      ctx.ellipse(sx - sw / 2 + 8 + i * ((sw - 16) / 4), base - 15, 4, 2.4, 0, 0, TAU);
      ctx.fill();
    }
    // the awning: stripes, sagging, its underside lit
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx - sw / 2 - 6, top + 12);
    ctx.lineTo(sx - sw / 2 + 2, top);
    ctx.lineTo(sx + sw / 2 - 2, top);
    ctx.lineTo(sx + sw / 2 + 6, top + 12);
    for (let i = 0; i <= 8; i++) {
      const px = sx + sw / 2 + 6 - (i / 8) * (sw + 12);
      ctx.lineTo(px, top + 12 + (i % 2 ? 3 : 0));
    }
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = col;
    ctx.fillRect(sx - sw, top - 2, sw * 2, 20);
    ctx.fillStyle = rgba('#fff0d8', 0.7);
    for (let i = 0; i < 6; i++) ctx.fillRect(sx - sw / 2 + i * (sw / 5) - 3, top - 2, sw / 10, 20);
    const ug = ctx.createLinearGradient(0, top, 0, top + 14);
    ug.addColorStop(0, rgba('#2a1830', 0.25));
    ug.addColorStop(1, rgba('#ffb060', 0.3));
    ctx.fillStyle = ug;
    ctx.fillRect(sx - sw, top - 2, sw * 2, 20);
    ctx.restore();
  }
  // a string of coloured glass lanterns across the square, sagging between poles
  lanternString(ctx, -10, 196, 250, 206, 26, 9);
  lanternString(ctx, 250, 206, 570, 188, 30, 10);
  // the poles
  for (const px of [250]) {
    ctx.fillStyle = '#2a1828';
    ctx.fillRect(px - 1.5, 200, 3, base - 200);
  }
}

const LANTERN_COLS = ['#ff5a3a', '#ffc040', '#4ad0a0', '#ff8a3a', '#e05aa0', '#ffd060'];
/** The lanterns' places (worked out once: the live flicker draws their glows every frame). */
const LANTERNS: { x: number; y: number; col: string }[] = [];
function lanternString(ctx: Ctx | null, x0: number, y0: number, x1: number, y1: number, sag: number, n: number): void {
  if (ctx) {
    ctx.strokeStyle = rgba('#1a1020', 0.8);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const u = i / 30;
      ctx.lineTo(lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag);
    }
    ctx.stroke();
  }
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const x = lerp(x0, x1, u);
    const y = lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag + 5;
    const col = LANTERN_COLS[(((i + Math.round(x0)) % LANTERN_COLS.length) + LANTERN_COLS.length) % LANTERN_COLS.length];
    if (!ctx) {
      LANTERNS.push({ x, y, col });
      continue;
    }
    // a little faceted lantern: its glass glowing, a cap and a drop
    ctx.fillStyle = '#2a1a20';
    ctx.fillRect(x - 0.6, y - 6, 1.2, 3);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x + 3.5, y);
    ctx.lineTo(x, y + 5);
    ctx.lineTo(x - 3.5, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#fff8e0', 0.7);
    ctx.fillRect(x - 0.8, y - 2, 1.6, 3);
  }
}
lanternString(null, -10, 196, 250, 206, 26, 9);
lanternString(null, 250, 206, 570, 188, 30, 10);

/** The rug in the ground's own coordinates: X across, Z away (its near end short of the card's foot, so the square's
 *  earth shows under it with the sacks). */
const RUG = { x0: -820, x1: 760, z0: 900, z1: 3500 };

/** The square and the rug as one ground shader: trodden earth (dust, footprints, the lamps' pools) round a kilim in
 *  perspective (a madder field, indigo and ochre borders, rows of hooked diamonds, worn and lit by the brass lantern and
 *  the last of the sky), its fringes at both ends. */
function groundShader(): (X: number, Z: number, fw: number) => [number, number, number, number] {
  const focal = G.w * 0.9;
  // the lantern's place on the ground
  const lz = ((G.foot - G.horizon) / (LAMP.y - G.horizon)) * focal;
  const lx = (LAMP.x - G.vx) * (lz / focal);
  const gz = ((G.foot - G.horizon) / (BASKET.base - G.horizon)) * focal;
  return (X, Z, fw) => {
    const n = vnoise(X * 0.004, Z * 0.004, 3) * 0.6 + vnoise(X * 0.02, Z * 0.02, 5) * 0.4;
    // the light: the lantern's warm pool, the stalls' glow far off, the sky's violet over everything
    const ld = Math.hypot(X - lx, (Z - lz) * 0.8);
    const lamp = Math.exp(-((ld / 800) ** 2)) * 0.72 + Math.exp(-((ld / 2200) ** 2)) * 0.2;
    const gd = Math.hypot(X - 100, (Z - gz) * 0.7);
    const mid = Math.exp(-((gd / 1500) ** 2)) * 0.16;
    const far = sstep(9000, 20000, Z) * 0.35;
    const amb = 0.36;
    const wob = (vnoise(X * 0.01, 1, 7) - 0.5) * 40;
    const inRug = X > RUG.x0 && X < RUG.x1 && Z > RUG.z0 + wob && Z < RUG.z1 + wob;
    const fringe = !inRug && X > RUG.x0 + 30 && X < RUG.x1 - 30 && ((Z > RUG.z1 + wob && Z < RUG.z1 + wob + 70) || (Z < RUG.z0 + wob && Z > RUG.z0 + wob - 90));
    let cr: number;
    let cg: number;
    let cb: number;
    if (inRug || fringe) {
      let col: [number, number, number];
      if (fringe) {
        // tassels of undyed wool, knotted in bunches
        const strand = Math.sin(X * 0.35) > -0.2 ? 1 : 0.55;
        col = [200 * strand, 180 * strand, 150 * strand];
      } else {
        // the kilim's design: a border band, then the field of hooked diamonds
        const bu = Math.min(X - RUG.x0, RUG.x1 - X);
        const bv = Math.min(RUG.z1 - Z, Z - RUG.z0) * 0.75;
        const edge = Math.min(bu, bv);
        if (edge < 50) col = [44, 36, 78];
        else if (edge < 80) col = [170, 124, 58];
        else if (edge < 150) {
          // the border's running zigzag
          const along = bu < bv ? Z * 0.75 : X;
          const zz = Math.abs(((along / 70) % 2) - 1) * 70;
          const across = edge - 80;
          col = Math.abs(across - zz) < 11 ? [214, 186, 130] : [50, 40, 84];
        } else if (edge < 172) col = [170, 124, 58];
        else {
          // the field: rows of hooked diamonds on madder red
          const cx = ((((X - RUG.x0 - 172) % 300) + 300) % 300) - 150;
          const cz = ((((Z * 0.75 + 3000) % 320) + 320) % 320) - 160;
          const d = Math.abs(cx) + Math.abs(cz);
          if (d < 34) col = [226, 196, 140];
          else if (d < 62) col = [44, 36, 78];
          else if (d < 84 && Math.abs(cx) < 9) col = [44, 36, 78];
          else if (d < 104) col = [190, 112, 56];
          else col = [140, 40, 38];
          // the hooks off each diamond's corners
          if (d > 104 && d < 126 && (Math.abs(cx) < 8 || Math.abs(cz) < 8)) col = [44, 36, 78];
        }
      }
      // (calmer near us, under the card's text: the design's contrast softened towards the field's red)
      const calm = 1 - sstep(900, 1900, Z);
      col = [lerp(col[0], 128, calm * 0.4), lerp(col[1], 52, calm * 0.4), lerp(col[2], 50, calm * 0.4)];
      // its weave: a fine rib across, wear (paler in patches, the pile gone to the warp), soft fold shading
      const rib = 0.93 + (Math.sin((X * 0.9) / Math.max(1, fw * 0.3)) > 0 ? 0.035 : -0.035) * sat(2 / fw);
      const wear = vnoise(X * 0.005, Z * 0.005, 11) ** 2;
      const fold = Math.sin(Z * 0.004 + X * 0.0012) * 0.05;
      const k = (amb + lamp * 1.05 + mid) * rib * (1 + fold) * (0.88 + n * 0.22);
      cr = lerp(col[0], 150, wear * 0.45) * k;
      cg = lerp(col[1], 120, wear * 0.45) * k;
      cb = lerp(col[2], 100, wear * 0.45) * k;
    } else {
      // the square's earth: dusty ochre, trodden darker, pale dust drifts, prints
      const dust = vnoise(X * 0.0015, Z * 0.0015, 13);
      const print = vnoise(X * 0.03, Z * 0.03, 17) > 0.72 ? 0.9 : 1;
      const k = (amb + lamp + mid + far) * (0.85 + n * 0.25) * print;
      cr = (150 + dust * 30) * k;
      cg = (112 + dust * 22) * k;
      cb = (92 + dust * 16) * k;
      // the rug's shadow on the earth along its sides
      if (Z > RUG.z0 - 60 && Z < RUG.z1 && (Math.abs(X - RUG.x0) < 30 || Math.abs(X - RUG.x1) < 30)) {
        cr *= 0.8;
        cg *= 0.8;
        cb *= 0.85;
      }
    }
    // the dusk's violet in the shade, the lantern's orange in its pool
    const warm = sat(lamp * 1.2);
    cr = cr * (0.82 + warm * 0.3);
    cg = cg * (0.74 + warm * 0.16);
    cb = cb * (0.95 - warm * 0.25) + 10;
    return [Math.min(255, cr), Math.min(255, cg), Math.min(255, cb), 0];
  };
}

function ground(ctx: Ctx): void {
  groundShade(ctx, { x: 0, y: HZ, w: W, h: H - HZ }, G, { color: '#7a4a68', far: 0.7 }, groundShader());
  // the far side's haze where the stalls' smoke hangs
  const hg = ctx.createLinearGradient(0, HZ, 0, HZ + 40);
  hg.addColorStop(0, rgba('#a8607a', 0.5));
  hg.addColorStop(1, rgba('#a8607a', 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HZ, W, 40);
}

// ——— the props ———

/** A sack of spice rolled down at its mouth, a cone of spice heaped in it, a brass scoop. */
function spiceSack(ctx: Ctx, r: R, x: number, y: number, s: number, spice: string): void {
  groundShadow(ctx, x + 6 * s, y + 2, 40 * s, 9 * s, 0.6, '#1a0c14');
  // the sack's body: hessian, bulging, its mouth rolled down
  const body = new Path2D();
  body.moveTo(x - 34 * s, y);
  body.bezierCurveTo(x - 44 * s, y - 20 * s, x - 40 * s, y - 44 * s, x - 34 * s, y - 52 * s);
  body.lineTo(x + 34 * s, y - 52 * s);
  body.bezierCurveTo(x + 40 * s, y - 44 * s, x + 44 * s, y - 20 * s, x + 34 * s, y);
  body.closePath();
  const g = ctx.createLinearGradient(x + 40 * s, y - 50 * s, x - 40 * s, y);
  g.addColorStop(0, '#d8a870');
  g.addColorStop(0.5, '#a87a4a');
  g.addColorStop(1, '#5a3a2a');
  ctx.fillStyle = g;
  ctx.fill(body);
  texture(ctx, 'wool', body, { x: x - 45 * s, y: y - 56 * s, w: 90 * s, h: 58 * s }, { scale: 30 * s, alpha: 0.6 });
  ctx.strokeStyle = rgba('#2a1610', 0.7);
  ctx.lineWidth = 1.4;
  ctx.stroke(body);
  // the rolled mouth
  ctx.fillStyle = '#c8985e';
  ctx.beginPath();
  ctx.ellipse(x, y - 52 * s, 36 * s, 9 * s, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // the spice heaped in a cone, lit on its right by the lantern
  const cone = new Path2D();
  cone.moveTo(x - 32 * s, y - 52 * s);
  cone.quadraticCurveTo(x - 6 * s, y - 86 * s, x, y - 90 * s);
  cone.quadraticCurveTo(x + 6 * s, y - 86 * s, x + 32 * s, y - 52 * s);
  cone.closePath();
  const cg = ctx.createLinearGradient(x - 30 * s, 0, x + 30 * s, 0);
  cg.addColorStop(0, shade(spice, -0.35));
  cg.addColorStop(0.6, spice);
  cg.addColorStop(1, shade(spice, 0.3));
  ctx.fillStyle = cg;
  ctx.fill(cone);
  for (let i = 0; i < 120; i++) {
    const px = x - 28 * s + r() * 56 * s;
    const py = y - 54 * s - r() * 32 * s;
    if (!ctx.isPointInPath(cone, px * ctx.getTransform().a + ctx.getTransform().e, py * ctx.getTransform().d + ctx.getTransform().f)) continue;
    ctx.fillStyle = rgba(r() < 0.5 ? shade(spice, 0.4) : shade(spice, -0.4), 0.6);
    ctx.fillRect(px, py, 1, 1);
  }
  ctx.strokeStyle = rgba(shade(spice, -0.5), 0.6);
  ctx.lineWidth = 1;
  ctx.stroke(cone);
}

/** The brass lantern standing on the rug: a pierced dome on a body of coloured glass, its light through the holes. */
function brassLantern(ctx: Ctx, x: number, y: number): void {
  groundShadow(ctx, x - 14, y + 2, 26, 7, 0.55, '#1a0c14');
  const gold = (y0: number, y1: number) => {
    const g = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
    g.addColorStop(0, '#5a3a14');
    g.addColorStop(0.35, '#e8b858');
    g.addColorStop(0.55, '#fff0b0');
    g.addColorStop(1, '#7a5018');
    void y0;
    void y1;
    return g;
  };
  // the foot
  ctx.fillStyle = gold(y - 10, y);
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.lineTo(x - 12, y - 10);
  ctx.lineTo(x + 12, y - 10);
  ctx.lineTo(x + 18, y);
  ctx.closePath();
  ctx.fill();
  // the glass body (lit from inside)
  ctx.fillStyle = '#ffb048';
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 10);
  ctx.lineTo(x - 16, y - 44);
  ctx.lineTo(x + 16, y - 44);
  ctx.lineTo(x + 13, y - 10);
  ctx.closePath();
  ctx.fill();
  const bg = ctx.createRadialGradient(x, y - 26, 2, x, y - 26, 18);
  bg.addColorStop(0, '#fff4c8');
  bg.addColorStop(1, rgba('#ff8a2a', 0.3));
  ctx.fillStyle = bg;
  ctx.fill();
  // brass frame bars over the glass
  ctx.strokeStyle = '#7a5018';
  ctx.lineWidth = 2;
  for (const bx of [-14, -5, 5, 14]) {
    ctx.beginPath();
    ctx.moveTo(x + bx * 0.92, y - 10);
    ctx.lineTo(x + bx * 1.12, y - 44);
    ctx.stroke();
  }
  // the pierced dome and its finial
  ctx.fillStyle = gold(y - 70, y - 44);
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 44);
  ctx.quadraticCurveTo(x - 16, y - 64, x, y - 70);
  ctx.quadraticCurveTo(x + 16, y - 64, x + 18, y - 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe8a0';
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    ctx.beginPath();
    ctx.arc(x - Math.cos(a) * 11, y - 50 - Math.sin(a) * 7, 1.3, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3a14';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 70);
  ctx.lineTo(x, y - 82);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - 86, 4, 0, TAU);
  ctx.stroke();
}

/** A brass tray on the rug with a teapot and two glasses of mint tea. */
function teaTray(ctx: Ctx, x: number, y: number): void {
  groundShadow(ctx, x + 4, y + 3, 50, 10, 0.5, '#1a0c14');
  ctx.fillStyle = '#7a5018';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 50, 12, 0, 0, TAU);
  ctx.fill();
  const tg = ctx.createLinearGradient(x - 50, 0, x + 50, 0);
  tg.addColorStop(0, '#8a5a1a');
  tg.addColorStop(0.6, '#f0c060');
  tg.addColorStop(1, '#a87028');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.ellipse(x, y, 48, 11, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#5a3a10', 0.6);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(x, y, 36, 8, 0, 0, TAU);
  ctx.stroke();
  // the teapot: a bulb of silver with a tall lid and a curving spout
  const px = x - 12;
  const py = y - 2;
  const sg = ctx.createLinearGradient(px - 14, 0, px + 14, 0);
  sg.addColorStop(0, '#5a5a6a');
  sg.addColorStop(0.4, '#e8e4f0');
  sg.addColorStop(0.6, '#ffffff');
  sg.addColorStop(1, '#6a6070');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(px, py - 10, 14, 11, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px - 6, py - 19);
  ctx.quadraticCurveTo(px, py - 34, px + 6, py - 19);
  ctx.fill();
  ctx.strokeStyle = '#8a8494';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + 12, py - 10);
  ctx.quadraticCurveTo(px + 22, py - 12, px + 26, py - 24);
  ctx.stroke();
  // the glasses: green tea, a gold rim, a mint sprig
  for (const gx of [x + 22, x + 36]) {
    ctx.fillStyle = rgba('#7aa040', 0.85);
    ctx.fillRect(gx - 4, y - 14, 8, 12);
    ctx.fillStyle = rgba('#ffffff', 0.35);
    ctx.fillRect(gx - 3, y - 13, 1.5, 10);
    ctx.fillStyle = '#f0c060';
    ctx.fillRect(gx - 4.5, y - 15, 9, 1.6);
    ctx.fillStyle = '#3a8a3a';
    ctx.beginPath();
    ctx.ellipse(gx + 1, y - 17, 3, 1.6, -0.5, 0, TAU);
    ctx.fill();
  }
}

/** Harold's cushion: plump velvet, tasselled at its corners, the lantern's warmth on its right. */
function cushion(ctx: Ctx, x: number, y: number): void {
  groundShadow(ctx, x + 6, y + 18, 70, 12, 0.6, '#1a0c14');
  const p = new Path2D();
  p.moveTo(x - 66, y + 8);
  p.bezierCurveTo(x - 72, y - 8, x - 40, y - 12, x, y - 10);
  p.bezierCurveTo(x + 40, y - 12, x + 72, y - 8, x + 66, y + 8);
  p.bezierCurveTo(x + 70, y + 22, x + 40, y + 26, x, y + 24);
  p.bezierCurveTo(x - 40, y + 26, x - 70, y + 22, x - 66, y + 8);
  p.closePath();
  const g = ctx.createLinearGradient(0, y - 12, 0, y + 26);
  g.addColorStop(0, '#d0406a');
  g.addColorStop(0.5, '#8a1e44');
  g.addColorStop(1, '#4a0a24');
  ctx.fillStyle = g;
  ctx.fill(p);
  texture(ctx, 'velvet', p, { x: x - 72, y: y - 14, w: 144, h: 42 }, { scale: 40, alpha: 0.5 });
  const lg = ctx.createLinearGradient(x, 0, x + 70, 0);
  lg.addColorStop(0, rgba('#ffa040', 0));
  lg.addColorStop(1, rgba('#ffa040', 0.3));
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = lg;
  ctx.fillRect(x, y - 14, 72, 42);
  // gold braid along its seam
  ctx.strokeStyle = '#e8b048';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 2]);
  ctx.beginPath();
  ctx.moveTo(x - 68, y + 8);
  ctx.bezierCurveTo(x - 40, y + 12, x + 40, y + 12, x + 68, y + 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.strokeStyle = rgba('#2a0614', 0.8);
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  // tassels at the corners
  for (const [tx, ty] of [
    [x - 68, y + 8],
    [x + 68, y + 8],
  ]) {
    ctx.fillStyle = '#e8b048';
    ctx.beginPath();
    ctx.arc(tx, ty, 3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#c89030';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(tx, ty + 2);
      ctx.lineTo(tx + i * 1.4 + (tx > x ? 2 : -2), ty + 12);
      ctx.stroke();
    }
  }
}

/** The charmer's sack of peels by his cushion: hessian, its mouth open, the handles of the drops he's won sticking out. */
function sackBack(ctx: Ctx, x: number, y: number): void {
  groundShadow(ctx, x + 8, y + 2, 40, 9, 0.6, '#1a0c14');
  // the handles poking out of its mouth (behind its front lip)
  for (const [hx, ang, col] of [
    [-12, -0.35, '#b07a4a'],
    [4, -0.05, '#7a4a2a'],
    [16, 0.3, '#c89048'],
  ] as [number, number, string][]) {
    ctx.save();
    ctx.translate(x + hx, y - 56);
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.fillRect(-3.5, -40, 7, 44);
    ctx.strokeStyle = rgba('#2a1408', 0.8);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-3.5, -40, 7, 44);
    ctx.fillStyle = '#1a0c08';
    ctx.beginPath();
    ctx.arc(0, -34, 2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // the inside of its mouth, dark
  ctx.fillStyle = '#2a180e';
  ctx.beginPath();
  ctx.ellipse(x + 2, y - 56, 28, 8, 0, 0, TAU);
  ctx.fill();
}
function sackFront(ctx: Ctx, x: number, y: number): void {
  const body = new Path2D();
  body.moveTo(x - 30, y - 56);
  body.bezierCurveTo(x - 44, y - 40, x - 46, y - 10, x - 32, y);
  body.lineTo(x + 34, y);
  body.bezierCurveTo(x + 48, y - 10, x + 44, y - 40, x + 32, y - 56);
  body.quadraticCurveTo(x, y - 46, x - 30, y - 56);
  body.closePath();
  const g = ctx.createLinearGradient(x - 40, y - 50, x + 40, y);
  g.addColorStop(0, '#8a6a4a');
  g.addColorStop(0.5, '#b08a5a');
  g.addColorStop(1, '#5a3a24');
  ctx.fillStyle = g;
  ctx.fill(body);
  texture(ctx, 'wool', body, { x: x - 48, y: y - 60, w: 96, h: 62 }, { scale: 30, alpha: 0.6 });
  ctx.strokeStyle = rgba('#2a1610', 0.75);
  ctx.lineWidth = 1.4;
  ctx.stroke(body);
  // the lip of its mouth turned out, lit from the sky behind
  ctx.strokeStyle = rgba('#e8b090', 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 28, y - 55);
  ctx.quadraticCurveTo(x, y - 45, x + 30, y - 55);
  ctx.stroke();
}

function props(ctx: Ctx, r: R): void {
  // far left and right: sacks of spice at the rug's edge
  spiceSack(ctx, r, 488, 344, 0.62, '#e0a020');
  spiceSack(ctx, r, 540, 360, 0.7, '#c8402a');
  // near: the tray between Harold and the basket, the lantern, more spice by us
  teaTray(ctx, 78, 420);
  brassLantern(ctx, LAMP.x, LAMP.y);
  spiceSack(ctx, r, 60, 584, 1.2, '#e0a020');
  spiceSack(ctx, r, 512, 566, 0.86, '#6a8a2a');
  spiceSack(ctx, r, 452, 604, 1.0, '#c8402a');
  // a scoop of paprika spilled on the rug by the near sacks, a few coins the crowd threw
  ctx.fillStyle = rgba('#b8321e', 0.75);
  ctx.beginPath();
  ctx.ellipse(150, 556, 34, 9, -0.1, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#d8482a' : '#8a1e14', 0.7);
    ctx.fillRect(116 + r() * 70, 548 + r() * 16, 1.5, 1.5);
  }
  for (const [cx, cy] of [
    [236, 456],
    [252, 462],
    [346, 470],
    [180, 482],
  ]) {
    ctx.fillStyle = '#8a6a1a';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 6, 2.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f0c860';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 6, 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fff8d0', 0.8);
    ctx.fillRect(cx - 3, cy - 1, 2.5, 0.8);
  }
  // a few things on the rug: dropped rose petals, a coin
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#e04a6a' : '#c02a4a', 0.8);
    ctx.beginPath();
    ctx.ellipse(220 + r() * 260, 430 + r() * 120, 3 + r() * 2, 1.6 + r(), r() * 3, 0, TAU);
    ctx.fill();
  }
  cushion(ctx, HAROLD.x, HAROLD.y + 4);
}

// ——— the live parts: the basket, the mimic, Harold, the peel ———

/** The basket: woven wicker in rows, a dark mouth, the light from the lantern on its right, the sky's rim on its left.
 *  Its back (the inside of its far wall) and its front (over the mimic's neck) apart. */
interface Basket {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  lid: HTMLCanvasElement;
  x0: number;
  y0: number;
}
const basketC = C.slot<Basket>();
function basketAt(): Basket {
  if (basketC.v) return basketC.v;
  const B = BASKET;
  const x0 = B.x - B.rx - 8;
  const y0 = B.rim - B.ry - 4;
  const bw = B.rx * 2 + 16;
  const bh = B.base - y0 + 24;
  const [back, bx] = makeCanvas(bw, bh);
  const [front, fx] = makeCanvas(bw, bh);
  bx.translate(-x0, -y0);
  fx.translate(-x0, -y0);
  // the inside of its far wall
  bx.fillStyle = '#2a1408';
  bx.beginPath();
  bx.ellipse(B.x, B.rim, B.rx - 3, B.ry - 2, 0, 0, TAU);
  bx.fill();
  bx.fillStyle = '#4a2c14';
  bx.beginPath();
  bx.ellipse(B.x, B.rim, B.rx - 3, B.ry - 2, 0, Math.PI, TAU);
  bx.lineTo(B.x + B.rx - 3, B.rim + 2);
  bx.ellipse(B.x, B.rim + 2, B.rx - 3, B.ry - 4, 0, 0, Math.PI, true);
  bx.fill();
  // the front: its body bulging a little, woven, its rim
  groundShadow(fx, B.x + 10, B.base + 4, B.rx + 14, 12, 0.65, '#1a0c14');
  const body = new Path2D();
  body.moveTo(B.x - B.rx, B.rim);
  body.bezierCurveTo(B.x - B.rx - 8, B.rim + 30, B.x - B.rx - 2, B.base - 10, B.x - B.rx + 8, B.base);
  body.ellipse(B.x, B.base, B.rx - 8, B.ry - 4, 0, Math.PI, 0, true);
  body.bezierCurveTo(B.x + B.rx - 2, B.base - 10, B.x + B.rx + 8, B.rim + 30, B.x + B.rx, B.rim);
  body.ellipse(B.x, B.rim, B.rx, B.ry, 0, 0, Math.PI);
  body.closePath();
  const g = fx.createLinearGradient(B.x - B.rx, 0, B.x + B.rx, 0);
  g.addColorStop(0, '#6a4424');
  g.addColorStop(0.3, '#b0844a');
  g.addColorStop(0.75, '#e0b070');
  g.addColorStop(1, '#8a5a2a');
  fx.fillStyle = g;
  fx.fill(body);
  fx.save();
  fx.clip(body);
  // the weave: rows of stakes and the rods woven round them, each rod shaded round the basket
  for (let y = B.rim + 4; y < B.base + 6; y += 7) {
    const row = Math.round((y - B.rim) / 7);
    for (let i = 0; i < 18; i++) {
      const a0 = Math.PI - (i / 18) * Math.PI;
      const a1 = Math.PI - ((i + 1) / 18) * Math.PI;
      const xa = B.x + Math.cos(a0) * (B.rx + 4);
      const xb = B.x + Math.cos(a1) * (B.rx + 4);
      const ya = y + Math.sin(a0) * B.ry * 0.9;
      const yb = y + Math.sin(a1) * B.ry * 0.9;
      const up = (i + row) % 2 === 0;
      const facing = Math.cos((a0 + a1) / 2);
      const lit = 0.5 + facing * 0.35;
      fx.strokeStyle = mix('#5a3418', '#f0c888', up ? lit : lit * 0.6);
      fx.lineWidth = 5.5;
      fx.lineCap = 'round';
      fx.beginPath();
      fx.moveTo(xa, ya + (up ? -1 : 1));
      fx.quadraticCurveTo((xa + xb) / 2, (ya + yb) / 2 + (up ? -2.5 : 2.5), xb, yb + (up ? -1 : 1));
      fx.stroke();
      fx.strokeStyle = rgba('#2a1408', 0.45);
      fx.lineWidth = 0.8;
      fx.stroke();
    }
  }
  // shading round it: dark on the left (away from the lantern), the sky's pink rim on the far left
  const sg = fx.createLinearGradient(B.x - B.rx - 8, 0, B.x + B.rx + 8, 0);
  sg.addColorStop(0, rgba('#1a0c14', 0.55));
  sg.addColorStop(0.45, rgba('#1a0c14', 0));
  sg.addColorStop(0.8, rgba('#ffa040', 0.12));
  sg.addColorStop(1, rgba('#1a0c14', 0.3));
  fx.fillStyle = sg;
  fx.fillRect(B.x - B.rx - 10, B.rim - 20, B.rx * 2 + 20, B.base - B.rim + 30);
  const bg = fx.createLinearGradient(0, B.base - 30, 0, B.base + 6);
  bg.addColorStop(0, rgba('#1a0c14', 0));
  bg.addColorStop(1, rgba('#1a0c14', 0.45));
  fx.fillStyle = bg;
  fx.fillRect(B.x - B.rx - 10, B.base - 30, B.rx * 2 + 20, 40);
  fx.restore();
  fx.strokeStyle = rgba('#2a1408', 0.85);
  fx.lineWidth = 1.6;
  fx.stroke(body);
  // the rim: a thick plaited rope of cane round the mouth's near half
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30) * Math.PI;
    const px = B.x + Math.cos(a) * B.rx;
    const py = B.rim + Math.sin(a) * B.ry;
    const facing = Math.cos(a);
    fx.fillStyle = mix('#6a4424', '#f8d898', 0.45 + facing * 0.35);
    fx.beginPath();
    fx.ellipse(px, py, 5.5, 4, a + 0.6, 0, TAU);
    fx.fill();
    fx.strokeStyle = rgba('#2a1408', 0.6);
    fx.lineWidth = 0.8;
    fx.stroke();
  }
  // the lid: a woven disc with a knob, painted face-on (squashed live as it tips back)
  const LR = B.rx + 4;
  const [lid, lx] = makeCanvas(LR * 2 + 8, LR * 2 + 8);
  lx.translate(LR + 4, LR + 4);
  const lg = lx.createRadialGradient(-LR * 0.3, -LR * 0.3, 4, 0, 0, LR);
  lg.addColorStop(0, '#f0c888');
  lg.addColorStop(0.7, '#b0804a');
  lg.addColorStop(1, '#6a4424');
  lx.fillStyle = lg;
  lx.beginPath();
  lx.arc(0, 0, LR, 0, TAU);
  lx.fill();
  for (let rr = 8; rr < LR; rr += 6) {
    for (let i = 0; i < Math.round(rr * 0.6); i++) {
      const a0 = (i / Math.round(rr * 0.6)) * TAU;
      const a1 = ((i + 1) / Math.round(rr * 0.6)) * TAU;
      const up = (i + rr / 6) % 2 < 1;
      lx.strokeStyle = rgba(up ? '#fff0c8' : '#4a2c14', 0.35);
      lx.lineWidth = 4;
      lx.beginPath();
      lx.arc(0, 0, rr, a0, a1);
      lx.stroke();
    }
  }
  lx.strokeStyle = rgba('#2a1408', 0.85);
  lx.lineWidth = 2;
  lx.beginPath();
  lx.arc(0, 0, LR, 0, TAU);
  lx.stroke();
  lx.fillStyle = '#8a5a2a';
  lx.beginPath();
  lx.arc(0, 0, 8, 0, TAU);
  lx.fill();
  lx.stroke();
  return (basketC.v = { back, front, lid, x0, y0 });
}

/** The mimic: a pizza box like the game's (a red lid lettered PIZZA, a cream body with its red band), its neck a stack
 *  of them seen edge-on. Painted once: a neck box, the head's body, its lid's underside and front strip. */
interface Mimic {
  neck: HTMLCanvasElement;
  body: HTMLCanvasElement;
  lid: HTMLCanvasElement;
}
const NECK = { w: 118, h: 30 };
const HEAD = { w: 150, body: 50, lid: 70 };
const INK = '#2a0e08';
const mimicC = C.slot<Mimic>();
function mimicAt(): Mimic {
  if (mimicC.v) return mimicC.v;
  // a neck box: its lid's red edge over its cream side, the PIZZA band, corrugated edges, rounded corners, shaded round
  const [neck, nx] = makeCanvas(NECK.w + 8, NECK.h + 8);
  nx.translate(4, 4);
  const box = (x: Ctx, w: number, h: number, lidH: number) => {
    const p = new Path2D();
    p.roundRect(0, 0, w, h, 5);
    x.fillStyle = '#efdcb4';
    x.fill(p);
    x.save();
    x.clip(p);
    // the lid's edge: red, lettered
    const lg = x.createLinearGradient(0, 0, 0, lidH);
    lg.addColorStop(0, '#ff6a4d');
    lg.addColorStop(1, '#b8281a');
    x.fillStyle = lg;
    x.fillRect(0, 0, w, lidH);
    // the side's red band
    x.fillStyle = '#d8402a';
    x.fillRect(0, lidH + (h - lidH) * 0.42, w, (h - lidH) * 0.22);
    // shaded round: dark on the left, warm on the right
    const sg = x.createLinearGradient(0, 0, w, 0);
    sg.addColorStop(0, rgba('#2a0e14', 0.5));
    sg.addColorStop(0.3, rgba('#2a0e14', 0.08));
    sg.addColorStop(0.75, rgba('#ffb060', 0.12));
    sg.addColorStop(1, rgba('#2a0e14', 0.3));
    x.fillStyle = sg;
    x.fillRect(0, 0, w, h);
    // the afterglow's rim on its left edge, the lantern's on its right
    const rl = x.createLinearGradient(0, 0, 7, 0);
    rl.addColorStop(0, rgba('#ff9a7a', 0.55));
    rl.addColorStop(1, rgba('#ff9a7a', 0));
    x.fillStyle = rl;
    x.fillRect(0, 0, 7, h);
    const rr = x.createLinearGradient(w - 6, 0, w, 0);
    rr.addColorStop(0, rgba('#ffb050', 0));
    rr.addColorStop(1, rgba('#ffb050', 0.45));
    x.fillStyle = rr;
    x.fillRect(w - 6, 0, 6, h);
    // the cardboard: its flutes along the side
    x.strokeStyle = rgba('#8a6a3a', 0.35);
    x.lineWidth = 1;
    for (let fx = 6; fx < w; fx += 5) {
      x.beginPath();
      x.moveTo(fx, lidH + 1);
      x.lineTo(fx - 1, h);
      x.stroke();
    }
    x.restore();
    texture(x, 'paper', p, { x: 0, y: 0, w, h }, { scale: 60, alpha: 0.5 });
    // the lid's seam
    x.strokeStyle = rgba(INK, 0.6);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(1, lidH);
    x.lineTo(w - 1, lidH);
    x.stroke();
    x.strokeStyle = INK;
    x.lineWidth = 2.2;
    x.stroke(p);
    x.fillStyle = '#fff6e2';
    x.font = `bold ${Math.round(lidH * 0.8)}px "Lilita One", "Fredoka", sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('PIZZA', w / 2, lidH * 0.55);
  };
  box(nx, NECK.w, NECK.h, 11);
  // the head's body: the box's front face (the lower jaw), taller
  const [body, bx] = makeCanvas(HEAD.w + 8, HEAD.body + 8);
  bx.translate(4, 4);
  {
    const p = new Path2D();
    p.roundRect(0, 0, HEAD.w, HEAD.body, 7);
    bx.fillStyle = '#efdcb4';
    bx.fill(p);
    bx.save();
    bx.clip(p);
    bx.fillStyle = '#d8402a';
    bx.fillRect(0, HEAD.body * 0.42, HEAD.w, HEAD.body * 0.2);
    const sg = bx.createLinearGradient(0, 0, HEAD.w, 0);
    sg.addColorStop(0, rgba('#2a0e14', 0.5));
    sg.addColorStop(0.3, rgba('#2a0e14', 0.08));
    sg.addColorStop(0.75, rgba('#ffb060', 0.14));
    sg.addColorStop(1, rgba('#2a0e14', 0.3));
    bx.fillStyle = sg;
    bx.fillRect(0, 0, HEAD.w, HEAD.body);
    const rl = bx.createLinearGradient(0, 0, 8, 0);
    rl.addColorStop(0, rgba('#ff9a7a', 0.55));
    rl.addColorStop(1, rgba('#ff9a7a', 0));
    bx.fillStyle = rl;
    bx.fillRect(0, 0, 8, HEAD.body);
    const rr = bx.createLinearGradient(HEAD.w - 7, 0, HEAD.w, 0);
    rr.addColorStop(0, rgba('#ffb050', 0));
    rr.addColorStop(1, rgba('#ffb050', 0.45));
    bx.fillStyle = rr;
    bx.fillRect(HEAD.w - 7, 0, 7, HEAD.body);
    const vg = bx.createLinearGradient(0, 0, 0, HEAD.body);
    vg.addColorStop(0, rgba('#2a0e14', 0.3));
    vg.addColorStop(0.25, rgba('#2a0e14', 0));
    bx.fillStyle = vg;
    bx.fillRect(0, 0, HEAD.w, HEAD.body);
    bx.strokeStyle = rgba('#8a6a3a', 0.35);
    bx.lineWidth = 1;
    for (let fx = 6; fx < HEAD.w; fx += 5) {
      bx.beginPath();
      bx.moveTo(fx, 2);
      bx.lineTo(fx - 1, HEAD.body);
      bx.stroke();
    }
    bx.restore();
    texture(bx, 'paper', p, { x: 0, y: 0, w: HEAD.w, h: HEAD.body }, { scale: 60, alpha: 0.5 });
    bx.strokeStyle = INK;
    bx.lineWidth = 2.6;
    bx.stroke(p);
  }
  // the lid: its underside (greasy cardboard, the shape of a pizza baked on it) and its front strip, lettered
  const [lid, lx] = makeCanvas(HEAD.w + 16, HEAD.lid + 8);
  lx.translate(8, 4);
  {
    const under = new Path2D();
    under.moveTo(-6, 0);
    under.lineTo(HEAD.w + 6, 0);
    under.lineTo(HEAD.w, HEAD.lid);
    under.lineTo(0, HEAD.lid);
    under.closePath();
    const ug = lx.createLinearGradient(0, 0, 0, HEAD.lid);
    ug.addColorStop(0, '#d8c090');
    ug.addColorStop(1, '#8a6a44');
    lx.fillStyle = ug;
    lx.fill(under);
    lx.save();
    lx.clip(under);
    // the grease ring of the pizza it held
    lx.strokeStyle = rgba('#7a4a1a', 0.35);
    lx.lineWidth = 9;
    lx.beginPath();
    lx.ellipse(HEAD.w / 2, HEAD.lid * 0.55, HEAD.w * 0.36, HEAD.lid * 0.36, 0, 0, TAU);
    lx.stroke();
    for (let i = 0; i < 8; i++) {
      lx.fillStyle = rgba('#7a4a1a', 0.2);
      lx.beginPath();
      lx.arc(20 + ((i * 37) % (HEAD.w - 30)), 14 + ((i * 23) % (HEAD.lid - 24)), 3 + (i % 3) * 2, 0, TAU);
      lx.fill();
    }
    const sg = lx.createLinearGradient(0, 0, HEAD.w, 0);
    sg.addColorStop(0, rgba('#2a0e14', 0.45));
    sg.addColorStop(0.35, rgba('#2a0e14', 0));
    sg.addColorStop(1, rgba('#2a0e14', 0.25));
    lx.fillStyle = sg;
    lx.fillRect(-8, 0, HEAD.w + 16, HEAD.lid);
    lx.restore();
    texture(lx, 'paper', under, { x: -6, y: 0, w: HEAD.w + 12, h: HEAD.lid }, { scale: 60, alpha: 0.5 });
    lx.strokeStyle = INK;
    lx.lineWidth = 2.6;
    lx.stroke(under);
    // the lid's front strip, red, lettered, across the top
    const strip = new Path2D();
    strip.roundRect(-8, -2, HEAD.w + 16, 18, 5);
    const sg2 = lx.createLinearGradient(0, -2, 0, 16);
    sg2.addColorStop(0, '#ff7a5a');
    sg2.addColorStop(1, '#b8281a');
    lx.fillStyle = sg2;
    lx.fill(strip);
    lx.strokeStyle = INK;
    lx.lineWidth = 2.4;
    lx.stroke(strip);
    lx.fillStyle = '#fff6e2';
    lx.font = 'bold 14px "Lilita One", "Fredoka", sans-serif';
    lx.textAlign = 'center';
    lx.textBaseline = 'middle';
    lx.fillText('PIZZA', HEAD.w / 2, 7.5);
  }
  return (mimicC.v = { neck, body, lid });
}

/** The drop it coughs up: a jewelled peel, the game's own drawing of one. */
const PEEL: PeelLook = {
  shape: 'paddle',
  head: ['#7af0e0', '#1fa8a0', '#0a5a6a'],
  handle: ['#f0c060', '#a87028'],
  pattern: 'stars',
  patternColor: '#ffe080',
  gem: '#ffd040',
  shiny: true,
  trail: '#7af0e0',
  seed: 'mimicdrop',
};
const peelC = C.slot<HTMLCanvasElement>();
function peelAt(): HTMLCanvasElement {
  if (peelC.v) return peelC.v;
  // (drawn at its own size, kept at about a texel a unit of how big it shows: 46 units across its head)
  const src = drawPeelSkin(PEEL);
  const k = 0.3;
  const [c, x] = makeCanvas(Math.round(src.width * k), Math.round(src.height * k));
  x.drawImage(src, 0, 0, c.width, c.height);
  return (peelC.v = c);
}

/** Harold: lit by the brass lantern on his right (warm), the afterglow behind on his left (a pink rim), the dusk's violet. */
const HAROLD_LIGHT: FootLight = {
  key: { from: [1, 0.2], lit: '#fff0d8', shade: '#86688f' },
  wash: '#f4e4f0',
  bounce: { col: '#ff9a4a', a: 0.18 },
  rims: [
    { from: [-1, -0.6], col: '#ff9a7a', a: 0.7, w: 3 },
    { from: [1, 0], col: '#ffc070', a: 0.45, w: 2.5 },
  ],
  fade: [252, 188],
};
const haroldC = C.slot<LitFoot>();
function* haroldSteps(): Generator<void, LitFoot> {
  if (haroldC.v) return haroldC.v;
  // (his toes curled to grip the pipe)
  const f = yield* litFootSteps('harold', pose({ curl: 0.35, wiggle: [0.15, -0.1, 0.1, -0.1, 0.2] }), HAROLD.w, { leg: 170, light: HAROLD_LIGHT });
  return (haroldC.v = f);
}
function haroldAt(): LitFoot {
  if (haroldC.v) return haroldC.v;
  const g = haroldSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

function* partsSteps(): Generator<void, void> {
  basketAt();
  yield;
  mimicAt();
  yield;
  peelAt();
  yield;
  yield* haroldSteps();
}

// ——— the story ———

/** The beats (seconds). */
const B = {
  jig0: 0.15,
  lid0: 0.6,
  lid1: 1.05,
  rise0: 0.65,
  rise1: 1.95,
  open: 1.7,
  bow0: 4.9,
  spit: 5.35,
  land: 6.05,
  sink0: 6.7,
  sink1: 7.6,
  shut0: 7.55,
  shut1: 7.85,
};

interface Pose {
  /** How far the mimic is out (0 in the basket … 1 at full height), its sway (−1…1), its bow (0…1), its jaw (0 shut
   *  … 1 wide), its tongue (0 in … 1 flicked out), its cough (a squash). */
  rise: number;
  sway: number;
  /** The sway's phase (radians): it runs up the neck as a wave, a cobra's S. */
  ph: number;
  bow: number;
  jaw: number;
  tongue: number;
  cough: number;
  /** The basket's lid: tipped back (0 shut … 1 standing up behind), its jiggle (units up). */
  lid: number;
  jig: number;
  /** Harold's sway and bob. */
  tilt: number;
  bob: number;
}

function poseAt(t: number): Pose {
  // the rise: out of the basket with a little overshoot, back in at the end
  const up = sstep(B.rise0, B.rise1, t);
  const over = Math.sin(sat((t - B.rise0) / (B.rise1 - B.rise0 + 0.4)) * Math.PI) * 0.06;
  const down = sstep(B.sink0, B.sink1, t);
  const rise = Math.max(0, up * (1 - down) + over * (1 - down));
  // the sway: in time with the tune (two sways a loop's middle), growing as it comes out
  const ph = t * w(2.4) - 1.2;
  const sway = Math.sin(ph) * sat(rise * 1.2);
  // the bow to Harold, the cough
  const bow = sstep(B.bow0, B.spit, t) * (1 - sstep(B.spit + 0.3, B.sink0, t));
  const cough = t > B.spit - 0.15 && t < B.spit + 0.25 ? Math.sin(((t - B.spit + 0.15) / 0.4) * Math.PI) : 0;
  // the jaw: snapping open as it comes up, opening and shutting a little to the tune, wide on the cough
  const jawOpen = sstep(B.open - 0.2, B.open + 0.1, t) * (1 - sstep(B.sink0 - 0.2, B.sink0 + 0.3, t));
  const jaw = jawOpen * (0.55 + 0.2 * Math.sin(t * w(4.7))) + cough * 0.45;
  // the tongue: quick flicks, never while it coughs
  const fl = (t * 1.25) % 1;
  const tongue = jawOpen * (fl < 0.4 ? Math.sin((fl / 0.4) * Math.PI) : 0) * (1 - cough * 0.7);
  // the lid: jiggling, then tipping back on its hinge as the head comes up; down again at the end
  const jig = (t > B.jig0 && t < B.lid0 ? Math.abs(Math.sin(((t - B.jig0) / (B.lid0 - B.jig0)) * Math.PI * 3)) * 5 : 0) + (t > B.shut1 && t < B.shut1 + 0.12 ? Math.sin(((t - B.shut1) / 0.12) * Math.PI) * 2 : 0);
  const lid = sstep(B.lid0, B.lid1, t) * (1 - sstep(B.shut0, B.shut1, t));
  // Harold: swaying with his tune, a bob on each beat
  const tilt = Math.sin(t * w(2.4) - 0.4) * 0.05;
  const bob = Math.abs(Math.sin(t * w(4.7) * 0.5)) * 3;
  return { rise, sway, ph, bow, jaw, tongue, cough, lid, jig, tilt, bob };
}

/** The neck's spine: from the basket's mouth up to the head, a cobra's S swaying side to side (the head leaning in
 *  to bow towards Harold). Returns its points (base to head) and the head's place and tilt. */
function spine(p: Pose): { pts: [number, number, number][]; head: [number, number, number] } {
  const n = 6;
  const len = 112 * p.rise;
  const amp = sat(p.rise * 1.2);
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const s = len * u;
    // (an S along the neck, its sway travelling up it a beat behind: the head leads)
    const wave = Math.sin(p.ph - (1 - u) * 2.4) * 30 * amp * u ** 0.8 + Math.sin(u * Math.PI * 1.2) * 8;
    const bowX = -p.bow * 38 * u * u;
    const bowY = p.bow * 30 * u * u * u;
    pts.push([BASKET.x + wave + bowX, BASKET.rim + 6 - s + bowY, 0]);
  }
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    pts[i][2] = Math.max(-0.42, Math.min(0.42, Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 0.85));
  }
  const top = pts[n];
  // (the head stays nearly upright, the hood spread: a cobra holds its head level as its neck sways)
  return { pts, head: [top[0], top[1], top[2] * 0.25 - p.bow * 0.06] };
}

/** Draw the mimic: its neck boxes from the bottom up, then its head (the jaw: body below, lid up behind as a hood;
 *  teeth, the dark of its mouth, two yellow eyes, the tongue). */
function mimic(ctx: Ctx, M: Mimic, p: Pose, t: number): void {
  if (p.rise <= 0.001) return;
  const { pts, head } = spine(p);
  // the neck: a box at each step up the spine (the lowest ones still in the basket: the basket's front covers them)
  for (let i = 0; i < pts.length - 1; i++) {
    const [x, y, a] = pts[i];
    const s = (1.1 - (i / pts.length) * 0.26) * (i === pts.length - 2 ? 1 : 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.scale(s, s);
    // (its shadow on the box under it)
    ctx.fillStyle = rgba('#1a0608', 0.35);
    ctx.beginPath();
    ctx.ellipse(4, NECK.h / 2 + 2, NECK.w / 2, 5, 0, 0, TAU);
    ctx.fill();
    ctx.drawImage(M.neck, -M.neck.width / 2, -M.neck.height / 2);
    ctx.restore();
  }
  // the dark of the basket's mouth round the neck where it comes out
  ctx.fillStyle = rgba('#1a0804', 0.55);
  ctx.beginPath();
  ctx.ellipse(BASKET.x, BASKET.rim + 4, BASKET.rx - 6, 9, 0, 0, TAU);
  ctx.fill();
  const [hx, hy, ha] = head;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ha);
  const sq = 1 - p.cough * 0.12;
  ctx.scale(1 + p.cough * 0.1, sq);
  // its jaw: the lid tipped up behind (the hood), its underside showing more as it opens wide
  const open = 0.25 + p.jaw * 0.75;
  const mouthH = 14 + open * 40;
  const lidH = HEAD.lid * (0.35 + open * 0.65);
  const by = 0;
  const top = by - mouthH;
  // the box's side flaps flared out like a cobra's hood, wider as it opens
  const flare = 0.4 + open * 0.6;
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.scale(sd, 1);
    ctx.beginPath();
    ctx.moveTo(HEAD.w / 2 - 6, by + 12);
    ctx.quadraticCurveTo(HEAD.w / 2 + 34 * flare, by - 10, HEAD.w / 2 + 40 * flare, top - lidH * 0.55);
    ctx.quadraticCurveTo(HEAD.w / 2 + 22 * flare, top - lidH * 0.95, HEAD.w / 2 - 10, top - lidH * 0.8);
    ctx.closePath();
    ctx.fillStyle = sd < 0 ? '#a88454' : '#d8b880';
    ctx.fill();
    // (shaded where it folds out from the box, lit along its outer edge: the afterglow on the left one, the lantern on the right)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = rgba('#3a2010', 0.28);
    ctx.fillRect(HEAD.w / 2 - 12, top - lidH, 14 + 8 * flare, by - top + lidH + 14);
    ctx.restore();
    ctx.strokeStyle = sd < 0 ? rgba('#ffa080', 0.75) : rgba('#ffc060', 0.6);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(HEAD.w / 2 + 30 * flare, by - 6);
    ctx.quadraticCurveTo(HEAD.w / 2 + 38 * flare, by - 30, HEAD.w / 2 + 37 * flare, top - lidH * 0.55);
    ctx.stroke();
    ctx.strokeStyle = rgba('#7a5a30', 0.6);
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(HEAD.w / 2 - 4, by + 8 - i * 3);
      ctx.quadraticCurveTo(HEAD.w / 2 + 10 * flare * i, by - 14 - i * 8, HEAD.w / 2 + 12 * flare * i, top - lidH * (0.3 + i * 0.12));
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(HEAD.w / 2 - 6, by + 12);
    ctx.quadraticCurveTo(HEAD.w / 2 + 34 * flare, by - 10, HEAD.w / 2 + 40 * flare, top - lidH * 0.55);
    ctx.quadraticCurveTo(HEAD.w / 2 + 22 * flare, top - lidH * 0.95, HEAD.w / 2 - 10, top - lidH * 0.8);
    ctx.stroke();
    ctx.restore();
  }
  ctx.drawImage(M.lid, -M.lid.width / 2, top - lidH, M.lid.width, lidH + 6);
  // the dark of its mouth
  ctx.fillStyle = '#2a0608';
  ctx.beginPath();
  ctx.moveTo(-HEAD.w / 2 + 4, by + 4);
  ctx.lineTo(-HEAD.w / 2 + 2, top + 4);
  ctx.lineTo(HEAD.w / 2 - 2, top + 4);
  ctx.lineTo(HEAD.w / 2 - 4, by + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a0e12';
  ctx.beginPath();
  ctx.ellipse(0, by - 2, HEAD.w * 0.36, mouthH * 0.35, 0, 0, TAU);
  ctx.fill();
  // two yellow eyes deep in the dark, blinking now and then
  const blink = (t * 0.55) % 1 > 0.94 ? 0.2 : 1;
  for (const ex of [-24, 24]) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, ex, top + mouthH * 0.38, 16, '#ffd040', 0.55);
    ctx.restore();
    ctx.fillStyle = '#ffe060';
    ctx.beginPath();
    ctx.ellipse(ex, top + mouthH * 0.38, 7, 5 * blink, ex < 0 ? 0.25 : -0.25, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a0404';
    ctx.beginPath();
    ctx.ellipse(ex, top + mouthH * 0.38, 1.6, 4 * blink, 0, 0, TAU);
    ctx.fill();
  }
  // its teeth: a row hanging from the lid's front edge, a row up from the body's
  ctx.fillStyle = '#fffaf0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    const tx = -HEAD.w / 2 + 10 + i * ((HEAD.w - 20) / 8);
    ctx.beginPath();
    ctx.moveTo(tx - 6, top + 2);
    ctx.lineTo(tx, top + 14);
    ctx.lineTo(tx + 6, top + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (i < 8) {
      const bx = tx + (HEAD.w - 20) / 16;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by + 2);
      ctx.lineTo(bx, by - 10);
      ctx.lineTo(bx + 6, by + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // the body (the lower jaw) over the tongue's root
  ctx.drawImage(M.body, -M.body.width / 2, by - 2);
  // the tongue: long, forked, bright red, flicking out over its lower teeth and down its front
  if (p.tongue > 0.01) {
    const L = 62 * p.tongue;
    const wv = Math.sin(t * w(40)) * 4;
    ctx.fillStyle = '#ff2a4a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, by + 2);
    ctx.quadraticCurveTo(-4 + wv, by + L * 0.5, -2 + wv * 1.5, by + L);
    ctx.lineTo(-10 + wv * 1.5, by + L + 12);
    ctx.lineTo(0 + wv * 1.5, by + L + 4);
    ctx.lineTo(10 + wv * 1.5, by + L + 12);
    ctx.lineTo(2 + wv * 1.5, by + L);
    ctx.quadraticCurveTo(4 + wv, by + L * 0.5, 6, by + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** The basket's lid: shut on the rim (a squashed disc), jiggling, tipping back on its far hinge to stand up behind. */
function basketLid(ctx: Ctx, Bk: Basket, p: Pose): void {
  const L = Bk.lid;
  const R0 = L.width / 2;
  const a = p.lid * (Math.PI / 2) * 0.92;
  // (seen from a little above: shut it's an ellipse ry/rx; tipped back its face turns towards us)
  const ry = Math.min(1, BASKET.ry / BASKET.rx + Math.sin(a) * 0.86);
  const hingeY = BASKET.rim - BASKET.ry + 2;
  const cy = hingeY + (BASKET.ry - 2) * Math.cos(a) - R0 * Math.sin(a) * 0.95 - p.jig;
  ctx.save();
  ctx.translate(BASKET.x, cy);
  ctx.scale(1, ry);
  ctx.drawImage(L, -R0, -R0);
  ctx.restore();
}

/** The tune: little notes off the pipe's end, drifting up towards the basket, wobbling, fading. */
function notes(ctx: Ctx, t: number, end: [number, number]): void {
  const per = LOOP / 12;
  for (let i = 0; i < 12; i++) {
    const age = (((t - i * per) % LOOP) + LOOP) % LOOP;
    if (age > 1.8) continue;
    const k = age / 1.8;
    const x = end[0] + k * 46 + Math.sin(age * 6 + i) * 8;
    const y = end[1] - 8 - k * 90;
    const a = Math.sin(k * Math.PI) * 0.95;
    const s = 0.8 + (i % 3) * 0.15;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(age * 4 + i) * 0.25);
    ctx.scale(s, s);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff2c8';
    ctx.strokeStyle = rgba('#3a1a10', 0.8);
    ctx.lineWidth = 1;
    // a quaver (or two joined) as the game's quips draw them
    const two = i % 3 === 0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.2, 3.2, -0.4, 0, TAU);
    if (two) ctx.ellipse(11, -3, 4.2, 3.2, -0.4, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(3, -15, 1.8, 15);
    if (two) {
      ctx.fillRect(14, -18, 1.8, 15);
      ctx.beginPath();
      ctx.moveTo(3, -15);
      ctx.lineTo(16, -18);
      ctx.lineTo(16, -14);
      ctx.lineTo(3, -11);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(4.5, -15);
      ctx.quadraticCurveTo(11, -11, 8, -4);
      ctx.quadraticCurveTo(9, -10, 4.5, -11);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** How big the pipe is drawn. */
const PIPE_K = 1.3;
/** Harold's pipe: a gourd at his toes and two reeds running out towards the basket, inlaid with little mirrors. Returns
 *  the reeds' end. */
function pipe(ctx: Ctx, x: number, y: number, a: number): [number, number] {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(PIPE_K, PIPE_K);
  // the reeds (behind the gourd)
  for (const [dy, col] of [
    [-4, '#c8a060'],
    [3, '#a87c40'],
  ] as [number, string][]) {
    ctx.fillStyle = col;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(18, dy - 3, 72, 6, 3);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#2a1408';
      ctx.beginPath();
      ctx.arc(50 + i * 10, dy, 1.2, 0, TAU);
      ctx.fill();
    }
  }
  // the bell at the reeds' end
  ctx.fillStyle = '#e8b048';
  ctx.beginPath();
  ctx.moveTo(88, -9);
  ctx.lineTo(98, -12);
  ctx.lineTo(98, 11);
  ctx.lineTo(88, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the gourd: a round bulb narrowing to his toes, polished, with a band of mirrors and beads
  ctx.fillStyle = '#9a5a24';
  ctx.beginPath();
  ctx.ellipse(10, 0, 16, 13, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // (its polish: a lit crown, flat fills so nothing is made a frame)
  ctx.fillStyle = '#d89850';
  ctx.beginPath();
  ctx.ellipse(7, -4, 10, 7, -0.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f8d898';
  ctx.beginPath();
  ctx.ellipse(4, -7, 4, 2.4, -0.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c8783a';
  ctx.beginPath();
  ctx.roundRect(-14, -3.5, 14, 7, 3);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const ba = -1.2 + i * 0.6;
    ctx.fillStyle = i % 2 ? '#d83a2a' : '#fff6d8';
    ctx.beginPath();
    ctx.arc(10 + Math.cos(ba) * 10, Math.sin(ba) * 8, 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  return [x + Math.cos(a) * 98 * PIPE_K, y + Math.sin(a) * 98 * PIPE_K];
}

/** The peel at rest in the sack (its head's middle just over the sack's mouth, tipped), till it sinks in. */
const PEEL_REST = { x: SACK.x + 3, y: SACK.y - 56 * SACK.k - 34, rot: -0.25 };
const SINK = [7.5, 7.95];
function drawPeel(ctx: Ctx, x: number, y: number, rot: number, s: number): void {
  const pc = peelAt();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.drawImage(pc, -pc.width / 2, -pc.height * 0.28);
  ctx.restore();
}

/** Where the peel is (its middle) and its turn at an age since the spit, from the mimic's mouth into the sack. */
function peelFlight(age: number, from: [number, number]): { x: number; y: number; rot: number; s: number } | null {
  const dur = B.land - B.spit;
  if (age < 0 || age > dur) return null;
  const u = age / dur;
  const x = lerp(from[0], SACK.x + 3, u);
  const y = lerp(from[1], PEEL_REST.y, u) - Math.sin(u * Math.PI) * 36;
  return { x, y, rot: -0.4 + u * (TAU + 0.15), s: lerp(0.8, 1, u) };
}

function scene(ctx: Ctx, t: number): void {
  const Bk = basketAt();
  const M = mimicAt();
  const harold = haroldAt();
  const p = poseAt(t);
  // the sack's back and the handles in it, the lid tipped up behind the mimic
  const sack = (fn: (c: Ctx, x: number, y: number) => void) => {
    ctx.save();
    ctx.translate(SACK.x, SACK.y);
    ctx.scale(SACK.k, SACK.k);
    fn(ctx, 0, 0);
    ctx.restore();
  };
  sack(sackBack);
  // the drop in the sack: its head showing over the mouth, then sinking in among the others
  if (t >= B.land && t < SINK[1]) {
    const k = sstep(SINK[0], SINK[1], t);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, SACK.y - 50 * SACK.k);
    ctx.clip();
    drawPeel(ctx, PEEL_REST.x, PEEL_REST.y + k * 70, PEEL_REST.rot, 1);
    ctx.restore();
  }
  ctx.drawImage(Bk.back, Bk.x0, Bk.y0);
  if (p.lid > 0.5) basketLid(ctx, Bk, p);
  // the mimic, kept above the basket's rim (its lower neck is in the basket), then the basket's front over it
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, BASKET.rim + BASKET.ry + 2);
  ctx.ellipse(BASKET.x, BASKET.rim, BASKET.rx - 2, BASKET.ry, 0, 0, Math.PI);
  ctx.clip();
  mimic(ctx, M, p, t);
  ctx.restore();
  ctx.drawImage(Bk.front, Bk.x0, Bk.y0);
  if (p.lid <= 0.5) basketLid(ctx, Bk, p);
  // the drop's flight: out of its mouth, turning over, into the sack
  const { head } = spine(p);
  const mouth: [number, number] = [head[0] - 24, head[1] + 6];
  const pf = peelFlight(t - B.spit, mouth);
  sack(sackFront);
  // the plop: a puff of dust out of the sack's mouth and a twinkle
  const pk = (t - B.land) / 0.6;
  if (pk > 0 && pk < 1) {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.9 + (i / 6) * Math.PI * 0.8;
      ctx.fillStyle = rgba('#e8d0b0', 0.4 * (1 - pk));
      ctx.beginPath();
      ctx.arc(SACK.x + 2 + Math.cos(a) * (8 + pk * 26), SACK.y - 46 + Math.sin(a) * (4 + pk * 14), 3 + pk * 4, 0, TAU);
      ctx.fill();
    }
    star(ctx, SACK.x + 10, SACK.y - 76 - pk * 10, 12 * Math.sin(pk * Math.PI), '#fff4d0');
  }
  // Harold and his pipe, his toes on it
  const gx = HAROLD.x;
  const gy = HAROLD.y - p.bob;
  groundShadow(ctx, gx + 6, HAROLD.y + 1, HAROLD.w * 0.5, 8, 0.8, '#1a0410');
  drawLitFoot(ctx, harold, { tilt: p.tilt, lift: 0, sx: 1, sy: 1 }, gx, gy, HAROLD.w);
  const pa = -0.7 + p.tilt * 0.8 + Math.sin(t * w(4.7)) * 0.03;
  const end = pipe(ctx, gx + 30 + p.tilt * 40, gy - 22, pa);
  notes(ctx, t, end);
  // (in flight it's nearer than the pipe: it drops past it into the sack)
  if (pf) drawPeel(ctx, pf.x, pf.y, pf.rot, pf.s);
}

/** A four-point twinkle. */
function star(ctx: Ctx, x: number, y: number, s: number, col: string): void {
  if (s <= 0.2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, s * 1.6, col, 0.5);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.2, y - s * 0.2);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x + s * 0.2, y + s * 0.2);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s * 0.2, y + s * 0.2);
  ctx.lineTo(x - s, y);
  ctx.lineTo(x - s * 0.2, y - s * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The stalls' smoke rising and drifting right in the evening air, lit warm from below; whole drifts a loop. */
function smoke(ctx: Ctx, t: number): void {
  const set = billows('#c8a0b0', true);
  for (const [si, s] of SMOKE.entries()) {
    for (let i = 0; i < 9; i++) {
      const age = ((t / LOOP + i / 9 + si * 0.37) % 1);
      const x = s.x + age * 60 + Math.sin(age * 5 + i) * 6;
      const y = s.y - age * 120;
      const sz = 12 + age * 36;
      const img = set[(i + si * 3) % set.length];
      ctx.globalAlpha = 0.22 * Math.sin(age * Math.PI);
      ctx.drawImage(img, x - sz / 2, y - sz / 2, sz, sz);
    }
  }
  ctx.globalAlpha = 1;
}

/** The lanterns' glows, each breathing on its own (whole breaths a loop). */
function lanternGlow(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  LANTERNS.forEach((l, i) => {
    const f = 0.75 + 0.25 * Math.sin(t * w(1 + (i % 4) * 0.7) + i * 1.3);
    glowFast(ctx, l.x, l.y, 11, l.col, 0.35 * f);
  });
  ctx.restore();
}

/** The brass lantern's pool, flickering. */
function lampGlow(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fl = 0.85 + 0.1 * Math.sin(t * w(7)) + 0.05 * Math.sin(t * w(13) + 1);
  glowFast(ctx, LAMP.x, LAMP.y - 28, 60, '#ffb050', 0.4 * fl);
  ctx.restore();
}

/** The still: the drop just out of its mouth, the mimic bowed, swaying. */
const STILL_T = 5.95;

export const MIMICWHISPERER_CARD: CardSceneSpec = {
  id: 'mimicwhisperer',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 360, y: 190, r: 108 },
  // (the list row: Harold on his cushion, the mimic over its basket)
  row: { x: 90, y: 90, w: 400, h: 280 },
  budget: 4.5 * 1048576,
  textures: ['wool', 'velvet', 'paper'],
  layers: [
    { id: 'sky', depth: 0.95, box: { x: 0, y: 0, w: W, h: HZ + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'ground', depth: 0.6, box: { x: 0, y: HZ, w: W, h: H - HZ }, draw: (ctx) => ground(ctx) },
    { id: 'city', depth: 0.6, box: { x: 0, y: 150, w: W, h: HZ - 140 }, draw: (ctx, r) => city(ctx, r) },
    { id: 'stalls', depth: 0.6, box: { x: 0, y: 180, w: W, h: HZ + 24 - 180 }, draw: (ctx, r) => stalls(ctx, r) },
    { id: 'props', depth: 0.3, box: { x: 0, y: 250, w: W, h: H - 250 }, draw: (ctx, r) => props(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.3, motion: 'sprite', box: { x: 0, y: 60, w: W, h: 400 }, draw: (ctx) => {
      smoke(ctx, STILL_T);
      lanternGlow(ctx, STILL_T);
      lampGlow(ctx, STILL_T);
      scene(ctx, STILL_T);
    } },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffd8c0', 0.04, { warm: '#ffb070', cool: '#5a3a8a', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#140818', 0.5),
};

registerCardScene(MIMICWHISPERER_CARD, (k) => {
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
      ctx.save();
      ctx.translate(...k.shift(0.6));
      smoke(ctx, t);
      lanternGlow(ctx, t);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.3));
      lampGlow(ctx, t);
      scene(ctx, t);
      ctx.restore();
    },
  };
});
