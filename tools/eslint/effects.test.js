// Tests for the effect declarations' lint rules (tools/eslint/effects.js): `npm run lint:test` (part of `npm run check`).
// Each rule has valid and invalid cases; a fixable one checks its fix too.

import assert from 'node:assert/strict';
import { Linter, RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import plugin from './effects.js';

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser, ecmaVersion: 'latest', sourceType: 'module' } });
const rule = (name) => plugin.rules[name];
let ran = 0;
const run = (name, cases) => {
  tester.run(name, rule(name), cases);
  ran += cases.valid.length + cases.invalid.length;
};

const IMPORTS = "import { Effect, Op, Stat, Unit, UnitKind, Action, At, Pay, Nth, Enh, Grows, Source, Custom, Scope } from '../effects';\n";
const code = (s) => IMPORTS + s;

// ——— one effect per line ———
run('one-effect-per-line', {
  valid: [
    code('const t = { effects: [\n  Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))),\n] };'),
    code('const t = { effects: [] };'),
    // a list passed positionally: [ ends its line, ] starts its line
    code("stat('rolling', 'Rolling Pin', [\n  Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))),\n  Effect.Stat(Stat.Radius, Op.Add(Unit.Px(4))),\n]);"),
    // an array that holds no effects isn't an effect list
    code('const xs = [1, 2, 3];'),
    code("const list = [Source.Meta, 'x'];"),
  ],
  invalid: [
    {
      code: code('const t = { effects: [Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1)))] };'),
      output: code('const t = { effects: [\n  Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))),\n] };'),
      errors: [{ messageId: 'layout' }],
    },
    {
      // two on one line, inside a call, indented: the entries go one level in from the line the list starts on
      code: code("  stat('rolling', [Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))), Effect.Stat(Stat.Radius, Op.Add(Unit.Px(4)))]);"),
      output: code("  stat('rolling', [\n    Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))),\n    Effect.Stat(Stat.Radius, Op.Add(Unit.Px(4))),\n  ]);"),
      errors: [{ messageId: 'layout' }],
    },
    {
      // any `effects:` list, spreads too
      code: code('const t = { effects: [...a, ...b] };'),
      output: code('const t = { effects: [\n  ...a,\n  ...b,\n] };'),
      errors: [{ messageId: 'layout' }],
    },
    {
      // ] not on its own line
      code: code('const t = { effects: [\n  Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1)))] };'),
      output: code('const t = { effects: [\n  Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))),\n] };'),
      errors: [{ messageId: 'layout' }],
    },
    {
      // Effect under another name
      code: "import { Effect as Eff, Op, Stat, Unit } from '../effects';\nghost([Eff.Stat(Stat.Damage, Op.Mul(Unit.Mult(0.9)))]);",
      output: "import { Effect as Eff, Op, Stat, Unit } from '../effects';\nghost([\n  Eff.Stat(Stat.Damage, Op.Mul(Unit.Mult(0.9))),\n]);",
      errors: [{ messageId: 'layout' }],
    },
    {
      // a comment between entries would be lost by the reflow: reported, not fixed
      code: code('const t = { effects: [Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))), /* why */ Effect.Stat(Stat.Radius, Op.Add(Unit.Px(4)))] };'),
      output: null,
      errors: [{ messageId: 'layout' }],
    },
    {
      // an entry over several lines moves in as a whole, its continuation lines with it
      code: code('    put([Effect.Stat(\n      Stat.Damage,\n      Op.Add(Unit.Amount(1)),\n    )]);'),
      output: code('    put([\n      Effect.Stat(\n        Stat.Damage,\n        Op.Add(Unit.Amount(1)),\n      ),\n    ]);'),
      errors: [{ messageId: 'layout' }],
    },
    {
      // an entry in its own parentheses keeps them
      code: code('const t = { effects: [(Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1))))] };'),
      output: code('const t = { effects: [\n  (Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1)))),\n] };'),
      errors: [{ messageId: 'layout' }],
    },
    {
      // a template string over several lines would change if re-indented: reported, not fixed
      code: code('  const t = { effects: [Effect.OnKill(Action.Custom(`a\n  b`))] };'),
      output: null,
      errors: [{ messageId: 'layout' }],
    },
  ],
});

