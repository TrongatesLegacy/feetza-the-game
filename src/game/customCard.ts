// The one-offs' card words (docs/effects-plan.md, "Pizzas declared like toppings"; docs/core-split-plan.md, stage 4):
// what a pizza's Action.Custom does, in its card's register, from the numbers it declares on the action
// (`Action.Custom(Custom.Meteor, { hit: Unit.Mult(3) })`, the numbers the kit reads: src/core/perkKit.ts) and its
// trigger's (an Every's seconds, a chance, an Nth). pizzaText.ts asks for a trigger whose actions are one-offs: every
// one-off in it must have words here (a one-off that only plays a look, or whose pizza another of its one-offs speaks
// for, says ''), or the pizza writes its own.
//
// A one-off's words may also speak for a per-hit number its pizza declares beside it (`covers`: T-Rex Ribs' shake
// says its +10%, Rainbow Bridge's Bifröst its lane's ×1.4): the generator then doesn't say that number again.

import type { CustomNums } from '../effects/actions';
import type { CondData } from '../effects/cond';
import type { PerHitData } from '../effects/perHit';
import { pickEnh } from '../effects/status';
import type { TriggerData } from '../effects/trigger';
import { Custom, type CustomId } from '../data/perkVocab';

/** What a one-off's words are made from. */
export interface CardCtx {
  /** The numbers on the action, and the side's value of one of them. */
  n: CustomNums;
  v: (key: string) => number;
  /** The strength the side is read at (1, or 1.5 enhanced) and whether it's the enhanced side. */
  k: number;
  enhanced: boolean;
  /** The trigger it's in (its seconds, chance, Nth, condition). */
  t: TriggerData;
  /** Its pizza's per-hit numbers (a one-off that speaks for one reads it here). */
  perHits: readonly PerHitData[];
}

export interface CustomCard {
  /** Its words ('' for nothing to say: its pizza's other words cover it). */
  text: (c: CardCtx) => string;
  /** The per-hit numbers it speaks for. */
  covers?: (e: PerHitData) => boolean;
}

/** A number as the card shows it: whole from 10 up, one decimal below (pizzaText's cardNumber). */
const cn = (n: number): number => {
  const e = 1e-9 * Math.sign(n);
  return Math.abs(n) >= 10 ? Math.round(n + e) : Math.round((n + e) * 10) / 10;
};
const pc = (x: number) => `${cn(x * 100)}%`;
const s1 = (n: number, one: string, many: string) => (n === 1 ? one : many);
const ord = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
/** An Every's seconds at the side's strength (copies and enhancing make it come round sooner). */
const every = (c: CardCtx) => cn(((c.t as TriggerData & { seconds?: number }).seconds ?? 0) / c.k);
/** A per-hit number of the pizza's (its first, by stat), at the side's strength. */
const hitPer = (c: CardCtx, pred: (e: PerHitData) => boolean): number => {
  const e = c.perHits.find(pred);
  return e && e.grow.g !== 'by' ? e.grow.per * c.k : 0;
};
const onFlag = (id: string) => (e: PerHitData) => (e.when as CondData | undefined)?.c === 'flag' && (e.when as { id?: string }).id === id;
const byFactor = (id: string) => (e: PerHitData) => e.grow.g === 'by' && e.grow.factor === id;
/** The pizza's own base slices (the table's pizzas start with 8). */
const BASE_SLICES = 8;

const quiet: CustomCard = { text: () => '' };

