// Warlord's card (Legendary: full art, layered, tilting): the terracotta army (run 10's concept gate, W2). Down in an
// excavation pit at dawn, between its earth walls: ranks of terracotta feet on their clay plinths, each one a roster
// foot fired in clay, stand in rows running back into the dust and the light shafts, the dig's strings and tags across
// the floor. In the back rank, towering over the rest, a huge terracotta Bigfoot. The front rank's middle statue
// trembles, a crack runs up it, its clay falls away in plates and Toe-Sock Tina is inside, the real foot in her rainbow; she steps
// forward off her plinth and stomps: a burst of dust, cracks flashing through the statues beside her, the huge one at
// the back glowing red along its seams (much harder smacks, more against bosses; fewer tips, the feet a little
// tougher). The dust rolls over the front of the pit and settles, and she's clay again on her plinth. Far to near: the
// sky and the pit's far end (depth 1), the walls and the floor (0.75), the ranks (0.6), the boss (0.7), the front rank
// and Gus, the dust (the top drawing, 0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { beamDust, loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { type R, SPLIT, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('warlord');

const W = 560;
const H = 600;
const LOOP = 8;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The pit: its far end (where the floor meets the far wall), the vanishing point, the floor's near edge. */
const FAR = 150;
const VP = { x: 286, y: 118 };
/** The corridor's half-width at screen y (between the earth walls, wider nearer us). */
const halfAt = (y: number) => 36 + (y - FAR) * 0.95;
/** The sun low on the left at dawn: the way the light comes. */
const SUNX = -80;
const SUNY = 40;
const CLAY = '#b86a44';

/** The ranks, far to near: each a row's sole line on the floor and its feet's width. */
const ROWS = [
  { y: 168, fw: 26, ids: ['bob', 'tina', 'harold', 'patty', 'stan', 'sock'] },
  { y: 180, fw: 34, ids: ['harold', 'bob', 'patty', 'tina', 'sock'] },
  { y: 198, fw: 46, ids: ['tina', 'stan', 'flipflop', 'bob'] },
  { y: 226, fw: 66, ids: ['sock', 'patty', 'harold', 'flipflop'] },
];
/** The front rank: three statues; the middle one is Gus. */
const FRONT = { y: 304, fw: 110, xs: [62, 286, 510], ids: ['stan', 'tina', 'bob'] };
const HERO = { x: FRONT.xs[1], y: FRONT.y, w: FRONT.fw };
/** Two more between the front rank's, a step behind it. */
const MID = { y: 262, fw: 84, xs: [170, 402], ids: ['harold', 'patty'] };
/** The huge one in the back rank. */
const BOSS = { id: 'bigfoot', x: 418, y: 184, w: 150 };

// ——— the beats ———
const T = { shake0: 1.4, crack0: 1.8, shed0: 3.0, shed1: 3.7, step0: 3.8, stomp: 4.5, dust1: 6.2, clear: 7.6 };

// ——— the sky, the far end ———

function far(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, FAR + 20);
  g.addColorStop(0, '#5a6aa8');
  g.addColorStop(0.45, '#d89a9a');
  g.addColorStop(0.85, '#ffd2a0');
  g.addColorStop(1, '#ffe2b8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, FAR + 20);
  for (const [x, y, cw, ch] of [
    [120, 52, 200, 16],
    [420, 34, 230, 20],
    [300, 82, 140, 10],
  ]) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#ffe0c0', body: '#d8a0a8', shadow: '#8a7aa8', sunX: SUNX, sunY: SUNY + 60, rim: 0.8, kind: 'stratus', a: 0.85 });
  }
  // the pit's far end: a wall of earth across the corridor, the far rim, its lip lit
  ctx.fillStyle = '#8a5a48';
  ctx.fillRect(0, 108, W, FAR - 108 + 4);
  surface(ctx, r, { x: 0, y: 108, w: W, h: FAR - 104 }, '#9a6a50', { over: true, vary: 0.6, seed: 3 });
  ctx.fillStyle = rgba('#ffd8a8', 0.5);
  ctx.fillRect(0, 107, W, 2);
  // (the dawn haze in the far air)
  const hz = ctx.createLinearGradient(0, 100, 0, FAR + 10);
  hz.addColorStop(0, rgba('#ffd8b0', 0.1));
  hz.addColorStop(1, rgba('#ffd8b0', 0.5));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 100, W, FAR - 90);
}

// ——— the walls and the floor ———

