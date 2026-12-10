// Pizzapocalypse's card (Legendary: full art, layered, tilting). No wall, no feet: the sky over the city has gone red
// and it is raining burning pizzas. We look out over the Rooftop's city from above its roofs: one pizza comes down
// big and close through the card's middle, ablaze, its fire streaming back behind it along the way it came and licking
// round its rim from its white-hot leading edge; others fall further off at their own depths and speeds, the far ones
// streaks of light; where they have come down the city burns (a fireball blooming among the towers, a tower alight,
// smoke rising), and the nearest roofs at the card's foot are lit by it, one of them burning.
// Far to near: the red sky and its smoke (1), the far streaks (live), the city and its fires (0.8), the falling ones
// (0.6, live), the near roofs (0.4), the big one (0.2).
//
// Motion (an 8 s loop): every meteor travels: it comes in off the card's top, falls along its path, and comes down into
// the city in a flash of fire (the big one every 4 s, landing behind the roofs on the left in a blooming fireball; the
// others on beats of their own that divide the loop), so none jumps or pops; their fire streams back off them as they
// go (fireJet, periodic), sparks torn off; the fires in the city flicker, the smoke columns sway, the burning roof
// burns. Reduced motion: the still (the big one at its place in the band).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, loopRate } from '../../art/scene/cardLive';
import { fireJet, fireRow } from '../../art/scene/fx';
import { type Box, type R, SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { bump, texture as tex } from '../../art/scene/texture';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';
import { H, TOP, W, nightSky, skyline, stormBank } from './cardSky';

const LOOP = 8;
const w = (rate: number) => loopRate(LOOP, rate);
const FIRE = ['#fffbe8', '#ffe08a', '#ffb040', '#ff7a1c', '#e0401a', '#a01e10'];
/** The city taken down the card (we look out over it from above): its roofs from about CITY_Y down. */
const CITY_DY = 150;
/** Where the near roofs begin (the card's foot). */
const NEAR_Y = 430;

/** A meteor's path: from off the card's top (a) to where it comes down in the city (b), its width there, and its
 *  period (seconds to fall the whole way; it divides the loop) and phase. */
interface Fall {
  a: [number, number];
  b: [number, number];
  w: number;
  period: number;
  ph: number;
}
/** The big one: down through the card's middle, landing behind the roofs on the left. Its still stands at REST. */
const BIG: Fall = { a: [540, -200], b: [100, 446], w: 160, period: 4, ph: 0 };
const REST = 0.62;
/** The others, further off: smaller, at their own speeds. */
const MID: Fall[] = [
  { a: [600, -60], b: [330, 352], w: 46, period: 8 / 3, ph: 0.1 },
  { a: [380, -80], b: [180, 360], w: 34, period: 2, ph: 0.55 },
  { a: [700, 40], b: [470, 340], w: 40, period: 8 / 3, ph: 0.62 },
  { a: [250, -60], b: [40, 350], w: 26, period: 8 / 5, ph: 0.3 },
];
/** The far streaks: tiny, quick. */
const FAR: Fall[] = Array.from({ length: 7 }, (_, i) => ({
  a: [140 + i * 80, -20] as [number, number],
  b: [40 + i * 70, 300 + (i % 3) * 14] as [number, number],
  w: 7 + (i % 3) * 2,
  period: 8 / (3 + (i % 4)),
  ph: (i * 0.37) % 1,
}));

/** Where a fall is at its phase p (0 off the top … 1 down in the city), its size (it grows as it comes nearer), and
 *  the way it goes. */
function at(f: Fall, p: number): { x: number; y: number; w: number; ang: number } {
  const x = f.a[0] + (f.b[0] - f.a[0]) * p;
  const y = f.a[1] + (f.b[1] - f.a[1]) * p;
  return { x, y, w: f.w * (0.72 + 0.28 * p), ang: Math.atan2(f.b[1] - f.a[1], f.b[0] - f.a[0]) };
}

/** The big one, baked (its own sprite: the live code lays it wherever it is): a pepperoni pizza tumbling face on
 *  towards us, its baked edge under it, charring from its trailing side, its leading edge white-hot. */
const HERO_BOX: Box = { x: 0, y: 440, w: 200, h: 160 };
const HERO_C: [number, number] = [HERO_BOX.x + 100, HERO_BOX.y + 80];
const HERO_ANG = Math.atan2(BIG.b[1] - BIG.a[1], BIG.b[0] - BIG.a[0]);
function hero(ctx: Ctx, x: number, y: number, wd: number): void {
  const [c, g] = makeCanvas(W, H);
  g.setTransform(ctx.getTransform());
  pizzaSolid(g, 'pepperoni', x, y, wd, 0.66, { rot: 0.3, thick: 0.1, under: '#ffb040', underA: 0.9 });
  g.globalCompositeOperation = 'source-atop';
  // (the char coming in from its trailing side, up and to the right)
  const bx = x - Math.cos(HERO_ANG) * wd * 0.45;
  const by = y - Math.sin(HERO_ANG) * wd * 0.45;
  const ch = g.createRadialGradient(bx, by, wd * 0.05, bx, by, wd * 0.8);
  ch.addColorStop(0, rgba('#0a0302', 0.9));
  ch.addColorStop(0.55, rgba('#1a0604', 0.6));
  ch.addColorStop(1, rgba('#1a0604', 0.1));
  g.fillStyle = ch;
  g.fillRect(x - wd, y - wd, wd * 2, wd * 2);
  // (the whole of it scorched and lit by its own fire)
  g.fillStyle = rgba('#7a2a10', 0.35);
  g.fillRect(x - wd, y - wd, wd * 2, wd * 2);
  // its leading edge burning white through the crust, fading round the rim
  g.globalCompositeOperation = 'lighter';
  const fx = x + Math.cos(HERO_ANG) * wd * 0.42;
  const fy = y + Math.sin(HERO_ANG) * wd * 0.3;
  const hot = g.createRadialGradient(fx, fy, 2, fx, fy, wd * 0.55);
  hot.addColorStop(0, rgba('#fff4d0', 0.95));
  hot.addColorStop(0.35, rgba('#ffb040', 0.55));
  hot.addColorStop(1, rgba('#ff5a1a', 0));
  g.fillStyle = hot;
  g.fillRect(x - wd, y - wd, wd * 2, wd * 2);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  c.width = 0;
}

/** A meteor's fire at (x, y), `wd` wide, going along `ang`: its tail streaming back the way it came, flames licking
 *  back round its rim from its leading edge (both behind it), the air ahead of it glowing; ph its fire's phase. */
function fireOf(ctx: Ctx, x: number, y: number, wd: number, ang: number, ph: number, a = 1, n = 30): void {
  const back = ang + Math.PI;
  // the tail: from just inside its trailing edge, widening as it goes
  fireJet(ctx, x - Math.cos(ang) * wd * 0.1, y - Math.sin(ang) * wd * 0.1, back, wd * 3.4, wd * 0.8, wd * 1.5, ph, { cols: FIRE, n, smoke: 0.5, a, stretch: 0.8, seed: 7 });
  // the flames off its leading edge, swept back round both sides of it
  fireJet(ctx, x + Math.cos(ang) * wd * 0.42, y + Math.sin(ang) * wd * 0.42, back, wd * 1.3, wd * 0.95, wd * 1.15, (ph * 2) % 1, { cols: FIRE, n: Math.round(n * 0.6), a: a * 0.8, stretch: 0.5, seed: 19 });
}
/** The flames licking off its leading edge over its face (in front of it), thinner, swept back. */
function lick(ctx: Ctx, x: number, y: number, wd: number, ang: number, ph: number, a = 1): void {
  fireJet(ctx, x + Math.cos(ang) * wd * 0.5, y + Math.sin(ang) * wd * 0.38, ang + Math.PI, wd * 0.75, wd * 0.7, wd * 0.6, (ph * 2 + 0.5) % 1, { cols: FIRE, n: 12, a: a * 0.5, stretch: 0.4, seed: 23 });
}
function heat(ctx: Ctx, x: number, y: number, wd: number, ang: number, a = 1): void {
  glowFast(ctx, x + Math.cos(ang) * wd * 0.5, y + Math.sin(ang) * wd * 0.4, wd * 0.5, '#fff4c8', 0.55 * a);
  glowFast(ctx, x, y, wd * 1.3, '#ff7a2a', 0.22 * a);
}

/** A small meteor (no pizza to see at its size: a white-hot head in its fire). */
function small(ctx: Ctx, f: Fall, p: number, ph: number, a: number): void {
  const q = at(f, p);
  fireJet(ctx, q.x, q.y, q.ang + Math.PI, q.w * 4, q.w * 0.6, q.w * 1.4, ph, { cols: FIRE, n: 12, a, stretch: 1, seed: 5 });
  glowFast(ctx, q.x, q.y, q.w * 0.5, '#ffe8b0', 0.8 * a);
}

/** A far streak: a point of light and its thin trail. */
function streak(ctx: Ctx, f: Fall, p: number, a: number): void {
  const q = at(f, p);
  const L = q.w * 9;
  const tx = q.x - Math.cos(q.ang) * L;
  const ty = q.y - Math.sin(q.ang) * L;
  const g = ctx.createLinearGradient(q.x, q.y, tx, ty);
  g.addColorStop(0, rgba('#ffd890', 0.8 * a));
  g.addColorStop(1, rgba('#ff5a1a', 0));
  ctx.strokeStyle = g;
  ctx.lineWidth = q.w * 0.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(q.x, q.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  glowFast(ctx, q.x, q.y, q.w * 1.2, '#ffe0a0', 0.8 * a);
}

/** A meteor's life along its path: in from nothing off the top, full, then gone into its flash as it lands. */
const life = (p: number) => Math.min(1, p / 0.08) * Math.min(1, (1 - p) / 0.06);

/** Where the falls have landed and the city burns: a fireball blooming over the towers, a tower alight, a smoke
 *  column rising from each. */
const BURNS: { x: number; y: number; r: number }[] = [
  { x: 330, y: 340, r: 40 },
  { x: 470, y: 326, r: 28 },
  { x: 180, y: 352, r: 24 },
];
/** The city's fires where the falls came down (still; live they burn). */
function burns(ctx: Ctx, ph: number): void {
  for (const [i, b] of BURNS.entries()) fireRow(ctx, b.x - b.r * 1.1, b.x + b.r * 1.1, b.y + b.r * 0.3, b.r * 1.9, (ph + i * 0.3) % 1, { n: 4, seed: 9 + i, cols: FIRE.slice(2) });
}
function smokeColumn(ctx: Ctx, r: R, x: number, y: number, h: number, wd: number): void {
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const px = x + Math.sin(t * 3 + x) * wd * 0.4 + t * 30;
    const py = y - t * h;
    const rad = wd * (0.5 + t * 1.2);
    const g = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
    g.addColorStop(0, rgba('#2a1416', 0.5 * (1 - t * 0.6)));
    g.addColorStop(1, rgba('#2a1416', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
    // (lit from the fire under it)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowAt(ctx, px, py + rad * 0.4, rad * 0.7, '#ff5a1a', 0.12 * (1 - t), 0.5);
    ctx.restore();
  }
  void r;
}

/** The city's nearer blocks under the skyline, going down into the haze to the near roofs: dark masses with lit
 *  windows, the fires' glow on them. */
function cityBelow(ctx: Ctx, r: R): void {
  const y0 = TOP + CITY_DY - 6;
  // (coming up out of the haze over the skyline's foot, no seam)
  const g = ctx.createLinearGradient(0, y0 - 40, 0, NEAR_Y + 40);
  g.addColorStop(0, rgba('#2a0c10', 0));
  g.addColorStop(0.18, '#2a0c10');
  g.addColorStop(1, '#12060a');
  ctx.fillStyle = g;
  ctx.fillRect(-24, y0 - 40, W + 48, NEAR_Y + 100 - y0);
  for (let x = -20; x < W + 20; ) {
    const bw = 30 + r() * 50;
    const top = y0 + 6 + r() * 40;
    ctx.fillStyle = r() < 0.5 ? '#1e0a0e' : '#260e12';
    ctx.fillRect(x, top, bw - 3, NEAR_Y + 60 - top);
    ctx.fillStyle = rgba('#ff7a4a', 0.25);
    ctx.fillRect(x, top, bw - 3, 1.2);
    for (let i = 0; i < 8; i++) {
      if (r() < 0.45) continue;
      ctx.fillStyle = rgba(r() < 0.15 ? '#ff8a3a' : '#ffc070', 0.35 + r() * 0.4);
      ctx.fillRect(x + 3 + r() * (bw - 10), top + 6 + r() * (NEAR_Y - top), 3, 4);
    }
    x += bw;
  }
  // the haze over the lower city, lit by its fires
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 300, y0 + 40, 320, '#ff4a1a', 0.22, 0.3);
  ctx.globalCompositeOperation = 'source-over';
  const hz = ctx.createLinearGradient(0, y0, 0, NEAR_Y + 20);
  hz.addColorStop(0, rgba('#5a1a14', 0.5));
  hz.addColorStop(1, rgba('#5a1a14', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(-24, y0, W + 48, NEAR_Y + 40 - y0);
}

/** The nearest roofs across the card's foot, seen from above: flat roofs and their parapets, a water tank on its
 *  legs, chimneys and aerials, lit windows in the walls below, all lit red from the sky and the fires; one burning. */
function nearRoofs(ctx: Ctx, r: R): void {
  const blocks: { x: number; w: number; y: number }[] = [
    { x: -20, w: 150, y: NEAR_Y + 20 },
    { x: 128, w: 120, y: NEAR_Y - 6 },
    { x: 246, w: 170, y: NEAR_Y + 34 },
    { x: 414, w: 170, y: NEAR_Y + 4 },
  ];
  for (const b of blocks) {
    // the wall: dark brick, its windows lit (warm, a few with fire in them), the sky's red on its top edge
    const wall: Box = { x: b.x, y: b.y + 12, w: b.w, h: H + 20 - b.y };
    ctx.fillStyle = '#1a0c10';
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    const m = (c: Ctx) => c.fillRect(wall.x, wall.y, wall.w, wall.h);
    tex(ctx, 'stone', m, wall, { alpha: 0.5, scale: 120, offset: [r() * 200, r() * 200] });
    for (let wy = wall.y + 16; wy < H; wy += 30)
      for (let wx = wall.x + 12; wx < wall.x + wall.w - 14; wx += 26) {
        if (r() < 0.55) continue;
        const fire = r() < 0.15;
        ctx.fillStyle = fire ? '#ff8a2a' : r() < 0.6 ? rgba('#e8a050', 0.55 + r() * 0.3) : '#3a2226';
        ctx.fillRect(wx, wy, 12, 16);
        if (fire) glowAt(ctx, wx + 6, wy + 8, 18, '#ff6a1a', 0.5);
      }
    // the roof's parapet: a lip of stone lit along its top from the sky
    ctx.fillStyle = '#3a1c1e';
    ctx.fillRect(b.x, b.y, b.w, 14);
    const lip = (c: Ctx) => c.fillRect(b.x, b.y, b.w, 14);
    bump(ctx, 'stone', lip, { x: b.x, y: b.y, w: b.w, h: 14 }, { alpha: 0.4, scale: 80, light: [0, -1] });
    ctx.fillStyle = rgba('#ff8a5a', 0.45);
    ctx.fillRect(b.x, b.y, b.w, 1.6);
    // the wall's foot falling into the dark
    const dk = ctx.createLinearGradient(0, b.y, 0, H);
    dk.addColorStop(0, rgba('#05020a', 0));
    dk.addColorStop(1, rgba('#05020a', 0.7));
    ctx.fillStyle = dk;
    ctx.fillRect(b.x, b.y, b.w, H + 20 - b.y);
  }
  // a water tank on its legs, chimneys, an aerial: dark against the fires, their edges caught red
  const tank = (x: number, y: number) => {
    ctx.fillStyle = '#140a0c';
    ctx.fillRect(x - 3, y, 3, 40);
    ctx.fillRect(x + 34, y, 3, 40);
    ctx.fillRect(x - 3, y + 18, 40, 2);
    const g = ctx.createLinearGradient(x - 6, 0, x + 40, 0);
    g.addColorStop(0, '#5a2a22');
    g.addColorStop(0.4, '#2a1416');
    g.addColorStop(1, '#120a0c');
    ctx.fillStyle = g;
    ctx.fillRect(x - 6, y - 44, 46, 46);
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 44);
    ctx.lineTo(x + 17, y - 62);
    ctx.lineTo(x + 42, y - 44);
    ctx.fill();
    ctx.strokeStyle = rgba('#ff9a6a', 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 44);
    ctx.lineTo(x + 17, y - 62);
    ctx.stroke();
  };
  tank(470, NEAR_Y + 4);
  for (const [x, y, h] of [
    [40, NEAR_Y + 20, 30],
    [200, NEAR_Y - 6, 24],
    [300, NEAR_Y + 34, 20],
  ] as const) {
    ctx.fillStyle = '#1a0c0e';
    ctx.fillRect(x, y - h, 16, h);
    ctx.fillStyle = rgba('#ff8a5a', 0.4);
    ctx.fillRect(x, y - h, 16, 1.5);
  }
  ctx.strokeStyle = '#140a0c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(160, NEAR_Y - 6);
  ctx.lineTo(160, NEAR_Y - 60);
  ctx.moveTo(150, NEAR_Y - 46);
  ctx.lineTo(170, NEAR_Y - 46);
  ctx.stroke();
}

/** The burning roof's fire (still; live it burns). */
const ROOF_FIRE = { x0: 268, x1: 396, y: NEAR_Y + 36, h: 74 };

export const APOCALYPSE_CARD: CardSceneSpec = {
  id: 'apocalypse',
  frame: 'full',
  motion: 'tilt',
  focus: { x: at(BIG, REST).x, y: at(BIG, REST).y, r: 100 },
  textures: ['stone', 'smoke'],
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#0a0206'],
            [0.4, '#2a080c'],
            [0.72, '#6a1812'],
            [1, '#c8401a'],
          ],
          stars: 30,
          glow: '#ff6a2a',
          glowA: 0.55,
          to: TOP + CITY_DY + 10,
        });
        // the smoke of the burning city hanging over it, lit red from below
        stormBank(ctx, r, -10, 300, 260, { lit: '#d8502a', body: '#2a1012', shadow: '#0e0406', n: 7, a: 0.8, h: 46 });
        stormBank(ctx, r, 150, 260, 340, { lit: '#ff6a2a', body: '#3a1414', shadow: '#140606', n: 6, a: 0.5, h: 30 });
        const all = { x: -24, y: -24, w: W + 48, h: 420 };
        tex(ctx, 'smoke', (c) => c.fillRect(all.x, all.y, all.w, all.h), all, { alpha: 0.35, scale: 260, blend: 'soft-light', offset: [r() * 300, r() * 300] });
      },
    },
    {
      // the city, far below and off to the horizon, its fires and smoke
      id: 'city',
      depth: 0.8,
      draw(ctx, r) {
        ctx.save();
        ctx.translate(0, CITY_DY);
        skyline(ctx, r, { tint: '#2a0a10', lights: 0.55, lit: [300, TOP - 30, '#ff5a2a', 0.7], top: 40, parapet: false });
        ctx.restore();
        cityBelow(ctx, r);
        for (const b of BURNS) smokeColumn(ctx, r, b.x, b.y, 220, b.r);
        ctx.globalCompositeOperation = 'lighter';
        for (const b of BURNS) glowAt(ctx, b.x, b.y, b.r * 2.6, '#ff5a1a', 0.35, 0.5);
        ctx.globalCompositeOperation = 'source-over';
        burns(ctx, 0);
        ctx.globalCompositeOperation = 'lighter';
        // the big one's landings: the roofs on the left alight
        glowAt(ctx, BIG.b[0], BIG.b[1], 110, '#ff6a1a', 0.45, 0.6);
        ctx.globalCompositeOperation = 'source-over';
      },
    },
    {
      // the falling ones further off, at rest (live, the top drawing moves them)
      id: 'mids',
      depth: 0.6,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: 380 },
      draw(ctx) {
        for (const f of FAR) streak(ctx, f, 0.5 + f.ph * 0.3, 1);
        MID.forEach((f, i) => small(ctx, f, [0.55, 0.4, 0.3, 0.7][i], 0, 1));
      },
    },
    {
      id: 'near',
      depth: 0.4,
      box: { x: 0, y: NEAR_Y - 80, w: W, h: H - NEAR_Y + 80 },
      draw(ctx, r) {
        nearRoofs(ctx, r);
      },
    },
    {
      // the burning roof's fire (still; live it burns)
      id: 'roofFire',
      depth: 0.4,
      motion: 'sprite',
      box: { x: ROOF_FIRE.x0 - 40, y: ROOF_FIRE.y - 130, w: ROOF_FIRE.x1 - ROOF_FIRE.x0 + 80, h: 150 },
      draw(ctx, r) {
        void r;
        roofFire(ctx, 0);
      },
    },
    {
      // the big one at rest, its fire (live, the top drawing flies it)
      id: 'bigStill',
      depth: 0.2,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: 380 },
      draw(ctx) {
        const q = at(BIG, REST);
        fireOf(ctx, q.x, q.y, q.w, q.ang, 0);
        hero(ctx, q.x, q.y, q.w);
        lick(ctx, q.x, q.y, q.w, q.ang, 0);
        heat(ctx, q.x, q.y, q.w, q.ang);
      },
    },
    {
      // the big one baked alone (only the live code draws it, wherever it is)
      id: 'big',
      motion: 'sprite',
      liveOnly: true,
      box: HERO_BOX,
      draw(ctx) {
        hero(ctx, HERO_C[0], HERO_C[1], BIG.w);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffa070', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0204', 0.42),
};

