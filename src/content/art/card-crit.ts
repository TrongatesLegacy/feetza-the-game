// Critical Crust's card (Common: a still; Common batch 1, the gate's CR2, the dartboard). The card gives every smack a
// better chance to crit, so the picture is the perfect throw: a pub's dartboard that is a pizza (its twenty beds the
// slices, sauce and cheese by turns; its doubles and trebles rings of pepperoni and basil; the outer bull a ring of
// basil; the bull itself one pepperoni), three darts thrown, the last dead in the bull, and the bull's pepperoni glowing
// hot from inside: a critical hit. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the bull's pepperoni (orange-red, glowing from within,
// warm on the beds round it and on the last dart's brass); the brass lamp over the board is only a soft top light into
// the amber dark of the cabinet (the darts' shadows fall down the board from it). The cabinet's open doors, at the
// edges, carry the chalk scoreboards.
//
// Far to near: the cabinet (dark oak, its open doors and their chalkboards at the edges) and the lamp's hood at the top;
// the board (pixel by pixel, in polar: beds, rings, wires, the crust, the number ring) and its shadow; the darts'
// shadows; the darts (brass barrels, pizza-slice flights); the bull's glow and a spark of the hit. All still.
//
// Scale (Common batch 2): the board and what sits on it are painted in the board's own units and drawn at BOARD_K (about
// 80% of the clear band's height), so the list strip shows the board whole; the darts are drawn on the card at their own
// size, big against it and fanned three ways so each reads on its own there.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120a08';

// ——— the board ———

/** The board's centre and its rings' radii (the board's own units: drawn scaled by BOARD_K round C): the bull, the
 *  outer bull, the treble ring, the double ring, the crust, the number ring's outer edge. */
const C: Pt = [282, 150];
/** The board's scale on the card: about 80% of the clear band's height, so the list strip shows it whole. */
const BOARD_K = 0.72;
/** Draw in the board's own units (scaled by BOARD_K round its centre). */
function onBoard(ctx: Ctx, draw: () => void): void {
  ctx.save();
  ctx.translate(C[0], C[1]);
  ctx.scale(BOARD_K, BOARD_K);
  ctx.translate(-C[0], -C[1]);
  draw();
  ctx.restore();
}
/** A point of the board (its own units) on the card. */
const onCard = (p: Pt): Pt => [C[0] + (p[0] - C[0]) * BOARD_K, C[1] + (p[1] - C[1]) * BOARD_K];
const R_BULL = 9.5;
const R_OBULL = 17;
const R_T0 = 60;
const R_T1 = 68;
const R_D0 = 95;
const R_D1 = 103;
const R_CRUST = 112;
const R_NUM = 127;
/** The beds clockwise from the top. */
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const SEG = TAU / 20;
/** Which bed a direction is in (0 at the top, clockwise), and how far in from its edges (radians). */
function bedAt(th: number): [number, number] {
  const a = (((th + Math.PI / 2 + SEG / 2) % TAU) + TAU) % TAU;
  const i = Math.floor(a / SEG);
  const f = a / SEG - i;
  return [i, Math.min(f, 1 - f) * SEG];
}

/** The one light: the bull's pepperoni, glowing. */
const L = keyLight({ x: C[0], y: C[1], col: '#ff7a2a', reach: 200, dark: '#140a10', fill: '#4a3048', hot: '#fff0d0', rimCol: '#ffc080' });
/** The lamp over the board: a soft top light (from above, warm). */
const topLight = (y: number): number => 0.55 + 0.45 * smooth(C[1] + R_NUM, C[1] - R_NUM, y);
/** The bull's glow on a point of the board. */
const bullGlow = (r: number): number => 1 / (1 + (r / 34) ** 2);

const SAUCE: RGB = hex('#8e1c12');
const CHEESE: RGB = hex('#f0d68e');
const PEPP: RGB = hex('#b02416');
const BASIL: RGB = hex('#2e7428');