// ——— Effect.*(…) arguments one per line ———
run('effect-args-per-line', {
  valid: [
    code('Effect.Stat(\n  Stat.Damage,\n  Op.Add(Unit.Amount(1)),\n);'),
    // one argument stays on one line
    code('Effect.OnKill(Action.Custom(Custom.Meatball));'),
    // Op and Unit calls aren't Effect calls
    code('Op.Add(Unit.Chance(18)).EachLevelUp.Add(Unit.Chance(10));'),
  ],
  invalid: [
    {
      code: code('Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1)));'),
      output: code('Effect.Stat(\n  Stat.Damage,\n  Op.Add(Unit.Amount(1)),\n);'),
      errors: [{ messageId: 'layout', data: { name: 'Effect.Stat' } }],
    },
    {
      // the inner calls and the options object stay on one line each
      code: code('  [\n    Effect.OnKill(Action.Tips(Pay.Fixed(Unit.Amount(1)), At.Foot(Unit.Px(40))), { chance: Unit.Chance(20) }),\n  ]'),
      output: code('  [\n    Effect.OnKill(\n      Action.Tips(Pay.Fixed(Unit.Amount(1)), At.Foot(Unit.Px(40))),\n      { chance: Unit.Chance(20) },\n    ),\n  ]'),
      errors: [{ messageId: 'layout', data: { name: 'Effect.OnKill' } }],
    },
    {
      // ( and ) on their own lines
      code: code('Effect.Stat(Stat.Damage,\n  Op.Add(Unit.Amount(1)));'),
      output: code('Effect.Stat(\n  Stat.Damage,\n  Op.Add(Unit.Amount(1)),\n);'),
      errors: [{ messageId: 'layout' }],
    },
    {
      // an argument in its own parentheses keeps them
      code: code('Effect.Stat(Stat.Damage, (Op.Add(Unit.Amount(1))));'),
      output: code('Effect.Stat(\n  Stat.Damage,\n  (Op.Add(Unit.Amount(1))),\n);'),
      errors: [{ messageId: 'layout' }],
    },
    {
      // a comment between arguments: reported, not fixed
      code: code('Effect.Stat(Stat.Damage, /* why */ Op.Add(Unit.Amount(1)));'),
      output: null,
      errors: [{ messageId: 'layout' }],
    },
  ],
});

// ——— no arithmetic ———
run('no-effect-arithmetic', {
  valid: [
    code('Effect.Stat(Stat.OliveRate, Op.Set(Unit.Every(Unit.Seconds(1.6))));'),
    code('Effect.Stat(Stat.Damage, Op.Boost(Unit.scale(Unit.Percent(10), c)));'),
    code('Effect.Stat(Stat.CoinMult, Op.Add(Unit.plus(Unit.scale(a, x), Unit.scale(b, y))));'),
    // Grows' reason is words: its strings join with +
    code("Effect.Stat(Stat.Damage, Op.Boost(Grows((x) => Unit.Percent(x.n), (x) => x.n + ' peels owned')));"),
    // arithmetic outside a declaration, and Unit's maths outside one, is ordinary game code
    code('const k = a * b; Unit.tick(left, dt * 2); Unit.scale(v, 1 - p);'),
    code("const s = 'a' + b;"),
    // a join of three or more parts is still words
    code("Effect.OnKill(Action.Custom(Custom.Meteor), { note: 'a' + n + m });"),
  ],
  invalid: [
    { code: code('Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(a * 2)));'), errors: [{ messageId: 'arith', data: { op: '*' } }] },
    { code: code('Unit.Percent(x / 100);'), errors: [{ messageId: 'arith', data: { op: '/' } }] },
    { code: code('Op.Add(Unit.Rate(1 / 1.6));'), errors: [{ messageId: 'arith', data: { op: '/' } }] },
    { code: code('Effect.OnKill(Action.Tips(Pay.Fixed(Unit.Amount(1)), At.Foot(-40)));'), errors: [{ messageId: 'arith', data: { op: 'unary -' } }] },
    { code: code('Effect.Stat(Stat.Luck, Op.Add(Unit.of(UnitKind.Count, a + b)));'), errors: [{ messageId: 'arith', data: { op: '+' } }] },
    // a Grows' value is checked like any declaration
    { code: code("Effect.Stat(Stat.Damage, Op.Boost(Grows((x) => Unit.of(UnitKind.Percent, 0.01 * x.n), (x) => 'why')));"), errors: [{ messageId: 'arith', data: { op: '*' } }] },
    // a destructured Unit helper inside a declaration
    { code: code('const { scale } = Unit;\nEffect.Stat(Stat.Damage, Op.Add(scale(Unit.Percent(10), c % 3)));'), errors: [{ messageId: 'arith', data: { op: '%' } }] },
    { code: code('Op.Add(Unit.Chance(18)).EachLevelUp.Add(Unit.Chance(5 + 5));'), errors: [{ messageId: 'arith', data: { op: '+' } }] },
    // through type wrappers, and a chain through `!`
    { code: code('Op.Add(<Amount>(a * 2));'), errors: [{ messageId: 'arith', data: { op: '*' } }] },
    { code: code('Op.Add((a * 2) as Amount);'), errors: [{ messageId: 'arith', data: { op: '*' } }] },
    { code: code('Op.Add(Unit.Count(1))!.EachLevelUp.Add(Unit.Count(n - 1));'), errors: [{ messageId: 'arith', data: { op: '-' } }] },
    // a Unit maker destructured inside a function
    { code: code('function f() { const { Percent } = Unit; return Percent(x / 2); }'), errors: [{ messageId: 'arith', data: { op: '/' } }] },
  ],
});

// ——— no bare numbers in an Op ———
run('op-needs-unit', {
  valid: [code('Op.Add(Unit.Count(1));'), code('Op.Add(v);'), code('Op.Nothing.EachLevelUp.Add(Unit.Count(1));'), code('Math.max(1, 2);')],
  invalid: [
    { code: code('Effect.Stat(Stat.Cutters, Op.Add(1));'), errors: [{ messageId: 'bare', data: { n: '1', name: 'Add' } }] },
    { code: code('Op.Mul(-0.5);'), errors: [{ messageId: 'bare', data: { n: '-0.5', name: 'Mul' } }] },
    { code: code('Op.Add(Unit.Chance(18)).EachLevelUp.Add(10);'), errors: [{ messageId: 'bare', data: { n: '10', name: 'Add' } }] },
    { code: code('Op.Add(Unit.Count(1))!.EachLevelUp.Add(5);'), errors: [{ messageId: 'bare', data: { n: '5', name: 'Add' } }] },
  ],
});

