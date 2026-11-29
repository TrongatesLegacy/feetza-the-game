// Dev-only: every topping and pizza sits in the file for its role (docs/effects-plan.md, "Items by role"). The role is
// worked out from what the item declares (src/data/itemRoles.ts); a topping's file is
// src/content/toppings/<role>.ts, an ordinary pizza's src/content/pizzas/<role>.ts, a Legendary's
// src/content/pizzas/legendaries/act<n>.ts. `npm run golden` runs it (F.itemRoles()) and fails on any problem, and on
// any of its own tests (fixtures with known roles, and a misplaced item it must catch).

import { Pizza, type PizzaType } from './data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from './data/pizzaNames';
import { Rarity } from './data/rarity';
import { Role, pizzaFile, toppingRole } from './data/itemRoles';
import { Topping } from './data/toppingDefs';
import { ToppingArt } from './data/toppingArt';
import type { Upgrade } from './data/upgrades';
import { Action, Effect, Op, Rule, Stat, Target, Unit } from './effects';
import { OnPick } from './data/itemKinds';

const TOPPING_FILES = import.meta.glob<{ toppings: Upgrade[] }>('/src/content/toppings/*.ts', { eager: true });
const PIZZA_FILES = import.meta.glob<{ pizzas: PizzaType[] }>('/src/content/pizzas/**/*.ts', { eager: true });

const ROLES = new Set<string>(Object.values(Role));
const LEGEND_FILE = /^legendaries\/act([1-9]|10)$/;
/** The files a topping or a pizza may be in: a role's (toppings have no borrowers, pizzas no trade-offs), or an act's. */
const TOPPING_FILE = (f: string) => ROLES.has(f) && f !== Role.Borrowers;
const PIZZA_FILE = (f: string) => LEGEND_FILE.test(f) || (ROLES.has(f) && f !== Role.Tradeoffs);

/** Each file's items, by its name under `dir` ('damage', 'legendaries/act4'). */
function byFile<M, T>(glob: Record<string, M>, dir: string, list: (m: M) => readonly T[]): Record<string, readonly T[]> {
  return Object.fromEntries(Object.entries(glob).map(([path, m]) => [path.slice(dir.length).replace(/\.ts$/, ''), list(m) ?? []]));
}

/** What's wrong with these files: an item in another role's file, one whose role can't be worked out, a file that
 *  isn't a role's. `want` is the file an item belongs in. */
export function placementProblems<T extends { id: string }>(what: string, files: Record<string, readonly T[]>, want: (t: T) => string | null, okFile: (f: string) => boolean): string[] {
  const out: string[] = [];
  for (const [file, items] of Object.entries(files)) {
    if (!okFile(file)) out.push(`${what} file ${file}.ts isn't a role's (src/data/itemRoles.ts Role)`);
    for (const it of items) {
      const w = want(it);
      if (w === null) out.push(`${what} ${it.id} (${file}.ts): no role can be worked out from its effects; give what it declares a role in src/data/itemRoles.ts`);
      else if (w !== file) out.push(`${what} ${it.id} is in ${file}.ts, but what it declares makes it ${w}: move it to ${w}.ts`);
    }
  }
  return out;
}


