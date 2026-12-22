// An Epic's or a Legendary's live code (CardHooks.loop) must wrap without a jump: the frame at the loop's end is the
// frame at its start, nothing teleports, vanishes, pops in or flashes on in one frame there, and it's the same a loop
// later. The loop audit checks it (`npm run cardloop -- <id>`, `npm run cardloop -- sheet:loops --once`: either exits 1
// on a jump). The usual causes: a rate that isn't whole turns a loop (loopRate and loopTurns give one; never loopRate
// times TAU again), a stepped count (Math.floor(t * n)) whose step falls on the loop point (start it a little on), a
// random draw not seeded the same each loop, and an impact that lands on the loop point by design (a stomp, a step's
// plant: run the live clock a little on, `time + offset`, so the wrap falls between them, as Godspeed and Phoenix Pact
// do). Mending one, keep the still: stillMatched below.
//
// Small live effects for a scene's `top` layer (a topping card's live code: src/game/cardArt.ts CardHooks; any live
// layer drawing on a 2D canvas): twinkles popping round something gilded, motes drifting in a beam, embers rising off
// a fire, things falling and turning (coins, petals), motes drawn in to a point (a whirl's pull). Each is an object with update(dt) and draw(ctx, t) in the
// scene's units; the scene's live code calls them from its own hooks. Cosmetic randomness only (crand).
// Their wobble and flicker run on their own clock (the time their update has been given), never the card's loop time:
// that wraps to 0 at the loop point, and a sway read from it jumps there.

import { crand } from '../../systems/cosmeticRandom';
import type { Box } from './kit';
import { glowFast } from './kit';
import { twinkle } from './treasure';
import { type Ctx, makeCanvas, rgba } from '../util';
import { type FireSheetOpts, fireSheet } from './fx';

type C2 = CanvasRenderingContext2D;

export interface LiveFx {
  /** `calm`: reduced motion asked for fewer particles (the card's k.calm). */
  update(dt: number, calm?: boolean): void;
  draw(ctx: C2, t: number): void;
}

const between = ([a, b]: readonly [number, number]) => a + crand() * (b - a);

/** Several effects as one. */
export const liveAll = (...fx: LiveFx[]): LiveFx => ({
  update: (dt, calm) => fx.forEach((f) => f.update(dt, calm)),
  draw: (ctx, t) => fx.forEach((f) => f.draw(ctx, t)),
});

/** A card's loop of `L` seconds (CardHooks.loop): `rate` (rad/s) moved to the nearest that comes round a whole number
 *  of times in it (at least once), so every sine a card's motion is built from is back where it started at L, and the
 *  loop is seamless. Beats (a lunge, a breath) take periods that divide L. */
export const loopRate = (L: number, rate: number): number => (2 * Math.PI * Math.max(1, Math.round((rate * L) / (2 * Math.PI)))) / L;
/** `x` times a second (Hz, not rad/s: loopRate's rate is already in rad/s, so never multiply it by TAU again), moved to
 *  the nearest that comes round a whole number of times in a loop of `L` s (at least once): a phase
 *  `(t * loopTurns(L, x) + ph) % 1` or a count `Math.floor(t * loopTurns(L, x))` is whole at L; times TAU it's a sine's
 *  rate. */
export const loopTurns = (L: number, x: number): number => Math.max(1, Math.round(x * L)) / L;
/** A phase (radians or turns) at t, running at `rate` (whole turns a loop: loopRate, loopTurns), and the same at the
 *  still's moment `at` as one running at `was` (the rate it ran at when the still was painted, a rate that didn't come
 *  round whole): mending a loop that jumped this way leaves the still's pixels as they were. */
export const stillMatched = (t: number, rate: number, was: number, at: number): number => rate * t + (was - rate) * at;

export interface TwinkleOpts {
  /** Where they pop: an ellipse round (x, y). */
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Seconds between them (a range). */
  every?: [number, number];
  /** Their arm (a range, scene units). */
  size?: [number, number];
  life?: [number, number];
  col?: string;
  /** Moved with something that moves (a bobbing hat): its offset now. */
  follow?: () => [number, number];
}

