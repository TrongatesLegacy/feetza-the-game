// Party Popper's card (Epic: a window, always moving): the beach popper (the Epic gate, PP2). A beach party at night:
// a deep blue sky full of stars over a dark sea, two palms leaning in from the edges with a string of fairy lights
// swagged between them, a bonfire on the sand at the left lighting the party, the sand trodden with footprints. A
// giant party popper (a foil cone in gold and magenta stripes, its mouth capped in tissue) lies propped on a bank of
// sand in the middle, aimed up over the dancers; its string runs from its tail to two feet in the front (Toe-Sock Tina
// and Barefoot Bob, their legs running up out of the picture), who grip it in their toes like a tug-of-war rope. A
// crowd dances on the right (Pedicure Patty, Clumsy Clara, Baby Toes, Hairy Harold and a small boss, Sandcastle Sam).
// The pullers tug once, twice, and POP: the cap tears off, streamers and confetti burst up over the dancers (the big
// shape at the upper right), the pullers tumble back on the sand, the popper kicks. The confetti rains down on the
// crowd and every one of them freezes mid-dance (stunned, stars circling), holds, shakes it off and dances on; the
// pullers pick the string up, the cap is back for the next round.
//
// Far to near: the sky and the sea, the palms and the lights' wire, the sand and the bank: painted once. Live: the
// fairy lights, the bonfire, the dancers, the popper, the pullers and the string, the burst.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { billows, dizzy, fireJet } from '../../art/scene/fx';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { foamLace, sand, water } from '../../art/scene/materials';
import { skyFill, stars } from '../../art/scene/sky';
import { type RGB, skyEnv, vinyl } from '../../art/scene/vinyl';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('partypopper');
/** The bonfire's billows: the card's own, small, warmed in prepare. */
const FLAMES = { cache: C.map<string, HTMLCanvasElement[]>(), size: 40 };
const FIRE: string[] = ['#fffbe8', '#ffe8a0', '#ffc04a', '#ff8a24', '#f0501a', '#b8240e'];

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The sea's horizon and the shore. */
const HOR = 116;
const shoreY = (x: number) => 150 + Math.sin(x * 0.021 + 0.6) * 3 + Math.sin(x * 0.057) * 1.5;
/** The bonfire on the sand at the left. */
const FIREPIT = { x: 56, y: 210 };
/** The popper: its tail (the string's end) and its mouth, their radii. */
const TAIL = { x: 226, y: 256 };
const MOUTH = { x: 324, y: 158 };
const R0 = 11;
const R1 = 40;
const AX = (() => {
  const dx = MOUTH.x - TAIL.x;
  const dy = MOUTH.y - TAIL.y;
  const l = Math.hypot(dx, dy);
  return { x: dx / l, y: dy / l, l, ang: Math.atan2(dy, dx) };
})();
/** The mouth's ellipse: across the cone (r1) and along it (foreshortened). */
const MOUTH_RY = R1 * 0.42;

/** The pullers in front, the string through their toes. */
const PULLERS = [
  { id: 'flipflop', x: 102, y: 290, w: 64, flip: false },
  { id: 'tina', x: 164, y: 283, w: 60, flip: false },
] as const;
/** The dancers: who, where, how big, their beat's phase. */
const DANCERS = [
  { id: 'clara', x: 430, y: 206, w: 50, ph: 0.4 },
  { id: 'baby', x: 496, y: 208, w: 50, ph: 0.15 },
  { id: 'patty', x: 392, y: 256, w: 64, ph: 0.65 },
  { id: 'sandcastle', x: 462, y: 266, w: 70, ph: 0.9 },
  { id: 'harold', x: 528, y: 258, w: 62, ph: 0.3 },
] as const;

/** The beats: two tugs, the pop, the freeze and the thaw, the pullers back up, the cap back. */
const TUG1 = 0.25;
const TUG2 = 0.85;
const POP = 1.4;
const FREEZE = POP + 0.5;
const THAW = FREEZE + 1.6;
const UP0 = 4.3;
const UP1 = 5.5;
const CAP = 5.0;
const STILL_T = POP + 1.25;

const CONFETTI = ['#ff3d7f', '#ffd23f', '#3ddc97', '#4cc9f0', '#b06bff', '#ff8c42', '#fff4e0'];

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR }, [
    [0, '#0a0e2a'],
    [0.55, '#1a2050'],
    [0.85, '#3a3266'],
    [1, '#5a3e6a'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: HOR - 20 }, 150);
  // the Milky Way: a faint band across, its dust lanes
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 260; i++) {
    const u = r();
    const x = u * W;
    const y = 10 + u * 50 + (r() - 0.5) * 26;
    ctx.fillStyle = rgba('#c8c8ff', 0.05 + r() * 0.12);
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.restore();
  glowFast(ctx, 280, 46, 160, '#3a3a7a', 0.18);
  // the far headland and its lighthouse, the warm glow of a town along the shore
  ctx.fillStyle = '#141632';
  ctx.beginPath();
  ctx.moveTo(380, HOR);
  ctx.quadraticCurveTo(450, HOR - 16, 520, HOR - 12);
  ctx.lineTo(W, HOR - 14);
  ctx.lineTo(W, HOR);
  ctx.fill();
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = rgba(['#ffd080', '#ffb060', '#fff0c0'][i % 3], 0.5 + r() * 0.4);
    ctx.fillRect(420 + r() * 130, HOR - 6 - r() * 6, 1.4, 1.2);
  }
}

function sea(ctx: Ctx, r: R): void {
  water(ctx, r, 0, W, HOR, 160, { far: '#2a2a58', near: '#101838', deep: '#182048', ripple: '#6a6aa8', ripples: 70, glitterX: 70, glitter: '#ffb070', glitterA: 0.5, glitterW: 80, sky: '#4a3a70', skyA: 0.35, swells: 6, crest: '#4a4a88', seed: 7 });
}

