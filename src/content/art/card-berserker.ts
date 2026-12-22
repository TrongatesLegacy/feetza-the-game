// Berserker's card (Epic: a window, always moving): the rodeo (the Epic gate, BK3). A dusty rodeo arena at night
// under floodlights, low on the sawdust: the empty bleachers rising into the floodlit haze, the show's banners hung there,
// camera flashes popping, the arena's timber rails, and in the middle a rodeo clown's barrel with a red
// cape flying from a pole. Hairy Harold has gone berserk: head down, steam jetting off his toes, he paws the dirt and
// charges the cape; it whips up and aside at the last moment, he thunders through and overshoots, skids in a spray of
// sawdust, turns, paws, snorts, and charges back the other way. Hot red and white against deep blue.
//
// Far to near: the night sky and the floodlights, the empty stands, the rails, the arena floor; live: Harold
// (his charge, his skids, the steam, the dirt), the cape, the floodlights' glare, the camera flashes.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { pose } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('berserker');

const W = 560;
const H = 300;
const LOOP = 7;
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
const INK = '#1a0e10';

/** The rails' foot (the arena floor runs from here to us). */
const RAIL = 168;
/** Harold: his size, the line he charges along, his two ends. */
const BULL = { w: 120, y: 250 };
/** His leg's length: enough to leave the top of the card at his highest hop. */
const LEG_LEN = 300;
const LEFT = 150;
const RIGHT = 430;
/** The barrel and its cape. */
const BARREL = { x: 300, y: 236 };
/** The beats: pawing at the left, the charge right, the skid, the turn; pawing at the right, the charge left, the skid,
 *  the turn; pawing again. */
const T = { go1: 1.0, by1: 1.32, end1: 1.6, skid1: 2.0, go2: 3.6, by2: 3.92, end2: 4.2, skid2: 4.6 };
/** The still: he's thundering through, right at the cape as it whips up and aside. */
const STILL_T = 1.22;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, 120);
  g.addColorStop(0, '#070a24');
  g.addColorStop(1, '#1a2a5a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 130);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.3 + r() * 0.5);
    ctx.fillRect(r() * W, r() * 50, 1.2, 1.2);
  }
}

/** The floodlights: four banks of lamps on tall masts at the stands' back, blazing, beams through the dusty air. */
const LAMPS = [[40, 18], [190, 10], [370, 10], [520, 18]] as const;
function floodlights(ctx: Ctx): void {
  for (const [x, y] of LAMPS) {
    ctx.strokeStyle = '#2a2a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, 110);
    ctx.stroke();
    ctx.fillStyle = '#3a3a4a';
    ctx.fillRect(x - 18, y - 6, 36, 16);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(x - 13 + (i % 3) * 13, y - 1 + Math.floor(i / 3) * 7, 3, 0, TAU);
      ctx.fill();
    }
    glowAt(ctx, x, y + 2, 70, '#fff4d0', 0.5);
    // a beam down into the dust
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bg = ctx.createLinearGradient(x, y, 280, 250);
    bg.addColorStop(0, rgba('#fff4d0', 0.16));
    bg.addColorStop(1, rgba('#fff4d0', 0));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 6);
    ctx.lineTo(x + 10, y + 6);
    ctx.lineTo(280 + (x - 280) * 0.2 + 90, 260);
    ctx.lineTo(280 + (x - 280) * 0.2 - 90, 260);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** The stands: empty bleachers rising behind the rails (tiers of timber benches catching the floodlights, steel risers in
 *  shadow, aisles of steps with handrails), a pair of the show's banners hung from the back, the lamps' warm pools, all
 *  under the haze the lights make; bunting along the front. Nobody in them: the bull and the cape are the show. */
