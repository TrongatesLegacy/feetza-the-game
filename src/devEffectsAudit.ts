// F.effectsAudit(): every item (toppings, pizzas, peels) through the effect
// adapters, on the live Game scene (F.startGame first). `npm run golden` (so `npm run check`) runs it headless and fails
// on any problem (problemsOf). It reports:
// - items that declare no effect (a problem: every item declares at least one, and the types say so too);
// - items whose effects no STATS tile, "More effects" line or perk card shows (a problem: it builds each item alone and
//   reads the STATS tab's own view, as the game does);
// - the off-switch: every trigger goes by the bus's one rule (its scope reads Pizza.perk; a field-wide or own trigger
//   is held while its perk is off), unless it declares that it outlives its pizzas and why (Outlives). Those are
//   listed with their reason; a trigger with an unknown scope or reason, or a topping's or peel's on the field, is a
//   problem;
// - the rules that read the pizza's own perk, whatever it grants (RuleBy.Own), listed;
// - any adapter (describe, tags, scale) that throws (a problem), the heats' and the places' effects' too;
// - an item declaring a heat's or a place's stat (Section.Heat, Section.Place: only the heats and the places do);
// - a topping's Effect.Bought (run as it's bought) with anything but costs (RunAction.CutTo, StaleTo).
// - a heat or a place whose effects STATS doesn't show (its section's chips).
// Dev only; it puts the run back as it found it.

import { boughtOf, kindOf, procOf, UpgradeKind, type Upgrade } from './data/upgrades';
import { isRunCost } from './effects/runActions';
import { UPGRADES } from './content/toppingData';
import { PIZZAS, PIZZA_BY_PERK } from './content/pizzaData';
import { declaredEffects } from './data/pizzaDefs';
import { Rarity } from './data/rarity';
import type { PizzaPerk } from './data/pizzaNames';
import { effects, type ActionData, type EffectData } from './effects';
import { Outlives, Scope } from './effects/trigger';
import { RULE_DEFS, RuleBy } from './effects/rule';
import { Source } from './effects/source';
import { ABILITIES } from './game/abilities';
import { abilityEffects } from './game/peelEffects';
import type { BuildView } from './game/buildStats';
import { save } from './systems/save';
import { META } from './data/meta';
import { GOLDEN_MENU } from './data/goldenMenu';
import { HEATS } from './data/difficulty';
import { heatEffects } from './data/heatEffects';
import { placeEffects } from './data/placeEffects';
import { STAGES } from './data/stages';
import { Section, STAT_DEFS, STAT_KEYS } from './effects/stats';

type AnyScene = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const SCOPES = new Set<string>(Object.values(Scope));
const REASONS = new Set<string>(Object.values(Outlives));

/** A pizza perk's declared effects: everything its pizza declares (its stats at strength 1, its tips and table numbers,
 *  its triggers and rules: declaredEffects, src/data/pizzaDefs.ts). */
export function perkEffectsOf(perk: PizzaPerk): EffectData[] {
  return declaredEffects(PIZZA_BY_PERK[perk]);
}

interface Row {
  id: string;
  name: string;
  effects: number;
  kinds: string[];
}

export interface EffectsAudit {
  counts: { toppings: number; pizzas: number; peels: number; pizzeria: number; golden: number; effects: number };
  noEffects: { toppings: string[]; pizzas: string[]; peels: string[]; pizzeria: string[]; golden: string[] };
  /** Built alone, nothing on the STATS tab names it (no tile chip, no More effects line, no perk card; a Pizzeria
   *  upgrade that changes a stat, with no chip of its own). */
  notShown: { toppings: string[]; pizzas: string[]; peels: string[]; pizzeria: string[] };
  /** Shown only by its card (a one-use topping's armed line; a pizza whose numbers no tile names: its perk card). */
  cardOnly: { toppings: string[]; pizzas: string[] };
  /** Legendaries with no STATS tile of their own (a Legendary's moment always gets one: its card isn't enough). */
  legendNoTile: string[];
  /** Triggers that run whatever their pizzas' state, each with its declared reason (.Outlives). */
  outlives: string[];
  /** Field-wide and own triggers the bus's off-switch holds (no reason to outlive their pizzas declared). */
  gated: number;
  /** Rules that read the pizza's own perk, whatever it grants (RuleBy.Own). */
  ownRules: string[];
  /** Triggers that skip the off-switch: an unknown scope or reason, or a topping's or a peel's on the field. */
  offSwitch: string[];
  adapterErrors: string[];
  /** Actions handed to the runner that doesn't play them (a peel's or a proc's to the perks', a pizza's to the peel's). */
  runners: string[];
  /** Items declaring a heat's or a place's stat, and heats or places whose effects STATS doesn't show. */
  runStats: string[];
  rows: { toppings: Row[]; pizzas: Row[]; peels: Row[] };
}