/** A palm leaning in from an edge: a ringed trunk (bent), a crown of fronds lit from the fire's side. */
function palm(ctx: Ctx, r: R, x0: number, base: number, lean: number, h: number): { x: number; y: number } {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    pts.push([x0 + lean * h * (u * u * 0.7 + u * 0.3), base - h * u]);
  }
  const top = pts[pts.length - 1];
  // the trunk: one tapered, bending form (lit on the fire's side), ringed with its old leaf scars
  const wd = (i: number) => 10 - i * 0.32;
  const edge = (sd: number) =>
    pts.map(([x, y], i) => {
      const [ax, ay] = pts[Math.max(0, i - 1)];
      const [bx, by] = pts[Math.min(16, i + 1)];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      return [x + (-(by - ay) / l) * wd(i) * sd, y + ((bx - ax) / l) * wd(i) * sd] as [number, number];
    });
  const L = edge(1);
  const Rt = edge(-1);
  const trunk = (p: Ctx) => {
    p.moveTo(L[0][0], L[0][1]);
    for (const [x, y] of L) p.lineTo(x, y);
    for (const [x, y] of [...Rt].reverse()) p.lineTo(x, y);
    p.closePath();
  };
  const bx0 = Math.min(...L.map((q) => q[0]), ...Rt.map((q) => q[0]));
  const bx1 = Math.max(...L.map((q) => q[0]), ...Rt.map((q) => q[0]));
  solid(ctx, trunk, { x: bx0, y: top[1], w: bx1 - bx0, h: base - top[1] }, 'wood', '#8a7c70', { line: 1.3, ink: '#140c14', formSize: 18 });
  ctx.save();
  ctx.beginPath();
  trunk(ctx);
  ctx.clip();
  for (let i = 1; i < 16; i++) {
    const [ax, ay] = L[i];
    const [bx, by] = Rt[i];
    ctx.strokeStyle = rgba('#140c14', 0.5);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 3, bx, by);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffb070', 0.18);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay + 2);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 5, bx, by + 2);
    ctx.stroke();
  }
  ctx.restore();
  void r;
  // fronds: long arching leaves, their leaflets combed off a midrib
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = -Math.PI + (i / (fronds - 1)) * Math.PI + (r() - 0.5) * 0.3;
    const len = 62 + r() * 26;
    const droop = 0.9 + r() * 0.5;
    const lit = Math.cos(a + Math.PI) > 0 === lean > 0 ? 0.35 : 0.1;
    const midCol = mix('#1e3a2a', '#ffb070', lit * 0.4);
    const pt = (u: number): [number, number] => {
      const dx = Math.cos(a) * len * u;
      const dy = Math.sin(a) * len * u * 0.6 + droop * len * u * u * 0.55;
      return [top[0] + dx, top[1] + dy];
    };
    for (let j = 1; j < 18; j++) {
      const u = j / 18;
      const [px, py] = pt(u);
      const [qx, qy] = pt(u + 0.04);
      const na = Math.atan2(qy - py, qx - px);
      const ll = 16 * Math.sin(u * Math.PI) + 3;
      for (const sd of [-1, 1]) {
        ctx.strokeStyle = sd < 0 ? mix(midCol, '#0a140e', 0.35) : midCol;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + Math.cos(na + sd * 1.1) * ll * 0.6, py + Math.sin(na + sd * 1.1) * ll * 0.6, px + Math.cos(na + sd * 0.7) * ll, py + Math.sin(na + sd * 0.7) * ll + ll * 0.4);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = shade(midCol, 0.2);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let j = 0; j <= 18; j++) {
      const [px, py] = pt(j / 18);
      if (j) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  // coconuts
  for (const [dx, dy] of [
    [-5, 6],
    [4, 7],
    [0, 11],
  ]) solid(ctx, (p) => p.arc(top[0] + dx, top[1] + dy, 5, 0, TAU), { x: top[0] + dx - 5, y: top[1] + dy - 5, w: 10, h: 10 }, 'wood', '#4a3020', { line: 1, ink: '#140c0c', formSize: 10 });
  return { x: top[0], y: top[1] };
}

/** The fairy lights' wire between the palms (the bulbs are live). */
const WIRE: { x: number; y: number }[] = [];
function wirePt(u: number, a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) + Math.sin(u * Math.PI) * 46 };
}
const PALM_L = { x: -2, base: 232, lean: 0.3, h: 200 };
const PALM_R = { x: 552, base: 222, lean: -0.3, h: 190 };
/** Where the crowns are (worked out as the palms draw them). */
const CROWN_L = { x: PALM_L.x + PALM_L.lean * PALM_L.h, y: PALM_L.base - PALM_L.h };
const CROWN_R = { x: PALM_R.x + PALM_R.lean * PALM_R.h, y: PALM_R.base - PALM_R.h };
for (let i = 0; i < 26; i++) WIRE.push(wirePt((i + 0.5) / 26, { x: CROWN_L.x + 6, y: CROWN_L.y + 10 }, { x: CROWN_R.x - 6, y: CROWN_R.y + 10 }));

