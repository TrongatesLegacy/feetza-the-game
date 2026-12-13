// Titan Grip's card (Epic: a window, always moving): the highland games (the Epic gate, TG3). A games field on a
// bright summer day, low on the trimmed grass: mowing stripes running away to the striped marquees, flags snapping on
// their poles, a tug-of-war straining far off, green hills under fair-weather cloud. Hairy Harold grips a caber as tall
// as a tree in his toes, trembles with the weight, hops up to speed, heaves, and the caber turns end over end through
// the sky and lands on its far end with a thud, sods and dust flying, swaying upright; the crowd (Pedicure Patty,
// Clumsy Clara and Baby Toes, big at the front behind the rope) jump and cheer. He hops over, grips it and tosses it
// back the other way.
//
// Far to near: the sky and the hills, the marquees and the far crowd, the field, the rope; live: the caber, Harold, the
// crowd at the front, the flags, the tug-of-war, the sods and dust.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { crowdRows } from '../../art/scene/crowd';
import { type R, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { cloud } from '../../art/scene/sky';
import { type Ground, farRidges, groundShade } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('titangrip');

const W = 560;
const H = 300;
const LOOP = 9;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#1a140e';

const HOR = 124;
const GROUND: Ground = { horizon: HOR, vx: 300, foot: 300, w: 700 };
/** Harold: his size, the line he stands on, his two ends. */
const MAN = { w: 84, y: 240 };
const XL = 196;
const XR = 368;
/** The caber: its length and its thick and thin ends' widths. */
const CAB = { len: 230, w0: 34, w1: 22 };
/** The caber stands at the big toe's side of his foot, gripped between it and the next toe. */
const SIDE = 0.04;
/** One throw's beats from its start: grip, run, heave, flight, thud; then the hop over. */
const B = { run: 0.9, heave: 1.5, fly: 1.75, thud: 2.9, hop0: 3.45, hop1: 4.4 };
const HALF = 4.5;
/** The still: the caber at the top of its turn, Harold just landed from the heave, the crowd holding its breath. */
const STILL_T = 3.06;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HOR);
  g.addColorStop(0, '#3a7ad8');
  g.addColorStop(0.6, '#7ab0ec');
  g.addColorStop(1, '#c8e0f4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HOR + 4);
  for (const [x, y, cw, ch] of [[90, 60, 170, 44], [330, 40, 210, 52], [520, 70, 150, 36], [220, 96, 120, 20]] as const) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#ffffff', body: '#e8eef8', shadow: '#a8b8d0', sunX: 80, sunY: -40, rim: 0.4, kind: 'cumulus', a: 0.95 });
  }
}

/** The hills along the horizon (green, far ones blue-grey), a loch's glint under them at the left. */
function hills(ctx: Ctx, r: R): void {
  farRidges(ctx, r, 0, W, { horizon: HOR, n: 3, h: 44, kind: 'hills', col: '#4a7a3a', air: { color: '#a8c0d8', far: 0.8 }, light: [80, -40], lightCol: '#fff4d0' });
  ctx.fillStyle = rgba('#d8ecf8', 0.6);
  ctx.fillRect(20, HOR - 3, 120, 2);
}

