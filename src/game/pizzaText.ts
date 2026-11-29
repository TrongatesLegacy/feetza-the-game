// A pizza's card text, generated from what it declares (docs/effects-plan.md, "Pizzas declared like toppings"): its
// plain line, and its enhanced one (Enhance a Pizza: the perk at strength 1.5, or its rules' and statuses' enhanced
// values). Every place pizza text shows reads it through perkText / enhancedText (src/content/pizzaData.ts): the table's
// label, the shop's table tiles and counter, the Pizzapedia, STATS, the toasts.
//
// - Stats, tips and table numbers read through their stat's words (src/effects/words.ts), with the run's words for the
//   peel's meter (RUN_WORDS), at strength 1 and 1.5.
// - Rules read through their rule's card words (RULE_DEFS[rule].card, src/effects/rule.ts), with the plain or the
//   enhanced value (Enh).
// - Per-hit numbers read "+15% damage to fast feet": the number's noun, then what it's for (PERHIT_WORDS below).
// - Anything else (a trigger whose one-off the kit runs, a growing number, a showpiece) is written by hand: `text` on
//   the pizza, a string or a function of what the declarations say (`auto`). A pizza whose declarations can't all be
//   said needs one, and pizzaTextAudit() says so.
// - Numbers of 10 or more are whole on the card ("+53%", not "+52.5%"); smaller ones keep one decimal ("+7.5%").
//
// pizzaTextAudit() (run by `npm run golden`, so `npm run check`) checks every hand-written text: each number in it must
// be one the pizza's declarations give on that side (the plain values for the plain line, the enhanced ones or the
// strength's for the enhanced line; as written, as a percentage, rounded as the card rounds), or one it lists in
// `scene` (a number the kit owns, read the same ways); a pizza whose declarations can't all be said with no
// hand-written side, or whose text comes out empty, is named.

import type { CondData } from '../effects/cond';
import type { ActionData } from '../effects/actions';
import { pizzaAction } from '../effects/actionWords';
import type { EffectData } from '../effects';
import type { TriggerData } from '../effects/trigger';
import { HIT_STATS, HitStat, type PerHitData } from '../effects/perHit';
import { RULE_DEFS, type RuleData } from '../effects/rule';
import type { StatData } from '../effects/stat';
import { pickEnh, type ByEnh } from '../effects/status';
import { Scope } from '../effects/trigger';
import { Unit } from '../effects/units';
import { joinPhrases, statPhrase, type Phrase } from '../effects/words';
import type { PizzaDef } from '../data/pizzaDefs';
import { RUN_WORDS } from './slamMode';
import { perkWave, setPerkWave } from '../data/perkWave';
import { CUSTOM_CARD } from './customCard';
import type { CustomId } from '../data/perkVocab';

/** What the text is made from: a pizza's declarations (and its id, for the audit). */
type Declaring = Pick<PizzaDef, 'stats' | 'table' | 'tips' | 'effects' | 'text'> & { id: string };

/** One side of a hand-written text: a string, or a function of what the declarations say there. */
export type PizzaTextLine = string | ((auto: string) => string);

/** A pizza's hand-written card text (either side may be left to the generator). */
export interface PizzaText {
  plain?: PizzaTextLine;
  enhanced?: PizzaTextLine;
  /** Numbers a hand-written side gives that the kit owns (its one-offs' numbers: a Legendary's from its ACT table,
   *  plain or Enh), so the audit knows them; each is read as a declared number is (as a percentage, enhanced…). */
  scene?: readonly (number | ByEnh<number>)[];
}

/** The strength an enhanced pizza's perk counts as (Run.recompute's 1.5). */
export const ENHANCED = 1.5;

// ——— numbers ———

/** A number as the card shows it: whole from 10 up, one decimal below. */
export const cardNumber = (n: number): number => {
  // (worked out in fractions, 22.5 can come out 22.4999…: it still shows as 23)
  const e = 1e-9 * Math.sign(n);
  return Math.abs(n) >= 10 ? Math.round(n + e) : Math.round((n + e) * 10) / 10;
};
/** Every number in a generated phrase, as the card shows it. */
const tidy = (s: string) => s.replace(/(\d+(?:\.\d+)?)/g, (m) => String(cardNumber(Number(m))));