function stands(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 50, 0, RAIL);
  g.addColorStop(0, '#24223e');
  g.addColorStop(1, '#2e2844');
  ctx.fillStyle = g;
  ctx.fillRect(0, 60, W, RAIL - 60);
  // the tiers, back (high, small, hazed) to front (low, big)
  const tiers: { y: number; h: number; d: number }[] = [];
  let y = RAIL - 30;
  for (let i = 0; i < 8; i++) {
    const h = 15 * 0.86 ** i;
    tiers.push({ y: y - h, h, d: i / 7 });
    y -= h;
  }
  for (const tr of tiers.reverse()) {
    const air = (c: string) => mix(c, '#6a6090', 0.1 + tr.d * 0.4);
    // the riser: steel in shadow, a seam of light under each bench's lip
    ctx.fillStyle = air('#131122');
    ctx.fillRect(0, tr.y + tr.h * 0.42, W, tr.h * 0.58);
    // the bench: a timber plank, its top lit by the lamps above, its face darker
    const by = tr.y;
    const bh = tr.h * 0.42;
    solid(ctx, (c) => c.rect(-4, by, W + 8, bh), { x: -4, y: by, w: W + 8, h: bh }, 'wood', air('#5a4252'), { line: CARD_LINE * 0.4, ink: air(INK), texA: 0.35 });
    ctx.fillStyle = rgba('#ffe8c8', 0.26 * (1 - tr.d * 0.6));
    ctx.fillRect(0, by + 0.6, W, Math.max(0.8, bh * 0.22));
    // the bench's shadow on the riser below it
    const sg = ctx.createLinearGradient(0, by + bh, 0, by + bh + tr.h * 0.4);
    sg.addColorStop(0, rgba('#05040e', 0.55));
    sg.addColorStop(1, rgba('#05040e', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(0, by + bh, W, tr.h * 0.4);
    // its support brackets, under the plank
    ctx.fillStyle = air('#3a3650');
    for (let x = 14 + (tr.d * 40) % 30; x < W; x += 46 - tr.d * 14) ctx.fillRect(x, by + bh, 2.4 - tr.d, tr.h * 0.58);
  }
  // the aisles: a run of steps up through the benches, a steel handrail up each
  const top = tiers[0].y;
  for (const ax of [96, 286, 470]) {
    const wd = 22;
    ctx.fillStyle = mix('#1e1a30', '#6a6090', 0.2);
    ctx.beginPath();
    ctx.moveTo(ax - wd * 0.5, RAIL - 30);
    ctx.lineTo(ax + wd * 0.5, RAIL - 30);
    ctx.lineTo(ax + wd * 0.28, top);
    ctx.lineTo(ax - wd * 0.28, top);
    ctx.closePath();
    ctx.fill();
    for (const tr of tiers) {
      const k = (tr.y - top) / (RAIL - 30 - top);
      const hw = lerp(wd * 0.28, wd * 0.5, k);
      // two steps a tier, their noses lit
      for (const f of [0, 0.5]) {
        const sy = tr.y + tr.h * f;
        ctx.fillStyle = rgba('#e8dcd0', 0.28 * (1 - tr.d * 0.5));
        ctx.fillRect(ax - hw, sy, hw * 2, Math.max(0.7, tr.h * 0.1));
        ctx.fillStyle = rgba('#0a0814', 0.4);
        ctx.fillRect(ax - hw, sy + tr.h * 0.1, hw * 2, tr.h * 0.14);
      }
    }
    // the handrail up its middle: posts and a rail, a glint where the lamps catch it
    ctx.strokeStyle = mix('#6a6a80', '#6a6090', 0.3);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax, RAIL - 30);
    ctx.lineTo(ax, top - 6);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff6e0', 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(ax - 0.6, top + 4);
    ctx.lineTo(ax - 0.6, top + 22);
    ctx.stroke();
  }
  // the show's banners, hung from the stands' back between the masts: red and white, a gold star, fringed
  for (const [bx, bw] of [[76, 30], [446, 30]] as const) {
    const by = 62;
    const bh = 46;
    const path = (c: Ctx) => {
      c.moveTo(bx - bw / 2, by);
      c.lineTo(bx + bw / 2, by);
      c.lineTo(bx + bw / 2, by + bh);
      c.lineTo(bx, by + bh - 8);
      c.lineTo(bx - bw / 2, by + bh);
      c.closePath();
    };
    solid(ctx, path, { x: bx - bw / 2, y: by, w: bw, h: bh }, 'canvas', mix('#c8202a', '#8a80b0', 0.22), { line: CARD_LINE * 0.5, ink: INK, texA: 0.3 });
    ctx.fillStyle = mix('#f4ece0', '#8a80b0', 0.2);
    ctx.fillRect(bx - bw / 2 + 3, by + 4, bw - 6, 5);
    ctx.fillRect(bx - bw / 2 + 3, by + 12, bw - 6, 2);
    // the star
    ctx.fillStyle = '#ffd060';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? 3.6 : 8.4;
      ctx.lineTo(bx + Math.cos(a) * rr, by + 26 + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // its pole
    ctx.strokeStyle = '#8a7a6a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2 - 3, by - 1);
    ctx.lineTo(bx + bw / 2 + 3, by - 1);
    ctx.stroke();
  }
  // the lamps' warm pools on the upper tiers under each mast, the gaps between them falling cooler
  for (const [lx] of LAMPS) glowAt(ctx, lx, 84, 90, '#ffd8a0', 0.16, 0.45);
  // the haze the lights make over them
  const hz = ctx.createLinearGradient(0, 40, 0, 130);
  hz.addColorStop(0, rgba('#c8c0e0', 0.04));
  hz.addColorStop(1, rgba('#c8c0e0', 0.22));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 40, W, 95);
  // bunting along the stands' front
  for (let i = 0; i < 24; i++) {
    const x = i * 24 + 6;
    const y = RAIL - 30 + Math.sin(i * 0.9) * 2;
    ctx.fillStyle = ['#e8202a', '#ffffff', '#2a5ad8'][i % 3];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 18, y);
    ctx.lineTo(x + 9, y + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, RAIL - 30);
  ctx.lineTo(W, RAIL - 30);
  ctx.stroke();
  void r;
}