function roofFire(ctx: Ctx, ph: number): void {
  fireRow(ctx, ROOF_FIRE.x0, ROOF_FIRE.x1, ROOF_FIRE.y, ROOF_FIRE.h, ph, { n: 6, seed: 4, cols: FIRE.slice(2) });
}

registerCardScene(APOCALYPSE_CARD, (k) => {
  const big = k.image('big');
  const still = k.sprite('bigStill');
  const mids = k.sprite('mids');
  const rf = k.sprite('roofFire');
  const fx = liveAll(embersLive({ x: 330, y: NEAR_Y + 30, w: 140, h: 200, n: 18, wind: 10 }), embersLive({ x: BIG.b[0], y: BIG.b[1], w: 120, h: 220, n: 14, wind: 14 }));
  // (the big one's baked image is drawn at its width; scaled to the width it has where it is)
  const draw = (ctx: Ctx, x: number, y: number, wd: number, rot: number) => {
    const s = wd / BIG.w;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.drawImage(big.img, big.box.x - HERO_C[0], big.box.y - HERO_C[1], big.box.w, big.box.h);
    ctx.restore();
  };
  return {
    loop: LOOP,
    update(dt) {
      fx.update(dt, k.calm);
      still.visible = k.calm;
      mids.visible = k.calm;
      rf.visible = k.calm;
    },
    draw(ctx, t) {
      if (!k.calm) {
        // far streaks and the falling ones further off
        ctx.save();
        ctx.translate(...k.shift(0.7));
        for (const f of FAR) {
          const p = (t / f.period + f.ph) % 1;
          streak(ctx, f, p, life(p));
        }
        ctx.restore();
        ctx.save();
        ctx.translate(...k.shift(0.6));
        for (const f of MID) {
          const p = (t / f.period + f.ph) % 1;
          const a = life(p);
          if (a > 0) small(ctx, f, p, (t / 0.5) % 1, a);
          // (its landing: a flash in the city as it comes down, fading)
          const fl = p < 0.2 ? Math.min(1, p / 0.02) * (1 - p / 0.2) ** 2 : 0;
          if (fl > 0) glowFast(ctx, f.b[0], f.b[1], f.w * 2.5, '#ffb050', 0.6 * fl);
        }
        ctx.restore();
        // the burning roof
        ctx.save();
        ctx.translate(...k.shift(0.4));
        roofFire(ctx, (t / 1.6) % 1);
        ctx.restore();
        // the big one: one every 4 s down the same path (twice a loop), each landing in a blooming fireball
        ctx.save();
        ctx.translate(...k.shift(0.2));
        const p = (t / BIG.period + REST) % 1;
        {
          const a = life(p);
          if (a > 0) {
            const q = at(BIG, p);
            ctx.globalAlpha = a;
            fireOf(ctx, q.x, q.y, q.w, q.ang, (t / 0.7) % 1, a);
            ctx.globalAlpha = a;
            // (it tumbles as it falls)
            draw(ctx, q.x, q.y, q.w, Math.sin(p * Math.PI * 2) * 0.12);
            ctx.globalAlpha = 1;
            lick(ctx, q.x, q.y, q.w, q.ang, (t / 0.7) % 1, a);
            heat(ctx, q.x, q.y, q.w, q.ang, a);
          }
        }
        ctx.restore();
        // the big one's landing: a fireball blooming behind the roofs on the left and fading over a second
        // (it lands as p comes round to 0: the bloom swells fast and fades while the next one is still off the top)
        const bloom = p < 0.3 ? Math.sin(Math.min(1, p / 0.05) * Math.PI * 0.5) * (1 - p / 0.3) ** 1.5 : 0;
        ctx.save();
        ctx.translate(...k.shift(0.75));
        glowFast(ctx, BIG.b[0], BIG.b[1] - 20, 150 * (0.6 + bloom * 0.6), '#ff6a1a', 0.12 + bloom * 0.5);
        glowFast(ctx, BIG.b[0], BIG.b[1] - 10, 60 * (0.6 + bloom * 0.8), '#fff0c0', bloom * 0.7);
        // the city's fires burning
        burns(ctx, (t / 1.6) % 1);
        for (const [i, b] of BURNS.entries()) glowFast(ctx, b.x, b.y, b.r * 1.8, '#ff7a2a', 0.15 + Math.sin(t * w(7 + i * 3)) * 0.06);
        ctx.restore();
      }
      fx.draw(ctx, t);
    },
  };
});
