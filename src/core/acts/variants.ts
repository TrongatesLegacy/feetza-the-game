// Hero variants' moves and passives (the peels are in src/content/peels/variants.ts), in the core (the hero kit, the
// game clock; their looks are src/game/view/acts/variants.ts, told through the kit's 'variants' act beats and its own
// shared moments). A variant keeps its base hero's passive and fires its base move with a twist on top, so the base
// move stays the single source of truth.
// - Kratos, Ghost of Sparta: Spartan Rage, but the rage leaves a fire trail on the table that burns feet
//   (1×/s for 2 s, at most every 0.5 s a foot); three blades from the start; an ember aura all the time.
// - Superpeel Prime: Heat Vision rakes the whole screen top to bottom (×12, 1.5 s stun, burn) over 2 s.
// - Iron Pan Mark Infinity: Suit Up, plus a second repulsor at the next-nearest foot and, as the suit ends, a
//   six-coloured beam that sweeps every lane (×15).
// - Thor, Thunder Unleashed: Thunder God, then 4 s of storm (a ×2 chaining bolt every 0.35 s); Mjölnir every 5 s.
// - Odin Allfather Ascended: Allfather, plus the eye's light stuns every foot 1.5 s and Gungnir strikes 8, not 4.
// - Zeus, King Unbound: Wrath of Olympus, then one colossal bolt through every foot (×8, 2 s stun).
// - Endgame variants: the hero's own move, then a ring of 5 portals strikes the 5 toughest feet (×3 each).
// - Shield of Liberty: 16 ricochets (×3), then a stomp shield on the weakest pizza.
// - Symbiote Pan: Web Ceiling, plus a tendril every 0.7 s that drags the nearest foot below up into the web.
// - Amazon Queen: the lasso ropes the 3 toughest (×3 weak spot for 8 s, a 1.5 s stun, pulled together); Royal
//   Bracers glance off 25% of stomps (Wonder Wedge: 15%).
// (The Kratos nemesis arenas are in the night list itself: src/data/nightStages.ts.)
//
// As it always was: the Amazon Queen's extra glance is drawn on the page's Math.random (rng.page: not the gameplay
// stream).

import { TABLE_Y, W } from '../../config';
import { rng } from '../rng';
import { Action, Flight, Hit, Prop, Target, Unit } from '../../effects';
import type { Mult } from '../../effects/units';
import { MOVE_N, PASSIVE_N } from '../../data/moveNums';
import type { FootState } from '../foot';
import { MOVES, PASSIVES, registerMoves, registerPassives, type HeroKit, type MoveCtx, type Passive } from '../heroKit';
// (the heroes' and gods' own moves and passives first: each variant keeps its base's)
import '../heroMoves';

/** A move's own pictures are keyed on this (one per firing). */
export interface Fired {
  readonly id: 'fired';
}
const fired = (): Fired => ({ id: 'fired' });

/** Kratos's fire trail: a patch of fire on the table, burning out. */
export interface Flame {
  x: number;
  y: number;
  t: number;
}

/** A tendril reaching for a foot (`u`: its reach, 0…1); an Endgame portal; a falling Gungnir; a lassoed foot's ring. */
export interface Tendril<F = FootState> {
  f: F;
  u: number;
}
export interface Portal {
  x: number;
  y: number;
  i: number;
}
export interface Spear {
  x: number;
  y: number;
}
export interface Roped<F = FootState> {
  t: F;
  tt: number;
}