/** The arena's timber rails: posts and three rails, worn, lit from above, a gate. */
function rails(ctx: Ctx, r: R): void {
  for (const [y, h] of [[RAIL - 26, 6], [RAIL - 15, 6], [RAIL - 4, 5]] as const) {
    solid(ctx, (c) => c.rect(0, y, W, h), { x: 0, y, w: W, h }, 'wood', '#8a6a4a', { line: CARD_LINE * 0.6, ink: INK });
  }
  texture(ctx, 'wood', (c) => c.rect(0, RAIL - 28, W, 30), { x: 0, y: RAIL - 28, w: W, h: 30 }, { scale: 40, alpha: 0.35, map: 'c' });
  for (let x = 20; x < W; x += 70) {
    solid(ctx, (c) => c.rect(x - 4, RAIL - 34, 8, 36), { x: x - 4, y: RAIL - 34, w: 8, h: 36 }, 'wood', '#6a4a30', { line: CARD_LINE * 0.6, ink: INK });
  }
  void r;
}

/** The arena floor: sawdust and dirt, raked into arcs, scuffed by hooves (and feet), the floodlights' pools on it. */
function arena(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: RAIL, w: W, h: H - RAIL }, '#c89a60', { vary: 0.6, mottle: 0.5, strokes: 0.4, seed: 11 });
  texture(ctx, 'stone', (c) => c.rect(0, RAIL, W, H - RAIL), { x: 0, y: RAIL, w: W, h: H - RAIL }, { scale: 40, alpha: 0.25 });
  // the far floor darker in the stands' shadow, the near in the floodlights
  const g = ctx.createLinearGradient(0, RAIL, 0, H);
  g.addColorStop(0, rgba('#3a2a3a', 0.5));
  g.addColorStop(0.5, rgba('#3a2a3a', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, RAIL, W, H - RAIL);
  for (const x of [140, 300, 440]) {
    const pg = ctx.createRadialGradient(x, 250, 0, x, 250, 150);
    pg.addColorStop(0, rgba('#fff0d0', 0.25));
    pg.addColorStop(1, rgba('#fff0d0', 0));
    ctx.fillStyle = pg;
    ctx.fillRect(0, RAIL, W, H - RAIL);
  }
  // raked arcs
  ctx.strokeStyle = rgba('#8a6040', 0.3);
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const y = RAIL + 8 + i * 9 + i * i * 0.4;
    ctx.beginPath();
    ctx.ellipse(280, y + 200, 420 + i * 30, 200, 0, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  }
  // the scuffs and the charge's ruts along Harold's line
  for (let i = 0; i < 40; i++) {
    const x = LEFT - 60 + r() * (RIGHT - LEFT + 120);
    const y = BULL.y - 6 + (r() - 0.5) * 18;
    ctx.fillStyle = rgba('#6a4028', 0.35);
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + r() * 14, 2 + r() * 2, (r() - 0.5) * 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#f0c890', 0.4);
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 5 + r() * 8, 1.2, 0, 0, TAU);
    ctx.fill();
  }
  // clods and sawdust flecks
  for (let i = 0; i < 80; i++) {
    const x = r() * W;
    const y = RAIL + 10 + r() * (H - RAIL - 10);
    ctx.fillStyle = r() < 0.5 ? rgba('#f4d8a0', 0.7) : rgba('#5a3a20', 0.5);
    ctx.fillRect(x, y, 1.5 + r() * 2, 1 + r());
  }
}