// ——— per-hit words ———

/** What a per-hit number is for, by the condition it waits on (null: no words for it, so the pizza writes its own). */
function forWhat(c: CondData | undefined): string | null {
  if (!c) return '';
  switch (c.c) {
    case 'fast':
      return 'to fast feet';
    case 'bossKind':
      return 'to bosses';
    case 'mini':
      return 'to mini-bosses';
    case 'undead':
      return 'to ghosts and the undead';
    case 'cold':
      return 'to chilled or frozen feet';
    case 'bossWave':
      return 'on boss waves';
    case 'actStart':
      return "on an act's first wave";
    case 'nightStage':
      return 'on night stages';
    case 'afterBoss':
      return 'the wave after a boss';
    case 'fullFresh':
      return "while it's fully fresh";
    case 'full':
      return 'while it has all its slices';
    case 'near':
      return 'near it';
    case 'goldenFoot':
      return 'from golden feet';
    case 'bossLike':
      return 'from bosses and mini-bosses';
    // (a flag the kit keeps: Seaside Fritto's slice lost last wave; the others are said by their one-off's words)
    case 'flag':
      return (c as { id?: string }).id === 'lostLastWave' ? 'the wave after a slice is lost' : null;
    case 'all': {
      const parts = c.of.filter((x) => x.c !== 'smack').map(forWhat);
      return parts.some((p) => p === null) ? null : parts.join(' ');
    }
    default:
      return null;
  }
}

/** A multiplier in words: double, triple, or ×2.5. */
const times = (m: number) => (Math.abs(m - 2) < 1e-9 ? 'double' : Math.abs(m - 3) < 1e-9 ? 'triple' : `×${cardNumber(m)}`);

/** The table's rates, as a card says them. */
const RATES: Partial<Record<string, (n: number) => string>> = {
  [HitStat.ShinyRate]: (n) => `Shiny feet ${n === 100 ? 'twice as' : `${n}% more`} likely`,
  [HitStat.EventRate]: (n) => `Wave events ${n}% more likely`,
  [HitStat.EventDrops]: (n) => `Event peel drops ${n}% more likely`,
  [HitStat.GoldenPrice]: (n) => `Golden Menu items cost ${n}% less`,
};

/** A per-hit number's phrase at a strength: "+15% damage" and what it's for, "to fast feet" (null: it can't be said). */
function perHitPhrase(e: PerHitData, k: number): { head: string; what: string } | null {
  const g = e.grow;
  if (g.g === 'by') return null;
  const what0 = forWhat(e.when);
  if (what0 === null) return null;
  // (the pizza a foot was over: its knockback lands on the feet above it, its score comes from them)
  const where = e.scope !== Scope.Target ? '' : e.stat === HitStat.Knock ? 'on feet above it' : 'from feet above it';
  const what = [what0, where].filter(Boolean).join(' ');
  const n = cardNumber(g.per * k * 100);
  const sign = g.g === 'cut' ? '−' : '+';
  // (the table's rates read as how much more likely or cheaper)
  const rate = RATES[e.stat];
  if (rate) return { head: rate(n), what };
  // (a golden foot's tips multiplied read as what it pays: double, or ×2.5)
  if (e.stat === HitStat.Tips && g.g === 'mul' && e.when?.c === 'goldenFoot') return { head: `Golden feet pay ${times(1 + g.per * k)} tips`, what: '' };
  const damage = e.stat === HitStat.Damage || e.stat === HitStat.WaveDamage;
  // (damage at least doubled reads as how many times: double damage, ×2.5 damage)
  if (damage && g.g === 'mul' && g.per * k >= 1) {
    const x = times(1 + g.per * k);
    return { head: `${x.charAt(0).toUpperCase()}${x.slice(1)} damage`, what };
  }
  // (a smack's own: "Smacks near it deal +10% damage")
  const smack = e.when?.c === 'all' && e.when.of.some((x) => x.c === 'smack');
  if (damage && smack && what) return { head: `Smacks ${what} deal ${sign}${n}% damage`, what: '' };
  // (a whole wave's damage reads as damage on a card: what it's for says when)
  const noun = damage ? HIT_STATS[HitStat.Damage].noun : HIT_STATS[e.stat].noun;
  return { head: `${sign}${n}% ${noun}`, what };
}