export type VariantsBeat<F = FootState> =
  | { beat: 'sfx'; key: string; volume: number; throttle?: number }
  | { beat: 'ghostSparta'; s: Fired }
  | { beat: 'flameDrop' }
  | { beat: 'flames'; s: Fired; flames: readonly Flame[]; now: number }
  | { beat: 'flamesOut'; s: Fired }
  | { beat: 'ember'; p: { x: number; y: number }; now: number }
  | { beat: 'emberHide' }
  | { beat: 'portal'; o: Portal }
  | { beat: 'portalBeam'; o: Portal; f: F }
  | { beat: 'portalBurst'; f: F }
  | { beat: 'portalClose'; o: Portal }
  | { beat: 'primeStart'; s: Fired; p: { x: number; y: number } }
  | { beat: 'primeEyes'; s: Fired; p: { x: number; y: number } }
  | { beat: 'primeBeam'; s: Fired; ex: number; ey: number; fx: number; fy: number }
  | { beat: 'primeHit'; f: F }
  | { beat: 'primeScorch'; x: number; y: number }
  | { beat: 'primeShake' }
  | { beat: 'primeEnd'; s: Fired }
  | { beat: 'repulsor'; p: { x: number; y: number }; f: F }
  | { beat: 'infinity'; s: Fired }
  | { beat: 'infinityAt'; s: Fired; x: number }
  | { beat: 'infinityHit'; f: F }
  | { beat: 'infinityShake' }
  | { beat: 'infinityEnd'; s: Fired }
  | { beat: 'glint'; f: F }
  | { beat: 'gungnir'; sp: Spear }
  | { beat: 'gungnirAt'; sp: Spear }
  | { beat: 'gungnirGone'; sp: Spear }
  | { beat: 'tendril'; o: Tendril<F> }
  | { beat: 'tendrilAt'; o: Tendril<F> }
  | { beat: 'tendrilGone'; o: Tendril<F> }
  | { beat: 'webbed'; f: F }
  | { beat: 'roped'; r: Roped<F> }
  | { beat: 'ropedAt'; r: Roped<F> }
  | { beat: 'ropedEnd'; r: Roped<F> };

const beat = (k: HeroKit, e: VariantsBeat) => k.look.act('variants', e);
const sfx = (k: HeroKit, key: string, volume: number, throttle?: number) => beat(k, { beat: 'sfx', key, volume, throttle });

/** Something that ticks for `sec` seconds then cleans up (stops with the wave). */
function timed(k: HeroKit, sec: number, tick: (dt: number, t: number) => void, stop: () => void = () => {}): void {
  let t = 0;
  let done = false;
  k.effect({
    update: (dt) => {
      if (done) return false;
      t += dt;
      tick(dt, t);
      if (t >= sec) {
        done = true;
        stop();
        return false;
      }
      return true;
    },
    stop: () => {
      if (done) return;
      done = true;
      stop();
    },
  });
}

/** A variant fires its base move, then its own twist. */
function withBase(base: string, twist: (k: HeroKit, ctx: MoveCtx) => void): (k: HeroKit, ctx: MoveCtx) => void {
  return (k, ctx) => {
    MOVES[base]?.(k, ctx);
    twist(k, ctx);
  };
}

/** A variant keeps its base's passive, with some hooks changed or added on top. */
function passiveFrom(base: string, extra: Partial<Passive> = {}): Passive {
  const p = PASSIVES[base] ?? {};
  const out: Passive = { ...p, ...extra };
  // hooks both sides define run one after the other
  for (const key of ['tick', 'waveStart', 'waveClear', 'hit', 'kill', 'lost', 'blocked'] as const) {
    const a = p[key] as ((...args: unknown[]) => void) | undefined;
    const b = extra[key] as ((...args: unknown[]) => void) | undefined;
    if (a && b) (out as Record<string, unknown>)[key] = (...args: unknown[]) => (a(...args), b(...args));
  }
  return out;
}

// ——— Kratos, Ghost of Sparta ———

registerMoves({
  ghostSparta: withBase('spartaaa', (k) => {
    const s = fired();
    beat(k, { beat: 'ghostSparta', s });
    const flames: Flame[] = [];
    const last = new WeakMap<FootState, number>();
    let lay = 0;
    let at = k.host.peelPos();
    timed(
      k,
      MOVE_N.spartaaa.sec,
      (dt) => {
        const raging = k.running?.label === 'ENRAGED';
        const p = k.host.peelPos();
        // the rage drops a patch of fire wherever the peel has moved
        lay -= dt;
        if (raging && lay <= 0 && Math.hypot(p.x - at.x, p.y - at.y) > 46) {
          lay = 0.05;
          at = p;
          flames.push({ x: p.x, y: p.y, t: 2.4 });
          beat(k, { beat: 'flameDrop' });
        }
        for (const f of flames) f.t -= dt;
        while (flames.length && flames[0].t <= 0) flames.shift();
        beat(k, { beat: 'flames', s, flames, now: k.host.now() });
        if (!k.host.inWave()) return;
        const now = k.host.now();
        for (const f of k.host.live()) {
          if (now - (last.get(f) ?? -9) < 0.5) continue;
          if (!flames.some((fl) => Math.abs(f.cx - fl.x) < 60 && Math.abs(f.cy - fl.y) < 70)) continue;
          last.set(f, now);
          k.burn(f, MOVE_N.ghostSparta.trail, MOVE_N.ghostSparta.trailSec);
          k.host.hurt(f, 0.3, { quiet: true });
        }
      },
      () => beat(k, { beat: 'flamesOut', s }),
    );
  }),
});