/** A striped marquee: its peaked roof, scalloped valance, its open front dark inside, guy ropes and a flag on top. */
function marquee(ctx: Ctx, x: number, y: number, mw: number, mh: number, col: string): void {
  groundShadow(ctx, x + 4, y + 1, mw * 0.55, 3, 0.35, '#1a2a14');
  // walls
  const wall = (c: Ctx) => c.rect(x - mw / 2, y - mh * 0.55, mw, mh * 0.55);
  solid(ctx, wall, { x: x - mw / 2, y: y - mh * 0.55, w: mw, h: mh * 0.55 }, 'canvas', '#f4f0e8', { line: CARD_LINE * 0.5, ink: INK });
  ctx.save();
  ctx.beginPath();
  wall(ctx);
  ctx.clip();
  for (let sx = x - mw / 2; sx < x + mw / 2; sx += mw / 8) {
    ctx.fillStyle = col;
    ctx.fillRect(sx, y - mh * 0.55, mw / 16, mh * 0.55);
  }
  // the open front: the dark inside, a few heads of the crowd in it
  ctx.fillStyle = rgba('#1a140e', 0.75);
  ctx.fillRect(x - mw * 0.18, y - mh * 0.42, mw * 0.36, mh * 0.42);
  ctx.restore();
  // the roof
  const roof = (c: Ctx) => {
    c.moveTo(x - mw / 2 - 3, y - mh * 0.55);
    c.lineTo(x, y - mh);
    c.lineTo(x + mw / 2 + 3, y - mh * 0.55);
    c.closePath();
  };
  solid(ctx, roof, { x: x - mw / 2 - 3, y: y - mh, w: mw + 6, h: mh * 0.45 }, 'canvas', '#f4f0e8', { line: CARD_LINE * 0.5, ink: INK });
  ctx.save();
  ctx.beginPath();
  roof(ctx);
  ctx.clip();
  for (let i = -4; i <= 4; i += 2) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - mh);
    ctx.lineTo(x + (i * mw) / 8 - mw / 16, y - mh * 0.55);
    ctx.lineTo(x + (i * mw) / 8 + mw / 16, y - mh * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  // its shaded side
  ctx.fillStyle = rgba('#3a3a5a', 0.22);
  ctx.beginPath();
  ctx.moveTo(x, y - mh);
  ctx.lineTo(x + mw / 2 + 3, y - mh * 0.55);
  ctx.lineTo(x, y - mh * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the valance
  for (let sx = x - mw / 2; sx < x + mw / 2; sx += 6) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx + 3, y - mh * 0.55, 3, 0, Math.PI);
    ctx.fill();
  }
  // the pole up top
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y - mh);
  ctx.lineTo(x, y - mh - 10);
  ctx.stroke();
}

/** The field: trimmed grass in perspective with its mowing stripes, the throwing line chalked white, worn patches. */
function field(ctx: Ctx): void {
  const sd = 5;
  const n = (X: number, Z: number) => {
    const s = Math.sin(X * 0.091 + Z * 0.037 + sd) * Math.sin(X * 0.023 - Z * 0.061) * 0.5 + 0.5;
    return s;
  };
  groundShade(ctx, { x: 0, y: HOR, w: W, h: H - HOR }, GROUND, { color: '#b8d0d8', far: 0.7 }, (X, Z, fw): [number, number, number, number] => {
    // the stripes run away from us, about 60 units wide; finer blades fading out with distance
    const band = Math.floor((X + 2000) / 60) % 2;
    const base = band ? [96, 156, 64] : [74, 128, 48];
    const blade = fw < 6 ? (hash(Math.floor(X * 2) * 13.1 + Math.floor(Z * 2)) - 0.5) * 18 : 0;
    const mott = (n(X, Z) - 0.5) * 22;
    // the chalk lines: across the field at the two throwing marks
    const chalk = Math.abs(Z - 120) < 1.6 ? 1 : 0;
    const k = 1 + mott / 100;
    const col: [number, number, number, number] = [base[0] * k + blade, base[1] * k + blade, base[2] * k + blade * 0.5, 0];
    if (chalk) return [236, 240, 226, 0];
    return col;
  });
}

/** The rope along the front (posts, a sagging rope, a few pennants on it): the crowd stands behind it. */
function rope(ctx: Ctx): void {
  const y = 262;
  for (const x of [20, 170, 330, 500]) {
    groundShadow(ctx, x + 3, y + 30, 6, 2, 0.4, '#1a2a14');
    solid(ctx, (c) => c.rect(x - 3, y - 8, 6, 38), { x: x - 3, y: y - 8, w: 6, h: 38 }, 'wood', '#f0e8d8', { line: CARD_LINE * 0.6, ink: INK });
  }
  ctx.strokeStyle = '#c8302a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, y - 4);
  for (const [a, b] of [[20, 170], [170, 330], [330, 500], [500, 600]] as const) ctx.quadraticCurveTo((a + b) / 2, y + 8, b, y - 6);
  ctx.stroke();
}