// ——— no hand-typed strings ———
run('no-loose-strings', {
  valid: [
    code('Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1)));'),
    code('Unit.of(UnitKind.Percent, x);'),
    // the counter's flag name (Nth, oncePerWave), Grows' reason and the game's own lookups have no typed name
    code("Effect.OnKill(Action.Reroll(), { nth: Nth(Enh(Unit.Count(10), Unit.Count(7)), 'duckKills'), oncePerWave: 'salmonWave' });"),
    code("Effect.Stat(Stat.Damage, Op.Boost(Grows((x) => Unit.Percent(x.n), (x) => `${x.n} peels owned`)));"),
    code("Effect.Stat(Stat.Damage, Op.Boost(Unit.scale(Unit.Percent(8), meta('wrists'))));"),
    // a free id
    code("Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(Source.Topping('salt').length)));"),
    // strings outside a declaration
    code("Action.Custom('meteor'); const s = 'damage';"),
  ],
  invalid: [
    {
      code: code("Effect.Stat('damage', Op.Add(Unit.Amount(1)));"),
      output: code('Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1)));'),
      errors: [{ messageId: 'typed', data: { text: "'damage'", fix: 'Stat.Damage' } }],
    },
    {
      code: code("Effect.Stat(Stat.Luck, Op.Add(Unit.of('count', n)));"),
      output: code('Effect.Stat(Stat.Luck, Op.Add(Unit.of(UnitKind.Count, n)));'),
      errors: [{ messageId: 'typed', data: { text: "'count'", fix: 'UnitKind.Count' } }],
    },
    {
      // no Stat in scope: reported, not fixed
      code: "import { Effect, Op, Unit } from '../effects';\nEffect.Stat('critChance', Op.Add(Unit.Chance(5)));",
      output: null,
      errors: [{ messageId: 'typed', data: { text: "'critChance'", fix: 'Stat.CritChance' } }],
    },
    {
      // only a type in scope (import type): reported, not fixed
      code: "import { Effect, Op, Unit } from '../effects';\nimport type { UnitKind } from '../effects/units';\nOp.Add(Unit.of('count', n));",
      output: null,
      errors: [{ messageId: 'typed', data: { text: "'count'", fix: 'UnitKind.Count' } }],
    },
    {
      // an action named by hand, inside an effect
      code: code("Effect.OnKill(Action.Custom('meteor'));"),
      errors: [{ messageId: 'loose' }],
    },
    {
      // an options field
      code: code("Effect.OnKill(Action.Reroll(), { scope: 'target' });"),
      errors: [{ messageId: 'loose' }],
    },
    {
      // a choice between hand-typed names
      code: code("Effect.OnKill(Action.Custom(big ? 'meteor' : 'comet'));"),
      errors: [{ messageId: 'loose' }, { messageId: 'loose' }],
    },
  ],
});

// ——— typed item names ———
const ITEMS = "import { Rarity } from './rarity';\nimport { OnPick, UpgradeKind, NeedsMeter } from './itemKinds';\n";
run('typed-item-names', {
  valid: [
    ITEMS + "Topping({ id: 'earplugs', rarity: Rarity.Common, maxLevel: 2, kind: UpgradeKind.Unique, onPick: OnPick.Bogo, needsMeter: NeedsMeter.Tank });",
    ITEMS + 'if (u.rarity === Rarity.Epic || kindOf(u) !== UpgradeKind.Consumable) go();',
    ITEMS + 'switch (p.rarity) { case Rarity.Rare: break; }',
    // other objects have kinds and picks of their own (a shop offer, a target pick)
    "const offer = { id: 'x', kind: 'special' }; const at = { pick: 'random', of: c }; if (o.kind === 'special') go();",
    // a route that happens to be called 'rare', and a word that isn't a rarity
    "const p = { id: 'x', route: 'rare', rarity: Rarity.Common }; if (u.rarity === 'uncommon') go();",
  ],
  invalid: [
    {
      code: ITEMS + "Topping({ id: 'earplugs', rarity: 'common', maxLevel: 2 });",
      output: ITEMS + "Topping({ id: 'earplugs', rarity: Rarity.Common, maxLevel: 2 });",
      errors: [{ messageId: 'typed', data: { text: "'common'", fix: 'Rarity.Common' } }],
    },
    {
      // a pizza: an object with an id and a rarity
      code: ITEMS + "const p = { id: 'romana', rarity: 'epic', kind: 'unique' };",
      output: ITEMS + "const p = { id: 'romana', rarity: Rarity.Epic, kind: UpgradeKind.Unique };",
      errors: [{ messageId: 'typed' }, { messageId: 'typed' }],
    },
    {
      code: ITEMS + "KitTopping({ id: 'x', rarity: Rarity.Rare, onPick: 'roulette', needsMeter: 'meter' });",
      output: ITEMS + "KitTopping({ id: 'x', rarity: Rarity.Rare, onPick: OnPick.Roulette, needsMeter: NeedsMeter.Meter });",
      errors: [{ messageId: 'typed' }, { messageId: 'typed' }],
    },
    {
      // checks, either way round, and a switch
      code: ITEMS + "if (u.rarity === 'legendary' || 'rare' !== p?.rarity || kindOf(u) === 'consumable') go(); switch (u.rarity) { case 'epic': break; }",
      output: ITEMS + 'if (u.rarity === Rarity.Legendary || Rarity.Rare !== p?.rarity || kindOf(u) === UpgradeKind.Consumable) go(); switch (u.rarity) { case Rarity.Epic: break; }',
      errors: [{ messageId: 'typed' }, { messageId: 'typed' }, { messageId: 'typed' }, { messageId: 'typed' }],
    },
    {
      // a card's kind, a fallback and a definition by hand (a shop offer's kind 'special' is its own: see valid)
      code: ITEMS + "if (c.kind === 'unique') go(); const r = p.rarity ?? 'common'; const d = RARITY_DEFS['epic'];",
      output: ITEMS + 'if (c.kind === UpgradeKind.Unique) go(); const r = p.rarity ?? Rarity.Common; const d = RARITY_DEFS[Rarity.Epic];',
      errors: [{ messageId: 'typed' }, { messageId: 'typed' }, { messageId: 'typed' }],
    },
    {
      // no Rarity in scope: reported, not fixed
      code: "const p = { id: 'x', rarity: 'rare' };",
      output: null,
      errors: [{ messageId: 'typed', data: { text: "'rare'", fix: 'Rarity.Rare' } }],
    },
  ],
});