// (passiveFrom runs the Kratos Peel's own hooks first: the blades, one more each new act)
registerPassives({
  'hero:ghostofsparta': passiveFrom('hero:kratos', {
    // three blades from the start
    waveStart: (k) => void (k.st.blades = Math.max(PASSIVE_N.ghostofsparta.blades, Number(k.st.blades ?? 1))),
    // the ember aura: a soft fire glow round the peel and embers drifting off it, all the time
    tick: (k) => beat(k, { beat: 'ember', p: k.host.peelPos(), now: k.host.now() }),
    waveClear: (k) => beat(k, { beat: 'emberHide' }),
  }),
});

// ——— shared: the Endgame portals ———

/** A ring of golden portals opens over the table and each sends a strike at one of the 5 toughest feet (×3). */
function portals(k: HeroKit): void {
  if (!k.host.inWave()) return;
  sfx(k, 'sfx_hero_endgame', 0.9);
  k.look.quip(W / 2, 230, 'ASSEMBLE!', '#ffd23f', 64);
  const N = MOVE_N.endgame;
  const targets = k.toughest(N.feet);
  for (let i = 0; i < N.feet; i++) {
    const o: Portal = { x: 260 + i * 350, y: 200 + (i % 2) * 70, i };
    beat(k, { beat: 'portal', o });
    k.clock.after(420 + i * 110, () => {
      const f = targets[i];
      if (f?.alive && k.host.inWave()) {
        beat(k, { beat: 'portalBeam', o, f });
        k.host.hurt(f, N.hit, { knock: 300 });
        beat(k, { beat: 'portalBurst', f });
      }
      beat(k, { beat: 'portalClose', o });
    });
  }
}

