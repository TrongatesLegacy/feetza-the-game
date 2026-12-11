// Dev: the kit's test sheet (the card loop paints it: npm run cardloop -- sheet:kit): each of the world kit's pieces in
// a panel of its own, a still and frames across a loop: the skies and lands (src/art/scene/world.ts), the flyers
// (flyers.ts), char and crumble (burn.ts), the distant crowd (crowd.ts).

import { type Ctx, makeCanvas, rng } from './art/util';
import { crowdLive, crowdRows } from './art/scene/crowd';
import { burnSweep, charOf, crumbler } from './art/scene/burn';
import { STANCES, drawFigure } from './art/style/figure';
import { type FlyerSpec, type GlidePath, flyer, flyersLive, glideAt } from './art/scene/flyers';
import { gust, gustTravel } from './art/scene/wind';
import { type HeroLight, drawHeroFoot, heroFoot } from './art/scene/heroFoot';
import { type Ground, type LandOpts, type SkyKind, farFires, farRidges, land, scatterFires, skyLight, wideSky } from './art/scene/world';

/** A panel's size (card units: a full card is 560 × 600). */
const PW = 280;
const PH = 300;

interface Panel {
  label: string;
  /** Painted once. */
  still(ctx: Ctx): void;
  /** Drawn over the still each frame (t in seconds). */
  live?(ctx: Ctx, t: number): void;
}

/** A world panel: a sky of `kind` over a land of `land` (and ridges). */
function worldPanel(kind: SkyKind, lk: LandOpts['kind'], ridges: 'hills' | 'peaks' | null, seed: number): Panel {
  const box = { x: 0, y: 0, w: PW, h: PH };
  const horizon = 150;
  const g: Ground = { horizon, vx: PW / 2, foot: PH, w: PW };
  const sk = { horizon, kind };
  const lt = skyLight(box, sk);
  const fires = lk === 'scorched' ? scatterFires(rng(seed + 9), 9, 2.5, 24) : [];
  return {
    label: `${kind} sky · ${lk}${ridges ? ` · ${ridges}` : ''}`,
    still(ctx) {
      const r = rng(seed);
      wideSky(ctx, r, box, sk);
      if (ridges) farRidges(ctx, r, 0, PW, { horizon, kind: ridges, n: 3, h: 34, air: lt.air, light: [lt.x, lt.y], lightCol: lt.col });
      land(ctx, r, box, g, { kind: lk, air: lt.air, light: [lt.x, lt.y], lightCol: lt.col });
      if (fires.length) farFires(ctx, g, fires, 0, { air: lt.air });
    },
    live: fires.length ? (ctx, t) => farFires(ctx, g, fires, (t / 4) % 1, { air: lt.air, smoke: 0 }) : undefined,
  };
}

/** Flyers: a beat strip at a large scale (each phase of the wingbeat), and a sky with three on their paths. */
function flyerBeats(): Panel {
  return {
    label: 'flyer: a wingbeat (8 phases), a bird, breath',
    still(ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, PH);
      g.addColorStop(0, '#3a0c10');
      g.addColorStop(1, '#d8501a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, PW, PH);
      for (let i = 0; i < 8; i++) flyer(ctx, 70 + (i % 2) * 140, 40 + Math.floor(i / 2) * 58, 0.9, i / 8, { rimCol: '#ffb050', rim: 0.8 });
    },
    live(ctx, t) {
      flyer(ctx, 140, 270, 0.7, (t * 1.5) % 1, { face: -1, rimCol: '#ffb050', breath: 1, breathPh: (t / 1.2) % 1 });
      flyer(ctx, 230, 268, 0.8, (t * 2) % 1, { kind: 'bird', rimCol: '#ffb050' });
    },
  };
}