/** Twinkles popping round something that glints: four-point stars that swell, turn and fade. */
export function twinkles(o: TwinkleOpts): LiveFx {
  const ps: { x: number; y: number; t: number; life: number; s: number }[] = [];
  let next = 0;
  return {
    update(dt, calm) {
      next -= dt;
      if (next <= 0 && !calm) {
        next = between(o.every ?? [0.2, 0.5]);
        const a = crand() * Math.PI * 2;
        const d = Math.sqrt(crand());
        ps.push({ x: o.x + Math.cos(a) * o.rx * d, y: o.y + Math.sin(a) * o.ry * d, t: 0, life: between(o.life ?? [0.8, 1.4]), s: between(o.size ?? [3, 7]) });
      }
      for (const p of ps) p.t += dt;
      for (let i = ps.length - 1; i >= 0; i--) if (ps[i].t > ps[i].life) ps.splice(i, 1);
    },
    draw(ctx) {
      const [fx, fy] = o.follow?.() ?? [0, 0];
      for (const p of ps) {
        const f = Math.sin((p.t / p.life) * Math.PI);
        twinkle(ctx, p.x + fx, p.y + fy, p.s * f, f, p.t * 1.5, o.col);
      }
    },
  };
}

export interface DriftOpts {
  /** Where they drift (wrapping round inside it). */
  box: Box;
  n: number;
  /** Speed (units a second, a range); up unless `down`. */
  v?: [number, number];
  down?: boolean;
  size?: number;
  col?: string;
  a?: number;
  /** How lit a mote is where it is (0…1: in a beam, near a fire), default everywhere. */
  lit?: (x: number, y: number) => number;
}