registerMoves({
  // ——— Superpeel Prime: Heat Vision rakes the whole screen ———
  heatVisionPrime: (k) => {
    const s = fired();
    beat(k, { beat: 'primeStart', s, p: k.host.peelPos() });
    k.look.flash(0xff3a2a, 200);
    const hit = new Set<FootState>();
    timed(
      k,
      2.6,
      (_dt, t) => {
        const p = k.host.peelPos();
        beat(k, { beat: 'primeEyes', s, p });
        if (t < 0.5) return;
        // the beams' aim rakes left and right as it falls from the top of the screen to the table
        const u = Math.min(1, (t - 0.5) / 2);
        const ty = 80 + (TABLE_Y - 80) * u;
        const sx = W / 2 + Math.sin(u * Math.PI * 3.5) * (W / 2 + 80);
        for (const side of [-1, 1]) {
          const ex = p.x + side * 14;
          const ey = p.y - 12;
          const dx = sx + side * 60 - ex;
          const dy = ty - ey;
          const len = Math.hypot(dx, dy) || 1;
          const fx = ex + (dx / len) * 2600;
          const fy = ey + (dy / len) * 2600;
          beat(k, { beat: 'primeBeam', s, ex, ey, fx, fy });
          for (const f of k.feetOnLine(ex, ey, fx, fy, 50)) {
            if (hit.has(f)) continue;
            hit.add(f);
            k.host.hurt(f, MOVE_N.heatVisionPrime.hit, { knock: 320 });
            if (f.alive) {
              k.stun(f, MOVE_N.heatVisionPrime.stun);
              k.burn(f, 1, 3);
            }
            beat(k, { beat: 'primeHit', f });
          }
          beat(k, { beat: 'primeScorch', x: sx + side * 60, y: ty });
        }
        beat(k, { beat: 'primeShake' });
      },
      () => beat(k, { beat: 'primeEnd', s }),
    );
  },

  // ——— Iron Pan Mark Infinity: twin repulsors, then the Infinity Beam sweeps every lane ———
  suitUpInfinity: withBase('suitUp', (k) => {
    sfx(k, 'sfx_hero_infinity', 0.7);
    let fire = 0.35;
    timed(
      k,
      MOVE_N.suitUp.sec,
      (dt) => {
        fire += dt;
        if (fire < MOVE_N.suitUp.every || k.running?.label !== 'SUIT UP') return;
        fire = 0;
        // the second repulsor: the next-nearest foot
        const p = k.host.peelPos();
        const f = [...k.host.live()].sort((a, b) => Math.hypot(a.cx - p.x, a.cy - p.y) - Math.hypot(b.cx - p.x, b.cy - p.y))[1];
        if (!f) return;
        beat(k, { beat: 'repulsor', p, f });
        k.host.hurt(f, MOVE_N.suitUpInfinity.second, { knock: 300 });
      },
      () => {
        if (!k.host.inWave() || k.closing) return;
        // the Infinity Beam: six colours, sweeping across every lane once
        const s = fired();
        beat(k, { beat: 'infinity', s });
        const hit = new Set<FootState>();
        const o = { u: 0 };
        k.clock.tween({
          targets: o,
          u: 1,
          delay: 500,
          duration: 1300,
          ease: 'Sine.InOut',
          onUpdate: () => {
            const x = 80 + (W - 160) * o.u;
            beat(k, { beat: 'infinityAt', s, x });
            if (!k.host.inWave()) return;
            for (const f of k.host.live()) {
              if (hit.has(f) || Math.abs(f.cx - x) > 90) continue;
              hit.add(f);
              k.host.hurt(f, MOVE_N.suitUpInfinity.sweep, { knock: 900 });
              beat(k, { beat: 'infinityHit', f });
            }
            beat(k, { beat: 'infinityShake' });
          },
          onComplete: () => beat(k, { beat: 'infinityEnd', s }),
        });
      },
    );
  }),

  // ——— Thor, Thunder Unleashed: the storm stays ———
  thunderUnleashed: withBase('thunderGod', (k) => {
    sfx(k, 'sfx_hero_unleashed', 0.9);
    const N = MOVE_N.thunderUnleashed;
    let next = 0;
    timed(k, N.lead + N.stays, (dt, t) => {
      if (t < N.lead) return;
      next -= dt;
      if (next > 0) return;
      next = N.every;
      const f = k.random(1)[0];
      if (!f) return;
      k.look.strike(f.cx, f.cy, 0xffe680);
      k.host.hurt(f, N.bolt, { knock: 200 });
      k.host.runFx([Action.Chain(Unit.Mult(1), Unit.Count(2), Target.Struck)], { foot: f, x: f.cx, y: f.cy }, 0xffe680);
      sfx(k, 'sfx_hero_thunder', 0.35, 160);
    });
  }),

  // ——— Odin Allfather Ascended: the eye's light stuns, and Gungnir strikes four more ———
  allfatherAscended: withBase('allfather', (k) => {
    sfx(k, 'sfx_hero_ascended', 0.9);
    k.clock.after(500, () => {
      if (!k.host.inWave()) return;
      k.look.flash(0xffe680, 260);
      for (const f of k.host.live()) {
        k.stun(f, MOVE_N.allfatherAscended.stun);
        beat(k, { beat: 'glint', f });
      }
    });
    k.clock.after(2500, () => {
      if (!k.host.inWave()) return;
      // (the base move's spears take the first; these the rest)
      for (const [i, f] of k.toughest(MOVE_N.allfatherAscended.most).slice(MOVE_N.allfather.feet).entries()) {
        k.clock.after(i * 160, () => {
          if (!f.alive) return;
          const sp: Spear = { x: f.cx, y: -200 };
          beat(k, { beat: 'gungnir', sp });
          k.clock.tween({
            targets: sp,
            y: f.cy - 40,
            duration: 160,
            ease: 'Quad.In',
            onUpdate: () => beat(k, { beat: 'gungnirAt', sp }),
            onComplete: () => {
              k.host.hurt(f, MOVE_N.allfather.hit, { knock: 500 });
              k.look.strike(f.cx, f.cy, 0xffe680);
              k.look.shake(140, 0.008);
              beat(k, { beat: 'gungnirGone', sp });
            },
          });
        });
      }
    });
  }),

  // ——— Zeus, King Unbound: after the storm, one colossal bolt through every foot ———
  wrathUnbound: withBase('wrathOlympus', (k) => {
    k.clock.after(3300, () => {
      if (!k.host.inWave()) return;
      sfx(k, 'sfx_hero_unbound', 1);
      k.look.shout('UNBOUND!', 0xc8a0ff, 120);
      k.look.flash(0xffffff, 300);
      k.look.shake(600, 0.016);
      k.look.rumble(1, 500);
      for (const f of k.host.live()) {
        k.look.strike(f.cx, f.cy, 0xe0c8ff);
        k.host.hurt(f, MOVE_N.wrathUnbound.bolt, { knock: 600 });
        if (f.alive) k.stun(f, MOVE_N.wrathUnbound.stun);
      }
    });
  }),
});