function pit(ctx: Ctx, r: R): void {
  // the floor: packed earth, darker and damp near us
  const fb = { x: 0, y: FAR, w: W, h: H - FAR };
  surface(ctx, r, fb, '#8a5c44', { vary: 0.7, seed: 11, strokes: 0.6 });
  const fg = ctx.createLinearGradient(0, FAR, 0, H);
  fg.addColorStop(0, rgba('#ffd0a0', 0.3));
  fg.addColorStop(0.4, rgba('#ffd0a0', 0));
  fg.addColorStop(1, rgba('#2a1418', 0.35));
  ctx.fillStyle = fg;
  ctx.fillRect(0, FAR, W, H - FAR);
  // the walls: earth balks in perspective, layered strata, pick marks; the left in the dawn's light, the right in
  // shade with the light falling across its top
  for (const side of [-1, 1] as const) {
    const pts: [number, number][] = [];
    const edge = (y: number) => VP.x + side * halfAt(y);
    pts.push([side < 0 ? -20 : W + 20, 30]);
    pts.push([edge(FAR) + side * 4, 108]);
    pts.push([edge(FAR), FAR]);
    for (let y = FAR; y <= H; y += 30) pts.push([edge(y), y]);
    pts.push([side < 0 ? -20 : W + 20, H]);
    const path = (c: Ctx) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    const box = { x: side < 0 ? -20 : edge(H) - 10, y: 30, w: side < 0 ? edge(H) + 30 : W - edge(H) + 30, h: H - 30 };
    solid(ctx, path, box, 'stone', side < 0 ? '#b07a5a' : '#6a4440', { line: false, form: 0.3 });
    ctx.save();
    path(ctx);
    ctx.clip();
    surface(ctx, r, box, side < 0 ? '#a8745a' : '#5a3a3a', { over: true, vary: 0.7, seed: side < 0 ? 5 : 9 });
    // strata: bands converging on the far end
    for (let i = 0; i < 11; i++) {
      const k = i / 11;
      const yN = 60 + k * 520;
      const yF = 108 + k * 40;
      ctx.strokeStyle = rgba(i % 2 ? '#3a2020' : '#ffd8b0', side < 0 ? 0.08 : 0.05);
      ctx.lineWidth = 1 + k * 3;
      ctx.beginPath();
      ctx.moveTo(side < 0 ? -20 : W + 20, yN);
      ctx.lineTo(edge(FAR + k * 20), yF + 2);
      ctx.stroke();
    }
    // pick marks: short scoops in the face
    for (let i = 0; i < 70; i++) {
      const y = 60 + r() * 540;
      const x = side < 0 ? r() * Math.max(0, edge(y) - 10) : edge(y) + 10 + r() * (W - edge(y));
      const s = 3 + (y / H) * 9;
      ctx.strokeStyle = rgba('#2a1418', 0.25);
      ctx.lineWidth = 1 + s * 0.15;
      ctx.beginPath();
      ctx.arc(x, y, s, 0.2, 2.2);
      ctx.stroke();
    }
    // the shade's side: the light across its top (the sun's over the left rim)
    if (side > 0) {
      const sg = ctx.createLinearGradient(0, 30, 0, 260);
      sg.addColorStop(0, rgba('#ffb880', 0.3));
      sg.addColorStop(1, rgba('#ffb880', 0));
      ctx.fillStyle = sg;
      ctx.fillRect(box.x, 30, box.w, 230);
    } else {
      ctx.fillStyle = rgba('#ffc890', 0.12);
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
    ctx.restore();
    // the wall's foot on the floor: a dark crease
    ctx.strokeStyle = rgba('#1a0c10', 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(edge(FAR), FAR);
    ctx.lineTo(edge(H), H);
    ctx.stroke();
  }
  // the right wall's shadow across the floor? No: the light's from the left, so the left wall throws its shadow
  // across the floor's left edge
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(VP.x - halfAt(FAR), FAR);
  ctx.lineTo(VP.x - halfAt(FAR) + 40, FAR);
  ctx.lineTo(VP.x - halfAt(H) + 160, H);
  ctx.lineTo(VP.x - halfAt(H), H);
  ctx.closePath();
  ctx.fillStyle = rgba('#2a1420', 0.28);
  ctx.fill();
  ctx.restore();
  // rubble and shards over the floor, bigger nearer; the dig's strings across it with their tags
  for (let i = 0; i < 90; i++) {
    const y = FAR + 10 + r() ** 0.8 * (H - FAR - 10);
    const hw = halfAt(y);
    const x = VP.x + (r() * 2 - 1) * hw * 0.98;
    const s = 1 + ((y - FAR) / (H - FAR)) * 9 * (0.4 + r());
    groundShadow(ctx, x + s * 0.5, y + s * 0.3, s, s * 0.35, 0.35, '#1a0c10', 1);
    ctx.fillStyle = mix(r() < 0.6 ? '#a8705a' : '#6a4a40', '#ffc890', 0.15);
    ctx.beginPath();
    const n = 5 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      const rr = s * (0.6 + r() * 0.5);
      j ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6);
    }
    ctx.fill();
    ctx.fillStyle = rgba('#ffd8b0', 0.35);
    ctx.fillRect(x - s * 0.4, y - s * 0.35, s * 0.5, s * 0.15);
  }
  for (const yy of [250, 330, 430, 560]) {
    const hw = halfAt(yy);
    ctx.strokeStyle = rgba('#f4ecd8', 0.55);
    ctx.lineWidth = 0.8 + (yy - FAR) / 300;
    ctx.beginPath();
    ctx.moveTo(VP.x - hw, yy - 4);
    ctx.quadraticCurveTo(VP.x, yy + 4 + (yy - FAR) * 0.02, VP.x + hw, yy - 4);
    ctx.stroke();
    for (let j = 1; j < 4; j++) {
      const tx = VP.x - hw + (hw * 2 * j) / 4;
      ctx.fillStyle = rgba(j % 2 ? '#fff6e0' : '#ffd860', 0.8);
      ctx.fillRect(tx, yy + 1, 3 + (yy - FAR) / 80, 5 + (yy - FAR) / 50);
    }
  }
  // the dawn's light lying across the floor in a long warm patch from the left rim
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(330, 420);
  ctx.rotate(0.25);
  ctx.scale(2.4, 0.5);
  glowFast(ctx, 0, 0, 90, '#ffb880', 0.18);
  ctx.restore();
  // the near floor's fallen statue and its shards
  fallen(ctx);
  // calmer under the text: the near floor dim, a haze of dust lying on it
  const ng = ctx.createLinearGradient(0, 380, 0, H);
  ng.addColorStop(0, rgba('#2a1418', 0));
  ng.addColorStop(1, rgba('#2a1418', 0.4));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 380, W, H - 380);
}