function saucePx(x: number, y: number): RGB {
  let c = mul3(SAUCE, 0.85 + 0.35 * fbm(x * 0.08, y * 0.08, 3));
  // chunks of tomato, darker; oregano flecks
  c = lerp3(c, hex('#5a0c08'), 0.5 * smooth(0.6, 0.7, fbm(x * 0.2 + 4, y * 0.2, 2)));
  if (hash(Math.floor(x * 0.9), Math.floor(y * 0.9)) > 0.95) c = lerp3(c, hex('#2a3a10'), 0.8);
  // glossy: small wet highlights from the lamp above
  if (vnoise(x * 0.5, y * 0.5) > 0.82) c = add3(c, hex('#ffb0a0'), 0.35 * topLight(y));
  return c;
}
function cheesePx(x: number, y: number): RGB {
  let c = mul3(CHEESE, 0.9 + 0.15 * fbm(x * 0.06, y * 0.06, 3));
  // browned blisters: crisp-edged, darker rings
  const b = fbm(x * 0.12 + 9, y * 0.12, 3);
  c = lerp3(c, hex('#d0903a'), 0.75 * smooth(0.66, 0.69, b));
  c = lerp3(c, hex('#8a4a1a'), 0.6 * smooth(0.73, 0.76, b));
  // stretched, melty: a soft sheen
  c = add3(c, hex('#ffffff'), 0.12 * smooth(0.6, 0.9, vnoise(x * 0.15, y * 0.3)));
  return c;
}
function peppPx(x: number, y: number, edge: number): RGB {
  let c = mul3(PEPP, 0.85 + 0.3 * fbm(x * 0.1, y * 0.1, 2));
  // fat specks
  if (vnoise(x * 0.7, y * 0.7) > 0.72) c = lerp3(c, hex('#e8907a'), 0.6);
  // cupped and crisped at its edges
  c = lerp3(c, hex('#4a0a06'), 0.7 * (1 - smooth(0, 2.2, edge)));
  return c;
}
function basilPx(x: number, y: number, edge: number, along: number): RGB {
  let c = mul3(BASIL, 0.85 + 0.3 * fbm(x * 0.1, y * 0.1, 2));
  // the leaf's midrib and veins
  c = lerp3(c, hex('#8ac070'), 0.5 * Math.exp(-(((edge - 4) / 0.8) ** 2)));
  if (Math.abs(Math.sin(along * 0.9)) < 0.12) c = lerp3(c, hex('#5a9a48'), 0.5);
  // glossy, oiled
  c = add3(c, hex('#d0ffd0'), 0.2 * smooth(0.7, 0.9, vnoise(x * 0.4, y * 0.4)));
  c = lerp3(c, hex('#143a10'), 0.6 * (1 - smooth(0, 1.6, edge)));
  return c;
}

