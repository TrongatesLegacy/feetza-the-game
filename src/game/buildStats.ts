// The STATS tab (Your Toppings): the current build worked out into numbers, from the run's stats, the toppings'
// procs, the pizzas on the table, the peel's ability and the hero, read the way the damage path in GameScene uses
// them (crit, double smacks, the heat's automatic-damage scale, hero and pizza multipliers). The scene gathers
// a BuildInput; this turns it into a view the UI draws (src/ui/statsTab.ts).
//
// DPS: smack damage is the expected hit (crit and follow-up smacks folded into an average) times your MEASURED pace
// (smacks landed per second with a foot on the table, from the scene's tally); nothing guesses a click rate. Timed
// sources (cutters, olives, auras, burns, timed procs) are per second on their own; smack- and kill-triggered
// ones use your measured smack and kill rates. Area hits count once (the foot you're on); hits on a fixed number
// of feet (3 random feet, chain to 4 more) count each one. The last wave's measured tally sits beside each number.

import type { Ability, AbilityKind, AbilityPart } from './abilities';
import type { ActionData } from '../effects/actions';
import type { FootTargetData } from '../effects/targets';
import { atStrength, ByStrength, Enh, ENHANCED_STRENGTH, pickEnh, type ByStrengthId } from '../effects/status';
import { PEEL_SLAM, describeAbility, throwCount } from './abilities';
import type { Stats } from '../data/upgrades';
import { baseStats, kindOf, UpgradeKind } from '../data/upgrades';
import { declaring, UPGRADE_BY_ID } from '../content/toppingData';
import { Trick, type TrickId } from '../effects';
import { cardLine, cardText } from './cardText';
import { Better, Stack, STAT_DEFS, STAT_KEYS } from '../effects/stats';
import { CAP_SOURCE, type Breakdown } from '../effects/ledger';
import { Source, type SourceKey } from '../effects/source';
import { PIZZA_BY_ID, PIZZA_BY_PERK } from '../content/pizzaData';
import type { PizzaPerk } from '../data/pizzaNames';
import { passiveBoost } from './slamMode';
import { DOUBLE_CAP, TIP_MULT_CAP } from './Run';
import { total, type DmgTally, type TallySpan } from './dmgTally';
import { tunaTips } from '../data/perkWave';
import { ACT4, ACT5, ACT6, ACT7, ACT8, ACT9, ACT10, Custom } from './perkEffects';
import { CROWN } from '../data/perkVocab';
import { oneOff } from '../core/perkKit';
import { nightStageAt } from '../core/legends7';
import { nightStageList } from '../data/nightStages';
import { heatStats } from '../data/heatEffects';
import type { HeatId } from '../data/difficulty';
import type { LocationId } from '../art/backdrops';
import { Section as StatSection } from '../effects/stats';

export type Tone = 'up' | 'down' | 'flat';

/** Where a number comes from: a topping, a pizza, the Pizzeria's upgrades, the peel. */
export interface Src {
  key: string;
  name: string;
  /** Emoji (toppings, upgrades) or an image (pizzas, peels). */
  icon?: string;
  img?: string;
  tone: Tone;
  /** What it does (a topping's text at its level, a pizza's perk line): the chip's tooltip. */
  tip?: string;
  /** A topping's level (its tip card shows that level's text). */
  lvl?: number;
}

export type NumFmt = 'int' | 'dec' | 'pct' | 'x' | 'sec' | 'text';

export interface Tile {
  label: string;
  num: number;
  fmt: NumFmt;
  pre?: string;
  post?: string;
  /** fmt 'text': shown as is. */
  text?: string;
  icon: string;
  img?: string;
  tone: Tone;
  note?: string;
  from: Src[];
  /** The big tiles lead their section. */
  big?: boolean;
}

/** An automatic attack: its own DPS (null when it needs a measured rate first), and what was measured. */
export interface AutoTile extends Tile {
  key: string;
  color: string;
  dps: number | null;
  /** What its DPS rides on: time, your smacks, your kills, or an event (a stomp, a wave) with no DPS. */
  rate: 'time' | 'smack' | 'kill' | 'event';
  measured: number | null;
  /** Its DPS as a share of all automatic DPS (0..1). */
  share: number;
}

export interface Section {
  id: string;
  title: string;
  icon: string;
  color: string;
  sub?: string;
  tiles: Tile[];
  auto?: AutoTile[];
  empty?: string;
}

export interface PerkCard {
  id: string;
  name: string;
  slices: number;
  max: number;
  line: string;
  enhanced: boolean;
  status: 'stale' | 'frozen' | 'possessed' | 'toast' | null;
  note?: string;
  stale: boolean;
  dead: boolean;
}

export interface Bar {
  key: string;
  label: string;
  color: string;
  value: number;
}

export interface BuildView {
  /** Expected damage of one landed smack on one foot (crit, follow-ups and multipliers folded in). */
  perSmack: number;
  /** Chain lightning, splash and the like that ride along with each landed smack. */
  smackExtras: number;
  /** Smacks landed per second with a foot on the table (null: nothing measured yet). */
  pace: number | null;
  paceFrom: string;
  smackDps: number | null;
  /** Automatic DPS at full momentum (the player keeps smacking); idle it cools to autoDps × momentumFloor. */
  autoDps: number;
  /** What automatic damage cools to when the player stops smacking (the heat's momentum floor). */
  momentumFloor: number;
  /** Automatic sources that need a measured rate before they get a DPS. */
  autoWaiting: number;
  total: number | null;
  measured: { dps: number; label: string } | null;
  bars: Bar[];
  barsLabel: string;
  sections: Section[];
  pizzas: PerkCard[];
  heat: string;
  /** Feet on the table the worked-out numbers assume (measured, or 3 before a wave is). */
  feet: number;
  feetMeasured: boolean;
}

export interface TablePizza {
  id: string;
  name: string;
  /** The perk it grants now (null: stale, frozen, possessed or gone). */
  perk: PizzaPerk | null;
  line: string;
  enhanced: boolean;
  stale: boolean;
  frozen: boolean;
  /** The Ghost has it: every perk it has is off. */
  possessed?: boolean;
  dead: boolean;
  slices: number;
  max: number;
  /** Its perk's strength (1, 1.5 enhanced, Napoletana's boost). */
  pk: number;
  /** Its strength beyond plain or enhanced (the kit's beyond: 1 with nothing else), which its Enh numbers grow by. */
  x: number;
  /** An Echo Slice (its perk is the one it's copying; its line says which). */
  echo?: boolean;
  /** A Séance (its perk is the one it channels; its line says which). */
  seance?: boolean;
  /** Crowned with the Saffron Crown (its strength ×1.5). */
  crowned?: boolean;
  /** Wearing The Appraiser's seal (the pizza that sells for the most). */
  appraised?: boolean;
  img: string;
  /** A growing perk's running total, read from the run's ledger (its card's NOW tag): Kraken's Hoard. */
  now?: { total: string; why: string; pct: number } | null;
}

export interface BuildInput {
  stats: Stats;
  /** What made each stat: the run's ledger breakdown (src/effects/ledger.ts), each source's share. */
  breakdown: Record<keyof Stats, Breakdown>;
  /** A ledger source as a "from" chip (its name, icon or image, and what it does). */
  source: (id: SourceKey) => Omit<Src, 'tone'> | null;
  owned: Record<string, number>;
  /** The toppings' procs at their levels: each one's trigger (its kind, numbers and actions) and its colour. */
  procs: { id: string; part: AbilityPart; color: number; lvl: number }[];
  ability: Ability | null;
  /** The run's peel; `greek`: a Greek god (Act 9's home ground is theirs alone). */
  peel: { id: string; name: string; img: string; greek?: boolean };
  pizzas: TablePizza[];
  /** The heat (its numbers are its stats, in `stats`: autoDmg, momentumFloor, heatTips…), and a Legendary's damage on it. */
  heat: { id: HeatId; name: string; desc: string; legend?: number };
  /** Where the run is (its effects are its stats, in `stats`: Section.Place). */
  place: { id: LocationId; name: string } | null;
  /** The wave in play, or the next one while in the shop. */
  wave: number;
  inWave: boolean;
  bossWave: boolean;
  /** Topping cards each shop deals now (Extra Shelf, Exclusive Menu, Mac & Cheese… included), and with none of them. */
  shopCards: { now: number; base: number; dealt: number | null };
  /** The Appraiser: levels of a topping sold in this shop, waiting for the next topping bought that levels up. */
  carry?: number;
  /** Pizza Romana's follow-up chance (on top of doubleChance). */
  extraDouble: number;
  /** Seaside Fritto pays more this wave (or the next, in the shop): a slice was lost in the one before. */
  lossTips: boolean;
  /** Phantom Waltz's friendly ghosts out guarding pizzas now. */
  ghosts: number;
  /** Colossus Forge: waves survived this run. */
  forgeWaves: number;
  /** Valhalla Feast: its once-a-run feast is spent. */
  feastUsed?: boolean;
  /** The Very First Slice: its once-a-run last stand is spent. */
  sliceUsed?: boolean;
  /** Skald's Saga: bosses beaten this run (not mini-bosses). */
  skaldBosses: number;
  hero: { smack: number; all: number; reach: number; crit: boolean; meter: number };
  /** Every hit's multiplier this wave, whatever the foot (Victory Lap, Night Shift, Moon Cheese). */
  waveMult: number;
  /** Smacks hit every foot in range (Bigger Peel, The Last Slice). */
  areaSmack: boolean;
  /** Table-wide perk strength. */
  c: (perk: PizzaPerk) => number;
  /** Napoletana's boost to every other perk (1 without one). */
  boost: number;
  tally: DmgTally;
  armed: string[];
  meter: number;
  /** The wave-clear bonus the next clear pays (before the perfect ×1.5). */
  clearBonus: number;
  /** A drawn texture as an image (the cutter, the olive, the drone…). */
  tex: (key: string) => string;
}

// ——— helpers ———

/** Up or down from `base`, by whether more of the stat is good (its definition says: feet tougher or faster, extra
 *  slices lost and dearer shops are worse). */
export function toneOf(k: keyof Stats, now: number | boolean, base: number | boolean): Tone {
  const d = STAT_DEFS[k];
  // (0 as never: later than any wave, for the lanes' "from wave")
  const val = (v: number | boolean) => (d.zeroIsNever && Number(v) === 0 ? Infinity : Number(v));
  const a = val(now);
  const b = val(base);
  if (a === b || Math.abs(a - b) < 1e-9 || d.better === Better.Neither) return 'flat';
  return a > b !== (d.better === Better.Down) ? 'up' : 'down';
}

/** A source's share of a stat as a tone: what it does to the stat, good or bad. */
function shareTone(k: keyof Stats, share: number): Tone {
  if (STAT_DEFS[k].stack === Stack.Flag) return STAT_DEFS[k].better === Better.Down ? 'down' : STAT_DEFS[k].better === Better.Neither ? 'flat' : 'up';
  return toneOf(k, share, 0);
}

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** Feet on the table to hit, on average (measured; 3 before anything is): attacks on several feet only find this many. */
let feetAround = 3;

/** Feet a target reaches, counted the way the DPS counts them: a fixed number counts each (as many as there are
 *  feet around), an area counts once. */
function reach(t: FootTargetData): number {
  return t.to === 'random' || t.to === 'front' || t.to === 'toughest' || t.to === 'blast' ? Math.min(t.n, feetAround) : 1;
}

/** Chain lightning jumps from one foot to others: as many as there are. */
const jumpsAround = (n: number) => Math.min(n, Math.max(0, feetAround - 1));

function whoShort(t: FootTargetData): string {
  switch (t.to) {
    case 'all':
      return 'every foot';
    case 'peel':
      return 'feet near the peel';
    case 'hit':
      return t.r ? 'it and nearby' : 'that foot';
    case 'random':
      return t.n === 1 ? 'a random foot' : `${t.n} random feet`;
    case 'front':
      return t.n === 1 ? 'the front foot' : `${t.n} front feet`;
    case 'toughest':
      return t.n === 1 ? 'the toughest foot' : `${t.n} toughest feet`;
    case 'pizzas':
      return 'feet near pizzas';
    case 'blast':
      return `${t.n} blast${t.n > 1 ? 's' : ''}`;
  }
}

/** One firing of a list of effects: damage to the feet it reaches (hit), and burning over time (burn, total). */
/** A part's trigger as the tiles read it: its kind, its seconds and its chance. */
const trigOf = (p: AbilityPart): { t: AbilityKind; sec: number; p: number } => ({ t: p.kind, sec: p.seconds ?? 0, p: p.chance ?? 0 });