// ——— typed pizza names (tools/eslint/pizzas.js) ———
const PZ = "import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from './pizzaNames';\nimport { ToppingArt } from './toppingArt';\n";
run('typed-pizza-names', {
  valid: [
    PZ + "Pizza({ id: PizzaId.Margherita, name: 'Margherita', perk: PizzaPerk.Damage, shape: Shape.Round, base: Base.Tomato, toppings: [ToppingArt.Basil], crust: Crust('#d9963f'), route: Route.Pizzeria });",
    PZ + 'if (p.route === Route.Rare || p.shape !== Shape.Square || pz.base === Base.Choc) go(); switch (p.route) { case Route.Special: break; }',
    // other things have shapes and bases of their own (a head, a backdrop), and a name that isn't a pizza's
    "if (h.shape === 'round' || layer.base === 'tomato' || p.shape === 'oval') go();",
    // a milestone without a pizza, and a pizza's name in another object
    "const m = { id: 'runs10', name: 'Play 10 runs' }; const offer = { id: 'x', name: 'Pizza', kind: 'special' };",
  ],
  invalid: [
    {
      code: PZ + "Pizza({ id: 'margherita', name: 'Margherita', perk: 'damage', shape: 'round', base: 'tomato', toppings: ['mozzarella', ToppingArt.Basil], crust: '#d9963f', route: 'pizzeria' });",
      output: PZ + "Pizza({ id: 'margherita', name: 'Margherita', perk: PizzaPerk.Damage, shape: Shape.Round, base: Base.Tomato, toppings: [ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#d9963f'), route: Route.Pizzeria });",
      errors: [{ messageId: 'typed', data: { text: "'margherita'", fix: 'PizzaId.<its name>' } }, ...Array(6).fill({ messageId: 'typed' })],
    },
    {
      // checks, either way round, a switch on a route and a fallback
      code: PZ + "if (p.route === 'rare' || 'square' !== pz.shape || q.type.base === 'choc') go(); switch (x.route) { case 'pizzeria': break; } const r = p.route ?? 'special';",
      output: PZ + 'if (p.route === Route.Rare || Shape.Square !== pz.shape || q.type.base === Base.Choc) go(); switch (x.route) { case Route.Pizzeria: break; } const r = p.route ?? Route.Special;',
      errors: Array(5).fill({ messageId: 'typed' }),
    },
    {
      // no fix when the name isn't in scope
      code: "if (p.route === 'milestone') go();",
      output: null,
      errors: [{ messageId: 'typed', data: { text: "'milestone'", fix: 'Route.Milestone' } }],
    },
    {
      // a picture the art doesn't draw (a typo): no fix, it's named
      code: PZ + "Pizza({ id: PizzaId.Margherita, toppings: ['mozarella'] });",
      output: null,
      errors: [{ messageId: 'typed', data: { text: "'mozarella'", fix: 'ToppingArt.<one of src/data/toppingArt.ts>' } }],
    },
    {
      // a milestone's prize
      code: PZ + "const m = { id: 'wave10', name: 'Reach wave 10', pizza: 'deepdish' };",
      output: null,
      errors: [{ messageId: 'typed', data: { text: "'deepdish'", fix: 'PizzaId.<its name>' } }],
    },
    {
      // a pizza written as a bare object, outside the builder
      code: PZ + "const p = { id: PizzaId.Margherita, perk: PizzaPerk.Damage, shape: Shape.Round };",
      output: null,
      errors: [{ messageId: 'bare' }],
    },
  ],
});