/** Per-hit phrases, those for the same thing joined: "+10% damage and tips on an act's first wave". */
function joinPerHit(list: readonly { head: string; what: string }[]): string[] {
  const out: { head: string; what: string }[] = [];
  for (const p of list) {
    const last = out[out.length - 1];
    if (last && last.what && last.what === p.what) {
      const [num, ...rest] = p.head.split(' ');
      last.head = last.head.startsWith(`${num} `) ? `${last.head} and ${rest.join(' ')}` : `${last.head} and ${p.head}`;
    } else out.push({ ...p });
  }
  return out.map((p) => [p.head, p.what].filter(Boolean).join(' '));
}


// ——— trigger words (a pizza card's register: docs/effects-plan.md, "Card text") ———

/** A trigger's actions, with any delay unwrapped (a wave's tips 0.7 s in read as the wave's). */
const flat = (list: readonly ActionData[]): ActionData[] => list.flatMap((a) => (a.a === 'later' ? flat(a.acts) : [a]));

/** "not bosses" for a trigger that skips them. */
const notBosses = (c: CondData | undefined): string => (c?.c === 'not' && (c.of.c === 'bossLike' || c.of.c === 'trueBoss') ? ' (not bosses)' : '');

const s1 = (n: number, one: string, many: string) => (n === 1 ? one : many);
const pc = (x: number) => `${cardNumber(x * 100)}%`;
const secs = (x: number) => `${cardNumber(x)}s`;

/** What a stomper's status does, as a verb on "feet that stomp it" (null: an action this can't say). */
function stomperVerb(a: ActionData, k: number, enhanced: boolean): string | null {
  switch (a.a) {
    case 'slow':
      return `slow ${pc(a.fixed ? a.pct : a.pct * k)} for ${secs(pickEnh(a.sec, enhanced))}`;
    case 'stun':
      return `are stunned for ${secs(pickEnh(a.sec, enhanced))}`;
    case 'freeze':
      return `freeze for ${secs(pickEnh(a.sec, enhanced))}`;
    case 'burn':
      return a.dps.d === 'smack' ? `burn ×${cardNumber(a.dps.scaled ? a.dps.m * k : a.dps.m)}/s` : `burn ${cardNumber(a.dps.scaled ? a.dps.n * k : a.dps.n)} dmg/s`;
    default:
      return null;
  }
}

/** What a pizza's trigger does, in its card's words, at strength k (or its rules' enhanced values): '' when it says
 *  nothing a card needs (the perk announcing itself), null when it can't be said (a one-off the kit runs). */