function beach(ctx: Ctx, r: R): void {
  // the wet sand along the water, holding the fire's light, then the dry sand up the beach
  const top = (x: number) => shoreY(x);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, top(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.clip();
  sand(ctx, r, { x: 0, y: 140, w: W, h: H - 140 }, '#8a7a7a', { light: '#ffb070', shadow: '#3a3a6a', ripples: 70, sparkle: 0.4, seed: 9 });
  // the wet band along the edge: darker, the fire and the lights reflected in it
  const g = ctx.createLinearGradient(0, 148, 0, 176);
  g.addColorStop(0, rgba('#1a1838', 0.7));
  g.addColorStop(1, rgba('#1a1838', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 140, W, 40);
  // the night over the sand: cool far, the fire's warmth pooled round the left and the lights' along the middle
  const n = ctx.createLinearGradient(0, 150, 0, H);
  n.addColorStop(0, rgba('#1a1a44', 0.5));
  n.addColorStop(1, rgba('#1a1a44', 0.2));
  ctx.fillStyle = n;
  ctx.fillRect(0, 140, W, H - 140);
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate(FIREPIT.x, FIREPIT.y);
  ctx.scale(1, 0.42);
  const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, 300);
  fg.addColorStop(0, rgba('#ff9a40', 0.55));
  fg.addColorStop(0.35, rgba('#ff7a30', 0.22));
  fg.addColorStop(1, rgba('#ff7a30', 0));
  ctx.fillStyle = fg;
  ctx.fillRect(-300, -300, 600, 600);
  ctx.restore();
  ctx.save();
  ctx.translate(300, 200);
  ctx.scale(1, 0.3);
  const lg = ctx.createRadialGradient(0, 0, 0, 0, 0, 280);
  lg.addColorStop(0, rgba('#ffc070', 0.16));
  lg.addColorStop(1, rgba('#ffc070', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(-280, -280, 560, 560);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  // footprints: pairs of dents trodden all over (lit lip on the fire's side, shade in the hollow)
  for (let i = 0; i < 70; i++) {
    const k = r() ** 0.8;
    const y = 168 + k * (H - 168);
    const x = r() * W;
    const s = 0.5 + k * 0.9;
    const a = (r() - 0.5) * 1.2;
    for (const sd of [-1, 1]) {
      ctx.save();
      ctx.translate(x + sd * 4 * s, y + sd * 2 * s);
      ctx.rotate(a);
      ctx.fillStyle = rgba('#1a1430', 0.3);
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.6 * s, 4.6 * s * 0.55, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffc080', 0.16);
      ctx.beginPath();
      ctx.ellipse(0.8 * s, 1 * s, 2.4 * s, 4 * s * 0.5, 0, -1.2, 1.6);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
  foamLace(ctx, r, top, 0, W, 6, { a: 0.55, col: '#c8c8f0', shadow: '#2a2a5a', seed: 3 });
}

/** The bank the popper rests on: a heap of sand, its lit face to the fire, its shadow cast down-right. */
function bank(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.translate(AX.x * 12, AX.y * 12);
  const sg = ctx.createRadialGradient(TAIL.x + 70, TAIL.y - 8, 0, TAIL.x + 70, TAIL.y - 8, 110);
  sg.addColorStop(0, rgba('#0a0818', 0.55));
  sg.addColorStop(1, rgba('#0a0818', 0));
  ctx.save();
  ctx.translate(0, TAIL.y - 8);
  ctx.scale(1, 0.3);
  ctx.translate(0, -(TAIL.y - 8));
  ctx.fillStyle = sg;
  ctx.fillRect(TAIL.x - 60, TAIL.y - 120, 260, 230);
  ctx.restore();
  ctx.restore();
  const mound = (p: Ctx) => {
    p.moveTo(TAIL.x + 6, TAIL.y + 8);
    p.quadraticCurveTo(TAIL.x + 40, TAIL.y - 40, TAIL.x + 96, TAIL.y - 30);
    p.quadraticCurveTo(TAIL.x + 140, TAIL.y - 20, TAIL.x + 150, TAIL.y + 2);
    p.closePath();
  };
  ctx.save();
  ctx.beginPath();
  mound(ctx);
  ctx.clip();
  sand(ctx, r, { x: TAIL.x, y: TAIL.y - 44, w: 156, h: 56 }, '#7a6a72', { light: '#ffb070', shadow: '#2a2a5a', ripples: 6, sparkle: 0.8, seed: 12 });
  const g = ctx.createLinearGradient(TAIL.x + 20, 0, TAIL.x + 150, 0);
  g.addColorStop(0, rgba('#ffb070', 0.2));
  g.addColorStop(1, rgba('#14123a', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(TAIL.x, TAIL.y - 50, 160, 70);
  ctx.restore();
}

/** Beach things on the near sand: a bucket and spade (Sam's), a beach ball, flip-flops, a cool box. */
function things(ctx: Ctx): void {
  // the cool box at the right front, its lid lit
  const bx = 318;
  const by = 284;
  ctx.fillStyle = rgba('#0a0818', 0.5);
  ctx.beginPath();
  ctx.ellipse(bx + 6, by, 34, 6, 0, 0, TAU);
  ctx.fill();
  solid(ctx, (p) => p.roundRect(bx - 26, by - 30, 52, 30, 4), { x: bx - 26, y: by - 30, w: 52, h: 30 }, 'plastic', '#2a7ad8', { line: 1.4, ink: '#0a1430', formSize: 30 });
  solid(ctx, (p) => p.roundRect(bx - 28, by - 36, 56, 9, 3), { x: bx - 28, y: by - 36, w: 56, h: 9 }, 'plastic', '#f4f0e8', { line: 1.4, ink: '#0a1430', formSize: 9 });
  ctx.fillStyle = rgba('#ffc080', 0.35);
  ctx.fillRect(bx - 26, by - 35, 20, 2);
  // a beach ball by the dancers
  const cx = 360;
  const cy = 270;
  const rr = 13;
  ctx.fillStyle = rgba('#0a0818', 0.45);
  ctx.beginPath();
  ctx.ellipse(cx + 5, cy + rr - 1, rr * 1.1, 3.5, 0, 0, TAU);
  ctx.fill();
  const segs = ['#ff3d5a', '#fff4e0', '#3a8af0', '#fff4e0', '#ffd23f', '#fff4e0'];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = segs[i];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rr, (i / 6) * TAU - 0.4, ((i + 1) / 6) * TAU - 0.4);
    ctx.closePath();
    ctx.fill();
  }
  const bg = ctx.createRadialGradient(cx - 5, cy - 5, 1, cx, cy, rr);
  bg.addColorStop(0, rgba('#ffffff', 0.5));
  bg.addColorStop(0.5, rgba('#ffffff', 0));
  bg.addColorStop(1, rgba('#14123a', 0.5));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, rr, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#140c20';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // a bucket and spade (Sam's) behind the dancers
  const kx = 540;
  const ky = 222;
  solid(ctx, (p) => {
    p.moveTo(kx - 9, ky - 16);
    p.lineTo(kx + 9, ky - 16);
    p.lineTo(kx + 7, ky);
    p.lineTo(kx - 7, ky);
    p.closePath();
  }, { x: kx - 9, y: ky - 16, w: 18, h: 16 }, 'plastic', '#e8302a', { line: 1.1, ink: '#200a10', formSize: 14 });
  ctx.strokeStyle = '#3a6ad8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(kx - 16, ky - 24);
  ctx.lineTo(kx - 12, ky - 2);
  ctx.stroke();
  // shells, a drink with its straw and paper umbrella, wrack along the tideline, a trail of footprints to the sea
  for (const [sx, sy, sr, col] of [
    [250, 286, 5, '#f4d8c8'],
    [318, 296, 4, '#e8c0a8'],
    [282, 268, 3.5, '#f8e8e0'],
    [404, 290, 4.5, '#f0c8b0'],
  ] as const) {
    solid(ctx, (p) => {
      p.moveTo(sx - sr, sy);
      p.quadraticCurveTo(sx, sy - sr * 1.6, sx + sr, sy);
      p.closePath();
    }, { x: sx - sr, y: sy - sr * 1.6, w: sr * 2, h: sr * 1.6 }, 'enamel', col, { line: 0.9, ink: '#2a1a20', formSize: sr * 2 });
    ctx.strokeStyle = rgba('#8a5a50', 0.6);
    ctx.lineWidth = 0.6;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + k * sr * 0.4, sy - sr * 1.2);
      ctx.stroke();
    }
  }
  const cupX = 268;
  const cupY = 282;
  ctx.fillStyle = rgba('#0a0818', 0.45);
  ctx.beginPath();
  ctx.ellipse(cupX + 4, cupY, 10, 3, 0, 0, TAU);
  ctx.fill();
  solid(ctx, (p) => {
    p.moveTo(cupX - 7, cupY - 20);
    p.lineTo(cupX + 7, cupY - 20);
    p.lineTo(cupX + 5, cupY);
    p.lineTo(cupX - 5, cupY);
    p.closePath();
  }, { x: cupX - 7, y: cupY - 20, w: 14, h: 20 }, 'plastic', '#ff5a8a', { line: 1, ink: '#200a14', formSize: 12 });
  ctx.strokeStyle = '#f4f0e8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cupX + 2, cupY - 18);
  ctx.lineTo(cupX + 6, cupY - 30);
  ctx.stroke();
  ctx.fillStyle = '#3ad0c0';
  ctx.beginPath();
  ctx.moveTo(cupX - 10, cupY - 26);
  ctx.quadraticCurveTo(cupX - 3, cupY - 34, cupX + 4, cupY - 26);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const fx = lerp(250, 380, u) + (i % 2) * 6;
    const fy = lerp(170, 250, u * u);
    const s = 0.6 + u * 0.7;
    ctx.fillStyle = rgba('#120e2a', 0.35);
    ctx.beginPath();
    ctx.ellipse(fx, fy, 2.8 * s, 1.6 * s, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffc080', 0.14);
    ctx.beginPath();
    ctx.ellipse(fx + 0.8, fy + 1, 2.6 * s, 1.2 * s, 0.3, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#1a2a1a', 0.7);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 14; i++) {
    const wx = 130 + i * 30 + Math.sin(i * 3) * 8;
    const wy = shoreY(wx) + 14 + Math.sin(i * 1.7) * 3;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 6, wy - 3, wx + 12, wy + 1);
    ctx.stroke();
  }
  // flip-flops kicked off at the left front
  for (const [fx, fy, fa] of [
    [36, 282, 0.4],
    [54, 292, -0.3],
  ] as const) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(fa);
    solid(ctx, (p) => p.ellipse(0, 0, 6, 13, 0, 0, TAU), { x: -6, y: -13, w: 12, h: 26 }, 'rubber', '#ff8a3a', { line: 1, ink: '#200a10', formSize: 12 });
    ctx.strokeStyle = '#fff4e0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-5, 2);
    ctx.lineTo(0, -7);
    ctx.lineTo(5, 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** The bonfire's pit: a ring of stones and charred driftwood (the flames are live). */
function pit(ctx: Ctx): void {
  const { x, y } = FIREPIT;
  for (let i = 0; i < 4; i++) {
    const a = -0.4 + i * 0.5;
    ctx.save();
    ctx.translate(x, y - 6);
    ctx.rotate(a - 0.9);
    solid(ctx, (p) => p.roundRect(-24, -3.5, 48, 7, 3), { x: -24, y: -3.5, w: 48, h: 7 }, 'wood', i % 2 ? '#3a2a24' : '#4a3428', { line: 1.1, ink: '#100808', formSize: 7 });
    ctx.restore();
  }
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + (i / 8) * 0.9);
    const sx = x + Math.cos(a) * 30;
    const sy = y + Math.sin(a) * 7 - 1;
    solid(ctx, (p) => p.ellipse(sx, sy, 7, 5, 0, 0, TAU), { x: sx - 7, y: sy - 5, w: 14, h: 10 }, 'stone', '#5a5260', { line: 1, ink: '#100810', formSize: 10 });
  }
  glowFast(ctx, x, y - 4, 30, '#ff7a20', 0.6);
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  sea(ctx, r);
  beach(ctx, r);
  palm(ctx, r, PALM_L.x, PALM_L.base, PALM_L.lean, PALM_L.h);
  palm(ctx, r, PALM_R.x, PALM_R.base, PALM_R.lean, PALM_R.h);
  // the lights' wire
  ctx.strokeStyle = '#0a0a18';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const p = wirePt(i / 40, { x: CROWN_L.x + 6, y: CROWN_L.y + 10 }, { x: CROWN_R.x - 6, y: CROWN_R.y + 10 });
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  }
  ctx.stroke();
  pit(ctx);
  bank(ctx, r);
  things(ctx);
}

// ——— the parts ———

const FIRELIGHT: FootLight = {
  key: { from: [-0.85, -0.4], lit: '#ffd8a8', shade: '#5a4a8a' },
  wash: '#f4ecff',
  bounce: { col: '#ff9a50', a: 0.25, h: 0.3 },
  rims: [{ from: [-0.9, -0.2], col: '#ffa860', a: 0.55, w: 2.4 }],
};
const PARTYLIGHT: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#ffe0b8', shade: '#6a5a9a' },
  wash: '#f4eeff',
  bounce: { col: '#ffb070', a: 0.2, h: 0.3 },
  rims: [{ from: [-0.8, -0.4], col: '#ffb070', a: 0.5, w: 1.8 }],
};

interface Parts {
  pullers: LitFoot[];
  pullUp: LitFoot[];
  pullCol: HTMLCanvasElement[];
  dancers: LitFoot[];
  danceCol: HTMLCanvasElement[];
  popper: { c: HTMLCanvasElement; x: number; y: number };
  cap: HTMLCanvasElement;
  smoke: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
}

/** The popper: a foil cone painted pixel by pixel (gold and magenta stripes winding round it, crinkled, the night and
 *  the fire reflected in it), its tail crimped, its mouth an open lip with confetti packed inside. */
function popperSprite(): { c: HTMLCanvasElement; x: number; y: number } {
  const pad = 8;
  const x0 = Math.min(TAIL.x, MOUTH.x) - R1 - pad;
  const y0 = Math.min(TAIL.y, MOUTH.y) - R1 - pad;
  const x1 = Math.max(TAIL.x, MOUTH.x) + R1 + pad;
  const y1 = Math.max(TAIL.y, MOUTH.y) + R1 + pad;
  const [c, x] = makeCanvas(Math.ceil(x1 - x0), Math.ceil(y1 - y0));
  x.translate(-x0, -y0);
  const px = -AX.y;
  const py = AX.x;
  const gold: RGB = [242, 190, 52];
  const mag: RGB = [222, 44, 124];
  const env = skyEnv('#1a2050', '#5a3e6a', '#3a2a2a', '#ff9a40', -1);
  vinyl(x, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, (X, Y) => {
    const dx = X - TAIL.x;
    const dy = Y - TAIL.y;
    const s = (dx * AX.x + dy * AX.y) / AX.l;
    const d = dx * px + dy * py;
    if (s < -0.06 || s > 1) return null;
    const R = R0 + (R1 - R0) * Math.max(0, s);
    // (the tail's crimp: a rounded nub)
    const Rr = s < 0 ? R0 * Math.sqrt(Math.max(0, 1 - (s / 0.06) ** 2)) : R;
    const u = d / Rr;
    if (Math.abs(u) >= 1) return null;
    const cz = Math.sqrt(1 - u * u);
    // stripes winding round it; thin white borders; a crinkle in the foil
    const wind = s * 7.5 + Math.asin(u) / Math.PI;
    const f = wind - Math.floor(wind);
    const crin = vnoise(X / 3.2, Y / 3.2, 5) - 0.5;
    const band = Math.floor(wind) % 2 === 0;
    let col: RGB = band ? gold : mag;
    if (f < 0.06 || f > 0.94) col = [250, 240, 220];
    const k = 1 + crin * 0.18;
    col = [col[0] * k, col[1] * k, col[2] * k];
    const nx = px * u + crin * 0.25;
    const ny = py * u + crin * 0.2;
    const edge = sat((1 - Math.abs(u)) * Rr * 1.2);
    return { a: edge * (s < 0 ? sat((s + 0.06) * 60) : 1), col, h: cz * Rr, n: [nx, ny, cz], ao: s < 0.04 ? 0.6 : 1 };
  }, { light: [-0.8, -0.3, 0.55], lightCol: '#ffc888', lightA: 0.9, ambient: '#4a4a8a', ambientA: 0.55, env, gloss: 0.7, shine: 30, specA: 0.7, rim: [0.6, -0.5, -0.4], rimCol: '#9aa8ff', rimA: 0.45 });
  // the mouth: its foil lip and the dark inside, packed with confetti
  x.save();
  x.translate(MOUTH.x, MOUTH.y);
  x.rotate(AX.ang);
  x.fillStyle = '#1a1028';
  x.beginPath();
  x.ellipse(0, 0, MOUTH_RY, R1, 0, 0, TAU);
  x.fill();
  for (let i = 0; i < 60; i++) {
    const a = hash(i) * TAU;
    const rr = Math.sqrt(hash(i + 50)) * 0.85;
    x.fillStyle = CONFETTI[i % CONFETTI.length];
    x.globalAlpha = 0.55 + hash(i + 9) * 0.4;
    x.fillRect(Math.cos(a) * rr * MOUTH_RY - 1.5, Math.sin(a) * rr * R1 - 1, 3, 2);
  }
  x.globalAlpha = 1;
  const ig = x.createRadialGradient(-MOUTH_RY * 0.6, 0, 0, 0, 0, R1);
  ig.addColorStop(0, rgba('#0a0614', 0.7));
  ig.addColorStop(1, rgba('#0a0614', 0));
  x.fillStyle = ig;
  x.beginPath();
  x.ellipse(0, 0, MOUTH_RY, R1, 0, 0, TAU);
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = '#d8a030';
  x.stroke();
  x.lineWidth = 1.4;
  x.strokeStyle = '#fff0b0';
  x.beginPath();
  x.ellipse(0, 0, MOUTH_RY - 1, R1 - 1, 0, Math.PI * 0.9, Math.PI * 1.6);
  x.stroke();
  x.lineWidth = 1.2;
  x.strokeStyle = '#2a1408';
  x.beginPath();
  x.ellipse(0, 0, MOUTH_RY + 2, R1 + 2, 0, 0, TAU);
  x.stroke();
  x.restore();
  return { c, x: x0, y: y0 };
}

/** The tissue cap over the mouth: pale pink paper gathered round the lip, its folds catching the light. */
function capSprite(): HTMLCanvasElement {
  const S = 2 * R1 + 12;
  const [c, x] = makeCanvas(S, S);
  x.translate(S / 2, S / 2);
  x.fillStyle = '#f8d8e8';
  x.beginPath();
  x.ellipse(0, 0, MOUTH_RY + 3, R1 + 3, 0, 0, TAU);
  x.fill();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    x.strokeStyle = rgba(i % 2 ? '#c890b0' : '#ffffff', 0.6);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(Math.cos(a) * (MOUTH_RY + 2), Math.sin(a) * (R1 + 2));
    x.stroke();
  }
  const g = x.createRadialGradient(-MOUTH_RY * 0.5, -R1 * 0.3, 2, 0, 0, R1 + 3);
  g.addColorStop(0, rgba('#ffffff', 0.5));
  g.addColorStop(1, rgba('#6a4a7a', 0.45));
  x.fillStyle = g;
  x.beginPath();
  x.ellipse(0, 0, MOUTH_RY + 3, R1 + 3, 0, 0, TAU);
  x.fill();
  x.strokeStyle = '#d8a030';
  x.lineWidth = 3;
  x.stroke();
  x.strokeStyle = '#2a1408';
  x.lineWidth = 1.1;
  x.beginPath();
  x.ellipse(0, 0, MOUTH_RY + 4.5, R1 + 4.5, 0, 0, TAU);
  x.stroke();
  return c;
}

