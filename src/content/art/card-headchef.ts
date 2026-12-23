// Head Chef's card (Legendary: full art, layered, tilting): the circus cannon (run 14's concept gate, HC2). Inside a big
// top at night, from the sawdust of the ring: the tent's red and cream stripes run up to the king pole, the benches and
// the crowd a soft blur round the far side, two spotlights sweeping. A cannon shaped like a giant chef's toque (its band
// at the breech, its pleats along the barrel, its puffed crown the muzzle) sits on a gilded carriage, Tattoo Tony's toes
// peeking out of it. The drumroll, the spotlights find it, the fuse, BANG: Tony flies up across the tent, and at the top
// of his arc, with a puff, he's two; both land in two nets at once, bounce and take their bow under a burst of confetti.
// Blackout; the lights come up on the cannon loaded again. Far to near: the tent and the crowd (depth 1), the ring and
// its sawdust (0.6), the nets' poles (0.5), the cannon (0.4), the flight, the beams and the confetti (the top drawing).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { billows } from '../../art/scene/fx';
import { type R, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('headchef');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The king pole's top (the stripes' apex), the tent's eave (where the roof meets the sidewall), the ring's far curb. */
const APEX = { x: 300, y: -120 };
const EAVE = 250;
const CURB = 404;
/** The cannon: its breech on the carriage, the barrel's angle (up and to the right), its length; the muzzle. */
const GUN = { x: 112, y: 400, ang: -0.62, len: 150, r: 34 };
const MUZZLE = { x: GUN.x + Math.cos(GUN.ang) * GUN.len, y: GUN.y + Math.sin(GUN.ang) * GUN.len };
/** The two nets (their middles) and where the split happens. */
const NETS = [
  { x: 368, y: 262, w: 92 },
  { x: 462, y: 238, w: 92 },
];
const SPLIT = { x: 290, y: 146 };
const TONY_W = 106;

// ——— the beats ———
const T = { roll: 0.2, fuse: 0.95, bang: 1.4, split: 2.2, land: 3.1, bow0: 4.2, bow1: 5.2, dark0: 6.35, dark1: 6.7, up0: 6.95, up1: 7.6 };

// ——— the tent ———

function tent(ctx: Ctx, r: R): void {
  // the roof: stripes running up to the pole, lost in the dark at the top
  ctx.fillStyle = '#12080a';
  ctx.fillRect(0, 0, W, EAVE + 10);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const x0 = -260 + (i / n) * (W + 520);
    const x1 = -260 + ((i + 1) / n) * (W + 520);
    const g = ctx.createLinearGradient(0, 0, 0, EAVE);
    const red = i % 2 === 0;
    g.addColorStop(0, red ? '#2a0a0c' : '#2a2420');
    g.addColorStop(0.6, red ? '#7a1a18' : '#a8987a');
    g.addColorStop(1, red ? '#8a2420' : '#c8b490');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(APEX.x, APEX.y);
    ctx.lineTo(x0, EAVE + 4);
    ctx.lineTo(x1, EAVE + 4);
    ctx.closePath();
    ctx.fill();
  }
  // the canvas sags between the seams: soft shade along each seam
  ctx.strokeStyle = rgba('#0a0406', 0.5);
  ctx.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    const x0 = -260 + (i / n) * (W + 520);
    ctx.beginPath();
    ctx.moveTo(APEX.x, APEX.y);
    ctx.quadraticCurveTo((APEX.x + x0) / 2 + 6, (APEX.y + EAVE) / 2 + 10, x0, EAVE + 4);
    ctx.stroke();
  }
  // the dark up in the roof, a few rigging lines and a trapeze hanging still
  const dg = ctx.createLinearGradient(0, 0, 0, EAVE);
  dg.addColorStop(0, rgba('#06030a', 0.85));
  dg.addColorStop(0.5, rgba('#06030a', 0.3));
  dg.addColorStop(1, rgba('#06030a', 0));
  ctx.fillStyle = dg;
  ctx.fillRect(0, 0, W, EAVE);
  ctx.strokeStyle = rgba('#c8b490', 0.25);
  ctx.lineWidth = 1;
  for (const [x0, y0, x1, y1] of [
    [20, 20, 300, 0],
    [540, 30, 300, 0],
    [180, 0, 180, 70],
    [224, 0, 224, 70],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#d8c090', 0.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(176, 70);
  ctx.lineTo(228, 70);
  ctx.stroke();
  ctx.save();
  ctx.translate(320, 170);
  ctx.scale(1.4, 0.8);
  const ag = ctx.createRadialGradient(0, 0, 20, 0, 0, 170);
  ag.addColorStop(0, rgba('#1a0810', 0.4));
  ag.addColorStop(1, rgba('#1a0810', 0));
  ctx.fillStyle = ag;
  ctx.fillRect(-200, -200, 400, 400);
  ctx.restore();
  // the eave: a scalloped valance round the top of the sidewall, gold trim
  for (let x = -10; x < W + 10; x += 28) {
    ctx.fillStyle = (x / 28) % 2 < 1 ? '#8a1c18' : '#c8b088';
    ctx.beginPath();
    ctx.moveTo(x, EAVE);
    ctx.lineTo(x + 28, EAVE);
    ctx.quadraticCurveTo(x + 14, EAVE + 22, x, EAVE);
    ctx.fill();
  }
  ctx.strokeStyle = '#d8a840';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, EAVE);
  ctx.lineTo(W, EAVE);
  ctx.stroke();
  // the stands round the far side: benches rising in tiers, the crowd a soft blur, a few faces of light (programmes, a
  // flash, popcorn)
  softly(ctx, { x: 0, y: EAVE, w: W, h: CURB - EAVE + 10 }, (g) => {
    g.fillStyle = '#1a0e12';
    g.fillRect(0, EAVE, W, CURB - EAVE + 10);
    for (let row = 0; row < 7; row++) {
      const y = EAVE + 20 + row * 19;
      g.fillStyle = row % 2 ? '#2a1a1e' : '#3a2226';
      g.fillRect(0, y + 10, W, 6);
      for (let x = r() * 12; x < W; x += 9 + r() * 7) {
        const c = mix('#4a3440', '#a88070', r() * 0.6);
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(x, y + 4, 4, 6, 0, 0, TAU);
        g.fill();
        if (r() < 0.06) {
          g.fillStyle = r() < 0.5 ? '#f4e0a0' : '#ffffff';
          g.fillRect(x - 2, y + 2, 4, 3);
        }
      }
    }
  }, 0.33);
  // the stands in the dark beyond the light, warmer at the middle where the beams fall
  const sg = ctx.createRadialGradient(300, CURB, 30, 300, CURB, 360);
  sg.addColorStop(0, rgba('#ff9a50', 0.08));
  sg.addColorStop(0.5, rgba('#0a0408', 0.2));
  sg.addColorStop(1, rgba('#0a0408', 0.65));
  ctx.fillStyle = sg;
  ctx.fillRect(0, EAVE + 10, W, CURB - EAVE);
}