// ——— step 4: no pizza perk checked by name ———
run('no-perk-names', {
  valid: [
    'if (hasRule(p, Rule.ThickCrust)) block();',
    'const t = ruleOf(f.target, Rule.Disarm);',
    // the firing perk, or a perk held in a variable, isn't a name
    'if (q.type.perk === fire.perk) keep(q);',
    "if (f.type.id === 'golden') pay();",
    "const has = traits.has('regen');",
  ],
  invalid: [
    { code: "if (p.perk === 'thick') block();", errors: [{ messageId: 'named', data: { perk: 'thick' } }] },
    { code: "if (f.target?.perk !== 'disarm') return;", errors: [{ messageId: 'named', data: { perk: 'disarm' } }] },
    { code: "const s = p.type.perk === 'rotate';", errors: [{ messageId: 'named', data: { perk: 'rotate' } }] },
    { code: "const n = run.enhancedPerks.has('slamStun') ? 2.5 : 1.5;", errors: [{ messageId: 'named', data: { perk: 'slamStun' } }] },
    { code: "switch (p.perk) { case 'shield': break; }", errors: [{ messageId: 'named', data: { perk: 'shield' } }] },
  ],
});

// ——— step 4: a perk's one-off never reads its own off-switch ———
run('no-own-off-switch', {
  valid: [
    'if (!grantsPerk(t, perk)) return;',
    'for (const p of fire.pizzas) p.perkFired();',
    // a write is the pizza's own business
    'p.perkFrozen = false;',
  ],
  invalid: [
    { code: 'if (t.stale || t.perkFrozen) return;', errors: [{ messageId: 'own' }, { messageId: 'own' }] },
    { code: 'if (p.perkOff) return false;', errors: [{ messageId: 'own' }] },
    { code: 'if (p === this.a.possessed()) return;', errors: [{ messageId: 'own' }] },
  ],
});

// ——— no gameplay in tweens (tools/eslint/tweens.js) ———
run('no-gameplay-in-tweens', {
  valid: [
    // looks only: destroy, a puff, a sound, a cosmetic roll, a nested look
    "a.sc.tweens.add({ targets: img, y: 10, duration: 200, onComplete: () => { img.destroy(); a.fx.puff(x, y, 4); a.sfx('sfx_x'); img.angle = crand() * 360; } });",
    'this.tweens.add({ targets: b, alpha: 0, duration: 90, onUpdate: () => (b.x += 1), onComplete: () => this.tweens.add({ targets: b, scale: 0, duration: 60, onComplete: () => b.destroy() }) });',
    // a call through a look's own object is a look: a.fx.burn is a flame
    'a.sc.tweens.addCounter({ from: 0, to: 1, duration: 300, onUpdate: () => crand() < 0.4 && a.fx.burn(m.x, m.y) });',
    // the game clock's tweens are where gameplay belongs
    "clockOf(a.sc).tween({ targets: m, x: 1, duration: 480, onComplete: () => { m.destroy(); this.h.dealDamage(f, dmg, 'explode', 500); } });",
    // a scene's own events and a loader's aren't an animation's
    "this.events.once('update', () => this.killFoot(f));",
    "this.load.once('complete', () => { run.coins = 0; });",
    // listed as visual-only, with a reason
    "sc.tweens.add({ targets: t2, y: 1, duration: 230,\n  // visual-only: the ending's cutscene (dust.spawn is a particle puff)\n  onComplete: () => dust.spawn({ x: 1 }) });",
    // a known hit on Phaser's time, listed as debt with its reason
    "sc.tweens.addCounter({ from: 0, to: 1, duration: 360,\n  // phaser-time debt: the cannon pie lands as its picture's flight ends\n  onComplete: () => land() });",
    // a foot's picture (its root) is a look; `this` outside Foot.ts isn't a foot
    "a.sc.tweens.add({ targets: f.root, y: 10, scaleX: 1.1, duration: 120, yoyo: true });",
    "this.tweens.add({ targets: this, x: 10, duration: 100 });",
    // a foot moved on the game clock
    "clockOf(a.sc).tween({ targets: f, y: p.surfaceY, duration: 200, ease: 'Quad.In' });",
    // an image's x is the image's
    'a.sc.tweens.add({ targets: st, t: 1, duration: 200, onUpdate: () => { img.x = st.t; img.y = 2; } });',
  ],
  invalid: [
    "a.sc.tweens.add({ targets: m, x: 1, duration: 480, onComplete: () => { m.destroy(); this.h.dealDamage(f, dmg, 'explode', 500); } });",
    "a.sc.tweens.add({ targets: img, y: 1, duration: 300, onComplete: () => a.hitPizza(p, 1, 'BOMBED!') });",
    { code: "k.sc.tweens.add({ targets: f, y: 1, duration: 300, onComplete: () => { f.puppet = false; f.setState('hover'); k.stun(f, 2); } });", errors: [{ messageId: 'target' }, { messageId: 'write' }, { messageId: 'call' }, { messageId: 'call' }] },
    // a sweep that hurts what it passes
    'k.sc.tweens.add({ targets: o, u: 1, duration: 900, onUpdate: () => { for (const f of k.host.live()) k.host.hurt(f, 15); } });',
    // a continuation a fight passed down (a method callback too)
    'a.sc.tweens.add({ targets: st, t: 1, duration: 500, onComplete() { if (a.inWave()) onLand(); } });',
    // a gameplay roll
    { code: 'a.sc.tweens.add({ targets: img, y: 1, duration: 300, onComplete: () => a.quip(x, y, rnd(GROANS)) });', errors: [{ messageId: 'random' }] },
    { code: 'this.tweens.add({ targets: img, y: 1, duration: 300, onComplete: () => { img.y = Math.random() * 10; } });', errors: [{ messageId: 'random' }] },
    { code: 'this.tweens.add({ targets: img, y: 1, duration: 300, onComplete: () => { img.y = rng.play() * 10; } });', errors: [{ messageId: 'random' }] },
    { code: 'a.sc.tweens.add({ targets: img, y: 1, duration: 300, onComplete: () => Phaser.Utils.Array.Shuffle(team) });', errors: [{ messageId: 'random' }] },
    // state: a foot's place, its brain, the run
    { code: 'a.sc.tweens.add({ targets: f, x: 9, duration: 300, onComplete: () => (f.x = SEAT[0]) });', errors: [{ messageId: 'target' }, { messageId: 'write' }] },
    { code: 'k.sc.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => { f.brain.webbed = 1; } });', errors: [{ messageId: 'write' }] },
    { code: 'this.sc.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: () => { this.run.coins += 5; } });', errors: [{ messageId: 'write' }] },
    // gameplay scheduled from a tween's end still starts on the tween's time
    "a.sc.tweens.add({ targets: img, y: 1, duration: 200, onComplete: () => a.sc.time.delayedCall(160, () => a.hitPizza(p, 1, 'X')) });",
    // a tween's and a sprite's own events
    "tw.on('complete', () => a.damageFoot(f, 10));",
    { code: 'sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => { f.hp -= 1; });', errors: [{ messageId: 'write' }] },
    // a Phaser tween of a foot's place
    { code: "a.sc.tweens.add({ targets: f, y: p.surfaceY, duration: 200, ease: 'Quad.In' });", errors: [{ messageId: 'target' }] },
    // inside Foot.ts, `this` is the foot: its tween and a write to its x
    { code: "this.scene.tweens.add({ targets: this, x: this.x + dx, duration: 180 });", filename: 'src/game/Foot.ts', errors: [{ messageId: 'target' }] },
    { code: 'this.scene.tweens.add({ targets: this.root, alpha: 0, duration: 120, yoyo: true, onYoyo: () => { this.x = this.laneX; } });', filename: 'src/game/Foot.ts', errors: [{ messageId: 'write' }] },
    // a listing needs its reason
    { code: 'sc.tweens.add({ targets: t2, y: 1, duration: 230,\n  // visual-only\n  onComplete: () => dust.spawn({ x: 1 }) });', errors: [{ messageId: 'reason' }] },
    { code: 'sc.tweens.addCounter({ from: 0, to: 1, duration: 360,\n  // phaser-time debt\n  onComplete: () => land() });', errors: [{ messageId: 'reason' }] },
  ].map((c) => (typeof c === 'string' ? { code: c, errors: [{ messageId: 'call' }] } : c)),
});