function softSprite(col: string, a: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(48, 48);
  const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.6, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return c;
}

/** A leg column made round: the fire's warmth down its left edge, the night's shade down its right. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  // (the leg stands in the middle of its canvas: its edges taken from the frame, not read back from the GPU)
  const a = c.width * 0.27;
  const b = c.width * 0.73;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba('#ffb070', 0.35));
  g.addColorStop(0.18, rgba('#ffb070', 0.08));
  g.addColorStop(0.45, rgba('#000000', 0));
  g.addColorStop(0.8, rgba('#0a0a2a', 0.35));
  g.addColorStop(1, rgba('#0a0a2a', 0.6));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/** A leg column faded out at its top (a dancer's short leg into the night). */
function fadeUp(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.3, rgba('#000000', 0.6));
  g.addColorStop(0.55, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const pullers: LitFoot[] = [];
  const pullUp: LitFoot[] = [];
  const pullCol: HTMLCanvasElement[] = [];
  for (const p of PULLERS) {
    pullers.push(legTop(yield* litFootSteps(p.id, pose({ curl: 0.45, wiggle: [0.2, 0.1, 0.25, 0.1, 0.3] }), p.w, { leg: 40, light: FIRELIGHT, flip: p.flip })));
    yield;
    pullUp.push(legTop(yield* litFootSteps(p.id, pose({ curl: -0.55, wiggle: [-0.5, 0.4, -0.3, 0.45, -0.4] }), p.w, { leg: 40, light: FIRELIGHT, flip: p.flip })));
    pullCol.push(roundLeg(legColumn(pullers[pullers.length - 1], { col: '#0a0a24', a: 0.7 }, 60)));
    yield;
  }
  const dancers: LitFoot[] = [];
  const danceCol: HTMLCanvasElement[] = [];
  for (const [i, d] of DANCERS.entries()) {
    dancers.push(legTop(yield* litFootSteps(d.id, pose({ curl: -0.15, wiggle: [0.3, -0.2, 0.25, -0.15, 0.2].map((v) => (i % 2 ? -v : v)) }), d.w, { leg: 40, light: PARTYLIGHT, flip: i % 2 === 1 })));
    danceCol.push(fadeUp(roundLeg(legColumn(dancers[i], { col: '#14123a', a: 0.75 }, 40))));
    yield;
  }
  for (const c of FIRE) {
    billows(c, false, FLAMES);
    yield;
  }
  billows('#1c1012', true, FLAMES);
  yield;
  const popper = popperSprite();
  yield;
  const [shadow, sx] = makeCanvas(64, 20);
  const sg = sx.createRadialGradient(32, 10, 0, 32, 10, 32);
  sg.addColorStop(0, rgba('#0a0818', 0.85));
  sg.addColorStop(1, rgba('#0a0818', 0));
  sx.save();
  sx.scale(1, 20 / 64);
  sx.fillStyle = sg;
  sx.fillRect(0, 0, 64, 64);
  sx.restore();
  return (partsC.v = { pullers, pullUp, pullCol, dancers, danceCol, popper, cap: capSprite(), smoke: softSprite('#b8b0c8', 0.55), shadow });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** How hard the pullers are hauling (0 slack … 1 the big tug), and the popper's kick after the pop. */
function tugAt(t: number): number {
  if (t >= TUG1 && t < TUG1 + 0.45) return Math.sin(((t - TUG1) / 0.45) * Math.PI) * 0.45;
  if (t >= TUG2 && t < POP) return ease((t - TUG2) / (POP - TUG2));
  return 0;
}
function kickAt(t: number): number {
  if (t < POP || t > POP + 0.7) return 0;
  const u = (t - POP) / 0.7;
  return Math.exp(-u * 5) * Math.cos(u * 14) * (u < 0.05 ? u / 0.05 : 1);
}

/** A puller's stance: leaning back on the tug, thrown up and back at the pop, sat on the sand, back up by UP1. */
function pullerAt(t: number, i: number): { s: { tilt: number; sx: number; sy: number; lift: number }; up: boolean; seat: number } {
  const g = tugAt(t);
  const sway = Math.sin(t * w(TAU * 0.5) + i * 1.3) * 0.015;
  if (t >= POP && t < UP1) {
    const u = t - POP;
    // thrown: up and back, then down on the sand (a bounce), sat, then getting up
    const fly = u < 0.6 ? Math.sin((u / 0.6) * Math.PI) : 0;
    const bounce = u >= 0.6 && u < 0.85 ? Math.sin(((u - 0.6) / 0.25) * Math.PI) * 0.25 : 0;
    const seat = t < UP0 ? sat(u / 0.6) : 1 - ease(sat((t - UP0) / (UP1 - UP0)));
    return { s: { tilt: -0.05 * seat - fly * 0.04 + sway, sx: 1 + seat * 0.08 - fly * 0.04, sy: 1 - seat * 0.12 + fly * 0.06, lift: (fly + bounce) * 150 }, up: t < UP0 + 0.3, seat };
  }
  return { s: { tilt: -0.05 * g + sway, sx: 1 + g * 0.09, sy: 1 - g * 0.16, lift: 0 }, up: false, seat: 0 };
}

/** Where a puller's toes hold the string. */
function gripAt(t: number, i: number): { x: number; y: number } {
  const p = PULLERS[i];
  const { s } = pullerAt(t, i);
  const k = p.w / 220;
  return { x: p.x + 4 + Math.sin(s.tilt) * 20, y: p.y - 12 - s.lift * k };
}

/** The popper's kick: slid back down its bank and turned a touch. */
function popperOff(t: number): { dx: number; dy: number; rot: number } {
  const k = kickAt(t);
  const g = tugAt(t);
  return { dx: -AX.x * (k * 14 + g * 3), dy: -AX.y * (k * 14 + g * 3), rot: k * 0.06 };
}

function popper(ctx: Ctx, P: Parts, t: number): void {
  const o = popperOff(t);
  ctx.save();
  ctx.translate(TAIL.x + o.dx, TAIL.y + o.dy);
  ctx.rotate(o.rot);
  ctx.translate(-TAIL.x, -TAIL.y);
  ctx.drawImage(P.popper.c, P.popper.x, P.popper.y);
  // the cap: on until the pop, torn off and flung; back for the next round
  if (t < POP || t >= CAP) {
    ctx.globalAlpha = t >= CAP ? ease(sat((t - CAP) / 0.5)) : 1;
    const bulge = t < POP ? tugAt(t) * 0.08 : 0;
    ctx.translate(MOUTH.x, MOUTH.y);
    ctx.rotate(AX.ang);
    ctx.scale(1 + bulge, 1 + bulge * 0.5);
    ctx.drawImage(P.cap, -P.cap.width / 2, -P.cap.height / 2);
  }
  ctx.restore();
}

/** The flung cap: one disc of tissue tumbling away up and over. */
function flungCap(ctx: Ctx, P: Parts, t: number): void {
  const u = t - POP;
  if (u < 0 || u > 1.6) return;
  const x = MOUTH.x + AX.x * 260 * (1 - Math.exp(-u * 3)) + 30 * u;
  const y = MOUTH.y + AX.y * 260 * (1 - Math.exp(-u * 3)) + 60 * u * u;
  ctx.save();
  ctx.globalAlpha = 1 - sat((u - 1.2) / 0.4);
  ctx.translate(x, y);
  ctx.rotate(u * 7);
  ctx.scale(Math.cos(u * 9) * 0.55, 0.55);
  ctx.drawImage(P.cap, -P.cap.width / 2, -P.cap.height / 2);
  ctx.restore();
}

/** The string from the popper's tail through both pullers' toes and off along the sand: taut on a tug, slack else. */
function string(ctx: Ctx, t: number): void {
  const o = popperOff(t);
  const a = { x: TAIL.x + o.dx - AX.x * 6, y: TAIL.y + o.dy - AX.y * 6 };
  const g1 = gripAt(t, 1);
  const g0 = gripAt(t, 0);
  const slack = 1 - tugAt(t);
  ctx.strokeStyle = '#f4ecd8';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const seg = (p: { x: number; y: number }, q: { x: number; y: number }, sag: number) => {
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo((p.x + q.x) / 2, Math.max(p.y, q.y) + sag, q.x, q.y);
    ctx.stroke();
  };
  ctx.strokeStyle = rgba('#0a0818', 0.4);
  ctx.lineWidth = 4.5;
  seg({ x: a.x + 3, y: a.y + 4 }, { x: g1.x + 3, y: g1.y + 6 }, 4 + slack * 8);
  ctx.strokeStyle = '#fff4dc';
  ctx.lineWidth = 3;
  seg(a, g1, 2 + slack * 8);
  seg(g1, g0, 2 + slack * 10);
  seg(g0, { x: g0.x - 70, y: H + 4 }, 6);
  // the string wound round each puller's toes
  for (const g of [g0, g1]) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 9, 3.2, 0, 0, TAU);
    ctx.stroke();
  }
}

