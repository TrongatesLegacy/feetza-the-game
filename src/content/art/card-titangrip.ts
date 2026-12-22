// Titan Grip's card (Epic: a window, always moving): the highland games (the Epic gate, TG3). A games field on a
// bright summer day, low on the trimmed grass: mowing stripes running away to the striped marquees, flags snapping on
// their poles, straw bales, the judges' table with its silver cup and scoreboard, spare cabers on the grass, green hills
// under fair-weather cloud. Hairy Harold grips a caber as tall
// as a tree in his toes, trembles with the weight, hops up to speed, heaves, and the caber turns end over end through
// the sky and lands on its far end with a thud, sods and dust flying, swaying upright, and the thud runs along the
// rope at the front, its pennants jumping. He hops over, grips it and tosses it back the other way. No other foot (the
// filler-feet run, 2026-12-22): the near corners are thistles at the left and the heavy-events kit (the hammer and the
// putting stone) at the right, a tartan rug in the middle.
//
// Far to near: the sky and the hills, the marquees, the bales, the judges' table and the spare cabers, the field, the
// rope, the rug, the thistles and the kit; live: the caber, Harold, the flags, the rope's pennants, the sods and dust.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { cloud } from '../../art/scene/sky';
import { type Ground, farRidges, groundShade } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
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
/** The caber stands just beside his foot, its side pressed against the outer side of his end toe: on his big toe's
 *  side (the picture's right) or his little toe's (the left). Its near edge, at the toe's height, this far from his
 *  foot's middle (his big toe's outer side is at about 42.7, his little toe's at 38.3), so the two touch and never
 *  share pixels. Clear of his leg (its column within about ±25) all its height. Each throw he holds it on the side away
 *  from where it's going and it lands on the far side of where he'll come down, so he never hops past it or behind it.
 *  (Tron's notes, 2026-12-22: drawn between his leg and his foot it ran through his ankle; then, its foot tucked behind
 *  his toes, it clipped through his big toe.) */
const TOUCH = { big: 43.4, little: 38.8 };
/** The caber's half-width at the toe's height (about 14 units up its length from its foot), its thick end down or its
 *  thin end down (it turns over in each flight). */
const halfAtToe = (thickDown: boolean) => (thickDown ? CAB.w0 / 2 - ((CAB.w0 - CAB.w1) / 2) * (14 / CAB.len) : CAB.w1 / 2 + ((CAB.w0 - CAB.w1) / 2) * (14 / CAB.len));
/** Where the caber's middle stands from his foot's middle, on a side (+1 his big toe's, -1 his little toe's), its
 *  thick end down or its thin end. */
const sideOf = (side: number, thickDown: boolean) => side * ((side > 0 ? TOUCH.big : TOUCH.little) + halfAtToe(thickDown));

/** One throw's beats from its start: grip, run, heave, flight, thud; then the hop over. */
const B = { run: 0.9, heave: 1.5, fly: 1.75, thud: 2.9, hop0: 3.45, hop1: 4.4 };
const HALF = 4.5;
/** The still: the caber just landed and swaying upright, Harold back down from the heave. */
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
  // the open front: the dark inside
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

/** The rope along the front: posts and a sagging rope (its pennants are live: bunting()). */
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

/** A tartan picnic rug on the near grass with a flask and the games' programme on it. */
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