// ——— no gameplay in timers (tools/eslint/timers.js) ———
run('no-gameplay-in-timers', {
  valid: [
    // looks only: a sound, a puff, a bubble, a tint, a nested look tween
    "a.sc.time.delayedCall(450, () => { a.sfx('sfx_x'); a.fx.puff(x, y, 4); img.clearTint(); a.sc.tweens.add({ targets: img, alpha: 0, duration: 200, onComplete: () => img.destroy() }); });",
    "a.sc.time.addEvent({ delay: 260, loop: true, callback: () => img.active && a.fx.glint(img.x + crand() * 80, img.y) });",
    // the game clock is where gameplay belongs
    "clockOf(a.sc).after(300, () => a.hitPizza(p, 1, 'X'));",
    'clockOf(a.sc).timer({ delay: 2500, loop: true, callback: () => !p.dead && a.freezePerk(p, 3) });',
    'this.clock.after(90, () => f.alive && this.hitFoot(f, x + 12, y - 12));',
    // listed as visual-only, with a reason (before the callback, or before its `callback:` key)
    "this.sc.time.delayedCall(ms,\n  // visual-only: the live backdrop's thunder\n  fn);",
    'this.sc.time.addEvent({ delay: ms, loop: true,\n  // visual-only: the live backdrop\'s flashes\n  callback: fn });',
    // a page timer that only looks
    "window.setTimeout(() => pill?.classList.remove('grabbed'), 1100);",
    // the game clock's time, and an arena's now()
    'const t = a.now() - t0;',
    'const k = clock.now - start;',
    // a real-time read that says why, on its line or the line before
    'this.stoneUntil = sc.time.now + ms; // real-time: the stone tint\'s own time (a look)',
    '// real-time: the build\'s time budget\nconst t0 = performance.now();',
    // (writing a field called now, or calling a method called now, isn't reading a real-time clock)
    'state.time.now = 0;',
    'const n = host.time.now();',
  ],
  invalid: [
    "a.sc.time.delayedCall(160, () => a.hitPizza(p, 1, 'X'));",
    "sc.time.addEvent({ delay: 1000, loop: true, callback: () => { if (!p.dead && a.inWave()) a.hitSoft(p, 1, 'DRAINED!'); } });",
    // a state change and a gameplay roll
    { code: 'a.sc.time.delayedCall(900, () => { f.brain.ready = true; });', errors: [{ messageId: 'write' }] },
    { code: 'k.sc.time.delayedCall(40, () => { f.x = home.x + (Math.random() - 0.5) * 30; });', errors: [{ messageId: 'write' }, { messageId: 'random' }] },
    // a continuation a fight passed down, and a callback passed by name
    'a.sc.time.delayedCall(warn * 1000, () => onLand());',
    { code: 'a.sc.time.delayedCall(ms, fn);', errors: [{ messageId: 'named' }] },
    { code: 'this.time.addEvent({ delay: 16, loop: true, callback: this.tick });', errors: [{ messageId: 'named' }] },
    // the run's flow
    'this.time.delayedCall(700, () => this.beginWave(n));',
    'this.time.delayedCall(2400, () => this.victory());',
    // a config made elsewhere
    { code: 'a.sc.time.addEvent(cfg);', errors: [{ messageId: 'named' }] },
    // a page timer is real time too
    'window.setTimeout(() => this.killFoot(f), 400);',
    { code: 'setTimeout(next, 50);', errors: [{ messageId: 'named' }] },
    // a listing needs its reason
    { code: 'a.sc.time.delayedCall(ms,\n  // visual-only\n  fn);', errors: [{ messageId: 'reason' }] },
    // reads of a real-time clock
    { code: 'const t0 = a.sc.time.now;', errors: [{ messageId: 'now' }] },
    { code: 'const dt = Math.min(0.05, sc.game.loop.delta / 1000);', errors: [{ messageId: 'now' }] },
    { code: 'if (performance.now() - t0 > 12) return;', errors: [{ messageId: 'now' }] },
    { code: 'const stamp = Date.now();', errors: [{ messageId: 'now' }] },
    { code: 'this.lastKillAt = this.nowT;', filename: 'src/scenes/GameScene.ts', errors: [{ messageId: 'now' }] },
    { code: 'const t = performance.now(); // real-time', errors: [{ messageId: 'reason' }] },
  ].map((c) => (typeof c === 'string' ? { code: c, errors: [{ messageId: 'call' }] } : c)),
});