const kindsOf = (list: readonly EffectData[]) => [...new Set(list.map((e) => e.kind))];

/** An action that does something: a delay or an area with nothing in it doesn't. */
function acts(a: ActionData): boolean {
  if (a.a === 'later' || a.a === 'area' || a.a === 'otherwise') return a.acts.some(acts);
  return true;
}
/** An effect that does something (a trigger whose actions are empty declares nothing). */
const doesSomething = (e: EffectData): boolean => !('actions' in e) || e.actions.some(acts);

/** The action kinds each runner plays (src/effects/actions.ts runAction; the peel's, src/core/peel.ts Peel.run), and the pizza targets
 *  each reads: an item handing one the other's is a problem (it would do nothing, or not what it says). */
const PEEL_KINDS = new Set<ActionData['a']>(['damage', 'burn', 'slow', 'stun', 'freeze', 'knock', 'mark', 'chain', 'execute', 'heal', 'shield', 'freshen', 'tips', 'throw', 'move']);
const PERK_KINDS = new Set<ActionData['a']>(['damage', 'burn', 'slow', 'stun', 'freeze', 'stone', 'knock', 'heal', 'tips', 'reroll', 'meter', 'crust', 'summon', 'custom', 'announce', 'area', 'later', 'otherwise', 'mark']);

/** Every action an effect declares (a throw's riders and a shape's own too). */
const actionsIn = (list: readonly ActionData[]): ActionData[] => list.flatMap((a) => [a, ...actionsIn(a.a === 'throw' ? (a.on ?? []) : a.a === 'area' || a.a === 'later' || a.a === 'otherwise' ? a.acts : [])]);

/** What's wrong with an item's actions for the runner that plays them. */
function runnerProblems(who: string, list: readonly EffectData[], peel: boolean): string[] {
  const out: string[] = [];
  for (const e of list) {
    if (!('actions' in e)) continue;
    for (const a of actionsIn(e.actions)) {
      if (!(peel ? PEEL_KINDS : PERK_KINDS).has(a.a)) out.push(`${who} ${e.kind}: ${a.a} isn't the ${peel ? "peel's" : "perks'"} runner's`);
      if (peel && a.a === 'tips' && a.pay.p !== 'fixed') out.push(`${who} ${e.kind}: the peel's runner pays a fixed number of tips only`);
      if (peel && (a.a === 'heal' || a.a === 'shield' || a.a === 'freshen') && a.to.to === 'neighbours') out.push(`${who} ${e.kind}: a peel's ${a.a} has no pizza's neighbours`);
      if (!peel && a.a === 'heal' && a.to.to !== 'everyPizza' && a.to.to !== 'neighbours') out.push(`${who} ${e.kind}: a perk's heal is on every pizza or its neighbours`);
      if (!peel && 'at' in a && 'to' in a.at && (a.at.to !== 'hit' || a.at.r)) out.push(`${who} ${e.kind}: the perks' runner works on the moment's own foot (${a.at.to})`);
    }
  }
  return out;
}

/** A peel's shields that can stack without limit over a long wave (.claude/plans/shield-cap.md): a shield on any
 *  moment but a wave's start (which comes once, and shields start each wave afresh) needs a lever: a cap a pizza each
 *  wave, bare pizzas only, every n-th firing, or a meter at half speed or slower. */