/** A tartan picnic rug on the near grass with a flask and the games' programme on it (the crowd's). */
function rug(ctx: Ctx): void {
  const pts: [number, number][] = [[200, 272], [372, 266], [396, 300], [176, 300]];
  groundShadow(ctx, 290, 300, 120, 6, 0.4, '#1a2a10');
  const path = (c: Ctx) => {
    c.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) c.lineTo(p[0], p[1]);
    c.closePath();
  };
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.fillStyle = '#a8282a';
  ctx.fill();
  ctx.clip();
  // the sett: dark green and navy bands both ways, a thin yellow line
  for (let i = 0; i < 12; i++) {
    const x = 170 + i * 22;
    ctx.fillStyle = rgba(i % 2 ? '#1a3a2a' : '#1a2448', 0.55);
    ctx.beginPath();
    ctx.moveTo(x, 260);
    ctx.lineTo(x + 9, 260);
    ctx.lineTo(x + 9 - 4, 300);
    ctx.lineTo(x - 4, 300);
    ctx.closePath();
    ctx.fill();
  }
  for (const y of [276, 288]) {
    ctx.fillStyle = rgba('#1a2448', 0.5);
    ctx.fillRect(160, y, 260, 5);
    ctx.fillStyle = rgba('#f0d040', 0.7);
    ctx.fillRect(160, y + 2, 260, 0.8);
  }
  ctx.restore();
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = CARD_LINE * 0.6;
  ctx.beginPath();
  path(ctx);
  ctx.stroke();
  // the flask and the programme
  solid(ctx, (c) => c.rect(232, 262, 12, 26), { x: 232, y: 262, w: 12, h: 26 }, 'chrome', '#3a6a4a', { line: CARD_LINE * 0.6, ink: INK });
  groundShadow(ctx, 242, 288, 10, 2, 0.5, '#1a1010');
  ctx.save();
  ctx.translate(330, 284);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(-16, -10, 32, 20);
  ctx.fillStyle = '#2a4a8a';
  ctx.fillRect(-16, -10, 32, 6);
  ctx.fillStyle = rgba('#1a1a1a', 0.5);
  for (let i = 0; i < 3; i++) ctx.fillRect(-12, -1 + i * 4, 24 - i * 5, 1.2);
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 1;
  ctx.strokeRect(-16, -10, 32, 20);
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  hills(ctx, r);
  field(ctx);
  // the marquees along the far side of the field and the crowd along its edge
  marquee(ctx, 70, 140, 120, 60, '#c8302a');
  marquee(ctx, 176, 134, 80, 42, '#2a5ab8');
  marquee(ctx, 466, 140, 136, 64, '#2a7a3a');
  // (the grass trodden darker along where they stand, so the rows sit on the field)
  const crowd = crowdRows({
    g: GROUND,
    ids: ['bob', 'tony', 'patty', 'clara', 'tina', 'garlicgary', 'baby', 'harold'],
    // (nearer and fuller than a horizon band: a crowd along the field's far edge, each foot big enough to keep its toes)
    rows: 3,
    z0: 2.3,
    z1: 3.3,
    u0: -1.3,
    u1: 1.3,
    size: 64,
    density: 0.85,
    leg: 80,
    air: { color: '#b8d0d8', far: 0.1 },
    lightX: 80,
    lightCol: '#fff4d0',
    seed: 11,
  });
  for (const row of crowd) {
    const fy = row.y + row.h - (64 / row.z) * 0.2;
    const sg = ctx.createLinearGradient(0, fy - 6, 0, fy + 6);
    sg.addColorStop(0, rgba('#1a3a10', 0));
    sg.addColorStop(0.55, rgba('#1a3a10', 0.4));
    sg.addColorStop(1, rgba('#1a3a10', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(row.x + 10, fy - 6, row.w - 20, 12);
  }
  for (const row of crowd) ctx.drawImage(row.img, row.x, row.y, row.w, row.h);
  // the sun's warmth on the near grass, the shade of the stand at the far edge
  glowAt(ctx, 120, 210, 260, '#fff0c0', 0.18, 0.4);
  rope(ctx);
  rug(ctx);
}

// ——— the live parts ———

/** A throw's state at s (seconds from its start; dir +1 left to right): Harold's x, lift, squash, the caber's centre
 *  and turn, the thud's progress. */
function throwAt(s: number, dir: number): { mx: number; lift: number; sq: number; shake: number; cx: number; cy: number; ang: number; inToes: boolean; thud: number; grip: number } {
  const x0 = dir > 0 ? XL : XR;
  const x1 = dir > 0 ? XR : XL;
  let mx = x0;
  let lift = 0;
  let sq = 0;
  let shake = 0;
  let grip = 0;
  if (s < B.run) {
    // (still gripping from the hop over at the last throw's end: he took hold of it then)
    grip = 1;
    shake = sstep(0, 0.4, s);
  } else if (s < B.heave) {
    // hopping up to speed
    const k = (s - B.run) / (B.heave - B.run);
    mx = x0 + dir * 26 * k;
    lift = Math.abs(Math.sin(k * Math.PI * 3)) * 14;
    grip = 1;
  } else if (s < B.fly) {
    mx = x0 + dir * 26;
    const k = (s - B.heave) / (B.fly - B.heave);
    sq = k < 0.5 ? k * 2 : 0;
    lift = k < 0.5 ? 0 : (k - 0.5) * 2 * 40;
    grip = 1;
  } else {
    // landed from the heave, then hopping over to the caber
    const k = sat((s - B.fly) / 0.5);
    mx = x0 + dir * 26;
    lift = k < 1 ? Math.sin((0.5 + k * 0.5) * Math.PI) * 40 : 0;
    if (s > B.hop0) {
      const h = sat((s - B.hop0) / (B.hop1 - B.hop0));
      mx = lerp(x0 + dir * 26, x1, sstep(0, 1, h));
      lift = Math.abs(Math.sin(h * Math.PI * 3)) * 22;
    }
    if (s > B.hop1) grip = sstep(B.hop1, HALF, s);
  }
  // the caber: held upright in his toes, then flying end over end, then landing on its far end at x1 and swaying
  const hold = (mxh: number, liftH: number) => ({ cx: mxh + MAN.w * SIDE, cy: MAN.y - 6 - liftH - CAB.len / 2 });
  let { cx, cy } = hold(mx, lift);
  let ang = (shake ? Math.sin(s * 40) * 0.015 * shake : 0) + (s > B.run && s < B.heave ? -dir * 0.06 : 0);
  let inToes = true;
  let thud = 0;
  if (s >= B.fly) {
    const k = sat((s - B.fly) / (B.thud - B.fly));
    const st = hold(x0 + dir * 26, 40);
    const en = { cx: x1 + MAN.w * SIDE, cy: MAN.y - 6 - CAB.len / 2 };
    cx = lerp(st.cx, en.cx, k);
    cy = lerp(st.cy, en.cy, k) - Math.sin(k * Math.PI) * 40;
    ang = dir * Math.PI * (k < 1 ? sstep(0, 1, k) : 1);
    inToes = false;
    if (s >= B.thud) {
      thud = s - B.thud;
      cx = en.cx;
      cy = en.cy;
      // the sway after it bites into the turf
      ang = dir * Math.PI + Math.sin(thud * 14) * 0.12 * Math.exp(-thud * 3.5) * dir;
    }
  }
  return { mx, lift, sq, shake, cx, cy, ang, inToes, thud, grip };
}

/** Where everything is at t: the first throw left to right, the second back. */
function stateAt(t: number): ReturnType<typeof throwAt> & { dir: number; flips: number; lean: number } {
  // (his lean towards the way he'll throw: turned round once he's taken hold of the caber at the far side)
  const lean = (s: number, dir: number) => -dir * 0.04 * (1 - 2 * sstep(B.hop1, HALF, s));
  if (t < HALF) return { ...throwAt(t, 1), dir: 1, flips: 0, lean: lean(t, 1) };
  const s = throwAt(t - HALF, -1);
  return { ...s, ang: s.ang + Math.PI, dir: -1, flips: 1, lean: lean(t - HALF, -1) };
}

interface Parts {
  grip: LitFoot;
  stand: LitFoot;
  col: HTMLCanvasElement;
  crowd: { rest: LitFoot; cheer: LitFoot; col: HTMLCanvasElement }[];
  caber: HTMLCanvasElement;
}
const SUN: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fff8e8', shade: '#7a6a7a' },
  bounce: { col: '#8ac05a', a: 0.22 },
  rims: [{ from: [-0.8, -0.5], col: '#fffbe0', a: 0.8, w: 3 }],
};
const CROWD_SUN: FootLight = { ...SUN, rims: [{ from: [-0.8, -0.5], col: '#fffbe0', a: 1, w: 4 }, { from: [0.8, -0.3], col: '#c8e0ff', a: 0.6, w: 3 }] };
/** The crowd at the front: who, where (soles below the frame's foot), how big. */
const FRONT = [
  { id: 'patty', x: 56, y: 286, w: 82, beat: 0 },
  { id: 'clara', x: 462, y: 284, w: 76, beat: 0.12 },
  { id: 'baby', x: 514, y: 290, w: 74, beat: 0.22 },
] as const;