function fxDamage(fx: readonly ActionData[], dmg: number, auto: number, fromAbility: boolean): { hit: number; burn: number; burnSec: number; who: string } {
  let hit = 0;
  let burn = 0;
  let burnSec = 0;
  let who = '';
  for (const e of fx) {
    if ('at' in e && 'to' in e.at && !who) who = whoShort(e.at);
    switch (e.a) {
      case 'damage':
        // topping procs are automatic damage (the heat scales them); the peel's own ability isn't
        hit += e.hit.m * dmg * reach(e.at) * (fromAbility ? 1 : auto);
        break;
      case 'burn':
        burn = Math.max(burn, (e.dps.d === 'smack' ? e.dps.m : e.dps.n) * dmg * auto * reach(e.at));
        burnSec = Math.max(burnSec, pickEnh(e.sec, false));
        break;
      case 'chain':
        hit += e.x * dmg * jumpsAround(e.jumps);
        break;
      case 'throw': {
        const n = Math.min(throwCount(e), Math.max(1, feetAround));
        hit += (e.x + (e.more ?? []).reduce((a, b) => a + b, 0)) * dmg * n + (e.splash ?? 0) * dmg;
        for (const r of e.on ?? []) {
          const sub = fxDamage([r], dmg, auto, fromAbility);
          hit += sub.hit * n;
          if (sub.burn > burn) {
            burn = sub.burn * n;
            burnSec = sub.burnSec;
          }
        }
        break;
      }
    }
  }
  return { hit, burn, burnSec, who };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
/** Cajun Shrimp's slam stun at the table's strength (the kit's tableBeyond): enhanced when one granting it is, grown by
 *  the strongest one's strength beyond that. */
function slamStunSec(pizzas: readonly TablePizza[]): number {
  const ps = pizzas.filter((p) => p.perk === 'slamStun');
  if (!ps.length) return 1.5;
  const enhanced = ps.some((p) => p.enhanced);
  const x = Math.max(...ps.map((p) => p.pk)) / (enhanced ? ENHANCED_STRENGTH : 1);
  return Math.round(atStrength(Enh(1.5, 2.5), enhanced, x) * 100) / 100;
}
/** A number a perk declares plain or enhanced, at the pizza's strength, as the rules read it (atStrength). */
const atP = (plain: number, enhanced: number, p: TablePizza, how: ByStrengthId = ByStrength.Amount, cap?: number): number => atStrength(Enh(plain, enhanced), p.enhanced, p.x, how, cap);
/** The same in seconds or a multiplier, to two places (as the tile shows it). */
const atP2 = (plain: number, enhanced: number, p: TablePizza, how?: ByStrengthId): number => Math.round(atP(plain, enhanced, p, how) * 100) / 100;
/** Meteorite Margherita's meteor as its pizza declares it: its hit (× smack damage) and how often it falls. */
const meteor = () => {
  const m = oneOff('meteor', Custom.Meteor);
  return { hit: pickEnh(m.n.hit, false), sec: Number(m.seconds) };
};

/** A fresh run's average smack: 10 damage, 5% crits at ×2.5. */
const BASE_PER_SMACK = (() => {
  const b = baseStats();
  return b.damage * (1 + b.critChance * (b.critMult - 1));
})();

/** Pace and rates from the tally: the wave in play once it has some time on it, else the last wave. */
function rates(t: DmgTally): { span: TallySpan | null; label: string } {
  if (t.inWave && t.wave.sec >= 8 && t.wave.smacks > 0) return { span: t.wave, label: 'this wave so far' };
  if (t.last && t.last.sec >= 2) return { span: t.last, label: `wave ${t.lastWave}` };
  const run = t.runSoFar();
  if (run.sec >= 2) return { span: run, label: 'this run' };
  return { span: null, label: '' };
}

/** Names and colours for the measured tally's keys. */
const SRC_INFO: Record<string, { label: string; color: string; icon: string }> = {
  smack: { label: 'Smacks', color: '#e5402a', icon: '👋' },
  chain: { label: 'Chain lightning', color: '#4cc9f0', icon: '⚡' },
  splash: { label: 'Splash', color: '#ff7a5a', icon: '💦' },
  explode: { label: 'Explosions', color: '#ff9f1c', icon: '💥' },
  burn: { label: 'Burning', color: '#ff6a1a', icon: '🔥' },
  cutter: { label: 'Orbiting cutters', color: '#9aa4b2', icon: '⚙️' },
  olive: { label: 'Olives', color: '#6b8e23', icon: '🫒' },
  garlic: { label: 'Garlic auras', color: '#9bd35a', icon: '🧄' },
  trap: { label: 'Mousetraps', color: '#a0785a', icon: '🪤' },
  slam: { label: 'Peel Slam', color: '#7c6cff', icon: '🏓' },
  ability: { label: 'Peel ability', color: '#b06bff', icon: '✨' },
  direct: { label: 'Hero moves', color: '#ff7ad9', icon: '🦸' },
  kit: { label: 'Topping tricks', color: '#d9a066', icon: '🎲' },
  'kit:woodfired': { label: 'Wood-Fired', color: '#e0662a', icon: '🏕️' },
  'kit:drone': { label: 'Pizza Drone', color: '#5fd8ff', icon: '🛸' },
  'perk:meteor': { label: 'Meteors', color: '#ff8c42', icon: '🌠' },
  'perk:fireLane': { label: 'Dragon fire', color: '#ff4d1a', icon: '🐉' },
  'perk:erupt': { label: 'Eruption', color: '#c8321a', icon: '🌋' },
  'perk:meatball': { label: 'Meatballs', color: '#b0603a', icon: '🧆' },
  'perk:orbitRing': { label: 'Ghost rings', color: '#8aff9a', icon: '💍' },
  'perk:tripleBite': { label: 'Three-headed bites', color: '#ff8a3a', icon: '🐕' },
};

export function sourceInfo(key: string): { label: string; color: string; icon: string } {
  if (SRC_INFO[key]) return SRC_INFO[key];
  if (key.startsWith('proc:')) {
    const u = UPGRADE_BY_ID[key.slice(5)];
    if (u) return { label: u.name, color: hex(u.look?.colour ?? 0xd9a066), icon: u.icon };
  }
  return { label: key, color: '#a08a70', icon: '•' };
}

// ——— the view ———

export function buildView(inp: BuildInput): BuildView {
  const st = inp.stats;
  const base = baseStats();
  // every stat a tile shows (its "from" chips, from the ledger's breakdown): a stat something changes that no
  // tile here shows gets its own tile from its definition at the end
  const shown = new Set<keyof Stats>();
  const from = (...keys: (keyof Stats)[]): Src[] => {
    const out: Src[] = [];
    for (const k of keys) {
      shown.add(k);
      for (const part of inp.breakdown[k]?.parts ?? []) {
        if (part.source === CAP_SOURCE) continue;
        const info = inp.source(part.source);
        if (!info) continue;
        const tone = shareTone(k, part.share);
        const had = out.find((o) => o.key === info.key);
        // (one chip a source: two Margheritas are one chip; a source that helps one stat and hurts another shows up)
        if (!had) out.push({ ...info, tone });
        else if (had.tone !== tone && tone === 'up') had.tone = 'up';
      }
    }
    return out;
  };
  /** A stat this tile stands for without showing its number (freshness on Mild, a perk's own tile). */
  const claim = (...keys: (keyof Stats)[]) => keys.forEach((k) => shown.add(k));
  /** A stat's tile from its definition: its label, icon, number, tone, note and "from" chips. */
  const statTile = (k: keyof Stats, over: Partial<Tile> = {}): Tile => {
    const d = STAT_DEFS[k];
    const v = st[k];
    return { label: d.label, icon: d.icon, ...d.show(Number(v)), tone: tone(k), from: from(k), note: d.note, ...over };
  };
  const tone = (k: keyof Stats) => toneOf(k, st[k] as number | boolean, base[k] as number | boolean);
  const auto = st.autoDmg;
  const g = inp.hero.all * inp.waveMult;
  const dmg = st.damage;
  const lv = (id: string) => inp.owned[id] ?? 0;
  // a scene trick's level and the topping holding it (for its chip), from what the toppings declare (Effect.Trick)
  const tk = (t: TrickId): { lvl: number; id: string } => {
    for (const d of declaring(`trick:${t}`)) if (lv(d.id) > 0) return { lvl: lv(d.id), id: d.id };
    return { lvl: 0, id: '' };
  };

  // ——— measured ———
  const { span, label: paceFrom } = rates(inp.tally);
  const pace = span && span.sec > 0 ? span.smacks / span.sec : null;
  const killRate = span && span.sec > 0 ? span.kills / span.sec : null;
  const measuredOf = (key: string): number | null => (span && span.sec > 0 ? (span.by[key] ?? 0) / span.sec : null);
  feetAround = span && span.sec > 0 && span.feetSec > 0 ? Math.max(1, span.feetSec / span.sec) : 3;

  // ——— one smack ———
  const tenth = st.tenthCrit ? (inp.pizzas.some((p) => p.perk === 'tenthCrit' && p.enhanced) ? 7 : 10) : 0;
  const pc0 = inp.hero.crit ? 1 : st.critChance;
  const pCrit = tenth ? pc0 + (1 - pc0) / tenth : pc0;
  const critAvg = 1 + pCrit * (st.critMult - 1);
  const dbl = Math.min(DOUBLE_CAP, st.doubleChance + inp.extraDouble);
  const fold = tk(Trick.FoldOver).lvl ? 1 / (tk(Trick.FoldOver).lvl >= 2 ? 3 : 4) : 0;
  const echo = tk(Trick.EchoChamber).lvl ? 0.2 + 0.1 * (tk(Trick.EchoChamber).lvl - 1) : 0;
  const hits = 1 + dbl + fold + echo;
  const hitDmg = dmg * critAvg * inp.hero.smack * g;
  const perSmack = hitDmg * hits;
  // rides along with every hit: chain lightning to its targets, splash on one foot nearby
  const chainPer = st.chainChance * jumpsAround(st.chainCount) * dmg * st.chainDmg * g;
  const splashPer = st.splashDmg * g;
  let firePer = 0;
  for (const p of inp.pizzas) if (p.perk === 'fireLane') firePer += 0.1 * p.pk * dmg * g;
  const smackExtras = (chainPer + splashPer + firePer) * hits;

  // ——— the peel's meter ———
  const a = inp.ability;
  const charge = a ? a.charge : PEEL_SLAM.charge;
  const meterPerHit = 0.018 * st.superGain * charge * inp.hero.meter;
  const meterPerKill = 0.05 * st.superGain * charge * inp.hero.meter;
  const usesMeter = !a || a.kind === 'active' || a.kind === 'auto';
  const fillSec = pace !== null && usesMeter ? 1 / Math.max(1e-6, meterPerHit * hits * pace + meterPerKill * (killRate ?? 0)) : null;
  const smacksToFill = Math.ceil(Math.max(0, 1 - st.superStart) / Math.max(1e-6, meterPerHit * hits));

  // ——— automatic attacks ———
  const autos: AutoTile[] = [];
  const addAuto = (t: Omit<AutoTile, 'share' | 'tone' | 'fmt' | 'num' | 'rate'> & { tone?: Tone; num?: number; fmt?: NumFmt; rate?: AutoTile['rate'] }) =>
    autos.push({ tone: 'up', fmt: 'int', num: t.dps ?? 0, share: 0, rate: 'time', ...t });

  if (st.cutters > 0) {
    // the blades go round once every 1.5s; each foot takes a hit at most every 0.35s
    const per = (st.cutterDmg + 0.4 * dmg) * auto * g;
    const rate = Math.min(1 / 0.35, st.cutters / ((Math.PI * 2) / 4.2));
    addAuto({ key: 'cutter', label: 'Orbiting cutters', icon: '⚙️', img: inp.tex('cutter'), color: SRC_INFO.cutter.color, dps: per * rate, measured: measuredOf('cutter'), note: `${st.cutters} blade${st.cutters > 1 ? 's' : ''} · ${Math.round(per)} a hit`, from: from('cutters', 'cutterDmg') });
  }
  if (st.oliveRate > 0) {
    const per = (st.oliveDmg + 0.5 * dmg) * auto * g;
    addAuto({ key: 'olive', label: 'Olive Launcher', icon: '🫒', img: inp.tex('olive'), color: SRC_INFO.olive.color, dps: per * st.oliveRate, measured: measuredOf('olive'), note: `1 every ${r1(1 / st.oliveRate)}s · ${Math.round(per)} a hit`, from: from('oliveRate', 'oliveDmg') });
  }
  // auras: the garlic toppings everywhere, Marinara and Tarte Flambée over their own pizza
  let aura = 0;
  const auraFrom: Src[] = [];
  for (const p of inp.pizzas) {
    const v = (p.perk === 'garlic' ? atP(6, 9, p) : 0) + (p.perk === 'heatAbove' ? atP(3, 4.5, p) : 0);
    if (v > aura) aura = v;
    if (v > 0) auraFrom.push({ key: `pizza:${p.id}`, name: p.name, img: p.img, tone: 'up', tip: p.line });
  }
  if (st.garlicDps > 0 || aura > 0) {
    addAuto({ key: 'garlic', label: 'Garlic aura', icon: '🧄', color: SRC_INFO.garlic.color, dps: (st.garlicDps + aura) * auto * g, measured: measuredOf('garlic'), note: aura ? `on feet near a pizza · +${r1(aura)} over ${auraFrom.map((s) => s.name).join(', ')}` : 'on every foot near a pizza', from: [...from('garlicDps'), ...auraFrom] });
  }
  if (st.burnDps > 0) {
    addAuto({ key: 'burn', label: 'Burning smacks', icon: '🔥', color: SRC_INFO.burn.color, dps: st.burnDps * auto * g, measured: measuredOf('burn'), note: 'each smacked foot burns for 3s', from: from('burnDps') });
  }
  // topping procs
  for (const pr of inp.procs) {
    const u = UPGRADE_BY_ID[pr.id];
    if (!u) continue;
    const t = trigOf(pr.part);
    const one = fxDamage(pr.part.acts, dmg * g, auto, false);
    // a burn adds what it burns beyond the smack's own fire (burns don't stack, the hotter one wins)
    const burnExtra = Math.max(0, one.burn - st.burnDps * auto * g);
    let dps: number | null = null;
    let note = '';
    let per = one.hit + burnExtra * one.burnSec;
    const rate: AutoTile['rate'] = t.t === 'every' ? 'time' : t.t === 'smack' ? 'smack' : t.t === 'kill' ? 'kill' : 'event';
    if (t.t === 'every') {
      dps = one.hit / t.sec + burnExtra * Math.min(one.burnSec, t.sec) / t.sec;
      note = `every ${r1(t.sec)}s · ${one.who}`;
    } else if (t.t === 'smack') {
      per = (one.hit + burnExtra * one.burnSec) * t.p * hits;
      dps = pace !== null ? per * pace : null;
      note = `${Math.round(t.p * 100)}% of smacks · ${r1(per)} a smack`;
    } else if (t.t === 'kill') {
      per = (one.hit + burnExtra * one.burnSec) * t.p;
      dps = killRate !== null ? per * killRate : null;
      note = `${Math.round(t.p * 100)}% of kills · ${r1(per)} a kill`;
    } else if (t.t === 'stomp') {
      note = `on a stomp · ${Math.round(per)}`;
    } else note = `each wave · ${Math.round(per)}`;
    if (per <= 0 && !(dps && dps > 0)) continue;
    addAuto({ key: `proc:${pr.id}`, label: u.name, icon: u.icon, color: hex(pr.color), dps, rate, measured: measuredOf(`proc:${pr.id}`), note, from: [topSrc(u.id, pr.lvl)] });
  }
  // topping tricks
  if (tk(Trick.PizzaDrone).lvl) {
    const per = 0.25 * tk(Trick.PizzaDrone).lvl * dmg * auto * g;
    addAuto({ key: 'kit:drone', label: 'Pizza Drone', icon: '🛸', img: inp.tex('tp_drone'), color: SRC_INFO['kit:drone'].color, dps: per / 2, measured: measuredOf('kit:drone'), note: `a zap every 2s · ${Math.round(per)} a zap`, from: [topSrc(tk(Trick.PizzaDrone).id, tk(Trick.PizzaDrone).lvl)] });
  }
  if (tk(Trick.WoodFired).lvl) {
    const n = tk(Trick.WoodFired).lvl >= 2 ? 7 : 10;
    const per = (4 * dmg * auto + Math.max(0, 1 * dmg * auto - st.burnDps * auto) * 3) * g / n;
    addAuto({ key: 'kit:woodfired', label: 'Wood-Fired', icon: '🏕️', color: SRC_INFO['kit:woodfired'].color, dps: pace !== null ? per * pace : null, rate: 'smack', measured: measuredOf('kit:woodfired'), note: `every ${n}th smack is a fireball · ${r1(per)} a smack`, from: [topSrc(tk(Trick.WoodFired).id, tk(Trick.WoodFired).lvl)] });
  }
  // pizza perks that attack on their own
  const pzSrc = (p: TablePizza): Src => ({ key: `pizza:${p.id}`, name: p.name, img: p.img, tone: 'up', tip: p.line });
  const met = inp.c('meteor');
  if (met > 0) {
    const m = meteor();
    const per = m.hit * dmg * g;
    addAuto({ key: 'perk:meteor', label: 'Meteors', icon: '🌠', img: inp.tex('pk_meteor'), color: SRC_INFO['perk:meteor'].color, dps: per / (m.sec / met), measured: measuredOf('perk:meteor'), note: `one every ${r1(m.sec / met)}s · ${Math.round(per)} a hit`, from: inp.pizzas.filter((p) => p.perk === 'meteor').map(pzSrc) });
  }
  const rings = inp.pizzas.filter((p) => p.perk === 'orbitRing');
  if (rings.length) {
    const n = rings.reduce((t, p) => t + (p.enhanced ? 2 : 1), 0);
    // a ring comes round every 2.9s; a foot it touches takes a hit at most every 0.6s
    const per = dmg * auto * g;
    addAuto({ key: 'perk:orbitRing', label: 'Ghost pineapple rings', icon: '💍', img: inp.tex('pk_ring'), color: SRC_INFO['perk:orbitRing'].color, dps: per * Math.min(1 / 0.6, n / ((Math.PI * 2) / 2.2)), measured: measuredOf('perk:orbitRing'), note: `${n} ring${n > 1 ? 's' : ''} over the pizza · ${Math.round(per)} a hit`, from: rings.map(pzSrc) });
  }
  const meatballs = inp.pizzas.filter((p) => p.perk === 'meatball');
  if (meatballs.length) {
    const per = dmg * auto * g * Math.max(...meatballs.map((p) => p.pk));
    // kills over those pizzas: their share of the table
    const share = meatballs.length / Math.max(1, inp.pizzas.filter((p) => !p.dead).length);
    addAuto({ key: 'perk:meatball', label: 'Rolling meatballs', icon: '🧆', img: inp.tex('pk_meatball'), color: SRC_INFO['perk:meatball'].color, dps: killRate !== null ? per * killRate * share : null, rate: 'kill', measured: measuredOf('perk:meatball'), note: `kills above it · ${Math.round(per)} a meatball`, from: meatballs.map(pzSrc) });
  }
  const burners = inp.pizzas.filter((p) => p.perk === 'burnAbove');
  if (burners.length) {
    const v = Math.max(...burners.map((p) => 6 * p.pk)) * auto * g;
    // (burns don't stack: it adds what it burns beyond the smacks' own fire)
    addAuto({ key: 'burn', label: 'Inferno Calzone', icon: '♨️', color: SRC_INFO.burn.color, dps: Math.max(0, v - st.burnDps * auto * g), measured: null, note: `feet above it burn ${r1(v)}/s`, from: burners.map(pzSrc) });
  }
  // the peel's ability, when it attacks by itself
  if (a && !usesMeter) {
    const t = trigOf(a.own);
    const one = fxDamage(a.acts, dmg * g, auto, true);
    const boost = passiveBoost(st.superGain);
    let dps: number | null = null;
    let note = '';
    const rate: AutoTile['rate'] = t.t === 'every' ? 'time' : t.t === 'smack' ? 'smack' : t.t === 'kill' ? 'kill' : 'event';
    if (t.t === 'every') {
      const sec = t.sec / boost.timer;
      dps = one.hit / sec + one.burn * Math.min(one.burnSec, sec) / sec;
      note = `every ${r1(sec)}s · ${one.who}`;
    } else if (t.t === 'smack') {
      const per = one.hit * Math.min(1, t.p * boost.chance) * hits;
      dps = pace !== null ? per * pace : null;
      note = `${Math.round(Math.min(1, t.p * boost.chance) * 100)}% of smacks`;
    } else if (t.t === 'kill') {
      const per = one.hit * Math.min(1, t.p * boost.chance);
      dps = killRate !== null ? per * killRate : null;
      note = `${Math.round(Math.min(1, t.p * boost.chance) * 100)}% of kills`;
    }
    if (one.hit > 0 || one.burn > 0) addAuto({ key: 'ability', label: a.name, icon: '✨', img: inp.peel.img, color: SRC_INFO.ability.color, dps, rate, measured: measuredOf('ability'), note, from: [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up', tip: describeAbility(a) }] });
  }
  // a throwing peel's passive throw
  if (a?.also) {
    const t = trigOf(a.also);
    const one = fxDamage(a.also.acts, dmg * g, auto, false);
    if (one.hit > 0 && t.t === 'every') addAuto({ key: 'ability', label: `${a.name}: throw`, icon: '🎯', img: inp.peel.img, color: SRC_INFO.ability.color, dps: one.hit / t.sec, measured: null, note: `every ${r1(t.sec)}s · ${one.who}`, from: [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up', tip: describeAbility(a) }] });
  }
  // the auras and burns over one pizza don't add up across pizzas: the foot is only over one
  const autoDps = autos.reduce((t, x) => t + (x.dps ?? 0), 0);
  const autoWaiting = autos.filter((x) => x.dps === null && x.rate !== 'event').length;
  for (const x of autos) {
    x.num = x.dps ?? 0;
    x.share = autoDps > 0 && x.dps ? x.dps / autoDps : 0;
  }
  autos.sort((p, q) => (q.dps ?? -1) - (p.dps ?? -1));

  // the meter ability's damage per fill, shared over the time it takes to fill
  let slamHit = 0;
  if (usesMeter) slamHit = a ? fxDamage(a.acts, dmg * g, auto, true).hit : (PEEL_SLAM.base + PEEL_SLAM.perDamage * dmg) * g;
  const slamDps = fillSec ? slamHit / fillSec : null;
  const smackDps = pace !== null ? pace * (perSmack + smackExtras) + (slamDps ?? 0) : null;
  const totalDps = smackDps !== null ? smackDps + autoDps : null;

  // ——— measured, last wave ———
  const last = inp.tally.inWave && inp.tally.wave.sec >= 8 ? inp.tally.wave : inp.tally.last;
  const barsLabel = last === inp.tally.wave && inp.tally.inWave ? 'This wave so far' : inp.tally.last ? `Wave ${inp.tally.lastWave}` : '';
  const bars: Bar[] = last
    ? Object.entries(last.by)
        .filter(([, v]) => v > 0)
        .sort((p, q) => q[1] - p[1])
        .map(([key, value]) => ({ key, value, label: sourceInfo(key).label, color: sourceInfo(key).color }))
    : [];
  const lastTotal = last ? total(last) : 0;
  const measured = last && last.sec >= 2 && lastTotal > 0 ? { dps: lastTotal / last.sec, label: barsLabel.toLowerCase() } : null;

  // ——— sections ———
  const pct = (n: number) => Math.round(n * 100);
  const sections: Section[] = [];
  const echoTiles: { t: Tile; where: 'damage' | 'cc' | 'eco' | 'sustain' }[] = [];

  // Damage
  const dmgTiles: Tile[] = [
    { label: 'Smack damage', num: dmg, fmt: 'int', icon: '👋', tone: tone('damage'), from: from('damage'), big: true, note: inp.hero.smack !== 1 ? `×${r1(inp.hero.smack)} from your hero` : undefined },
    { label: 'Average per smack', num: perSmack, fmt: 'int', icon: '🎯', tone: perSmack > BASE_PER_SMACK + 0.01 ? 'up' : perSmack < BASE_PER_SMACK - 0.01 ? 'down' : 'flat', from: from('damage', 'critChance', 'critMult', 'doubleChance'), big: true, note: `crits and ${hits > 1.005 ? `${r1(hits)} hits` : 'follow-ups'} folded in` },
    { label: 'Crit chance', num: pct(Math.min(1, pCrit)), fmt: 'pct', icon: '💥', tone: inp.hero.crit ? 'up' : tone('critChance'), from: from('critChance', 'tenthCrit'), note: tenth ? `every ${tenth}th smack is a sure crit` : inp.hero.crit ? 'your hero always crits' : undefined },
    statTile('critMult'),
  ];
  if (dbl > 0) dmgTiles.push({ label: 'Double smack', num: pct(dbl), fmt: 'pct', icon: '👏', tone: 'up', from: [...from('doubleChance'), ...inp.pizzas.filter((p) => p.perk === 'fullSpeed' || p.perk === 'smackSpeed').map(pzSrc)], note: dbl >= DOUBLE_CAP - 1e-6 ? `at the ${pct(DOUBLE_CAP)}% cap` : 'chance to smack again' });
  if (fold) dmgTiles.push({ label: 'Fold Over', num: tk(Trick.FoldOver).lvl >= 2 ? 3 : 4, fmt: 'int', pre: 'every ', post: 'th', icon: '🌮', tone: 'up', from: [topSrc(tk(Trick.FoldOver).id, tk(Trick.FoldOver).lvl)], note: 'smack hits twice' });
  if (echo) dmgTiles.push({ label: 'Echo smacks', num: pct(echo), fmt: 'pct', icon: '📣', tone: 'up', from: [topSrc(tk(Trick.EchoChamber).id, tk(Trick.EchoChamber).lvl)] });
  if (st.execute > 0) dmgTiles.push(statTile('execute'));
  // conditional multipliers
  const fullBoss = inp.pizzas.filter((p) => p.perk === 'fullBoss' && p.slices === p.max).reduce((m, p) => m * (1 + 0.15 * p.pk), 1);
  const bossX = (1 + st.bossDmg) * (1 + 0.2 * inp.c('slayer')) * fullBoss;
  const bossFrom = [...from('bossDmg'), ...inp.pizzas.filter((p) => p.perk === 'slayer' || p.perk === 'fullBoss').map(pzSrc)];
  if (bossX > 1.001) dmgTiles.push({ label: 'vs bosses', num: bossX, fmt: 'x', icon: '👹', tone: 'up', from: bossFrom });
  const miniX = (1 + st.bossDmg) * (1 + 0.25 * inp.c('miniDmg'));
  if (miniX > 1.001 || st.miniWeak > 0) dmgTiles.push({ label: 'vs mini-bosses', num: miniX, fmt: 'x', icon: '👺', tone: 'up', from: [...from('bossDmg', 'miniWeak'), ...inp.pizzas.filter((p) => p.perk === 'miniDmg').map(pzSrc)], note: st.miniWeak > 0 ? `they spawn with ${pct(st.miniWeak)}% less health` : undefined });
  if (st.bigHurt > 0) dmgTiles.push(statTile('bigHurt'));
  const fast = inp.c('fastDmg');
  if (fast > 0) dmgTiles.push({ label: 'vs fast feet', num: 1 + 0.15 * fast, fmt: 'x', icon: '💨', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'fastDmg').map(pzSrc) });
  for (const p of inp.pizzas.filter((q) => q.perk === 'nearDmg')) dmgTiles.push({ label: `near ${p.name}`, num: 1 + 0.1 * p.pk, fmt: 'x', icon: '📍', tone: 'up', from: [pzSrc(p)], note: 'smacks near it' });
  const undead = inp.c('undeadDmg');
  if (undead > 0) dmgTiles.push({ label: 'vs ghosts and undead', num: 1 + 0.1 * undead, fmt: 'x', icon: '👻', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'undeadDmg').map(pzSrc), note: 'zombified feet too' });
  const rush = inp.c('killRush');
  if (rush > 0) dmgTiles.push({ label: 'After a kill', num: pct(0.05 * rush), fmt: 'pct', pre: '+', icon: '⛸️', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'killRush').map(pzSrc), note: 'faster smacks for 3s' });
  // the Epic Chef's Specials: T-Rex Ribs' table shake, Comet Calzone's comet
  const quake = inp.c('critQuake');
  if (quake > 0) dmgTiles.push({ label: 'Table shake', num: 1 + 0.1 * quake, fmt: 'x', icon: '🦖', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'critQuake').map(pzSrc), note: 'every foot, for 3s after a crit' });
  const comet = inp.c('comet');
  if (comet > 0) {
    const c = oneOff('comet', Custom.Comet);
    dmgTiles.push({ label: 'Comet', num: pickEnh(c.n.hit, false), fmt: 'x', icon: '☄️', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'comet').map(pzSrc), note: `the toughest foot, every ${r1(Number(c.seconds) / comet)}s` });
  }
  // the Legendaries (step 5, Act 2): Big Top Pie's cannon pie (×8, Legendary damage: scaled by heat)
  const bigTop = inp.c('bigTopCannon');
  if (bigTop > 0) dmgTiles.push({ label: 'Cannon pie', num: 8, fmt: 'x', icon: '🎪', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'bigTopCannon').map(pzSrc), note: `the toughest foot, every ${r1(20 / bigTop)}s, and every foot laughs 1s (${Math.round(8 * (inp.heat.legend ?? 1) * 10) / 10} smacks on ${inp.heat.name})` });
  // Act 3: Cosmic Crouton Supreme's portal (bosses ×10) and the Black Olive Hole's pull (×5 near it), Legendary damage
  const crouton = inp.c('croutonPortal');
  if (crouton > 0) dmgTiles.push({ label: 'Crouton portal', num: r1(Math.min(5, crouton)), fmt: 'pct', icon: '🌌', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'croutonPortal').map(pzSrc), note: `of smacks take an ordinary foot through a portal (a kill); bosses take ×10 (${Math.round(10 * (inp.heat.legend ?? 1) * 10) / 10} smacks on ${inp.heat.name})` });
  const hole = inp.c('blackHole');
  if (hole > 0) dmgTiles.push({ label: 'Black olive hole', num: 5, fmt: 'x', icon: '🕳️', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'blackHole').map(pzSrc), note: `every ${Math.round(20 / hole)}s every foot is pulled in for 2s: in its lane under 30% health swallowed whole, the rest ×5 near it, less further out (${Math.round(5 * (inp.heat.legend ?? 1) * 10) / 10} smacks on ${inp.heat.name})` });
  // Act 4: Pigeon King's Catch's pigeon (a kill every 10s) and Second Rise's risen dough (×0.5 bites, Legendary damage),
  // their numbers read from their declarations (ACT4)
  const pigeon = inp.c('pigeonCatch');
  if (pigeon > 0) dmgTiles.push({ label: 'Pigeon catch', num: Math.round(ACT4.catchEvery / pigeon), fmt: 'sec', pre: 'every ', icon: '🐦', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'pigeonCatch').map(pzSrc), note: 'the diving foot nearest a pizza carried off the table (a kill); never a boss or mini-boss' });
  const rise = inp.c('doughRise');
  if (rise > 0) dmgTiles.push({ label: 'Risen dough', num: r1(ACT4.bite * rise), fmt: 'x', icon: '🥖', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'doughRise').map(pzSrc), note: `beaten feet rise for ${ACT4.riseFor}s and bite the nearest foot every ${ACT4.biteEvery}s, up to ${ACT4.risenMax} at once (${Math.round(ACT4.bite * rise * (inp.heat.legend ?? 1) * 100) / 100} smacks a bite on ${inp.heat.name})` });
  // Act 5: Queen's Glide's glide (×0.5 Legendary damage on every smack) and Kraken's Hoard (its damage read from the
  // run's ledger, as its NOW tag is), their numbers from their declarations (ACT5)
  const glide = inp.c('queenGlide');
  if (glide > 0) dmgTiles.push({ label: "Queen's glide", num: r1(ACT5.glide * glide), fmt: 'x', icon: '⛸️', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'queenGlide').map(pzSrc), note: `every smack glides on to the next foot in its lane (${Math.round(ACT5.glide * glide * (inp.heat.legend ?? 1) * 100) / 100} smacks on ${inp.heat.name}); it never crits or chains` });
  // (p.perk is the perk granted now: a stale, frozen or possessed hoard grants nothing, and keeps its hoard for later)
  for (const p of inp.pizzas.filter((q) => q.perk === 'krakenHoard' && !q.dead)) dmgTiles.push({ label: "Kraken's hoard", num: p.now?.pct ?? 0, fmt: 'pct', pre: '+', icon: '🪙', tone: 'up', from: [pzSrc(p)], note: `${p.now?.why ?? 'its hoard is kept while its perk is off'} · +${r1(ACT5.hoardPer * 100 * p.pk)}% a wave, up to +${r1(ACT5.hoardPer * 100 * ACT5.hoardMax * p.pk)}%; a stomp on it scatters it` });
  // Act 6: Hammy Ha's beam (×6 Legendary damage up its lane, every 20 s ÷ the table's strength), from its declarations
  // (ACT6)
  const beam = inp.c('hammyBeam');
  if (beam > 0) dmgTiles.push({ label: 'Hammy Ha beam', num: r1(ACT6.beam), fmt: 'x', icon: '🍖', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'hammyBeam').map(pzSrc), note: `every ${r1(ACT6.beamEvery / beam)}s, after a ${ACT6.charge}s charge, to every foot in its lane (${Math.round(ACT6.beam * (inp.heat.legend ?? 1) * 100) / 100} smacks on ${inp.heat.name}); ordinary feet sent back to the top` });
  // Act 7: Doom Gauntlet's shockwave (×20 Legendary damage to every foot whenever the meter fires, × the table's
  // strength), Star-Spangled Crust's shield (×3 to 5 feet every 10 s ÷ the strength) and Midnight Slice's mark (×1.5
  // damage taken on night stages, its extra × the strength), from their declarations (ACT7)
  const shock = inp.c('doomShockwave');
  if (shock > 0) {
    const noMeter = !!inp.ability && inp.ability.kind !== 'active' && inp.ability.kind !== 'auto';
    dmgTiles.push({ label: 'Doom shockwave', num: r1(ACT7.shock * shock), fmt: 'x', icon: '🧤', tone: noMeter ? 'flat' : 'up', from: inp.pizzas.filter((p) => p.perk === 'doomShockwave').map(pzSrc), note: noMeter ? `only when the meter fires: ${inp.ability!.name} has no meter, so it never does` : `to every foot whenever your meter fires (the Peel Slam, or a meter ability) (${Math.round(ACT7.shock * shock * (inp.heat.legend ?? 1) * 10) / 10} smacks on ${inp.heat.name}); ordinary feet knocked back` });
  }
  const shield = inp.c('shieldRicochet');
  if (shield > 0) dmgTiles.push({ label: 'Shield ricochet', num: r1(ACT7.shieldHit), fmt: 'x', icon: '🛡️', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'shieldRicochet').map(pzSrc), note: `every ${r1(ACT7.shieldEvery / shield)}s your peel's shield hits ${ACT7.shieldHits} feet in turn (${Math.round(ACT7.shieldHit * (inp.heat.legend ?? 1) * 100) / 100} smacks each on ${inp.heat.name}); never friendly zombies` });
  const mark = inp.c('nightMark');
  if (mark > 0) {
    const night = nightStageAt(inp.wave);
    dmgTiles.push({ label: night ? 'Midnight mark' : 'Midnight mark (not here)', num: r1(1 + (ACT7.nightMark - 1) * mark), fmt: 'x', icon: '🌙', tone: night ? 'up' : 'flat', from: inp.pizzas.filter((p) => p.perk === 'nightMark').map(pzSrc), note: `${night ? `${inp.inWave ? 'this' : 'the next'} wave is a night stage: every foot takes this` : `${inp.inWave ? 'this' : 'the next'} wave isn't on a night stage`} · night stages: ${nightStageList()} (Goth-Ham too); a foot takes its strongest mark` });
  }
  // Act 8: Hammer Feast's lightning (×3 Legendary damage through 6 feet on every 12th smack, enhanced 8th, counted
  // on each pie), from its declarations (ACT8)
  const hammers = inp.pizzas.filter((p) => p.perk === 'hammerBolt' && !p.dead && !p.stale && !p.frozen && !p.possessed);
  if (hammers.length) {
    const every = [...new Set(hammers.map((p) => (p.enhanced ? ACT8.boltEvery.enhanced : ACT8.boltEvery.plain)))].join('th or ');
    dmgTiles.push({ label: 'Hammer lightning', num: r1(ACT8.bolt), fmt: 'x', icon: '⚡', tone: 'up', from: hammers.map(pzSrc), note: `every ${every}th smack${hammers.length > 1 ? ' on each' : ''}, through ${ACT8.boltHits} feet (${Math.round(ACT8.bolt * (inp.heat.legend ?? 1) * 100) / 100} smacks each on ${inp.heat.name}); ordinary feet stunned ${ACT8.boltStun}s; never crits` });
  }
  // Act 9: Gorgon's Last Look's look (×3 to a foot that stomps it for 5 s, its extra × the pie's strength; ordinary
  // feet turned to stone), Ariadne's Thread's chance a dive on it wanders off, Triple Crown's bark (×4 Legendary damage
  // to 3 feet every 9 s ÷ the strength, ordinary feet stunned 2 s), from their declarations (ACT9)
  const looks = inp.pizzas.filter((p) => p.perk === 'lastLook' && !p.dead && !p.stale && !p.frozen && !p.possessed);
  if (looks.length) {
    const most = Math.max(...looks.map((p) => p.pk));
    dmgTiles.push({ label: 'Last look', num: r1(1 + (ACT9.look - 1) * most), fmt: 'x', icon: '🐍', tone: 'up', from: looks.map(pzSrc), note: `a foot whose stomp lands on ${looks.length > 1 ? 'one' : 'it'} takes this from everything for ${ACT9.lookFor}s; ordinary feet turned to stone for it, bosses and mini-bosses only cursed` });
  }
  const threads = inp.pizzas.filter((p) => p.perk === 'threadWander' && !p.dead && !p.stale && !p.frozen && !p.possessed);
  if (threads.length) {
    const most = Math.max(...threads.map((p) => p.pk));
    dmgTiles.push({ label: 'Lost in the maze', num: Math.round(Math.min(1, ACT9.threadChance * most) * 100), fmt: 'pct', icon: '🧶', tone: 'up', from: threads.map(pzSrc), note: `of the dives on ${threads.length > 1 ? 'each' : 'it'}: the foot wanders off the table, a kill (never bosses, mini-bosses or friendly zombies)` });
  }
  const bark = inp.c('tripleBark');
  if (bark > 0) dmgTiles.push({ label: 'Triple Crown bark', num: r1(ACT9.bark), fmt: 'x', icon: '🐕', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'tripleBark').map(pzSrc), note: `every ${r1(ACT9.barkEvery / bark)}s to ${ACT9.barkHeads} random feet (${Math.round(ACT9.bark * (inp.heat.legend ?? 1) * 100) / 100} smacks each on ${inp.heat.name}); ordinary feet stunned ${ACT9.barkStun}s` });
  // Act 10: Oven Between Worlds: the Legendary whose power it holds this wave (that power's own tile shows its numbers)
  for (const p of inp.pizzas.filter((q) => q.id === 'ovenbetweenworlds' && !q.dead)) {
    const from = p.perk && p.perk !== 'ovenWorlds' ? PIZZA_BY_PERK[p.perk] : null;
    dmgTiles.push({ label: 'Between worlds', num: 0, fmt: 'text', text: from ? 'BORROWING' : 'NOTHING YET', icon: '🌀', tone: from ? 'up' : 'flat', from: [pzSrc(p)], note: from ? `${inp.inWave ? 'this wave' : 'until the next wave opens'}: ${from.name}'s power${p.enhanced ? ', enhanced' : ''} (${p.line})` : 'it borrows a Legendary’s power as each wave opens' });
  }
  // batch 11: The Séance: the pizza whose perk it channels, its copy 25% stronger (that perk's own tile shows its
  // numbers, its strength in them); the Saffron Crown: the pizza it crowns (its perk ×1.5 as strong)
  for (const p of inp.pizzas.filter((q) => q.seance && !q.dead)) {
    const on = !!p.perk && p.perk !== 'seance';
    dmgTiles.push({ label: 'The séance', num: 0, fmt: 'text', text: on ? 'SPIRIT IN' : 'NO SPIRIT', icon: '🕯️', tone: on ? 'up' : 'flat', from: [pzSrc(p)], note: on ? `${p.line}, its copy ${Math.round(ACT6.seance * 100)}% stronger (strength ×${Math.round(p.pk * 100) / 100})` : 'it channels the leftmost pizza on the table it can copy' });
  }
  const crownLvl = inp.owned.saffroncrown ?? 0;
  if (crownLvl > 0) {
    const crowned = inp.pizzas.find((q) => q.crowned);
    dmgTiles.push({ label: 'Saffron Crown', num: CROWN.mult, fmt: 'x', icon: '🌸', tone: crowned && !crowned.dead ? 'up' : 'flat', from: [topSrc('saffroncrown', crownLvl), ...(crowned ? [pzSrc(crowned)] : [])], note: crowned ? `${crowned.name}'s perk strength${crowned.dead ? ' (eaten: back when it is rebaked)' : `, now ×${Math.round(crowned.pk * 100) / 100}`}` : 'no pizza wears it: the next shop asks you to crown one' });
  }
  // the Epic Pizzeria pizzas: Colossus Forge, Three-Headed Hound, Gorgon's Gaze, Ember Shade
  const forge = oneOff('forgeWaves', Custom.ForgeStrike).n;
  const [forgeMax, forgePct] = [pickEnh(forge.max, false), pickEnh(forge.pct, false)];
  for (const p of inp.pizzas.filter((q) => q.perk === 'forgeWaves')) dmgTiles.push({ label: 'The Forge', num: r1(Math.min(forgeMax, inp.forgeWaves) * forgePct * p.pk), fmt: 'pct', pre: '+', icon: '⚒️', tone: 'up', from: [pzSrc(p)], note: `${inp.forgeWaves} wave${inp.forgeWaves === 1 ? '' : 's'} survived · +${r1(forgePct * p.pk)}% a wave, up to +${r1(forgeMax * forgePct * p.pk)}%` });
  const bites = oneOff('tripleBite', Custom.TripleBite).nth;
  for (const p of inp.pizzas.filter((q) => q.perk === 'tripleBite')) dmgTiles.push({ label: 'Three bites', num: bites === undefined ? 0 : pickEnh(bites, p.enhanced), fmt: 'int', pre: 'every ', post: ' smacks', icon: '🐕', tone: 'up', from: [pzSrc(p)], note: 'the smack bites three times' });
  const gaze = oneOff('gorgonGaze', Custom.GorgonTick).n;
  for (const p of inp.pizzas.filter((q) => q.perk === 'gorgonGaze')) dmgTiles.push({ label: 'Stone gaze', num: pickEnh(gaze.mult, false), fmt: 'x', icon: '🐍', tone: 'up', from: [pzSrc(p)], note: `the first foot over ${p.name} each wave, stone for ${r1(atStrength(gaze.sec, p.enhanced, p.x))}s` });
  const embers = inp.pizzas.filter((p) => p.perk === 'emberTrail');
  if (embers.length) dmgTiles.push({ label: 'Embers', num: Math.round(Math.max(...embers.map((p) => atP(6, 9, p)))), fmt: 'int', post: '/s', icon: '🔥', tone: 'up', from: embers.map(pzSrc), note: 'kills leave embers; the next foot through burns 3s' });
  // the Epic milestones: Rainbow Bridge, Skald's Saga, Frostbite, Surtr's Ember Crust
  const bridge = pickEnh(oneOff('bridgeLane', Custom.BridgeUp).n.pct, false) * 100;
  for (const p of inp.pizzas.filter((q) => q.perk === 'bridgeLane')) dmgTiles.push({ label: 'Rainbow bridge', num: Math.round(bridge * p.pk), fmt: 'pct', pre: '+', icon: '🌈', tone: 'up', from: [pzSrc(p)], note: 'to feet in the lane it bridges each wave' });
  const saga = pickEnh(oneOff('skaldSaga', Custom.SagaVerse).n.pct, false);
  for (const p of inp.pizzas.filter((q) => q.perk === 'skaldSaga')) dmgTiles.push({ label: "Skald's saga", num: r1(saga * inp.skaldBosses * p.pk), fmt: 'pct', pre: '+', icon: '📜', tone: inp.skaldBosses ? 'up' : 'flat', from: [pzSrc(p)], note: `${inp.skaldBosses} boss${inp.skaldBosses === 1 ? '' : 'es'} beaten this run · +${r1(saga * p.pk)}% each` });
  const frostbite = inp.c('frostbite');
  if (frostbite > 0) dmgTiles.push({ label: 'vs chilled or frozen', num: 1 + 0.25 * frostbite, fmt: 'x', icon: '🥶', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'frostbite').map(pzSrc), note: 'slowed or frozen feet' });
  const surtr = inp.c('surtrSpread');
  if (surtr > 0) {
    const n = Math.min(3, Math.max(1, Math.round(surtr)));
    dmgTiles.push({ label: 'Burning spreads', num: n, fmt: 'int', pre: 'to ', post: n === 1 ? ' foot' : ' feet', icon: '🌋', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'surtrSpread').map(pzSrc), note: "a burning foot's fire leaps on as it dies" });
  }
  if (inp.pizzas.some((q) => q.perk === 'stunVuln')) claim('stunVuln');
  for (const p of inp.pizzas.filter((q) => q.perk === 'stunVuln')) dmgTiles.push({ label: 'vs stunned feet', num: atP2(1.5, 1.75, p, ByStrength.Mult), fmt: 'x', icon: '😵', tone: 'up', from: [pzSrc(p)], note: `over ${p.name}` });
  if (Math.abs(inp.waveMult - 1) > 0.001) dmgTiles.push({ label: inp.inWave ? 'This wave' : 'Next wave', num: inp.waveMult, fmt: 'x', icon: '🌙', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'actStart' || p.perk === 'nightDmg' || p.perk === 'postBoss').map(pzSrc), note: 'every hit' });
  if (inp.hero.all !== 1) dmgTiles.push({ label: 'Hero passive', num: inp.hero.all, fmt: 'x', icon: '🦸', tone: inp.hero.all > 1 ? 'up' : 'down', from: [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up' }], note: 'every hit' });
  const reachNow = st.radius * inp.hero.reach;
  dmgTiles.push(statTile('radius', { num: reachNow, note: inp.areaSmack ? 'hits every foot in range' : undefined }));
  if (st.chainChance > 0) dmgTiles.push({ label: 'Chain lightning', num: pct(st.chainChance), fmt: 'pct', icon: '⚡', tone: 'up', from: from('chainChance', 'chainCount', 'chainDmg'), note: `to ${st.chainCount} feet for ${Math.round(dmg * st.chainDmg * g)} each` });
  if (st.splashDmg > 0) dmgTiles.push(statTile('splashDmg', { num: st.splashDmg * g }));
  if (st.explodeDmg > 0) dmgTiles.push(statTile('explodeDmg', { num: st.explodeDmg * g }));
  // Echo Slice: what it's copying, in the section its copy belongs to
  for (const p of inp.pizzas.filter((q) => q.echo && !q.dead)) {
    const t: Tile = { label: p.name, num: 0, fmt: 'text', text: p.perk && p.perk !== 'echo' ? 'ECHOING' : 'NOTHING', icon: '🔁', tone: p.perk && p.perk !== 'echo' ? 'up' : 'flat', from: [pzSrc(p)], note: p.line };
    // (its section from the copied perk's text: the line is "Echoing <pizza>: <perk>")
    const txt = p.line.split(': ').slice(1).join(': ');
    echoTiles.push({ t, where: /tip|coin|crust|reroll|discount|price|shop/i.test(txt) ? 'eco' : /stun|slow|freez|frozen|knock|flee|lost|held|coil|chill|wander|soot|ink|enchant|blown|stick|stuck/i.test(txt) ? 'cc' : /slice|shield|heal|regrow|block|stomp|fresh|stale/i.test(txt) ? 'sustain' : 'damage' });
  }
  dmgTiles.push(...echoTiles.filter((e) => e.where === 'damage').map((e) => e.t));
  sections.push({ id: 'damage', title: 'Damage', icon: '👊', color: '#e5402a', sub: 'per smack, before armour', tiles: dmgTiles });

  sections.push({ id: 'auto', title: 'Automatic attacks', icon: '⚙️', color: '#ff9f1c', sub: `they hit without a smack · ${pct(auto)}% strength on ${inp.heat.name}, shown at full momentum · keep smacking and they stay at full; idle they cool to ${pct(st.momentumFloor)}%`, tiles: [], auto: autos, empty: 'Nothing attacks on its own yet. Orbiting cutters, olives, auras and timed toppings would show here.' });

  // Crowd control
  const cc: Tile[] = [];
  if (st.stunChance > 0) cc.push(statTile('stunChance', { big: true }));
  if (st.slowPct > 0) cc.push(statTile('slowPct', { big: true }));
  cc.push(statTile('knockback'));
  if (Math.abs(st.speedMult - 1) > 0.001) cc.push({ label: st.speedMult < 1 ? 'Feet slower' : 'Feet faster', num: pct(Math.abs(1 - st.speedMult)), fmt: 'pct', icon: st.speedMult < 1 ? '🐌' : '🏃', tone: tone('speedMult'), from: from('speedMult') });
  if (Math.abs(st.footHp - 1) > 0.001) cc.push(statTile('footHp'));
  if (st.freezeSlam) cc.push({ label: a && !usesMeter ? `${a.name} chills` : 'Slam freezes', num: a && !usesMeter ? 40 : 3, fmt: a && !usesMeter ? 'pct' : 'sec', icon: '⏳', tone: 'up', from: from('freezeSlam'), note: a && !usesMeter ? 'for 2s' : 'every foot' });
  if (st.slamStun) cc.push({ label: a && !usesMeter ? `${a.name} stuns` : 'Slam stuns', num: slamStunSec(inp.pizzas), fmt: 'sec', icon: '🦐', tone: 'up', from: from('slamStun') });
  for (const pr of inp.procs) {
    const cl = pr.part.acts.find((e) => e.a === 'stun' || e.a === 'freeze' || e.a === 'slow' || e.a === 'knock' || e.a === 'mark');
    if (!cl || !('at' in cl) || !('to' in cl.at)) continue;
    const u = UPGRADE_BY_ID[pr.id];
    if (!u) continue;
    const t = trigOf(pr.part);
    const when = t.t === 'every' ? `every ${r1(t.sec)}s` : t.t === 'smack' ? `${pct(t.p)}% of smacks` : t.t === 'kill' ? `${pct(t.p)}% of kills` : t.t === 'stomp' ? 'on a stomp' : 'each wave';
    const what = cl.a === 'stun' || cl.a === 'freeze' ? `${cl.a} ${whoShort(cl.at)}` : cl.a === 'slow' ? `slow ${whoShort(cl.at)} ${pct(cl.pct)}%` : cl.a === 'mark' ? `mark ${whoShort(cl.at)} ×${cl.mult}` : `knock ${whoShort(cl.at)} back`;
    // the number is how often: a share of smacks or kills, or the seconds between
    const num = t.t === 'smack' || t.t === 'kill' ? pct(t.p) : t.t === 'every' ? t.sec : 0;
    const fmt: NumFmt = t.t === 'smack' || t.t === 'kill' ? 'pct' : t.t === 'every' ? 'sec' : 'text';
    cc.push({ label: u.name, num, fmt, pre: t.t === 'every' ? 'every ' : undefined, text: t.t === 'stomp' ? 'ON A STOMP' : 'EACH WAVE', icon: u.icon, tone: 'up', from: [topSrc(u.id, pr.lvl)], note: `${t.t === 'smack' ? 'of smacks' : t.t === 'kill' ? 'of kills' : when}: ${what}` });
  }
  const perkCc: Partial<Record<PizzaPerk, (p: TablePizza) => Tile>> = {
    slowAbove: (p) => ({ label: 'Slow above', num: Math.round(atP(25, 38, p, ByStrength.Amount, 60)), fmt: 'pct', icon: '🌿', tone: 'up', from: [pzSrc(p)], note: `feet over ${p.name}` }),
    slowWait: (p) => ({ label: 'Waiting feet slow', num: Math.round(10 * p.pk), fmt: 'pct', post: '/s', icon: '🐢', tone: 'up', from: [pzSrc(p)], note: `over ${p.name}, up to 60%` }),
    timeStop: () => ({ label: 'Time stop', num: Math.min(5, 3 * inp.c('timeStop')), fmt: 'sec', icon: '⏱️', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'timeStop').map(pzSrc), note: 'feet frozen as each wave starts' }),
    firstFreeze: (p) => ({ label: 'First stomper frozen', num: atP2(2, 3, p), fmt: 'sec', icon: '🐟', tone: 'up', from: [pzSrc(p)] }),
    slipStomp: (p) => ({ label: 'Stompers slip', num: atP2(0.5, 0.8, p), fmt: 'sec', icon: '🍅', tone: 'up', from: [pzSrc(p)], note: `on ${p.name}` }),
    stickyStomp: (p) => ({ label: 'Sticky stompers', num: Math.round(40 * p.pk), fmt: 'pct', icon: '🍯', tone: 'up', from: [pzSrc(p)], note: 'slower for 3s' }),
    honeyStomp: (p) => ({ label: 'Hot honey', num: Math.round(40 * p.pk), fmt: 'pct', icon: '🍯', tone: 'up', from: [pzSrc(p)], note: `stompers slowed and burn ${Math.round(dmg * p.pk)}/s` }),
    frostFire: (p) => ({ label: 'Fire and ice', num: atP2(1.5, 2, p), fmt: 'sec', icon: '🧊', tone: 'up', from: [pzSrc(p)], note: 'stompers frozen, then burned' }),
    knockAbove: (p) => ({ label: 'Knockback above', num: 1 + 0.4 * p.pk, fmt: 'x', icon: '🌪️', tone: 'up', from: [pzSrc(p)], note: `over ${p.name}` }),
    fondueStick: (p) => ({ label: 'Stuck in fondue', num: atP2(0.3, 0.5, p), fmt: 'sec', icon: '🫕', tone: 'up', from: [pzSrc(p)], note: `stompers of ${p.name}` }),
    roofKnock: (p) => ({ label: 'Knockback above', num: 1 + 0.08 * p.pk, fmt: 'x', icon: '🌿', tone: 'up', from: [pzSrc(p)], note: `over ${p.name}` }),
    stoneStomp: (p) => ({ label: 'Turned to stone', num: atP2(1, 1.5, p), fmt: 'sec', icon: '🗿', tone: 'up', from: [pzSrc(p)], note: `once a wave a stomp on ${p.name} is blocked, its stomper stunned` }),
    danceBeat: () => ({ label: 'Dance beat', num: Math.round(30 / Math.max(1e-6, inp.c('danceBeat'))), fmt: 'sec', pre: 'every ', icon: '🪩', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'danceBeat').map(pzSrc), note: 'every foot 30% slower for 2s' }),
    inkSpray: (p) => ({ label: 'Ink spray', num: atP2(1.5, 2.5, p), fmt: 'sec', icon: '🦑', tone: 'up', from: [pzSrc(p)], note: 'smacked feet lose their lane and wander' }),
    snowball: (p) => ({ label: 'Snowball', num: p.enhanced ? 5 : 8, fmt: 'int', pre: 'every ', post: ' smacks', icon: '☃️', tone: 'up', from: [pzSrc(p)], note: 'freezes the foot nearest the table 2s' }),
    pieSplat: (p) => ({ label: 'Pie splat', num: atP2(1, 1.5, p), fmt: 'sec', icon: '🥧', tone: 'up', from: [pzSrc(p)], note: 'kills leave a splat; the next foot on it slips' }),
    // the Legendaries (step 5): Silver Service's tray
    hearthRoar: () => ({ label: 'Hearth roar', num: Math.round(25 / Math.max(1e-6, inp.c('hearthRoar'))), fmt: 'sec', pre: 'every ', icon: '🔥', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'hearthRoar').map(pzSrc), note: 'every foot stunned 2s (bosses slowed), then every hit +30% for 4s' }),
    silverTray: () => ({ label: 'Silver service', num: r1(15 / Math.max(1e-6, inp.c('silverTray'))), fmt: 'sec', pre: 'every ', icon: '🍽️', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'silverTray').map(pzSrc), note: 'a silver tray bats every diving foot back up' }),
    steamVent: () => ({ label: 'Steam vents', num: r1(20 / Math.max(1e-6, inp.c('steamVent'))), fmt: 'sec', pre: 'every ', icon: '♨️', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'steamVent').map(pzSrc), note: 'every diving foot blown back up' }),
    sootAbove: (p) => ({ label: 'Lost in soot', num: atP2(2, 3, p), fmt: 'sec', icon: '🧹', tone: 'up', from: [pzSrc(p)], note: `feet arriving over ${p.name} can't dive` }),
    mazeLost: (p) => ({ label: 'Lost in the maze', num: atP2(2, 3, p), fmt: 'sec', pre: '+', icon: '🌀', tone: 'up', from: [pzSrc(p)], note: `feet that stomp ${p.name} dive later, in another lane` }),
    sirenSong: () => ({ label: "Siren's song", num: r1(25 / Math.max(1e-6, inp.c('sirenSong'))), fmt: 'sec', pre: 'every ', icon: '🧜', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'sirenSong').map(pzSrc), note: 'every foot enchanted 1.5s (bosses slowed)' }),
    harpyGust: (p) => ({ label: 'Harpy gust', num: Math.round(atP(100, 150, p)), fmt: 'int', post: 'px', icon: '🪶', tone: 'up', from: [pzSrc(p)], note: `every 5s, feet over ${p.name} blown back up` }),
    whirlpool: () => ({ label: 'Whirlpool', num: pct(Math.min(0.4, 0.1 * inp.c('whirlpool'))), fmt: 'pct', icon: '🌊', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'whirlpool').map(pzSrc), note: 'of smacks stun the foot 1.5s' }),
    fenrirHowl: (p) => ({ label: "Fenrir's howl", num: 0, fmt: 'text', text: 'ON A LOSS', icon: '🐺', tone: 'up', from: inp.pizzas.filter((q) => q.perk === 'fenrirHowl').map(pzSrc), note: `a pizza lost: every foot flees to the top${inp.pizzas.some((q) => q.perk === 'fenrirHowl' && q.enhanced) || p.enhanced ? ', stunned 1s' : ''}` }),
    serpentCoil: (p) => ({ label: "Serpent's coil", num: atP2(3, 4.5, p), fmt: 'sec', icon: '🐍', tone: 'up', from: [pzSrc(p)], note: `the first foot to dive on ${p.name} each wave, held` }),
    disarm: (p) => ({ label: 'Disarm', num: atP2(3, 5, p), fmt: 'sec', icon: '🫒', tone: 'up', from: [pzSrc(p)], note: 'smacked feet above lose their trait' }),
  };
  const seenCc = new Set<PizzaPerk>();
  for (const p of inp.pizzas) {
    if (!p.perk || !perkCc[p.perk]) continue;
    if ((p.perk === 'timeStop' || p.perk === 'danceBeat' || p.perk === 'steamVent' || p.perk === 'sirenSong' || p.perk === 'whirlpool' || p.perk === 'fenrirHowl' || p.perk === 'silverTray' || p.perk === 'hearthRoar') && seenCc.has(p.perk)) continue;
    seenCc.add(p.perk);
    cc.push(perkCc[p.perk]!(p));
  }
  if (tk(Trick.ColdFeet).lvl) cc.push({ label: 'Cold Feet', num: 5, fmt: 'sec', icon: '🧦', tone: 'up', from: [topSrc(tk(Trick.ColdFeet).id, 1)], note: 'half speed as each wave starts' });
  cc.push(...echoTiles.filter((e) => e.where === 'cc').map((e) => e.t));
  sections.push({ id: 'cc', title: 'Crowd control', icon: '🧊', color: '#4cc9f0', sub: 'stuns, slows and shoves', tiles: cc, empty: 'Nothing stuns or slows feet yet.' });

  // Economy
  const eco: Tile[] = [];
  const tipX = st.coinMult * st.heatTips;
  eco.push({ label: 'Tips from feet', num: st.coinMult, fmt: 'x', icon: '🪙', tone: tone('coinMult'), from: from('coinMult'), note: [st.coinMult >= TIP_MULT_CAP - 1e-6 ? 'at the ×2.5 cap' : '', st.heatTips !== 1 ? `×${r1(tipX)} with ${inp.heat.name}'s tips` : ''].filter(Boolean).join(' · ') || undefined, big: true });
  eco.push({ label: inp.inWave ? 'This wave clear pays' : 'Next wave clear pays', num: inp.clearBonus, fmt: 'int', post: ' tips', icon: '🏁', tone: st.coinsPerWave > 0 ? 'up' : 'flat', from: from('coinsPerWave'), note: `${Math.round(inp.clearBonus * 1.5)} if perfect`, big: true });
  const tunas = inp.pizzas.filter((p) => p.perk === 'wave5Tips');
  if (tunas.length) {
    eco.push({ label: 'Tuna Time', num: Math.round(tunas.reduce((t, p) => t + tunaTips(inp.wave, p.enhanced) * p.x, 0)), fmt: 'int', post: ' tips', icon: '🐟', tone: 'up', from: tunas.map(pzSrc), note: `at the end of wave ${inp.wave}` });
  }  // Act 10: The Proprietor's Deed's tips (+50% on every kill, × the table's strength; never a boss's Ghost echo or a
  // twin) and its free card a shop (Stat.FreeItem), from its declarations (ACT10)
  const deed = inp.c('deedTips');
  if (deed > 0) eco.push({ label: 'Proprietor’s tips', num: Math.round((1 + ACT10.deedTips * deed) * 100) / 100, fmt: 'x', icon: '📜', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'deedTips').map(pzSrc), note: 'every kill pays this much more (a boss’s Ghost echo or twin: only its tenth)' });
  if (st.freeItem) eco.push({ label: 'Free card', num: 0, fmt: 'text', text: 'EVERY SHOP', icon: '🎁', tone: 'up', from: from('freeItem'), note: 'one topping card on the house in every shop (never the Exclusive Menu’s): bought, it’s gone for the shop' });

  // Golden Fleece: bosses and mini-bosses pay more
  const fleece = inp.c('goldenFleece');
  if (fleece > 0) eco.push({ label: 'Boss tips', num: pct(0.5 * fleece), fmt: 'pct', pre: '+', icon: '🐏', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'goldenFleece').map(pzSrc), note: 'from bosses and mini-bosses' });
  const fritto = inp.c('lossTips');
  if (fritto > 0) eco.push({ label: 'After a lost slice', num: pct(0.12 * fritto), fmt: 'pct', pre: '+', icon: '🦑', tone: inp.lossTips ? 'up' : 'flat', from: inp.pizzas.filter((p) => p.perk === 'lossTips').map(pzSrc), note: inp.lossTips ? `tips ${inp.inWave ? 'this' : 'next'} wave` : 'tips the wave after a slice is lost' });
  const tarte = inp.pizzas.filter((p) => p.perk === 'waveTips');
  if (tarte.length) eco.push({ label: 'Wave start', num: tarte.reduce((t, p) => t + Math.round(6 * p.pk), 0), fmt: 'int', pre: '+', post: ' tips', icon: '🏘️', tone: 'up', from: tarte.map(pzSrc), note: 'as every wave starts' });
  if (st.goldenTouch > 0) eco.push(statTile('goldenTouch'));
  if (st.quickTips > 0) eco.push(statTile('quickTips'));
  for (const pr of inp.procs) {
    const tp = pr.part.acts.find((e): e is Extract<ActionData, { a: 'tips' }> => e.a === 'tips');
    const u = UPGRADE_BY_ID[pr.id];
    if (!tp || !u || tp.pay.p !== 'fixed') continue;
    const t = trigOf(pr.part);
    eco.push({ label: u.name, num: Math.round(tp.pay.n * st.heatTips), fmt: 'int', pre: '+', post: ' tips', icon: u.icon, tone: 'up', from: [topSrc(u.id, pr.lvl)], note: t.t === 'kill' ? `${pct(t.p)}% of kills` : t.t === 'wave' ? 'each wave' : t.t === 'every' ? `every ${r1(t.sec)}s` : 'sometimes' });
  }
  if (st.luck > 0) eco.push(statTile('luck'));
  if (st.freeRerolls > 0) eco.push(statTile('freeRerolls'));
  if (st.shopDiscount !== 0) eco.push({ label: st.shopDiscount > 0 ? 'Topping discount' : 'Topping surcharge', num: pct(Math.abs(Math.min(0.6, st.shopDiscount))), fmt: 'pct', icon: '🏷️', tone: tone('shopDiscount'), from: from('shopDiscount') });
  if (st.consumableDiscount > 0) eco.push(statTile('consumableDiscount'));
  if (st.counterDiscount > 0 || st.counterMult !== 1) eco.push({ label: 'Pizza counter', num: (1 - st.counterDiscount) * st.counterMult, fmt: 'x', icon: '🍕', tone: (1 - st.counterDiscount) * st.counterMult <= 1 ? 'up' : 'down', from: from('counterDiscount', 'counterMult'), note: 'prices' });
  if (st.rerollLess > 0 || st.rerollMult !== 1) eco.push({ label: 'Rerolls', num: st.rerollMult, fmt: 'x', icon: '🔄', tone: st.rerollMult > 1 ? 'down' : 'up', from: from('rerollLess', 'rerollMult'), note: st.rerollLess ? `${st.rerollLess} tips off each` : undefined });
  // the shop's card count: how many topping cards a shop deals now (toppings that add or take away cards, and Mac &
  // Cheese's extra one-use card), against the usual
  const macs = st.extraConsumable > 0 ? inp.pizzas.filter((p) => p.perk === 'extraConsumable') : [];
  // (a Mac & Cheese whose perk is off, stale, frozen, possessed or eaten, deals no extra card: say so rather than leave it a mystery)
  const offMacs = inp.pizzas.filter((p) => PIZZA_BY_ID[p.id]?.perk === 'extraConsumable' && !p.perk);
  const p0 = (p: TablePizza) => (p.dead ? 'is eaten' : p.stale ? 'is stale' : p.possessed ? 'is possessed' : 'is frozen');
  if (st.cardDelta !== 0 || st.extraConsumable > 0 || st.guaranteedEpic > 0 || offMacs.length) {
    const { now, base: usual } = inp.shopCards;
    const src = [...from('cardDelta', 'extraConsumable', 'guaranteedEpic', 'exclusiveDiscount'), ...macs.map(pzSrc).filter((m) => !from('extraConsumable').some((o) => o.key === m.key)), ...offMacs.map((p) => ({ ...pzSrc(p), tone: 'flat' as const }))];
    const dealt = inp.shopCards.dealt;
    // (Exclusive Menu: its guaranteed card, and what's off it)
    const sure = Math.min(now, st.guaranteedEpic);
    const exclusive = sure > 0 ? ` · ${sure} card${sure === 1 ? '' : 's'} a shop: Epic or better${st.exclusiveDiscount > 0 ? `, ${pct(st.exclusiveDiscount)}% off` : ''} (not after a reroll)` : '';
    const note = `${usual} normally${exclusive}${st.extraConsumable > 0 ? ` · ${st.extraConsumable} of them a one-use card (when one is free to deal)` : ''}${dealt !== null && dealt !== now ? ` · this shop dealt ${dealt}: cards are dealt as a shop opens, so this counts from the next shop` : ''}${offMacs.length ? ` · ${offMacs.map((p) => p.name).join(', ')} ${p0(offMacs[0])}: no extra card until it's back` : ''}`;
    eco.push({ label: 'Cards per shop', num: now, fmt: 'int', icon: '🃏', tone: now > usual ? 'up' : now < usual ? 'down' : 'flat', from: src, note });
  }
  if (st.goldenDiscount > 0) eco.push(statTile('goldenDiscount'));
  // selling: what a sale pays of what you paid (the heat's rate and any sell bonuses, up to the most a sale can pay)
  const sales = 1 + Math.max(0, Math.round(st.sellExtra));
  const salesWords = sales === 1 ? 'one topping and one pizza a shop' : `${sales} toppings and ${sales} pizzas a shop`;
  eco.push({ label: 'Sales pay', num: pct(Math.min(st.heatSell + st.sellRate, Math.max(1, st.sellCap))), fmt: 'pct', icon: '🤝', tone: st.heatSell + st.sellRate > STAT_DEFS.heatSell.base ? 'up' : st.heatSell + st.sellRate < STAT_DEFS.heatSell.base ? 'down' : 'flat', from: from('heatSell', 'sellRate', 'sellCap', 'sellExtra'), note: `of what you paid (a pizza less for missing slices and freshness), up to ${pct(Math.max(1, st.sellCap))}% of it · ${salesWords}` });
  if (st.sellExtra > 0) eco.push(statTile('sellExtra'));
  if (st.taglioSell) eco.push({ ...statTile('taglioSell'), note: 'of what you paid, whatever the heat (sell bonuses on top), less for missing slices and freshness' });
  // The Appraiser (a Legendary topping): sales up to 125% of what you paid, and the levels a sale carries
  const appraiserLvl = inp.owned.appraiser ?? 0;
  if (appraiserLvl > 0) {
    const sealed = inp.pizzas.find((q) => q.appraised && !q.dead);
    const carry = inp.carry ?? 0;
    eco.push({ label: 'The Appraiser', num: pct(Math.max(1, st.sellCap)), fmt: 'pct', pre: 'up to ', icon: '🧐', tone: 'up', from: [topSrc('appraiser', appraiserLvl), ...(sealed ? [pzSrc(sealed)] : [])], note: `of what you paid a sale can fetch (+25% on every sale) · ${carry > 0 ? `${carry} level${carry === 1 ? '' : 's'} from a topping sold here wait${carry === 1 ? 's' : ''} for the next topping you buy in this shop that levels up (gone when it closes)` : 'a topping sold passes its levels to the next topping you buy that shop'}${sealed ? ` · its seal is on ${sealed.name}, your pizza that sells for the most` : ''}` });
  }
  if (st.crustBonus > 0 || st.endCrustMult > 0) eco.push({ label: 'End-of-run crusts', num: pct(st.crustBonus + st.endCrustMult), fmt: 'pct', pre: '+', icon: '🥧', tone: 'up', from: from('crustBonus', 'endCrustMult') });
  if (st.scoreMult !== 1) eco.push(statTile('scoreMult'));
  if (st.comboBonus !== 0) eco.push(statTile('comboBonus'));
  if (st.eventTips > 0) eco.push(statTile('eventTips'));
  if (st.noEvents) eco.push({ label: 'Wave events', num: 0, fmt: 'text', text: 'OFF', icon: '🚫', tone: 'down', from: from('noEvents') });
  else if (st.eventAlways || st.eventMult !== 1) eco.push({ label: 'Wave events', num: st.eventMult, fmt: st.eventAlways ? 'text' : 'x', text: st.eventAlways ? 'EVERY WAVE' : undefined, icon: '🎪', tone: st.eventAlways || st.eventMult > 1 ? 'up' : 'down', from: from('eventMult', 'eventAlways') });
  if (st.shinyMult !== 1) eco.push({ label: 'Shiny feet', num: st.shinyMult, fmt: 'x', icon: '✨', tone: 'up', from: from('shinyMult', 'shinyCrusts'), note: st.shinyCrusts ? `${st.shinyCrusts} crusts each` : undefined });
  eco.push(...echoTiles.filter((e) => e.where === 'eco').map((e) => e.t));
  sections.push({ id: 'eco', title: 'Economy', icon: '🪙', color: '#ffbf1f', sub: 'tips, coins and crusts', tiles: eco });

  // Sustain
  const sus: Tile[] = [];
  const regrow = st.regenPerWave + st.regenAll;
  if (regrow > 0) sus.push({ label: 'Regrowth each wave', num: regrow, fmt: 'int', pre: '+', post: regrow === 1 ? ' slice' : ' slices', icon: '🌱', tone: 'up', from: from('regenPerWave', 'regenAll'), note: 'on every pizza', big: true });
  if (st.healWeakest > 0) sus.push({ label: 'Patch the weakest', num: st.healWeakest, fmt: 'int', pre: '+', post: st.healWeakest === 1 ? ' slice' : ' slices', icon: '🩹', tone: 'up', from: from('healWeakest'), note: 'after each wave', big: true });
  const perkShield = inp.pizzas.filter((p) => p.perk === 'shield');
  if (st.shields > 0 || perkShield.length) sus.push({ label: 'Stomp shields', num: st.shields, fmt: 'int', post: ' each', icon: '🧀', tone: tone('shields'), from: [...from('shields'), ...perkShield.map(pzSrc)], note: `every pizza, every wave${perkShield.length ? ' · +1 on Quattro Formaggi' : ''}${tk(Trick.CrustArmour).lvl ? ` · +${tk(Trick.CrustArmour).lvl} in boss waves` : ''}` });
  if (st.shrugChance > 0) sus.push(statTile('shrugChance'));
  if (st.traps > 0) sus.push({ label: 'Mousetraps', num: Math.round(100 * auto * g), fmt: 'int', icon: '🪤', tone: 'up', from: from('traps'), note: `${st.traps} under every pizza each wave, + stun` });
  if (st.stompBurn > 0) sus.push(statTile('stompBurn', { num: st.stompBurn * auto * g }));
  if (st.stompExtra > 0) sus.push(statTile('stompExtra'));
  // (freshness is off on Mild: nothing to show there)
  if (st.freshDrain <= 0) claim('freshBonus', 'freshLoss');
  else {
    if (st.freshBonus !== 0) sus.push(statTile('freshBonus'));
    // Sacrifice's extra staling: what every pizza loses a wave, all told
    if (st.freshLoss > 0) sus.push(statTile('freshLoss', { note: `every pizza, each wave: ${st.freshLoss} on top of the heat's ${Math.round(st.freshDrain * 10) / 10} (reheat in the shop)` }));
  }
  const sand = inp.pizzas.filter((p) => p.perk === 'sandWall');
  if (sand.length) sus.push({ label: 'Sand wall', num: sand.reduce((n, p) => n + (p.enhanced ? 3 : 2), 0), fmt: 'int', post: ' stomps', icon: '🏰', tone: 'up', from: sand.map(pzSrc), note: 'blocked each wave, on any pizza' });
  // the Legendaries (step 5): Nonna's ladle and The First Bake
  const ladle = inp.pizzas.filter((p) => p.perk === 'nonnaLadle' && !p.dead);
  if (ladle.length) {
    const n = ladle.reduce((k, p) => k + (p.enhanced ? 2 : 1), 0);
    sus.push({ label: "Nonna's ladle", num: n, fmt: 'int', post: n === 1 ? ' stomp a wave' : ' stomps a wave', icon: '🥄', tone: 'up', from: ladle.map(pzSrc), note: `the first stomps on any pizza blocked, the foot takes ×5 (a Legendary's damage scales with the heat: ${Math.round(5 * (inp.heat.legend ?? 1) * 10) / 10} smacks on ${inp.heat.name})` });
  }
  // Act 2: Sandcastle Citadel's walls and Tidal Tiki's tide
  const cit = inp.pizzas.filter((p) => p.perk === 'citadelWall' && !p.dead);
  if (cit.length) {
    const n = cit.reduce((k, p) => k + (p.enhanced ? 4 : 3), 0);
    sus.push({ label: 'The citadel', num: n, fmt: 'int', post: ' stomps', icon: '🏰', tone: 'up', from: cit.map(pzSrc), note: 'blocked each wave, on any pizza (after the sand wall)' });
  }
  const tiki = inp.pizzas.filter((p) => p.perk === 'tidalWash' && !p.dead);
  if (tiki.length) {
    const every = tiki.some((p) => p.enhanced) ? 3 : 4;
    sus.push({ label: 'Tidal Tiki', num: tiki.length, fmt: 'int', pre: '+', post: tiki.length === 1 ? ' slice' : ' slices', icon: '🌊', tone: 'up', from: tiki.map(pzSrc), note: `every pizza, every ${every === 3 ? '3rd' : '4th'} wave, as the tide washes every foot back up` });
  }
  const bake = inp.pizzas.filter((p) => p.perk === 'firstBake' && !p.dead);
  if (bake.length) {
    const n = bake.some((p) => p.enhanced) ? 2 : 1;
    sus.push({ label: 'The First Bake', num: n, fmt: 'int', pre: '+', post: n === 1 ? ' slice over max' : ' slices over max', icon: '🔥', tone: 'up', from: bake.map(pzSrc), note: `once a run on every pizza${st.freshDrain > 0 ? ', and every pizza starts each wave fresh' : ''}` });
  }
  // Act 4: Cathedral Crust's stone (each pizza's first stomp a wave; an enhanced one two; copies add)
  // (the pizzas granting it: p.perk is the perk granted now, none while stale, frozen, possessed or eaten)
  const cath = inp.pizzas.filter((p) => p.perk === 'stoneFirst' && !p.dead && !p.stale && !p.frozen && !p.possessed);
  if (cath.length) {
    const n = cath.reduce((k, p) => k + (p.enhanced ? ACT4.stones.enhanced : ACT4.stones.plain), 0);
    sus.push({ label: 'Set in stone', num: n, fmt: 'int', post: n === 1 ? ' stomp a pizza' : ' stomps a pizza', icon: '⛪', tone: 'up', from: cath.map(pzSrc), note: `each wave, the first on every pizza blocked (piercing ones too); the foot turned to stone ${ACT4.stoned}s` });
  }
  // Act 6: The Witching Hour's rewinds (one a wave for each pizza granting it, an enhanced one two) and Yeti's Igloo's
  // blocks (each pizza's igloo on boss waves: 2 for each pizza granting it, an enhanced one 3)
  const live = (perk: string) => inp.pizzas.filter((p) => p.perk === perk && !p.dead && !p.stale && !p.frozen && !p.possessed);
  const clocks = live('stompRewind');
  if (clocks.length) {
    const n = clocks.reduce((k, p) => k + (p.enhanced ? ACT6.rewinds.enhanced : ACT6.rewinds.plain), 0);
    sus.push({ label: 'Stomps rewound', num: n, fmt: 'int', post: ' a wave', icon: '⏳', tone: 'up', from: clocks.map(pzSrc), note: `a stomp that lands is turned back ${ACT6.rewindAfter}s later: its slices come back and the foot goes back up` });
  }
  const forts = live('bossIgloo');
  if (forts.length) {
    const n = forts.reduce((k, p) => k + (p.enhanced ? ACT6.igloo.enhanced : ACT6.igloo.plain), 0);
    sus.push({ label: 'Yeti’s igloo', num: n, fmt: 'int', post: n === 1 ? ' stomp a pizza' : ' stomps a pizza', icon: '🧊', tone: 'up', from: forts.map(pzSrc), note: 'on boss waves, every pizza’s igloo blocks them before its stomp shields (piercing stomps go through)' });
  }
  // Act 8: Bifröst Rainbow's bridges (each links 2 pizzas, an enhanced one 3) and Valhalla Feast's feast (once a run)
  const bridges = live('bifrostSplit');
  if (bridges.length) {
    const n = bridges.reduce((k, p) => k + (p.enhanced ? ACT8.links.enhanced : ACT8.links.plain), 0);
    sus.push({ label: 'Bifröst bridge', num: n, fmt: 'int', post: ' pizzas linked', icon: '🌈', tone: 'up', from: bridges.map(pzSrc), note: 'up to this many (as each wave starts, the weakest and the strongest; fewer pies, fewer links): a stomp on one is split across them, and a share that would finish one crosses to the other' });
  }
  const feasts = live('valhallaRegrow');
  if (feasts.length) sus.push({ label: inp.feastUsed ? 'Valhalla feast (spent)' : 'Valhalla feast', num: inp.feastUsed ? 0 : 1, fmt: 'int', post: ' a run', icon: '🍖', tone: inp.feastUsed ? 'flat' : 'up', from: feasts.map(pzSrc), note: inp.feastUsed ? 'its feast has been held this run' : `when a pizza is lost for good, every other pizza regrows to full and is freshened${feasts.some((p) => p.enhanced) ? ', with a stomp shield each' : ''}` });
  // Act 10: The Very First Slice's last stand (once a run) and the boost to every other perk (with Napoletana's)
  const slices = inp.pizzas.filter((p) => p.id === 'veryfirstslice');
  if (slices.length) sus.push({ label: inp.sliceUsed ? 'Last stand (spent)' : 'Last stand', num: inp.sliceUsed ? 0 : 1, fmt: 'int', post: ' a run', icon: '🌅', tone: inp.sliceUsed ? 'flat' : 'up', from: slices.map(pzSrc), note: inp.sliceUsed ? 'the table has survived its loss this run' : `the table's last loss: every pizza comes back on ${slices.some((p) => p.enhanced) ? ACT10.firstSlices.enhanced : ACT10.firstSlices.plain} slice${slices.some((p) => p.enhanced) ? 's' : ''}, fresh, and every foot is thrown back up (if it fell with its perk on)` });
  if (inp.boost > 1.001) sus.push({ label: 'Every other perk', num: Math.round(inp.boost * 100) / 100, fmt: 'x', icon: '✨', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'firstSlice' || p.perk === 'perkBoost').map(pzSrc), note: 'every perk that grows with its strength (its amounts, chances and timers), not its counts or once-a-run moments' });
  // Act 5: Brain Freeze's freezes (one a wave for each pizza granting it)
  const freeze = inp.pizzas.filter((p) => p.perk === 'brainFreeze' && !p.dead && !p.stale && !p.frozen && !p.possessed);
  if (freeze.length) {
    const secs = [...new Set(freeze.map((p) => r1(atStrength(ACT5.frozen, p.enhanced, p.x))))].join('s or ');
    sus.push({ label: 'Brain freeze', num: freeze.length, fmt: 'int', post: ' a wave', icon: '🥤', tone: 'up', from: freeze.map(pzSrc), note: `when a pizza drops to ${ACT5.freezeAt} slices, every foot is frozen ${secs}s; bosses only chill (${Math.round(ACT5.chill * 100)}% for ${ACT5.chillFor}s)` });
  }
  const waltz = inp.c('ghostAlly');
  if (waltz > 0) sus.push({ label: 'Friendly ghosts', num: pct(Math.min(0.6, 0.15 * waltz)), fmt: 'pct', icon: '👻', tone: 'up', from: inp.pizzas.filter((p) => p.perk === 'ghostAlly').map(pzSrc), note: `of kills rise; each blocks a stomp${inp.ghosts ? ` (${inp.ghosts} on guard)` : ''}` });
  for (const p of inp.pizzas) if (p.perk === 'halfStomp') sus.push({ label: 'Half-slice stomps', num: p.enhanced ? 2 : 1, fmt: 'int', post: ' a wave', icon: '🧀', tone: 'up', from: [pzSrc(p)], note: `the first on ${p.name} take half a slice` });
  for (const p of inp.pizzas) if (p.perk === 'regen') sus.push({ label: 'Regrows a slice', num: atP2(20, 13, p, ByStrength.Pace), fmt: 'sec', pre: 'every ', icon: '🥗', tone: 'up', from: [pzSrc(p)], note: p.name });
  for (const pr of inp.procs) {
    const e = pr.part.acts.find((x) => x.a === 'heal' || x.a === 'shield');
    const u = UPGRADE_BY_ID[pr.id];
    if (!e || !u || (e.a !== 'heal' && e.a !== 'shield')) continue;
    sus.push({ label: u.name, num: e.n, fmt: 'int', pre: '+', post: e.a === 'heal' ? ' slice' : ' shield', icon: u.icon, tone: 'up', from: [topSrc(u.id, pr.lvl)], note: `each wave · ${e.to.to === 'everyPizza' ? 'every pizza' : 'the weakest pizza'}` });
  }
  for (const id of inp.armed) {
    const u = UPGRADE_BY_ID[id];
    if (u) sus.push({ label: u.name, num: 0, fmt: 'text', text: 'READY', icon: u.icon, tone: 'up', from: [topSrc(id, 1)], note: cardText(u, 1).up });
  }
  sus.push(...echoTiles.filter((e) => e.where === 'sustain').map((e) => e.t));
  sections.push({ id: 'sustain', title: 'Sustain', icon: '💚', color: '#3f9a2e', sub: 'heals, regrowth and protection', tiles: sus, empty: 'Nothing heals or shields your pizzas yet. Slow Proof, Mozzarella Shield and friends would show here.' });

  // Peel and super
  const ps: Tile[] = [];
  const meterTiles = usesMeter;
  if (meterTiles) {
    ps.push({ label: a ? a.name : 'Peel Slam', num: slamHit, fmt: 'int', icon: '🏓', img: a ? inp.peel.img : undefined, tone: 'up', from: a ? [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up', tip: describeAbility(a) }] : from('damage'), note: a ? (slamHit > 0 ? 'damage per fire, as written' : describeAbility(a)) : 'to every foot on screen', big: true });
    ps.push({ label: 'Meter per smack', num: meterPerHit * hits * 100, fmt: 'dec', post: '%', icon: '🔋', tone: tone('superGain'), from: from('superGain'), note: `full in about ${smacksToFill} smacks${fillSec ? ` · ${Math.round(fillSec)}s at your pace` : ''}`, big: true });
    if (st.superStart > 0) ps.push({ label: 'Starts each wave', num: pct(Math.min(1, st.superStart)), fmt: 'pct', icon: '🍫', tone: 'up', from: from('superStart'), note: 'charged' });
    if (inp.inWave) ps.push({ label: 'Meter now', num: pct(inp.meter), fmt: 'pct', icon: '⚡', tone: 'flat', from: [] });
  } else if (a) {
    ps.push({ label: a.name, num: 0, fmt: 'text', text: a.kind === 'always' ? 'ALWAYS ON' : a.kind === 'every' ? `EVERY ${r1((a.seconds ?? 0) / passiveBoost(st.superGain).timer)}s` : 'PASSIVE', icon: '✨', img: inp.peel.img, tone: 'up', from: [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up', tip: describeAbility(a) }], note: describeAbility(a), big: true });
    if (st.superGain !== 1 && (a.kind === 'every' || a.kind === 'smack' || a.kind === 'kill')) ps.push({ label: a.kind === 'every' ? 'Fires faster' : 'More likely', num: a.kind === 'every' ? passiveBoost(st.superGain).timer : passiveBoost(st.superGain).chance, fmt: 'x', icon: '🔋', tone: tone('superGain'), from: from('superGain') });
  }
  if (a && meterTiles) ps.push({ label: 'What it does', num: 0, fmt: 'text', text: a.kind === 'auto' ? 'AUTO' : 'ACTIVE', icon: '📜', tone: 'flat', from: [], note: describeAbility(a) });
  if (inp.hero.smack !== 1) ps.push({ label: 'Hero smacks', num: inp.hero.smack, fmt: 'x', icon: '🦸', tone: inp.hero.smack > 1 ? 'up' : 'down', from: [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up' }] });
  if (inp.hero.reach !== 1) ps.push({ label: 'Hero reach', num: inp.hero.reach, fmt: 'x', icon: '📏', tone: inp.hero.reach > 1 ? 'up' : 'down', from: [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up' }] });
  if (inp.hero.meter !== 1) ps.push({ label: 'Hero meter', num: inp.hero.meter, fmt: 'x', icon: '🔋', tone: inp.hero.meter > 1 ? 'up' : 'down', from: [{ key: 'peel', name: inp.peel.name, img: inp.peel.img, tone: 'up' }] });
  sections.push({ id: 'peel', title: 'Peel and super', icon: '🏓', color: '#b06bff', sub: inp.peel.name, tiles: ps });

  // The heat: every one of its numbers (its effects, Source.Heat: src/data/heatEffects.ts), each up or down from
  // Regular's (the game as designed)
  const regular = heatStats('regular');
  const heatChip = inp.source(Source.Heat(inp.heat.id));
  const heatTiles: Tile[] = STAT_KEYS.filter((k) => STAT_DEFS[k].section === StatSection.Heat).map((k) => {
    const t = toneOf(k, st[k] as number | boolean, regular[k] as number | boolean);
    const chips = from(k).map((c) => (c.key === heatChip?.key ? { ...c, tone: t } : c));
    return statTile(k, { tone: t, from: chips.length || !heatChip ? chips : [{ ...heatChip, tone: t }] });
  });
  sections.push({ id: 'heat', title: 'Heat', icon: '🌶️', color: '#ff5a36', sub: `${inp.heat.name} · ${inp.heat.desc} · compared with Regular, the game as designed`, tiles: heatTiles });
  // The place: what it changes about play (its effects, Source.Place: src/data/placeEffects.ts; their tiles come with the
  // rest of the stats something changes, below)
  sections.push({ id: 'place', title: 'Place', icon: '📍', color: '#2a9d8f', sub: inp.place?.name ?? 'between places', tiles: [], empty: `${inp.place?.name ?? 'This place'} changes nothing about how the feet or your toppings play.` });

  const pizzas: PerkCard[] = inp.pizzas.map((p) => ({
    id: p.id,
    name: p.name,
    slices: p.slices,
    max: p.max,
    line: p.line,
    enhanced: p.enhanced,
    status: p.dead ? 'toast' : p.stale ? 'stale' : p.possessed ? 'possessed' : p.frozen ? 'frozen' : null,
    note: perkNote(p, inp, dmg * g, auto),
    stale: p.stale,
    dead: p.dead,
  }));

  // every stat something changes gets shown: one the tiles above don't show gets its own, from its definition, in
  // its section (Mac & Cheese's extra card went unseen before stats had definitions)
  for (const k of STAT_KEYS) {
    if (shown.has(k)) continue;
    const parts = (inp.breakdown[k]?.parts ?? []).filter((p) => p.source !== CAP_SOURCE);
    if (!parts.length && st[k] === base[k]) continue;
    const sec = sections.find((x) => x.id === STAT_DEFS[k].section);
    if (!sec) continue;
    // (the Greek gods' home ground does nothing for any other peel: shown flat, not as a boost)
    if (k === 'homeGround' && !inp.peel.greek) sec.tiles.push(statTile(k, { tone: 'flat', from: from(k).map((c) => ({ ...c, tone: 'flat' })), note: 'for a Greek god peel only: yours isn’t one' }));
    else sec.tiles.push(statTile(k));
  }
  // the safety net for what isn't a stat: a topping you own that no tile names (a trick the scene runs by itself)
  const chips = new Set(sections.flatMap((x) => [...x.tiles, ...(x.auto ?? [])].flatMap((t) => t.from.map((f) => f.key))));
  const unnamed = Object.entries(inp.owned).filter(([id, lvl]) => lvl > 0 && UPGRADE_BY_ID[id] && kindOf(UPGRADE_BY_ID[id]) !== UpgradeKind.Consumable && !chips.has(Source.Topping(id)));
  if (unnamed.length)
    sections.push({ id: 'more', title: 'More effects', icon: '✨', color: '#8a7f72', sub: 'toppings that work in play', tiles: unnamed.map(([id, lvl]) => {
      const s = topSrc(id, lvl);
      return { label: UPGRADE_BY_ID[id].name, num: 0, fmt: 'text', text: 'ON', icon: s.icon ?? '✨', tone: 'up', from: [s], note: s.tip };
    }) });
  return {
    perSmack,
    smackExtras,
    pace,
    paceFrom,
    smackDps,
    autoDps,
    momentumFloor: st.momentumFloor,
    autoWaiting,
    total: totalDps,
    measured,
    bars,
    barsLabel,
    sections,
    pizzas,
    heat: inp.heat.name,
    feet: feetAround,
    feetMeasured: !!span && span.feetSec > 0,
  };
}

/** A topping as a "from:" chip: its icon, name and level, and its text at that level. */
export function topSrc(id: string, lvl: number): Src {
  const u = UPGRADE_BY_ID[id];
  const l = Math.max(1, lvl);
  return { key: Source.Topping(id), name: u ? `${u.name}${u.maxLevel > 1 ? ` LV${l}` : ''}` : id, icon: u?.icon, tone: 'up', tip: u ? cardLine(u, l) : undefined, lvl: l };
}

/** A line on what a pizza's perk is worth right now, where there's a number to give. */
function perkNote(p: TablePizza, inp: BuildInput, dmg: number, auto: number): string | undefined {
  if (p.dead) return 'Destroyed: its perk is gone';
  if (p.stale) return 'Stale: its perk is off until it is reheated';
  if (p.possessed) return 'Possessed: every perk it has is off while the Ghost is in it';
  if (p.frozen) return 'Frozen: its perk is off for a moment';
  switch (p.perk) {
    case 'wave5Tips':
      return p.x > 1 ? `${inp.boost > 1 ? 'With Napoletana' : 'At its strength'}: ${Math.round(tunaTips(inp.wave, p.enhanced) * p.x)} tips this wave` : undefined;
    case 'meteor':
      return `Meteors hit for ${Math.round(meteor().hit * dmg)}, one every ${r1(meteor().sec / Math.max(1e-6, inp.c('meteor')))}s`;
    case 'orbitRing':
      return `Rings hit for ${Math.round(dmg * auto)}`;
    case 'erupt':
      return `Its eruption would deal ${Math.round(dmg * atP(10, 15, p))} to every foot`;
    case 'fireLane':
      return `Dragon fire: ${Math.round(dmg)} down the lane, then a ${Math.round(dmg * 0.5)}/s burn`;
    case 'meatball':
      return `Meatballs hit for ${Math.round(dmg * p.pk * auto)}`;
    case 'varietyDmg':
      return `+${Math.round(5 * inp.c('varietyDmg') * new Set(inp.pizzas.filter((q) => !q.dead).map((q) => q.id)).size)}% damage now`;
    default:
      return undefined;
  }
}