/** The rodeo clown's barrel: striped red and white, banded with iron, the pole stuck up out of it (the cape is live). */
function barrel(ctx: Ctx, r: R): void {
  const { x, y } = BARREL;
  groundShadow(ctx, x + 6, y + 2, 40, 7, 0.55, '#1a0a0a');
  const body = (c: Ctx) => {
    c.moveTo(x - 30, y - 64);
    c.quadraticCurveTo(x - 38, y - 32, x - 30, y);
    c.lineTo(x + 30, y);
    c.quadraticCurveTo(x + 38, y - 32, x + 30, y - 64);
    c.closePath();
  };
  solid(ctx, body, { x: x - 38, y: y - 66, w: 76, h: 68 }, 'wood', '#f4f0e8', { line: CARD_LINE, ink: INK });
  ctx.save();
  ctx.beginPath();
  body(ctx);
  ctx.clip();
  for (let i = -3; i <= 3; i += 2) {
    ctx.fillStyle = '#d8202a';
    ctx.beginPath();
    ctx.moveTo(x + i * 10 - 5, y - 66);
    ctx.lineTo(x + i * 10 + 5, y - 66);
    ctx.lineTo(x + i * 11 + 5, y + 2);
    ctx.lineTo(x + i * 11 - 5, y + 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = rgba('#000000', 0.25);
  ctx.fillRect(x + 10, y - 66, 30, 70);
  ctx.restore();
  for (const by of [y - 54, y - 10]) {
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 33, by);
    ctx.lineTo(x + 33, by);
    ctx.stroke();
  }
  ctx.fillStyle = '#1a1010';
  ctx.beginPath();
  ctx.ellipse(x, y - 64, 30, 6, 0, 0, TAU);
  ctx.fill();
  // the pole up out of it
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 62);
  ctx.lineTo(x + 8, y - 150);
  ctx.stroke();
  ctx.strokeStyle = '#c8a070';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  void r;
}

// ——— the live parts ———

