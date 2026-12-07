// The actions' and triggers' words: what a trigger and its actions say, in three
// registers, so every place an item's text shows reads it from its effects:
//
// - 'card': a topping's shop card, short ("Every 6s: hit 2 random feet for 1.5×, then burn them (1×/s, 3s).");
// - 'full': the Peel Locker and STATS, spelled out ("Every 5s: hit every foot for 2.5× smack damage, then slow every
//   foot by 30% for 2s.");
// - 'pizza': a pizza's card ("Stomps on it slow the stomper 40% for 3s").
//
// A meter ability's lead keeps `{slam}` for the prompt (the caller fills it in: the key or button the player uses).

import type { ActionData, ThrowData } from './actions';
import { ALLY_NAME } from './actions';
import type { TriggerData } from './trigger';
import { THROW_PROPS } from './props';
import type { FootTargetData, PizzaTargetData } from './targets';
import { pickEnh, type MaybeEnh } from './status';

export type Words = 'card' | 'full' | 'pizza';

const fmtX = (x: number) => `${Number.isInteger(x) ? x : x.toFixed(1)}×`;
const sec = (s: number) => `${Number.isInteger(s) ? s : s.toFixed(1)}s`;
const pct = (p: number) => `${Math.round(p * 100)}%`;
const plain = (s: MaybeEnh<number>) => pickEnh(s, false);
/** "3rd", "10th" */
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

// ——— whom ———

/** The Peel Locker's names for a foot target. */
function who(t: FootTargetData): string {
  switch (t.to) {
    case 'all':
      return 'every foot';
    case 'peel':
      return 'feet near your peel';
    case 'hit':
      return t.r ? 'that foot and feet around it' : 'that foot';
    case 'random':
      return t.n === 1 ? 'a random foot' : `${t.n} random feet`;
    case 'front':
      return t.n === 1 ? 'the foot closest to a pizza' : `the ${t.n} feet closest to the pizzas`;
    case 'toughest':
      return t.n === 1 ? 'the toughest foot' : `the ${t.n} toughest feet`;
    case 'pizzas':
      return 'feet near your pizzas';
    case 'blast': {
      const what = t.pick === 'front' ? 'the foot closest to a pizza' : t.pick === 'toughest' ? 'the toughest foot' : 'a random foot';
      const whats = t.pick === 'front' ? `the ${t.n} feet closest to the pizzas` : t.pick === 'toughest' ? `the ${t.n} toughest feet` : `${t.n} random feet`;
      return `everything around ${t.n === 1 ? what : whats}`;
    }
  }
}

/** A card's shorter names. */
function shortWho(t: FootTargetData): string {
  switch (t.to) {
    case 'all':
      return 'every foot';
    case 'peel':
      return 'feet near the peel';
    case 'hit':
      return t.r ? 'it and nearby feet' : 'it';
    case 'random':
      return t.n === 1 ? 'a random foot' : `${t.n} random feet`;
    case 'front':
      return t.n === 1 ? 'the front foot' : `the ${t.n} front feet`;
    case 'toughest':
      return t.n === 1 ? 'the toughest foot' : `the ${t.n} toughest feet`;
    case 'pizzas':
      return 'feet near pizzas';
    case 'blast':
      return `${t.n === 1 ? (t.pick === 'front' ? 'the front foot' : t.pick === 'toughest' ? 'the toughest foot' : 'a random foot') : `${t.n} ${t.pick === 'front' ? 'front' : t.pick === 'toughest' ? 'toughest' : 'random'} feet`} and nearby`;
  }
}

/** A pizza card's names: the moment's own foot by its moment ("the stomper"). */
function pizzaWho(t: FootTargetData): string {
  if (t.to !== 'hit') return shortWho(t);
  const it = t.m === 'stomper' ? 'the stomper' : t.m === 'killed' ? 'the foot' : t.m === 'each' ? 'them' : 'it';
  return t.r ? `${it} and nearby feet` : it;
}