function pullers(ctx: Ctx, P: Parts, t: number): void {
  for (let i = PULLERS.length - 1; i >= 0; i--) {
    const p = PULLERS[i];
    const { s, up } = pullerAt(t, i);
    ctx.globalAlpha = 1 - sat(s.lift / 80) * 0.5;
    ctx.drawImage(P.shadow, p.x - p.w * 0.7, p.y - 10, p.w * 1.4, 20);
    ctx.drawImage(P.shadow, p.x - p.w * 0.45, p.y - 6, p.w * 0.9, 12);
    ctx.globalAlpha = 1;
    const f = up ? P.pullUp[i] : P.pullers[i];
    drawLegColumn(ctx, f, P.pullCol[i], s, p.x, p.y, p.w, p.y + 30);
    drawLitFoot(ctx, f, s, p.x, p.y, p.w);
  }
}

/** A dancer's stance: hopping on the beat, swaying; frozen in its pose at FREEZE, a shudder; shaking it off at THAW. */
function dancerStance(t: number, ph: number): { tilt: number; sx: number; sy: number; lift: number } {
  const beat = (t / 0.5 + ph) % 1;
  const hop = Math.sin(beat * Math.PI);
  return { tilt: Math.sin(t * w(TAU) + ph * TAU) * 0.14, sx: 1 + (1 - hop) * 0.05, sy: 1 - (1 - hop) * 0.07 + hop * 0.04, lift: hop * 46 };
}
function dancerAt(t: number, ph: number, i: number): { s: { tilt: number; sx: number; sy: number; lift: number }; stun: number } {
  const freezeAt = FREEZE + i * 0.06;
  if (t < freezeAt || t >= THAW + 0.6) return { s: dancerStance(t, ph), stun: 0 };
  // (caught mid-hop: held up in the air, rigid, a shudder as it hits)
  const at = dancerStance(freezeAt, ph);
  const held = { ...at, lift: 70 + i * 12, sx: 1, sy: 1.02, tilt: at.tilt + (i % 2 ? 0.1 : -0.1) };
  if (t < THAW) {
    const u = t - freezeAt;
    const jolt = Math.exp(-u * 10) * Math.sin(u * 50) * 0.06;
    const grab = ease(sat(u / 0.12));
    return { s: { tilt: lerp(at.tilt, held.tilt, grab) + jolt, sx: 1, sy: 1.02, lift: lerp(at.lift, held.lift, grab) }, stun: sat(u / 0.15) * (1 - sat((t - THAW + 0.15) / 0.15)) };
  }
  // shaking it off, then back into the dance
  const u = (t - THAW) / 0.6;
  const live = dancerStance(t, ph);
  const shake = Math.sin(u * 40) * 0.12 * (1 - u);
  const k = ease(sat((u - 0.35) / 0.65));
  const from = { ...held, lift: held.lift };
  return { s: { tilt: lerp(from.tilt, live.tilt, k) + shake, sx: lerp(from.sx, live.sx, k), sy: lerp(from.sy, live.sy, k), lift: lerp(from.lift, live.lift, k) }, stun: 0 };
}