/** Fixtures with known roles: the classifier's own tests. */
function selfTests(): { problems: string[]; tests: number } {
  const t = (id: string, rarity: Rarity, effects: Upgrade['effects']): Upgrade => Topping({ id, name: id, icon: '·', rarity, maxLevel: 1, effects });
  const cases: [Upgrade, string][] = [
    [
      t('fx-damage', Rarity.Common, [
        Effect.Stat(
          Stat.Damage,
          Op.Add(Unit.Amount(2)),
        ),
      ]),
      Role.Damage,
    ],
    [
      // (a catch the worse way: faster feet)
      t('fx-tradeoff', Rarity.Rare, [
        Effect.Stat(
          Stat.Damage,
          Op.Mul(Unit.Mult(1.4)),
        ),
        Effect.Stat(
          Stat.SpeedMult,
          Op.Mul(Unit.Mult(1.1)),
        ),
      ]),
      Role.Tradeoffs,
    ],
    [
      // (a trade-off whose upside is the shop's is the shop's)
      t('fx-shop', Rarity.Common, [
        Effect.Stat(
          Stat.ShopDiscount,
          Op.Add(Unit.Percent(20)),
        ),
        Effect.Stat(
          Stat.CardDelta,
          Op.Sub(Unit.Count(1)),
        ),
      ]),
      Role.Shop,
    ],
    [
      t('fx-events', Rarity.Common, [
        Effect.Stat(
          Stat.CoinMult,
          Op.Add(Unit.Percent(5)),
        ),
        Effect.Stat(
          Stat.EventMult,
          Op.Add(Unit.Percent(25)),
        ),
      ]),
      Role.Events,
    ],
    [
      t('fx-sustain', Rarity.Common, [
        Effect.Stat(
          Stat.Shields,
          Op.Add(Unit.PerWave(1)),
        ),
      ]),
      Role.Sustain,
    ],
    [
      t('fx-auto', Rarity.Common, [
        Effect.OnKill(
          Unit.Chance(20),
          Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Killed(Unit.Px(100))),
          Action.Damage(Unit.Mult(1), Target.Killed(Unit.Px(100))),
        ),
      ]),
      Role.Auto,
    ],
    [
      t('fx-control', Rarity.Common, [
        Effect.OnKill(
          Unit.Chance(20),
          Action.Stun(Unit.Seconds(1), Target.Killed(Unit.Px(100))),
        ),
      ]),
      Role.Control,
    ],
  ];
  const out: string[] = [];
  for (const [u, want] of cases) if (toppingRole(u) !== want) out.push(`self-test: ${u.id} reads ${toppingRole(u)}, not ${want}`);
  const pz = (rarity: Rarity, act: number | undefined, effects: PizzaType['effects']) =>
    Pizza({
      id: PizzaId.Margherita, name: 'fx', perk: PizzaPerk.Damage,
      shape: Shape.Round, base: Base.Tomato, cheese: 0.5, toppings: [ToppingArt.Basil], crust: Crust('#d9963f'), cost: 0, route: Route.Pizzeria, rarity, act,
      effects: effects!,
    });
  const regen = pz(Rarity.Rare, undefined, [
    Effect.Rule(
      Rule.Regen,
      Unit.Seconds(20),
    ),
  ]);
  const borrow = pz(Rarity.Epic, undefined, [
    Effect.Rule(Rule.Echo),
  ]);
  const legend = pz(Rarity.Legendary, 7, [
    Effect.Rule(
      Rule.Regen,
      Unit.Seconds(20),
    ),
  ]);
  const lost = pz(Rarity.Legendary, undefined, [
    Effect.Rule(
      Rule.Regen,
      Unit.Seconds(20),
    ),
  ]);
  for (const [p, want] of [[regen, Role.Sustain], [borrow, Role.Borrowers], [legend, 'legendaries/act7'], [lost, null]] as const)
    if (pizzaFile(p) !== want) out.push(`self-test: a pizza reads ${pizzaFile(p)}, not ${want}`);
  // a misplaced item, an item with no role and files that aren't a role's are each caught (the check's own predicates)
  const armed = t('fx-armed', Rarity.Common, [
    Effect.OnPick(OnPick.Arm),
  ]);
  const caught = placementProblems('topping', { damage: [cases[5][0], armed], nowhere: [], borrowers: [] }, toppingRole, TOPPING_FILE);
  if (caught.length !== 4) out.push(`self-test: topping placement found ${caught.length} problems in a fixture with 4`);
  const files = { 'legendaries/act1': [lost], 'legendaries/act0': [], 'legendaries/act11': [], tradeoffs: [], 'legendaries/act10': [], sustain: [regen] };
  const pcaught = placementProblems('pizza', files, pizzaFile, PIZZA_FILE);
  if (pcaught.length !== 4) out.push(`self-test: pizza placement found ${pcaught.length} problems in a fixture with 4`);
  return { problems: out, tests: cases.length + 4 + 2 };
}

/** Every item's placement, the registries' coverage, and the self-tests: problems (none: all in place). */
export function itemRoles(): { problems: string[]; toppings: Record<string, number>; pizzas: Record<string, number>; tests: number } {
  const tops = byFile(TOPPING_FILES, '/src/content/toppings/', (m) => m.toppings);
  const pizzas = byFile(PIZZA_FILES, '/src/content/pizzas/', (m) => m.pizzas);
  const problems = [
    ...placementProblems('topping', tops, toppingRole, TOPPING_FILE),
    ...placementProblems('pizza', pizzas, pizzaFile, PIZZA_FILE),
  ];
  const self = selfTests();
  problems.push(...self.problems);
  // (the registries list every item once: src/data/itemOrder.ts throws as the game loads if not)
  const count = (files: Record<string, readonly unknown[]>) => Object.fromEntries(Object.entries(files).map(([f, l]) => [f, l.length]));
  return { problems, toppings: count(tops), pizzas: count(pizzas), tests: self.tests };
}