function boardPx(x: number, y: number, o: Float32Array): void {
  const dx = x - C[0];
  const dy = y - C[1];
  const r = Math.hypot(dx, dy);
  if (r > R_NUM + 1.5) return;
  const th = Math.atan2(dy, dx);
  const [bed, inBed] = bedAt(th);
  const dark = bed % 2 === 0;
  const wireBed = inBed * r;
  let c: RGB;
  if (r < R_BULL) {
    // the bull: one pepperoni, glowing hot from inside (the crit): a white-yellow heart, orange, a hot red rim, a
    // crisp cupped edge
    const t = r / R_BULL;
    c = lerp3(hex('#fffbe0'), hex('#ffb030'), smooth(0.1, 0.55, t));
    c = lerp3(c, hex('#f04818'), smooth(0.55, 0.85, t));
    c = lerp3(c, hex('#7a1008'), smooth(0.86, 0.98, t));
    if (vnoise(x * 1.1, y * 1.1) > 0.72 && t < 0.8) c = add3(c, hex('#fff0c0'), 0.35);
  } else if (r < R_OBULL) {
    c = basilPx(x, y, Math.min(r - R_BULL, R_OBULL - r), th * R_OBULL);
  } else if (r < R_D1) {
    const ring = (r > R_T0 && r < R_T1) || r > R_D0;
    if (ring) {
      const e = Math.min(r > R_D0 ? r - R_D0 : r - R_T0, r > R_D0 ? R_D1 - r : R_T1 - r, wireBed);
      c = dark ? peppPx(x, y, e) : basilPx(x, y, e, th * r);
    } else {
      c = dark ? saucePx(x, y) : cheesePx(x, y);
    }
  } else if (r < R_CRUST) {
    // the crust: golden-brown, puffed (lit on its top half), char blisters
    const t = (r - R_D1) / (R_CRUST - R_D1);
    const puff = Math.sin(t * Math.PI);
    c = lerp3(hex('#a8602a'), hex('#e0a050'), 0.3 + 0.6 * puff * (0.6 - 0.4 * Math.sin(th)));
    const ch = fbm(th * 30, t * 3, 3);
    c = lerp3(c, hex('#3a1a0a'), 0.8 * smooth(0.64, 0.68, ch));
    c = lerp3(c, hex('#f8d08a'), 0.3 * smooth(0.6, 0.9, vnoise(th * 60, t * 4)) * puff);
    c = lerp3(c, hex(INK), 0.5 * (1 - smooth(0, 1.2, Math.min(r - R_D1, R_CRUST - r))));
  } else {
    // the number ring: black sisal
    c = mul3(hex('#1a1416'), 0.85 + 0.3 * vnoise(x * 0.8, y * 0.8));
  }
  // the lamp's top light and the board's soft falloff to its lower half; the bull's glow on what's round it
  c = mul3(c, topLight(y));
  const g = bullGlow(r);
  c = add3(c, hex('#ff8a3a'), (r < R_BULL ? 0.3 : 1.3) * g * g);
  // the spider: thin steel wires round the rings and between the beds (inside the double ring), a lit top edge
  if (r > R_OBULL - 1 && r < R_D1 + 1) {
    const ringD = Math.min(...[R_BULL, R_OBULL, R_T0, R_T1, R_D0, R_D1].map((q) => Math.abs(r - q)));
    const wd = Math.min(ringD, r > R_OBULL ? wireBed : 99);
    if (wd < 1.1) c = lerp3(c, lerp3(hex('#4a4a52'), hex('#e8eef8'), sat(0.4 - dy / R_NUM) * topLight(y)), 0.9 * (1 - wd / 1.1));
  } else if (Math.abs(r - R_BULL) < 0.8) {
    c = lerp3(c, hex('#d8dee8'), 0.6);
  }
  // the board's rim: inked, a bevel lit along its top
  c = add3(c, hex('#ffd0a0'), 0.35 * Math.exp(-(((r - R_NUM + 2.5) / 1.2) ** 2)) * sat(-dy / R_NUM + 0.2));
  c = lerp3(c, hex(INK), 0.95 * smooth(R_NUM - 1.2, R_NUM + 0.5, r));
  put(o, c, smooth(R_NUM + 1.5, R_NUM + 0.3, r));
}
const BOARD_BOX = { x: C[0] - R_NUM - 4, y: C[1] - R_NUM - 4, w: 2 * R_NUM + 8, h: 2 * R_NUM + 8 };
/** The same on the card. */
const BOARD_CARD = (() => {
  const r = (R_NUM + 4) * BOARD_K;
  return { x: C[0] - r, y: C[1] - r, w: 2 * r, h: 2 * r };
})();

