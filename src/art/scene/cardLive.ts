// Small live effects for a scene's `top` layer (a topping card's live code: src/game/cardArt.ts CardHooks; any live
// layer drawing on a 2D canvas): twinkles popping round something gilded, motes drifting in a beam, embers rising off
// a fire, things falling and turning (coins, petals). Each is an object with update(dt) and draw(ctx, t) in the
// scene's units; the scene's live code calls them from its own hooks. Cosmetic randomness only (crand).

import { crand } from '../../systems/cosmeticRandom';
import type { Box } from './kit';
import { glowAt } from './kit';
import { twinkle } from './treasure';
import { rgba } from '../util';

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
  return {
    update(dt) {
      for (const p of ps) {
        p.y += (o.down ? 1 : -1) * p.v * dt;
        if (p.y < b.y) p.y += b.h;
        if (p.y > b.y + b.h) p.y -= b.h;
      }
    },
    draw(ctx, t) {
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
  return {
    update(dt) {
      for (const p of ps) {
        p.y -= p.v * dt;
        p.x += ((o.wind ?? 0) + Math.sin(p.age * 3 + p.ph) * 10) * dt;
        p.age += dt;
        if (p.y < o.y - o.h) Object.assign(p, fresh());
      }
    },
    draw(ctx, t) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        const f = Math.max(0, 1 - (o.y - p.y) / o.h);
        const fl = 0.7 + Math.sin(t * 9 + p.ph) * 0.3;
        glowAt(ctx, p.x, p.y, p.s * 4, o.col ?? '#ff9a2a', 0.35 * f * fl);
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
  return {
    update(dt) {
      for (const p of ps) {
        p.y += p.v * dt;
        p.spin += p.sv * dt;
        if (p.y > b.y + b.h) Object.assign(p, fresh());
      }
    },
    draw(ctx, t) {
      const fade = (o.fade ?? 0.15) * b.h;
      for (const p of ps) {
        const a = Math.min(1, (p.y - b.y) / fade, (b.y + b.h - p.y) / fade);
        if (a <= 0) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x + Math.sin(t * 1.3 + p.sway) * 5, p.y);
        o.draw(ctx, p.s, p.spin);
        ctx.restore();
      }
    },
  };
}