/** Dust or ash drifting through the air, lit where the light is (a spotlight's beam, a doorway's spill). */
export function motesLive(o: DriftOpts): LiveFx {
  const b = o.box;
  const ps = Array.from({ length: o.n }, () => ({ x: b.x + crand() * b.w, y: b.y + crand() * b.h, v: between(o.v ?? [4, 12]), ph: crand() * 6 }));
  let clock = 0;
  return {
    update(dt) {
      clock += dt;
      for (const p of ps) {
        p.y += (o.down ? 1 : -1) * p.v * dt;
        if (p.y < b.y) p.y += b.h;
        if (p.y > b.y + b.h) p.y -= b.h;
      }
    },
    draw(ctx) {
      const t = clock;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        const x = p.x + Math.sin(t * 0.7 + p.ph) * 4;
        const l = o.lit ? o.lit(x, p.y) : 1;
        if (l <= 0) continue;
        ctx.fillStyle = rgba(o.col ?? '#fff0c8', (o.a ?? 0.55) * l * (0.6 + Math.sin(t * 2 + p.ph) * 0.4));
        ctx.beginPath();
        ctx.arc(x, p.y, o.size ?? 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

export interface EmberOpts {
  /** Where they rise from: a band `w` wide at (x, y); they fade out `h` above it. */
  x: number;
  y: number;
  w: number;
  h: number;
  n: number;
  col?: string;
  /** Drift sideways (units a second; + right). */
  wind?: number;
}

/** Embers or sparks rising off a fire: hot points with a glow, wobbling up and fading. */
export function embersLive(o: EmberOpts): LiveFx {
  const fresh = () => ({ x: o.x + (crand() - 0.5) * o.w, y: o.y, v: 18 + crand() * 30, ph: crand() * 6, s: 0.8 + crand() * 1.4, age: 0 });
  const ps = Array.from({ length: o.n }, () => {
    const p = fresh();
    p.y -= crand() * o.h;
    return p;
  });
  let clock = 0;
  return {
    update(dt) {
      clock += dt;
      for (const p of ps) {
        p.y -= p.v * dt;
        p.x += ((o.wind ?? 0) + Math.sin(p.age * 3 + p.ph) * 10) * dt;
        p.age += dt;
        if (p.y < o.y - o.h) Object.assign(p, fresh());
      }
    },
    draw(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        const f = Math.max(0, 1 - (o.y - p.y) / o.h);
        const fl = 0.7 + Math.sin(clock * 9 + p.ph) * 0.3;
        glowFast(ctx, p.x, p.y, p.s * 4, o.col ?? '#ff9a2a', 0.35 * f * fl);
        ctx.fillStyle = rgba('#fff2b0', 0.9 * f * fl);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

export interface FallOpts {
  /** Where they fall: from the top of the box to its bottom, then again from the top. */
  box: Box;
  n: number;
  /** Speed (units a second, a range). */
  v?: [number, number];
  /** Size (a range, scene units). */
  size?: [number, number];
  /** Draw one at (0, 0) at its size, turned `spin` (0…2π: a coin flipping shows its edge, a petal turns). */
  draw: (ctx: C2, size: number, spin: number) => void;
  /** Fade in and out at the box's ends (fraction of its height). */
  fade?: number;
}

/** Things falling and turning (a shower of coins, confetti, petals), each drawn by `draw`. */
export function fallingLive(o: FallOpts): LiveFx {
  const b = o.box;
  const fresh = (y = b.y) => ({ x: b.x + crand() * b.w, y, v: between(o.v ?? [40, 80]), s: between(o.size ?? [4, 8]), spin: crand() * 6, sv: 2 + crand() * 5, sway: crand() * 6 });
  const ps = Array.from({ length: o.n }, () => fresh(b.y + crand() * b.h));
  let clock = 0;
  return {
    update(dt) {
      clock += dt;
      for (const p of ps) {
        p.y += p.v * dt;
        p.spin += p.sv * dt;
        if (p.y > b.y + b.h) Object.assign(p, fresh());
      }
    },
    draw(ctx) {
      const fade = (o.fade ?? 0.15) * b.h;
      for (const p of ps) {
        const a = Math.min(1, (p.y - b.y) / fade, (b.y + b.h - p.y) / fade);
        if (a <= 0) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x + Math.sin(clock * 1.3 + p.sway) * 5, p.y);
        o.draw(ctx, p.s, p.spin);
        ctx.restore();
      }
    },
  };
}

export interface SpiralOpts {
  /** The point they're drawn in to, and the ellipse they start on (rx × ry round it). */
  x: number;
  y: number;
  rx: number;
  ry: number;
  n: number;
  /** Seconds a mote takes to fall in (a range). */
  life?: [number, number];
  /** Turns it makes on the way (+ clockwise). */
  turns?: number;
  col?: string;
  size?: number;
}

/** Motes drawn in to a point (a black hole's pull, a whirl's): each spirals in from the rim, speeding up, brightening
 *  and shrinking into the eye, then starts again at the rim. */
export function spiralLive(o: SpiralOpts): LiveFx {
  const fresh = () => ({ a: crand() * Math.PI * 2, life: between(o.life ?? [2, 4]), age: 0 });
  const ps = Array.from({ length: o.n }, () => {
    const p = fresh();
    p.age = crand() * p.life;
    return p;
  });
  // (reduced motion: a third of them)
  let shown = ps;
  return {
    update(dt, calm) {
      shown = calm ? ps.slice(0, Math.ceil(ps.length / 3)) : ps;
      for (const p of ps) {
        p.age += dt;
        if (p.age > p.life) Object.assign(p, fresh());
      }
    },
    draw(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of shown) {
        const t = p.age / p.life;
        // (falling in faster as it nears: the radius shrinks as (1 − t)²)
        const k = (1 - t) ** 2;
        const a = p.a + t * t * (o.turns ?? 1.5) * Math.PI * 2;
        const x = o.x + Math.cos(a) * o.rx * k;
        const y = o.y + Math.sin(a) * o.ry * k;
        const al = Math.min(1, t * 4) * (0.4 + t * 0.6);
        const s = (o.size ?? 1.6) * (0.5 + k * 0.8);
        glowFast(ctx, x, y, s * 3, o.col ?? '#ffc070', 0.3 * al);
        ctx.fillStyle = rgba('#fff4dc', 0.85 * al);
        ctx.beginPath();
        ctx.arc(x, y, s * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

/** A burst of sparks on demand: what sparkBursts returns. */
export interface SparkBursts extends LiveFx {
  /** Throw n sparks from (x, y), within `spread` radians either side of `dir` (default: all round). `rand`: their
   *  randomness (crand by default; a generator seeded the same each loop throws the same sparks every loop). */
  fire(x: number, y: number, n: number, dir?: number, spread?: number, rand?: () => number): void;
}

/** A burst of sparks on demand (a strike, a smack): `fire` throws n out from a point, they fall and fade. The caller
 *  decides when to fire (not under reduced motion: k.calm). */
export function sparkBursts(o: { col?: string; gravity?: number; size?: number } = {}): SparkBursts {
  let ps: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  return {
    fire(x, y, n, dir = 0, spread = Math.PI, rand = crand) {
      for (let i = 0; i < n; i++) {
        const a = dir + (rand() - 0.5) * 2 * spread;
        const s = 50 + rand() * 100;
        ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + rand() * 0.4 });
      }
    },
    update(dt) {
      for (const p of ps) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (o.gravity ?? 150) * dt;
        p.life -= dt;
      }
      if (ps.some((p) => p.life <= 0)) ps = ps.filter((p) => p.life > 0);
    },
    draw(ctx) {
      if (!ps.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        ctx.fillStyle = rgba(o.col ?? '#bff4ff', Math.min(1, p.life * 2));
        ctx.beginPath();
        ctx.arc(p.x, p.y, o.size ?? 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

export interface FireLiveOpts extends FireSheetOpts {
  /** The sheet: from x0 to x1 along y, about h tall (scene units). */
  x0: number;
  x1: number;
  y: number;
  h: number;
  /** Seconds a loop takes (the sheet is periodic: seamless). */
  period?: number;
  /** Drawn at this fraction of the scene's size and stretched up (softer, and cheaper). */
  res?: number;
  /** How strong now (a gust): read every frame. */
  gain?: () => number;
}

/** A live sheet of fire (fx.ts fireSheet) burning along a line: drawn each frame on a small canvas of its own, at
 *  `res` of the scene's size, and laid over in light, so its edges are soft as a still's painted fire is. */
export function fireLive(o: FireLiveOpts): LiveFx {
  const res = o.res ?? 0.5;
  const pad = o.h * 0.25;
  const bx = o.x0 - pad;
  const by = o.y - o.h * 1.6;
  const bw = o.x1 - o.x0 + pad * 2;
  const bh = o.h * 1.6 + pad;
  let cv: [HTMLCanvasElement, C2] | null = null;
  const opts = { ...o };
  return {
    update() {},
    draw(ctx, t) {
      // (made at the scale the scene is drawn at now, times res)
      const k = Math.abs(ctx.getTransform().a) || 1;
      const w = Math.max(8, Math.round(bw * k * res));
      const h = Math.max(8, Math.round(bh * k * res));
      if (!cv || cv[0].width !== w || cv[0].height !== h) cv = makeCanvas(w, h) as [HTMLCanvasElement, C2];
      const [c, g] = cv;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      g.setTransform(w / bw, 0, 0, h / bh, (-bx * w) / bw, (-by * h) / bh);
      opts.a = (o.a ?? 1) * (o.gain?.() ?? 1);
      fireSheet(g, o.x0, o.x1, o.y, o.h, (t / (o.period ?? 4)) % 1, opts);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(c, bx, by, bw, bh);
      ctx.restore();
    },
  };
}

/** A card's fire (fx.ts fireJet, fireRow) laid over a lit scene: drawn on a clear canvas of its own over `box` (scene
 *  units), at `res` of the scale it's drawn at (soft, cheap), then laid over as it is and again in light at `glow`
 *  strength. fireJet adds its billows in light, which straight over a bright scene (lit snow, a lit hob) washes out to
 *  white; on its own canvas it keeps its reds and its shape, and the light pass makes it burn. Use the same one in the
 *  still's sprite and the live draw, so the two match. Each call of the returned function draws one pass (a card's far
 *  fires, then what stands in front of them, then its near fires). */
export function fireOver(box: Box, o: { res?: number; glow?: number } = {}): (ctx: Ctx, draw: (g: Ctx) => void) => void {
  const res = o.res ?? 0.6;
  const glow = o.glow ?? 0.55;
  let cv: [HTMLCanvasElement, Ctx] | null = null;
  return (ctx, draw) => {
    const k = Math.abs(ctx.getTransform().a) || 1;
    const w = Math.max(8, Math.round(box.w * k * res));
    const h = Math.max(8, Math.round(box.h * k * res));
    if (!cv || cv[0].width !== w || cv[0].height !== h) cv = makeCanvas(w, h);
    const [c, g] = cv;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(w / box.w, 0, 0, h / box.h, (-box.x * w) / box.w, (-box.y * h) / box.h);
    draw(g);
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, box.x, box.y, box.w, box.h);
    if (glow > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= glow;
      ctx.drawImage(c, box.x, box.y, box.w, box.h);
    }
    ctx.restore();
  };
}

export interface BeamDustOpts {
  /** The beams: each a polygon (scene units), its strength, and the line it fades along (`a` at the start, nothing at
   *  the end). */
  beams: readonly { pts: readonly (readonly [number, number])[]; a: number; fade: readonly [number, number, number, number] }[];
  /** Tiles the dust drifts a loop (whole numbers, so the loop is seamless): the near layer's and the far layer's,
   *  each [across, down] (default [0, 1] and [1, 0]: settling, and the air carrying it across). */
  drift?: readonly [readonly [number, number], readonly [number, number]];
  /** The dust's tile (scene units; the far layer's is 1.6 times it). */
  tile?: number;
  /** Specks a tile. */
  n?: number;
  col?: string;
  seed?: number;
  /** The fade's steps (bands across the beam; more is smoother). */
  steps?: number;
  /** How much of the fade's line the dust takes to come in at its start (0…1: none where the beam begins, full by
   *  then), so a beam's hard top never lights up. */
  fadeIn?: number;
  /** Where its two tiles are kept: a card's cache slot (cardCache(id).slot()), so they count in its memory and go when
   *  it lets go (made again on the next draw); default its own. */
  slot?: { v: HTMLCanvasElement[] | null };
  /** The tiles' texels a unit (default 2: crisp at twice the card's size). */
  px?: number;
}

/** Dust hanging in a beam of light (a dawn shaft, a spotlight, a window's ray), a function of the loop's phase p (0…1):
 *  two layers of specks and wisps, a near one and a far one (bigger, softer), drifting through each beam a whole
 *  number of tiles a loop and swaying, lit by the beam: as strong as it is, fading as it does. Added in light, drawn
 *  at full resolution, clipped to each beam (no canvas of its own). The beat rides over it; it never stops. */
export function beamDust(o: BeamDustOpts): (ctx: Ctx, p: number) => void {
  const T = o.tile ?? 90;
  const n = o.n ?? 60;
  const col = o.col ?? '#fff0d0';
  const drift = o.drift ?? [
    [0, 1],
    [1, 0],
  ];
  const steps = o.steps ?? 14;
  const fadeIn = Math.max(0.01, o.fadeIn ?? 0.2);
  const slot = o.slot ?? { v: null };
  const px = o.px ?? 2;
  let pats: { c: HTMLCanvasElement; pat: CanvasPattern | null }[] = [];
  const make = (size: number, seed: number, soft: number): HTMLCanvasElement => {
    const [c, g] = makeCanvas(size * px, size * px);
    let s = seed >>> 0;
    const r = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    g.scale(px, px);
    // (drawn at each of its tile's wraps, so the tile has no seam)
    const dot = (x: number, y: number, rad: number, a: number, blur: number) => {
      for (const ox of [-size, 0, size])
        for (const oy of [-size, 0, size]) {
          const cx = x + ox;
          const cy = y + oy;
          if (cx < -rad * 3 || cx > size + rad * 3 || cy < -rad * 3 || cy > size + rad * 3) continue;
          if (blur > 0) {
            const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad * (1 + blur));
            gr.addColorStop(0, rgba(col, a));
            gr.addColorStop(1, rgba(col, 0));
            g.fillStyle = gr;
            g.beginPath();
            g.arc(cx, cy, rad * (1 + blur), 0, Math.PI * 2);
          } else {
            g.fillStyle = rgba(col, a);
            g.beginPath();
            g.arc(cx, cy, rad, 0, Math.PI * 2);
          }
          g.fill();
        }
    };
    // a few wisps: soft, long, lying along the drift
    for (let i = 0; i < 5; i++) dot(r() * size, r() * size, size * (0.08 + r() * 0.1), 0.06 + r() * 0.05, 1);
    // the specks: most tiny, a few bigger and brighter (catching the light)
    const m = Math.round(n * (soft ? 0.6 : 1));
    for (let i = 0; i < m; i++) {
      const big = r() < 0.12;
      dot(r() * size, r() * size, (big ? 0.9 + r() * 0.8 : 0.35 + r() * 0.45) * (1 + soft), (big ? 0.85 : 0.35 + r() * 0.45) * (soft ? 0.7 : 1), soft ? 0.6 : 0.15);
    }
    return c;
  };
  const sizes = [T, T * 1.6];
  // (each beam's box, once)
  const boxes = o.beams.map((b) => {
    const xs = b.pts.map((q) => q[0]);
    const ys = b.pts.map((q) => q[1]);
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    return { x0, y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
  });
  return (ctx, p) => {
    if (!slot.v) slot.v = [make(sizes[0], (o.seed ?? 5) * 7 + 1, 0), make(sizes[1], (o.seed ?? 5) * 7 + 2, 1)];
    const tiles = slot.v;
    if (pats.length !== tiles.length || pats.some((q, i) => q.c !== tiles[i])) pats = tiles.map((c) => ({ c, pat: null }));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    o.beams.forEach((b, bi) => {
      ctx.save();
      ctx.beginPath();
      b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.clip();
      const [x0, y0, x1, y1] = b.fade;
      const { x0: bx0, y0: by0, w: bw, h: bh } = boxes[bi];
      pats.forEach((L, li) => {
        if (!L.pat) L.pat = ctx.createPattern(L.c, 'repeat');
        if (!L.pat) return;
        const [dx, dy] = drift[li];
        const size = sizes[li];
        const sway = Math.sin(Math.PI * 2 * p + li * 2.1) * size * 0.06;
        L.pat.setTransform(new DOMMatrix().translate(dx * p * size + sway, dy * p * size).scale(1 / px));
        ctx.fillStyle = L.pat;
        // (the fade: bands across the line it fades along, each as bright as the beam is there)
        const len = Math.hypot(x1 - x0, y1 - y0) || 1;
        const ux = (x1 - x0) / len;
        const uy = (y1 - y0) / len;
        for (let s = 0; s < steps; s++) {
          const u = (s + 0.5) / steps;
          const a = b.a * (1 - u) * Math.min(1, u / fadeIn) * (li ? 0.8 : 1);
          if (a <= 0.004) continue;
          ctx.save();
          ctx.beginPath();
          // (the band: a strip across the fade line from s/steps to (s+1)/steps, wide enough to cover the beam)
          const big = bw + bh;
          const ax = x0 + ux * len * (s / steps);
          const ay = y0 + uy * len * (s / steps);
          const bx = x0 + ux * len * ((s + 1) / steps);
          const by = y0 + uy * len * ((s + 1) / steps);
          ctx.moveTo(ax - uy * big, ay + ux * big);
          ctx.lineTo(ax + uy * big, ay - ux * big);
          ctx.lineTo(bx + uy * big, by - ux * big);
          ctx.lineTo(bx - uy * big, by + ux * big);
          ctx.closePath();
          ctx.clip();
          ctx.globalAlpha = a;
          ctx.fillRect(bx0, by0, bw, bh);
          ctx.restore();
        }
      });
      ctx.restore();
    });
    ctx.restore();
  };
}