/** The ring: its curb (red, gold-banded, the far side's curve), the sawdust inside raked in arcs, the spotlights' pool
 *  on it, footprints and a few scattered bits; darker towards us, calm under the text. */
function ring(ctx: Ctx, r: R): void {
  const cx = 300;
  const cy = CURB + 150;
  // the sawdust
  const g = ctx.createLinearGradient(0, CURB, 0, H);
  g.addColorStop(0, '#a87a48');
  g.addColorStop(0.4, '#8a6034');
  g.addColorStop(1, '#4a3018');
  ctx.fillStyle = g;
  ctx.fillRect(0, CURB - 6, W, H - CURB + 6);
  // grain: flecks of shaving, lit and shaded
  for (let i = 0; i < 2200; i++) {
    const y = CURB + r() ** 0.8 * (H - CURB);
    const k = (y - CURB) / (H - CURB);
    ctx.fillStyle = rgba(r() < 0.5 ? '#e8c890' : '#3a2410', 0.18 + r() * 0.2);
    ctx.fillRect(r() * W, y, 1 + k * 2.5, 0.8 + k * 1.2);
  }
  // rake marks in arcs round the ring
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) {
    const rx = 260 + i * 30;
    ctx.strokeStyle = rgba(i % 2 ? '#3a2410' : '#d8b080', 0.3);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 0.3, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  // the spotlight's pool on the sawdust under the cannon (it stays lit there all loop, the beams moving over it)
  ctx.save();
  ctx.translate(170, 450);
  ctx.scale(1, 0.32);
  const pg = ctx.createRadialGradient(0, 0, 10, 0, 0, 200);
  pg.addColorStop(0, rgba('#fff0c8', 0.4));
  pg.addColorStop(0.6, rgba('#ffd890', 0.12));
  pg.addColorStop(1, rgba('#ffd890', 0));
  ctx.fillStyle = pg;
  ctx.fillRect(-220, -220, 440, 440);
  ctx.restore();
  // footprints across it
  for (let i = 0; i < 8; i++) {
    const x = 230 + i * 34 + (i % 2) * 8;
    const y = 490 + i * 10;
    ctx.fillStyle = rgba('#3a2410', 0.4);
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 3.5, 0.2, 0, TAU);
    ctx.fill();
  }
  // the curb: the far side of the ring's wall, its top lit, gold bands
  ctx.fillStyle = '#5a0e10';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 420, 160, 0, Math.PI * 1.06, Math.PI * 1.94);
  ctx.ellipse(cx, cy - 14, 420, 160, 0, Math.PI * 1.94, Math.PI * 1.06, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d8a840';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 14, 420, 160, 0, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe0a0', 0.4);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 7, 420, 160, 0, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();
  // the near curb across the bottom corner and a circus tub standing in the sawdust, out of focus near us
  ctx.fillStyle = '#5a0e10';
  ctx.beginPath();
  ctx.ellipse(300, 1060, 520, 480, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.lineTo(W + 20, H + 20);
  ctx.lineTo(-20, H + 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c89030';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(300, 1060, 520, 480, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  softly(ctx, { x: 420, y: 440, w: 140, h: 160 }, (g) => {
    const tx = 500;
    const ty = 500;
    g.fillStyle = '#6a1010';
    g.fillRect(tx - 40, ty, 80, 70);
    g.fillStyle = '#9a2018';
    g.beginPath();
    g.ellipse(tx, ty, 40, 10, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#d8a840';
    g.fillRect(tx - 40, ty + 8, 80, 5);
    g.fillRect(tx - 40, ty + 56, 80, 5);
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k / 10) * TAU;
      const rr = k % 2 ? 7 : 16;
      g.lineTo(tx - 6 + Math.cos(a) * rr, ty + 34 + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  }, 0.4);
  softly(ctx, { x: 0, y: 460, w: 200, h: 140 }, (g) => {
    g.strokeStyle = '#d8a840';
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(70, 530, 46, 52, -0.25, 0, TAU);
    g.stroke();
    const bg = g.createRadialGradient(150, 548, 4, 160, 560, 30);
    bg.addColorStop(0, '#6ab0ff');
    bg.addColorStop(1, '#1a3a8a');
    g.fillStyle = bg;
    g.beginPath();
    g.arc(160, 560, 28, 0, TAU);
    g.fill();
    g.fillStyle = '#f4f0e0';
    g.fillRect(132, 556, 56, 7);
  }, 0.4);
  // the near dark: the ring's edge out of the light
  const ng = ctx.createLinearGradient(0, 480, 0, H);
  ng.addColorStop(0, rgba('#100806', 0));
  ng.addColorStop(1, rgba('#100806', 0.55));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 480, W, H - 480);
}