/** Straw bales along the field's far edge, in pairs and a stack, their cut faces to us: gold straw, twine, a shadow. */
function bales(ctx: Ctx): void {
  const bale = (x: number, y: number, bw: number, bh: number) => {
    const path = (c: Ctx) => c.roundRect(x - bw / 2, y - bh, bw, bh, 1.5);
    solid(ctx, path, { x: x - bw / 2, y: y - bh, w: bw, h: bh }, 'canvas', '#e0c068', { line: CARD_LINE * 0.4, ink: INK, texA: 0.5 });
    ctx.save();
    ctx.beginPath();
    path(ctx);
    ctx.clip();
    // the straw's ends, a light top, the shade side
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = rgba(hash(i + x) < 0.5 ? '#fff0b0' : '#8a5a18', 0.55);
      ctx.lineWidth = 0.6;
      const sx = x - bw / 2 + hash(i * 3 + x) * bw;
      const sy = y - bh + hash(i * 5 + y) * bh;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 1.6, sy + 0.8);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#fff4c8', 0.35);
    ctx.fillRect(x - bw / 2, y - bh, bw, bh * 0.22);
    ctx.fillStyle = rgba('#5a3a1a', 0.25);
    ctx.fillRect(x + bw * 0.25, y - bh, bw * 0.25, bh);
    ctx.restore();
    // the sun's rim down its left and along its top, a hard edge into the shade side
    ctx.strokeStyle = rgba('#fff8d8', 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - bw / 2 + 0.6, y - 0.5);
    ctx.lineTo(x - bw / 2 + 0.6, y - bh + 0.6);
    ctx.lineTo(x + bw * 0.25, y - bh + 0.6);
    ctx.stroke();
    ctx.strokeStyle = rgba('#5a3a1a', 0.8);
    ctx.lineWidth = 0.8;
    for (const f of [0.3, 0.7]) {
      ctx.beginPath();
      ctx.moveTo(x - bw / 2 + bw * f, y - bh);
      ctx.lineTo(x - bw / 2 + bw * f, y);
      ctx.stroke();
    }
  };
  for (const [x, y, k] of [[128, 168, 1], [154, 168, 1], [141, 157, 1], [398, 166, 0.9], [421, 166, 0.9]] as const) {
    groundShadow(ctx, x + 5, y + 1, 16 * k, 3, 0.6, '#10200a', 1.4);
    bale(x, y, 24 * k, 12 * k);
    ctx.fillStyle = rgba('#10200a', 0.55);
    ctx.fillRect(x - 12 * k, y - 0.6, 24 * k, 1.4);
  }
}

/** The judges' table out on the far grass between the marquees: a white cloth, the silver cup, a chalked scoreboard on
 *  its easel beside it. */
function judges(ctx: Ctx): void {
  const x = 288;
  const y = 158;
  groundShadow(ctx, x + 4, y + 1, 30, 3, 0.45, '#1a2a14');
  // the scoreboard on its easel
  ctx.strokeStyle = '#6a4a2a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 30, y);
  ctx.lineTo(x + 34, y - 26);
  ctx.moveTo(x + 40, y);
  ctx.lineTo(x + 36, y - 26);
  ctx.stroke();
  solid(ctx, (c) => c.rect(x + 24, y - 34, 24, 18), { x: x + 24, y: y - 34, w: 24, h: 18 }, 'wood', '#24342a', { line: CARD_LINE * 0.5, ink: INK });
  ctx.fillStyle = rgba('#f4f4ec', 0.9);
  for (let i = 0; i < 3; i++) ctx.fillRect(x + 27, y - 30 + i * 4.4, 15 - i * 3, 1.3);
  ctx.fillStyle = rgba('#fff8e0', 0.5);
  ctx.fillRect(x + 24, y - 34, 2, 18);
  // the table and its cloth
  const cloth = (c: Ctx) => {
    c.moveTo(x - 24, y - 12);
    c.lineTo(x + 22, y - 12);
    c.lineTo(x + 23, y - 2);
    c.lineTo(x - 25, y - 2);
    c.closePath();
  };
  solid(ctx, cloth, { x: x - 25, y: y - 12, w: 48, h: 10 }, 'canvas', '#f4f2ea', { line: CARD_LINE * 0.45, ink: INK, texA: 0.2 });
  // the cloth's shade side (the sun's at the left), a hard edge where its fold turns
  ctx.fillStyle = rgba('#5a6080', 0.4);
  ctx.fillRect(x + 8, y - 11.4, 14.5, 9.4);
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.fillRect(x - 24, y - 12, 46, 1.2);
  ctx.fillStyle = rgba('#fff4d0', 0.9);
  ctx.fillRect(x - 24.6, y - 11.4, 1.2, 9);
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 21, y - 2);
  ctx.lineTo(x - 21, y + 1);
  ctx.moveTo(x + 19, y - 2);
  ctx.lineTo(x + 19, y + 1);
  ctx.stroke();
  // the silver cup on it
  const cx = x - 6;
  const cy = y - 12;
  solid(ctx, (c) => {
    c.moveTo(cx - 5, cy - 11);
    c.quadraticCurveTo(cx - 5, cy - 4, cx - 1.2, cy - 3);
    c.lineTo(cx - 1.2, cy - 1.4);
    c.lineTo(cx - 3.4, cy);
    c.lineTo(cx + 3.4, cy);
    c.lineTo(cx + 1.2, cy - 1.4);
    c.lineTo(cx + 1.2, cy - 3);
    c.quadraticCurveTo(cx + 5, cy - 4, cx + 5, cy - 11);
    c.closePath();
  }, { x: cx - 5, y: cy - 11, w: 10, h: 11 }, 'chrome', '#d8dce4', { line: CARD_LINE * 0.4, ink: INK });
  ctx.strokeStyle = '#a8acb8';
  ctx.lineWidth = 0.9;
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + d * 5.6, cy - 8, 2, d < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, d < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 3, cy - 10, 1.2, 5);
}