function flyerSky(): Panel {
  const box = { x: 0, y: 0, w: PW, h: PH };
  const horizon = 190;
  const g: Ground = { horizon, vx: PW / 2, foot: PH, w: PW };
  const sk = { horizon, kind: 'burning' as SkyKind };
  const lt = skyLight(box, sk);
  const flyers: FlyerSpec[] = [
    { path: { kind: 'orbit', x: 150, y: 110, rx: 110, ry: 26, s: 0.42, depth: 0.4 }, beats: 6, air: lt.air, depth: 0.35, rimCol: '#ffa040', breath: [[0.05, 0.3]] },
    { path: { kind: 'orbit', x: 90, y: 150, rx: 70, ry: 10, s: 0.22, phase: 0.5, ccw: true }, beats: 8, air: lt.air, depth: 0.7, rimCol: '#ffa040', breath: [[0.55, 0.75]] },
    { path: { kind: 'pass', x: -40, y: 70, x1: PW + 40, y1: 90, s: 0.3, ry: 6 }, beats: 7, air: lt.air, depth: 0.5, rimCol: '#ffa040' },
  ];
  const live = flyersLive({ flyers, loop: 4 });
  return {
    label: 'flyers on their paths (orbit, pass), breathing',
    still(ctx) {
      const r = rng(21);
      wideSky(ctx, r, box, { ...sk, rows: 4, clouds: 0.7 });
      land(ctx, r, box, g, { kind: 'scorched', air: lt.air, light: [lt.x, lt.y], lightCol: lt.col });
    },
    live: (ctx, t) => live.draw(ctx, t),
  };
}

/** Char and crumble on a roster foot: the scorch sweeping across it (k = t / 4), and its char crumbling to dust. */
function burnPanel(): Panel {
  const [foot, fx] = makeCanvas(240, 420);
  drawFigure(fx, 'bob', STANCES.rest, 120, 400, 200, { leg: 160 });
  const ch = charOf(foot, { seed: 3 });
  const crumble = crumbler(ch.char, { from: [-0.4, -1], wind: [260, -120], seed: 4 });
  const bg = (ctx: Ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, PH);
    g.addColorStop(0, '#2a0c0a');
    g.addColorStop(1, '#6a2410');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PW, PH);
  };
  const L = { x: 10, y: 60, w: 120, h: 210 };
  const R = { x: 150, y: 60, w: 120, h: 210 };
  return {
    label: 'burn: char sweeping (k = t/4), crumbling',
    still(ctx) {
      bg(ctx);
      burnSweep(ctx, foot, ch, L, 0.5);
      crumble.draw(ctx, R, 0.35);
    },
    live(ctx, t) {
      bg(ctx);
      const k = (t / 4) % 1;
      burnSweep(ctx, foot, ch, L, Math.min(1, k * 1.3), { glow: 0.7 + 0.3 * Math.sin(t * 9) });
      crumble.draw(ctx, R, k);
    },
  };
}

/** A distant crowd: an army of roster feet in rows on scorched ground, marching. */
function crowdPanel(): Panel {
  const box = { x: 0, y: 0, w: PW, h: PH };
  const horizon = 130;
  const g: Ground = { horizon, vx: PW / 2, foot: PH, w: PW };
  const sk = { horizon, kind: 'smoke' as SkyKind };
  const lt = skyLight(box, sk);
  let rows: ReturnType<typeof crowdRows> = [];
  return {
    label: 'crowd: an army of feet, marching',
    still(ctx) {
      const r = rng(31);
      wideSky(ctx, r, box, { ...sk, rows: 4 });
      land(ctx, r, box, g, { kind: 'scorched', air: lt.air, light: [lt.x, lt.y], lightCol: lt.col, heat: 0.5 });
      rows = crowdRows({ g, ids: ['bob', 'tina', 'harold', 'patty', 'stan', 'boot'], rows: 7, z0: 1.6, z1: 9, u0: -1.6, u1: 1.6, size: 70, air: lt.air, lightX: lt.x, lightCol: '#ffb070' });
      for (const row of rows) ctx.drawImage(row.img, row.x, row.y, row.w, row.h);
    },
    live(ctx, t) {
      // (the still's rows covered by the moving ones: this panel's still is the sky and land, drawn again under them)
      crowdLive(rows, { loop: 4, beats: 4 }).draw(ctx, t);
    },
  };
}