/** The nets' poles and guy ropes (the nets themselves are drawn live, sagging as Tony lands). */
function poles(ctx: Ctx): void {
  for (const n of NETS) {
    // the net's shadow on the sawdust under it
    ctx.save();
    ctx.translate(n.x + 10, CURB + 34);
    ctx.scale(1, 0.18);
    const sg = ctx.createRadialGradient(0, 0, 4, 0, 0, n.w * 0.7);
    sg.addColorStop(0, rgba('#1a0c04', 0.45));
    sg.addColorStop(1, rgba('#1a0c04', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(-n.w, -n.w, n.w * 2, n.w * 2);
    ctx.restore();
    for (const s of [-1, 1]) {
      const x = n.x + (s * n.w) / 2;
      ctx.strokeStyle = '#d8c8a0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, n.y - 4);
      ctx.lineTo(x + s * 2, CURB + 30);
      ctx.stroke();
      ctx.strokeStyle = rgba('#2a1a10', 0.6);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 1.5, n.y - 4);
      ctx.lineTo(x + 1.5 + s * 2, CURB + 30);
      ctx.stroke();
      // its weighted foot: a red-and-gold drum
      ctx.fillStyle = '#7a1414';
      ctx.fillRect(x + s * 2 - 7, CURB + 22, 14, 10);
      ctx.fillStyle = '#d8a840';
      ctx.fillRect(x + s * 2 - 7, CURB + 22, 14, 2);
    }
  }
}

// ——— the cannon ———

/** The cannon: a carriage of red lacquer and gold scrolls on two spoked wheels, and on it the barrel, a giant chef's
 *  toque on its side: its band at the breech, its pleats running along it, its puffed crown flaring at the muzzle, the
 *  bore dark in it. Lit by the spotlight from above. Painted as a still layer. */
function cannon(ctx: Ctx, r: R): void {
  const { x, y, ang, len, r: br } = GUN;
  // its shadow on the sawdust
  ctx.save();
  ctx.translate(x + 30, y + 26);
  ctx.scale(1, 0.25);
  const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, 120);
  sg.addColorStop(0, rgba('#1a0c04', 0.6));
  sg.addColorStop(1, rgba('#1a0c04', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(-130, -130, 260, 260);
  ctx.restore();
  // the barrel: a toque on its side
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // the pleated body, widening to the crown
  const body = new Path2D();
  body.moveTo(0, -br);
  body.lineTo(len * 0.72, -br * 1.08);
  body.lineTo(len * 0.72, br * 1.08);
  body.lineTo(0, br);
  body.closePath();
  const bg = ctx.createLinearGradient(0, -br, 0, br);
  bg.addColorStop(0, '#fffcf4');
  bg.addColorStop(0.4, '#ece6da');
  bg.addColorStop(1, '#8a8478');
  ctx.fillStyle = bg;
  ctx.fill(body);
  // pleats along it
  for (let i = -5; i <= 5; i++) {
    const v = i / 5.5;
    ctx.strokeStyle = rgba('#7a7468', 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4, v * br);
    ctx.lineTo(len * 0.72, v * br * 1.08);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.4);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(4, v * br - 2.5);
    ctx.lineTo(len * 0.72, v * br * 1.08 - 2.5);
    ctx.stroke();
  }
  // the crown: one puffed mushroom of cloth flaring round the muzzle, gathered into soft folds, lit from above
  const cx0 = len * 0.8;
  const cg = ctx.createRadialGradient(cx0 - 6, -br * 0.9, 4, cx0, 0, br * 1.5);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.55, '#ece6da');
  cg.addColorStop(1, '#8a8478');
  ctx.fillStyle = cg;
  ctx.beginPath();
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * TAU;
    const bulge = 1 + 0.07 * Math.sin(a * 6);
    const px = cx0 + Math.cos(a) * 24 * bulge;
    const py = Math.sin(a) * br * 1.38 * bulge;
    k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#7a7468', 0.4);
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) / 6) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx0 - 14, Math.sin(a) * br * 0.9);
    ctx.quadraticCurveTo(cx0 + 4, Math.sin(a) * br * 1.3, cx0 + 20, Math.sin(a) * br * 1.1);
    ctx.stroke();
  }
  // the bore
  ctx.fillStyle = '#0a0806';
  ctx.beginPath();
  ctx.ellipse(len, 0, 9, br * 0.78, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#fffaf0', 0.8);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(len, 0, 9, br * 0.78, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  // the band at the breech, a gold rim
  ctx.fillStyle = '#e8e2d6';
  ctx.fillRect(-14, -br * 1.02, 18, br * 2.04);
  ctx.fillStyle = rgba('#7a7468', 0.5);
  ctx.fillRect(-14, br * 0.3, 18, br * 0.72);
  ctx.fillStyle = '#c89030';
  ctx.fillRect(-18, -br * 1.04, 4, br * 2.08);
  ctx.restore();
  // the carriage: a red lacquered cheek with a gold scroll, the axle, two wheels
  ctx.fillStyle = '#7a1414';
  ctx.beginPath();
  ctx.moveTo(x - 50, y + 22);
  ctx.lineTo(x + 40, y + 22);
  ctx.lineTo(x + 26, y - 14);
  ctx.lineTo(x - 30, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d8a840';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 40, y + 16);
  ctx.bezierCurveTo(x - 20, y - 4, x + 10, y + 20, x + 30, y + 4);
  ctx.stroke();
  for (const wx of [x - 30, x + 36]) wheel(ctx, r, wx, y + 26, 26);
}

function wheel(ctx: Ctx, r: R, x: number, y: number, rad: number): void {
  ctx.strokeStyle = '#2a0a08';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#c89030';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, rad - 1, Math.PI * 1.1, Math.PI * 1.7);
  ctx.stroke();
  ctx.strokeStyle = '#8a1a14';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + r() * 0.05;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (rad - 3), y + Math.sin(a) * (rad - 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#d8a840';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, TAU);
  ctx.fill();
}

// ——— Tony ———

/** The spotlights from above and behind: a hot white rim along his top, the tent's red in his shade, warm sawdust light
 *  from below. */
const TONY_LIGHT: FootLight = {
  key: { from: [-0.6, -0.8], lit: '#ffe8cc', shade: '#6a4a68' },
  bounce: { col: '#ffb880', a: 0.2, h: 0.3 },
  rims: [
    { from: [0.4, -1], col: '#fff0d8', w: 3, soft: 1, a: 0.55 },
    { from: [1, 0.3], col: '#8a9ad8', w: 3, soft: 1.2, a: 0.5 },
  ],
  fade: [230, 150],
};
const feetC = C.map<string, LitFoot>();
type Stance = 'thrown' | 'awe';
function* footSteps(stance: Stance): Generator<void, LitFoot> {
  const got = feetC.get(stance);
  if (got) return got;
  const f = yield* litFootSteps('tony', STANCES[stance].pose, TONY_W, { leg: 230, light: TONY_LIGHT });
  feetC.set(stance, f);
  return f;
}
function footNow(stance: Stance): LitFoot {
  const g = footSteps(stance);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}

/** A foot's silhouette in the tent's shadow colour, for the shadow it throws on the canvas. Painted once. */
const shadowC = C.slot<LitFoot>();
function shadowOf(f: LitFoot): LitFoot {
  if (shadowC.v) return shadowC.v;
  const [c, x] = makeCanvas(f.canvas.width, f.canvas.height);
  x.drawImage(f.canvas, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#1a0408';
  x.fillRect(0, 0, c.width, c.height);
  return (shadowC.v = { ...f, canvas: c });
}

/** Where a flier is at t (its middle) and how far it has tumbled: up from the muzzle to the split, then each of the two
 *  down into its net. */
function flight(t: number, which: number): { x: number; y: number; rot: number } {
  if (t < T.split) {
    const u = sat((t - T.bang) / (T.split - T.bang));
    const e = 1 - (1 - u) * (1 - u);
    return { x: lerp(MUZZLE.x, SPLIT.x, u), y: lerp(MUZZLE.y, SPLIT.y, e), rot: GUN.ang + Math.PI / 2 + u * Math.PI };
  }
  const n = NETS[which];
  const u = sat((t - T.split) / (T.land - T.split));
  // (the puff throws them apart at once: one up and back, one on and down)
  const apart = sstep(0, 0.12, u) * (1 - u);
  const x = lerp(SPLIT.x, n.x, u) + (which ? 46 : -58) * apart;
  const y = lerp(SPLIT.y, n.y - 22, u * u) - 30 * u * (1 - u) * (which ? 1.6 : 0.6) + (which ? -34 : 30) * apart;
  return { x, y, rot: GUN.ang + Math.PI * 1.5 + u * Math.PI * (1.5 + which * 0.25) };
}

/** How far a net sags at t (its bounce after the landing). */
function sagAt(t: number, which: number): number {
  if (t < T.land || t > T.dark1) return 0;
  const k = t - T.land - which * 0.04;
  if (k < 0) return 0;
  return 22 * Math.exp(-k * 2.6) * Math.cos(k * 9) + 6 * sstep(0, 0.4, k) * (1 - sstep(T.bow1, T.dark0, t));
}

function nets(ctx: Ctx, t: number): void {
  for (const [i, n] of NETS.entries()) {
    const sag = 10 + sagAt(t, i);
    const x0 = n.x - n.w / 2;
    const x1 = n.x + n.w / 2;
    const at = (v: number, d: number) => ({ x: lerp(x0, x1, v), y: n.y + Math.sin(v * Math.PI) * sag + d });
    ctx.strokeStyle = rgba('#e8dcc0', 0.75);
    ctx.lineWidth = 1;
    // the mesh: rows along it, and diagonals
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const p = at(k / 12, row * 4 - 6);
        k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
      ctx.stroke();
    }
    for (let k = 0; k <= 12; k++) {
      const a = at(k / 12, -6);
      const b = at(Math.min(1, k / 12 + 0.06), 6);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // the rope along its rim, lit
    ctx.strokeStyle = '#f4e8c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k <= 12; k++) {
      const p = at(k / 12, -6);
      k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

/** Tony: toes peeking from the muzzle, the flight, the split, in the nets bouncing, the bow. */
function tony(ctx: Ctx, t: number): void {
  const lights = 1 - sstep(T.dark0, T.dark1, t);
  if (t < T.bang || t > T.up0) {
    // loaded: his toes out of the bore, wiggling with the drumroll
    if (t > T.dark1 && t < T.up0) return;
    const f = footNow('awe');
    const wig = Math.sin((t / LOOP) * TAU * 20) * 0.03 * (t < T.bang ? sstep(T.roll, T.fuse, t) : 0);
    ctx.save();
    ctx.translate(MUZZLE.x, MUZZLE.y);
    // (the barrel's way out is down this frame: only his toes past the bore's mouth show)
    ctx.rotate(GUN.ang - Math.PI / 2 + wig);
    ctx.beginPath();
    ctx.rect(-TONY_W, -2, TONY_W * 2, TONY_W);
    ctx.clip();
    drawLitFoot(ctx, f, STANCES.rest, 0, 16, TONY_W * 0.62);
    ctx.restore();
    return;
  }
  for (let i = 0; i < (t < T.split ? 1 : 2); i++) {
    if (t < T.land) {
      const p = flight(t, i);
      const f = footNow('thrown');
      // his shadow thrown on the tent's canvas by the spotlight, down and to the right
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.translate(p.x + 16, p.y + 22);
      ctx.rotate(p.rot);
      drawLitFoot(ctx, shadowOf(f), { tilt: 0, sx: 1.05, sy: 1.05, lift: 0 }, 0, TONY_W * 0.55, TONY_W);
      ctx.restore();
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, 0, TONY_W * 0.55, TONY_W);
      ctx.restore();
      continue;
    }
    // in the net: sitting in its sag, bouncing, then the bow (a deep tip forward and back)
    const n = NETS[i];
    const sag = 10 + sagAt(t, i);
    const bow = Math.sin(sstep(T.bow0 + i * 0.12, T.bow1 + i * 0.12, t) * Math.PI);
    const f = footNow('awe');
    ctx.save();
    ctx.globalAlpha = lights;
    const squash = Math.max(0, sagAt(t, i)) / 28;
    drawLitFoot(ctx, f, { tilt: (i ? -1 : 1) * 0.06 + 0.38 * bow * (i ? -1 : 1), sx: 1 + 0.1 * squash, sy: 1 - 0.08 * bow - 0.12 * squash, lift: 0 }, n.x, n.y + sag - 2, TONY_W);
    ctx.restore();
    // the net's front over his toes: he's in it, not on it
    ctx.strokeStyle = rgba('#f4e8c8', 0.7);
    ctx.lineWidth = 1.2;
    {
      const row = 1;
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const v = k / 12;
        const px = lerp(n.x - n.w / 2, n.x + n.w / 2, v);
        const py = n.y + Math.sin(v * Math.PI) * sag - 2 + row * 5;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
  }
}

/** The confetti's pieces: each its own place, speed and start (worked out once). */
const CONFETTI = Array.from({ length: 46 }, (_, i) => {
  const rr = rng(300 + i);
  return { dx: (rr() - 0.5) * 420, v: 60 + rr() * 50, y0: rr() * 60 };
});

/** The bang: a flash at the muzzle, a smoke ring and a cloud of flour rolling off; the split's puff at the top of the
 *  arc; the confetti burst over the bow. */
function bursts(ctx: Ctx, t: number): void {
  const B = billows('#f4ece0');
  const k = t - T.bang;
  if (k > -0.45 && k < 0) {
    // the fuse burning at the breech
    const fx = GUN.x - 16;
    const fy = GUN.y - 30;
    glowFast(ctx, fx, fy, 14, '#ffc060', 0.9);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) ctx.fillRect(fx + Math.sin(t * 50 + i) * 6, fy - Math.abs(Math.cos(t * 40 + i)) * 8, 1.5, 1.5);
  }
  if (k >= 0 && k < 1.6) {
    const a = 1 - k / 1.6;
    glowFast(ctx, MUZZLE.x, MUZZLE.y, 80 * (1 - k), '#fff0c0', 0.9 * Math.exp(-k * 6));
    for (let i = 0; i < 9; i++) {
      const d = 10 + k * (40 + i * 8);
      const ang = GUN.ang + (i - 4) * 0.22;
      const s = 44 + k * 80;
      ctx.globalAlpha = 0.7 * a;
      ctx.drawImage(B[i % B.length], MUZZLE.x + Math.cos(ang) * d - s / 2, MUZZLE.y + Math.sin(ang) * d - s / 2 - k * 16, s, s);
    }
    ctx.globalAlpha = 1;
  }
  const ks = t - T.split;
  if (ks >= 0 && ks < 1) {
    const a = 1 - ks;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU;
      const s = 36 + ks * 60;
      ctx.globalAlpha = 0.85 * a;
      ctx.drawImage(B[i % B.length], SPLIT.x + Math.cos(ang) * ks * 30 - s / 2, SPLIT.y + Math.sin(ang) * ks * 20 - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    glowFast(ctx, SPLIT.x, SPLIT.y, 70, '#fff4d0', 0.9 * Math.exp(-ks * 5));
  }
  // confetti over the bow: falling, turning, in the beams' light
  const kc = t - T.bow0;
  if (kc > 0 && t < T.dark1 + 0.2) {
    ctx.globalAlpha = 1 - sstep(T.dark0, T.dark1 + 0.2, t);
    const cols = ['#ff4a4a', '#ffd040', '#4ad0ff', '#ffffff', '#ff8ad8'];
    for (const [i, { dx, v, y0 }] of CONFETTI.entries()) {
      const x = 300 + dx + Math.sin(kc * 3 + i) * 10;
      const y = -10 + kc * v + y0;
      const turn = Math.sin(kc * 8 + i);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn * 1.2 + i);
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(-4, -1.5, 8, 3 * Math.abs(turn) + 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

/** A spotlight's drift at t (whole cycles of the loop): how far its aim wanders across and down, its pool's swell. */
function drift(t: number, i: number): [number, number, number] {
  const q = t / LOOP;
  return [
    9 * Math.sin(TAU * (3 * q + i * 0.37)) + 4 * Math.sin(TAU * (7 * q + i * 0.61)) + 2.5 * Math.sin(TAU * (13 * q + i * 0.43)),
    6 * Math.sin(TAU * (2 * q + i * 0.53 + 0.2)) + 3 * Math.sin(TAU * (5 * q + i * 0.29)),
    0.18 * Math.sin(TAU * (4 * q + i * 0.5)),
  ];
}

/** The two spotlights: beams from the top corners, sweeping during the drumroll, finding the cannon, then following him
 *  up and over into the nets; dimmed in the blackout. Held by hand up in the rig, never quite still: each drifts a
 *  little round where it points and its pool breathes (whole cycles of the loop), so the cannon's light lives as it
 *  waits through the lights coming up and the wrap. */
function beams(ctx: Ctx, t: number): void {
  const lights = 1 - sstep(T.dark0, T.dark1, t) * (1 - sstep(T.up0, T.up1, t));
  if (lights < 0.02) return;
  // where each points
  const sweep = (i: number) => {
    if (t < T.fuse) {
      // (on the cannon as the loop starts, off sweeping the tent, back on it by the fuse)
      const k = Math.max(sstep(T.roll, T.fuse, t), 1 - sstep(0, T.roll + 0.15, t));
      const wander = { x: 300 + Math.sin(t * 3 + i * 2) * 180, y: 330 + Math.cos(t * 2.3 + i) * 60 };
      return { x: lerp(wander.x, MUZZLE.x - 20, k), y: lerp(wander.y, MUZZLE.y + 30, k) };
    }
    if (t < T.bang) return { x: MUZZLE.x - 20, y: MUZZLE.y + 30 };
    if (t < T.land) return flight(t, i);
    if (t < T.up0) return { x: NETS[i].x, y: NETS[i].y };
    // (back to the cannon as the lights come up)
    return { x: MUZZLE.x - 20, y: MUZZLE.y + 30 };
  };
  for (let i = 0; i < 2; i++) {
    const src = i ? { x: W + 40, y: -30 } : { x: -40, y: -20 };
    const p = sweep(i);
    // (each drift taken from where it was at the still's moment, so the still is as it was)
    const [ox, oy, br] = drift(t, i);
    const [sx0, sy0, sb0] = drift(STILL_T, i);
    p.x += ox - sx0;
    p.y += oy - sy0;
    const breathe = 1 + br - sb0;
    const dx = p.x - src.x;
    const dy = p.y - src.y;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    const wEnd = 32 * (1 + 0.06 * (Math.sin(TAU * ((3 * t) / LOOP + i * 0.21)) - Math.sin(TAU * ((3 * STILL_T) / LOOP + i * 0.21))));
    const g = ctx.createLinearGradient(src.x, src.y, p.x, p.y);
    g.addColorStop(0, rgba('#fff8e8', 0.04 * lights));
    g.addColorStop(1, rgba('#fff8e8', 0.22 * lights * breathe));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(src.x - nx * 6, src.y - ny * 6);
    ctx.lineTo(p.x - nx * wEnd, p.y - ny * wEnd);
    ctx.lineTo(p.x + nx * wEnd, p.y + ny * wEnd);
    ctx.lineTo(src.x + nx * 6, src.y + ny * 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    glowFast(ctx, p.x, p.y + 30, 50, '#fff4dc', 0.06 * lights * breathe);
  }
}

/** The blackout and the lights coming up. */
function blackout(ctx: Ctx, t: number): void {
  const d = sstep(T.dark0, T.dark1, t) * (1 - sstep(T.up0, T.up1, t));
  if (d < 0.01) return;
  ctx.fillStyle = rgba('#05020a', 0.62 * d);
  ctx.fillRect(0, 0, W, H);
}

/** The crowd's flashbulbs: each one's place and beat (worked out once). */
const BULBS = Array.from({ length: 12 }, (_, i) => {
  const rr = rng(900 + i);
  return { x: 20 + rr() * 520, y: EAVE + 24 + rr() * 120, ph: rr() };
});

/** Flashes going off across the stands in the blackout: where (the upper stands, clear of the cannon and the nets: they're
 *  drawn over the blackout), and when. */
const DARK_FLASH: [number, number, number][] = [
  [70, EAVE + 22, 6.5],
  [540, EAVE + 32, 6.6],
  [292, EAVE + 18, 6.69],
  [128, EAVE + 42, 6.77],
  [524, EAVE + 50, 6.85],
  [294, EAVE + 46, 6.93],
  [36, EAVE + 40, 7.01],
];

/** The crowd's flashes going off as he flies and as they bow, and in the blackout (cameras in the dark), and dust
 *  drifting in the beams, bobbing in place (seamless). */
function crowdLife(ctx: Ctx, t: number): void {
  const dark = sstep(T.dark0, T.dark1, t) * (1 - sstep(T.up0, T.up1, t));
  const hot = Math.max(sstep(T.bang, T.bang + 0.3, t) * (1 - sstep(T.bow1, T.dark0, t)), 0.8 * dark);
  for (const [i, { x, y, ph }] of BULBS.entries()) {
    const k = ((t / LOOP) * (2 + (i % 3)) + ph) % 1;
    const pop = Math.exp(-k * 16) * (0.25 + 0.75 * hot);
    if (pop > 0.05) glowFast(ctx, x, y, 14, '#ffffff', 0.8 * pop);
  }

  const lights = 1 - sstep(T.dark0, T.dark1, t) * (1 - sstep(T.up0, T.up1, t));
  ctx.fillStyle = rgba('#fff4dc', 0.5 * lights);
  for (let i = 0; i < 30; i++) {
    const ph = ((t / LOOP) * (1 + (i % 2)) + i * 0.137) % 1;
    const x = 100 + ((i * 0.618) % 1) * 360 + Math.sin(ph * TAU + i) * 8;
    // (bobbing round where the still has it: a wrap of its phase never moves it)
    const phS = ((STILL_T / LOOP) * (1 + (i % 2)) + i * 0.137) % 1;
    const y = 40 + ((i * 0.37 + phS * 0.2) % 1) * 300 + 10 * (Math.sin(ph * TAU + i * 1.3) - Math.sin(phS * TAU + i * 1.3));
    ctx.fillRect(x, y, 1.2, 1.2);
  }
}

/** A ripple of flashes across the stands as the lights go, one after another through the dark (over the blackout: a
 *  camera's flash is the brightest thing there): a hot core in a soft halo, dying away. */
function darkFlashes(ctx: Ctx, t: number): void {
  for (const [x, y, t0] of DARK_FLASH) {
    const u = t - t0;
    if (u <= 0 || u >= 0.5) continue;
    const e = Math.exp(-u * 9);
    glowFast(ctx, x, y, 18, '#ffffff', 0.6 * e);
    glowFast(ctx, x, y, 5, '#ffffff', 0.9 * e);
  }
}

function scene(ctx: Ctx, t: number): void {
  crowdLife(ctx, t);
  // (the beams under the fliers, so they don't wash them out)
  beams(ctx, t);
  nets(ctx, t);
  tony(ctx, t);
  bursts(ctx, t);
  blackout(ctx, t);
  darkFlashes(ctx, t);
}

/** The still: the split at the top of the arc, both Tonys flying for their nets. */
const STILL_T = 2.38;

export const HEAD_CHEF_CARD: CardSceneSpec = {
  id: 'headchef',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 330, y: 186, r: 104 },
  // (the list row: the cannon, Tony and his double over it, the nets)
  row: { x: 60, y: 80, w: 400, h: 330 },
  budget: 4.5 * 1048576,
  layers: [
    { id: 'tent', depth: 1, box: { x: 0, y: 0, w: W, h: CURB + 12 }, draw: (ctx, r) => tent(ctx, r) },
    { id: 'ring', depth: 0.6, box: { x: 0, y: CURB - 24, w: W, h: H - CURB + 24 }, draw: (ctx, r) => ring(ctx, r) },
    { id: 'poles', depth: 0.5, box: { x: 300, y: 220, w: W - 300, h: CURB - 180 }, draw: (ctx) => poles(ctx) },
    { id: 'cannon', depth: 0.4, box: { x: 0, y: 230, w: 290, h: 240 }, draw: (ctx, r) => cannon(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: 480 }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c88a6a', 0.04, { warm: '#ffc890', cool: '#4a3a8a', a: 0.22 }),
  shade: cardVignette({ frame: 'full' }, 0.5, '#06020a', 0.5),
};

registerCardScene(HEAD_CHEF_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps('thrown');
      yield* footSteps('awe');
      shadowOf(footNow('thrown'));
      billows('#f4ece0');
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