/** Two spare cabers lying on the grass in front of the red marquee, pale peeled pine, their cut ends to the right. */
function spares(ctx: Ctx): void {
  for (const [x0, x1, y, th, dy] of [[30, 146, 190, 7, -7], [40, 166, 202, 8.5, -9]] as const) {
    // (lying slanted away from us: the near end low and thick, the far end up the field)
    ctx.save();
    ctx.translate(0, y);
    ctx.transform(1, dy / (x1 - x0), 0, 1, 0, 0);
    ctx.translate(0, -y);
    groundShadow(ctx, (x0 + x1) / 2 + 6, y + th * 0.55, (x1 - x0) * 0.52, 3, 0.7, '#10200a', 1.4);
    ctx.fillStyle = rgba('#0a1806', 0.6);
    ctx.fillRect(x0 + 2, y + th * 0.4, x1 - x0 - 2, 1.6);
    const path = (c: Ctx) => {
      c.moveTo(x0, y - th * 0.5);
      c.lineTo(x1, y - th * 0.42);
      c.lineTo(x1, y + th * 0.42);
      c.lineTo(x0, y + th * 0.5);
      c.closePath();
    };
    // round: lit along the top, falling into shade underneath, the grain along it
    const g = ctx.createLinearGradient(0, y - th / 2, 0, y + th / 2);
    g.addColorStop(0, '#fff0c0');
    g.addColorStop(0.3, '#e0b878');
    g.addColorStop(0.75, '#a87a40');
    g.addColorStop(1, '#5a3c1c');
    ctx.beginPath();
    path(ctx);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#6a4424', 0.35);
    ctx.lineWidth = 0.5;
    for (const f of [0.35, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(x0 + 3, y - th * 0.5 + th * f);
      ctx.lineTo(x1 - 2, y - th * 0.5 + th * f);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = CARD_LINE * 0.45;
    ctx.beginPath();
    path(ctx);
    ctx.stroke();
    // the near end's cut face: pale end grain, its rings
    ctx.fillStyle = '#f0d8a0';
    ctx.beginPath();
    ctx.ellipse(x0, y, th * 0.24, th * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = CARD_LINE * 0.4;
    ctx.stroke();
    ctx.strokeStyle = rgba('#8a6038', 0.7);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.ellipse(x0, y, th * 0.11, th * 0.25, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

/** Thistles at the near left, in front of the rope: spiny grey-green leaves, stems, purple flower heads on spiked green
 *  bulbs, lit from the left; the field's edge left to grow. */
function thistles(ctx: Ctx, r: R): void {
  void r;
  const leaf = (x: number, y: number, len: number, a: number, col: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    // deeply lobed, a spine at each lobe's tip
    const tips: [number, number][] = [];
    const path = (c: Ctx) => {
      c.moveTo(0, 0);
      const n = 5;
      for (const side of [-1, 1]) {
        const seq = side < 0 ? [...Array(n).keys()].map((q) => q + 1) : [...Array(n).keys()].map((q) => n - q);
        for (const i of seq) {
          const u = i / (n + 1);
          const wd = Math.sin(u * Math.PI) ** 0.7 * len * 0.3;
          const tip: [number, number] = [u * len + len * 0.07, side * wd];
          if (side < 0) {
            c.lineTo(u * len - len * 0.04, side * wd * 0.3);
            c.lineTo(tip[0], tip[1]);
          } else {
            c.lineTo(tip[0], tip[1]);
            c.lineTo(u * len - len * 0.04, side * wd * 0.3);
          }
          tips.push(tip);
        }
        if (side < 0) c.lineTo(len, 0);
      }
      c.closePath();
    };
    const g = ctx.createLinearGradient(0, -len * 0.3, 0, len * 0.3);
    g.addColorStop(0, mix(col, '#e8f4c8', 0.3));
    g.addColorStop(0.5, col);
    g.addColorStop(1, mix(col, '#1a2a14', 0.45));
    ctx.beginPath();
    path(ctx);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = CARD_LINE * 0.45;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // its pale midrib and veins out to the lobes, a spine off each tip
    ctx.strokeStyle = rgba('#eef6dc', 0.55);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(len * 0.95, 0);
    for (const [tx, ty] of tips) {
      ctx.moveTo(tx - len * 0.12, 0);
      ctx.lineTo(tx - len * 0.02, ty * 0.8);
    }
    ctx.stroke();
    ctx.strokeStyle = rgba('#f4f0d0', 0.9);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (const [tx, ty] of tips) {
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + 3, ty + Math.sign(ty) * 3);
    }
    ctx.stroke();
    ctx.restore();
  };
  const head = (x: number, y: number, s: number) => {
    // the bulb: green, lit from the left, a lattice of bracts, pale spines off them
    const bg = ctx.createRadialGradient(x - 3 * s, y - 3 * s, 1, x, y, 9 * s);
    bg.addColorStop(0, '#b8d890');
    bg.addColorStop(0.55, '#6a9a4a');
    bg.addColorStop(1, '#2e4a24');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(x, y, 7.5 * s, 8.5 * s, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = rgba('#1a2a10', 0.45);
    ctx.lineWidth = 0.7;
    for (let q = -3; q <= 3; q++) {
      ctx.beginPath();
      ctx.moveTo(x + q * 4 * s - 10 * s, y + 10 * s);
      ctx.lineTo(x + q * 4 * s + 10 * s, y - 10 * s);
      ctx.moveTo(x + q * 4 * s + 10 * s, y + 10 * s);
      ctx.lineTo(x + q * 4 * s - 10 * s, y - 10 * s);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = CARD_LINE * 0.45;
    ctx.beginPath();
    ctx.ellipse(x, y, 7.5 * s, 8.5 * s, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#f0f4d8', 0.85);
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.05 + (i / 8) * Math.PI * 0.9;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 7 * s, y + Math.sin(a) * 8 * s);
      ctx.lineTo(x + Math.cos(a) * 11 * s, y + Math.sin(a) * 12 * s);
      ctx.stroke();
    }
    // the purple brush: a dense fan of florets, the sun on its left
    ctx.lineCap = 'round';
    const top = y - 7 * s;
    for (let i = 0; i < 34; i++) {
      const u = i / 33;
      const a = -Math.PI * 0.86 + u * Math.PI * 0.72;
      const L = (10 + Math.sin(u * Math.PI) * 5 + hash(i + x) * 2) * s;
      ctx.strokeStyle = mix('#e070d8', '#5a1060', sat(u * 0.9 + (hash(i * 7 + x) - 0.5) * 0.3));
      ctx.lineWidth = 1.3 * s;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 3 * s, top + Math.sin(a) * 2 * s);
      ctx.lineTo(x + Math.cos(a) * L, top + Math.sin(a) * L);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#ffe0fc', 0.5);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.82 + i * 0.12;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 12 * s, top + Math.sin(a) * 12 * s, 0.9 * s, 0, TAU);
      ctx.fill();
    }
  };
  groundShadow(ctx, 60, 298, 70, 8, 0.5, '#10200a');
  // stems
  ctx.strokeStyle = '#4a6a34';
  ctx.lineCap = 'round';
  for (const [x0, x1, y1, lw] of [[40, 30, 206, 3.4], [62, 76, 222, 3], [88, 108, 244, 2.6], [20, 8, 236, 2.6]] as const) {
    ctx.lineWidth = lw + 1.6;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(x0, 300);
    ctx.quadraticCurveTo((x0 + x1) / 2 + 4, (300 + y1) / 2, x1, y1);
    ctx.stroke();
    ctx.lineWidth = lw;
    ctx.strokeStyle = '#5a7a40';
    ctx.stroke();
  }
  // the leaves, back to front
  for (const [x, y, len, a, col] of [
    [36, 250, 46, -2.5, '#3e6838'], [52, 262, 50, -0.55, '#4a7442'], [80, 248, 40, -0.35, '#4a7442'], [22, 278, 52, -2.8, '#527e48'],
    [58, 286, 60, -0.2, '#527e48'], [96, 276, 44, -0.5, '#5a864e'], [12, 296, 48, -0.15, '#5e8a52'],
  ] as const) leaf(x, y, len, a, col);
  head(30, 206, 1.25);
  head(76, 222, 1.05);
  head(108, 244, 0.85);
  head(8, 236, 0.9);
}

/** The heavy-events kit at the near right, on the grass in front of the rope: the hammer (an iron ball on a long cane
 *  shaft) laid down, and the putting stone, granite, beside it. */
function kit(ctx: Ctx): void {
  // the hammer's cane shaft, laid from the ball out to the right edge
  const [bx, by] = [452, 284];
  groundShadow(ctx, 500, 293, 54, 4, 0.5, '#10200a');
  solid(ctx, (c) => {
    c.moveTo(bx + 8, by - 3);
    c.lineTo(546, by - 21);
    c.quadraticCurveTo(551, by - 19, 548, by - 15);
    c.lineTo(bx + 9, by + 3);
    c.closePath();
  }, { x: bx, y: by - 26, w: 120, h: 30 }, 'wood', '#c8985a', { line: CARD_LINE * 0.55, ink: INK, texA: 0.35 });
  ctx.strokeStyle = rgba('#fff0c8', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx + 10, by - 2.4);
  ctx.lineTo(544, by - 20.4);
  ctx.stroke();
  // its grip taped near the end
  ctx.fillStyle = rgba('#1a1a1a', 0.75);
  ctx.beginPath();
  ctx.moveTo(524, by - 16.6);
  ctx.lineTo(545, by - 20.8);
  ctx.lineTo(547, by - 15.4);
  ctx.lineTo(525, by - 11.6);
  ctx.closePath();
  ctx.fill();
  // the ball
  groundShadow(ctx, bx + 4, by + 13, 18, 4, 0.6, '#0a1806');
  solid(ctx, (c) => c.arc(bx, by, 14, 0, TAU), { x: bx - 14, y: by - 14, w: 28, h: 28 }, 'iron', '#4a4e58', { line: CARD_LINE * 0.6, ink: INK });
  glowAt(ctx, bx - 5, by - 6, 6, '#ffffff', 0.55);
  // the stone, granite, round and flattened
  const [sx, sy] = [404, 290];
  groundShadow(ctx, sx + 5, sy + 8, 26, 5, 0.6, '#0a1806');
  solid(ctx, (c) => c.ellipse(sx, sy, 22, 13, -0.05, 0, TAU), { x: sx - 22, y: sy - 13, w: 44, h: 26 }, 'stone', '#9a948c', { line: CARD_LINE * 0.6, ink: INK, texA: 0.6 });
  ctx.fillStyle = rgba('#ffffff', 0.25);
  ctx.beginPath();
  ctx.ellipse(sx - 8, sy - 6, 8, 3.5, -0.2, 0, TAU);
  ctx.fill();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  hills(ctx, r);
  field(ctx);
  // the marquees along the far side of the field, the judges' table and the spare cabers on the grass before them
  marquee(ctx, 70, 140, 120, 60, '#c8302a');
  marquee(ctx, 176, 134, 80, 42, '#2a5ab8');
  marquee(ctx, 466, 140, 136, 64, '#2a7a3a');
  bales(ctx);
  judges(ctx);
  spares(ctx);
  // the sun's warmth on the near grass, the shade of the stand at the far edge
  glowAt(ctx, 120, 210, 260, '#fff0c0', 0.18, 0.4);
  rope(ctx);
  rug(ctx);
  thistles(ctx, r);
  kit(ctx);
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
  // (held on the side away from the throw, its thick end down in the first throw, its thin end in the second; it lands
  // the other way up on the far side of where he'll come down; held, it follows his toe as his foot squashes wider in
  // the heave)
  const hold = (mxh: number, liftH: number) => ({ cx: mxh + sideOf(-dir, dir > 0) - dir * (dir > 0 ? TOUCH.little : TOUCH.big) * sq * 0.1, cy: MAN.y - 6 - liftH - CAB.len / 2 });
  let { cx, cy } = hold(mx, lift);
  let ang = (shake ? Math.sin(s * 40) * 0.015 * shake : 0) + (s > B.run && s < B.heave ? -dir * 0.06 : 0);
  // (held, it rocks on its foot at his toe, not round its middle: its foot stays against the toe)
  cx += (CAB.len / 2) * Math.sin(ang);
  let inToes = true;
  let thud = 0;
  if (s >= B.fly) {
    const k = sat((s - B.fly) / (B.thud - B.fly));
    const st = hold(x0 + dir * 26, 40);
    const en = { cx: x1 + sideOf(dir, dir < 0), cy: MAN.y - 6 - CAB.len / 2 };
    // (it lifts off his toe and turns away from it before it gathers speed across, so its foot never sweeps back
    // over the toe it stood by)
    cx = lerp(st.cx, en.cx, k * k * (2 - k));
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
  // (held, the caber trembles with his foot as he strains: stanceAt's tremble)
  const shook = (s: ReturnType<typeof throwAt>) => ({ ...s, cx: s.cx + (s.inToes ? s.shake * Math.sin(t * 60) * 1.2 : 0) });
  if (t < HALF) return { ...shook(throwAt(t, 1)), dir: 1, flips: 0, lean: lean(t, 1) };
  const s = shook(throwAt(t - HALF, -1));
  return { ...s, ang: s.ang + Math.PI, dir: -1, flips: 1, lean: lean(t - HALF, -1) };
}

interface Parts {
  grip: LitFoot;
  stand: LitFoot;
  col: HTMLCanvasElement;
  caber: HTMLCanvasElement;
}
const SUN: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fff8e8', shade: '#7a6a7a' },
  bounce: { col: '#8ac05a', a: 0.22 },
  rims: [{ from: [-0.8, -0.5], col: '#fffbe0', a: 0.8, w: 3 }],
};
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
  const caber = caberCanvas();
  return (partsC.v = { grip, stand, col: shapedLeg(stand, 240, { ...shape, dark: { col: '#3a3a5a', a: 0.2 } }), caber });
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
  // a plume of dust and grass bursting up off the turf where it bit
  if (k < 0.8) {
    const p = k / 0.8;
    for (let i = 0; i < 4; i++) {
      const py = y - 8 - p * (30 + i * 12);
      const px = x + (i - 1.5) * 6 * (0.5 + p);
      glowAt(ctx, px, py, 10 + p * 16 + i * 2, '#f4ead0', 0.55 * (1 - p) * (1 - i * 0.15));
    }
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

/** Harold's foot, its stance and its x at a moment. */
function stanceAt(P: Parts, s: ReturnType<typeof stateAt>, t: number) {
  const f = s.grip > 0.3 || (s.inToes && s.lift > 0) ? P.grip : P.stand;
  const tremble = s.shake * Math.sin(t * 60) * 1.2;
  const st = { tilt: tremble * 0.01 + (s.sq ? 0 : s.lean), sx: 1 + s.sq * 0.1, sy: 1 - s.sq * 0.12, lift: (s.lift * 220) / MAN.w };
  return { f, st, x: s.mx + tremble };
}

/** Harold: straining with the caber in his toes, hopping up to speed, heaving, hopping over. */
function man(ctx: Ctx, P: Parts, s: ReturnType<typeof stateAt>, t: number, part: 'leg' | 'foot'): void {
  const { f, st, x } = stanceAt(P, s, t);
  if (part === 'leg') {
    groundShadow(ctx, s.mx + 5, MAN.y + 1, MAN.w * 0.45 * (1 - s.lift / 120), 6, 0.6 * (1 - s.lift / 100), '#1a2a10');
    drawLegColumn(ctx, f, P.col, st, x, MAN.y, MAN.w, 240);
    return;
  }
  drawLitFoot(ctx, f, st, x, MAN.y, MAN.w);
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

/** The caber's outline in card units at a moment (its four corners), for clipping to it. */
function caberPath(ctx: Ctx, s: ReturnType<typeof stateAt>): void {
  const c = Math.cos(s.ang);
  const n = Math.sin(s.ang);
  const pt = (x: number, y: number): [number, number] => [s.cx + x * c - y * n, s.cy + x * n + y * c];
  const h = CAB.len / 2;
  ctx.beginPath();
  for (const [i, [x, y]] of ([[-CAB.w1 / 2, -h], [CAB.w1 / 2, -h], [CAB.w0 / 2, h], [-CAB.w0 / 2, h]] as const).entries()) {
    const [px, py] = pt(x, y);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/** Whether the caber stands beside his toe: in his toes, or landed and he's nearly down beside it from his hop over
 *  (his foot's middle within 5 units of where it ends: his toe a few units short of the wood, so drawing his foot over
 *  it from here on changes nothing but the odd hair; he never comes nearer than touching). */
function besideToe(s: ReturnType<typeof stateAt>): boolean {
  return s.inToes || (s.thud > 0 && Math.abs(s.mx - (s.dir > 0 ? XR : XL)) < 5);
}

/** His toe pressed against the caber's side: a soft contact shade on the wood where the toe meets it (on the wood only,
 *  its edge the caber's own). His foot is drawn after the caber here, so the toe's own outline is whole. */
function press(ctx: Ctx, P: Parts, s: ReturnType<typeof stateAt>, t: number): void {
  if (!besideToe(s)) return;
  const { st, x } = stanceAt(P, s, t);
  const side = s.cx > s.mx ? 1 : -1;
  const px = x + side * (side > 0 ? TOUCH.big : TOUCH.little) * st.sx;
  const py = MAN.y - s.lift - 20 * st.sy;
  ctx.save();
  caberPath(ctx, s);
  ctx.clip();
  const g = ctx.createRadialGradient(px, py, 0, px, py, 15);
  g.addColorStop(0, rgba('#2a1a0c', 0.42));
  g.addColorStop(1, rgba('#2a1a0c', 0));
  ctx.fillStyle = g;
  ctx.fillRect(px - 16, py - 16, 32, 32);
  ctx.restore();
}

/** The caber's shade on him: where it stands close in front of him (in his toes, or landed while he hops over to it
 *  and he passes behind it), a soft contact shade hugging both its edges; while it flies across in front of him, its
 *  cast shadow down and to the right, away from the sun. Kept only where his foot and leg are (a small scratch layer at
 *  2x, the shade alone). */
function caberShade(ctx: Ctx, P: Parts, s: ReturnType<typeof stateAt>, t: number): void {
  const flying = !s.inToes && s.thud === 0;
  const { f, st, x } = stanceAt(P, s, t);
  const d = 1 / f.k;
  const K = 2;
  const [c, g] = scratch();
  const bx = x - c.width / K / 2;
  const by = MAN.y - s.lift - c.height / K + 10;
  // (only when it's over him)
  if (s.cx + CAB.len / 2 < bx || s.cx - CAB.len / 2 > bx + c.width / K) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(K, 0, 0, K, -bx * K, -by * K);
  drawLegColumn(g, f, P.col, st, x, MAN.y, MAN.w, 240);
  g.save();
  g.translate(x, MAN.y - s.lift);
  g.rotate(st.tilt);
  g.scale(st.sx, st.sy);
  g.drawImage(f.canvas, -f.ox * d, -f.oy * d, f.canvas.width * d, f.canvas.height * d);
  g.restore();
  g.globalCompositeOperation = 'source-in';
  g.save();
  if (flying) g.translate(6, 7);
  g.filter = flying ? 'blur(4px)' : 'blur(9px)';
  caberPath(g, s);
  g.fillStyle = rgba('#2a1a10', flying ? 0.38 : 0.6);
  g.fill();
  g.restore();
  g.globalCompositeOperation = 'source-over';
  g.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, bx, by, c.width / K, c.height / K);
}
const scratchC = C.slot<[HTMLCanvasElement, Ctx]>();
function scratch(): [HTMLCanvasElement, Ctx] {
  if (!scratchC.v) scratchC.v = makeCanvas(280, 320);
  return scratchC.v;
}

/** The flags on the marquees and the poles snapping in the breeze. */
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
}

/** The rope's height at x (its sagging spans between the posts, as rope() draws them). */
const ROPE_Y = 262;
const SPANS = [[0, 170, ROPE_Y - 4], [170, 330, ROPE_Y - 6], [330, 500, ROPE_Y - 6], [500, 600, ROPE_Y - 6]] as const;
function ropeAt(x: number): number {
  for (const [a, b, y0] of SPANS) {
    if (x > b) continue;
    const u = (x - a) / (b - a);
    return (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * (ROPE_Y + 8) + u * u * (ROPE_Y - 6);
  }
  return ROPE_Y - 6;
}

/** Pennants on the rope (red, white, blue), swinging in the breeze; when the caber lands the ground's thud runs along
 *  the rope from where it hit and they jump. */
function bunting(ctx: Ctx, s: ReturnType<typeof stateAt>, t: number): void {
  const cols = ['#c8302a', '#f4f0e4', '#2a5ab8'];
  // (from the thistles' right: they stand in front of the rope at the left)
  for (let i = 5; i < 22; i++) {
    const x = 12 + i * 25.5;
    const y = ropeAt(x) + 1;
    // the thud's wave: from the caber's foot outwards along the rope, a jump and a swing that dies away
    // (quick along the rope, and over well before the throw's half ends: a thud lasts 1.6 s, the wave 0.4 + 1.1)
    const d = Math.abs(x - s.cx) / 1300;
    const k = s.thud - d;
    const jump = k > 0 && k < 1.1 ? Math.sin(k * 14) * Math.exp(-k * 3.2) * (1 - k / 1.1) : 0;
    const swing = Math.sin(t * w(4) + i * 0.9) * 0.12 + jump * 1.2;
    const yy = y - Math.abs(jump) * 10;
    ctx.save();
    ctx.translate(x, yy);
    ctx.rotate(swing);
    ctx.fillStyle = cols[i % 3];
    ctx.strokeStyle = rgba(INK, 0.75);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba('#000000', 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const s = stateAt(t);
  games(ctx, t);
  // (the caber always in front of his leg, never over it; in his toes it stands just beside his big toe, its side
  // against the toe, and his foot is drawn after it so the toe's outline is whole where it meets the wood; flying and
  // landed it's in front of him: he hops over to it from behind, and it's beside his toe only once he's down by it)
  man(ctx, P, s, t, 'leg');
  if (besideToe(s)) {
    caber(ctx, P, s);
    man(ctx, P, s, t, 'foot');
    caberShade(ctx, P, s, t);
    press(ctx, P, s, t);
  } else {
    man(ctx, P, s, t, 'foot');
    caberShade(ctx, P, s, t);
    caber(ctx, P, s);
  }
  thud(ctx, s);
  bunting(ctx, s, t);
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