function triggerPhrase(e: EffectData, k: number, enhanced: boolean, perHits: readonly PerHitData[] = []): string | null {
  if (!('actions' in e)) return null;
  const acts = flat(e.actions);
  // (a look's moment only: nothing to say)
  if (acts.every((a) => a.a === 'announce')) return '';
  // (one-offs the kit runs: their card words, from the numbers they declare; an aura's let-go is said with it)
  if (acts.some((a) => a.a === 'custom')) return customPhrase(e as TriggerData, [...acts, ...flat((e as TriggerData & { off?: ActionData[] }).off ?? [])], k, enhanced, perHits);
  if (acts.some((a) => a.a === 'summon' || a.a === 'area' || a.a === 'otherwise')) return null;
  const t = e as TriggerData;
  const n = t.nth ? pickEnh(t.nth.n, enhanced) : 0;
  const chance = t.chance !== undefined ? Math.min(t.cap ?? 1, t.chance * k) : undefined;
  const above = t.scope === Scope.Target;
  const one = acts.length === 1 ? acts[0] : null;
  switch (e.kind) {
    case 'onKill': {
      if (one?.a === 'tips' && one.pay.p === 'fixed' && above && !t.nth && chance === undefined) {
        const v = Math.round(one.pay.n * k);
        return `+${v} ${s1(v, 'tip', 'tips')} for every foot defeated above it`;
      }
      if (one?.a === 'tips' && one.pay.p === 'kill' && chance !== undefined) return `${pc(chance)} of kills${above ? ' above it' : ''} pay ×${cardNumber(one.pay.m)} tips (at least ${one.pay.min})`;
      const lead = t.nth ? `Every ${n} kills` : chance !== undefined ? `${pc(chance)} of kills` : 'Kills';
      const body = acts.map((a) => (a.a === 'heal' && a.to.to === 'everyPizza' ? `+${a.n} ${s1(a.n, 'slice', 'slices')} on every pizza` : pizzaAction(a, false, k, enhanced))).join(', ');
      return `${lead}${above ? ' above it' : ''}: ${body}`;
    }
    case 'onStomp': {
      if (!above) return null;
      if (one?.a === 'meter') return `Stomps on it charge your meter ${pc(one.add * k)}`;
      const verbs = acts.map((a) => stomperVerb(a, k, enhanced));
      if (verbs.some((v) => v === null)) return null;
      const who = t.oncePerWave ? 'Its first stomper each wave' : 'Feet that stomp it';
      // (one stomper: its verbs in the singular)
      const said = t.oncePerWave ? verbs.map((v) => v!.replace(/^(slow|freeze|burn)\b/, '$1s').replace(/^are /, 'is ')) : verbs;
      return `${who} ${said.join(' and ')}${notBosses(t.when)}`;
    }
    case 'waveStart':
      if (one?.a === 'tips' && one.pay.p === 'fixed') return `+${Math.round(one.pay.n * k)} tips at the start of every wave`;
      return null;
    case 'waveClear': {
      if (t.nth && t.scope === Scope.Alive && one) {
        const gain = one.a === 'crust' ? `+${one.n} Golden ${s1(one.n, 'Crust', 'Crusts')}` : one.a === 'heal' && one.to.to === 'neighbours' ? `Its neighbours regrow ${one.n === 1 ? 'a slice' : `${one.n} slices`}` : null;
        return gain && `${gain} every ${n} waves it survives`;
      }
      if (one?.a === 'tips' && one.pay.p === 'earned' && t.when && JSON.stringify(t.when).includes('"perfect"')) return `+${pc(one.pay.share * k)} tips on perfect waves`;
      return null;
    }
    case 'defend':
      return chance !== undefined ? `${pc(chance)} of stomps on it are blocked${one?.a === 'knock' ? ' and knocked back' : ''}` : null;
    case 'aura':
      if (above && one?.a === 'burn' && one.dps.d === 'flat' && t.when?.c === 'over') return `Feet above it burn (${cardNumber(one.dps.scaled ? one.dps.n * k : one.dps.n)} dmg/s)`;
      return null;
    default:
      return null;
  }
}

/** A trigger whose actions are one-offs, in their card words (src/game/customCard.ts): null when one of them has no
 *  words (its pizza writes its own), '' when none has anything to say (a look, a prop's tick). */
function customPhrase(t: TriggerData, acts: readonly ActionData[], k: number, enhanced: boolean, perHits: readonly PerHitData[]): string | null {
  const said: string[] = [];
  for (const a of acts) {
    if (a.a !== 'custom') return null;
    const card = CUSTOM_CARD[a.id as CustomId];
    if (!card) return null;
    const n = a.n ?? {};
    const text = card.text({ n, v: (key) => pickEnh(n[key], enhanced), k, enhanced, t, perHits });
    if (text) said.push(text);
  }
  return said.join(', ');
}