/** The caber painted once, standing (its thick end down): a peeled pine trunk, round, with its grain and knots, the
 *  light from the left, its cut end showing at the top. */
function caberCanvas(): HTMLCanvasElement {
  const pad = 4;
  const [c, x] = makeCanvas(CAB.w0 + pad * 2, CAB.len + pad * 2);
  const r = rng(77);
  const cx = CAB.w0 / 2 + pad;
  const path = (g: Ctx) => {
    g.moveTo(cx - CAB.w1 / 2, pad);
    g.lineTo(cx + CAB.w1 / 2, pad);
    g.lineTo(cx + CAB.w0 / 2, pad + CAB.len);
    g.lineTo(cx - CAB.w0 / 2, pad + CAB.len);
    g.closePath();
  };
  x.beginPath();
  path(x);
  const g = x.createLinearGradient(cx - CAB.w0 / 2, 0, cx + CAB.w0 / 2, 0);
  // a pale golden peeled pine, well clear of Harold's brown leg
  g.addColorStop(0, '#a87a3c');
  g.addColorStop(0.22, '#fff0b8');
  g.addColorStop(0.5, '#e8c070');
  g.addColorStop(0.85, '#9a6a2c');
  g.addColorStop(1, '#5a3c18');
  x.fillStyle = g;
  x.fill();
  x.save();
  x.clip();
  // painted grain only: this is live (prepare), where the texture packs may not be loaded
  for (let i = 0; i < 26; i++) {
    const y0 = pad + r() * CAB.len;
    const len = 18 + r() * 50;
    const gx = cx + (r() - 0.5) * CAB.w0 * 0.8;
    x.strokeStyle = rgba(r() < 0.5 ? '#5a3a1e' : '#fff0c8', 0.12 + r() * 0.12);
    x.lineWidth = 0.6 + r() * 0.6;
    x.beginPath();
    x.moveTo(gx, y0);
    x.quadraticCurveTo(gx + (r() - 0.5) * 3, y0 + len / 2, gx + (r() - 0.5) * 2, y0 + len);
    x.stroke();
  }
  // knots where branches were trimmed, the odd strip of bark left on
  // the grain's long lines down it
  for (let i = 0; i < 9; i++) {
    const gx = cx + (r() - 0.5) * CAB.w1 * 0.9;
    x.strokeStyle = rgba('#6a4424', 0.3);
    x.lineWidth = 0.8;
    x.beginPath();
    x.moveTo(gx, pad);
    x.bezierCurveTo(gx + (r() - 0.5) * 4, pad + CAB.len * 0.3, gx + (r() - 0.5) * 4, pad + CAB.len * 0.7, gx + (gx - cx) * 0.4, pad + CAB.len);
    x.stroke();
  }
  // a few knots where branches were trimmed: a dark eye with the grain swirling round it
  for (let i = 0; i < 3; i++) {
    const ky = pad + 40 + r() * (CAB.len - 80);
    const kx = cx + (r() - 0.5) * CAB.w1 * 0.5;
    x.strokeStyle = rgba('#6a4424', 0.5);
    x.lineWidth = 0.9;
    x.beginPath();
    x.ellipse(kx, ky, 4.5, 8, 0, 0, TAU);
    x.stroke();
    x.fillStyle = rgba('#4a2a14', 0.8);
    x.beginPath();
    x.ellipse(kx, ky, 1.8, 3, 0, 0, TAU);
    x.fill();
  }
  // strips of dark bark left on where the peeling missed, and the odd ring of a band
  for (let i = 0; i < 6; i++) {
    const by = pad + r() * CAB.len;
    x.fillStyle = rgba('#4a2c14', 0.45);
    x.beginPath();
    x.ellipse(cx + (r() < 0.5 ? 1 : -1) * CAB.w1 * 0.32, by, 1.6, 10 + r() * 16, 0, 0, TAU);
    x.fill();
  }
  x.restore();
  x.strokeStyle = INK;
  x.lineWidth = 2.4;
  x.beginPath();
  path(x);
  x.stroke();
  // the cut end (the thin one, at the top): rings
  x.fillStyle = '#e8c890';
  x.beginPath();
  x.ellipse(cx, pad + 1.5, CAB.w1 / 2, 2.2, 0, 0, TAU);
  x.fill();
  x.strokeStyle = rgba('#8a6038', 0.7);
  x.lineWidth = 0.6;
  x.beginPath();
  x.ellipse(cx, pad + 1.5, CAB.w1 / 4, 1.1, 0, 0, TAU);
  x.stroke();
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const shape = { key: -1, lit: '#fff8e8', litA: 0.24, shade: '#3a3a5a', shadeA: 0.4, rim: { col: '#fffbe0', a: 0.5 }, calf: 0.14 } as const;
  const grip = legTop(yield* litFootSteps('harold', pose({ curl: 0.75, wiggle: [0.4, -0.2, 0.3, -0.2, 0.3] }), MAN.w, { leg: 120, light: SUN }));
  yield;
  const stand = legTop(yield* litFootSteps('harold', STANCES.rest.pose, MAN.w, { leg: 120, light: SUN }));
  yield;
  const crowd: Parts['crowd'] = [];
  for (const f of FRONT) {
    const rest = legTop(yield* litFootSteps(f.id, STANCES.awe.pose, f.w, { leg: 120, light: CROWD_SUN, flip: f.x > 300, res: 0.85 }));
    yield;
    crowd.push({ rest, cheer: rest, col: shapedLeg(rest, 340, { ...shape, dark: { col: '#3a3a5a', a: 0.3 } }) });
  }
  const caber = caberCanvas();
  return (partsC.v = { grip, stand, col: shapedLeg(stand, 240, { ...shape, dark: { col: '#3a3a5a', a: 0.2 } }), crowd, caber });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The caber at its centre and turn, its shadow on the grass under it. */
/** The caber's turn through the air: swoosh arcs behind each end, the way it's turning. */
function swoosh(ctx: Ctx, s: ReturnType<typeof stateAt>): void {
  if (s.inToes || s.thud > 0) return;
  const half = CAB.len / 2;
  ctx.save();
  ctx.lineCap = 'round';
  for (const end of [1, -1]) {
    for (let j = 0; j < 3; j++) {
      ctx.strokeStyle = rgba('#ffffff', 0.85 - j * 0.2);
      ctx.lineWidth = 4 - j * 1.1;
      ctx.beginPath();
      const rr = half - 4 - j * 14;
      const a0 = s.ang - Math.PI / 2 + (end < 0 ? Math.PI : 0);
      ctx.arc(s.cx, s.cy, rr, a0 - s.dir * 0.55, a0 - s.dir * 0.08, s.dir < 0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function caber(ctx: Ctx, P: Parts, s: ReturnType<typeof stateAt>): void {
  swoosh(ctx, s);
  const groundY = MAN.y + 1;
  const height = groundY - (s.cy + Math.abs(Math.cos(s.ang)) * CAB.len * 0.5);
  groundShadow(ctx, s.cx + 6, groundY, 18 + Math.abs(Math.sin(s.ang)) * CAB.len * 0.45, 5, Math.max(0.15, 0.55 - height / 400), '#1a2a10');
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.ang);
  const c = P.caber;
  ctx.drawImage(c, -c.width / 2, -c.height / 2);
  ctx.restore();
}

/** The thud: a ring of dust, sods of turf thrown up and falling. */
function thud(ctx: Ctx, s: ReturnType<typeof stateAt>): void {
  if (s.thud <= 0 || s.thud > 1.2) return;
  const k = s.thud;
  const x = s.cx;
  const y = MAN.y;
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    const rr = 10 + k * 60;
    ctx.fillStyle = rgba('#d8c8a0', 0.5 * (1 - k / 1.2));
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.3 - k * 10, 8 + k * 14, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    const vx = (hash(i) - 0.5) * 140;
    const vy = -90 - hash(i + 3) * 80;
    const px = x + vx * k;
    const py = y + vy * k + 260 * k * k;
    if (py > y + 4) continue;
    ctx.fillStyle = i % 2 ? '#4a6a2a' : '#5a3a1e';
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(k * 8 + i);
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
  // the impact's lines
  if (k < 0.3) {
    ctx.strokeStyle = rgba('#ffffff', 0.85 * (1 - k / 0.3));
    ctx.lineWidth = 2.2;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + d * 16, y - 4);
      ctx.lineTo(x + d * 40, y - 14);
      ctx.moveTo(x + d * 14, y - 16);
      ctx.lineTo(x + d * 32, y - 34);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Harold: straining with the caber in his toes, hopping up to speed, heaving, hopping over. */
function man(ctx: Ctx, P: Parts, s: ReturnType<typeof stateAt>, t: number, part: 'leg' | 'foot'): void {
  const f = s.grip > 0.3 || (s.inToes && s.lift > 0) ? P.grip : P.stand;
  const tremble = s.shake * Math.sin(t * 60) * 1.2;
  const st = { tilt: tremble * 0.01 + (s.sq ? 0 : s.lean), sx: 1 + s.sq * 0.1, sy: 1 - s.sq * 0.12, lift: (s.lift * 220) / MAN.w };
  if (part === 'leg') {
    groundShadow(ctx, s.mx + 5, MAN.y + 1, MAN.w * 0.45 * (1 - s.lift / 120), 6, 0.6 * (1 - s.lift / 100), '#1a2a10');
    drawLegColumn(ctx, f, P.col, st, s.mx + tremble, MAN.y, MAN.w, 240);
    return;
  }
  drawLitFoot(ctx, f, st, s.mx + tremble, MAN.y, MAN.w);
  // the strain: sweat flicking off as he grips
  if (s.shake > 0.5) {
    for (let i = 0; i < 4; i++) {
      const ph = ((t * 1.6) + i / 4) % 1;
      const side = i % 2 ? 1 : -1;
      ctx.fillStyle = rgba('#e0f4ff', 0.9 * (1 - ph));
      ctx.beginPath();
      ctx.ellipse(s.mx + side * (MAN.w * 0.45 + ph * 20), MAN.y - MAN.w * 0.8 - ph * 16 + ph * ph * 40, 2, 3, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** The crowd at the front: idling, holding their breath on the toss, jumping and cheering at the thud. */
function crowd(ctx: Ctx, P: Parts, s: ReturnType<typeof stateAt>, t: number): void {
  for (const [i, f] of FRONT.entries()) {
    const p = P.crowd[i];
    const k = s.thud > 0 ? s.thud - f.beat : -1;
    const cheer = k > 0 && k < 1.2;
    const hop = cheer ? Math.abs(Math.sin(k * Math.PI * 2.5)) * 34 * (1 - k / 1.2) : Math.sin(t * w(1.5) + i * 2) * 1.5;
    const lean = !cheer && s.thud === 0 && !s.inToes ? (s.cx - f.x) * 0.0004 : 0;
    const st = { tilt: lean + (cheer ? Math.sin(k * 9) * 0.06 : 0), sx: 1, sy: 1, lift: (hop * 220) / f.w };
    const lf = cheer ? p.cheer : p.rest;
    drawLegColumn(ctx, lf, p.col, st, f.x, f.y, f.w, 340);
    drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
  }
}

/** The flags on the marquees and the poles snapping in the breeze, the tug-of-war far off straining back and forth. */
function games(ctx: Ctx, t: number): void {
  for (const [i, [x, y, col]] of ([[70, 70, '#2a5ab8'], [176, 82, '#f0e8d0'], [466, 66, '#c8302a']] as const).entries()) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j <= 5; j++) {
      const u = j / 5;
      ctx.lineTo(x + u * 16, y + Math.sin(t * w(6) + u * 4 + i) * 1.6 * u);
    }
    for (let j = 5; j >= 0; j--) {
      const u = j / 5;
      ctx.lineTo(x + u * 16, y + 7 + Math.sin(t * w(6) + u * 4 + i) * 1.6 * u);
    }
    ctx.closePath();
    ctx.fill();
  }
  // the tug-of-war: two teams of little feet on a rope, rocking back and forth
  const sway = Math.sin(t * w(1)) * 5;
  const y = 152;
  ctx.strokeStyle = '#c8b080';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(244 + sway, y - 6);
  ctx.lineTo(332 + sway, y - 6);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const x = 288 + sway + side * (10 + (i % 4) * 10);
    ctx.fillStyle = ['#e8b090', '#c88a6a', '#f0c8a8', '#b87a5a'][i % 4];
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 4, 3, side * 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#6a4a3a', 0.8);
    ctx.fillRect(x - 1.5 - side * 1.5, y - 12, 3, 9);
  }
  ctx.fillStyle = '#c8302a';
  ctx.fillRect(286 + sway, y - 9, 3, 6);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const s = stateAt(t);
  games(ctx, t);
  // (the caber behind his foot except while it flies)
  const flying = !s.inToes && s.thud === 0;
  man(ctx, P, s, t, 'leg');
  if (!flying) caber(ctx, P, s);
  man(ctx, P, s, t, 'foot');
  if (flying) caber(ctx, P, s);
  thud(ctx, s);
  crowd(ctx, P, s, t);
}

export const TITANGRIP_CARD: CardSceneSpec = {
  id: 'titangrip',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 150, r: 115 },
  budget: 2.25 * 1048576,
  textures: ['wood', 'stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8e8', 0.03, { warm: '#ffd090', cool: '#5a80c8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#10160a', 0.55),
};

registerCardScene(TITANGRIP_CARD, (k) => {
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