const pizzas = (t: PizzaTargetData, n: number) => {
  const s = n > 1 ? 's' : '';
  switch (t.to) {
    case 'everyPizza':
      return `every pizza ${n} slice${s}`;
    case 'neighbours':
      return `its neighbours ${n} slice${s}`;
    default:
      return `your weakest pizza ${n} slice${s}`;
  }
};

// ——— one action ———

/** The Peel Locker's words for an action (and a STATS note's). */
export function fullAction(f: ActionData): string {
  switch (f.a) {
    case 'damage':
      return `hit ${who(f.at)} for ${fmtX(f.hit.m)} smack damage${f.knock ? ' and knock them back' : ''}`;
    case 'burn':
      return `set ${who(f.at)} on fire (${fmtX(dpsM(f))} a second for ${sec(plain(f.sec))})`;
    case 'slow':
      return `slow ${who(f.at)} by ${pct(f.pct)} for ${sec(plain(f.sec))}`;
    case 'stun':
    case 'freeze':
    case 'stone':
      return `${f.a === 'stun' ? 'stun' : f.a === 'freeze' ? 'freeze' : 'turn to stone'} ${who(f.at)} for ${sec(plain(f.sec))}`;
    case 'knock':
      return `knock ${who(f.at)} back`;
    case 'mark':
      return `mark ${who(f.at)}: they take ${fmtX(f.mult)} damage for ${sec(f.sec)}`;
    case 'chain':
      return `chain lightning from ${who(f.at)} to ${f.jumps} more (${fmtX(f.x)} smack damage)`;
    case 'execute':
      return `finish ${who(f.at)} under ${pct(f.below)} health`;
    case 'heal':
      return `heal ${pizzas(f.to, f.n)}`;
    case 'shield':
      return shieldWords(f);
    case 'freshen':
      return f.to.to === 'everyPizza' ? `+${f.n} freshness on every pizza` : `+${f.n} freshness on your stalest pizza`;
    case 'tips':
      return tipsWords(f);
    case 'throw':
      return throwText(f, false);
    case 'move':
      return 'a hand-built move';
    default:
      return otherWords(f, 'full');
  }
}

/** A card's words for an action (`same`: its target is the one before's, so it's "them"). */
export function cardAction(f: ActionData, same: boolean): string {
  const w = (t: FootTargetData) => (same ? 'them' : shortWho(t));
  switch (f.a) {
    case 'damage':
      return `hit ${w(f.at)} for ${fmtX(f.hit.m)}${f.knock && f.knock > 300 ? ' with knockback' : ''}`;
    case 'burn':
      return `burn ${w(f.at)} (${fmtX(dpsM(f))}/s, ${sec(plain(f.sec))})`;
    case 'slow':
      return `slow ${w(f.at)} ${pct(f.pct)} (${sec(plain(f.sec))})`;
    case 'stun':
    case 'freeze':
      return `${f.a} ${w(f.at)} ${sec(plain(f.sec))}`;
    case 'knock':
      return `knock ${w(f.at)} back`;
    case 'mark':
      return `mark ${w(f.at)}: ${fmtX(f.mult)} damage taken (${sec(f.sec)})`;
    case 'chain':
      return `chain lightning from ${w(f.at)} to ${f.jumps} more (${fmtX(f.x)})`;
    case 'throw':
      return throwText(f, true);
    default:
      return fullAction(f);
  }
}