// ——— the comic nemeses' variants ———

registerMoves({
  // Shield of Liberty: 16 ricochets (Captain Pizzeria: 8), and the shield lands on the weakest pizza as a stomp shield
  shieldLiberty: (k) => {
    sfx(k, 'sfx_hero_liberty', 0.9);
    const t = k.front(1);
    if (!t.length) return;
    const N = MOVE_N.shieldLiberty;
    // (its first hit, then a ricochet for each bounce after it)
    k.host.throwAt(Action.Throw(Prop.StarShield, Flight.Ricochet(...(Array(N.bounces - 1).fill(Unit.Mult(N.hit)) as [Mult, ...Mult[]])), Unit.Mult(N.hit), Target.Front(Unit.Count(1))), t, 0xffd23f);
    k.clock.after(2600, () => {
      if (!k.host.inWave()) return;
      const p = [...k.host.pizzas()].filter((q) => !q.dead).sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices)[0];
      if (!p) return;
      k.host.runFx([Action.Shield(Unit.Count(1), Target.WeakestPizza)], { x: p.x, y: p.surfaceY }, 0xffd23f);
      k.look.quip(p.x, p.surfaceY - 140, 'LIBERTY!', '#ffd23f', 40);
      sfx(k, 'sfx_hero_liberty', 0.6);
    });
  },

  // Symbiote Pan: Web Ceiling, plus tendrils that drag the feet below up into the web
  webSymbiote: withBase('webCeiling', (k) => {
    const N = MOVE_N.webSymbiote;
    let grab = 0.4;
    const grabbed = new WeakSet<FootState>();
    timed(k, MOVE_N.webCeiling.sec, (dt) => {
      grab -= dt;
      if (grab > 0 || !k.host.inWave()) return;
      grab = N.every;
      // the nearest foot below the web that isn't already stuck
      const p = k.host.peelPos();
      const f = k.host
        .live()
        .filter((o) => o.cy > 300 && !o.brain.webbed && !grabbed.has(o))
        .sort((a, b) => Math.hypot(a.cx - p.x, a.cy - p.y) - Math.hypot(b.cx - p.x, b.cy - p.y))[0];
      if (!f) return;
      grabbed.add(f);
      const o: Tendril = { f, u: 0 };
      beat(k, { beat: 'tendril', o });
      k.clock.tween({
        targets: o,
        u: 1,
        duration: 520,
        onUpdate: () => beat(k, { beat: 'tendrilAt', o }),
        onComplete: () => {
          beat(k, { beat: 'tendrilGone', o });
          if (!f.alive || !k.host.inWave()) return;
          // yanked up into the web and stuck there
          f.knock(320);
          f.brain.webbed = 1;
          k.stun(f, N.held);
          k.host.hurt(f, N.hit, { quiet: true });
          beat(k, { beat: 'webbed', f });
          k.clock.after(N.held * 1000, () => (f.brain.webbed = 0));
        },
      });
    });
  }),

  // Amazon Queen: the lasso ropes the 3 toughest and yanks them together
  lassoQueen: (k) => {
    const N = MOVE_N.lassoQueen;
    const feet = k.toughest(N.feet);
    if (!feet.length) return;
    sfx(k, 'sfx_hero_amazon', 0.9);
    const cx = feet.reduce((s, f) => s + f.cx, 0) / feet.length;
    for (const f of feet) {
      k.host.throwAt(Action.Throw(Prop.Lasso, Flight.Stick(Unit.Seconds(N.sec)), Hit.None, Target.Toughest(Unit.Count(1))), [f], 0xffd23f, (t) => {
        t.brain.lassoed = 1;
        t.brain.lassoStomp = 1;
        k.mark(t, N.mark, N.sec);
        k.stun(t, N.stun);
        if (!t.isBossLike) k.clock.tween({ targets: t, x: t.x + (cx - t.x) * 0.5, duration: 260, ease: 'Quad.Out' });
        k.look.quip(t.x, t.cy - 140, 'ROPED!', '#ffd23f', 36);
        const r: Roped = { t, tt: 0 };
        beat(k, { beat: 'roped', r });
        timed(
          k,
          N.sec,
          (_dt, tt) => {
            r.tt = tt;
            beat(k, { beat: 'ropedAt', r });
          },
          () => {
            beat(k, { beat: 'ropedEnd', r });
            t.brain.lassoed = 0;
          },
        );
      });
    }
  },
});