/** Flyers facing the way they travel: two orbits, one each way, the flyer drawn at steps round each, a dot ahead of each
 *  where it will be next (its nose must point at its dot, turns included: edge-on at an orbit's ends). */
function flyerHeading(): Panel {
  const paths: GlidePath[] = [
    { kind: 'orbit', x: 140, y: 120, rx: 100, ry: 40, s: 0.3, depth: 0.4 },
    { kind: 'orbit', x: 140, y: 230, rx: 100, ry: 24, s: 0.24, depth: 0.3, ccw: true },
  ];
  return {
    label: 'flyers heading: each faces its next place (dots)',
    still(ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, PH);
      g.addColorStop(0, '#3a1810');
      g.addColorStop(1, '#a8501a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, PW, PH);
      for (const p of paths)
        for (let i = 0; i < 10; i++) {
          const u = i / 10;
          const a = glideAt(p, u);
          const b = glideAt(p, u + 0.04);
          ctx.fillStyle = '#ffe060';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
          ctx.fill();
          flyer(ctx, a.x, a.y, a.s, 0.2, { face: a.face, bank: a.bank, rimCol: '#ffb050' });
        }
    },
    live(ctx, t) {
      const g = glideAt(paths[0], (t / 4) % 1);
      flyer(ctx, g.x, g.y, g.s * 1.6, (t * 2) % 1, { face: g.face, bank: g.bank, rimCol: '#ffb050', breath: 1, breathPh: (t / 0.8) % 1 });
    },
  };
}

/** A gust across scorched ground: built, peaking and passing over 4 s (k = t / 4), its streaks, dust, ash and flakes,
 *  and a charred foot crumbling on it. */
function gustPanel(): Panel {
  const [foot, fx] = makeCanvas(240, 420);
  drawFigure(fx, 'bob', STANCES.rest, 120, 400, 200, { leg: 160 });
  const ch = charOf(foot, { seed: 3 });
  const crumble = crumbler(ch.char, { from: [-1, -0.4], wind: [300, -80], seed: 4 });
  const box = { x: 0, y: 0, w: PW, h: PH };
  const gu = gust({ box, dir: [1, -0.26], seed: 2 });
  const R = { x: 80, y: 70, w: 120, h: 210 };
  const bg = (ctx: Ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, PH);
    g.addColorStop(0, '#2a0c0a');
    g.addColorStop(1, '#6a2410');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PW, PH);
  };
  return {
    label: 'gust: build, peak, pass (k = t/4), a crumble on it',
    still(ctx) {
      bg(ctx);
      crumble.draw(ctx, R, gustTravel(0.45));
      gu.draw(ctx, 0.45);
    },
    live(ctx, t) {
      bg(ctx);
      const k = (t / 4) % 1;
      crumble.draw(ctx, R, gustTravel(k));
      gu.draw(ctx, k);
    },
  };
}

/** The hero foot beside the roster foot it's made from, in one light (a warm key from the upper left, a cool sky in
 *  the shade, a gold rim from behind on the right). */
function heroPanel(ids: string[], w: number, label: string): Panel {
  const light: HeroLight = {
    key: { dir: [-0.7, -0.5, 0.5], col: '#fff0dc', k: 0.95 },
    ambient: '#7a8ab8',
    ambientK: 0.3,
    bounce: { col: '#6a4a30', k: 0.25 },
    rim: { from: [1, -0.3], col: '#ffc070', k: 0.6 },
  };
  return {
    label,
    still(ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, PH);
      g.addColorStop(0, '#2a3048');
      g.addColorStop(1, '#14161e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, PW, PH);
      const px = Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
      const n = ids.length;
      ids.forEach((id, i) => {
        const x = (PW / n) * (i + 0.5);
        const y = PH - 16;
        const f = heroFoot(id, { pose: STANCES.rest.pose, s: (w / 220) * px, leg: 300, light, sheen: 0.25 });
        drawHeroFoot(ctx, f, STANCES.rest, x, y, w);
      });
    },
  };
}