const FLOOD: FootLight = {
  key: { from: [0, -1], lit: '#fff8f0', shade: '#4a3a6a' },
  wash: '#fff4f0',
  bounce: { col: '#e8b070', a: 0.3 },
  rims: [{ from: [-0.8, -0.6], col: '#fff0d0', a: 0.9, w: 3.5 }, { from: [0.8, -0.6], col: '#fff0d0', a: 0.7, w: 3 }],
};

interface Parts {
  /** Pawing: toes dug in. */
  paw: LitFoot;
  /** Charging: toes splayed. */
  charge: LitFoot;
  /** His leg, round and lit, running up out of the card. */
  leg: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const paw = rage(yield* litFootSteps('harold', pose({ curl: 0.45, wiggle: [0.3, -0.2, 0.2, -0.2, 0.3] }), BULL.w, { leg: 120, light: FLOOD }));
  yield;
  const charge = rage(yield* litFootSteps('harold', pose({ curl: -0.6, wiggle: [0.5, -0.3, 0.3, -0.3, 0.45] }), BULL.w, { leg: 120, light: FLOOD }));
  yield;
  const leg = shapedLeg(paw, LEG_LEN, { key: -1, lit: '#fff0d8', litA: 0.2, shade: '#2a1438', shadeA: 0.45, rim: { col: '#fff0d0', a: 0.75 }, dark: { col: '#0a0a24', a: 0.5 }, calf: 0.16 });
  return (partsC.v = { paw, charge, leg });
}
/** Berserk: his foot flushed hot red (its own light and shade kept), and the leg's cut cleared for its leg. */
function rage(f: LitFoot): LitFoot {
  const x = f.canvas.getContext('2d')!;
  x.save();
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, f.canvas.height);
  g.addColorStop(0, rgba('#ff3a20', 0.06));
  g.addColorStop(1, rgba('#ff3a20', 0.26));
  x.fillStyle = g;
  x.fillRect(0, 0, f.canvas.width, f.canvas.height);
  x.restore();
  return legTop(f);
}

function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** Harold at t: where he is, which way he's facing (+1 right), his lean, whether he's charging, pawing or skidding. */
function bullAt(t: number): { x: number; dir: number; lean: number; run: number; paw: number; skid: number; hop: number } {
  const charge = (t0: number, t1: number, a: number, b: number) => lerp(a, b, sstep(t0, t1, t) ** 1.3);
  let x = LEFT;
  let dir = 1;
  let run = 0;
  let skid = 0;
  let hop = 0;
  if (t < T.go1) {
    x = LEFT;
  } else if (t < T.end1) {
    x = charge(T.go1, T.end1, LEFT, RIGHT);
    run = 1;
  } else if (t < T.skid1) {
    x = RIGHT + sstep(T.end1, T.skid1, t) * 26;
    skid = 1 - sstep(T.end1, T.skid1, t);
  } else if (t < T.go2) {
    // turning: a hop round, then pawing facing left
    x = lerp(RIGHT + 26, RIGHT, sstep(T.skid1, T.skid1 + 0.5, t));
    dir = t < T.skid1 + 0.25 ? 1 : -1;
    hop = t < T.skid1 + 0.5 ? Math.sin(((t - T.skid1) / 0.5) * Math.PI) * 18 : 0;
  } else if (t < T.end2) {
    x = charge(T.go2, T.end2, RIGHT, LEFT);
    dir = -1;
    run = 1;
  } else if (t < T.skid2) {
    x = LEFT - sstep(T.end2, T.skid2, t) * 26;
    dir = -1;
    skid = 1 - sstep(T.end2, T.skid2, t);
  } else {
    x = lerp(LEFT - 26, LEFT, sstep(T.skid2, T.skid2 + 0.5, t));
    dir = t < T.skid2 + 0.25 ? -1 : 1;
    hop = t < T.skid2 + 0.5 ? Math.sin(((t - T.skid2) / 0.5) * Math.PI) * 18 : 0;
  }
  // pawing whenever he's waiting to go: a scrape every half second (phased so he's mid-stride, foot down, at the loop
  // point: the loop wraps without a jump)
  const waiting = run === 0 && skid === 0 && hop === 0;
  const paw = waiting ? Math.max(0, -Math.cos(t * w(14))) : 0;
  // (kept near upright: a foot leaning far over reads as a trunk or a fist)
  const lean = dir * (run * 0.09 + 0.03) - dir * skid * 0.08;
  return { x, dir, lean, run, paw, skid, hop };
}