const SLOW_METER = 0.5;
function shieldProblems(who: string, list: readonly EffectData[], own: EffectData | null): string[] {
  const out: string[] = [];
  for (const e of list) {
    if (!('actions' in e)) continue;
    const shields = actionsIn(e.actions).filter((a) => a.a === 'shield');
    // (the slam button counts the ability's own every-n-th; a passive part's would count unseen)
    if (e !== own && shields.some((a) => a.nth)) out.push(`${who} ${e.kind}: an every-n-th shield on a passive part (only the ability's own part can count)`);
    if (shields.filter((a) => a.nth).length > 1) out.push(`${who} ${e.kind}: two every-n-th shields in one trigger share one count`);
    if (e.kind === 'waveStart') continue;
    const slow = e.kind === 'charged' && e.speed !== undefined && e.speed <= SLOW_METER;
    for (const a of shields) if (a.cap === undefined && !a.bare && !a.nth && !slow) out.push(`${who} ${e.kind}: its shields can pile up over a long wave (give it .Cap, .Bare, .EveryNth or a slower meter)`);
  }
  return out;
}

/** The STATS tab's chips: every tile's and automatic tile's sources, and the More effects lines. */
function chipsOf(v: BuildView): Set<string> {
  return new Set(v.sections.flatMap((s) => [...s.tiles, ...(s.auto ?? [])].flatMap((t) => t.from.map((f) => f.key))));
}