function rosterVsHero(id: string): Panel {
  const light: HeroLight = {
    key: { dir: [-0.7, -0.5, 0.5], col: '#fff0dc', k: 0.95 },
    ambient: '#7a8ab8',
    ambientK: 0.3,
    bounce: { col: '#6a4a30', k: 0.25 },
    rim: { from: [1, -0.3], col: '#ffc070', k: 0.6 },
  };
  return {
    label: `hero foot: ${id}, the roster's (left) and the hero (right)`,
    still(ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, PH);
      g.addColorStop(0, '#2a3048');
      g.addColorStop(1, '#14161e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, PW, PH);
      const px = Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
      drawFigure(ctx, id, STANCES.rest, 72, PH - 14, 128, { leg: 300 });
      const f = heroFoot(id, { pose: STANCES.rest.pose, s: (128 / 220) * px, leg: 300, light, sheen: 0.25 });
      drawHeroFoot(ctx, f, STANCES.rest, 208, PH - 14, 128);
    },
  };
}

const PANELS: Panel[] = [
  rosterVsHero('patty'),
  rosterVsHero('bob'),
  heroPanel(['harold', 'tina', 'baby'], 84, 'hero feet: harold, tina, baby'),
  worldPanel('burning', 'scorched', 'peaks', 1),
  worldPanel('storm', 'plains', 'hills', 2),
  worldPanel('dusk', 'sea', null, 3),
  worldPanel('smoke', 'scorched', 'hills', 4),
  worldPanel('starry', 'plains', 'peaks', 5),
  flyerBeats(),
  flyerSky(),
  flyerHeading(),
  burnPanel(),
  gustPanel(),
  crowdPanel(),
];

const COLS = 3;
const GAP = 8;
const LAB = 16;

/** The sheet at 2× (every panel's still), and the moving panels: each one's frames at `times` in a row (1×). Only the
 *  panels named in `only` (labels' first words), if given. */
export function kitSheet(only?: string[]): { still: HTMLCanvasElement; frames(times: number[]): HTMLCanvasElement; loop: number } {
  const panels = PANELS.filter((p) => !only?.length || only.some((o) => p.label.startsWith(o)));
  const K = 2;
  const stills = panels.map((p) => {
    const [c, x] = makeCanvas(PW * K, PH * K);
    x.scale(K, K);
    p.still(x);
    return c;
  });
  const cols = Math.min(COLS, panels.length);
  const rows = Math.ceil(panels.length / cols);
  const [still, sx] = makeCanvas((cols * (PW + GAP) + GAP) * K, (rows * (PH + LAB + GAP) + GAP) * K);
  sx.scale(K, K);
  sx.fillStyle = '#120a06';
  sx.fillRect(0, 0, still.width, still.height);
  sx.font = '12px system-ui, sans-serif';
  panels.forEach((p, i) => {
    const px = GAP + (i % cols) * (PW + GAP);
    const py = GAP + Math.floor(i / cols) * (PH + LAB + GAP);
    sx.fillStyle = '#d8c8b0';
    sx.fillText(p.label, px, py + 12);
    sx.drawImage(stills[i], px, py + LAB, PW, PH);
  });
  const frames = (times: number[]) => {
    const moving = panels.map((p, i) => ({ p, i })).filter(({ p }) => p.live);
    const [c, x] = makeCanvas(times.length * (PW + GAP) + GAP, Math.max(1, moving.length) * (PH + LAB + GAP) + GAP);
    x.fillStyle = '#120a06';
    x.fillRect(0, 0, c.width, c.height);
    x.font = '12px system-ui, sans-serif';
    moving.forEach(({ p, i }, row) => {
      times.forEach((t, col) => {
        const px = GAP + col * (PW + GAP);
        const py = GAP + row * (PH + LAB + GAP);
        x.fillStyle = '#d8c8b0';
        x.fillText(`${p.label.split(' ')[0]} · ${t.toFixed(2)} s`, px, py + 12);
        x.save();
        x.translate(px, py + LAB);
        x.beginPath();
        x.rect(0, 0, PW, PH);
        x.clip();
        x.drawImage(stills[i], 0, 0, PW, PH);
        p.live!(x, t);
        x.restore();
      });
    });
    return c;
  };
  return { still, frames, loop: 4 };
}