/** The per-hit numbers a pizza's one-offs speak for (their card words say them). */
function covered(effects: readonly EffectData[]): (e: PerHitData) => boolean {
  const cards = effects.flatMap((e) => ('actions' in e ? flat(e.actions) : [])).flatMap((a) => (a.a === 'custom' ? [CUSTOM_CARD[a.id as CustomId]] : []));
  return (e) => cards.some((c) => c?.covers?.(e));
}

// ——— generation ———

/** One side of a pizza's text from its declarations: the phrases, and whether everything it declares was said. */
function autoSide(p: Declaring, enhanced: boolean): { text: string; complete: boolean } {
  const k = enhanced ? ENHANCED : 1;
  const ups: Phrase[] = [];
  const downs: Phrase[] = [];
  const other: string[] = [];
  const perHits: { head: string; what: string }[] = [];
  let complete = true;
  const stats: StatData[] = [...((p.stats?.(k) ?? []) as StatData[]), ...((p.table?.(k) ?? []) as StatData[])];
  if (p.tips !== undefined) stats.push({ kind: 'stat', stat: 'coinMult', op: { op: 'add', value: Unit.scale(p.tips, k) } } as StatData);
  for (const s of stats) {
    const ph = statPhrase(s, 1, RUN_WORDS);
    if (!ph) {
      complete = false;
      continue;
    }
    (ph.good ? ups : downs).push({ ...ph, text: tidy(ph.text), alone: ph.alone && tidy(ph.alone) });
  }
  const perHitList = (p.effects ?? []).filter((e) => e.kind === 'perHit') as PerHitData[];
  const spoken = covered(p.effects ?? []);
  for (const e of p.effects ?? []) {
    if (e.kind === 'rule') {
      const r = e as RuleData;
      const card = RULE_DEFS[r.rule].card;
      if (card === undefined) {
        complete = false;
        continue;
      }
      if (card === null) continue; // a rule with nothing to say on the card (a pizza lighting up)
      const a = r.a === undefined ? 0 : pickEnh(r.a, enhanced);
      const b = r.b === undefined ? 0 : pickEnh(r.b, enhanced);
      const t = card(a, b, k);
      if (t) other.push(t);
      continue;
    }
    if (e.kind === 'perHit') {
      // (a number one of its one-offs says: T-Rex Ribs' shake, the Bifröst's lane)
      if (spoken(e as PerHitData)) continue;
      const t = perHitPhrase(e as PerHitData, k);
      if (t === null) complete = false;
      else perHits.push(t);
      continue;
    }
    // a trigger and its actions (null: one the generator can't say, a one-off the kit runs)
    const t = triggerPhrase(e, k, enhanced, perHitList);
    if (t === null) complete = false;
    else if (t) other.push(t);
  }
  const lines = [joinPhrases(ups), joinPhrases(downs), ...other, ...joinPerHit(perHits)].filter(Boolean);
  const text = lines.join(', ');
  return { text: text.charAt(0).toUpperCase() + text.slice(1), complete };
}

/** What the declarations say, before any hand-written text. */
export function autoPizzaText(p: Declaring): { plain: string; enhanced: string; complete: boolean } {
  const a = autoSide(p, false);
  const b = autoSide(p, true);
  return { plain: a.text, enhanced: b.text, complete: a.complete && b.complete };
}

const side = (line: PizzaTextLine | undefined, auto: string) => (line === undefined ? auto : typeof line === 'function' ? line(auto) : line);

/** A pizza's card text: its plain line and its enhanced one. */
export function pizzaCardText(p: Declaring): { plain: string; enhanced: string } {
  const auto = autoPizzaText(p);
  return { plain: side(p.text?.plain, auto.plain), enhanced: side(p.text?.enhanced, auto.enhanced) };
}

// ——— dev checks ———