/** A pizza card's words for an action, at the firing's strength k (its enhanced side's values when `enhanced`). */
export function pizzaAction(f: ActionData, same: boolean, k = 1, enhanced = false): string {
  const w = (t: FootTargetData) => (same ? 'them' : pizzaWho(t));
  const s = (v: MaybeEnh<number>) => sec(pickEnh(v, enhanced));
  const r1 = (n: number) => Math.round(n * 10) / 10;
  switch (f.a) {
    case 'damage':
      return `hit ${w(f.at)} for ×${r1(f.hit.h === 'plain' ? f.hit.m : f.hit.m * k)}`;
    case 'burn': {
      const n = f.dps.d === 'smack' ? f.dps.m : f.dps.n;
      const v = r1(f.dps.scaled ? n * k : n);
      return `burn ${w(f.at)} (${f.dps.d === 'smack' ? `×${v}/s` : `${v} dmg/s`}) for ${s(f.sec)}`;
    }
    case 'slow':
      return `slow ${w(f.at)} ${pct(f.fixed ? f.pct : f.pct * k)} for ${s(f.sec)}`;
    case 'stun':
    case 'freeze':
      return `${f.a} ${w(f.at)} for ${s(f.sec)}`;
    case 'stone':
      return `turn ${w(f.at)} to stone for ${s(f.sec)}`;
    case 'knock':
      return `knock ${w(f.at)} back`;
    case 'heal':
      return f.to.to === 'everyPizza' ? `+${f.n} slice on every pizza` : f.to.to === 'neighbours' ? `its neighbours regrow ${f.n === 1 ? 'a slice' : `${f.n} slices`}` : `heal ${pizzas(f.to, f.n)}`;
    case 'tips':
      return f.pay.p === 'fixed' ? `+${Math.round(f.pay.n * k)} tips` : f.pay.p === 'earned' ? `+${pct(f.pay.share * k)} of the wave's tips` : tipsWords(f);
    case 'meter':
      return `+${pct(f.add * k)} meter`;
    case 'crust':
      return `+${f.n} Golden Crust${f.n === 1 ? '' : 's'}`;
    case 'reroll':
      return 'a free reroll';
    default:
      return otherWords(f, 'pizza');
  }
}

/** "give every unshielded pizza a stomp shield (up to 2 a pizza each wave)": a capped one says its cap, an uncapped one
 *  says nothing of caps. (Every n-th is said by the list: describeActs.) */
function shieldWords(f: Extract<ActionData, { a: 'shield' }>): string {
  const every = f.to.to === 'everyPizza';
  const whom = every ? (f.bare ? 'every unshielded pizza' : 'every pizza') : f.bare ? 'your weakest unshielded pizza' : 'your weakest pizza';
  const cap = f.cap === undefined ? '' : ` (up to ${f.cap} a pizza each wave)`;
  return `give ${whom} ${f.n > 1 ? `${f.n} stomp shields` : 'a stomp shield'}${cap}`;
}

/** What a trigger's every-n-th action counts, by the trigger's kind ("on every 3rd stomp"; a meter's: "slam"; anything
 *  else: "every 3rd time,"). */
const NTH_NOUN: Record<string, string> = { onStomp: 'stomp', onKill: 'kill', onSmack: 'smack', waveStart: 'wave', charged: 'slam' };
/** An action that goes off only every n-th time its trigger fires (Action.Shield(…).EveryNth), led by its count. */
function nthLed(f: ActionData, text: string, kind?: string): string {
  if (!('nth' in f) || !f.nth) return text;
  const noun = NTH_NOUN[kind ?? ''];
  return noun ? `on every ${nth(f.nth)} ${noun} ${text}` : `every ${nth(f.nth)} time, ${text}`;
}

const dpsM = (f: Extract<ActionData, { a: 'burn' }>) => (f.dps.d === 'smack' ? f.dps.m : f.dps.n);

function tipsWords(f: Extract<ActionData, { a: 'tips' }>): string {
  const p = f.pay;
  return p.p === 'fixed' ? `+${p.n} tips` : p.p === 'kill' ? `its tips ×${p.m} (at least ${p.min})` : p.p === 'earned' ? `+${pct(p.share)} of the wave's tips` : 'tips for the wave';
}