/** The cape at t: how far it's been whipped up and aside as he passes (0 hanging … 1 flung), and its flutter. */
function capeAt(t: number): { whip: number; side: number } {
  for (const [by, side] of [[T.by1, -1], [T.by2, 1]] as const) {
    const k = t - by;
    if (k > -0.12 && k < 1.3) return { whip: sstep(-0.12, 0.05, k) * (1 - sstep(0.45, 1.3, k)), side };
  }
  return { whip: 0, side: 1 };
}

/** The red cape flying from the pole's crossbar: a sheet of red cloth, folds rippling; whipped up and aside. */
function cape(ctx: Ctx, t: number): void {
  const c = capeAt(t);
  const px = BARREL.x + 8;
  const py = BARREL.y - 146;
  ctx.save();
  ctx.translate(px, py);
  // the crossbar
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-32, 0);
  ctx.lineTo(32, 0);
  ctx.stroke();
  ctx.strokeStyle = '#c8a070';
  ctx.lineWidth = 3;
  ctx.stroke();
  // the cloth: hanging (with a breeze) or flung out sideways and up
  const n = 8;
  const len = 78;
  const hem: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x0 = lerp(-30, 30, u);
    const wave = Math.sin(t * w(3) + u * 6) * 5;
    const taunt = Math.sin(t * w(2)) * 10 * u;
    const hangX = x0 + wave * 0.6 + taunt;
    const hangY = len + Math.sin(u * Math.PI) * 6 + wave;
    const flungX = x0 * 0.6 + c.side * (len * 0.95 + Math.sin(u * 4 + t * w(20)) * 6);
    // (flung out it billows: a belly of cloth sagging between the bar and its far corner)
    const flungY = -6 + Math.sin(u * Math.PI) * 30 + u * 16 + Math.sin(u * 5 + t * w(24)) * 6;
    hem.push([lerp(hangX, flungX, c.whip), lerp(hangY, flungY, c.whip)]);
  }
  const path = (p: Ctx) => {
    p.moveTo(-30, 0);
    p.lineTo(30, 0);
    for (let i = n; i >= 0; i--) {
      const [x, y] = hem[i];
      const [x2, y2] = hem[Math.max(0, i - 1)];
      p.quadraticCurveTo(x, y, (x + x2) / 2, (y + y2) / 2);
    }
    p.closePath();
  };
  ctx.beginPath();
  path(ctx);
  const g = ctx.createLinearGradient(-30, 0, 30, len);
  g.addColorStop(0, '#ff3a3a');
  g.addColorStop(0.6, '#d81820');
  g.addColorStop(1, '#8a0a14');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.stroke();
  // its folds: dark troughs from the bar down to the hem, lit crests
  ctx.save();
  ctx.clip();
  for (let i = 1; i < n; i += 2) {
    const [hx, hy] = hem[i];
    const x0 = lerp(-30, 30, i / n);
    ctx.strokeStyle = rgba('#5a0408', 0.45);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x0, 2);
    ctx.quadraticCurveTo((x0 + hx) / 2 + 4, (hy) / 2, hx, hy);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff8a80', 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0 + 6, 2);
    ctx.quadraticCurveTo((x0 + hx) / 2 + 10, hy / 2, hx + 6, hy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

/** Steam jetting off his toes (a snort): puffs blasting out sideways and curling up. */
function steam(ctx: Ctx, b: ReturnType<typeof bullAt>, t: number): void {
  const y = BULL.y - 14;
  const amt = 0.7 + b.paw * 0.3 + b.run * 0.3;
  // two jets off his toes, one each side, blasting out and billowing up, a hot white core in each
  for (let i = 0; i < 7; i++) {
    const ph = ((t / LOOP) * 9 + i / 7) % 1;
    for (const side of [-1, 1]) {
      // (charging, the steam streams back behind him)
      const lean = b.run ? -b.dir * 40 * ph : 0;
      const dx = side * (BULL.w * 0.4 + ph * 46) + lean;
      const dy = -ph * 56 - ph * ph * 80;
      const rr = 12 + ph * 30;
      // (each puff swells in from nothing at the toe, so a new one never pops in)
      const born = Math.min(1, ph * 10);
      // (a soft cool grey edge and a denser white body, rising: layered so it reads as steam at a list row's size)
      glowFast(ctx, b.x + dx + rr * 0.35, y + dy + rr * 0.25, rr * 1.8, '#a8a0c0', 0.4 * amt * born * (1 - ph));
      glowFast(ctx, b.x + dx, y + dy, rr * 1.5, '#ece8f2', 0.6 * amt * born * (1 - ph) ** 1.1);
    }
  }
  // the jets' roots: bright streaks off the toes
  ctx.strokeStyle = rgba('#ffffff', 0.85 * amt);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(b.x + side * BULL.w * 0.36, y);
    ctx.lineTo(b.x + side * (BULL.w * 0.36 + 26), y - 6);
    ctx.stroke();
  }
}