// ——— the core is plain (stage 3): no Phaser, no page ———
{
  const fx = (f) => new URL(`./fixtures/core-plain/${f}`, import.meta.url).pathname;
  const at = fx('core/x.ts');
  run('core-is-plain', {
    valid: [
      { code: "import { plain } from '../lib/plain';\nexport const a = plain;", filename: at },
      { code: "import type { middle } from '../lib/middle';\nexport type M = typeof middle;", filename: at },
      { code: "import type { far } from '../lib/far';\nexport type F = typeof far;", filename: at },
      { code: 'const w = { window: 1 };\nexport const x = w.window + Math.max(1, 2);', filename: at },
      { code: 'export function f(document: number): number {\n  return document + 1;\n}', filename: at },
    ],
    invalid: [
      { code: "import Phaser from 'phaser';", filename: at, errors: [{ messageId: 'phaser' }] },
      { code: "import type Phaser from 'phaser';", filename: at, errors: [{ messageId: 'phaser' }] },
      { code: "import { view } from '../lib/view';", filename: at, errors: [{ messageId: 'phaser' }] },
      { code: "import type { view } from '../lib/view';", filename: at, errors: [{ messageId: 'phaser' }] },
      { code: "import { middle } from '../lib/middle';", filename: at, errors: [{ messageId: 'reaches' }] },
      { code: "import { far } from '../lib/far';", filename: at, errors: [{ messageId: 'reaches' }] },
      { code: "export { far } from '../lib/far';", filename: at, errors: [{ messageId: 'reaches' }] },
      { code: "import { cycA } from '../lib/cycA';", filename: at, errors: [{ messageId: 'reaches' }] },
      { code: 'const f = fetch;', filename: at, errors: [{ messageId: 'dom' }] },
      { code: "const m = import('phaser');", filename: at, errors: [{ messageId: 'phaser' }] },
      { code: 'const w = window.innerWidth;', filename: at, errors: [{ messageId: 'dom' }] },
      { code: "const s = localStorage.getItem('k');", filename: at, errors: [{ messageId: 'dom' }] },
      { code: 'requestAnimationFrame(() => 0);', filename: at, errors: [{ messageId: 'dom' }] },
      { code: 'let c: HTMLCanvasElement | null = null;', filename: at, errors: [{ messageId: 'dom' }] },
      { code: 'let s: Phaser.Scene | null = null;', filename: at, errors: [{ messageId: 'dom' }] },
    ],
  });
}