function otherWords(f: ActionData, words: Words): string {
  switch (f.a) {
    case 'reroll':
      return 'a free reroll';
    case 'meter':
      return `+${pct(f.add)} meter`;
    case 'crust':
      return `+${f.n} Golden Crust${f.n === 1 ? '' : 's'}`;
    case 'summon':
      return `summon a ${ALLY_NAME[f.ally]}`;
    case 'announce':
      return '';
    case 'custom':
      // (a one-off by its name: danceBeat → "dance beat")
      return f.id.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    case 'area':
      return `${f.area.at === 'column' ? 'every foot in its lane' : 'every foot'}: ${describeActs(f.acts, words)}`;
    case 'later':
      return describeActs(f.acts, words);
    case 'otherwise':
      return `otherwise ${describeActs(f.acts, words)}`;
    default:
      return fullAction(f);
  }
}

// ——— a list ———

const sameAt = (a: ActionData, b: ActionData | undefined) => !!b && 'at' in a && 'at' in b && typeof a.at === 'object' && typeof b.at === 'object' && 'to' in a.at && 'to' in b.at && JSON.stringify(a.at) === JSON.stringify(b.at);

/** A trigger's actions in words: a card's join "…, then them"; the Peel Locker's say each once. */
export function describeActs(list: readonly ActionData[], words: Words = 'card', kind?: string): string {
  if (words === 'full') {
    const parts: string[] = [];
    for (const f of list) {
      const t = nthLed(f, fullAction(f), kind);
      if (t && !parts.includes(t)) parts.push(t);
    }
    return parts.join(', then ');
  }
  const one = words === 'pizza' ? pizzaAction : cardAction;
  return list
    .map((f, i) => nthLed(f, one(f, sameAt(f, list[i - 1])), kind))
    .filter(Boolean)
    .join(words === 'pizza' ? ', ' : ', then ');
}

/** A trigger's lead ("25% of smacks", "On a stomp", "Every 10th kill"…). */
export function describeLead(kind: string, what: string, e: TriggerData, words: Words): string {
  const c = e.chance;
  if (words !== 'pizza' && c !== undefined && !e.nth && !e.oncePerWave && !e.delay) {
    if (kind === 'onSmack') return `${pct(c)} of smacks`;
    if (kind === 'onKill') return `${pct(c)} of kills`;
  }
  if (words === 'full' && c === undefined && !e.nth) {
    if (kind === 'onStomp') return 'When a foot stomps a pizza';
    if (kind === 'waveStart') return 'At the start of every wave';
  }
  if (words === 'card' && c === undefined && !e.nth) {
    if (kind === 'onStomp') return 'On a stomp';
    if (kind === 'waveStart') return 'Each wave';
  }
  const n = e.nth ? plain(e.nth.n) : 0;
  const a = /^[aeiou]/.test(what) ? 'an' : 'a';
  const pre = c !== undefined ? `${pct(c)} chance on ${a} ${what}` : e.nth ? `Every ${nth(n)} ${what}` : `On ${a} ${what}`;
  const once = e.oncePerWave ? ' (once a wave)' : '';
  const later = e.delay && words === 'pizza' ? ' (a beat later)' : '';
  return `${pre}${once}${later}`;
}

// ——— throws ———

/** How many props a throw sends (one per foot its target picks). */
export function throwCount(f: ThrowData): number {
  const t = f.at;
  return t.to === 'random' || t.to === 'front' || t.to === 'toughest' ? t.n : 1;
}