/** The numbers in a text. */
const NUM = /(\d[\d,]*(?:\.\d+)?)/g;
const numbers = (s: string) => [...s.matchAll(NUM)].map((m) => Number(m[1].replace(/,/g, '')));
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** Every number a pizza's declarations hold on one side (each leaf of its effects' data, a plain-or-enhanced value
 *  read for that side), in the ways that side's card may write it: as it is, as a percentage, rounded as the card
 *  rounds; and on the enhanced side, also at the enhanced strength (× 1.5, or ÷ 1.5: a timer's seconds go down). */
function declaredNumbers(p: Declaring, enhanced: boolean): number[] {
  const leaves: number[] = [];
  const walk = (v: unknown, seen = new Set<unknown>()): void => {
    if (typeof v === 'number') leaves.push(v);
    else if (v && typeof v === 'object' && !seen.has(v)) {
      seen.add(v);
      // (a value with a plain and an enhanced side: this side's)
      if ('plain' in v && 'enhanced' in v) walk(enhanced ? (v as ByEnh<unknown>).enhanced : (v as ByEnh<unknown>).plain, seen);
      else for (const x of Object.values(v)) walk(x, seen);
    }
  };
  const k = enhanced ? ENHANCED : 1;
  for (const e of [...(p.stats?.(k) ?? []), ...(p.table?.(k) ?? []), ...(p.effects ?? [])]) walk(e);
  for (const v of p.text?.scene ?? []) walk(v);
  if (p.tips !== undefined) leaves.push(p.tips * k);
  const out = new Set<number>();
  for (const v of leaves)
    for (const x of enhanced ? [v, v * 100, v * ENHANCED, v * 100 * ENHANCED, v / ENHANCED] : [v, v * 100]) {
      out.add(cardNumber(x));
      out.add(Math.round(x));
      out.add(Math.round(x * 100) / 100);
    }
  return [...out];
}

/** Every hand-written text, checked against what its pizza declares: each number in its own words must be one the
 *  declarations give or one it lists in `scene`; and a pizza with no hand-written side whose declarations can't all
 *  be said is named. Returns the problems (empty: all good). */
export function pizzaTextAudit(list: readonly Declaring[]): string[] {
  // (read as outside a run: a text that counts with the run's wave gives its rule, not this wave's numbers)
  const wave = perkWave();
  setPerkWave(null);
  try {
    return auditAll(list);
  } finally {
    setPerkWave(wave);
  }
}

function auditAll(list: readonly Declaring[]): string[] {
  const out: string[] = [];
  for (const p of list) {
    const auto = autoPizzaText(p);
    const t = p.text;
    const shown = pizzaCardText(p);
    if (!shown.plain.trim() || !shown.enhanced.trim()) out.push(`${p.id}: its card text is empty (it declares nothing its card can say: write it by hand)`);
    if (!t?.plain && !auto.complete) out.push(`${p.id}: its declarations can't all be said on its card: write its plain text by hand (text.plain)`);
    if (!t?.enhanced && !auto.complete) out.push(`${p.id}: its declarations can't all be said on its card: write its enhanced text by hand (text.enhanced)`);
    if (!t) continue;
    for (const [name, line, gen, enhanced] of [
      ['plain', t.plain, auto.plain, false],
      ['enhanced', t.enhanced, auto.enhanced, true],
    ] as const) {
      if (line === undefined) continue;
      // (each side against its own numbers: an enhanced text still showing the plain number is caught)
      const known = [...declaredNumbers(p, enhanced), ...numbers(gen)];
      // its own words: with what the declarations say left blank
      const own = typeof line === 'function' ? line('') : line;
      for (const n of numbers(own)) if (!known.some((k) => near(k, n))) out.push(`${p.id} (${name}): ${n} in its card text is no number it declares (add it to text.scene if the kit owns it)`);
    }
  }
  return out;
}

/** Pizzas by where their text comes from: generated, or with a hand-written side (and which). */
export function pizzaTextSources(list: readonly Declaring[]): { generated: string[]; overridden: { id: string; plain: boolean; enhanced: boolean }[] } {
  const r = { generated: [] as string[], overridden: [] as { id: string; plain: boolean; enhanced: boolean }[] };
  for (const p of list) {
    if (p.text?.plain === undefined && p.text?.enhanced === undefined) r.generated.push(p.id);
    else r.overridden.push({ id: p.id, plain: p.text?.plain !== undefined, enhanced: p.text?.enhanced !== undefined });
  }
  return r;
}