// ——— one vocabulary: no old shorthand (tools/eslint/procs.js) ———
run('no-old-shorthand', {
  valid: [
    code("const a = Ability('Neon Pulse', [\n  Effect.Every(\n    Unit.Seconds(5),\n    Action.Damage(Unit.Mult(2.5), Target.All),\n  ),\n], Look.Zap(Colour.Pink));"),
    code('const e = Effect.OnKill(\n  Unit.Chance(15),\n  Action.Summon(Ally.FriendlyGhost),\n).Cap(Unit.Chance(60));'),
    code('const e = Effect.Every(\n  Unit.Seconds(15),\n  Action.Custom(Custom.Meteor),\n).At(Pick.Random(InPlay)).Reset(Reset.Wave);'),
    code("const t = Topping({ id: 'flour', effects: [\n  Effect.OnKill(\n    Unit.Chance(20),\n    Action.Damage(Unit.Mult(1), Target.Killed(Unit.Px(150))),\n  ),\n], look: Look.Burst(Colour.White) });"),
    // a stat's own options are an object (not a trigger), and a hex colour outside a look is the art's business
    code('const s = Effect.Stat(Stat.Damage, Op.Add(Unit.Amount(1)), { phase: Phase.Peel });'),
    code('const tint = 0xff5a3c;'),
    // runtime code that builds actions
    code('k.host.runFx([Action.Chain(Unit.Mult(2), Unit.Count(2), Target.Struck)], { foot: f }, 0x9fd8ff);'),
    // a promise's then is a call, not a name defined
    code('p.then(() => 1);'),
    // other data with a `t` that isn't a trigger
    code("const row = { t: 'wave', x: 1, y: 2 };"),
  ],
  invalid: [
    { code: code("const a = ab('Neon Pulse', every(5), [D(2.5, all)], PINK, 'zap');"), errors: [{ messageId: 'builder' }, { messageId: 'builder' }] },
    { code: code("const p = pr(kill(0.2), [ST(1, hit(100))], 0xffffff, 'burst');"), errors: [{ messageId: 'builder' }, { messageId: 'builder' }] },
    { code: code('const x = P.TH;'), errors: [{ messageId: 'namespace' }] },
    { code: code('const t = TRIG.every(6);'), errors: [{ messageId: 'namespace' }] },
    { code: code('const e = Effect.Proc(proc);'), errors: [{ messageId: 'removed' }] },
    { code: code('const a = Action.Seq(Action.Apply(Status.Slow(Unit.Seconds(3), Unit.Percent(40))), Action.Show(Look.Sticky));'), errors: [{ messageId: 'removed' }, { messageId: 'removed' }, { messageId: 'removed' }, { messageId: 'removed' }] },
    { code: code('const a = Action.Ability(fx);'), errors: [{ messageId: 'removed' }] },
    { code: code("const t = ProcTopping({ id: 'flour', proc });"), errors: [{ messageId: 'procTopping' }] },
    { code: code("const f = { e: 'dmg', x: 2, at: { to: 'all' } };"), errors: [{ messageId: 'oldData' }] },
    { code: code("const a = { trigger: { t: 'every', sec: 5 }, fx: [] };"), errors: [{ messageId: 'oldData' }, { messageId: 'oldData' }] },
    { code: code('const e = Effect.OnKill(Action.Custom(Custom.Meteor), { scope: Scope.Each, chance: Unit.Chance(5) });'), errors: [{ messageId: 'options' }] },
    { code: code('const e = Effect.Every(Unit.Seconds(15), Action.Custom(Custom.Meteor), { reset: Reset.Wave });'), errors: [{ messageId: 'options' }] },
    { code: code("const a = Ability('x', list, Look.Burst(0xff5a3c));"), errors: [{ messageId: 'hex' }, { messageId: 'hex' }] },
    { code: code("const t = Topping({ id: 'x', effects, look: { style: 'burst', colour: 0xff5a3c } });"), errors: [{ messageId: 'hex' }] },
    { code: code('const e = Effect.PeelClock(Unit.Seconds(5), from, Cond.Ready, acts, { fireIf: Cond.Ready });'), errors: [{ messageId: 'options' }] },
    { code: code('const m = { then: () => 1 };'), errors: [{ messageId: 'then' }] },
    { code: code('class X { then() { return 1; } }'), errors: [{ messageId: 'then' }] },
  ],
});

// ——— all the rules together, over several fix passes (a list's fix first, then its calls') ———
{
  const linter = new Linter({ configType: 'flat' });
  const config = [
    {
      files: ['**/*.ts'],
      languageOptions: { parser: tseslint.parser },
      plugins: { effects: plugin },
      rules: Object.fromEntries(Object.keys(plugin.rules).map((r) => [`effects/${r}`, 'error'])),
    },
  ];
  const before = code("  stat('x', [Effect.Stat('damage', Op.Add(Unit.Amount(1))), Effect.OnKill(Unit.Chance(5), Action.Custom(Custom.Meteor)).Scope(Scope.Each)]);");
  const after = code(
    "  stat('x', [\n    Effect.Stat(\n      Stat.Damage,\n      Op.Add(Unit.Amount(1)),\n    ),\n    Effect.OnKill(\n      Unit.Chance(5),\n      Action.Custom(Custom.Meteor),\n    ).Scope(Scope.Each),\n  ]);",
  );
  const r = linter.verifyAndFix(before, config, { filename: 'x.ts' });
  assert.deepEqual(r.messages, []);
  assert.equal(r.output, after);
  ran++;
}

console.log(`effects lint rules: ${ran} cases passed`);