/** "throws a tomato slice that bounces between 3 feet (2×, then 1.5×, 1×)" */
function throwText(f: ThrowData, short: boolean): string {
  const n = throwCount(f);
  const [one, many] = THROW_PROPS[f.prop];
  const name = n > 1 ? `${n} ${many}` : `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`;
  const v = (sing: string, plural: string) => (n > 1 ? plural : sing);
  const target = f.at.to === 'hit' ? (short ? 'it' : 'that foot') : short ? shortWho(f.at) : who(f.at);
  const at = n > 1 && (f.at.to === 'random' || f.at.to === 'front' || f.at.to === 'toughest') ? `${f.at.to === 'random' ? 'random feet' : f.at.to === 'front' ? 'the front feet' : 'the toughest feet'}` : target;
  const dmg = f.x > 0 ? ` (${fmtX(f.x)}${n > 1 && f.how !== 'pierce' && f.how !== 'roll' ? ' each' : ''})` : '';
  const later = (f.more ?? []).filter((m) => m > 0).map(fmtX);
  // "2× each" when every hit is the same, else "2×, then 1.5×, 1×"
  const seq = (first: number | string, rest: string[]) => {
    const a = typeof first === 'number' ? fmtX(first) : first;
    return rest.every((r) => r === a) ? `${a} ${rest.length ? 'a hit' : ''}`.trim() : `${a}, then ${rest.join(', ')}`;
  };
  const knock = f.knock && f.knock > 300 ? ' with knockback' : '';
  let main: string;
  switch (f.how) {
    case 'lob':
      main = `lobs ${name} at ${at}${dmg}${knock}`;
      break;
    case 'straight':
      main = `throws ${name} at ${at}${dmg}${knock}`;
      break;
    case 'bounce':
      main = f.tether
        ? `throws ${name} that ${v('ropes', 'rope')} ${1 + (f.more?.length ?? 0)} feet together`
        : `throws ${name} that ${v('bounces', 'each bounce')} between ${1 + (f.more?.length ?? 0)} feet (${seq(f.x, later)})`;
      break;
    case 'pierce':
      main = `throws ${name} that ${v('flies', 'fly')} through every foot in ${v('its', 'their')} path (${fmtX(f.x)} each)`;
      break;
    case 'ricochet':
      main = `throws ${name} at ${at}${dmg} that ${v('ricochets', 'ricochet')} off the edge into ${later.length === 1 ? 'another foot' : `${later.length} more`} (${seq(later[0], later.slice(1))})`;
      break;
    case 'boomerang':
      main = `throws ${name} like a boomerang: it hits a foot on the way out and another on the way back (${seq(f.x, later)})`;
      break;
    case 'explode':
      main = `lobs ${name} at ${at}${dmg} that ${v('explodes', 'explode')}${f.splash ? `, ${fmtX(f.splash)} to feet nearby` : ''}`;
      break;
    case 'stick':
      main = `throws ${name} that ${v('sticks', 'stick')} to ${at}${dmg}`;
      break;
    case 'split':
      main = `throws ${name} that ${v('splits', 'split')} into 3 pieces, each finding a foot (${fmtX(f.x)} each)`;
      break;
    case 'roll':
      main = `rolls ${name} through a lane of feet (${fmtX(f.x)} each${knock})`;
      break;
    case 'beam':
      main = `fires a beam through every foot in a line (${fmtX(f.x)} each)`;
      break;
  }
  const many_ = n > 1 || f.how === 'pierce' || f.how === 'roll' || f.how === 'explode' || f.how === 'bounce' || f.how === 'beam' || f.how === 'split';
  const it = many_ ? 'them' : 'it';
  const riders = (f.on ?? []).map((r) => riderText(r, it)).filter(Boolean);
  if (f.blind) riders.push(`blinding ${it} so ${many_ ? 'their' : 'its'} next stomp misses (${sec(f.blind)})`);
  return riders.length ? `${main}, ${riders.join(' and ')}` : main;
}

function riderText(f: ActionData, it: string): string {
  switch (f.a) {
    case 'damage':
      return `hitting ${it} for ${fmtX(f.hit.m)}`;
    case 'burn':
      return `setting ${it} on fire (${fmtX(dpsM(f))}/s, ${sec(plain(f.sec))})`;
    case 'slow':
      return `slowing ${it} ${pct(f.pct)} for ${sec(plain(f.sec))}`;
    case 'stun':
    case 'freeze':
      return `${f.a === 'freeze' ? 'freezing' : 'stunning'} ${it} for ${sec(plain(f.sec))}`;
    case 'knock':
      return `knocking ${it} back`;
    case 'mark':
      return `marking ${it}: ${fmtX(f.mult)} damage taken for ${sec(f.sec)}`;
    case 'tips':
      return `dropping ${tipsWords(f)}`;
    default:
      return fullAction(f);
  }
}