/** The numbers round the board: brass, raised, each turned to its bed. */
function numbers(ctx: Ctx): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 12px Fredoka, sans-serif`;
  const rn = (R_CRUST + R_NUM) / 2;
  for (let i = 0; i < 20; i++) {
    const th = -Math.PI / 2 + i * SEG;
    const x = C[0] + Math.cos(th) * rn;
    const y = C[1] + Math.sin(th) * rn;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(th + Math.PI / 2 + (Math.sin(th) > 0.2 ? Math.PI : 0));
    ctx.fillStyle = INK;
    ctx.fillText(String(ORDER[i]), 0.6, 0.8);
    ctx.fillStyle = mixHex('#c8963e', '#fff0c0', topLight(y) - 0.3);
    ctx.fillText(String(ORDER[i]), 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
const mixHex = (a: string, b: string, t: number): string => {
  const c = lerp3(hex(a), hex(b), sat(t));
  return `rgb(${c.map((v) => Math.round(v)).join(',')})`;
};

// ——— the darts ———

/** Each dart: where its point went in (on the card), the way its tail points (out from the board towards us), its
 *  length on the card. Big against the smaller board and fanned three ways (up and right, out to the right, up and left)
 *  so each reads on its own in the list strip; the last, in the bull, the biggest. */
const DARTS: { at: Pt; dir: Pt; len: number }[] = [
  { at: onCard([C[0] + 32, C[1] - 58]), dir: [0.8, -0.6], len: 90 },
  { at: onCard([C[0] + 97, C[1] + 22]), dir: [0.94, -0.34], len: 106 },
  { at: [C[0], C[1]], dir: [-0.68, -0.58], len: 122 },
];

/** A dart's shadow on the board, thrown down by the lamp above. */
function dartShadow(ctx: Ctx, d: (typeof DARTS)[number]): void {
  const [px, py] = d.at;
  const [ux, uy] = norm(d.dir);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.lineCap = 'round';
  for (const [w, a, blur] of [
    [9, 0.25, 0],
    [4, 0.45, 0],
  ] as const) {
    ctx.strokeStyle = rgba('#2a1010', a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + ux * d.len * 0.7 + blur, py + uy * d.len * 0.15 + d.len * 0.5);
    ctx.stroke();
  }
  // the flight's shadow
  ctx.fillStyle = rgba('#2a1010', 0.3);
  ctx.beginPath();
  ctx.ellipse(px + ux * d.len * 0.78, py + uy * d.len * 0.2 + d.len * 0.56, 13, 6, Math.atan2(uy, ux), 0, TAU);
  ctx.fill();
  ctx.restore();
}
const norm = (v: Pt): Pt => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** A dart: steel point, a knurled brass barrel, a coloured shaft, and a flight printed like a pizza slice; lit from above
 *  and (the last) warm from the bull below it. */
function dart(ctx: Ctx, d: (typeof DARTS)[number], hot: boolean): void {
  const [ux, uy] = norm(d.dir);
  const k = d.len / 82;
  ctx.save();
  ctx.translate(...d.at);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  // (along +x from the point at 0 to the flight's end at 82; across ±y; y < 0 is the top, towards the lamp)
  const seg = (x0: number, x1: number, r0: number, r1: number, cols: [string, string, string]) => {
    const g = ctx.createLinearGradient(0, -Math.max(r0, r1), 0, Math.max(r0, r1));
    g.addColorStop(0, cols[0]);
    g.addColorStop(0.35, cols[1]);
    g.addColorStop(1, cols[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, -r0);
    ctx.lineTo(x1, -r1);
    ctx.lineTo(x1, r1);
    ctx.lineTo(x0, r0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.stroke();
  };
  // the point (only its last bit shows; the rest is in the board)
  seg(0, 9, 1, 1.8, ['#f0f4ff', '#9aa0b0', '#3a3a48']);
  // the barrel: brass, knurled in bands
  seg(9, 36, 5, 5.4, hot ? ['#fffbe0', '#f0b848', '#ff7a2a'] : ['#fff0b8', '#d0a040', '#5a3a10']);
  ctx.strokeStyle = rgba('#5a3a10', 0.8);
  ctx.lineWidth = 0.9;
  for (let x = 13; x < 34; x += 2.6) {
    ctx.beginPath();
    ctx.moveTo(x, -5);
    ctx.lineTo(x + 1, 5);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#fffbe0', 0.85);
  ctx.fillRect(11, -4, 23, 1.5);
  if (hot) {
    // the bull's warm light on its underside
    ctx.fillStyle = rgba('#ffb060', 0.8);
    ctx.fillRect(9, 2.6, 22, 2.4);
  }
  // the shaft
  seg(36, 54, 2.5, 2.5, ['#ff8a7a', '#c0201a', '#4a0a08']);
  // the flight: two wings seen (one up, one down and narrower), each a pizza slice: cheese, pepperoni, a crust edge
  const wing = (s: number, span: number) => {
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(52, 0);
      ctx.lineTo(62, s * span);
      ctx.lineTo(82, s * span * 0.95);
      ctx.lineTo(82, 0);
      ctx.closePath();
    };
    path();
    ctx.fillStyle = s < 0 ? '#ffd45a' : '#d8a032';
    ctx.fill();
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = '#c8281a';
    for (const [px, py] of [
      [66, 0.45],
      [75, 0.7],
      [76, 0.25],
    ]) {
      ctx.beginPath();
      ctx.arc(px, s * span * py, 2.6, 0, TAU);
      ctx.fill();
    }
    // the crust along its outer edge
    ctx.fillStyle = '#a8602a';
    ctx.fillRect(62, s * span - (s > 0 ? 2.6 : 0), 22, 2.6);
    ctx.restore();
    path();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  wing(1, 12);
  wing(-1, 18);
  ctx.restore();
}

// ——— the cabinet, the lamp ———

/** The cabinet round the board: dark oak, the board's shadow on its back, its open doors at the edges with chalk
 *  scoreboards; the lamp's brass hood at the top. */
function cabinet(ctx: Ctx): void {
  // the back: oak boards, dark
  ctx.fillStyle = '#2a1810';
  ctx.fillRect(0, 0, W, H);
  texture(ctx, 'wood', (q) => q.rect(0, 0, W, H), { x: 0, y: 0, w: W, h: H }, { scale: 110, rot: Math.PI / 2, alpha: 0.85, map: 'c' });
  texture(ctx, 'wood', (q) => q.rect(0, 0, W, H), { x: 0, y: 0, w: W, h: H }, { scale: 110, rot: Math.PI / 2, alpha: 0.5 });
  ctx.strokeStyle = rgba('#0a0604', 0.7);
  ctx.lineWidth = 1.4;
  for (let x = 96; x < W - 80; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  // the open doors: their inner faces toward us in perspective at the left and right edges, a chalkboard in each
  const door = (x0: number, x1: number, flip: boolean) => {
    const yT0 = flip ? 6 : -10;
    const yT1 = flip ? -10 : 6;
    const yB0 = flip ? 294 : 310;
    const yB1 = flip ? 310 : 294;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, yT0);
    ctx.lineTo(x1, yT1);
    ctx.lineTo(x1, yB1);
    ctx.lineTo(x0, yB0);
    ctx.closePath();
    ctx.fillStyle = '#3a2214';
    ctx.fill();
    texture(ctx, 'wood', (q) => {
      q.moveTo(x0, yT0);
      q.lineTo(x1, yT1);
      q.lineTo(x1, yB1);
      q.lineTo(x0, yB0);
      q.closePath();
    }, { x: Math.min(x0, x1), y: -10, w: Math.abs(x1 - x0), h: 320 }, { scale: 90, rot: Math.PI / 2, alpha: 0.7, map: 'c' });
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    // the chalkboard inset
    const ix0 = x0 + (x1 - x0) * 0.16;
    const ix1 = x0 + (x1 - x0) * 0.84;
    const iy = (xx: number, top: boolean) => {
      const t = (xx - x0) / (x1 - x0);
      return top ? yT0 + (yT1 - yT0) * t + 40 : yB0 + (yB1 - yB0) * t - 40;
    };
    ctx.beginPath();
    ctx.moveTo(ix0, iy(ix0, true));
    ctx.lineTo(ix1, iy(ix1, true));
    ctx.lineTo(ix1, iy(ix1, false));
    ctx.lineTo(ix0, iy(ix0, false));
    ctx.closePath();
    ctx.fillStyle = '#1c2422';
    ctx.fill();
    ctx.strokeStyle = '#5a3a20';
    ctx.lineWidth = 3;
    ctx.stroke();
    // chalk: a column of scores, crossed off, and tallies
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = rgba('#f4f6f0', 0.9);
    ctx.fillStyle = rgba('#f4f6f0', 0.95);
    ctx.lineWidth = 1.4;
    ctx.font = `700 13px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    const cx = (ix0 + ix1) / 2;
    const scores = flip ? ['501', '441', '321', '180'] : ['501', '381', '261', 'BULL'];
    scores.forEach((sc, i) => {
      const y = 70 + i * 34;
      ctx.fillText(sc, cx, y);
      if (i < scores.length - 1) {
        ctx.beginPath();
        ctx.moveTo(cx - 13, y - 4);
        ctx.lineTo(cx + 13, y - 2);
        ctx.stroke();
      }
    });
    ctx.restore();
    ctx.restore();
  };
  door(0, 70, false);
  door(W - 70, W, true);
  // the lamp's soft light from above: a pool on the cabinet's back round the board, and the boards' edges caught by it
  glowAt(ctx, C[0], C[1] - 70, 240, '#ffb060', 0.2, 0.8);
  ctx.fillStyle = rgba('#ffb060', 0.25);
  for (let x = 96; x < W - 80; x += 46) if (Math.abs(x - C[0]) < 200) ctx.fillRect(x + 1.4, 0, 1, H * (1 - Math.abs(x - C[0]) / 260));
}