function dancers(ctx: Ctx, P: Parts, t: number, front: boolean): void {
  for (const [i, d] of DANCERS.entries()) {
    if (d.y > 236 !== front) continue;
    const { s, stun } = dancerAt(t, d.ph, i);
    ctx.globalAlpha = 1 - sat(s.lift / 60) * 0.5;
    ctx.drawImage(P.shadow, d.x - d.w * 0.55, d.y - 5, d.w * 1.1, 10);
    ctx.globalAlpha = 1;
    drawLegColumn(ctx, P.dancers[i], P.danceCol[i], s, d.x, d.y, d.w, d.w * 1.9);
    drawLitFoot(ctx, P.dancers[i], s, d.x, d.y, d.w);
    // the stun hitting: a white flash over the foot as it freezes
    const hit = t - FREEZE - i * 0.06;
    if (hit > 0 && hit < 0.35) glowFast(ctx, d.x, d.y - s.lift * (d.w / 220) - d.w * 0.5, d.w * 1.2, '#ffffff', (1 - hit / 0.35) * 1.2);
    // confetti stuck on them while they're frozen, stars round their heads
    const stuck = t >= FREEZE && t < THAW + 0.25 ? 1 - sat((t - THAW) / 0.25) : 0;
    if (stuck > 0) {
      const k = d.w / 220;
      const fy = d.y - s.lift * k;
      for (let j = 0; j < 5; j++) {
        const fly = t > THAW ? (t - THAW) * 120 : 0;
        ctx.save();
        ctx.globalAlpha = stuck;
        ctx.translate(d.x + (hash(i * 9 + j) - 0.5) * d.w * 0.8 + (hash(j + i) - 0.5) * fly, fy - 8 - hash(i * 5 + j * 3) * d.w * 0.9 - fly * 0.3);
        ctx.rotate(hash(j * 7 + i) * 3);
        ctx.fillStyle = CONFETTI[(i + j) % CONFETTI.length];
        ctx.fillRect(-2.5, -1.5, 5, 3);
        ctx.restore();
      }
    }
    if (stun > 0) {
      ctx.globalAlpha = stun;
      const k = d.w / 220;
      dizzy(ctx, d.x, d.y - s.lift * k - d.w * 1.1, d.w * 0.7, 4, t * w(TAU * 1.5) + i, '#ffe066');
      ctx.globalAlpha = 1;
    }
  }
}