export function effectsAudit(g: AnyScene): EffectsAudit {
  const out: EffectsAudit = {
    counts: { toppings: 0, pizzas: 0, peels: 0, pizzeria: 0, golden: 0, effects: 0 },
    noEffects: { toppings: [], pizzas: [], peels: [], pizzeria: [], golden: [] },
    notShown: { toppings: [], pizzas: [], peels: [], pizzeria: [] },
    cardOnly: { toppings: [], pizzas: [] },
    legendNoTile: [],
    outlives: [],
    gated: 0,
    ownRules: [],
    offSwitch: [],
    adapterErrors: [],
    runners: [],
    runStats: [],
    rows: { toppings: [], pizzas: [], peels: [] },
  };
  const RUN_SECTIONS = new Set<string>([Section.Heat, Section.Place]);
  const adapt = (who: string, list: readonly EffectData[]) => {
    out.counts.effects += list.length;
    for (const e of list) {
      try {
        effects.describe(e);
        effects.tags(e);
        effects.scale(e, 1.5);
        effects.doesAt(e, 2);
      } catch (err) {
        out.adapterErrors.push(`${who} ${e.kind}: ${String(err)}`);
      }
      const scope = 'scope' in e ? e.scope : undefined;
      const why = 'outlives' in e ? e.outlives : undefined;
      if (scope !== undefined && !SCOPES.has(scope)) out.offSwitch.push(`${who} ${e.kind}: an unknown scope (${scope})`);
      if (why !== undefined && !REASONS.has(why)) out.offSwitch.push(`${who} ${e.kind}: an unknown reason to outlive its pizzas (${why})`);
      if (scope === Scope.Field || scope === Scope.Own) {
        if (!who.startsWith('pizza')) out.offSwitch.push(`${who} ${e.kind}: a ${scope} trigger, which only a pizza perk has`);
        else if (why) out.outlives.push(`${who} ${e.kind} (${scope}): ${why}`);
        else out.gated++;
      } else if (why) out.offSwitch.push(`${who} ${e.kind}: outlives its pizzas but its scope (${scope ?? Scope.Table}) holds it anyway`);
      if (e.kind === 'rule' && RULE_DEFS[e.rule].by === RuleBy.Own) out.ownRules.push(`${who} ${e.rule}`);
      const own = who.startsWith('heat ') || who.startsWith('place ');
      if (e.kind === 'stat' && RUN_SECTIONS.has(STAT_DEFS[e.stat].section) !== own)
        out.runStats.push(own ? `${who} declares ${e.stat}, not a heat's or a place's stat` : `${who} declares ${e.stat}, a heat's or a place's stat (only heats and places declare those)`);
    }
  };
  const r = g.core.run;
  const was = { heat: r.heat, location: g.core.location, owned: { ...r.owned }, armed: [...r.armed], ability: g.core.ability, table: g.core.pizzas.map((p: AnyScene) => p.type.id) };
  const peelsBefore = [...save.peels];
  const metaBefore = { ...save.meta };
  const table = (ids: string[]) => {
    g.core.possessedPizza = null;
    for (const p of g.core.pizzas) p.destroy();
    g.core.pizzas = [];
    for (const id of ids) g.core.shop.addPizza(id, 8, false, undefined, true);
    g.layoutPizzas(false);
  };
  try {
    // ——— toppings ———
    table(['margherita', 'pepperoni', 'funghi']);
    g.core.ability = null;
    for (const u of UPGRADES as Upgrade[]) {
      out.counts.toppings++;
      const list = u.effects ?? [];
      out.rows.toppings.push({ id: u.id, name: u.name, effects: list.length, kinds: kindsOf(list) });
      if (!list.some(doesSomething)) out.noEffects.toppings.push(u.id);
      adapt(`topping ${u.id}`, list);
      // (a proc topping's triggers run on the peel's runner, themed by its look)
      const proc = procOf(u);
      if (proc) {
        out.runners.push(...runnerProblems(`topping ${u.id}`, proc.effects, true));
        if (!u.look?.style) out.runners.push(`topping ${u.id}: a proc topping needs a look (Look.Burst(Colour.X)…)`);
      }
      // (a topping's Effect.Bought runs as it's bought, on the shop's runner: only costs, which its card shows as its
      // downside, src/game/cardText.ts; the Golden Menu's other actions want a shop of their own)
      for (const a of boughtOf(u)) if (!isRunCost(a)) out.runners.push(`topping ${u.id}: Effect.Bought takes costs on a topping (RunAction.CutTo, StaleTo), not ${a.a}`);
      if (kindOf(u) === UpgradeKind.Consumable) {
        out.cardOnly.toppings.push(u.id);
        continue;
      }
      r.owned = { [u.id]: 1 };
      r.armed = [];
      const v: BuildView = g.statsView();
      if (!chipsOf(v).has(Source.Topping(u.id))) out.notShown.toppings.push(u.id);
    }
    // ——— pizzas ———
    r.owned = {};
    const seen = new Set<string>();
    for (const p of PIZZAS) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.counts.pizzas++;
      const list = perkEffectsOf(p.perk);
      out.rows.pizzas.push({ id: p.id, name: p.name, effects: list.length, kinds: kindsOf(list) });
      if (!list.some(doesSomething)) out.noEffects.pizzas.push(`${p.id} (${p.perk})`);
      adapt(`pizza ${p.id}`, list);
      out.runners.push(...runnerProblems(`pizza ${p.id}`, list, false));
      table([p.id, 'margherita', 'pepperoni']);
      const v: BuildView = g.statsView();
      const card = v.pizzas.some((c) => c.id === p.id);
      const chip = [...chipsOf(v)].some((k) => k === `pizza:${p.id}`);
      if (!chip && !card) out.notShown.pizzas.push(p.id);
      else if (!chip) out.cardOnly.pizzas.push(p.id);
      if (!chip && p.rarity === Rarity.Legendary) out.legendNoTile.push(p.id);
    }
    // ——— peels ———
    table(['margherita', 'pepperoni', 'funghi']);
    for (const [id, a] of Object.entries(ABILITIES)) {
      out.counts.peels++;
      const list = abilityEffects(a);
      out.rows.peels.push({ id, name: a.name, effects: list.length, kinds: kindsOf(list) });
      if (!list.some(doesSomething)) out.noEffects.peels.push(id);
      out.runners.push(...runnerProblems(`peel ${id}`, a.effects, true));
      out.runners.push(...shieldProblems(`peel ${id}`, a.effects, a.main));
      adapt(`peel ${id}`, list);
      g.core.ability = a;
      const v: BuildView = g.statsView();
      if (!chipsOf(v).has('peel')) out.notShown.peels.push(id);
    }
    // ——— the Pizzeria's upgrades (a stat's from its own source on STATS; the rest show in the Pizzeria) ———
    g.core.ability = was.ability;
    for (const m of META) {
      out.counts.pizzeria++;
      if (!m.effects.some(doesSomething)) out.noEffects.pizzeria.push(m.id);
      adapt(`pizzeria ${m.id}`, m.effects);
      if (!m.effects.some((e) => e.kind === 'stat')) continue;
      save.meta = { [m.id]: 1 };
      const v: BuildView = g.statsView();
      if (!chipsOf(v).has(Source.Meta(m.id))) out.notShown.pizzeria.push(m.id);
    }
    // ——— the heats and the places (each shows on STATS: its own chips in its section) ———
    for (const h of HEATS) {
      adapt(`heat ${h.id}`, heatEffects(h.id));
      r.heat = h.id;
      const v: BuildView = g.statsView();
      // (STATS puts the heat's chip on every heat tile, so the tiles can't tell: the run's ledger must hold the heat's
      // own numbers, from its source, and every heat stat must have its tile)
      const parts = r.ledger?.resolved?.breakdown ?? {};
      const heatKeys = STAT_KEYS.filter((k) => STAT_DEFS[k].section === Section.Heat);
      if (!heatKeys.some((k) => (parts[k]?.parts ?? []).some((p: { source: string }) => p.source === Source.Heat(h.id)))) out.runStats.push(`heat ${h.id}: none of its numbers in the run's ledger`);
      const tiles = v.sections.find((s) => s.id === 'heat')?.tiles ?? [];
      for (const k of heatKeys) if (!tiles.some((t) => t.label === STAT_DEFS[k].label)) out.runStats.push(`heat ${h.id}: ${k} has no tile on STATS`);
    }
    r.heat = was.heat;
    for (const loc of new Set(STAGES.map((s) => s.location).concat(['hotgates']))) {
      const list = placeEffects(loc);
      if (!list.length) continue;
      adapt(`place ${loc}`, list);
      g.core.placeTry = loc;
      const v: BuildView = g.statsView();
      if (!(v.sections.find((s) => s.id === 'place')?.tiles ?? []).some((t) => t.from.some((c) => c.key === Source.Place(loc)))) out.runStats.push(`place ${loc}: no chip on STATS`);
    }
    g.core.placeTry = null;
    // ——— the Golden Menu (each item shows in the shop) ———
    for (const it of GOLDEN_MENU) {
      out.counts.golden++;
      if (!it.effects.some(doesSomething)) out.noEffects.golden.push(it.id);
      adapt(`golden ${it.id}`, it.effects);
    }
  } finally {
    save.meta = metaBefore;
    r.owned = was.owned;
    r.armed = was.armed;
    r.heat = was.heat;
    g.core.placeTry = null;
    g.core.ability = was.ability;
    save.peels = peelsBefore;
    table(was.table);
    g.core.build.compute();
  }
  return out;
}

/** What fails the check (npm run golden): an item declaring nothing, an item nothing shows, a trigger skipping the
 *  off-switch, an adapter that throws. */
export function problemsOf(a: EffectsAudit): string[] {
  const out: string[] = [];
  for (const [what, ids] of Object.entries(a.noEffects)) for (const id of ids) out.push(`${what}: ${id} declares no effect`);
  for (const [what, ids] of Object.entries(a.notShown)) for (const id of ids) out.push(`${what}: ${id} shows on neither STATS nor a card`);
  for (const id of a.legendNoTile) out.push(`pizzas: Legendary ${id} has no STATS tile (src/game/buildStats.ts)`);
  out.push(...a.offSwitch.map((s) => `off-switch: ${s}`));
  out.push(...a.adapterErrors.map((s) => `adapter: ${s}`));
  out.push(...a.runners.map((s) => `runner: ${s}`));
  out.push(...a.runStats.map((s) => `heat or place: ${s}`));
  return out;
}
