// Batpeel's Gotham (a nemesis stage, src/game/nemesis.ts): the hero moves that ride along with it, in the core (the
// hero kit, the game clock; their looks are src/game/view/acts/gotham.ts, told through the kit's 'gotham' act beats).
// - Goth-Ham Rooftops and its two arenas are night stages: Batpeel's Signal shows there and Moon Knife's Moonlit
//   counts them (they're in the night list itself, src/data/nightStages.ts).
// - The Dark Kneader (src/content/peels/nemesis.ts): Batpeel's upgraded variant. Night Falls lasts 18 s (Batpeel:
//   12), the dark slows feet 35% (30%), a wing-boomerang flies every 1.6 s (2 s) and splits in two on impact, each
//   half flying at the next foot for ×1.5. Its passive is Batpeel's Utility Belt.
// The rooftop's weather and the comic print come from src/content/live/gotham.ts and the Act 7 layer.

import type { ThrowData as ThrowFx } from '../../effects/actions';
import { Action, Flight, Prop, Target, Unit } from '../../effects';
import { MOVE_N } from '../../data/moveNums';
import type { FootState } from '../foot';
import { PASSIVES, registerMoves, registerPassives, type HeroKit } from '../heroKit';
// (the heroes' own moves and passives first: the Dark Kneader keeps Batpeel's)
import '../heroMoves';

/** A half of a split wing-boomerang in the air: from where it burst to the foot it's after (`t`: its flight, 0…1). */
export interface Half<F = FootState> {
  from: { x: number; y: number };
  f: F;
  t: number;
}

export type GothamBeat<F = FootState> =
  | { beat: 'nightFalls' }
  | { beat: 'wingHit'; f: F }
  | { beat: 'split'; f: F }
  | { beat: 'half'; h: Half<F> }
  | { beat: 'halfGo'; h: Half<F> }
  | { beat: 'halfAt'; h: Half<F> }
  | { beat: 'halfGone'; h: Half<F> }
  | { beat: 'halfBurst'; f: F };

const beat = (k: HeroKit, e: GothamBeat) => k.look.act('gotham', e);

const GOLD = 0xffd23f;

/** A half of a split wing-boomerang, from where it burst to the next foot. */
function half(k: HeroKit, from: { x: number; y: number }, f: FootState, delay: number): void {
  const h: Half = { from: { x: from.x, y: from.y }, f, t: 0 };
  beat(k, { beat: 'half', h });
  k.clock.after(delay, () => {
    beat(k, { beat: 'halfGo', h });
    k.clock.tween({
      targets: h,
      t: 1,
      duration: 320,
      ease: 'Sine.In',
      onUpdate: () => beat(k, { beat: 'halfAt', h }),
      onComplete: () => {
        beat(k, { beat: 'halfGone', h });
        if (!f.alive || !k.host.inWave()) return;
        k.host.hurt(f, MOVE_N.darkFalls.half, { knock: 160 });
        beat(k, { beat: 'halfBurst', f });
      },
    });
  });
}

registerMoves({
  darkFalls: (k) => {
    let dark: ReturnType<HeroKit['overlay']> | null = null;
    let throwT = 0;
    k.transform({
      label: 'NIGHT FALLS',
      sec: MOVE_N.darkFalls.sec,
      color: GOLD,
      sfx: 'sfx_hero_darkfalls',
      start: () => {
        dark = k.overlay({ kind: 'dark', alpha: 0.88, spot: 260, color: 0x020309 }, 500);
        beat(k, { beat: 'nightFalls' });
      },
      tick: (dt) => {
        const p = k.host.peelPos();
        const N = MOVE_N.darkFalls;
        for (const f of k.host.live()) if (Math.hypot(f.cx - p.x, f.cy - p.y) > 260) k.slow(f, N.slow, 0.15);
        throwT += dt;
        if (throwT < N.every) return;
        throwT = 0;
        const pick = k.random(1);
        if (!pick.length) return;
        const wing: ThrowFx = Action.Throw(Prop.Wingrang, Flight.Boomerang(Unit.Mult(N.back)), Unit.Mult(N.out), Target.Random(Unit.Count(1)));
        let split = false;
        k.host.throwAt(wing, pick, GOLD, (f, x) => {
          k.host.hurt(f, x, { knock: 200 });
          beat(k, { beat: 'wingHit', f });
          for (const o of k.host.live()) if (o !== f && Math.hypot(o.cx - f.cx, o.cy - f.cy) < 140) k.host.hurt(o, 1, { quiet: true });
          // the first impact splits it: two halves fly on to the nearest other feet
          if (split) return;
          split = true;
          const next = k.host
            .live()
            .filter((o) => o !== f)
            .sort((a, b) => Math.hypot(a.cx - f.cx, a.cy - f.cy) - Math.hypot(b.cx - f.cx, b.cy - f.cy))
            .slice(0, 2);
          if (!next.length) return;
          beat(k, { beat: 'split', f });
          next.forEach((o, i) => half(k, { x: f.cx, y: f.cy }, o, i * 60));
        });
      },
      end: () => dark?.end(600),
    });
  },
});

// the Dark Kneader keeps Batpeel's Utility Belt
const belt = PASSIVES['hero:batpeel'];
if (belt) registerPassives({ 'hero:darkkneader': belt });