/** The bonfire: billows rising, sparks drifting up, its light breathing. */
function bonfire(ctx: Ctx, t: number): void {
  const { x, y } = FIREPIT;
  const fl = 1 + Math.sin(t * w(TAU * 3)) * 0.08 + Math.sin(t * w(TAU * 7) + 1) * 0.05;
  glowFast(ctx, x, y - 26, 90 * fl, '#ff8a30', 0.32);
  for (let i = 0; i < 3; i++) {
    const ph = ((t * w(TAU * (0.5 + i * 0.17))) / TAU + i * 0.33) % 1;
    fireJet(ctx, x - 12 + i * 12, y - 4, -Math.PI / 2 + (i - 1) * 0.15, (60 + i * 6 - Math.abs(i - 1) * 16) * fl, 26, 9, ph, { cols: FIRE, n: 10, a: 0.85, smoke: i === 1 ? 0.3 : 0, stretch: 0.8, rise: 4, seed: i + 3, billows: FLAMES });
  }
  // sparks drifting up off it
  for (let i = 0; i < 9; i++) {
    const u = ((t / LOOP) * 3 + hash(i)) % 1;
    const sx = x + (hash(i + 3) - 0.5) * 30 + Math.sin(u * 9 + i) * 8;
    const sy = y - 30 - u * 110;
    glowFast(ctx, sx, sy, 3.5, '#ffb050', (1 - u) * 0.9);
  }
}

/** The fairy lights: warm bulbs along the wire, each breathing on its own, all flashing with the pop. */
const BULBS = ['#ffd080', '#ff9ab0', '#9ae0ff', '#c8ff9a'];
function lights(ctx: Ctx, t: number): void {
  const flash = t >= POP && t < POP + 0.5 ? 1 - (t - POP) / 0.5 : 0;
  for (const [i, p] of WIRE.entries()) {
    const col = BULBS[i % 4];
    const tw = 0.7 + 0.3 * Math.sin(t * w(TAU * (0.5 + (i % 3) * 0.5)) + i * 1.7);
    glowFast(ctx, p.x, p.y + 3, 9 + flash * 3, col, 0.5 * tw + flash * 0.2);
    ctx.fillStyle = mix(col, '#ffffff', 0.4 * tw + flash * 0.5);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, 1.8, 2.6, 0, 0, TAU);
    ctx.fill();
  }
}

/** One confetti piece's flight from the pop: out of the mouth along the cone, slowed by the air, fluttering down to
 *  rest where it lands. */
interface Bit {
  vx: number;
  vy: number;
  k: number;
  fall: number;
  sway: number;
  sf: number;
  floor: number;
  col: string;
  /** Its back, seen as it turns over. */
  dark: string;
  spin: number;
  s: number;
}
const BITS: Bit[] = Array.from({ length: 140 }, (_, i) => {
  const a = AX.ang + 0.08 + (hash(i * 3) - 0.5) * 1.5 + (hash(i * 3 + 1) - 0.5) * 0.3;
  const v = 260 + hash(i * 5) * 460;
  return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, k: 2.4 + hash(i * 7) * 1.4, fall: 24 + hash(i * 11) * 26, sway: 5 + hash(i * 13) * 9, sf: 3 + hash(i * 17) * 4, floor: 178 + hash(i * 19) * 116, col: CONFETTI[i % CONFETTI.length], dark: shade(CONFETTI[i % CONFETTI.length], -0.3), spin: 4 + hash(i * 23) * 10, s: 5 + hash(i * 29) * 3.6 };
});
function bitAt(b: Bit, u: number): { x: number; y: number; landed: boolean } {
  const e = 1 - Math.exp(-b.k * u);
  let x = MOUTH.x + (b.vx / b.k) * e + Math.sin(u * b.sf) * b.sway * sat(u - 0.3);
  let y = MOUTH.y + (b.vy / b.k) * e + b.fall * (u - e / b.k);
  if (y >= b.floor && u > 0.4) {
    y = b.floor;
    x = MOUTH.x + (b.vx / b.k) * e;
    return { x, y, landed: true };
  }
  return { x, y, landed: false };
}

