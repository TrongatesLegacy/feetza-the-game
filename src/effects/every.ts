// Effect.Every: a timer. Every `seconds` of wave (÷ the table's strength: two pies, twice as often) its actions run.
// Everything about it is here: its fields, the clock it keeps on the bus, its words, scale and tags.
//
//   Effect.Every(
//     Unit.Seconds(15),
//     Action.Custom(Custom.Meteor),
//   ).At(Pick.Random(InPlay)).Reset(Reset.Wave)
//
//   Effect.Every(
//     Unit.Seconds(25),
//     Action.Custom(Custom.SirenSong),
//   ).TicksWhile(FeetOn).Only(FeetOn)
//
// The clock runs while the table has the perk (it stands still, keeping its time, while none does). It's due once it
// reaches its time; then it fires when `.Only` holds and `.At` finds a foot (Target.Picked: else it waits, due, for
// the next frame), and starts again from 0. `.TicksWhile`: the clock only runs while it holds. Reset.Wave starts it
// over at every wave's start, Reset.Run only with a new run (it carries over between waves).
//
// A peel's timed ability is one too: the peel runs it on its charged clock (Effect.PeelClock), a topping's proc on
// this one (src/game/peelEffects.ts).

import { actionTags, runActions, type Acts, type ActionData, type Fire } from './actions';
import { describeActs, type Words } from './actionWords';
import { condTags, holdsCond, type CondData } from './cond';
import { GameEvent } from './events';
import { effectKind } from './kind';
import { withField } from './chain';
import type { FootState as Foot } from '../core/foot';
import { chained, Scope } from './trigger';
import { Tag, TriggerKind } from './tags';
import type { Seconds } from './units';
import { rng } from '../core/rng';

export const Reset = { Wave: 'wave', Run: 'run' } as const;
export type ResetId = (typeof Reset)[keyof typeof Reset];

/** Which foot a timed action goes for: a random one, the toughest (most hp), or the front one (the lowest on the
 *  screen: the closest to a pizza, as Target.Front), of those matching. Its actions name it Target.Picked. */
export type PickData = { pick: 'random' | 'toughest' | 'front'; of: CondData };
export const Pick = {
  Random: (of: CondData): PickData => ({ pick: 'random', of }),
  Toughest: (of: CondData): PickData => ({ pick: 'toughest', of }),
  Front: (of: CondData): PickData => ({ pick: 'front', of }),
} as const;

export interface EveryOpts {
  reset?: ResetId;
  tickIf?: CondData;
  fireIf?: CondData;
  at?: PickData;
}

export interface EveryMods {
  /** When its clock starts over (Reset.Run unless it says). */
  Reset(r: ResetId): this;
  /** It fires only while this holds (else it waits, due). */
  Only(c: CondData): this;
  /** Its clock only runs while this holds. */
  TicksWhile(c: CondData): this;
  /** The foot it goes for (its actions' Target.Picked). */
  At(p: PickData): this;
}
const set = withField;
const EVERY_MODS: EveryMods = {
  Reset(r) {
    return set(this, 'reset', r);
  },
  Only(c) {
    return set(this, 'fireIf', c);
  },
  TicksWhile(c) {
    return set(this, 'tickIf', c);
  },
  At(p) {
    return set(this, 'at', p);
  },
};

export interface EveryData extends EveryOpts {
  readonly kind: 'every';
  seconds: Seconds;
  actions: ActionData[];
}

const make = (seconds: Seconds, ...actions: Acts<'picked'>): EveryData & EveryMods => chained({ kind: 'every', seconds, actions: [...actions] } as EveryData, EVERY_MODS);

const sec = (s: number) => `${Number.isInteger(s) ? s : s.toFixed(1)}s`;

export const EveryEffect = effectKind('every', make, {
  apply(e, ctx) {
    const play = ctx.play;
    if (!play) return;
    const key = `every:${play.perk}`;
    const reset = e.reset ?? Reset.Run;
    play.state[key] = 0;
    play.on(GameEvent.WaveStart, () => {
      if (reset === Reset.Wave) play.state[key] = 0;
    });
    play.on(GameEvent.Tick, (ev) => {
      const g = play.grants(Scope.Table, ev)[0];
      if (!g) return;
      const k = g.k();
      const cc = play.cond(ev);
      if (!e.tickIf || holdsCond(e.tickIf, cc)) play.state[key] += ev.dt;
      if (play.state[key] < e.seconds / k) return;
      if (e.fireIf && !holdsCond(e.fireIf, cc)) return;
      let foot: Foot | null = null;
      if (e.at) {
        const at = e.at;
        const pool = play.feet().filter((f) => holdsCond(at.of, cc, f));
        if (!pool.length) return;
        // (Phaser's GetRandom's draw: one Math.random, floored)
        foot = at.pick === 'random' ? pool[Math.floor(rng.play() * pool.length)] : at.pick === 'front' ? pool.sort((p, q) => q.y - p.y)[0] : pool.sort((p, q) => q.hp - p.hp)[0];
      }
      play.state[key] = 0;
      const fire: Fire = { perk: play.perk, ev, foot, pizza: null, get pizzas() { return g.pizzas; }, k: g.k };
      runActions(e.actions, play, fire);
    });
  },
  describe: (e, words: Words = 'card') => `Every ${words === 'pizza' ? `${e.seconds}s` : sec(e.seconds)}: ${describeActs(e.actions, words)}`,
  // (two pies: twice as often; the table's strength already divides the time)
  scale: (e, k) => ({ ...e, seconds: (e.seconds / k) as Seconds }),
  tags: (e) => [Tag.Trigger(TriggerKind.Every), ...condTags(e.fireIf), ...e.actions.flatMap(actionTags)],
});