// ——— Endgame: each Avengers-style hero's own move, then the portals ———
for (const base of ['binaryMode', 'awesomeMix', 'redLedger', 'trickQuiver', 'kinetic', 'timeStone', 'chaosHex', 'giantSize', 'stingSwarm', 'bigGun', 'iAmCrust']) {
  registerMoves({ [`endgame_${base}`]: withBase(base, (k) => void k.clock.after(400, () => portals(k))) });
}
// the Bulk's has no button: the portals open as he hulks out
registerMoves({ endgame_bulkSmash: withBase('bulkSmash', (k) => portals(k)) });

// ——— the variants' passives: their base hero's, with a twist or two ———

const thor = PASSIVES['hero:thor'];
registerPassives({
  'hero:superpeelprime': passiveFrom('hero:superpeel'),
  'hero:ironpaninfinity': passiveFrom('hero:ironpan'),
  // Mjölnir every 5 s (Thor: 7)
  'hero:thorunleashed': {
    ...thor,
    tick: (k, dt) => {
      k.st.mjolnir = Number(k.st.mjolnir ?? 0) + dt;
      const N = PASSIVE_N.thorunleashed;
      if (Number(k.st.mjolnir) < N.every) return;
      k.st.mjolnir = 0;
      const pick = k.toughest(1);
      if (!pick.length) return;
      sfx(k, 'sfx_hero_mjolnir', 0.7, 60);
      k.host.throwAt(Action.Throw(Prop.Hammer, Flight.Boomerang(Unit.Mult(N.back)), Unit.Mult(N.out), Target.Random(Unit.Count(1))), pick, 0xffe680, (f, x) => {
        k.host.hurt(f, x, { knock: 500 });
        k.look.strike(f.cx, f.cy, 0xffe680);
      });
    },
  },
  'hero:odinascended': passiveFrom('hero:odin'),
  'hero:shieldofliberty': passiveFrom('hero:captainpizzeria'),
  'hero:symbiotepan': passiveFrom('hero:spiderpan'),
  // Royal Bracers: 25% of stomps glance off (Wonder Wedge: 15%); a roped foot's stomp is still cancelled
  'hero:amazonqueen': {
    ...PASSIVES['hero:wonderwedge'],
    stomp: (k, f, p) => {
      if (PASSIVES['hero:wonderwedge']?.stomp?.(k, f, p)) return true;
      // (the Bracers' own glance has been rolled: this is the rest of the extra share)
      if (f.isBossLike || rng.page() >= PASSIVE_N.amazonqueen.extra / (1 - PASSIVE_N.wonderwedge.glance)) return false;
      k.look.quip(f.x, f.cy - 120, 'PING!', '#ffe680', 38);
      sfx(k, 'sfx_hero_ping', 0.7, 60);
      f.knock(600);
      return true;
    },
  },
  'hero:zeusunbound': passiveFrom('hero:zeus'),
  // the Bulk hulks out on his own (once a wave): his Endgame move opens the portals as he does (endgame_bulkSmash)
  'hero:incrediblebulkendgame': passiveFrom('hero:incrediblebulk'),
});
for (const id of ['captainmarvellous', 'starlard', 'blackwindow', 'hawkeyetalian', 'blackpanther', 'strangeloaf', 'scarletpitch', 'antpan', 'wasabiwasp', 'rocketrucola', 'iamcrust']) {
  registerPassives({ [`hero:${id}endgame`]: passiveFrom(`hero:${id}`) });
}