function confetti(ctx: Ctx, t: number): void {
  const u = t - POP;
  if (u < 0) return;
  const gone = 1 - sat((t - (LOOP - 1.2)) / 0.9);
  if (gone <= 0) return;
  for (const [i, b] of BITS.entries()) {
    const ui = u - hash(i * 31) * 0.08;
    if (ui < 0) continue;
    const p = bitAt(b, ui);
    if (p.y < -10 || p.x > W + 10) continue;
    const turn = p.landed ? 0.3 : Math.cos(ui * b.spin + i);
    ctx.save();
    ctx.globalAlpha = gone * (ui < 0.05 ? ui / 0.05 : 1);
    ctx.translate(p.x, p.y);
    ctx.rotate(i + (p.landed ? 0 : ui * 3));
    ctx.scale(1, Math.max(0.15, Math.abs(turn)));
    ctx.fillStyle = turn < 0 ? b.dark : b.col;
    ctx.fillRect(-b.s / 2, -b.s * 0.32, b.s, b.s * 0.64);
    ctx.restore();
  }
}

/** The streamers: paper ribbons flung out of the mouth, curling as they fly, falling over the dancers. */
const STREAMERS = Array.from({ length: 9 }, (_, i) => {
  const a = AX.ang + (i / 8 - 0.5) * 1.2 + (hash(i + 70) - 0.5) * 0.15;
  const col = ['#ff3d7f', '#ffd23f', '#4cc9f0', '#3ddc97', '#b06bff', '#ff8c42', '#ff3d7f', '#ffd23f', '#4cc9f0'][i];
  // its colours worked out once: the back of the paper, and four levels of its lit face
  return { a, v: 400 + hash(i + 80) * 200, dark: shade(col, -0.35), lit: [0, 1, 2, 3].map((k) => mix(col, '#ffffff', (k / 3) * 0.25)), curl: (hash(i + 90) - 0.5) * 2.4 };
});
const RIBBON = new Float32Array(26 * 2);
function streamers(ctx: Ctx, t: number): void {
  const u = t - POP;
  if (u < 0) return;
  const gone = 1 - sat((t - (LOOP - 1.4)) / 0.9);
  if (gone <= 0) return;
  const N = 26;
  ctx.lineCap = 'round';
  ctx.globalAlpha = gone;
  const pts = RIBBON;
  for (const [si, s] of STREAMERS.entries()) {
    for (let j = 0; j < N; j++) {
      // each point of the ribbon leaves the mouth a little after the one before, a little slower: the tail trails
      const uj = u - j * 0.024;
      if (uj <= 0) {
        pts[j * 2] = MOUTH.x;
        pts[j * 2 + 1] = MOUTH.y;
        continue;
      }
      const k = 2.2;
      const v = s.v * (1 - j * 0.025);
      const e = 1 - Math.exp(-k * uj);
      const a = s.a + s.curl * e * (j / N);
      let x = MOUTH.x + (Math.cos(a) * v * e) / k + Math.sin(uj * 3 + j * 0.5 + si) * 8 * sat(uj - 0.4);
      let y = MOUTH.y + (Math.sin(a) * v * e) / k + 26 * (uj - e / k);
      const floor = 196 + hash(si * 13 + j) * 10 + si * 6;
      if (y > floor) {
        y = floor;
        x += (j - N / 2) * 2;
      }
      pts[j * 2] = x;
      pts[j * 2 + 1] = y;
    }
    for (let j = 0; j < N - 1; j++) {
      const tw = Math.sin(j * 0.9 + si * 2 + u * 4);
      ctx.strokeStyle = tw < 0 ? s.dark : s.lit[Math.round(tw * 3)];
      ctx.lineWidth = 2.4 + Math.abs(tw) * 4.8;
      ctx.beginPath();
      ctx.moveTo(pts[j * 2], pts[j * 2 + 1]);
      ctx.lineTo(pts[j * 2 + 2], pts[j * 2 + 3]);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** The bang: a flash at the mouth, smoke puffing out and drifting up. */
function bang(ctx: Ctx, P: Parts, t: number): void {
  const u = t - POP;
  if (u < 0 || u > 2.2) return;
  if (u < 0.3) {
    const f = 1 - u / 0.3;
    glowFast(ctx, MOUTH.x, MOUTH.y, 50 + u * 160, '#fff4d0', f * 0.6);
    glowFast(ctx, MOUTH.x, MOUTH.y, 26, '#ffffff', f);
  }
  // the blast's fan: streaks of paper thrown out along the cone, the burst's shape for its first half second
  if (u < 0.6) {
    const f = u < 0.08 ? u / 0.08 : 1 - (u - 0.08) / 0.52;
    ctx.lineCap = 'round';
    for (let i = 0; i < 13; i++) {
      const a = AX.ang + 0.08 + (i / 12 - 0.5) * 1.3;
      const r0 = 30 + u * 260;
      const r1 = r0 + 60 + hash(i + 120) * 80;
      ctx.strokeStyle = rgba(CONFETTI[i % CONFETTI.length], 0.8 * f);
      ctx.lineWidth = 3 + hash(i + 130) * 3;
      ctx.beginPath();
      ctx.moveTo(MOUTH.x + Math.cos(a) * r0, MOUTH.y + Math.sin(a) * r0);
      ctx.lineTo(MOUTH.x + Math.cos(a) * r1, MOUTH.y + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 6; i++) {
    const ui = u - i * 0.04;
    if (ui < 0) continue;
    const a = AX.ang + (hash(i + 40) - 0.5) * 0.8;
    const d = 46 * (1 - Math.exp(-ui * 4));
    const r = 12 + ui * 26;
    ctx.globalAlpha = (1 - sat(ui / 1.1)) * 0.6;
    ctx.drawImage(P.smoke, MOUTH.x + Math.cos(a) * d - r, MOUTH.y + Math.sin(a) * d - r - ui * 14, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

/** The pop's light washing the party. */
function wash(ctx: Ctx, t: number): void {
  const u = t - POP;
  if (u < 0 || u > 0.4) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffe8c0', 0.08 * (1 - u / 0.4));
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  lights(ctx, t);
  bonfire(ctx, t);
  streamers(ctx, t);
  dancers(ctx, P, t, false);
  popper(ctx, P, t);
  dancers(ctx, P, t, true);
  confetti(ctx, t);
  bang(ctx, P, t);
  flungCap(ctx, P, t);
  string(ctx, t);
  pullers(ctx, P, t);
  wash(ctx, t);
}

export const PARTYPOPPER_CARD: CardSceneSpec = {
  id: 'partypopper',
  frame: 'window',
  motion: 'moving',
  focus: { x: 330, y: 170, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f0e8ff', 0.03, { warm: '#ffb070', cool: '#3a3a8a', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#06061a', 0.55),
};

registerCardScene(PARTYPOPPER_CARD, (k) => {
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