export const CUSTOM_CARD: Partial<Record<CustomId, CustomCard>> = {
  // ——— auras ———
  [Custom.PestoSlow]: { text: (c) => `Hovering feet slow ${pc(c.v('per') * c.k)} more per second` },
  [Custom.PestoLetGo]: quiet,
  [Custom.ChorizoFlare]: { text: (c) => `Feet hovering over ${cn(c.v('after'))}s catch fire` },
  [Custom.PhaseHeal]: { text: (c) => `Heals ${c.v('slices')} ${s1(c.v('slices'), 'slice', 'slices')} when a boss changes phase` },
  [Custom.TimeStopSet]: { text: (c) => `Each wave starts with feet frozen ${cn(Math.min(c.v('max'), c.v('sec') * c.k))}s` },
  [Custom.TimeStopArrive]: quiet,
  [Custom.TimeStopHold]: quiet,
  // ——— kills ———
  [Custom.Meatball]: { text: (c) => `Kills above it roll a meatball (×${cn(c.v('hit') * c.k)})` },
  [Custom.Embers]: quiet,
  [Custom.EmberTick]: { text: (c) => `Kills leave embers: next foot burns ${cn(c.v('dps'))}/s` },
  [Custom.SpreadFire]: { text: (c) => (Math.min(c.v('max'), Math.max(1, Math.round(c.k))) === 1 ? 'Burning kills spread fire to a neighbour' : `Burning kills spread fire to ${Math.min(c.v('max'), Math.max(1, Math.round(c.k)))} feet`) },
  [Custom.SagaVerse]: { text: (c) => `+${cn(c.v('pct') * c.k)}% damage per boss beaten this run` },
  [Custom.KillRush]: { text: (c) => `Smacks ${pc(hitPer(c, onFlag('rushing')))} faster for ${cn(c.v('sec'))}s after a kill`, covers: onFlag('rushing') },
  [Custom.PieSplat]: quiet,
  [Custom.Fleece]: quiet,
  // ——— timers ———
  [Custom.Meteor]: { text: (c) => `Every ${every(c)}s a meteor hits a foot (×${cn(c.v('hit'))})` },
  [Custom.Comet]: { text: (c) => `Every ${every(c)}s a comet hits the toughest ×${cn(c.v('hit'))}` },
  [Custom.SteamVents]: { text: (c) => `Every ${every(c)}s steam blows diving feet back` },
  [Custom.SirenSong]: { text: (c) => `Every ${every(c)}s a song freezes every foot ${cn(c.v('stun'))}s` },
  // ——— smacks ———
  [Custom.InkSpray]: { text: (c) => `Smacks spray ink: feet wander for ${cn(c.v('sec'))}s` },
  [Custom.InkTick]: quiet,
  [Custom.Snowball]: { text: (c) => `Every ${ord(pickEnh(c.t.nth?.n ?? 1, c.enhanced))} smack: a snowball freezes ${cn(c.v('freeze'))}s` },
  [Custom.TripleBite]: { text: (c) => `Every ${ord(pickEnh(c.t.nth?.n ?? 1, c.enhanced))} smack hits three times` },
  [Custom.Whirlpool]: { text: (c) => `${pc(Math.min(c.t.cap ?? 1, (c.t.chance ?? 0) * c.k))} of smacks: a whirlpool stuns ${cn(c.v('stun'))}s` },
  [Custom.WhirlTick]: quiet,
  [Custom.Quake]: { text: (c) => `Crits shake the table: +${cn(hitPer(c, onFlag('quaking')) * 100)}% dmg for ${cn(c.v('sec'))}s`, covers: onFlag('quaking') },
  [Custom.FrostSparks]: quiet,
  [Custom.BridgeSparks]: quiet,
  // ——— stomps ———
  [Custom.ShellShut]: { text: (c) => `Can't be stomped twice within ${cn(c.v('within'))}s` },
  [Custom.FrostFire]: { text: (c) => `Stompers frozen ${cn(c.v('freeze'))}s, then burned ${cn(c.v('dps') * c.k)}/s` },
  [Custom.HalfStomp]: { text: (c) => (c.v('uses') === 1 ? '1st stomp on it each wave: half a slice' : `First ${c.v('uses')} stomps each wave: half a slice`) },
  [Custom.Stone]: { text: (c) => `Once a wave a stomp turns to stone: ${cn(c.v('stun'))}s` },
  [Custom.Slip]: { text: (c) => `Kills leave a pie splat: slips for ${cn(c.v('stun'))}s` },
  [Custom.SandUp]: { text: (c) => `A sand wall blocks ${c.v('stomps')} stomps each wave` },
  [Custom.SandWall]: quiet,
  [Custom.Lose]: { text: (c) => `Stompers get lost: ${cn(c.v('sec'))}s late, a new lane` },
  [Custom.MazeTick]: quiet,
  // ——— the table and the wave ———
  [Custom.BossShield]: { text: (c) => `+${c.v('shields')} ${s1(c.v('shields'), 'shield', 'shields')} at the start of boss waves` },
  [Custom.CenturyStart]: { text: (c) => `Starts every run with ${BASE_SLICES + c.v('slices') * (c.enhanced ? 2 : 1)} slices` },
  [Custom.CenturyGrow]: quiet,
  [Custom.Olympian]: { text: (c) => `Once a run, it survives on ${c.v('slices')} ${s1(c.v('slices'), 'slice', 'slices')}` },
  [Custom.Erupt]: { text: (c) => `Its last slice lost: erupts, ×${cn(c.v('hit'))} to all` },
  [Custom.RingsTick]: { text: (c) => `${c.v('rings') === 1 ? 'A ghost pineapple ring orbits' : `${c.v('rings') === 2 ? 'Two' : c.v('rings')} ghost pineapple rings orbit`} it (×${cn(c.v('hit'))})` },
  [Custom.RingsDown]: quiet,
  [Custom.NonnaSecret]: { text: (c) => `${c.v('uses') === 1 ? 'Once' : c.v('uses') === 2 ? 'Twice' : `${c.v('uses')} times`} per act, fully heals every pizza` },
  [Custom.LossTipsQuip]: quiet,
  [Custom.EpicsAway]: quiet,
  [Custom.SootTick]: { text: (c) => `Feet above it are lost in soot for ${cn(c.v('sec'))}s` },
  [Custom.SootCloud]: quiet,
  [Custom.ForgeStrike]: { text: (c) => `+${cn(c.v('pct') * c.k)}% damage per wave survived (max ${cn(c.v('max') * c.k)}%)` },
  [Custom.GorgonTick]: { text: (c) => `First foot above each wave: stone ${cn(c.v('sec'))}s, ×${cn(c.v('mult'))}`, covers: byFactor('stone') },
  [Custom.GorgonStone]: quiet,
  [Custom.HarpyReset]: quiet,
  [Custom.HarpyTick]: { text: (c) => `Every ${cn(c.v('every'))}s feet above are blown ${cn(c.v('push'))}px up` },
  [Custom.HarpyBlown]: quiet,
  [Custom.FenrirHowl]: { text: (c) => (c.enhanced ? `Pizza lost: all feet flee, stunned ${cn(c.v('stun'))}s` : 'Pizza lost: every foot flees to the top') },
  [Custom.BridgeUp]: { text: (c) => `Each wave a lane is bridged: +${pc(c.v('pct') * c.k)} damage`, covers: byFactor('bridge') },
  [Custom.BridgeTick]: quiet,
  [Custom.CoilTick]: { text: (c) => `First diver each wave: coiled ${cn(c.v('sec'))}s` },
  [Custom.CoilHold]: quiet,
};