/** Dirt and sawdust kicked up: behind him as he paws, a spray as he skids, a trail as he charges. */
function dirt(ctx: Ctx, b: ReturnType<typeof bullAt>, t: number): void {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const ph = ((t * 3) + i / n) % 1;
    const back = -b.dir;
    const str = b.paw * 0.8 + b.skid * 1.4 + b.run * 0.7;
    if (str < 0.05) continue;
    const sp = 50 + hash(i) * 60;
    const a = -0.4 - hash(i + 3) * 1.0;
    const x = b.x + back * (BULL.w * 0.3 + Math.cos(a) * sp * ph);
    const y = BULL.y - 4 + Math.sin(a) * sp * ph * str + 200 * ph * ph;
    if (y > BULL.y + 6) continue;
    ctx.fillStyle = hash(i + 7) < 0.5 ? rgba('#f4d8a0', 0.9 * (1 - ph)) : rgba('#6a4028', 0.9 * (1 - ph));
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + hash(i + 9) * 2.4, 0, TAU);
    ctx.fill();
  }
  // the skid's wave of sawdust ahead of him
  if (b.skid > 0.05) {
    ctx.fillStyle = rgba('#e8c088', 0.6 * b.skid);
    ctx.beginPath();
    ctx.ellipse(b.x + b.dir * BULL.w * 0.5, BULL.y - 6, 30 * b.skid + 10, 14 * b.skid, 0, Math.PI, TAU);
    ctx.fill();
  }
}

/** The cartoon rage over him: a red anger mark (four bent strokes) throbbing over his instep and puffs of steam
 *  snorted straight up off his big toe: berserk at a glance, even in a list row. */