// ——— the statues ———

/** The dawn on a foot: the low sun on its left, its right side in the pit's shade, the floor's warm bounce. */
const LIGHT_DAWN: FootLight = {
  key: { from: [-0.85, -0.5], lit: '#fff0dc', shade: '#a090b0' },
  bounce: { col: '#ff9a6a', a: 0.18, h: 0.35 },
  rims: [{ from: [-0.9, -0.4], col: '#ffd098', w: 4, soft: 1.5, a: 0.8 }],
};

/** A roster foot fired in terracotta: the game's drawing in the clay's colour (its light and dark kept), the clay's
 *  grain and pits, a few chips and old cracks; standing on its square plinth. */
function* clayFoot(id: string, fw: number, seed: number): Generator<void, LitFoot> {
  const f = yield* litFootSteps(id, STANCES.rest.pose, fw, { leg: 80, light: LIGHT_DAWN });
  const c = f.canvas;
  const g = c.getContext('2d')!;
  const [m, mx] = makeCanvas(c.width, c.height);
  mx.drawImage(c, 0, 0);
  // (the clay's colour over its own drawing: its shading stays, its colours go)
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = '#808080';
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'color';
  g.fillStyle = CLAY;
  g.fillRect(0, 0, c.width, c.height);
  // (kept to the foot: the blend modes fill the clear pixels too)
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(m, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = rgba('#c87a50', 0.25);
  g.fillRect(0, 0, c.width, c.height);
  const r = rng(seed);
  if (id === 'bigfoot') clayHair(g, c, f.oy, fw, r);
  for (let i = 0; i < (c.width * c.height) / 30; i++) {
    g.fillStyle = r() < 0.5 ? rgba('#ffd8b0', 0.18) : rgba('#3a1a10', 0.2);
    g.fillRect(r() * c.width, r() * c.height, 1, 1);
  }
  // old cracks: a hairline or two
  g.strokeStyle = rgba('#3a1a10', 0.45);
  g.lineWidth = Math.max(0.6, fw / 120);
  for (let i = 0; i < 2; i++) {
    let x = c.width * (0.3 + r() * 0.4);
    let y = f.oy - fw * (0.3 + r() * 0.5);
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 5; j++) {
      x += (r() - 0.5) * fw * 0.12;
      y += fw * 0.06;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // its leg's top broken off: the statue ends at its calf, a rough break
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(c.width, 0);
  const brk = f.oy - fw * 1.62;
  g.lineTo(c.width, brk);
  for (let i = 8; i >= 0; i--) g.lineTo((c.width * i) / 8, brk + (r() - 0.5) * fw * 0.06 + ((i * 7) % 3) * fw * 0.01);
  g.closePath();
  g.fill();
  g.globalCompositeOperation = 'source-over';
  return f;
}

/** A furry foot in clay (the Bigfoot): its fur smoothed into the fired mass, then carved back in as a sculptor does
 *  terracotta hair: long grooves down the leg in locks, each with a shadowed cut and a lit lip, a glaze of sheen on
 *  the clay's high points. Kept to its silhouette. */
function clayHair(g: Ctx, c: HTMLCanvasElement, oy: number, fw: number, r: () => number): void {
  // (the fur's fine strokes smoothed out: a soft copy of itself laid over it)
  const [b, bx] = makeCanvas(c.width, c.height);
  bx.filter = `blur(${Math.max(1.5, fw / 70).toFixed(1)}px)`;
  bx.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.85;
  g.drawImage(b, 0, 0);
  g.globalAlpha = 1;
  // (its tufted outline filled out into one fired mass: the soft copy laid under it, twice, closing the gaps)
  g.globalCompositeOperation = 'destination-over';
  g.drawImage(b, 0, 0);
  g.drawImage(b, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  b.width = 0;
  // the carved locks: grooves in arcs down the leg and over the instep
  const top = oy - fw * 1.6;
  for (let i = 0; i < 46; i++) {
    const x0 = c.width * (0.18 + r() * 0.64);
    const y0 = top + r() * fw * 1.3;
    const len = fw * (0.12 + r() * 0.16);
    const bend = (r() - 0.5) * fw * 0.08;
    for (const [dx, col, a, lw] of [
      [0, '#3a160c', 0.55, Math.max(1, fw / 90)],
      [Math.max(0.8, fw / 120), '#ffd0a0', 0.35, Math.max(0.7, fw / 140)],
    ] as const) {
      g.strokeStyle = rgba(col, a);
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x0 + dx, y0);
      g.quadraticCurveTo(x0 + bend + dx, y0 + len * 0.5, x0 + bend * 0.4 + dx, y0 + len);
      g.stroke();
    }
  }
  // a dull glaze on its high points, lit from the dawn on the left
  const sg = g.createLinearGradient(0, 0, c.width, 0);
  sg.addColorStop(0, rgba('#ffe0c0', 0.18));
  sg.addColorStop(0.4, rgba('#ffe0c0', 0));
  g.fillStyle = sg;
  g.fillRect(0, 0, c.width, c.height);
}

/** A plinth: a square block of fired clay under a statue, lit from the left. */
function plinth(ctx: Ctx, x: number, y: number, fw: number): void {
  const pw = fw * 0.95;
  const ph = fw * 0.16;
  const top = fw * 0.12;
  // its shadow to the right on the floor
  groundShadow(ctx, x + pw * 0.3, y + ph + 1, pw * 0.65, ph * 0.3, 0.45, '#1a0c10', 1.6);
  ctx.fillStyle = '#7a4430';
  ctx.fillRect(x - pw / 2, y, pw, ph);
  ctx.fillStyle = '#c88058';
  ctx.beginPath();
  ctx.moveTo(x - pw / 2, y);
  ctx.lineTo(x + pw / 2, y);
  ctx.lineTo(x + pw / 2 - top * 0.6, y - top);
  ctx.lineTo(x - pw / 2 + top * 0.6, y - top);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(x - pw / 2, 0, x + pw / 2, 0);
  g.addColorStop(0, rgba('#ffc890', 0.3));
  g.addColorStop(1, rgba('#2a1010', 0.3));
  ctx.fillStyle = g;
  ctx.fillRect(x - pw / 2, y, pw, ph);
}

const statuesC = C.map<string, LitFoot>();
function* statueSteps(key: string, id: string, fw: number, seed: number): Generator<void, LitFoot> {
  const got = statuesC.get(key);
  if (got) return got;
  const f = yield* clayFoot(id, fw, seed);
  statuesC.set(key, f);
  return f;
}
function statue(key: string, id: string, fw: number, seed: number): LitFoot {
  const g = statueSteps(key, id, fw, seed);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The ranks behind the front, far to near, in their haze (painted once: they don't move). */
function ranks(ctx: Ctx): void {
  let boss = false;
  ROWS.forEach((row, ri) => {
    if (!boss && row.y > BOSS.y) {
      bossStatue(ctx, 0);
      boss = true;
    }
    const hw = halfAt(row.y) * 0.86;
    const n = row.ids.length;
    // the haze between ranks: further rows fainter, warmer
    const haze = 1 - ri / (ROWS.length - 0.2);
    row.ids.forEach((id, i) => {
      const x = VP.x - hw + ((i + 0.5) / n) * hw * 2;
      const pw = row.fw;
      const f = statue(`r${ri}-${i}`, id, pw, 100 + ri * 10 + i);
      // (the further ranks paler in the dust: the far end's warm haze through them)
      ctx.globalAlpha = 1 - 0.55 * haze;
      plinth(ctx, x, row.y, pw);
      drawLitFoot(ctx, f, STANCES.rest, x, row.y - pw * 0.12, pw);
      ctx.globalAlpha = 1;
    });
  });
  MID.xs.forEach((x, i) => {
    plinth(ctx, x, MID.y, MID.fw);
    drawLitFoot(ctx, statue(`mid-${i}`, MID.ids[i], MID.fw, 60 + i), STANCES.rest, x, MID.y - MID.fw * 0.12, MID.fw);
  });
}

/** The boss: a huge terracotta Bigfoot in the back rank, its seams glowing red when the army stirs. */
function bossStatue(ctx: Ctx, glow: number): void {
  const f = statue('boss', BOSS.id, BOSS.w, 7);
  // (far back, in the dust: a little hazy)
  ctx.globalAlpha = 0.9;
  plinth(ctx, BOSS.x, BOSS.y, BOSS.w);
  drawLitFoot(ctx, f, STANCES.rest, BOSS.x, BOSS.y - BOSS.w * 0.12, BOSS.w);
  ctx.globalAlpha = 1;
  bossGlow(ctx, glow);
}

/** The boss's seams glowing red from inside (the live code's, at the stomp). */
function bossGlow(ctx: Ctx, glow: number): void {
  if (glow <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = rng(17);
  for (const [lw, a] of [
    [6, 0.3],
    [2, 0.9],
  ] as const) {
    ctx.strokeStyle = rgba('#ff5a2a', a * glow);
    ctx.lineWidth = lw;
    for (let i = 0; i < 5; i++) {
      let x = BOSS.x - BOSS.w * 0.34 + i * BOSS.w * 0.17;
      let y = BOSS.y - BOSS.w * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 8; j++) {
        x += (r() - 0.5) * 16;
        y += BOSS.w * 0.16;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  glowFast(ctx, BOSS.x, BOSS.y - BOSS.w * 0.7, BOSS.w * 0.9, '#ff4a1a', 0.35 * glow);
  ctx.restore();
}

// ——— Gus ———

const heroC = C.slot<LitFoot>();
function* heroSteps(): Generator<void, LitFoot> {
  if (heroC.v) return heroC.v;
  const f = yield* litFootSteps('tina', STANCES.rest.pose, HERO.w, { leg: 80, light: LIGHT_DAWN });
  // (clay dust still on her: her colours a little dulled towards the clay's, dustier low down)
  const g = f.canvas.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop';
  const dg = g.createLinearGradient(0, 0, 0, f.canvas.height);
  dg.addColorStop(0, rgba('#c08060', 0.14));
  dg.addColorStop(1, rgba('#b87050', 0.26));
  g.fillStyle = dg;
  g.fillRect(0, 0, f.canvas.width, f.canvas.height);
  g.globalCompositeOperation = 'source-over';
  return (heroC.v = f);
}
function heroImg(): LitFoot {
  const g = heroSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The clay plates his statue breaks into: bands across it, ragged, each falling and tumbling its own way. */
const PLATES = (() => {
  const r = rng(23);
  const out: { y0: number; y1: number; x0: number; x1: number; vx: number; spin: number; delay: number; jag: number[] }[] = [];
  const rows = 5;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < 2; j++) {
      out.push({ y0: i / rows, y1: (i + 1) / rows, x0: j / 2, x1: (j + 1) / 2, vx: (j ? 1 : -1) * (20 + r() * 40), spin: (r() - 0.5) * 3, delay: (rows - 1 - i) * 0.06 + r() * 0.08, jag: [r(), r(), r(), r()] });
    }
  }
  return out;
})();

/** The front rank and Gus at time t. */
function front(ctx: Ctx, t: number, still = false): void {
  const st = statue('front-hero', 'tina', HERO.w, 3);
  FRONT.xs.forEach((x, i) => {
    plinth(ctx, x, FRONT.y, FRONT.fw);
    if (i === 1) return;
    const f = statue(`front-${i}`, FRONT.ids[i], FRONT.fw, 40 + i);
    // (they shiver at the stomp, a crack flashing through them)
    const jolt = still ? 0 : Math.exp(-Math.max(0, t - T.stomp) * 8) * (t >= T.stomp ? 1 : 0);
    drawLitFoot(ctx, f, { tilt: Math.sin(t * 60 + i) * 0.02 * jolt, sx: 1, sy: 1, lift: 0 }, x, FRONT.y - FRONT.fw * 0.12, FRONT.fw);
    if (jolt > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ffb060', 0.9 * jolt);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let cx = x + (i ? 6 : -6);
      let cy = FRONT.y - FRONT.fw * 1.4;
      ctx.moveTo(cx, cy);
      for (let j = 0; j < 6; j++) {
        cx += (j % 2 ? 7 : -6) * (i ? 1 : -1);
        cy += FRONT.fw * 0.2;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.restore();
    }
  });
  // Gus: the statue, trembling, cracking, shedding; the real foot inside, stepping forward and stomping
  const top = HERO.y - HERO.w * 0.12;
  const shake = still ? 0 : sstep(T.shake0, T.shed0, t) * (1 - sstep(T.shed0, T.shed1, t));
  const sx = Math.sin(t * 70) * 1.6 * shake;
  const shed = still ? 0.36 : sstep(T.shed0, T.shed1, t);
  const back = t >= T.clear || t < T.shed0 - 0.01 ? 0 : 1;
  // (the step: up off the plinth, forward at us (lower and bigger), down hard)
  const step = still ? 0 : sstep(T.step0, T.stomp, t);
  const lift = still ? 0 : Math.sin(step * Math.PI) * 60;
  const gw = HERO.w * (1 + step * 0.22);
  const gy = top + step * 44;
  // the real foot, inside (once the clay's going)
  // (in the settling dust she goes back to clay: the statue firming up on its plinth as she fades)
  const reform = still ? 0 : sstep(T.clear - 0.9, T.clear, t);
  if (back && shed > 0) {
    const g = heroImg();
    ctx.globalAlpha = 1 - reform;
    if (step > 0 && t < T.clear) groundShadow(ctx, HERO.x + 10, gy + 2, gw * 0.55, 8, 0.75 * (1 - lift / 90), '#1a0c10', 1.4);
    drawLitFoot(ctx, g, { tilt: step > 0 ? Math.sin(step * Math.PI) * -0.05 : 0, sx: 1, sy: 1, lift: (lift * 220) / gw }, HERO.x + sx, gy, gw, HERO.w);
    ctx.globalAlpha = 1;
  }
  if (back && reform > 0) {
    ctx.globalAlpha = reform;
    drawLitFoot(ctx, st, STANCES.rest, HERO.x, top, HERO.w);
    ctx.globalAlpha = 1;
  }
  // the clay: whole, or its plates falling away
  if (!back || shed < 1) {
    const c = st.canvas;
    const d = 1 / st.k;
    const bx = HERO.x + sx - st.ox * d;
    const by = top - st.oy * d;
    const cw = c.width * d;
    const ch = c.height * d;
    // (its visible height: from the break at the calf to the sole)
    const vy0 = st.oy - HERO.w * 1.62 * st.k;
    for (const p of PLATES) {
      const pt = back ? sat((shed - p.delay) / 0.55) : 0;
      if (pt >= 1) continue;
      const fall = pt * pt;
      const px0 = p.x0 * c.width;
      const px1 = p.x1 * c.width;
      const py0 = vy0 + p.y0 * (st.oy - vy0);
      const py1 = vy0 + p.y1 * (st.oy - vy0);
      ctx.save();
      ctx.globalAlpha = 1 - sstep(0.6, 1, pt);
      const cxp = bx + ((px0 + px1) / 2) * d;
      const cyp = by + ((py0 + py1) / 2) * d;
      ctx.translate(cxp + p.vx * pt, cyp + fall * 90);
      ctx.rotate(p.spin * fall);
      ctx.translate(-cxp, -cyp);
      ctx.beginPath();
      const jx = (v: number) => (v - 0.5) * 10 * d;
      ctx.moveTo(bx + px0 * d + jx(p.jag[0]), by + py0 * d);
      ctx.lineTo(bx + px1 * d + jx(p.jag[1]), by + py0 * d + jx(p.jag[2]));
      ctx.lineTo(bx + px1 * d + jx(p.jag[3]), by + py1 * d);
      ctx.lineTo(bx + px0 * d + jx(p.jag[2]), by + py1 * d + jx(p.jag[0]));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(c, bx, by, cw, ch);
      ctx.restore();
    }
    // the crack running up it before it goes, glowing with what's inside
    const cr = still ? 1 : sstep(T.crack0, T.shed0, t) * (1 - sstep(T.shed0, T.shed0 + 0.3, t));
    if (cr > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const r = rng(5);
      let x = HERO.x + sx;
      let y = top;
      const len = HERO.w * 1.5 * cr;
      ctx.strokeStyle = rgba('#ffc070', 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < len; s += 10) {
        x += (r() - 0.5) * 12;
        y -= 10;
        ctx.lineTo(x, y);
        if (r() < 0.3) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + (r() - 0.5) * 30, y + 8);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
      glowFast(ctx, HERO.x, top - HERO.w * 0.5, HERO.w * 0.6, '#ffb060', 0.2 * cr);
      ctx.restore();
    }
  }
  // while she's clay, she's alive in there: a heartbeat glowing warm through the statue (fading as the crack takes
  // over, back as she firms into clay again)
  if (!still) heartbeat(ctx, t, st, HERO.x + sx, top);
}

/** The statue's glow from inside (its own shape, warm, brightest at its heart; half size: it's soft), made once. */
const heartC = C.slot<HTMLCanvasElement>();
function heartGlow(st: LitFoot): HTMLCanvasElement {
  if (heartC.v) return heartC.v;
  const c = st.canvas;
  const [g, x] = makeCanvas(Math.ceil(c.width / 2), Math.ceil(c.height / 2));
  x.drawImage(c, 0, 0, g.width, g.height);
  x.globalCompositeOperation = 'source-in';
  // (its heart: in the foot's middle, above the sole's contact)
  const cx = (st.ox / c.width) * g.width;
  const cy = ((st.oy - HERO.w * 0.42 * st.k) / c.height) * g.height;
  const r = HERO.w * 0.62 * (st.k / 2);
  const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  gr.addColorStop(0, '#ffc070');
  gr.addColorStop(0.45, '#ff8a40');
  gr.addColorStop(1, rgba('#c04020', 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, g.width, g.height);
  return (heartC.v = g);
}

/** Her heartbeat through the clay at t (a lub-dub a second, whole cycles of the loop): the warm glow swelling on each
 *  beat, laid on in light over the statue at (x, top); quiet from the crack's start to her firming back into clay. */
function heartbeat(ctx: Ctx, t: number, st: LitFoot, x: number, top: number): void {
  const on = 1 - sstep(T.crack0 - 0.1, T.shed0, t) + sstep(T.clear - 0.6, T.clear, t);
  if (on <= 0.01) return;
  const ph = (t * (8 / LOOP)) % 1;
  // (a beat's swell round its moment c, measured round the cycle so it wraps)
  const thump = (c: number) => {
    const dd = ((((ph - c) % 1) + 1.5) % 1) - 0.5;
    return Math.exp(-(dd * dd) / 0.004);
  };
  // (an ember always there, the beats swelling it)
  const k = 0.2 + 0.45 * thump(0.08) + 0.3 * thump(0.3);
  const g = heartGlow(st);
  const d = 1 / st.k;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, 0.62 * k * on);
  ctx.drawImage(g, x - st.ox * d, top - st.oy * d, st.canvas.width * d, st.canvas.height * d);
  ctx.restore();
}

/** The stomp's dust: a burst rolling out over the front of the pit, then settling; chips flying. */
function dust(ctx: Ctx, t: number): void {
  const u = t - T.stomp;
  if (u < 0 || t > T.clear + 0.4) return;
  const B = billows('#e8c8a0', true);
  const k = sat(u / (T.clear - T.stomp));
  const a = u < 0.15 ? u / 0.15 : 1 - sstep(T.dust1 - T.stomp, T.clear + 0.4 - T.stomp, u);
  // (a ring of dust rolling out low along the floor, puffs of every size, the bigger ones slower and higher)
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1;
    const big = ((i * 7) % 5) / 4;
    const dist = (30 + ((i * 13) % 9) * 26) * Math.sqrt(sat(u / (1 + big)));
    const x = HERO.x + side * dist * 1.2;
    const y = HERO.y + 34 - big * 30 - u * (6 + big * 14) + ((i * 5) % 3) * 6;
    const s = (40 + big * 90) * (0.55 + k * 0.9);
    ctx.globalAlpha = a * (0.45 + 0.35 * (1 - big));
    ctx.drawImage(B[i % B.length], x - s / 2, y - s * 0.35, s, s * 0.7);
  }
  ctx.globalAlpha = 1;
  if (u < 0.3) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, HERO.x, HERO.y + 30, 120, '#ffd8a0', 0.5 * (1 - u / 0.3));
    ctx.restore();
  }
  // chips of clay flung out
  const r = rng(12);
  for (let i = 0; i < 20; i++) {
    const vx = (r() - 0.5) * 300;
    const vy = -(100 + r() * 160);
    const uu = Math.min(u, 0.9);
    const x = HERO.x + vx * uu;
    const y = HERO.y + 30 + vy * uu + 380 * uu * uu;
    if (u > 1.1) break;
    ctx.fillStyle = rgba('#a85a3a', 1 - u / 1.1);
    ctx.fillRect(x, y, 3, 2);
  }
}

/** A statue toppled on its side in the near floor, half dug out of the earth; shards; dust lying low. */
function fallen(ctx: Ctx): void {
  const r = rng(61);
  const f = statue('fallen', 'patty', 130, 71);
  // (its shadow, then it, lying with its toes towards the left, then the earth heaped over its far side)
  groundShadow(ctx, 150, 486, 130, 14, 0.5, '#1a0c10', 1.2);
  ctx.save();
  ctx.translate(176, 470);
  ctx.rotate(-1.5);
  drawLitFoot(ctx, f, STANCES.rest, 0, 0, 130);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, 506);
  ctx.quadraticCurveTo(120, 452, 250, 496);
  ctx.quadraticCurveTo(270, 512, 300, 530);
  ctx.lineTo(-10, 540);
  ctx.closePath();
  ctx.fillStyle = '#7a5040';
  ctx.fill();
  ctx.clip();
  surface(ctx, r, { x: -10, y: 450, w: 320, h: 90 }, '#7a5040', { over: true, vary: 0.5, seed: 21 });
  const mg = ctx.createLinearGradient(0, 470, 0, 540);
  mg.addColorStop(0, rgba('#ffc890', 0.2));
  mg.addColorStop(1, rgba('#2a1418', 0.3));
  ctx.fillStyle = mg;
  ctx.fillRect(-10, 450, 320, 90);
  ctx.restore();
  ctx.strokeStyle = rgba('#ffd0a0', 0.35);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(14, 499);
  ctx.quadraticCurveTo(120, 453, 248, 495);
  ctx.stroke();
  // big shards of clay
  for (const [x, y, s, a] of [
    [330, 470, 16, 0.4],
    [372, 520, 22, -0.6],
    [280, 560, 18, 1.2],
    [430, 440, 12, 0.2],
  ]) {
    groundShadow(ctx, x + s * 0.4, y + s * 0.3, s, s * 0.3, 0.4, '#1a0c10', 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = '#b06a48';
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.8, s, -s * 0.3);
    ctx.lineTo(s * 0.7, s * 0.2);
    ctx.lineTo(-s * 0.6, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#ffd0a0', 0.35);
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.8, s, -s * 0.3);
    ctx.lineTo(s * 0.8, -s * 0.15);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.55, -s * 0.85, 0.05);
    ctx.fill();
    ctx.restore();
  }
  // the dust lying low over the floor
  const dg = ctx.createLinearGradient(0, 380, 0, H);
  dg.addColorStop(0, rgba('#e8c8a0', 0.12));
  dg.addColorStop(0.5, rgba('#e8c8a0', 0.06));
  dg.addColorStop(1, rgba('#e8c8a0', 0));
  ctx.fillStyle = dg;
  ctx.fillRect(0, 380, W, H - 380);
}

/** The dawn's shafts through the dust, slanting down from the left rim (painted once, laid on 'lighter'). */
function shafts(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x0, w0, a] of SHAFTS) {
    const g = ctx.createLinearGradient(0, 40, 0, 420);
    g.addColorStop(0, rgba('#ffd8a0', a));
    g.addColorStop(1, rgba('#ffd8a0', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, 40);
    ctx.lineTo(x0 + w0, 40);
    ctx.lineTo(x0 + w0 + 260, 420);
    ctx.lineTo(x0 + 220, 420);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The ranks' layer's height (the shafts painted in it stop there). */
const RANKS_H = 290;
/** The shafts' geometry (shafts() paints them; the live dust hangs in them). */
const SHAFTS = [
  [40, 50, 0.24],
  [150, 30, 0.18],
  [250, 60, 0.2],
] as const;

/** The dust hanging in the dawn's shafts all through the loop: settling, carried across by the air, glinting. */
const shaftDust = beamDust({
  // (cut where the ranks' layer cuts the painted shafts, behind the front rank)
  beams: SHAFTS.map(([x0, w0, a]) => ({
    pts: [
      [x0, 40],
      [x0 + w0, 40],
      [x0 + w0 + (260 * (RANKS_H - 40)) / 380, RANKS_H],
      [x0 + (220 * (RANKS_H - 40)) / 380, RANKS_H],
    ] as const,
    a: a * 3.2,
    fade: [0, 40, 0, 420] as const,
  })),
  tile: 80,
  n: 90,
  col: '#ffe8c0',
  seed: 9,
  slot: C.slot<HTMLCanvasElement[]>(),
});

/** The dawn's shafts breathing (all loop): thin cloud passing the low sun, so each shaft brightens and dims on its own
 *  slow swell (whole cycles a loop), its light leaning a little as it does; light that adds over the painted shafts,
 *  cut where the ranks' layer cuts them (behind the front rank). */
function shaftsLive(ctx: Ctx, p: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.rect(0, 0, W, RANKS_H);
  ctx.clip();
  SHAFTS.forEach(([x0, w0, a], i) => {
    const ph = [0.15, 0.55, 0.85][i];
    const n = [1, 2, 1][i];
    const k = (0.5 - 0.5 * Math.cos(Math.PI * 2 * (n * p + ph))) ** 1.3;
    if (k < 0.01) return;
    const lean = 10 * Math.sin(Math.PI * 2 * (p + ph * 2));
    const g = ctx.createLinearGradient(0, 40, 0, 420);
    g.addColorStop(0, rgba('#ffdcaa', a * 1.1 * k));
    g.addColorStop(0.55, rgba('#ffdcaa', a * 0.45 * k));
    g.addColorStop(1, rgba('#ffdcaa', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 + 6, 40);
    ctx.lineTo(x0 + w0 - 6, 40);
    ctx.lineTo(x0 + w0 + 250 + lean, 420);
    ctx.lineTo(x0 + 230 + lean, 420);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
}

/** The dust lying low over the near floor, stirring all the time: soft drifts rolling slowly in place, swelling and
 *  thinning (whole cycles a loop). */
function lowDust(ctx: Ctx, t: number): void {
  const B = billows('#e8c8a0', true);
  const p = t / LOOP;
  for (let i = 0; i < 7; i++) {
    const ph = i * 2.39;
    const x0 = 40 + ((i * 83) % 520);
    const y0 = 360 + ((i * 47) % 200);
    const x = x0 + Math.cos(Math.PI * 2 * p + ph) * 50;
    const y = y0 + Math.sin(Math.PI * 2 * p + ph) * 6;
    const s = (150 + ((i * 37) % 80)) * (1 + 0.12 * Math.sin(Math.PI * 4 * p + ph));
    ctx.globalAlpha = 0.16 + 0.06 * Math.sin(Math.PI * 2 * p + ph * 1.7);
    ctx.drawImage(B[i % B.length], x - s / 2, y - s * 0.22, s, s * 0.44);
  }
  ctx.globalAlpha = 1;
}

/** Motes of dust turning in the shafts. */
function motes(ctx: Ctx, t: number): void {
  const r = rng(8);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const x0 = r() * W;
    const y0 = 60 + r() * 300;
    const ph = r() * Math.PI * 2;
    const x = x0 + Math.sin(t * w(0.5) + ph) * 10;
    const y = y0 + Math.sin(t * w(0.25) + ph * 2) * 8;
    ctx.fillStyle = rgba('#fff0d0', 0.35 + 0.3 * Math.sin(t * w(1) + ph));
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.restore();
}

/** Everything that moves: the boss's glow, the front rank and Gus, the dust, the motes. */
function scene(ctx: Ctx, t: number, still = false): void {
  const hit = sstep(T.stomp - 0.1, T.stomp + 0.2, t) * (1 - sstep(T.stomp + 1.2, T.dust1, t));
  // (between the stomps the huge one smoulders: its seams breathing a dull red, twice a loop, the first breath while
  // the army is still quiet, and flickering like embers as they glow)
  const p = t / LOOP;
  const swell = 0.5 - 0.5 * Math.cos(Math.PI * 2 * (2 * p - 0.1));
  const breath = 0.12 + swell * (0.24 + 0.05 * Math.sin(Math.PI * 2 * 11 * p) + 0.03 * Math.sin(Math.PI * 2 * 17 * p + 1));
  const glow = still ? 0.8 : Math.max(hit, breath);
  // (the boss is in the ranks' layer; its glow over it)
  bossGlow(ctx, glow);
  front(ctx, t, still);
  if (!still) {
    lowDust(ctx, t);
    dust(ctx, t);
  }
  motes(ctx, t);
}

export const WARLORD_CARD: CardSceneSpec = {
  id: 'warlord',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 286, y: 210, r: 110 },
  budget: 4.75 * 1048576,
  layers: [
    { id: 'far', depth: 1, box: { x: 0, y: 0, w: W, h: FAR + 22 }, draw: (ctx, r) => far(ctx, r) },
    { id: 'pit', depth: 0.75, box: { x: 0, y: 30, w: W, h: H - 30 }, draw: (ctx, r) => pit(ctx, r) },
    {
      id: 'ranks',
      depth: 0.62,
      box: { x: 0, y: 0, w: W, h: RANKS_H },
      draw: (ctx) => {
        ranks(ctx);
        shafts(ctx);
      },
    },
    {
      id: 'moment',
      stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw: (ctx) => scene(ctx, T.shed0 + 0.25, true),
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffb890', 0.03, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#1a0a0a', 0.5),
};

registerCardScene(WARLORD_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* statueSteps('front-hero', 'tina', HERO.w, 3);
      for (let i = 0; i < 3; i++) if (i !== 1) yield* statueSteps(`front-${i}`, FRONT.ids[i], FRONT.fw, 40 + i);
      yield* heroSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.62));
      shaftsLive(ctx, t / LOOP);
      shaftDust(ctx, t / LOOP);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