/** The lamp's brass hood at the top edge, its rim catching the light under it. */
function lamp(ctx: Ctx): void {
  ctx.save();
  const x = C[0];
  ctx.beginPath();
  ctx.moveTo(x - 64, 30);
  ctx.quadraticCurveTo(x, 8, x + 64, 30);
  ctx.lineTo(x + 40, -4);
  ctx.lineTo(x - 40, -4);
  ctx.closePath();
  const g = ctx.createLinearGradient(x - 60, 0, x + 60, 0);
  g.addColorStop(0, '#2a1c0c');
  g.addColorStop(0.35, '#a87a30');
  g.addColorStop(0.5, '#fff0c0');
  g.addColorStop(0.65, '#c89440');
  g.addColorStop(1, '#3a2a14');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = rgba('#fff4d0', 0.9);
  ctx.beginPath();
  ctx.ellipse(x, 29, 56, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function world(ctx: Ctx): void {
  cabinet(ctx);
  L.surround(ctx, 0.7);
  onBoard(ctx, () => boardBack(ctx));
}

/** Behind the board (its own units): its shadow on the cabinet and its thickness. */
function boardBack(ctx: Ctx): void {
  // the board's shadow on the cabinet's back, thrown down by the lamp: a soft penumbra and a firm core under its rim
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = rgba('#3a1a10', 0.5);
  ctx.beginPath();
  ctx.ellipse(C[0] + 3, C[1] + 14, R_NUM + 8, R_NUM + 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#140806', 0.75);
  ctx.beginPath();
  ctx.ellipse(C[0] + 1, C[1] + 7, R_NUM + 2, R_NUM + 2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the board's thickness: its side showing below (the slab of sisal), dark, its lower edge rimmed by the bull's warmth
  ctx.save();
  ctx.fillStyle = '#0e0a0a';
  ctx.beginPath();
  ctx.ellipse(C[0] + 1, C[1] + 5, R_NUM + 0.5, R_NUM + 0.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#a85a30', 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(C[0] + 1, C[1] + 5, R_NUM - 0.5, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.restore();
}

/** The lamp's light: a warm cone down from the hood over the board's upper half (soft, top light only). */
function cone(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 30, 0, C[1] + 40);
  g.addColorStop(0, rgba('#ffc070', 0.24));
  g.addColorStop(1, rgba('#ffc070', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(C[0] - 56, 30);
  ctx.lineTo(C[0] + 56, 30);
  ctx.lineTo(C[0] + 150, C[1] + 40);
  ctx.lineTo(C[0] - 150, C[1] + 40);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The crit (the board's own units): the bull's heat in the air, a spark at the point, crumbs knocked off the pepperoni. */
function hit(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, C[0], C[1], 54, '#ff6a20', 0.3);
  glowAt(ctx, C[0] + 3, C[1] + 3, 12, '#fff6d0', 0.7);
  ctx.restore();
  twinkle(ctx, C[0] + 8, C[1] + 7, 20, 1, 0.2, '#fff4d0');
  // crumbs knocked off the pepperoni and the crust: little chunks flying out, each with an ink edge
  for (let i = 0; i < 9; i++) {
    const a = 0.2 + i * 0.66;
    const rr = 22 + 18 * hash(i, 5);
    const x = C[0] + Math.cos(a) * rr;
    const y = C[1] + Math.sin(a) * rr * 0.85;
    const sz = 2.8 + 2 * hash(i, 6);
    ctx.fillStyle = ['#c8402a', '#f0c870', '#b8702a'][i % 3];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - sz, y);
    ctx.lineTo(x - sz * 0.2, y - sz * 0.9);
    ctx.lineTo(x + sz, y - sz * 0.3);
    ctx.lineTo(x + sz * 0.5, y + sz * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // a short speed line behind it, back towards the bull
    ctx.strokeStyle = rgba('#ffd8a0', 0.7);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * (sz + 2), y - Math.sin(a) * (sz + 2) * 0.85);
    ctx.lineTo(x - Math.cos(a) * (sz + 8), y - Math.sin(a) * (sz + 8) * 0.85);
    ctx.stroke();
  }
}


export const CRIT_CARD: CardSceneSpec = {
  id: 'crit',
  frame: 'window',
  motion: 'still',
  focus: { x: C[0] + 8, y: C[1], r: 110 },
  budget: 1.5 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'board', box: BOARD_CARD, draw: (ctx) => onBoard(ctx, () => pixels(ctx, BOARD_BOX, boardPx, 2)) },
    { id: 'numbers', draw: (ctx) => onBoard(ctx, () => numbers(ctx)) },
    { id: 'cone', draw: (ctx) => cone(ctx) },
    {
      id: 'shadows',
      draw(ctx) {
        for (const d of DARTS) dartShadow(ctx, d);
      },
    },
    {
      id: 'darts',
      draw(ctx) {
        dart(ctx, DARTS[0], false);
        dart(ctx, DARTS[1], false);
        dart(ctx, DARTS[2], true);
      },
    },
    {
      id: 'hit',
      draw: (ctx) => onBoard(ctx, () => hit(ctx)),
    },
    { id: 'lamp', draw: (ctx) => lamp(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.3, cool: 0.4, sat: 0.14 }),
  shade: L.shade({ w: W, h: H }, 0.55, 0.38),
};

registerCardScene(CRIT_CARD);