function fury(ctx: Ctx, b: ReturnType<typeof bullAt>, t: number): void {
  const th = 1 + 0.3 * Math.sin(t * w(8)) ** 2;
  const s = 25 * th;
  // (in the air by his ankle on the side he's come from, clear of the foot and the cape)
  const x = b.x - b.dir * BULL.w * 0.6;
  const y = BULL.y - BULL.w * 1.08 - b.hop - b.paw * 6;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.3 * b.dir);
  ctx.lineCap = 'round';
  for (const [col, lw] of [['#fff4e8', 9], [INK, 6.6], ['#ff2a2a', 4]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    for (let q = 0; q < 4; q++) {
      ctx.save();
      ctx.rotate((q * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(s * 0.25, -s);
      ctx.quadraticCurveTo(s * 0.25, -s * 0.25, s, -s * 0.25);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Harold: pawing, charging with speed lines, skidding, hopping round. */
function bull(ctx: Ctx, P: Parts, t: number): void {
  const b = bullAt(t);
  const lift = b.hop + b.paw * 6;
  const st = { tilt: b.lean, sx: 1 + b.skid * 0.08, sy: 1 - b.skid * 0.08 + b.run * 0.03, lift: (lift * 220) / BULL.w };
  groundShadow(ctx, b.x + 6, BULL.y + 2, BULL.w * 0.46, 8, 0.8, '#1a0a0a');
  // speed lines behind him as he charges
  if (b.run > 0) {
    ctx.strokeStyle = rgba('#ffffff', 0.6);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = BULL.y - 30 - i * 26;
      const x0 = b.x - b.dir * (BULL.w * 0.55 + 10);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 - b.dir * (50 + hash(i) * 50), y);
      ctx.stroke();
    }
  }
  // berserk: a hot red glow throbbing round him
  glowFast(ctx, b.x, BULL.y - BULL.w * 0.75, BULL.w * 1.2, '#ff2a1a', 0.16 + 0.08 * Math.sin(t * w(8)) + b.run * 0.08);
  const f = b.run > 0 || b.skid > 0 ? P.charge : P.paw;
  drawLegColumn(ctx, f, P.leg, st, b.x, BULL.y, BULL.w, LEG_LEN);
  drawLitFoot(ctx, f, st, b.x, BULL.y, BULL.w);
  steam(ctx, b, t);
  dirt(ctx, b, t);
  fury(ctx, b, t);
  // and the red in him: a flush over his foot as he snorts
  ctx.save();
  ctx.globalAlpha = 0.08 + 0.05 * Math.sin(t * w(8));
  ctx.globalCompositeOperation = 'multiply';
  glowFast(ctx, b.x, BULL.y - BULL.w * 0.35, BULL.w * 0.6, '#ff4030', 1);
  ctx.restore();
}

/** The crowd's roar: camera flashes popping in the stands, the floodlights' glare breathing. */
function crowdLife(ctx: Ctx, t: number): void {
  for (let i = 0; i < 6; i++) {
    const ph = ((t / LOOP) * (3 + (i % 3)) + hash(i)) % 1;
    if (ph > 0.12) continue;
    const x = hash(i + 4) * W;
    const y = 70 + hash(i + 8) * 60;
    glowFast(ctx, x, y, 18, '#ffffff', (1 - ph / 0.12) * 0.9);
  }
  for (const [x, y] of LAMPS) glowFast(ctx, x, y + 2, 40, '#fff4d0', 0.2 + 0.08 * Math.sin(t * w(5) + x));
  for (let i = 0; i < 24; i++) {
    const ph = ((t / LOOP) * (1 + (i % 3)) + hash(i + 20)) % 1;
    const x = hash(i + 30) * W + Math.sin(ph * TAU + i) * 10;
    const y = 40 + hash(i + 40) * 140 - ph * 30;
    ctx.fillStyle = rgba('#fff4d8', 0.5 * Math.sin(ph * Math.PI));
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  crowdLife(ctx, t);
  // (the cape behind him when he's passing in front of the barrel)
  cape(ctx, t);
  bull(ctx, P, t);
}

export const BERSERKER_CARD: CardSceneSpec = {
  id: 'berserker',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 160, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['wood', 'stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      sky(ctx, r);
      stands(ctx, r);
      floodlights(ctx);
      rails(ctx, r);
      arena(ctx, r);
      barrel(ctx, r);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e8', 0.04, { warm: '#ffb070', cool: '#3a4ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#05061a', 0.5),
};

registerCardScene(BERSERKER_CARD, (k) => {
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

