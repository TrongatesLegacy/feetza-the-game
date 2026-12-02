# Effects plan: one plug-and-play system for perks, toppings and peels

Status: **approved; step 1 done (2026-11-27, branch effects-1): units, stat definitions, the modifier ledger, STATS from the ledger. Step 2 done (2026-11-28, branch effects-2): the balance sim made repeatable, the golden check, the trigger bus, the perks' behaviours ported (most families), one deal function for shop cards, and typed names for sources, tags and units. Step 4's lint rules done early (2026-11-28, branch effects-lint): `npm run lint` and `npm run check`. Tron's four rule decisions (2026-11-28, branch rules-1): reach cuts on the base, Exclusive Menu redesigned, a possessed pizza's perks all stop, looks on cosmetic randomness. Readable item declarations (2026-11-28, branch items-1, pulled forward from step 4): typed rarity and item names, named item fields, card text generated from the effects, the shop card's fixed slots. Step 3 done (2026-11-28, branch effects-3): the leftover perk families, the Legendaries, the toppings (no game code tests a topping's id) and the peels on the effect system, and `F.effectsAudit()`. Step 4 done (2026-11-28, branch effects-4): the refactor is complete. The peels' triggers on a bus, the last 23 pizzas declared, shared area actions, one off-switch rule, and the guards on (types, the audit in `npm run check`, two lint rules). The balance sim repeats itself (2026-11-28, branch sim-repeat): four more leaks fixed, every seeded run identical every field, `npm run sim:repeat`. Pizzas declared like toppings (2026-11-29, branch core-4): typed names, one builder, each pizza's effects on the pizza, its card text generated. Procs and peel abilities (2026-11-29, branch effects-procs): one vocabulary for the peels' abilities, the toppings' procs and the pizzas' triggers (a trigger and its typed actions, chains for options, looks on the item, a named palette), the old shorthand gone. The Pizzeria and the Golden Menu (2026-12-02, branch meta-effects): the Pizzeria's upgrades and the Golden Menu's items declared as effects, their text generated.** See "Step 1: what was built", "Step 2: what was built", "Lint rules", "Rule decisions", "Item declarations and card text", "Step 3: what was built", "Step 4: what was built", "The balance sim repeats itself" "Pizzas declared like toppings", "Procs and peel abilities" and "The Pizzeria and the Golden Menu" at the end; "How to add a new item" there is the checklist for what comes next.

## The problem

Anything that changes the game is wired by hand in several places, and each place has to know about each item:

- **Toppings** change numbers through their `apply(stats, level)` in `src/data/toppings*.ts`, and some act in play through checks by id spread across the scene (`run.level('happyhour')` and similar).
- **Pizza perks** add numbers through `c('perk')` in `Run.recompute`. Their behaviour lives in `src/game/pizzaPerks.ts` (about 2,800 lines, with more than 200 checks by perk name).
- **Peels** have their own effect list in `src/game/abilities.ts`. The heroes and the Pizzeria's upgrades have their own paths too.
- **The STATS tab** (`src/game/buildStats.ts`) has a hand-written tile for each number. A new number with no tile went unseen; Mac & Cheese's extra card was one.

Today's safety net (9b94642): a number that no tile shows is listed under **More effects**, and the dev build logs a `[stats]` error. That stops things going missing from the STATS tab. It doesn't fix how they are wired.

## The idea: items declare effects, and adapters do the rest

Every item (topping, pizza, peel, hero, Pizzeria upgrade, Legendary) declares a list of **effects** built from a small, shared vocabulary. It no longer writes code that pokes at the game. Each kind of effect has one **adapter** that knows three things:

1. how to apply it in play, in one place for every source;
2. how to show it on the STATS tab, with its tile, number, note and "from" chips;
3. how it scales: level, enhanced, Napoletana's boost, Echo Slice copies, heat for Legendaries.

Items say what they do in one line each:

```ts
effects: [
  Effect.Stat(Stat.ConsumableCards, Op.Add(1)),                         // Mac & Cheese
  Effect.OnKill(Unit.Chance(15), Action.Summon(Ally.FriendlyGhost)),         // Phantom Waltz
  Effect.Every(Unit.Seconds(20), Action.BlowUp(Target.Diving)),              // Steam Bun Pie
  Effect.OnStomp(Unit.PerWave(1), Action.Block(Unit.Seconds(1))),                 // Granite Crust
]
```

**Arguments are plain and positional, and every number carries its unit.** `Unit.Chance(15)`, `Unit.Seconds(20)` and `Unit.PerWave(1)` give **branded numbers**. Like everything else, the units sit under one name, `Unit.`, so typing it lists them all and none can clash with a stat or an ally of the same name.
- **At typecheck:** `Seconds` is its own type, so passing one where a `Chance` belongs doesn't compile, and neither does passing a bare `20`.
- **At run time:** each is an ordinary number. The maths works on it directly, saves store `20`, and it costs nothing.
- **Range checks:** each unit's function checks its own range, so a chance must be 0–100%.

A class (`new Seconds(20)`) would add costs and protect less:
- Two classes with the same shape are interchangeable in TypeScript, so `Seconds` and `Chance` would still swap unless branded anyway.
- Every use would need `.value` or a method.
- Saving one gives `{ value: 20 }`, which loses the class on load.

**Chance and Percent are different units.**
- **`Unit.Chance(15)`** is a probability: it gets rolled.
- **`Unit.Percent(10)`** is a size: +10% damage, 30% slower.

Both are written the way people say them (15, 10) and stored as fractions (0.15, 0.1), so the maths is the same everywhere and nobody has to remember which form a number is in.

**The units hold no maths of their own.** They are plain numbers. What can be done with each lives beside it in the unit's module, so it's never redone by hand in an effect:
- `Unit.roll(chance)`: the one place gameplay rolls happen (`Math.random`, seeded in the sim);
- `Unit.boost(value, percent)` and `Unit.cut(value, percent)`: grow or shrink a number by a percentage;
- `Unit.ticks(seconds, dt)`: timers.

Totals (how bonuses stack, in which order, and their caps) aren't the units' job. They belong to the modifier ledger below.

An effect takes a typed object only where it has optional extras.

Each kind of effect is written **once**, in its own file: its fields, and what it does in play, on STATS, when scaled and in searches. Writing it once gives both the `Effect.OnKill(...)` used above and its registered behaviour:

```ts
// effects/onKill.ts: everything about "on kill", in one place
export const OnKill = effectKind('onKill', {
  // its fields (typed; a missing one doesn't compile)
  make: (chance: Chance, action: ActionData) => ({ chance, action }),
  // what it does in play, through a small interface onto the game
  apply: (e, ctx) => ctx.on(GameEvent.Kill, (foot) => { if (ctx.roll(e.chance)) runAction(e.action, ctx, foot); }),
  describe: (e) => `${pct(e.chance)} of kills: ${describeAction(e.action)}`,  // card text and STATS tile
  scale: (e, k) => ({ ...e, chance: Math.min(1, e.chance * k) }),              // enhanced, Napoletana, Echo Slice
  tags: (e) => actionTags(e.action),                                            // "summons", "freezes", ...
});

// effects/index.ts: the list of every kind (typed: one missing a method doesn't compile)
export const Effect = { Stat, OnKill, Every, OnStomp /* ... */ } as const;

// the game: no switch, no knowledge of the kinds
for (const e of item.effects) effects.apply(e, ctx);
```

- `Effect.OnKill(…)` builds the effect: plain data, tagged with its kind. Echo Slice can copy it and searches can find it by tag. Runs save item ids, not effects.
- `effects.apply(e, ctx)` (and `describe`, `scale`, `tags`) looks up the effect's kind and runs that kind's code. Nothing outside the kind's file needs to know what it does.
- The tag in the data is a string underneath (`'onKill'`) so saves stay readable and stable when kinds are added (numbered enums would shift and break old saves), but code never types it: it only appears in the one line that declares the kind.
- `ctx` is a small interface onto the game (subscribe to an event, roll, find feet, run an action), so effects never reach into the scene.

- **Stat effects** (a number goes up or down) need no code at all: the STATS tab finds them, and their sources, from the declaration.
- **Trigger effects** (on kill, on smack, on stomp, every N seconds, at wave start, on a pizza lost, on a boss beaten) run through one trigger bus. A source subscribes by declaring the trigger, and the bus handles stale, frozen, possessed, Ghost echoes and twins once, for everything.
- **Actions** (freeze, stun, burn, knock back, hold the dive, block a stomp, heal slices, pay tips, hit for ×N) are shared. Snowball Pie's freeze and Frostbite's "frozen" are then the same thing, so "chilled or frozen feet take +25%" finds every source of a freeze automatically.
- **Tags** come from the effects. "Which items freeze feet?", "which pizzas burn?" and "what can Echo Slice copy?" become queries, not lists kept by hand.

### Numbers: one modifier ledger

Every number goes through one resolver. Sources no longer change `stats` directly: each adds **modifiers**, as in `{ stat: 'damage', op: 'mul', value: 1.1, source: 'pizza:margherita' }`.
- **Folding:** the resolver folds them in a fixed order (base, then adds, then multipliers, then caps) and keeps the breakdown.
- **No purchase order:** totals never depend on the order things were bought. Today they can, by accident. `Run.recompute` applies toppings in the order they were bought, and two stats mix flat and percentage changes:
  - **Smack reach:** Long Handle +6 and Glass Peel ×0.85 give `(r + 6) × 0.85` or `r × 0.85 + 6` depending on which came first.
  - **Knockback:** Magnet Peel +60 and the ×1.4 topping have the same problem.

  The ledger's fixed order removes it.
- **STATS reads that breakdown:** each total, and what made it, comes straight from the ledger. It no longer works the stats out again without each item, and multiplied bonuses and caps are attributed correctly.
- **Growing values are functions of the run:** for example Peel Collector's `value: (run) => 0.01 × floor(peels / 10)`, with a `why` ("64 peels owned"). The NOW tag on the shop card, the STATS tile and play all read the same definition. Today's `PerkKit.perkNow()` folds into that.

### Types, not loose strings

Each effect is typed by its kind: `Effect.OnKill(...)` only accepts an on-kill's fields, and what it returns is an on-kill, never a loose object. The list of kinds is checked so every kind has its `make`, `apply`, `describe`, `scale` and `tags`. Stats, events, allies and targets are typed constants (`Stat.ConsumableCards`, `GameEvent.Kill`), so a typo can't compile. This is the guarantee that stops a detail going missing.

Odd one-offs (the Black Olive Hole's pull, the Hammy Ha beam) stay as custom actions. They plug in through the same trigger and STATS adapters, so they still get their timing, scaling and tile for free.

### Also in the design

1. **Stats are defined like units: one entry each.** For example: `Stat.CritChance = stat({ unit: Chance, stack: Stack.Add, cap: Unit.Chance(85), label: 'Crit chance', icon: '🎯', section: Section.Damage })`.
   - The ledger reads its stacking and cap from there.
   - The STATS tab draws its tile from there, so a new stat gets a tile by being defined.
   - Mac & Cheese's miss can't happen again.

2. **Values that grow are a type too.** A `Value<T>` is either a fixed `T` or a function of the run with a reason, for example `Grows((run) => Unit.Percent(Math.floor(run.peels / 10)), (run) => `${run.peels} peels owned`)`. The NOW tag, STATS and play all read it.

3. **Conditions are typed:** `Cond.Frozen`, `Cond.Burning`, `Cond.Boss`, `Cond.Undead`, `Cond.InLane`, `Cond.Diving`, combined with `Cond.Any` and `Cond.All`.
   - Frostbite becomes `Effect.DamageTaken(Cond.Any(Cond.Frozen, Cond.Chilled), Unit.Percent(25))`.
   - "Which pizzas care about frozen feet?" becomes a search.

4. **Statuses are defined once:** freeze, chill, stun, burn, stone, held, lost. Each status says:
   - how it stacks (refresh, extend or strongest wins);
   - who is immune (bosses, the undead, friendly zombies);
   - how it shows on a foot.

   Batch 2's "never strengthen a boss's slow" and "frozen feet stay frozen" fixes become rules written once, not checks scattered through perks.

5. **Off-switches in one place.** Stale, frozen, possessed, Ghost echoes and twins are handled by the trigger bus for every source, and so is "no payouts for decoys".

6. **Card text comes from the effects.**
   - `describe()` writes the perk line, the enhanced line and the STATS note, so the card and the behaviour can't drift apart.
   - A hand-written line is still allowed for flavour, but a dev check compares its numbers with `describe()`.

7. **Items are saved by id, not by effect.** Definitions live in code. A run saves item ids, levels and each effect's live state (timers, counters, the Forge's waves), keyed by source. Changing a definition then never breaks an old save.

8. **Effects never draw.** Each action fires an event, such as frozen, blocked or summoned. The presentation layer (living pizzas, ability visuals, sounds) listens and plays it. Gameplay and looks stay apart, which keeps the balance sim fast.

9. **Tests per kind.** Each effect kind gets a small test against a fake `ctx`. A golden test then runs the balance sim on fixed seeds before and after each port.

10. **Old and new side by side.** Anything not ported yet stays in its old code path, untouched, and is listed in this doc (step 2's "What's left"). Nothing is wrapped: there's no `Effect.Legacy` (it was built in step 1, never used, and deleted in step 2 by Tron's call). The port goes a family at a time while the game keeps working.

## How it gets there (each step ships on its own, game unchanged)

1. **Inventory and vocabulary:** list every effect today (toppings, perks, peels, heroes, meta) and group them into stat effects, triggers and actions. Write the vocabulary and its adapters. Port the stat effects first (the easy majority). STATS reads the declarations, and every hand-written tile becomes an adapter's display.
2. **The trigger bus:** port the pizza perks' behaviours from `pizzaPerks.ts` onto triggers and shared actions, one family at a time (timers, on-kill, on-stomp, on-smack, wave start). Each family is checked with the balance sim for identical numbers before and after.
3. **Toppings and peels:** move their in-play checks by id onto the same bus. Peel abilities' `fx` become the same actions.
4. **Guards:** a typecheck rule that every item declares at least one effect, and a dev audit (`F.effectsAudit()`) that puts every item through the adapters and flags any item with no declared effects (it's still on an old code path). Nothing can be invisible on STATS or skip the stale/frozen rules. A lint rule: one effect per line, no arithmetic in declarations (done early: see "Lint rules").

**Order:** best done **before the remaining 21 Legendaries**, so they're built on it rather than adding more one-off wiring. Act 3's batch is already under way and is ported in step 2 like the rest.

**Checks for every step:**
- the balance sim on fixed seeds gives the same results before and after (a refactor, not a rebalance);
- `?dev` play of each family;
- the STATS tab compared against the current one;
- an independent code review.

## Step 1: what was built (2026-11-27, branch effects-1)

Units, stat definitions, the modifier ledger, and the STATS tab read from the ledger. Every number in `Stats` now goes through one resolver.

**The modules** (`src/effects/`):
- `units.ts`: `Unit.Chance`, `Unit.Percent` (written as people say them, stored as fractions), `Seconds`, `PerWave`, `Px`, `Mult`, plus `Count`, `Amount` and `Rate`. Each maker checks its range (a dev build throws). The maths sits beside them: `roll`, `boost`, `cut`, `scale`, `scaleChance`, `tick`, `of`, `show.*`.
- `stats.ts`: `STAT_DEFS`, one definition for every key of `Stats`, typed as a `Record` over the keys. A new stat without a definition doesn't compile, and neither does one without a `Stat.` name. Each definition gives the stat's unit, how it stacks (`Stack.Add`, `Mul`, `Flag`, `Max`), its base (`baseStats()` is built from them), its caps, its label, icon and section, how its number reads, and whether more is better (`Better`, which replaces `BAD_UP`). `DOUBLE_CAP` and `TIP_MULT_CAP` live here now.
- `ledger.ts`: `Ledger`, `Phase`, `Value`/`Grows`, and the breakdown.
- `kind.ts`, `stat.ts`, `when.ts`, `index.ts`: `effectKind()`, `Effect.Stat` with its typed `Op.*`, run-wide conditions (`When.Freshness`), and the registry (`effects.apply/describe/scale/tags`, `applyAll`). (Step 1 also had `legacy.ts` and `Levels`; step 2 removed both: see "Step 2: what was built".)

**The fold.** Modifiers go in five fixed phases, each folded on the one before:
1. **Build:** the Pizzeria's upgrades, toppings and the table's perks.
2. **Peel:** the peel's and the hero's always-on stats. Then the definitions' caps: floors and the tips' soft ceiling here only, hard ceilings after every later phase.
3. **Tricks:** The Last Slice, Midnight Snack.
4. **Haunt:** the Ghost's possession.
5. **Table:** Napoli DOC, Peel Collector, Combo Champ, Speed Slice, the crust perks, the Forge, the Saga, Kitchen Sink.

Within a phase the order is: the highest Set, then adds, then multipliers, then flags, then the sources' own bounds, then caps.

The phases keep everything else exactly where it was. Only purchase order went:
- **Smack reach and knockback** now always take their flat changes before their multipliers. Long Handle +6 with Glass Peel ×0.85 gives `(26 + 6) × 0.85` whichever came first; Magnet Peel +60 with Spring-Loaded ×1.4 likewise. (Since rules-1, a cut on reach or knockback goes on the base only: `26 × 0.85 + 6`. See "Rule decisions".)
- **Every other number is bit-identical** across 2,473 builds. To get that:
  - adds and multipliers apply one at a time in the order they were added;
  - the perks go in their old order (`PERK_STATS`);
  - Pepperoni's and the luck pizzas' tips stay one sum (`PERK_TIPS`).

  A last-bit difference in tips once changed what the balance sim's bot could afford.

**The breakdown.** Each stat keeps each source's share of its change:
- adds count at face value;
- a phase's multipliers share what they add between them by the log of each, so a ×0.85 gets a negative share;
- caps get their own share (`CAP_SOURCE`).

The breakdown is worked out only when it's read (the STATS tab, the NOW tags). Resolving keeps just a list of credits.

Sources are `top:<id>`, `pizza:<type>#<n>`, `meta`, `peel` and `ghost`. A pizza's `n` is its own id while it's on the table, so moving it doesn't change its source (`PizzaPerkKit.srcOf`, `pizzaOf`).

A perk the whole table shares (counted by strength) is one modifier, shared between its pizzas by weight. Napoletana gets the part its boost adds to every other perk (`Run.withBoost`), so it keeps its chips. The NOW tags leave Napoletana's part in the pizza's own number, as before.

**Growing values.** Peel Collector, the Forge, the Saga and Napoli DOC are `Grows(at, why)` values, worked out when the ledger resolves. `PizzaPerkKit.perkNow` (the shop card's NOW tag) reads the same modifiers, this pizza's part of them, worked out now.

**What moved.** Every source of stats is on the ledger:
- **Toppings:** each declares `effects: [Effect.Stat(...)]`.
  - Freezer Burn, Garlic Lightning and the Olive Launcher split their first level from the rest (step 1 by `Levels.First`/`Levels.Later`; step 2 by an `EachLevelUp` chain on the op).
  - The freshness trade-offs' catches wait on `When.Freshness`/`When.NoFreshness`.
  - Full Tank and the Olive Launcher's first level are Sets.
- **Pizza perks' stat parts:** `src/game/perkStats.ts`.
- **The rest:** meta upgrades, always-on peel and hero stats, the topping tricks, the Ghost's possession, and the table-shaped perks (`PizzaPerkKit.modifiers`, which replaces `afterRecompute`).

**STATS.** `buildView` takes the breakdown and a source-to-chip resolver:
- **Simple tiles:** `statTile(k)` builds a tile from the stat's definition (label, icon, number, tone, note, "at the cap") and its breakdown.
- **Combined tiles** (DPS, per smack, automatic attacks, cards per shop…) stay hand-written. They read the ledger's totals, and their chips come from the breakdown.
- **Changed stats with no tile:** any stat something changes that no tile shows gets its own tile in its section. The event toppings' flyers, chests, mimics, drops, sightings, Infinite Oven's levels and the free-topping perk all show now.
- **More effects** now lists only toppings that work in play and that no tile names, such as Happy Hour and Bulk Buy.
- **No more recomputing:** `statsView` no longer works the stats out again without each source.

**Notes:**
- The shop still caps the topping discount at 60% where it's used (`shopDeals.ts`). The stat itself has never been capped. Its tile notes the cap.
- A definition's `around` lets a multiplier scale more than the stat (Combo Champ multiplies the whole combo window, base length included).
- `Stack` drives the ledger for flags and Sets: the highest Set wins, or the lowest for `Stack.Min` (a sure hero sighting every 10 waves beats every 20). For `Add` and `Mul` it describes the stat.
- **The balance sim couldn't compare two builds run by run.** A no-op comment added to `GameScene.ts` on main changed Mild seed 1 from wave 3. Step 2 found the cause (real time, not the source text) and fixed it: see "The balance sim is repeatable" below.
- The golden comparison and the screenshots for this step were scratch scripts (`F.scene('Game').computeStats()` over fixed builds). Step 2 made the golden a checked-in dev check (`npm run golden`).

**Step 2 starts from here:**
- The trigger bus extends `EffectCtx` (subscribe to a game event, roll, find feet, run an action). The kinds go next to `stat.ts`, one file each, registered in `index.ts`.
- `pizzaPerks.ts`'s behaviours port family by family. The checks for each family: golden builds plus the balance sim on fixed seeds.
- **Shop cards:** every way of dealing them (a normal shop, boss loot, rerolls, Booster Gouda's coming shop, the hero shop) goes through **one deal function** that reads the ledger's card-count total (`cardDelta`, `extraConsumable`, Exclusive Menu's rarity bump).
  - Boss loot missed Mac & Cheese's card until a shared `addExtraConsumables()` fixed it: the same class of miss the ledger removes for numbers.

## Step 2: what was built (2026-11-28, branch effects-2)

The balance sim made repeatable, a checked-in golden check, the trigger bus with its shared actions and statuses, the pizza perks' behaviours ported onto it family by family, one deal function for shop cards, and typed names where step 1 left loose strings. A refactor: no number and no run changes.

### The balance sim is repeatable

**The cause.** Not the source text: real time. The no-op comment only changed which tab happened to get Mild seed 1. Four things leaked real time into a seeded run:
- **The art warmer.** The game draws feet and pizzas in idle time before they're needed. How much of it a page had drawn before a run began depended on how long the page had sat idle, and a background tab gets few idle slots. A run that met a foot not yet drawn drew it in play, and played out differently (traced to wave 3's Head Waiter fight: the tray's flight and where the bot's smacks landed).
- **Background tabs.** The sim opened its worker tabs in one window, so all but one were background tabs. A background tab gets no animation frames, so its page never finished booting: it sat out the 3-minute ready wait before every run and then started from a half-booted page.
- **The cosmetic generator's seed.** `crand()` (cosmetic randomness) is seeded from the page's clock. Cosmetic numbers reach play through what's drawn where: a waiter's flung tray starts from where his swaying arm holds it, and the bot's smack meets it there.
- **The loop's frame figures.** The sim sleeps Phaser's loop and steps the scene itself, but `game.loop.delta` kept whatever the last real frame left, and the waiter's tray (`src/game/trayToss.ts`) flies by it.

**The fix.**
- Under `?sim` the warmer draws nothing in idle time and the art cache is off (`src/game/assets.ts` NO_WARMER, `src/game/artCache.ts`): every piece of art is drawn when it's first wanted, at the same moment of every run.
- `scripts/sim/run.mjs` opens each worker's tab in a window of its own (`Target.createTarget` with `newWindow`). This also makes the sim much faster: a 2-worker sim no longer waits about 4 minutes on the background tab.
- `src/devSim.ts` seeds the cosmetic generator from the run's seed as each run starts (`seedCosmetic`, `src/systems/cosmeticRandom.ts`), and pins `game.loop.delta`, `rawDelta`, `actualFps`, `time` and `now` to the sim's own step during a run, and puts them back after.

**The proof.** `nice npm run sim -- --heat mild,regular --runs 2 --waves 40 --shop auto --workers 2` run twice on the same code and once more with a no-op comment at the top of `GameScene.ts`: all three identical, all four seeds, every wave record (and so was the first form of the fix, three times, with the old runner). (Before the fix, the same code twice gave Mild seed 1 two different runs from wave 3.) The last leak (the cosmetic seed) showed only when the same code ran from two checkouts (a copy of the worktree): with it fixed, the before-port copy, the worktree and a second copy of it give the same traced run, random draw by random draw.

How the causes were found: `--trace <wave>` records where every random number in that wave came from; step 2 added a per-step record of the field (each foot's place, health, state, slow and stun) and of every smack's result, to find changes that draw no random number.

Also new in the sim: `--lineup id,id,id` and `--enhance` start every run with that table (checking a perk family before and after a change), `--cache-dir` (or `SIM_CACHE_DIR`) gives it its own Vite cache, and Vite serves with `fs.strict: false` (a symlinked `node_modules` in a worktree, whose fonts were refused).

### The golden check

`npm run golden` (`scripts/golden/run.mjs`, the builds in `src/devGolden.ts`) starts its own Vite and one headless Chrome, works out the run's `Stats` with the game's own `computeStats()` for 1,201 fixed builds, and compares them with the committed snapshot (`scripts/golden/stats.json`, 90 KB) to 1e-9, listing every difference. `-- --write` writes the snapshot. It takes about 10 seconds of work (plus Vite and Chrome starting).

The builds: every topping alone at level 1 and at its max; every pizza beside two plain ones, plain, enhanced and (Epics and Legendaries) on Mild; Napoletana, Echo Slice and their enhanced forms with six kinds of perk; the Ghost possessing every pizza; 200 seeded mixed builds (pizzas and enhanced ones, toppings at random levels, the Pizzeria's upgrades, peels and heroes, possession, the Forge's waves, bosses beaten, peels owned, Mild or Regular). Each build seeds `Math.random` for itself (Arcobaleno's and Mystery Meat's picks). Numbers are kept as their change from the base stats.

The snapshot was written from main's numbers before any of the step's changes, and every later change in this step matches it exactly.

### The trigger bus

- **`EffectCtx`** has two optional parts: `ledger` (stat effects) and `play` (trigger effects). A kind uses its own part and does nothing without it.
- **`PlayCtx`** (`src/effects/trigger.ts`) is the bus's view of the game: `on(event, fn)`, `roll(chance)` (the one gameplay roll, `Math.random`), `grants(scope, event)` (who fires and how strongly), `feet()`, `cond(event)`, run-long `state`, and the shared actions' game side (`ActionHost`).
- **Events** (`src/effects/events.ts`): `GameEvent.Tick`, `Kill`, `Smack`, `Swing`, `Crit`, `Stomp`, `WaveStart`, `WaveClear`, each with its typed data.
- **Kinds**, one file each beside `stat.ts`, registered in `index.ts`: `Effect.Every` (`every.ts`), `Effect.OnKill`, `OnSmack`, `OnSwing`, `OnCrit`, `OnStomp`, `WaveStart`, `WaveClear`. The `On…` prefix is for triggers that fire in play.
- **Scopes** (who fires): `Scope.Table` (once, at the table's strength), `Each` (each pizza granting it, at its own), `Sum` (once; a chance summed pizza by pizza), `Target` (the pizza the foot was over, or the one stomped), `Alive` (every pizza on the table with the perk; triggers of this scope that sit together go pizza by pizza, as one pass over the table).
- **Off-switches in one place:** the scopes. A stale, frozen-perk or dead pizza never fires; the Ghost's pizza fires no table-wide or per-pizza perk. Target and Alive keep what the old hooks did: the pizza a foot was over fires while it has the perk, the Ghost's too, unless the trigger says `Cond.NotPossessed` (see Notes).
- **Triggers** (`TriggerOpts`): `when` (a `Cond`), `chance` and `cap`, `nth` (`Nth(Enh(10, 7), 'duckKills')`: every n-th, counted in the pizza's flags under the same names as before, so saves carry over), `oncePerWave` (a flag holding the wave).
- **Conditions** (`src/effects/cond.ts`): `Cond.Alive`, `Hittable`, `Boss`, `TrueBoss`, `Diving`, `Burning`, `Puppet`, `Free`, `Decoy`, `Slowable`, `Burnable`, `Down(px)`, `NotEcho`, `Perfect`, `Earned`, `BossWave`, `AfterBoss`, `ActStart`, `WaveInStage(n)`, `NotPossessed`, `AnyFoot(…)`, `All`, `Any`, `Not`.
- **Statuses, defined once** (`src/effects/status.ts`): `Status.Burn`, `Slow`, `Stun`, `Freeze`, with who's immune (immuneBurn, immuneSlow) and how a second one stacks: a burn keeps the longer time and the hotter fire; `SlowStack.Refresh` restarts the time and keeps the stronger slow; `SlowStack.Strongest` only takes when nothing stronger is on, so it never strengthens a slow already there (a boss's own slow is never made worse). `Enh(plain, enhanced)` for values that switch on enhanced rather than scale; `Dps.Smack(m)`, `Dps.Flat(n)`, `Dps.Fixed(n)`.
- **Shared actions** (`src/effects/actions.ts`): `Action.Tips(Pay…, At…)`, `Reroll`, `Heal(Who.Table | Who.Neighbours, n)`, `Meter`, `Crust`, `Apply(status)`, `Summon(Ally.FriendlyGhost)`, `Show(look)`, `Custom(id)`, `Later(seconds, action)` (on the scene's clock, skipped if its pizza is gone), `Seq(…)`. An action's strength is read when it runs (`Fire.k()`), so a delayed one reads it then, as the old code did.
- **Effects never draw.** `Action.Show(Look.X)` names a look; the kit plays it (`PizzaPerkKit.LOOKS`: quips, sounds, the pizza's moment). One-offs that aren't shared actions yet (the meteor's flight, the dance beat's lights and slow, the ink, the snowball) are `Action.Custom(Custom.X)`, each still the kit's own method (`PizzaPerkKit.CUSTOM`). Both names are typed: a missing look or one-off doesn't compile.
- **Order is kept.** On each moment the triggers run in the order they're listed in `src/game/perkEffects.ts`, which is the order the old hooks ran them in, so the seeded game draws its random numbers in the same order (quips, coin flights and heal numbers draw from `Math.random`, so a look's place in a `Seq` matters).

### What moved onto the bus (`src/game/perkEffects.ts`)

- **Timers** (the old `update()`): Meteorite Margherita, Disco Diner Pie, Steam Bun Pie, Comet Calzone, Siren's Song, as `Effect.Every` with `Pick.Random`/`Pick.Toughest`, `fireIf`, `tickIf` and `Reset.Wave`/`Reset.Run`.
- **On a kill** (all of the old `killed()`): Cream Pie Supreme, Phantom Waltz (`Action.Summon(Ally.FriendlyGhost)`), Ember Shade, Golden Fleece, Surtr's Ember Crust, Skald's Saga, Rinkside Pretzel Pie, Pugliese's tip, Bolognese, Duck à l'Orange's reroll, Piñata, Thousand-Foot Feast.
- **On a smack, a swing and a crit** (the old `smacked()`, `swung()`, `crit()`): Dragon Fruit Flambé, Squid Ink Nero, Snowball Pie, Charybdis Swirl, Three-Headed Hound, T-Rex Ribs.
- **On a stomp landing** (all of the old `afterStomp()`): Garlic Bread Pizza's meter, Sloppy Joe, Labyrinth Lasagne, Lodge Fondue Pie, Quattro Pomodori, Hot Honey Chicken, Smoked Salmon & Dill (once a wave), Ragnarök Roast's fire and ice.
- **A wave begins:** the Forge's strike, Old Town Tarte, Seaside Fritto, Moon Cheese, Victory Lap, Pirate's Treasure (and the timers that start over each wave).
- **The wave is clear:** Tuna & Sweetcorn, Perfect Pie, Veggie Supreme, Caviar Bianca.

Plain stat changes, tips and heals, statuses (stun, freeze, slow, burn), meter, crusts, rerolls and the friendly ghost are shared actions. The rest are `Custom` one-offs for now.

### What's left (still in PizzaPerkKit's old code paths)

- **The stomp defences**, which return "blocked": `preStomp` (Cream Pie's slip, Ghost Pass, the oyster shell), `ladleStomp`, `stoneStomp` (Granite Crust), `guardStomp` (the ghosts, the sand walls, Sandcastle Citadel), `stompDmg` (Raclette Run). They need a trigger kind that can answer (block or not) and a "first defence wins" order.
- **The per-foot auras in `update()`**: Chicken Pesto, Chorizo & Pepper, Inferno Calzone, Tikka Time Machine's freeze, Burrata's phase heal. They're continuous, not moments.
- **The table loop at a wave's start**: Bufala's shields, Arcobaleno's colour, Mystery Meat's reveal, Kitchen Sink's pick, then the sand wall and the Bifröst. Its per-pizza order interleaves random draws with shields and quips; it needs the Alive pass on WaveStart, with care for that order.
- **Placed, enhanced, destroyed**: Century Crust, the borrowers' picks, Volcano Calzone's eruption, Olympian Feast, Untouchable, Fenrir's Howl.
- **The multipliers** (`damageMult`, `waveDmgMult`, `tipMult`, `scoreMult`, `knockMult`, `extraDouble`, the event and golden multipliers): per-hit numbers that depend on the foot. They want a "per hit" stat kind with conditions, not triggers.
- **The ticking props**: rings, ghosts, the Gorgon's gaze, the maze, embers, the whirlpools, ink, soot, the harpies, the Bifröst, the coils, Nonna's Secret.
- **The Legendaries** (`src/game/pizzaLegends.ts`, `pizzaLegends3.ts`). `Action.Damage` via `legendDmg` was planned for them; it comes with their port, so no unused action ships now.
- **Shared actions still to make out of the one-offs:** damage to a foot or an area (meteor, comet, fire lane, meatball), the dance beat's and the snowball's slow (`Status.Slow` with `SlowStack.Strongest` is ready for them), the ink's and soot's lane change, the frost-then-fire of Ragnarök Roast.

### One deal function for shop cards

`dealCards(run, { boss?, n?, exclude? })` (`src/game/shopDeals.ts`) is the only way cards are dealt: a shop opening, boss loot, rerolls, the Stockroom Key's restock, the hero's peek at the next shop (From the Future, Booster Gouda's coming shop: `heroT.shop`). It reads the ledger's totals: `n` topping cards from `cardCount` (`cardDelta`), the one-use extras (`extraConsumable`), then Exclusive Menu's bump of every card one rarity up. `Run.addExtraConsumables()` folded into it; `Run.rollChoices`/`rollBossChoices` are gone (Run keeps the pieces: `dealable`, `pickCards`, `pickBossCards`, `addExtraConsumables`, `bumpRarity`). The STATS tab's Cards per shop reads `shopCardTotal(run)`, the same total the deal uses. The random draws are the same, in the same order, as before. (rules-1 replaced the bump with Exclusive Menu's guaranteed card, `Stat.GuaranteedEpic`, and `dealCards` now returns `{ cards, exclusive }`: see "Rule decisions".)

Checked in `?dev` with Mac & Cheese, Extra Shelf LV2 and Exclusive Menu: a normal shop deals 3 + 1 (Extra Shelf +2, Exclusive Menu −2, Mac & Cheese +1) = 4, boss loot 3 + 1 = 4, and STATS reads 4.

### Your Table's reorder survives a reload

`sh.reorderPaid` is saved with the shop (`RunSnapshot.shop.reorderPaid`) and restored with it, and it's kept when the shop is rebuilt in the same wave (after a pick). Checked: pay 25, save, restore the run from its snapshot, open reorder again: charged 0.

### Typed names (Tron's additions)

- **`EachLevelUp` replaces `Levels`.** `Op.Add(Unit.Chance(18)).EachLevelUp.Add(Unit.Chance(10))`: the first op at level 1, the EachLevelUp op once for each level after. `Op.Nothing.EachLevelUp.Add(Unit.Count(1))`: nothing at level 1. Any op can follow any op (`Op.Set(Unit.Every(Unit.Seconds(1.6))).EachLevelUp.Mul(Unit.Mult(1.35))`, the Olive Launcher). The chain is plain data (`{ op, value, each: { op, value } }`; `.EachLevelUp` is a hidden getter). Card text reads "18% chain lightning, +10% each level-up". Freezer Burn, Garlic Lightning and the Olive Launcher are ported; `Levels` is gone. Nothing is named a lowercase `then` (an object with a `.then` method is taken for a promise): `Action.Later`'s action is `act`.
- **`Unit.Every(Unit.Seconds(n))`** gives a `Rate` (1/n).
- **No arithmetic inside effect declarations**: a number that needs working out gets a named maker (`Unit.Every`, `Enh`, `Nth`, `Dps.Smack`). Step 2's new declarations (`perkEffects.ts`, the three toppings) follow it; the lint pass moved the rest (`PizzaPerkKit.modifiers`, Run's tips sum, the tips' `At` offsets) onto makers, and the rule now checks it (see "Lint rules").
- **`Effect.Legacy` is deleted**, with the ledger's `LegacyMod`, `addLegacy`, its list and its fold. Anything not ported stays in its old code path and is listed here.
- **Sources** (`src/effects/source.ts`): `Source.Topping(id)`, `Source.Pizza(type, n)`, `Source.Perk(perk)`, `Source.Meta`, `Source.Peel`, `Source.Hero`, `Source.Ghost`, `Source.Cap`, as typed template keys (`` `top:${string}` ``, `` `pizza:${string}#${number}` ``, `` `perk:${PizzaPerk}` ``, `'meta'`…), so the ledger's maps and the golden check read the same strings as before. `readSource(key)` reads one back (the STATS chip resolver); a shared modifier is a `SourceShare` (`Partial<Record<SourceKey, number>>`, `shareEntries`). A misspelt key doesn't compile. (Topping ids aren't a literal union yet, so `Source.Topping('typo')` still compiles; the audit in step 4 can check them.)
- **`PERK_STATS`** is a full `Record<PizzaPerk, …>`: a perk with no stat effects says `none` (124 of them), so a forgotten perk doesn't compile.
- **Tags** (`src/effects/tags.ts`): `Tag.Stat(Stat.X)`, `Tag.Op`, `Tag.Each`, `Tag.Trigger(TriggerKind.OnKill)`, `Tag.Scope`, `Tag.Cond`, `Tag.Status`, `Tag.Action`, `Tag.Custom`, `Tag.Ally`, `Tag.Summons`; every kind's `tags()` returns `TagId[]`.
- **`UnitKind`** (`UnitKind.Amount`, `UnitKind.Chance`…) in every stat definition and every `Unit.of(…)`, beside `Stack`, `Section` and `Better`. Internal discriminants (`op: 'add'`, `kind: 'stat'`) stay as they are.

### Checks

- `npx tsc --noEmit` passes.
- **Golden:** no differences from main's numbers, after every change (the port, the deal function, EachLevelUp, Legacy's removal, the typed names).
- **Balance sim** (`--heat mild,regular --runs 2 --waves 40 --shop auto --workers 2`), on a copy of the code before the port and on the finished code: identical run by run, all four seeds, every wave record. Mild seed 1 reached wave 41 with 1,850 tips, seed 2 with 557; Regular seed 1 with 665, seed 2 with 101 (crusts 268, 255, 535, 528).
- **Families** (`--heat mild --runs 2 --waves 15 --shop auto --workers 2 --lineup …`, plain and `--enhance`, on a copy of the code before the port and on the finished code): 11 tables of the ported perks (timers; three of kill perks; two of smack perks; two of stomp perks, with the light bot so feet land; two of wave perks; Napoletana with Echo Slice, the meteor, Phantom Waltz and Piñata), 44 runs: every run identical.
- **`?dev` play**, enhanced tables of each family with the auto-player, counting what fired: the timers (meteor, comet, steam, dance, song), the kill perks (ghosts summoned, meatballs, piñata, splats, embers, rushes, spreading fire, tips), the smack perks (fire lane, ink, triple bites, snowballs, quakes), the stomp perks (Hot Honey, Cold Smoked) and the wave perks (Old Town, the chest, Tuna) all fired; no console errors.
- **Shop and STATS** screenshots at desktop and phone size; `F.contrast()` and `F.layout()` list only what was there before (the shop's pizza rarity badges and the boss-loot subtitle): this step changes no UI.

### Notes

- **The Ghost and Target perks.** The old hooks let a possessed pizza's on-kill and on-stomp perks keep firing (only Labyrinth Lasagne and Lodge Fondue checked for the Ghost), while every table-wide and per-pizza perk stops. Kept as it was (`Scope.Target`, `Cond.NotPossessed`); for Tron to decide whether the Ghost's pizza should stop them all. **Decided in rules-1:** a possessed pizza's perks all stop (see "Rule decisions").
- **Exclusive Menu and Mac & Cheese.** The bump turns every card, the one-use extra too, into a card one rarity higher of any kind, so the extra may not be a one-use card after all. Unchanged; worth a look. **Decided in rules-1:** Exclusive Menu was redesigned and the bump is gone (see "Rule decisions").
- **The Stockroom Key's restock** deals one card through the full deal (the one-use extras are drawn too, then dropped), as before: kept for identical runs.
- **Cosmetic `Math.random`** is still used in some looks (the fire lane's flames, Granite Crust's chips, the lava bombs, `Fx.quip`'s tilt, the coin flights). Moving them to `crand()` changes the seeded runs, so it's a separate, deliberate change. **Done in rules-1** (see "Rule decisions").
- **Card text** stays hand-written: `describe()` of the ported triggers doesn't read like the cards yet (they name one-offs by id), so no card text is generated from effects in this step. **Done for toppings in items-1** (see "Item declarations and card text").
- Smack reach and knockback ordering are untouched (a decision is pending with Tron). **Decided in rules-1** (see "Rule decisions").
- **From the code review:** a `Scope.Sum` chance now respects its cap (none has one yet); a counted or once-a-wave trigger with a table-wide scope logs a dev error (its count lives on a pizza); `Effect.Every`'s `scale` is for words and searches only (in play the table's strength already divides its time). The golden check covers the stats, not the deal: the deal's draws are covered by the seeded sim.

### Step 3 starts from here

- The stomp defences need a trigger that answers (blocked or not), run in the old order (ladle, slip, ghost pass, shell, stone, ghost, sand, citadel), on the same bus.
- The wave-start table loop goes on an `Alive` pass of `WaveStart`, keeping its per-pizza order.
- The per-hit multipliers become a stat kind with conditions (`Effect.DamageTaken(Cond.Any(Cond.Frozen, Cond.Chilled), …)`), read per hit.
- The `Custom` one-offs become shared actions where they share a shape (area damage, a projectile hit, a lane change), with their looks moving to `LOOKS`.
- Toppings' and peels' in-play checks by id move onto the bus (the plan's step 3). The Legendaries come with `Action.Damage` via `legendDmg`.
- The golden check and `--lineup` family sims are the checks for each port.

## Lint rules (2026-11-28, branch effects-lint)

ESLint (dev only, `typescript-eslint`'s parser, flat config in `eslint.config.js`) runs a small local plugin for the effect declarations, `tools/eslint/effects.js`, plus a short list of correctness rules from ESLint's recommended set that the codebase already passes (`no-unreachable`, `no-dupe-keys`, `no-fallthrough`, `use-isnan`…). There are no style rules: nothing that isn't an effect declaration gets reformatted.

**Commands:**
- `npm run lint`: ESLint over `src`, `scripts` and `tools`. `npx eslint --fix <files>` applies the layout fixes.
- `npm run lint:test`: the rules' own tests (ESLint's `RuleTester`, `tools/eslint/effects.test.js`): valid and invalid cases for each rule, with the fixes (64 cases, the last running every rule together over several fix passes).
- `npm run check`: `tsc --noEmit`, the rules' tests, the lint and the golden check. Every change runs it before merging.

**What counts as a declaration:** an `Effect.*` call, an `Op.*` call or chain (`Op.Add(…).EachLevelUp.Mul(…)`), a `Unit` maker (`Unit.Chance`, `Unit.Seconds`…: a capital letter), and everything inside their arguments, nested calls and functions included. `Unit`'s lowercase maths (`Unit.scale`, `Unit.boost`, `Unit.tick`…) is ordinary game code outside a declaration, so it's only checked inside one. Another name for an import (`Effect as Eff`) and a destructured maker (`const { scale } = Unit`) are followed.

**The rules** (all errors):
1. **`effects/one-effect-per-line`** (fixable): an effect list (an `effects: [...]` property, or any array holding `Effect.*` calls: toppings, perk stats, the perks' triggers, the Pizzeria's upgrades, the Ghost's possession) has `[` and `]` on their own lines and one entry per line, even with one entry.
2. **`effects/effect-args-per-line`** (fixable): an `Effect.*(…)` with more than one argument has one argument per line, `(` and `)` on their own lines. Inner calls (`Op.Add(Unit.Chance(18))`, `Action.Seq(…)`) and an options object stay on one line.
3. **`effects/no-effect-arithmetic`**: no `+ - * / %` or unary minus inside a declaration. A number that needs working out goes through a named maker: `Unit.Every(Unit.Seconds(1.6))`, `Unit.Percent(n)`, `Unit.scale(v, k)`, and two new ones, `Unit.plus(a, b)` (two of one unit added) and `Unit.groups(n, size)` (whole groups: Peel Collector's every 10 peels). `At.Foot`/`At.Pizza` now take how far above as a `Px` (`At.Foot(Unit.Px(40))`), and keep the screen's `dy` (−40) in their data. (They can only go up now; nothing goes down today, and a downward offset would get its own maker.)
4. **`effects/op-needs-unit`**: no bare number passed to an `Op.*`: wrap it in its `Unit.*` maker.
5. **`effects/no-loose-strings`** (fixable for `Effect.Stat`'s stat and `Unit.of`'s unit): no string handed straight to the effect vocabulary (an argument of `Effect.*`, `Op.*`, `Unit.*`, `Action.*`, `Cond.*`, `Status.*`…, or a field of an options object given to one) where a typed name exists (`Stat.`, `UnitKind.`, `Custom.`, `Look.`, `Scope.`, `When.`…).

6. **`effects/no-old-shorthand`** (since effects-procs, `tools/eslint/procs.js`): one vocabulary for abilities, procs and perks. No old builder or namespace (`ab`, `pr`, the one-letter builders, `P.*`, `TRIG.*`), no removed kind or wrapper (`Effect.Proc`, `ProcTopping`, `Action.Ability` / `Show` / `Seq` / `Apply`, `Status.*`), no old data written out, no options object on a trigger, no hex colour in a look, nothing named `then` ("Procs and peel abilities" below).

**Allowances** (each exact, none blanket):
- `Grows(at, why)`: `why` is the reason's words for the STATS tab, so its strings (and their `+`) are allowed. `at` is checked like any declaration.
- `Nth(n, flag)` and `{ oncePerWave: flag }` (since effects-procs the chains `.Nth(n, flag)` and `.OncePerWave(flag)`): the flag is the counter's name in a pizza's saved flags; there's no typed name, and renaming it would break saves.
- `Source.*` takes free ids (`Source.Topping('salt')`), and strings passed to the game's own lookups inside a declaration (`meta('wrists')`, `c('coins')`) aren't handed to the vocabulary.
- A `+` with a string on either side is joining words, not arithmetic.

**What `--fix` and the pass changed:** the layout of 240 effect lists and 341 `Effect.*` calls in 12 files (toppings ×6 with the Pizzeria's upgrades, `perkStats.ts`, `perkEffects.ts`, `pizzaPerks.ts`'s table perks, `Run.ts`'s Pizzeria and tips effects, `toppingKit.ts`'s tricks, the Ghost's possession in `GameScene.ts`). By hand: the arithmetic in Napoli DOC, Peel Collector, the Forge, the Saga and Kitchen Sink (`PizzaPerkKit.modifiers`), Pepperoni's and the luck pizzas' tips sum (`Run.buildLedger`) and the four tip offsets in `perkEffects.ts` moved onto makers, which give the same numbers to the last bit (`0.05 × n × kinds` is `scale(scale(Percent(5), n), kinds)`, in the same order); Kitchen Sink's three-way pick became an `if` per pick so each list stays one entry a line. The golden check shows no differences. (One small difference outside the numbers: the Forge's and the Saga's `Unit.Percent` now range-checks their values, where `Unit.of` didn't.)

**Limits:** the layout fixes change only whitespace and commas, so no fix is offered when a comment sits between the items or an item holds a template string over several lines (the rule still reports it). Names are matched by spelling: a local that shadows `Effect`, `Op` or `Unit` counts as them.

## Rule decisions (2026-11-28, branch rules-1)

Four gameplay rules Tron decided, each through the effect system rather than a special case.

### Smack reach: cuts apply to the base only

- **The fold rule.** A stat's definition can say `fold: Fold.CutsOnBase` (`src/effects/stats.ts`). For such a stat the ledger (`src/effects/ledger.ts`) folds each phase as: the highest Set, then the cuts (multipliers below 1) on the base, then the adds, then the boosts (multipliers above 1) on the whole total. So Glass Peel's ×0.85 with Long Handle's +6 is `26 × 0.85 + 6`, not `(26 + 6) × 0.85`, and Deep Dish's ×1.2 still grows the whole reach. The "base" is the definition's base (or a Set that replaced it); a later phase's cuts scale that already-cut base again. Every other stat folds as before (`Fold.Standard`), to the last bit.
- **The breakdown** credits the cuts with what they took off the base (shared by the log of each, as multipliers always were) and the adds at face value: Long Handle LV3 +18, Glass Peel −3.9 for a reach of 40.1 (it was 37.4).
- **Smack reach and knockback** both take the rule. Knockback has no cuts today (Magnet Peel's +60 and Spring-Loaded's ×1.4, Prosciutto's +35% are adds and boosts), so nothing about it changes; it's declared so a future cut on it works the same way.
- **Card text:** Glass Peel, Ghost Pepper, Adrenaline, Storm Caller and Overclock now read "−15% base smack reach" (and so on).

### Exclusive Menu: one guaranteed Epic or Legendary card each shop

- **The topping** (`src/data/toppingsShop.ts`, now `src/content/toppings/shop.ts`; its own definition: `deal()` is max 1) is max 4. LV1: "One topping card each shop is always Epic or Legendary", with "Two fewer topping cards per shop". LV2–4: "The Exclusive card (Epic or Legendary) is 10% / 20% / 40% off"; the catch reads "Two fewer topping cards per shop (not more each level)" (Tron's numbers, the total at each level, not added up).
- **Its effects:** `Effect.Stat(Stat.GuaranteedEpic, Op.Add(Unit.Count(1)), { atLevel: 1 })`, `Stat.CardDelta −2 { atLevel: 1 }`, and `Stat.ExclusiveDiscount` set to 10%, 20%, 40% at levels 2, 3, 4 (`Op.Set` with `{ atLevel: n }`: the highest set wins). `atLevel` is a new `StatOpts` field (`src/effects/stat.ts`): the effect applies at that level only. Its words say "at LV n".
- **The deal** (`dealCards`, `src/game/shopDeals.ts`) reads `Stat.GuaranteedEpic`: that many of the shop's topping cards come first, drawn among offerable Epic and Legendary cards by their usual weights (`Run.pickExclusive`: `pickCards`, so `RARITY_WEIGHT` and luck as usual); a Rare when none is open (before wave 5), else any card. The rest are dealt as before with normal odds (boss loot: epic or better, as always), then Mac & Cheese's extra, which is always an ordinary one-use card. `Run.bumpRarity` is gone. No topping id is checked in the deal.
- **Which card it is** is kept with the shop's deals (`KitShop.exclusive`, saved with the run), marked in the shop with a gold EXCLUSIVE ribbon and ring (`ShopCard.exclusive`), and its discount (`Stat.ExclusiveDiscount`) is added in `toppingDiscount` with the shop's other discounts under the 60% cap, so its price shows the way any discount does.
- **Rerolls give it up:** a reroll deals normal odds with no guaranteed card (`dealCards(…, { guarantee: false })`), and the shop forgets the exclusive card unless it was bought. The guarantee applies to a shop's first deal: a normal shop, boss loot, and From the Future's / Booster Gouda's coming shop (`heroT.shop` is a `Deal`).
- **The Stockroom Key's restock** is not a reroll: when the card bought was the exclusive one and it can't come back, the fresh card in its place is dealt with the guarantee and becomes the exclusive card; any other restock deals normally. When the exclusive card itself comes back on the shelf (a topping that levels up), it stays the exclusive card and keeps Exclusive Menu's discount for its next level (Tron's call: left as is).
- **STATS:** Cards per shop names Exclusive Menu and notes "1 card a shop: Epic or better, 20% off (not after a reroll)".
- **Checked** over 3,000 seeded deals each at wave 20 (normal shop, boss loot, reroll), with Exclusive Menu alone, at LV4, with Extra Shelf LV2, with Mac & Cheese, and with both: exactly one guaranteed card in every first deal, 82–84% Epic and 16–18% Legendary; none after a reroll; the other cards at the usual odds (about 64% Common, 26% Rare, 8% Epic, 2% Legendary; boss loot 75/25 Epic/Legendary); Mac's card one-use every time; no duplicates. Wave 2: the guaranteed card is a Rare; wave 7: an Epic.

### A Ghost-possessed pizza's perks all stop

- **One rule:** `Pizza.perk` is null while the pizza is possessed, as it is while eaten, stale or frozen (`Pizza.haunted`, kept in step by the scene's `possessedPizza` accessor, never saved). Every trigger scope reads it (table-wide, per-pizza, the pizza a foot was over, the end-of-wave pass), and so do the old code paths, auras and defences. `Pizza.perkOff` (stale, frozen or possessed) replaces the old "stale or frozen" checks; the once-at-death perks (Volcano Calzone, Olympian Feast, Fenrir's own howl, Untouchable, Carbonara) check `haunted` too, as does Pizza Fritta's heal as it goes stale. If the scene isn't running when a possessed pizza is destroyed, the Ghost lets go all the same (`haunted` never sticks).
- **Removed:** `Cond.NotPossessed` (Labyrinth Lasagne and Lodge Fondue Pie used it) and the now-redundant Ghost checks in Granite Crust, Raclette Run and the NOW tag.
- **Stats unchanged:** the Ghost's possession still takes the pizza's stats (the Haunt phase reads `Pizza.ownPerk`, the perk it would grant): the golden's possession builds are unchanged.
- **Shown:** the pizza's perk line is struck through on the table, as for a stale or frozen pizza; STATS gives it a POSSESSED flag, its perk struck through and "Possessed: every perk it has is off while the Ghost is in it"; a possessed Mac & Cheese "is possessed" in Cards per shop; the living pizza goes still and dim as a frozen one does. The Ghost's phase card and info line say its perks stop.
- **Checked:** with `?dev`, a kill over Bolognese rolled a meatball; possessed, two kills over it rolled none.

### Looks use cosmetic randomness

- Every cosmetic `Math.random` found (401 calls in 36 files: `Fx` (quip tilt, damage numbers, slices, lightning, coin flights), the fire lane's flames, Granite Crust's chips, the lava bombs' sparks, the pizzas' blink, bob, sparkles and footprints, a foot's wobble and death spin, every boss's and act's shatters, puffs, glints, notes, speech-bubble timers and words, the hero and god moves' looks, the finale's flicker and memories, the topping party's confetti) now draws from `crand()`; quips' words from `cpick()` (`src/systems/cosmeticRandom.ts`). A cosmetic roll that gated a gameplay draw went with it, so a look never moves the game's sequence.
- `Fx`'s particle bursts run under `cosmetic()` (shared now in `cosmeticRandom.ts`, re-exported by `zombieArt.ts`): Phaser rolls a burst's ranges with `Math.random`.
- Gameplay stays on `Math.random`: anything that decides where a foot, prop, target or hit is, timings that land damage (the lava bombs' flight), picks, chances, prices and the slot machine.
- This changes seeded runs once (see the sim below). Left on `Math.random` though only for show: the clutter prop's spin factor, which also shapes its flight (`projectiles.ts`), so it stays gameplay.

### Shop contrast (from main)

`F.contrast()` on main flagged the shop's pizza rarity badges (COMMON, cream on light brown: 2.71) and the shop's subtitle over the dimmed game (4.05, the boss loot's "One pick is on the house" too), plus CHEF'S SPECIAL (4.35), ✦ NEW PIZZA (3.08), the keyboard hint row and, at phone size, GOLDEN MENU (4.24). Fixed: a darker common tab, darker special ink, a darker NEW PIZZA tab with white ink, an outline on the subtitle and the hint row (as the in-wave hints have), a darker Golden Menu heading. `F.contrast()` is clean in the shop, boss loot and STATS at desktop and phone size. (`F.layout()` still lists the pizza tier tabs as "cut off": they hang from the frame by design.)

### Golden

`npm run golden -- --write`. The rules' own changes, checked with the cosmetic change and the new build's seed shift taken out: Exclusive Menu LV1 `guaranteedEpic` 0 → 1; the mixed builds with Exclusive Menu (mix:65, 89, 150, 165) `guaranteedEpic` 0 → 1 and `exclusiveDiscount` 0 → 0.1 / 0.4; reach in the two mixed builds that hold both a flat reach boost and a cut (mix:92 −0.4 → 0.8, mix:129 −2.74 → 11.15); a new build `top:exclusivemenu@4`. Nothing else, possession builds included. The snapshot also moves where a build's seeded picks (Arcobaleno, Mystery Meat, Kitchen Sink) changed: every build after the new `top:exclusivemenu@4` has its `Math.random` seed shifted by one, and a pizza no longer draws its blink and bob from `Math.random`.

### Balance sim

`nice npm run sim -- --heat mild,regular --runs 2 --waves 40 --shop auto --workers 2`, once, on the finished code. Every run still reaches wave 41.

| Run | Tips at the end, before → after | Crusts, before → after |
|---|---|---|
| Mild seed 1 | 1,850 → 1 | 268 → 263 |
| Mild seed 2 | 557 → 911 | 255 → 260 |
| Regular seed 1 | 665 → 3,523 | 535 → 531 |
| Regular seed 2 | 101 → 359 | 528 → 513 |

(Before: step 2's numbers on main.) The runs differ from the first waves because about 400 cosmetic draws (and Phaser's particle ranges) no longer come out of the seeded `Math.random`, so every later gameplay roll lands differently: a new seed, in effect, not a balance change. End-of-run tips swing with when the bot last shopped; crusts, which follow score and waves, move by under 3%. Of the rules: the bot took no Exclusive Menu; reach cuts mattered only in Mild seed 2 (Glass Peel and Ghost Pepper with Big Swing: more reach than before); Mac & Cheese (Regular seed 2) deals as before without Exclusive Menu; the Ghost (from wave 60) isn't met in 40 waves.


## Item declarations and card text (2026-11-28, branch items-1)

Pulled forward from step 4: toppings are declared with typed names and named fields, and their card text is generated from what they declare. A refactor: no number, price or seeded run changes.

### Rarity and the item names are typed

- **`Rarity`** (`src/data/rarity.ts`): `Rarity.Common | Rare | Epic | Legendary` (`as const`; the strings underneath are the ones saves, CSS classes and the golden snapshot already use). It replaces the string union everywhere: toppings, pizzas (`src/content/pizzas/*`), the shop, the UI, the art.
- **`RARITY_DEFS`**, a `Record` over the rarities, is the one place everything rarity-keyed lives: `order`, `label`, the toppings' deal `weight` (was `RARITY_WEIGHT`), `color` (`RARITY_COLOR`), `price` and `perWave` (`RARITY_PRICE`, `RARITY_PER_WAVE`), `from` (the first shop it's dealt in, `RARITY_FROM`), and each pizza tier's `pizza: { look, weight, crusts, tips, counter }` (`TIER_LOOK`, `TIER_WEIGHT`, `TIER_CRUSTS`, `TIER_TIPS`, `TIER_COUNTER`). A rarity missing a field doesn't compile.
- **Helpers:** `Rarity.all` (Common first), `rank`, `atLeast(r, Rarity.Epic)`, `atMost`, `next`, `compare`, `rarest`. They replace the hand-built orders: `tierRank`, Your Toppings' `RANK` map, the Pizzeria's `RARITIES` list and rarity tabs, the Pick window's `RARITY_LABEL`, the Exclusive Menu's and boss loot's "Epic or Legendary" checks, the hero goal's gamble check, the dev kit's rarity lists.
- **The other small names on a topping** (`src/data/itemKinds.ts`, a leaf module so the topping files can import it while their registry, `src/content/toppingData.ts` since items-by-role, loads): `UpgradeKind.Permanent | Unique | Consumable` with `UPGRADE_KIND_DEFS` (the card's tag, PERMANENT / ONCE PER RUN / ONE USE, and the level line, "One use, back in 3 waves" from `CONSUMABLE_COOLDOWN`: five places spelled these out by hand), `OnPick.*`, `NeedsMeter.Meter | Tank`. A Pick's `pick` is a `Rarity`.
- **Lint:** `effects/typed-item-names` (fixable when the name is in scope) forbids a hand-typed rarity, kind, onPick, needsMeter or pick in an item definition (a builder's argument, or any object with an `id` and a `rarity`), a `rarity:` string anywhere, and checks on them (`u.rarity === 'epic'`, `kindOf(u) !== 'consumable'`, `c.kind === 'unique'`, `case 'epic':`, `p.rarity ?? 'common'`, `RARITY_DEFS['epic']`). Other objects' own `kind` and `pick` values (a shop offer's kind 'special', a target pick) aren't touched. Without type information it can't see a rarity passed as an argument (`rarityOpen('epic', …)`) or compared through a local (`const k = kindOf(u); k === 'unique'`): TypeScript accepts the string there, so those rely on review. 11 new test cases (75 in all).
- Meter-only toppings now all say `needsMeter: NeedsMeter.Meter` (Oregano Overdrive, Dried Oregano and Overtime were checked by id in `Run.offerable`); the check reads the field only.

### Named item fields

Each topping family has one builder taking a single object (`src/data/toppingDefs.ts`):

```ts
Topping({
  id: 'earplugs', name: 'Earplugs', icon: '🔇',
  rarity: Rarity.Common,
  maxLevel: 2,
  effects: [ … ],
})
```

- `Topping` (works through its effects; a trade-off is a plain topping, its downside found from the effects), `KitTopping` (the scene runs it, keyed by id: its text is required), `ProcTopping` (an ability-style proc), `PickTopping` (one use, a pick of its rarity), `FreshTradeoff` (a catch paid in freshness, with its Mild catch: `fresh: { freshNow, effects }`, `mild: { slicesNow, effects }`, the effects waiting on `When.Freshness` / `When.NoFreshness` as before).
- They replace `stat`, `proc`, `deal` ×2, `freshDeal`, `ev`, `quiet`, `shop`, `pick`, `kit` and the bare object literals. `Upgrade.max` is `maxLevel` (runs save ids and levels, never this field: `RunSnapshot.owned`).
- **Pizzas** were already declared with named fields (`PizzaType` object literals in `src/content/pizzas/*`), so they only took the typed rarity. Their `perkText` stays hand-written: most perks live in `pizzaPerks.ts`'s old code paths, not in declarations a `describe()` could read (step 3). Their `route` ('special', 'pizzeria', 'milestone', 'rare') is a similar string union, left for a later pass.

### Card text is generated

- **Words on every stat** (`src/effects/stats.ts`): each definition has `words` (required: a new stat without them doesn't compile): a `noun` ("smack damage" → "+25% smack damage"), or `say` (the whole phrase: "Feet move 6% faster", "Rerolls cost 2 tips less (never below 1)"), an optional fuller `alone` line for when it's the only change on its side ("+5% chance smacks stun feet for 1.2s" rather than "+5% stun chance"), and a `subject` so phrases about the same thing join ("Feet have 20% more health and move 10% faster", "Shiny feet 3× as common and pay 10 Golden Crusts each"). Words that depend on the run (the peel's meter and slam) come through a `WordsCtx`: the card text passes `slamMode`'s texts, `describe()` plain ones.
- **How a change reads** (`src/effects/words.ts`, `changeOf`): an add in its unit ("+6 smack reach", "+0.4s"; a multiplier stat's add as a percentage, "+25% tips"), a multiplier as a percentage change (×1.05 reads "+5%", ×0.85 "−15%", a whole ×2 or more "×2"), a cut on a `Fold.CutsOnBase` stat says "base" ("−15% base smack reach"), a Set as its value.
- **Upside or downside** is decided by the stat's `Better`: a change that moves the stat the worse way is the red line (flags too: `Stat.NoEvents` is better down). One-time costs (`freshNow`, `slicesNow`) are downside lines. The trade-off price discount reads it (`isTradeoff(u)`: its card has a downside), not a separate `downside` string: every topping's price at waves 1, 10 and 30, both heats, is the same as before.
- **Levels:** a level's text is what taking it does: an `EachLevelUp` chain's first op at level 1, its level-up op after (Freezer Burn: "Smacks chill feet: +20% slow", then "+12% slow"); `atLevel` effects only at their level. `describe()` of a chain gives both: "+18% chain lightning, +10% each level-up".
- **Every effect kind's `describe()`** is player-ready: stat effects through the words above; triggers as "15% chance on a kill: summon a friendly ghost", "Every 10th kill: …", "On a stomp: …", "Every 20s: …"; statuses as "stun it for 1s", "slow it 30% for 2s".
- **One function** (`cardText(u, lvl)` in `src/game/cardText.ts`; `cardLine` for tooltips, `levelLine` for the level line) feeds the shop's cards, the Pick and Pizza Slots windows, the level-up and free-topping toasts, Your Toppings (now and next level), the STATS tab's chips, tips and tip cards, the READY tiles, the HUD's owned-topping tooltips and the Pizzeria's Toppings tab.
- **Generated or written by hand:** of 260 toppings, 132 effect toppings read fully generated text, 64 procs their proc's own (`describeProc`, as before) and 4 Picks their rarity's line; 13 effect toppings and 4 procs (Meatball Bounce, Pizza Cutter, Calzone Cannon, Rolling Cutter: a written first level) keep one hand-written side, checked by the audit; 43 are the scene's own kit toppings, whose numbers live in `toppingKit.ts`, so their declarations have nothing to check them against.

### Overrides

`text: { up?, down?, scene? }` on a topping replaces one side of its card. A side is a string, or a function of the level, what the effects say there (`auto`) and `autoAt(l)` (the generated text at another level), so an override can add to the generated text rather than repeat it. `cardTextAudit()` (run by `npm run golden`; `F.cardTextAudit()` in the console) checks every override against what the topping declares, at every level it can reach (Infinite Oven's included): each number in its own words (with `auto` left blank) must be one the declarations give at some level, with the same sign when it's written with one ("+20%" where the effects give "−20%" is caught), or listed in `scene` (a number the scene owns, or a stat's cap); and for an effect topping, every number the effects give at a level must still show on that level's card. A proc's written first level is checked against the proc's own text (its later levels are generated: "Hits 50% harder, more often"). The effect toppings' overrides, and why:

| Topping | Override | Why |
|---|---|---|
| Bigger Peel | LV1: "Smacks hit every foot in range, " + generated | the scene's area smack from LV1 |
| Chili Flakes | LV1: "Smacks set feet on fire: 6 dmg/s" | the balance sim's shopping bot picked "automatic" toppings by their card text (see Notes). **Gone in step 4**: it reads its generated text now |
| Tip Jar | generated + " from feet (all tip boosts top out at ×2.5)" | the cap (`TIP_MULT_CAP`, in `scene`) |
| Spring-Loaded | generated + ": send feet flying back up" | flavour |
| Fridge Magnet | generated + ", now and for new ones" | its `onPick` tops up the pizzas on the table now |
| Mousetraps | generated + ": it snaps a stomper (100 dmg + stun)" | the scene's trap (100 in `scene`) |
| Endless Feast | "Every pizza regrows +1 slice after each wave, and your weakest +1 more" | the generated line is twice as long |
| Sacrifice | "Every pizza regrows +2 slices, +1 shield a wave" | the generated line ran past a narrow card's 4 lines |
| Overclock | "+40% chain lightning: +3 targets, +30% damage" | likewise |
| Rainbow Road | generated + "; one turns up before wave 20" | the scene's early shiny (20 in `scene`) |
| Premium Menu | down: "Toppings and pizzas cost 20% more" | two price changes read as one |
| Owner's Discount | up: "Everything in the shop is 25% off" | two discounts read as one |
| Exclusive Menu | down: LV1's generated catch + " (not per level)", at every level | its catch is LV1's effect only, but its card shows it at every level |

The text before and after, every topping at every level (and Mild where it differs), was compared row by row for this step (668 rows: 515 the same, 153 changed). The changes in tone are small: "+8% critical smack chance" → "+8% crit chance", "×1.5 smack damage" → "+50% smack damage", "Pizzas on the table lose 2 freshness now" → "Pizzas lose 2 freshness now", "One fewer topping card per shop" → "One fewer card a shop", "+8% double-smack chance" → "+8% double smacks" (it ran past a narrow card with a long ability name); a meter boost names the peel's meter ("+40% Peel Slam charge", as Oregano's always did), a cut reads "−20% meter charge" whatever the peel. A level past the ones a topping declares (Exclusive Menu's LV5 and LV6 under Infinite Oven) reads "Nothing more at this level" (it said "is 0% off").

### The shop card has fixed slots

Every topping card in the shop, whatever its rarity, is one grid: tag, art, name, a text block of a fixed height (4 lines, the downside included, centred), the level line, the button (`.ctext` in `src/style.css`). The name, the text, the level line and BUY sit in the same places on every card (the level line's row takes any spare height, so a wrapping level line grows the whole row and the buttons stay level); the block keeps the full text as its tooltip. The old font steps for long texts and the 3-line clamp (which cut long texts off with "…") are gone. A row of 5 or more cards is 12em a card (it was 10.8em: 5 now fit without scrolling, 6 scroll as before) with its text at 0.88em; it starts at its first card (centred, an overflowing row's first card was cut off out of reach) and keeps the frame's room for the rarity tab above the PERMANENT tag (it sat on top of it).

`F.cardTextFit()` (with the shop open; `src/devCardText.ts`) lays every topping's text, at every level it can reach (Infinite Oven's +2 included), on both heats and with every kind of peel's meter wording (the Peel Slam's, and the longest ability name of each kind), into a shop card in each layout the shop deals (3, 4, 5, 6 and 8 cards) and lists any that run past the block. `npm run golden` runs it at desktop (1280×720) and phone (844×390) size, with the override audit, and fails on any. Phrases were shortened until all fit.

### Checks

- `npm run check` passes: no golden differences (1,202 builds), every topping fits at desktop and phone size, the audit is clean.
- Prices: every topping at waves 1, 10 and 30, both heats, identical to main.
- Screenshots (desktop and phone) of the shop with 4 cards (trade-offs, level-ups, Exclusive Menu) and with 6, Your Toppings, STATS with a topping's tip card, a Pick window and the Pizzeria's Toppings tab, against main's: `F.contrast()` clean everywhere; `F.layout()` lists only the pizza tier tabs (by design).
- **Balance sim** (`--heat mild,regular --runs 2 --waves 40 --shop auto --workers 2`), on main and on this branch: identical run by run, every field of every run (all four reach wave 41; crusts 263, 260, 629, 525). The bot buys by card text (see Notes), so Chili Flakes' LV1 keeps its words.

### Notes

- **Exclusive Menu and Infinite Oven:** Infinite Oven lifts every levelling topping 2 levels, Exclusive Menu too, though its LV5 and LV6 do nothing (no `atLevel` effect there). Unchanged; for Tron to decide whether Infinite Oven should skip it. **Decided and done in step 3:** it skips levels that do nothing.
- **State read from text, not values** (found while doing this): the balance sim's shopping bot (`src/devSim.ts`, `AUTO`) picks "automatic" toppings by a regex over their card text; `isAutoTopping(u)` (from the effects) is the real answer, but switching changes what the seeded bot buys, so it's for a deliberate change (Chili Flakes' LV1 override keeps today's choices until then). Hero Goals' chain-lightning count read `/chain lightning/` off the card text (Garlic Lightning's "arcs" didn't match); it reads the effects now (`hasChainLightning`: a chain chance or a chaining proc), so Garlic Lightning counts. The STATS chips' tip card read its level back out of the chip's name ("LV3"); it's a field now. Two hand-built rarity orders with a made-up 'uncommon' (the sim bot's ranks, Athena's pick in `godMoves.ts`) read `Rarity.rank` now, same order. Still open: `godMoves.ts`' `isUndead` matches foot ids and names by regex beside the `undead` flag; Athena's pick finds toppings by their display name; `Run.offerable` checks Freeze Frame by id and freshness toppings by an id list (`FRESH_ONLY`).

## Step 3: what was built (2026-11-28, branch effects-3)

The perk families step 2 left in old code, the Legendaries, the toppings and the peels, on the effect system. A refactor: the balance sim and every family's seeded scenarios are identical run by run, and the golden check shows no differences. Three small, decided changes come with it ("Also in this step").

### New on the bus

**Kinds** (one file each in `src/effects/`, registered in `index.ts`):

| Kind | The moment | For |
|---|---|---|
| `Effect.Defend(Guard.Early \| Guard.Wall, action, opts)` | a stomp coming down | defences: blocked when the action happened; the bus stops asking once one has (first defence wins) |
| `Effect.Soften(action, opts)` | a stomp about to take slices | the action changes the moment's `dmg` (Raclette Run) |
| `Effect.FrameStart`, `Effect.Aura(action, { off })`, `Effect.EachFrame` | a frame begins; each foot standing, every frame; every frame after the timers | Tikka's clock, the per-foot auras, the ticking props |
| `Effect.WaveOpen`, `Effect.WaveClose` | a wave opens (before its field is set); a wave closes (before anything is paid) | the table's own changes; props and walls coming down |
| `Effect.OnPlaced`, `OnEnhanced`, `OnDestroyed`, `OnLost` | a pizza joins, is enhanced, is destroyed (may answer `Answer.Survive`), is lost (may answer `Answer.Rise`) | Century Crust, the borrowers, Volcano, Olympian, Fenrir, Untouchable |
| `Effect.PerHit(HitStat.X, Grow.Add \| Mul \| Cut \| By, opts)` | a hit (or a moment) being worked out | the per-hit numbers: folded in the order listed, once per grant that holds, then the stat's floor |
| `Effect.OnSlam` | the peel's meter ability is used | the peels' declarations |
| `Effect.Trick`, `Effect.ShopPrice`, `Effect.Deal`, `Effect.Proc`, `Effect.OnPick` | read by the scene and the shop | the toppings (below) |

**Moments that ask.** `PreStomp`, `StompWall`, `Destroyed` and `Lost` carry a `blocked` or `answer`; `PerkBus.emit` stops once it's set (`answered()`), so the first defence wins and the order is the old one.

**Scopes.** `Scope.Field` (whatever the table: a prop left on the field, a set-up that also tidies up; it reads its own off-switch) and `Scope.Own` (the pizza by its own perk, whatever it grants now: a borrower, a hidden Mystery Meat). On a moment that isn't about one pizza, `Alive` and `Own` triggers that sit together go pizza by pizza in table order, as the old loops did.

**Per-hit numbers.** `HitStat.Damage`, `WaveDamage`, `Tips`, `Score`, `Knock`, `ExtraDouble`, and the table's `ShinyRate`, `EventRate`, `EventDrops`, `GoldenPrice` (with its 0.4 floor), each with a base (`HIT_STATS`). `Grow.Add(per)` adds per × strength, `Grow.Mul(per)` multiplies by 1 + per × strength, `Grow.Cut` takes off, `Grow.By(Factor.X)` multiplies by a one-off's own factor (the Gorgon's stone, the Bifröst, Roar Roast's roar). A table-wide grant only exists while the perk is out, so a strength of 0 never multiplies by 1: every number is the same to the last bit. `PizzaPerkKit.damageMult`, `waveDmgMult`, `tipMult`, `scoreMult`, `knockMult`, `extraDouble` and the four table multipliers are now one line each (`bus.hit`).

**Conditions.** On the foot: `Cond.Over`, `Hovering`, `Stomping`, `Pierces`, `Fast`, `BossKind`, `Mini`, `Undead`, `Cold`, `Golden`, `Friendly`, `Pinned`, `InPortal`. On the pizza a grant is for: `Near`, `Full`, `FullFresh`, `Haunted`, `Enhanced`. On the moment: `Smack`, `Fresh`, `Night`, `AutoSlam`, `NotByAbility`. And `Cond.Flag(Flag.X)` for what the kit keeps (`Quaking`, `Rushing`, `LostLastWave`). Typed names: `Factor` and `Flag` in `src/game/perkEffects.ts`, beside `Custom` and `Look`.

**Actions.** `Action.Knock(n)`, `Action.Damage(Hit.Smack(m) | Hit.Legend(m), { knock, push })` (× the firing's strength; `Hit.Legend` is `legendDmg`, scaled with the heat; filed on STATS as `perk:<perk>`), `Action.Ability(fx)` (a peel's or a proc's own effects, run by the scene).

### What moved (`src/game/perkEffects.ts`)

- **The stomp defences** (`preStomp`, `ladleStomp`, `stoneStomp`, `guardStomp`, `stompDmg`): Guard.Early, in the old order: the cream pie's slip (not for a piercing foot), Pizza Fantasma's ghost pass (25% a pie, its roll where it always was), Oyster Rockefeller's shell, Nonna's ladle. Guard.Wall (the scene only asks when the stomp doesn't pierce): Granite Crust once a wave (`oncePerWave: 'stoneWave'`), then, never on the Ghost's pizza (`Cond.Not(Cond.Haunted)`), Phantom Waltz's ghost, Sandcastle Sundae's wall, Sandcastle Citadel's. `Effect.Soften` for Raclette Run. The scene's `onStomp` calls `preStomp` and `wallStomp` (one call each where there were two).
- **The per-foot auras** (the old `update()` loop): Chicken Pesto (with its let-go as `off`), Chorizo & Pepper, Inferno Calzone (`Action.Apply(Status.Burn(…, Dps.Flat(6)))`), Tikka's freeze (its arrival on `FrameStart`, its set-up on `WaveStart`), Burrata's phase heal.
- **The wave's opening**: the ghosts back out, then pizza by pizza Bufala (`Scope.Alive`, `Cond.BossWave`), Arcobaleno and Mystery Meat (`Scope.Own`), then Kitchen Sink (`Scope.Each`); the kit works the stats out again if a colour or a pick changed. Sandcastle Sundae's wall, the Bifröst, the harpies' reset and Tikka's clock open `WaveStart`; Kitchen Sink's next pick opens `WaveClear` (`Scope.Alive`).
- **Placed, enhanced, destroyed, lost**: Century Crust, Arcobaleno's, Mystery Meat's and Kitchen Sink's first picks (random draws in the old order), the Citadel's fourth pennant, Volcano Calzone, Olympian Feast, Fenrir's Howl, Untouchable.
- **The per-hit numbers**: 29 `Effect.PerHit` in the old fold order.
- **The ticking props**: harpies, the Bifröst, the coils, the Gorgon, the maze, embers, whirlpools, ink, soot, the ghosts, the rings and Nonna's Secret, each an `EachFrame` (`Scope.Field`) in the old order; the rings, the splats and soot, and the Legendaries' walls and holes come down on `WaveClose`.

### The Legendaries (L1–L9, `src/game/pizzaLegends*.ts`)

Every moment is declared in `perkEffects.ts`'s Legendaries section and runs as a one-off of the kit's (the bodies stay in `LegendKit`/`Act3Legends`, as smaller public methods): Nonna's swats come back, the Citadel goes up, the tide is due, The First Bake (WaveStart, after every other perk's); the ladle and the Citadel among the defences; Roar Roast's and Black Olive Hole's clocks, the hole's pull, the roar's ripple and the tide every frame; **Big Top Pie and Silver Service as `Effect.Every`** (20 s of feet on the table at the toughest; 15 s, fired once a foot is diving or stomping and movable); the portal as an `OnSmack` with `chance: Unit.Chance(1), cap: Unit.Chance(5)` (rolled exactly where it was); Roar Roast's boost as a `PerHit` factor; the Bifröst's, Frostbite's and the roar's sparks as `OnSmack` looks in their old place. Their hits go through **`Action.Damage(Hit.Legend(…))`** (the cannon pie ×8, the crouton ×10, the hole ×5 × its pull), except Nonna's ladle, whose ×5 is worked out as the swing starts and lands 240 ms later (as it always was: working it out on the hit could pick up a stat change in between).

Kept, as docs/pizza-plan.md teaches: never move a friendly zombie, a puppet or a free foot (`Movable`, `Batable`, `PortalReady` in `perkEffects.ts`); a boss's own slow is never strengthened (`SlowStack.Strongest`); `holdHoverT`, `hittable`, `ECHO_SKIP` are untouched.

**For the Act 4+ Legendaries**, the vocabulary is ready: a timer is `Effect.Every` (`tickIf`, `fireIf`, `at: Pick.Toughest(…)`), a chance on a hit `Effect.OnSmack` with `chance` and `cap`, a defence `Effect.Defend`, a damage boost `Effect.PerHit` (`Grow.Mul`, or `Grow.By` for a prop's), a hit `Action.Damage(Hit.Legend(Unit.Mult(n)))`, a set-up `Effect.WaveStart`/`WaveClose`, a prop `Effect.EachFrame`; the conditions above say whom it may touch. Its look is a `Look` (`LOOKS`) or its one-off a `Custom` (`CUSTOM`).

### Toppings: no game code tests a topping's id

- **Scene tricks** (`Effect.Trick(Trick.X)`, `src/effects/trick.ts`, `TRICK_DEFS`): the 26 kit toppings, Crust Armour, Bigger Peel's area smack, and the armed Leftovers Box, Emergency Dough and Pizza Angel. The kit and the scene ask `Run.trick(t)` (the levels of the toppings declaring it), `Run.armedTrick(t)` (an armed one to use up) and `Run.trickHolder(t)` (its ledger source for The Last Slice and Midnight Snack); STATS reads the same (`tk()` in `buildStats`). `TRICK_DEFS` marks the automatic ones (the drone, Wood-Fired, Tied Laces, Napkin Ninja): `isAutoTopping` reads that, not an id list.
- **The shop's rules**: `Effect.ShopPrice(Price.HappyHour | BulkBuy | Haggle | Owner | ChefsSpecial, off, { cap })`, read by `toppingDiscount`, `rerollPrice` and `counterPrice` through `Run.shopPrice`; `Effect.Deal(DealRule.FreeLunch | Bottomless | FreeDelivery | ChefsSpecial | Clearance | Restock)` through `Run.deal`; `counterFreebie` returns a `DealRule`. The numbers are the declared ones (25%, 20% a level, 10% a card up to 30%…), the same to the last bit.
- **Procs**: `ProcTopping`'s proc is its `Effect.Proc` (`procOf(u)`); `Upgrade.proc` is gone.
- **On pick**: `Effect.OnPick(OnPick.X)` on the nine toppings that had `onPick` (`onPickOf(u)`); `Upgrade.onPick` is gone. `ADDS_PIZZA` (the toppings whose pick adds a pizza) replaces the `'helping'` exclusions.
- **How**: `declaring(key)` (`src/data/upgrades.ts`; `src/content/toppingData.ts` since items-by-role) is an index of which toppings declare each trick or rule, built once from the declarations. These kinds are **quiet** (`KindSpec.quiet`): their words stay the topping's own card text, so no card, price or bot choice changes; the card-text audit and `cardTextSources` look at the loud effects only.
- **Every topping now declares at least one effect** (step 4's typecheck rule can be switched on for toppings).
- **Id checks that stay**: none in game code. Dev tools name toppings on purpose (`F.startGame({ upgrades: { heavy: 3 } })`, the sim's `--toppings`), and the topping files declare their own ids. `Source.Topping(id)` keys stay ids (saves and the golden check read them).

### Peels

- **Always-on stats are declared**: an always-on ability's `stat` fx (and a hero's always-on `also`) become `Effect.Stat` on the Peel phase (`peelStatEffects`, `src/game/peelEffects.ts`), applied by `Run.buildLedger` through `applyAll`. The golden check's peel and hero builds are unchanged.
- **Every ability and proc is declared** (`abilityEffects(a)`, `procEffects(p)`): `active`/`auto` → `Effect.OnSlam` (`Cond.AutoSlam`), `every` → `Effect.Every`, `smack` → `Effect.OnSmack` with its chance, `kill` → `Effect.OnKill` (`Action.Later(0.04 s)`, `Cond.NotByAbility`), `stomp` → `Effect.OnStomp`, `wave` → `Effect.WaveStart` (`Action.Later(0.6 s)`), each with `Action.Ability(fx)`.
- **Effects never draw**: what an ability's or a proc's effects show (the element's mark on each foot hit, burns, freezes and their sound, marks, a chain's sound and lightning, FINISHED!, shields, blasts, the ability's name, Freeze Frame's frost) is fired as `PeelFx` events (`src/game/peelFxEvents.ts`) at the moment the old drawing calls were, and `abilityFx` listens and plays them. The scene's `runEffects` no longer draws.
- **Left for step 4, and why**: the scene still times the triggers itself (`fireAbility`, `fireProcs`, `abilityTick`, `procTick`) and runs the ability vocabulary (`runEffects`: targets, throws, marks, chains, executes). Moving the timing onto the bus as it is would change seeded runs: a proc's kill roll happens 40 ms after the kill, the ability's own roll at the kill; the `every` ability's clock is charged by the strength each frame (`abilityT += dt × boost`, compared with its seconds) and topped up from six places (the slots, the meter, Freeze Frame's riders…), where `Effect.Every` divides its time by the strength. Step 4 can give `Effect.Every` a charged clock and the bus a `Later`-then-roll, then move the dispatch; the vocabulary's targets (`all`, `peel`, `random`, `front`, `toughest`, `pizzas`, `blast`) become `Pick`s and its fx shared actions.

### Guards: `F.effectsAudit()` (started; step 4 finishes it)

`src/devEffectsAudit.ts`, on the live Game scene (`F.startGame` first). Every topping, pizza and peel goes through the adapters (`describe`, `tags`, `scale`, `doesAt`), and each is built alone and read off the STATS tab's own view. Today's output:

- **Counted:** 260 toppings, 159 pizzas, 640 peel abilities: 1,279 effects, no adapter errors.
- **Declare no effect:** no topping. 23 pizzas, whose perks the scene still checks by name (pizza id: perk): veggie: `regen`, formaggi: `shield`, diavola: `burnStomper`, meat: `slices`, pesto: `slowAbove`, sicilian: `thick`, marinara: `garlic`, grandma: `neighbourShield`, stromboli: `sturdyMulti`, whitepie: `immuneEffects`, flambee: `heatAbove`, stagioni: `rotate`, taglio: `refund`, pickle: `preserve`, pumpkin: `neverStale`, fritta: `staleHeal`, carbonara: `riseOnce`, lahmacun: `bossRegrow`, tandoori: `markFirst`, greek: `disarm`, marshmallow: `bounceTop`, and napoletana and echoslice (the strength and the copy, not effects of their own). 3 peels: the Zombie Toes (Zombie Outbreak, `zombiePeel.ts`) and the Incredible Bulk's two (hand-built moves).
- **Not shown on STATS:** none. Built alone, every topping is named by a tile or a More effects line, every peel by its ability tile, every pizza by a tile or its perk card.
- **Shown only by a card:** 8 one-use toppings (their armed line in Your Toppings) and 44 pizzas whose numbers no tile names (their perk card says what they do).
- **Read their own off-switch:** 56 trigger effects (`Scope.Field` props and set-ups, `Scope.Own` by the pizza's own perk). Each is listed; most are props that outlive their pizza and tidy up after it, which is what they did before.

### Also in this step

- **Infinite Oven skips dead levels.** `liftedMax(u, bonus)` (`src/data/upgrades.ts`) lifts a topping only into levels its effects do something at (`KindSpec.doesAt`: an `{ atLevel }` effect only at its level, an `EachLevelUp` chain's `Op.Nothing` never). `Run.maxLevel` and the card-text checks' `topLevel` use it. Of every levelling topping, only Exclusive Menu changes: its cap under Infinite Oven is 4 (was 6), and its cards no longer read "Nothing more at this level".
- **Leftover text and id lookups:** Athena's pick reads the next shop's ids (`peekShop` returns ids; the shop's cards carry `data-id`); `isUndead` reads the `undead` flag only: the Ghost of Feet Past, the Ghost of Feet Future and the Zombie Loafer, which only their names matched, are flagged `undead` (bosses and mini-bosses are never zombified, so that changes nothing there; Cellar Mushroom Medley's +10% now applies to them too, as its words say: "ghosts and the undead"); `Run.offerable` reads `needs: [Needs.Slam]` (Freeze Frame) and `needs: [Needs.Freshness]` (Basil, Fridge Magnet, Leftovers Box) instead of an id and `FRESH_ONLY`.
- **The sim bot buys by `isAutoTopping`** (`src/devSim.ts`), not a regex over card text: a separate, last commit, made after every identical-run check. It changes what the seeded bot buys (it now also favours toppings whose automatic damage its words didn't name, such as Blizzard, Hot Oven, Inferno and Tremor), so it changes the seeded runs once, deliberately. The balance sim before → after that commit (every run still reaches wave 41):

  | Run | Crusts | Tips at the end | Toppings owned |
  |---|---|---|---|
  | Mild seed 1 | 263 → 263 | 1 → 751 | 75 → 71 |
  | Mild seed 2 | 260 → 259 | 911 → 663 | 53 → 61 |
  | Regular seed 1 | 629 → 522 | 408 → 951 | 67 → 52 |
  | Regular seed 2 | 525 → 547 | 402 → 710 | 44 → 42 |

  Chili Flakes' LV1 override was kept for the old regex; it could go now (a card-text change, left for Tron).

### Checks

- `npm run check` passes: no golden differences (1,202 builds, the peel and hero builds included), every topping fits at desktop and phone size, the card-text audit is clean (card sources still 200 generated, 17 with a hand-written side, 43 the scene's own).
- **Balance sim** (`--heat mild,regular --runs 2 --waves 40 --shop auto --workers 2`) against a copy of main, after the perk families, after the Legendaries and toppings, and on the finished code: identical every time, every field of every run (crusts 263, 260, 629, 525).
- **Seeded scenarios**, each against the same copy of main, every field compared: 46 scenarios, 152 runs, all identical (one more, Infinite Oven with Exclusive Menu, differs as intended).
  - the perk families (`--lineup`, plain and `--enhance`, 15 waves; the light bot where stomps must land): the stomp defences (2 tables), the auras, the wave's opening, placed/destroyed, the per-hit numbers (5 tables), the props (2 tables): 24 scenarios, 48 runs;
  - the Legendaries: L1–L3, L4–L6, L7–L9, plain and enhanced, Mild and Regular, plus two mixed tables: 10 scenarios, 32 runs;
  - the toppings (`--toppings id:lvl,…`, new in `scripts/sim/run.mjs`: owned from the start, one-use ones armed): the shop rules (2), the kit tricks (3), the armed and freshness ones, the procs (2): 8 scenarios, 32 runs;
  - the peels (`--peel`, 4 scenarios): 20 peels covering every trigger (always-on with stats and an `also`, smack, every, kill, stomp, wave, active, auto, heroes): 40 runs;
  - Infinite Oven with Exclusive Menu LV4: differs, as it should: on Regular seed 2 main's bot bought Exclusive Menu's dead LV5, which this branch no longer offers.
- **`?dev` play** (the auto-player at ×6, a fresh page each, counting quips and PeelFx events): every family fired visibly (the ghost pass, the shell, Granite Crust, Raclette, the slip, the ghosts, the sand wall, the Citadel, Nonna's ladle; Chorizo's flare, Tikka's stop, Burrata's balm; Arcobaleno, Mystery Meat, Kitchen Sink; Volcano, Olympian, Untouchable, Fenrir; embers, harpies, whirlpools, the maze, the coils, ink, soot, the Gorgon; Silver Service, The First Bake, Big Top Pie, the tide, the roar, the hole, the crouton; Fold Over, Echo, Wood-Fired, the drone, crumbs; the procs; every peel trigger), with no console errors.
- **Screenshots** of the shop and STATS at desktop (1280×720) and phone (844×390) size: `F.contrast()` clean; `F.layout()` lists only the pizza tier tabs (by design) and the long name "Cosmic Crouton Supreme" on its shop table card, as on main.
- **Review:** an independent review of the diff found one bug, fixed: the ability visuals' event bus lived as long as the scene, which Phaser reuses, so a second run added a second set of listeners on the old run's effects; it's made fresh with each run's AbilityFx now. Also from it: `Scope.Own` prefers the moment's own pizza, and a table pass puts back the pizza it was visiting.

### What's left (and step 4 starts from here)

- **Peels' dispatch and the ability vocabulary** (above): the charged clock, a roll after a delay, then the targets and fx as `Pick`s and shared actions.
- **Pizza perks still checked by name in the scene**: the audit's 23 (above).
- **The `Custom` one-offs** that share a shape (area damage, a projectile hit, a lane change) still want shared actions; the props (`EachFrame`) are one-offs by nature.
- **Card text for perks**: the new kinds' `describe()` reads plainly, but pizzas' `perkText` stays hand-written.
- **The guards**: a typecheck rule that every item declares an effect (toppings already all do; 23 pizzas and 3 peels don't yet), and the audit as a check in `npm run check` (it needs a running game: beside the golden check).

## Step 4: what was built (2026-11-28, branch effects-4)

The port is finished and the guards are on. Every topping, pizza and peel declares what it does; the triggers fire on a bus, under one off-switch rule; and a new item that declares nothing doesn't compile, nor pass `npm run check`. A refactor: the balance sim and every seeded scenario are identical run by run, and the golden check shows no differences. Three small, decided changes come with it ("Small items").

### The peels on the trigger bus

`src/game/peelBus.ts` is the peel's trigger bus: the same kinds, scopes, conditions and shared actions as the pizza perks' (`src/game/perkBus.ts`), with the peel's ability, the toppings' procs and Zombie Outbreak as its sources (`src/game/peelEffects.ts`, `peelParts`). The scene sends it each moment (a landed smack, a kill, a stomp, a wave's start, a frame, a slam, slices lost, charge for the clock) and the bus decides what fires, when, and how often. `fireProcs`, `procTick`, `abilityTick` and the `abilityT` timer are gone; `fireAbility` is only the bus's runner for the peel.

- **Groups, in the old order.** A moment goes to the peel's ability, then the toppings' procs (the peel's passive part, `also`, last of them, as it always ran), then Zombie Outbreak. Each group is set again when what's in it changes (a new peel, the toppings owned) and keeps the clocks of the sources it keeps; a group set again gets a state of its own, so what the replaced sources still do in a moment under way (a proc's kill can work the stats out again mid-frame, rebuilding the procs) lands on the old state, as it always did.
- **A delayed trigger** (`TriggerOpts.delay`): the whole trigger waits, its roll and conditions too. A proc's kill roll comes 40 ms after the kill (`Effect.OnKill(act, { chance, when: Cond.NotByAbility, delay: 0.04 s })`); the peel's own kill ability is the other way round, rolled at the kill and played a beat later (`Action.Later`).
- **A charged clock** (`Effect.Charged`, `src/effects/charged.ts`): a timed ability fills with time (× `PlayCtx.rate`, the meter boosts' timer) and from the typed sources it declares: `ChargeFrom.Time`, `Meter` (the meter's top-ups: Dough Spinner), `Event` (an event's slam prize), `HeadStart` (the meter's head start as a wave begins: S'mores, Pre-Heated Peel, Full Tank) and `Slots` (Pizza Slots' slam). The scene sends charge with `PeelBus.charge(from, share)`, which says whether a clock took it (else the meter fills, or the tips come); the HUD reads how full it is from the clock (`PeelBus.clockFill`).
- **A proc's timer looks at the field once a frame** for every proc (`Cond.Ready`, the Tick's `ready`), as the old loop did: one coming due after another's hit the last foot still goes off.
- **Strength**: the peel's chances are rolled at its meter boosts' chance (`PeelSource.k`), a proc's at 1.
- **Off-switches, as before**: a delayed moment lands only while the run is on; the peel's runner checks after its roll; the procs get a smack or a stomp only while the run is on (checked before their rolls).
- **Zombie Outbreak** is declared: `Effect.OnSmack(Action.Custom(PeelCustom.ZombieTurn))` and `Effect.OnKill(… ZombieHeal)`, after the procs. The outbreak's own clock (its zombies' bites, the wave's heal cap) stays the outbreak's: links already going finish whatever the peel.
- **The Incredible Bulk** is declared: `Effect.OnLosses(Unit.Count(3), Action.Ability(fx), { when: Cond.Flag(PeelFlag.InWave) })` (`src/effects/onLosses.ts`): once a wave, at the third slice lost. His move is the `bulkSmash` move (`heroMoves.ts`); the Endgame's `endgame_bulkSmash` opens the portals as he hulks out. The hero passives' `lost` hooks for both are gone.

### The 23 pizzas: rules, not names

`Effect.Rule(Rule.X, a?, b?)` (`src/effects/rule.ts`) declares a rule a perk changes in the scene's own code, with its numbers, plain or enhanced (`Enh`). The scene asks for the rule by its typed name for the pizza in question (`src/game/perkRules.ts`: `ruleOf(p, Rule.ThickCrust)`, `hasRule(p, Rule.NeverStale)`, `tableRule(run.enhancedPerks, Rule.TenthCrit)`), never for a perk: the perk declaring it, a borrower copying it and a pizza whose perk is off all read right. `RULE_DEFS` says, for each rule, whose perk it reads: the perk the pizza grants now (off while it's stale, frozen, possessed or eaten), or its own (a pizza being placed, going stale, destroyed or swapped out). Its words are the pizza's card (quiet).

| Pizza | Rule |
|---|---|
| Quattro Formaggi, Bufala | `ExtraShields` 1 (enhanced 2), `ShieldGlow` |
| Grandma Square | `Guard` (enhanced: itself too) |
| Sicilian Square, Stromboli | `ThickCrust` 30% (45%); Stromboli 0% (15%) and `Sturdy` |
| Pizza Bianca, Inferno Calzone | `Immune` (enhanced: its neighbours too), `Fireproof` |
| Meat Feast, Lahmacun | `MoreSlices` 4 / `FewerSlices` 2 (at least 4), `EnhanceSlices` 2, `BossRegrow` |
| Garden Veggie | `Regen` every 20 s (13 s) |
| Pumpkin Spice | `NeverStale`, `BossFreshen` 1 (2) |
| Pickle Pie, Pizza Fritta, Carbonara, Pizza al Taglio | `Preserve` ×0.5 (×0.25), `StaleHeal` 2 (3), `Rise` 3 (5), `Refund` 50% (75%) |
| Quattro Stagioni | `Seasons` |
| Pesto, Marinara, Tarte Flambée, Diavola | `SlowAbove` 25% (38%), `Aura` 6 (9), `HoverAura` 3 (4.5), `StompBurn` 10 (15) and `HauntedFire` |
| Tandoori, Greek, Mallow Mountain, Okonomiyaki | `MarkFirst` ×2 (×3), `Disarm` 3 s (5 s), `BounceTop` 1 (2), `StunnedDmg` ×1.5 (×1.75) |
| Spinach & Feta, the Calzone, Birthday Cake, Hawaiian, Cajun Shrimp, the Fig's | `RegrowGlow`, `WeakestGlow`, `FreeEvery` 5 (3), `TenthCrit` 10 (7), `SlamStun` 1.5 s (2.5 s) and 25% (40%), `CrustEarner` |
| Napoletana, Echo Slice, Arcobaleno, Mystery Meat, Kitchen Sink | `Boost` 5% (Run and the kit read `boostOf`), `Echo`, `Borrow`, `Mystery` (+0.5 strength), `Sink` |

No game code compares a perk to a name (the lint rule `effects/no-perk-names`): the scene, `Pizza`, `Run`, the kit and the Legendaries ask for rules, or for the firing perk (`fire.perk`: Untouchable, Fenrir, the Citadel and the tide find their own pizzas by it). The exceptions are the declarations themselves, the pizzas' data, the dev tools, and the STATS tab's hand-written perk tiles (`buildStats.ts`: see "What's left").

### Shared actions

- **`Action.Area(area, act)`** does an action to every foot in an area, one by one, each as the moment's foot: `Area.Field(cond)` (every foot that matches) or `Area.Column(px, cond)` (a lane up the table around the moment's foot). **`Hit.Plain(m)`** and **`Dps.Plain(m)`** are a hit and a burn of m × your smack damage whatever the strength (its strength went into its chance).
- **Dragon Fruit Flambé's fire lane**: `Action.Seq(Show(Look.FireLane), Area(Column(120 px, Hittable), Seq(Damage(Hit.Plain(×1)), Apply(Burn(3 s, Dps.Plain(×0.5))))))`.
- **Disco Diner Pie's dance beat**: `Action.Seq(Show(Look.DanceBreak), Area(Field(Standing), Seq(Apply(Slow(2 s, 30%, SlowStack.Strongest, fixed)), Show(Look.DanceNote))))`.
- **Visuals react**: the column of fire, the disco ball and the notes are looks (`LOOKS`), played in the old order so the cosmetic draws (which a waiter's tray can feel) come out the same.
- **Left as one-offs, and why**: the projectiles (meteor, comet, meatball, snowball, the lava bombs) land their hits when their flight's tween completes, and the ink's and soot's lane change sits inside their hold; turning them into `Action.Later` hits or a shared lane change moves when the damage lands within the frame, which changes seeded runs. They're for a deliberate change (see "What's left").

### One off-switch

- **One rule**: `grantsPerk(p, perk)` (`src/effects/trigger.ts`): a pizza grants a perk while it's its `Pizza.perk` (never while it's eaten, stale, frozen or possessed). Every scope reads it; so does a prop tied to an owner pizza (the Bifröst remembers its perk and asks it of its pizza), and the kit's own `with()`.
- **The field's and own triggers** are held by the bus: a `Scope.Field` trigger fires only while some pizza grants its perk, a `Scope.Own` one only while its pizza's perk is on (at its end, a destroyed one's: while it was on as it went). The per-trigger checks are gone (Arcobaleno's, the gaze's, the soot's, the harpies', the coils', the Bifröst's, Nonna's ladle and Secret, The First Bake's, the Citadel's).
- **Outliving its pizzas is declared**, with a typed reason (`TriggerOpts.outlives`, `Outlives`): `Props` (splats, ghosts, walls, stone feet, embers, inked and sooted feet, the rings, the hole, the tide: they play out and tidy themselves up), `TidyUp` (the wave's set-ups and tidy-ups that reset what's left), `OwnMoment` (placed, enhanced, Mystery Meat's reveal, its own loss: Fenrir, Untouchable) and `Follows` (Burrata follows a boss's phases; Roar Roast and Black Olive Hole share one clock). 46 triggers say so, 14 field-wide or own triggers are held by the rule. A prop that also starts something new splits in two: the gaze, the soot, the gusts and the coils start only while their pizza grants (`GorgonTick`, `SootTick`, `HarpyTick`, `CoilTick`), their stone feet, clouds, blown feet and held feet play out (`GorgonStone`, `SootCloud`, `HarpyBlown`, `CoilHold`). Ember Shade's embers stay one trigger, each ember glowing then burning in turn (the cosmetic draws' order), the burn waiting for a pie that grants it.
- **The lint rule `effects/no-own-off-switch`** (the kit and the Legendaries): a one-off that reads `stale`, `perkFrozen`, `perkOff` or `possessed()` is an error; the three deliberate ones say why (Fenrir's last howl, Untouchable's own loss, the echo's ring).

### The guards

- **Compile time** (`Effects`: a non-empty list):
  - every topping (`Upgrade.effects: Effects`, required; the builders take it);
  - every peel ability built with `ab()` (its `fx` non-empty; Zombie Outbreak's peel is `outbreak()`, whose effects are the outbreak's; the heroes' builders always carry a move);
  - every pizza perk: `PERK_EFFECTS` keeps its perks' literal names (`as const satisfies … Effects`), `PERK_STATS` knows which perks have no stats (`none` is marked), and `EVERY_PERK_DECLARES` fails to compile, naming the perk, when one declares no trigger, rule or stat (the table-shaped perks count as declared: `TABLE_SHAPED`).
- **In `npm run check`**: `npm run golden` runs the effects audit headless (`F.effectsProblems()`, `problemsOf` in `src/devEffectsAudit.ts`) and fails on an item declaring nothing (a trigger whose action is empty counts as nothing), an item shown on neither STATS nor a card, a trigger skipping the off-switch (an unknown scope or reason, a Field or Own trigger on a topping or peel, or a reason on a trigger its scope holds anyway), or an adapter that throws. It prints the off-switch's tally: `14 field-wide or own triggers held by it, 46 outliving their pizzas (24 props, 12 tidyUp, 2 follows, 8 ownMoment), 14 rules read the pizza's own perk`.
- **Lint**: `effects/no-perk-names` and `effects/no-own-off-switch` (above), with their tests (91 cases in all).
- **Shown failing**: on a copy of the branch, removing Garden Veggie's rule gives `Type 'boolean' is not assignable to type '{ undeclared: "regen"; }'`; `effects: []` on Chili Flakes `Type '[]' is not assignable to type 'Effects'. Source has 0 element(s) but target requires 1.`; `ab('Soggy Socks', smack(0.3), [], …)` `Argument of type '[]' is not assignable to parameter of type 'readonly [Effect, ...Effect[]]'`. Forcing all three past the types (`as unknown as`), `npm run golden` fails: `3 effects audit problem(s): toppings: chili declares no effect; pizzas: veggie (regen) declares no effect; peels: foot:sock declares no effect`.

### Small items

- **Chili Flakes** reads its generated text at LV1 too ("Smacks burn feet: +6 dmg/s"): the override kept for the old text-reading bot is gone. Every topping still fits (`F.cardTextFit()` at desktop and phone size); 16 toppings keep a hand-written side.
- **Your Table's names**: a long name takes a second line, balanced, as the counter's Legendaries do (`.ptile .nm`), rather than being cut off. All 159 pizza names checked in a tile at desktop (1280×720) and phone (844×390) size: every one fits, 6 on two lines (Cosmic Crouton Supreme, Bone Marrow & Black Garlic…).
- **STATS**: Echo Slice's ECHOING tile takes the smaller size (a word in capitals runs wider than digits).
- **The null-`fill` console error**: not reproduced in 70 scripted back-to-back restarts (30 mixed and 40 with the step-3 aura lineup that once showed it; peels and tables varied, the auto-player on, restarting after 60 ms to 2.5 s). Its message (a 2-D context's `fill` read on null) points at a canvas whose context was lost; without a stack it's left open.

### How to add a new item (the Act 4+ Legendaries, and anything after)

1. **Declare everything it does** in one place: a pizza's on the pizza, with the `Pizza` builder (`src/data/pizzaDefs.ts`: its `stats`, `tips`, `table`, `effects` and `look`, its names typed; docs/pizza-plan.md, section 18; since core-4, "Pizzas declared like toppings" below); a topping's `effects` (and a proc topping's `look`) with its builder (`src/data/toppingDefs.ts`); a peel's ability with `Ability(name, effects, look)` (`src/game/abilities.ts`; since effects-procs, "Procs and peel abilities" below). It won't compile until it declares at least one effect. A pizza's card text is generated from it (or written in `text`, checked).
   - **Where**: a topping in its role's file, `src/content/toppings/<role>.ts`; a pizza in its role's, `src/content/pizzas/<role>.ts`, or a Legendary in its act's, `src/content/pizzas/legendaries/act<n>.ts` ("Items by role" below: the role is worked out from what it declares, and the golden check says if it's in the wrong file). Then its id goes at the end of the registry's order list: `TOPPING_ORDER` (`src/content/toppingData.ts`) or `PIZZA_ORDER` (`src/content/pizzaData.ts`).
2. **Pick the moment and who fires**: a timer `Effect.Every`, a meter ability `Effect.Charged(Meter.Press | Meter.Auto, …)`, a chance on a hit `Effect.OnSmack(Unit.Chance(n), …)` (`.Cap`), a kill `OnKill` (`.Delay` if its roll waits), a stomp `OnStomp`, a defence `Effect.Defend` (`Guard.Early` / `Guard.Wall`), a set-up `WaveStart` / `WaveOpen`, a tidy-up `WaveClose`, a prop `EachFrame`, a per-hit number `Effect.PerHit`; a rule the scene reads `Effect.Rule` (add the rule to `Rule` and `RULE_DEFS`). Its scope says who fires (`.Scope(Scope.X)`): `Table`, `Each`, `Sum`, `Target`, `Alive`, `Own`, `Field`.
3. **Say what it does with shared actions first**, as arguments after the trigger's own fields, each with its target: `Action.Damage(Hit.Legend(…), Target.X)` (a bare `Unit.Mult` is a plain hit), `Action.Area(Area.Field | Area.Column, …)` (its actions on `Target.Each`), `Action.Burn | Slow | Stun | Freeze | Stone`, `Tips`, `Heal`, `Meter`, `Crust`, `Knock`, `Later`; a peel's or a proc's also `Mark`, `Chain`, `Execute`, `Shield`, `Freshen`, `Throw`, `Move`; a one-off only for what's truly its own (`Custom`, its body in the kit). Its looks are the item's `look` (`Look.Burst(Colour.X)`, `Look.For(Action.X, …)`): effects never draw.
4. **Keep the off-switch**: never check stale, frozen or possessed in its body (the lint rule says so). A field-wide trigger is held while no pizza grants its perk; a prop that outlives its pizza declares `outlives: Outlives.Props` (or `TidyUp`, `OwnMoment`, `Follows`) and asks `grantsPerk(owner, fire.perk)` before it starts anything new. Find its pizzas through the firing (`fire.pizzas`, `fire.perk`), never by its name.
5. **Keep the order** when it shares a moment with others: triggers run in the order they're listed, and its random draws (gameplay: `Math.random` through `ctx.roll` or the kit; looks: `crand()`) land where they are.
6. **Check it**: `npm run check` (types, lint, golden, card text, the effects audit: it must show on STATS or its card); a `--lineup` sim of it plain and `--enhance`d; `?dev` play; its STATS tile and card text.

### Checks

- `npm run check` passes: no golden differences (1,202 builds), every topping's card text fits at desktop and phone size, the card-text audit is clean (201 generated, 16 with a hand-written side, 43 the scene's own), the effects audit is clean (260 toppings, 159 pizzas, 640 peels, 1,566 effects), 91 lint test cases.
- **Balance sim** (`nice npm run sim -- --heat mild,regular --runs 2 --waves 40 --shop auto --workers 2`) against a copy of main, on the finished code: identical, every field of every run (crusts 263, 259, 523, 547).
- **Seeded scenarios**, each against the same copy of main, every field compared:
  - step 3's 46 (the perk families, the Legendaries, the toppings, the peels, Infinite Oven): all identical, but one run of `top3` (below);
  - 16 new: the 23 pizzas (5 tables, plain and `--enhance`, Mild and Regular, the light bot), the peels' clocks and chances (timed abilities with Full Tank and Dried Oregano ×4, kill and smack abilities with Dried Oregano ×4, a timed ability with five procs), Zombie Outbreak and the Bulk (`peels7`), the fire lane and dance beat with the projectiles (`act1`, plain and enhanced): all identical but the zombie runs and one `act1` run (below).
- **Main doesn't always repeat itself.** Run twice on the same copy of main, three tables differ from themselves: `act1` (Mild seed 2, from wave 14), `top3` (Regular seed 1) and the zombie peels' runs in `peels7` (5 of 16: the outbreak builds its zombie art in the background). In each, this branch matches main's second run (`act1` 4/4, `top3` 4/4); the zombie runs differ from main's either run as much as main's runs do from each other, while every non-zombie run of `peels7` (the Bulk's 8 included) is identical. A repeatability leak in main for those tables, to look into; not this change. (Found and fixed after step 4: see "The balance sim repeats itself".)
- **Traced** (`--trace`, random draw by random draw and the field each step), where a scenario differed during the work: a mid-frame rebuild of the procs (a proc's kill set off a boss's loot, which works the stats out again) kept the old loop's timers apart, now kept by each group's own state; Ember Shade's split into glow and burn moved cosmetic draws a waiter's tray could feel, now one trigger again; the glows of Spinach & Feta and the Calzone keep their old places.
- **`?dev` play** (the auto-player at ×6): the timed (Neon Pulse 26 fires with Anchovy procs), kill (Ruby Rage), smack (Soggy Socks), active (Pirouette) abilities, Zombie Outbreak (8 zombies), the Bulk (his rage once a wave; the Endgame's portals), the 23 pizzas (thick crust, Grandma's guard, the marks, the bounces, Diavola's fire, shields), the fire lane (×20) and the dance break all fired; frozen, the Gorgon, the soot, the harpies and the coils started nothing and the Bifröst came down; possessed, the Gorgon gazed at no foot. No console errors.
- **Screenshots** of the shop (Your Table with Cosmic Crouton Supreme and Bone Marrow & Black Garlic) and STATS at desktop (1280×720) and phone (844×390) size: `F.contrast()` clean; `F.layout()` lists only the pizza tier tabs (by design).
- **Review**: an independent review of the diff. Fixed from it: a peel's stomp ability and stomp procs fire even when the stomper is already down (`TriggerOpts.evenIfDown`: Effect.OnStomp's own check skipped, as the scene always fired them); the procs' "run is on" check on a smack or a stomp comes as their turn comes, after the ability's (`emit`'s `procsWhileLive`); the field-wide off-switch looks at the pizzas granting the perk now, not the counts of the last recompute; stale comments. Noted, not changed: a resumed run saved with the old Peel Slam switch off has no ability, so the Bulk wouldn't hulk out in it (his rage is his ability now); the lint rules don't see a perk name in an `includes` list or a map lookup, nor `haunted` / `dead` reads; a perk whose stats are `(c) => []` passes the type rule (the audit catches it).

### What's left

- **The STATS tab's perk tiles** (`src/game/buildStats.ts`) are still written by hand and find their pizzas by perk name (75 places): the one place `effects/no-perk-names` doesn't cover. Each could read its perk's declarations (a rule's value, a trigger's numbers) the way the stat tiles read the ledger.
- **The projectile hits and the lane change** (meteor, comet, meatball, snowball, Volcano's lava bombs; Squid Ink's and the soot's relane) stay one-offs: their hits land when their flight's tween completes. A shared `Action.Fly(…, hit)` with the flight's time declared would change when they land within a frame, so it's a deliberate change for its own commit, sim before and after.
- **Card text for perks**: pizzas' `perkText` stays hand-written (`describe()` of the new kinds reads plainly).
- **The heroes' passives** (`src/game/heroMoves.ts`, `PASSIVES` by hero id) are their own system; only the Incredible Bulk's rage moved onto the bus.
- **The null-`fill` error**: open (above).

## The balance sim repeats itself (2026-11-28, branch sim-repeat)

Step 4 found three tables that main played differently when the same code ran twice on the same seeds: `act1` (Mild seed 2), `top3` (Regular seed 1) and 5 of the 16 `peels7` runs (the zombie peels). Step 2's fixes covered real time while a run plays; four more leaks reached a run through the page it starts on and the browser around it. Each is fixed where it starts, with no retries or tolerance anywhere.

### What leaked, and the fixes

- **The page's clocks started from the real ones** (`src/devSim.ts`, `GameClock`). The sim's fake `Date.now()` started at the real date, about 1.8e12 ms, where a double's last bit is 2.4e-4 ms: each step added to it rounded differently for every start. Phaser's tweens time themselves by `Date.now()`, so a tween a whole number of steps long finished on its last step or one later, depending on when the run began. Traced (`--trace`, Zombie Toes' table, Mild seed 2, wave 1): a damage number (250 + 650 ms, 54 steps) went back to `Fx`'s text pool a step late, so the next smack's number made a new Phaser `Text`, whose texture key (Phaser's `UUID`) draws 31 numbers from `Math.random`: every gameplay roll after it moved. Projectiles land when their flight's tween completes (act1's meteor, comet and snowball), so their hits could land a step apart. **Fix:** `performance.now()` starts at 10,000,000 ms (later than any page's own clock, so a stamp taken before the run reads as long ago in every run; each further run on a page with `--reuse` starts 1e9 ms later again), `Date.now()` at a fixed date (Monday 5 January 2026, noon UTC), and `new Date()` with no arguments reads the same fake clock (the hero goals' time of day and weekday, the night-run count), so nothing depends on when the sim was run.
- **The tabs shared the browser's storage** (`src/systems/save.ts`). The save is in `localStorage`, which every tab of the page shares: a sim page loaded whatever another tab had saved mid-run (in one traced table, a third of the pages started from another tab's save, with its peel on), and the title screen picks its pizzas and demo foot from the save and loads the equipped peel's smack sounds. **Fix:** under `?sim` (dev builds) the save lives in memory only: every sim page starts from a new player's save and writes nothing.
- **Sounds drew from the cosmetic generator** (`src/systems/audio.ts`, `src/systems/cosmeticRandom.ts`). A sound draws its pitch wobble and which take plays only when it plays, and whether it plays depends on real time: it may still be loading (a peel's smack falls back to the classic slap until its files are in) or be throttled. Cosmetic numbers reach play (a waiter's tray is flung from where his swaying arm holds it), so a sound that happened to be loaded moved play on. **Fix:** sounds draw from a generator of their own, `srand()`, seeded with the cosmetic one by `seedCosmetic`; nothing else uses it.
- **WebGL ran out part way through a table** (`src/main.ts`). With Phaser's `AUTO` renderer a sim page got WebGL only while the browser would give it a context: with two worker windows and a fresh page every run, contexts ran out, and later pages fell back to the canvas renderer (over four 8-run tables, 11 of the 32 pages had the canvas renderer, all among a table's later runs). Some looks are made only under WebGL: the zombie wipe's bands of light make three more tile sprites per leg, and a tile sprite's key draws 31 cosmetic numbers. Traced (`peels7`, Zombie Sneaker, Mild seed 1, 8.8 s in): at a zombie's turn one run made 4 tile sprites (124 draws) and the other 1 (31). **Fix:** under `?sim` (dev builds) Phaser draws with the canvas renderer. The sim shows nothing, and the canvas renderer is always there; the sim no longer plays WebGL-only looks (balance numbers as a canvas player's, which no gameplay depends on).

The other suspects came to nothing: idle-time art (step 2's warmer stays off; the title screen's random demo foot and pizzas still differ from page to page, but painting draws no random numbers, so art drawn before a run or in it plays the same); the 40 ms delayed proc rolls (`delay` runs on the scene's clock); Map and Set order (insertion order, the same every run); async loading during a run (only microtasks get a turn during a run, so nothing finishes loading mid-run: what counts is what was loaded before it). How they were found: `--trace` per wave, a full trace of every `Math.random` and `crand()` call of a run with its stack (a throwaway patch, not kept), and per-run notes of the page's state at the start (its textures, sounds, save and renderer) compared between two runs of the same seed.

Left as it is: creating a Phaser `Text` or `TileSprite` draws 31 numbers for its key. Under `cosmetic()` they come from `crand()`; elsewhere (`Fx`'s damage numbers and quips when its text pool is empty) they come out of the game's seeded sequence, so a look can still move gameplay rolls. It's deterministic now, but keys that draw nothing would shift every seeded run once, so it's for a deliberate change.

### The sim's own tools

- `scripts/sim/run.mjs --check` plays every seed twice (the second runs after the first pass, in reverse order, so a seed's repeat comes at another moment, usually on the other tab), compares every field of every run but the real time it took, lists each difference (fields, first wave), and exits 1 on any difference, error or stall. It used to compare the outcome, the wave and the coins.
- **`npm run sim:repeat`** (`scripts/sim/repeat.mjs`): the repeatability check. A small fixed set, each with `--check` at 2 workers: the default table to wave 6 (Mild, Regular), act1's projectiles to wave 15 (Mild seed 2), Zombie Sneaker to wave 6 (Mild, Regular), top3's toppings to wave 15 (Regular seed 1). About 2 minutes; exit 1 on any difference. Options after `--` go to every run (`--cache-dir`, `--workers`). Run it (`nice npm run sim:repeat`) after touching the sim, the clock, the renderer, the save or anything else a page does before or around a run.
- Each sim's output folder is `.sim/<date-time>-<pid>`: two sims started in the same second shared one and wrote over each other's results.

### What changes in the results

Every seeded run changes once, deliberately: sounds no longer draw from the cosmetic sequence, the clocks start at other numbers, and WebGL-only looks are gone from the sim, so the cosmetic numbers (which reach play) and the tweens' rounding land differently from the first waves. A new seed, in effect, not a balance change. On the three tables checked, every run still reaches wave 16 and crusts move by a few percent either way (act1 88/99/186/188 → 96/93/189/190; top3 90/90/194/176 → 93/94/196/191; peels7's 16 runs, e.g. Zombie Toes Mild 93/94 → 96/97). Numbers quoted earlier in this doc (step 4's crusts 263, 259, 523, 547 and so on) are from before this change.

### Checks

- **The three tables that differed on main**, each run twice on the finished code (2 workers, a fresh browser each time), every field compared: `act1` 4/4, `top3` 4/4, `peels7` 16/16 identical. (On main, run twice: 3/4, 3/4 and 11/16, and the zombie peels differed in 4 of 4 of their runs in a later pair.)
- **`npm run sim:repeat`** passes: all 4 sets identical, every field (6 seeds, 12 runs, about 2 minutes at 2 workers).
- **`npm run check`** passes: no golden differences (the golden check's page is a `?sim` page too: canvas renderer, in-memory save), card text fits, the effects audit is clean.
- **Review:** an independent review of the diff, no bugs that change a run. Fixed from it: `--check` pairs a seed's runs by their job (an errored run's options aren't filled in like a played one's) and lists fields from both runs; with `--reuse` each run on a page starts its clock past the last one's stamps; the date is a fixed UTC moment (the tweens round alike on any machine); the `?sim` save and renderer switches are dev-build only.
- **Deferred:** the full proof (step 3's 46 scenarios, step 4's 16 and the default command, three times each, plus `--workers 1` against `--workers 2`) was started and stopped by Tron's call: a much faster renderless sim is planned, and the full repeat proof will be run on that core sim. The first pass got through 42 of the 63 scenarios (the perk families, the Legendaries, the toppings, `peels1`), all without errors or stalls; they weren't run a second time.

## Pizzas declared like toppings (2026-11-29, branch core-4)

Pizzas are declared the way toppings are (Tron: "yes to all of that and any enums or cleanup you think are worthwhile for the pizza definitions"). A refactor: the golden check shows no differences, and 32 seeded parity tables (74 runs, every pizza family, the Legendaries L1–L18 plain and enhanced, the zombie, hero and god peels) are identical to origin/main, every field. Card text changes wording in 25 rows (below).

### Typed names

- **`src/data/pizzaNames.ts`** (a leaf module): `PizzaId` (168: `PizzaId.Margherita`, the key the pizza's name, the string its saved id), `PizzaPerk` (168, a const object beside the type of the same name: `PizzaPerk.Damage`), `Shape`, `Base`, `Route` (`as const`), and `Crust('#d9963f')`, a checked colour (`'#rrggbb'`, branded `CrustColour`; 145 different crusts in 168 pizzas, so no palette: the colours stay as data). The milestones' prizes (`src/data/meta.ts`), the Pizzeria gates (`legendary.ts`'s `switch (p.route)`), the save's starters, the dev tools' default tables and every route, shape and base check in the game read them.
- **`src/data/toppingArt.ts`**: `ToppingArt`, every topping picture the art can draw (324: the built-in pieces, the extras, the ones across the pie, and the 280 `src/content/art/toppings-*.ts` register). `Topping` is `ToppingArt`: the `(string & {})` hole is closed, and `registerTopping` (and each art file's `piece()`) takes a `ToppingArt`, so a picture can't be registered under another name. `toppingArtProblems()` (`src/art/pizzaArt.ts`, in `npm run golden`) fails on a name nothing draws.
- **Lint**: `effects/typed-pizza-names` (`tools/eslint/pizzas.js`): in a `Pizza({…})` no hand-typed `id`, `perk`, `shape`, `base`, `route`, `crust` or topping (fixable but the id), no pizza written as a bare object literal, a milestone's `pizza` a `PizzaId`, and anywhere no `x.route === 'rare'`, `case 'pizzeria':`, `p.shape !== 'square'`, `p.base === 'choc'` or `?? 'special'` (a shape or base only on a pizza's spelling: `p`, `pz`, `q`, `pizza`, `type`, `x.type`; heads and backdrops have shapes too). 10 test cases (183 in all). Its names (Shape, Base, Route, the perks and pictures) are read from `src/data/pizzaNames.ts` and `src/data/toppingArt.ts` themselves (Node loads them with their types stripped), so the rule can't drift from them; a perk or picture that isn't one is reported with no fix (a typo). It fixed 65 checks across 11 files.

### One builder, effects on the pizza

`Pizza({ id, name, perk, shape, base, cheese, toppings, crust, cost, route, rarity, act?, finish?, stats?, tips?, table?, effects?, text? })` (`src/data/pizzaDefs.ts`), in `src/data/pizzas.ts` and every `src/content/pizzas/*.ts` (since items-by-role: by role in `src/content/pizzas/`, the Legendaries in `src/content/pizzas/legendaries/`, and `src/data/pizzas.ts` is gone: below). A pizza declares its perk's effects beside it:
- `stats: (c) => [...]` its numbers at the table's strength (35 pizzas; was `PERK_STATS`), `tips` (Pepperoni 20%, The Golden Pie 15%; was `PERK_TIPS`), `table: (c) => [...]` a number worked out from the whole table (Napoli DOC, Peel Collector, Combo Champ, Speed Slice, Golden Anniversary; were inline in `PizzaPerkKit.modifiers`), `effects` its triggers and rules (135 pizzas; was `PERK_EFFECTS`). The Forge's, the Saga's, Kraken's Hoard's and Kitchen Sink's numbers per pizza stay in `PizzaPerkKit.modifiers` (they read each pizza's own count); their triggers are on their pizzas.
- **The guard stays**: the builder's type needs at least one of `stats`, `table`, `tips` or `effects` (`EVERY_PERK_DECLARES` is gone: the builder is the check), and the effects audit covers every pizza (`declaredEffects(p)`).
- **Derived indexes, never written by hand**: `PERK_STATS`, `PERK_TIPS`, `PERK_TABLE` (`src/game/perkStats.ts`) and `PERK_EFFECTS` (`src/game/perkEffects.ts`) are built from the pizzas. Each stat's changes fold in the pizzas' order, which for every stat more than one perk changes is the order they were applied in (Damage: Margherita, Blue Plate; crit chance: BBQ Chicken, Stargazer; crit damage: Unicorn Dream, Stargazer), to the last bit. The tips are one sum, as before.
- **The moment order** (`src/data/perkOrder.ts`, `TRIGGER_ORDER`): which trigger runs first when several share a moment (the seeded draws come in it, the first defence wins, the per-hit numbers fold in it). Each line is a pizza's next trigger of a kind (`[PizzaPerk.Meteor, TriggerKind.Every]`), with the old sections' comments. Every trigger has its line (a new pizza's go where they belong on their moments): one without still runs, after the listed ones, but `pizzaOrderProblems()` (golden) fails on it, and on a line naming no trigger. Checked: the derived list is the old one, trigger for trigger (164 triggers, 43 rules). The indexes are built the first time they're asked for (`perkEffects()`, and the rules' index in `perkRules.ts`), after every pizza module has loaded.
- **The names the declarations share** moved to `src/data/perkVocab.ts` (a leaf beside `src/effects`): `Custom`, `Look`, `Factor`, `Flag`, `C`/`S`/`By`/`F`, the conditions (`InPlay`, `Movable`, `Catchable`…) and the Legendaries' numbers (`ACT4`–`ACT6`). `src/game/perkEffects.ts` re-exports them.

### Card text generated (`src/game/pizzaText.ts`)

`pizzaCardText(p)` gives the plain and the enhanced line; `p.perkText` and `enhancedText(perk)` read it (`ENHANCED_PERK` is gone), so the table label, the shop's tiles and counter, the Pizzapedia, the Pizzeria, STATS and the toasts all show it. Generated from: stats, tips and table numbers through their stat's words (with the run's words for the meter: `RUN_WORDS`, moved to `slamMode.ts`); rules through new `card` words on each rule (`RULE_DEFS[rule].card(a, b, k)`: "Regrows a slice every 20s", null for a rule with nothing to say, absent where its pizza writes its own); per-hit numbers as "+15% damage to fast feet", the table's rates as "Wave events 25% more likely", a golden foot's tips as "Golden feet pay double tips"; the enhanced line at strength 1.5 or the rules' enhanced values (`Enh`). Numbers of 10 or more are whole on the card, smaller ones keep a decimal.

**57 pizzas read generated text, 111 keep a hand-written text** (`text: { plain, enhanced, scene }`, a string or a function of the generated line), and why:
- reads better by hand (the generated line said it worse): 12 (hawaiian, calzone, detroit, nduja, hothoney, stromboli, nyslice, fig, okonomiyaki, anniversary, comboking, speedslice)
- a rule the scene runs with words its pizza writes (slices, seasons, the borrowers, the slam): 8 (diavola, meat, puttanesca, stagioni, lahmacun, cajun, birthday, echoslice)
- a showpiece Legendary (its one-offs run in the kit): 18 (cosmiccrouton, roarroast, blackolivehole, pigeoncatch, secondrise, cathedralcrust, queensglide, brainfreeze, krakenshoard, hammyha, witchinghour, yetiigloo, nonnasmasterpiece, silverservice, firstbake, bigtoppie, sandcastlecitadel, tidaltiki)
- a trigger the generator has no words for yet (its shared actions read as "On a stomp: …"): 23 (pugliese, hammushroom, romana, garlicbread, sloppyjoe, pomodori, veggiesupreme, honeychicken, saffronlobster, caviar, salmon, duck, victorylap, thousand, perfectpie, infernocalzone, mooncheese, dragonfruit, fantasma, pinata, lodgefondue, oldtowntarte, discodiner)
- a one-off the kit runs (Custom): its numbers are the kit's: 47 (chickenpesto, bolognese, bufala, chorizo, burrata, oyster, century, untouchable, ragnarok, olympian, arcobaleno, mysterymeat, tikka, meteorite, volcano, haunted, pirate, nonnasecret, seasidefritto, rinkpretzel, raclette, kitchensink, granite, squidinknero, snowballpie, creampie, sandcastlesundae, trexribs, steambun, chimneysoot, cometcalzone, phantomwaltz, colossusforge, gorgonsgaze, threeheaded, labyrinthlasagne, embershade, sirenssong, harpyfeather, goldenfleece, charybdisswirl, fenrirshowl, rainbowbridge, skaldssaga, frostbite, surtrsember, serpentscoil)
- words that follow the run (the peel's slam, the wave number): 1 (tunasweetcorn)
- a growing value (worked out from the run): 2 (napolidoc, peelcollector)

**Checked** (`pizzaTextAudit`, in `npm run golden`): every number in a hand-written text must be one the pizza declares on that side (each number in its effects' data, a plain-or-enhanced value read for that side; as it is or as a percentage, and on the enhanced side also at the enhanced strength; rounded as the card rounds) or one it lists in `scene` (a Legendary's from its act's table: `scene: [ACT5.glide]`, read the same ways; an older one-off's from the kit, as plain numbers); a pizza with no hand-written side whose declarations can't all be said fails, and so does an empty text. Texts are read as outside a run (Tuna & Sweetcorn's wave numbers aren't checked). **Fit** (`F.pizzaTextFit()`, in `npm run golden` at desktop 1280×720 and phone 844×390): every pizza's plain and enhanced text, with every peel's meter wording, in the shop's table tile (3 lines) and counter row (as many as it's clamped to); the table label scales itself to fit, and the Pizzapedia's and Pizzeria's tiles were checked by hand (none clipped, 168 tiles, both sizes).

**Card text before and after**: every pizza, plain and enhanced, was compared in a table made for this change (outside a run, with the Peel Slam). 25 rows changed, all generated: shorter or the same in tone ("+6% critical smack chance" → "+6% crit chance", "+35% smack knockback" → "+35% knockback", "+1 free upgrade reroll each wave" → "+1 free reroll in every shop", "+20% smack area" → "+20% smack reach", "Pizza counter prices -15%" → "Counter pizzas cost 15% less", "Pepperoni: +20% tips from feet" → "+20% tips"); more precise ("+8% chance to stun feet" → "+8% chance smacks stun feet for 1.2s"; Napoletana's enhanced 8% → 7.5%, Blue Plate's 8% → 7.5%, Stargazer's 5% → 4.5%: what they really give); two corrected (Porcini's enhanced "three times as likely" → "150% more likely", Gold Leaf Margherita's enhanced "triple tips" → "×2.5 tips": +150% is ×2.5); and a few one word longer ("Every pizza regrows +1 slice after each wave", "Rarer cards and more golden feet, +15% tips": both fit). Quattro Stagioni's seasons read their pizzas' text (its tips season now "+20% tips").

### What's left

- **More generated text**: 23 pizzas whose triggers are shared actions (a stomp's slow, a kill's tips, a wave's heal) and 2 growing values could read generated with words for those triggers' shapes ("Stompers are slowed 40% for 3s"); 47 one-offs need the kit's numbers declared first (stage 4's next parts: their numbers onto the pizza, as the Legendaries' are in `ACTn`).
- **The STATS tab's perk tiles** (`buildStats.ts`) still find their pizzas by perk name (as before).

## Items by role (2026-11-29, branch items-by-role)

Toppings and pizzas are filed by **what they are**, not by the batch they came in (Tron's decision). A move: no number, card text, price, deal order or seeded run changes.

### The layout

- **Toppings**, `src/content/toppings/`, one file per role, each `export const toppings: Upgrade[]`: `damage.ts` (36), `auto.ts` (69), `control.ts` (21), `economy.ts` (17), `sustain.ts` (25), `peel.ts` (7), and the real families `shop.ts` (25), `events.ts` (16), `tradeoffs.ts` (44). 260 in all. They were `src/data/upgrades.ts`'s first 34 and `toppingsMore.ts`, `toppingsTradeoff.ts`, `toppingsEvents.ts`, `toppingsMixed2.ts`, `toppingsShop.ts`, `toppingsWild.ts`.
- **Ordinary pizzas**, `src/content/pizzas/`, by the same roles, each `export const pizzas: PizzaType[]`: `damage.ts` (36), `auto.ts` (14), `control.ts` (30), `economy.ts` (22), `sustain.ts` (29), `peel.ts` (3), `shop.ts` (7), `events.ts` (3), and `borrowers.ts` (6: Echo Slice, Arcobaleno, Mystery Meat, Kitchen Sink, Quattro Stagioni and Napoletana, whose perk is other pizzas'; Quattro Stagioni's `SEASONS` live beside it). No pizza has a downside, so there's no trade-offs file. They were `src/data/pizzas.ts`'s 28 and `src/content/pizzas/new.ts`, `p3.ts` … `p7.ts`.
- **Legendary pizzas**, by act: `src/content/pizzas/legendaries/act1.ts` … `act10.ts` (3 each for Acts 1–6, the old `p8.ts` … `p13.ts`, moved whole; Acts 7–10 empty, for their batches).
- **The registries**, the one place a new item is listed: `src/content/toppingData.ts` (`TOPPING_ORDER`, `UPGRADES`, `UPGRADE_BY_ID`, `declaring`, `ADDS_PIZZA`) and `src/content/pizzaData.ts` (`PIZZA_ORDER`, `PIZZAS`, `PIZZA_BY_ID`, `PIZZA_BY_PERK`, `enhancedText`). Each collects its folder's files (`import.meta.glob`; the pizzas still traced for the prebuild, `traceData`) and puts them in its order list's order (`inOrder`, `src/data/itemOrder.ts`): the game's order, which the shop deals, the Pizzeria's lists, seeded runs and the golden builds depend on, so it never follows the files. A list that misses an item, names one twice or names one no file declares throws as the game loads. A new item goes at the end of its list.
- **Types and helpers** stay out of the content: `src/data/upgrades.ts` keeps the topping type (`Upgrade`), the run's `Stats`, `upgradePrice` and the helpers (`kindOf`, `procOf`, `onPickOf`, `liftedMax`, `hasDeal`, `hasTrick`, `isAutoTopping`); the builders are in `src/data/toppingDefs.ts`. The pizza types (`PizzaDef`, `PizzaType`), `declaredEffects` and the builder are in `src/data/pizzaDefs.ts`, the names in `src/data/pizzaNames.ts`; `src/data/pizzas.ts` is gone. No compatibility shims were left.

### The role, from what an item declares (`src/data/itemRoles.ts`)

- **A stat** files under its STATS section (`STAT_DEFS[k].section`: Damage, Automatic attacks, Crowd control, Economy, Sustain, Peel and super), or its family when it bends the shop (discounts, cards, rerolls, the counter, the Golden Menu, free toppings) or the wave events (event chance and count, drops, flyers, chests, mimics, shinies, hero sightings): `STAT_FAMILY`.
- **A scene trick, a pizza rule, a per-hit number, a moment-of-picking** each have a role (`TRICK_ROLE`, `RULE_ROLE`, `HIT_ROLE`, `ONPICK_ROLE`: a `Record`, so a new one doesn't compile without its role); null for one that says nothing of what the item is (a pizza lighting up, a consumable's Arm, whose trick decides).
- **A proc or a trigger** by what it does: a hit, a burn, a chain or a throw is an automatic attack; a slow, stun, freeze, mark or shove crowd control; tips and crusts economy; a reroll the shop; a heal or shield sustain; meter the peel. A stomp defence (`Defend`, `Soften`) is sustain. **A one-off** (`Custom`) has its role in `CUSTOM_ROLE` when it's what an ordinary pizza does (its props' ticks and tidy-ups have none; the Legendaries file by act, so theirs need none).
- **The item's role**: of its upside effects' roles (a stat changed the worse way is its catch, not its role), in the order it declares them, a family wins (shop, events, borrowers); then a topping whose card has a downside is a trade-off; otherwise the first.

### Placements a player might look for elsewhere (decided as noted)

- **Several roles**: the first upside decides. Rolling Pin (damage, knockback), Herb Shaker (crit, stun), Magnet Peel (reach, knockback) are damage; Spice Rack (burn, crit, stun) automatic; Golden God (tips, golden feet, damage) economy; Blue Plate and Stargazer pizzas damage.
- **Procs that hit and control** (Sauce Splash, Stink Bomb, Sauce Flood, Tremor, Gravity Bomb, Tornado, Total Eclipse, Singularity, Frost Giant, Black Hole, Spiked Plates, Gold Rain) are automatic attacks: they hit on their own. Napkin Ninja and Tied Laces are too (their tricks are `auto`, as STATS shows them).
- **Burning stompers** (Hot Plates, Sizzle Plate, and Diavola's rule) are sustain, where STATS shows Stompers burn.
- **Trade-offs whose catch is the events** (Earplugs, Do Not Disturb, Tunnel Vision, Vow of Focus) are trade-offs: their upside is power, not events. **Shop trade-offs** (Discount Bin, Rush Order, Premium Menu, Exclusive Menu) are the shop's: their upside is the shop.
- **The shop's** also: the four Picks (a free topping), Second Opinion (`reroll`, free rerolls; it was with the first toppings), Buy One Get One; pizzas Capricciosa (rerolls), Kebab (counter), Mac & Cheese (one-use cards), Birthday Cake (free topping), Royal Wedding (Golden Menu), Duck à l'Orange (a free reroll every 10 kills), Pizza al Taglio (its refund).
- **Peel**: the meter toppings, Full Tank, Oven Mitts (the peel can't be stunned), Dough Spinner, Peel Roulette; pizzas Choco-Berry, S'mores, Garlic Bread.
- **Economy rather than the shop**: Infinite Oven (topping levels, an Economy stat), Lucky Pepperoni (luck: rarer cards and golden feet), Combo King and the combo toppings (Economy stats), Pirate's Treasure (its chest of tips).
- **Crowd control rather than automatic**: Ragnarök Roast (stompers frozen, then burned), Tikka Time Machine, Siren's Song, Charybdis Swirl (a whirlpool's stun).
- **New**: a `peel` role for toppings and pizzas (the STATS tab's sixth section), and `borrowers` for pizzas.

### The check

`F.itemRoles()` (`src/devItemRoles.ts`), run by `npm run golden` (and so `npm run check`): every file in `src/content/toppings/` and `src/content/pizzas/` (`import.meta.glob`) is a role's (or `legendaries/act1`…`act10`), every item in it has that role (a Legendary: that act), every item's role can be worked out, and the files hold as many items as the order lists. Its own 13 tests run with it: fixtures with known roles (a plain stat, a trade-off, a shop trade-off, an event topping, a sustain stat, a proc that hits and slows, a stun proc, a rule, a borrower, a Legendary, a Legendary with no act) and two placements it must catch, through the check's own file rules (a topping in another role's file, one whose role can't be worked out, a topping file that isn't a role's and a `borrowers.ts` for toppings; a Legendary with no act, `legendaries/act0` and `act11`, and a `tradeoffs.ts` for pizzas). A role file that exports no list fails as the game loads, naming the file. A failure names the item, its file and the file it belongs in.

### Checks

- **`npm run check`** passes: types, the lint rules' 183 tests, the lint, the golden check (no differences, 1,238 builds; the item roles check clean).
- **Order, every field**: every topping and pizza (every field, its functions' source, its card text at every level it reaches, its price at waves 1, 10, 30 and 45 new and at LV2, its kind and automatic flag; every pizza's plain and enhanced text, stats at strength 1 and 1.5, table numbers), the registries' order, `UPGRADE_BY_ID`, `ADDS_PIZZA`, `PIZZA_BY_ID`, `PIZZA_BY_PERK` and the perk indexes, dumped through Vite's module loader on origin/main and on this branch: identical (only Vite's import counters in the functions' source differ).
- **Parity sims** (`--heat mild,regular --runs 2 --waves 15 --workers 2`, under `nice`), played on origin/main (f3ad141) and on this branch, every field of every run compared: the default table (the starter shop bot) and a shop-heavy one (`--shop auto`, so the deal order is covered): **identical, all 8 runs** (only the wall-clock `realMs` differs).
- **`npm run sim:repeat`** passes: all 4 sets identical, every field.
- **`?dev` boot** (own Vite on 5651 with its own cache, one headless Chrome on 9651): the Pizzeria (pizzas, toppings and upgrades tabs), the Pizzapedia (168 pizzas) and a wave-12 shop open with no console errors.

## Procs and peel abilities (2026-11-29, branch effects-procs)

The peels' abilities (649, 426 written in `src/game/abilities.ts`, the rest the zombified copies, the heroes, gods and variants in `src/content/peels/`), the toppings' procs (68) and the pizzas' triggers now speak one vocabulary: a trigger, its typed actions, chains for its options, and a look on the item. The old shorthand (`ab`, `pr`, `plus`, `TRIG`, `P`, the one-letter builders, `Effect.Proc`, `ProcTopping`, `Action.Ability`, `Action.Show`, `Action.Seq`, `Action.Apply`, `Status.*`, perkVocab's `C`/`S`/`F`/`By`) is gone, and a lint rule keeps it gone. A refactor: the golden check shows no differences and every seeded parity run is identical; the text changes are listed below. The earlier sections of this doc describe the vocabulary as it was when they were written (`Action.Show`, `Seq`, `Apply`, `Ability`, `Effect.Proc`, `ProcTopping`, `Effect.OnSlam`, options objects on triggers): this section is the current one.

### The vocabulary

**Triggers** (`src/effects/*.ts`, under `Effect.`). Each is its moment and its moment's own fields, an optional chance, then one or more actions (a trigger with none doesn't compile):

| Trigger | Its own fields | Its moment's target |
|---|---|---|
| `Effect.Every(Unit.Seconds(6), …)` | how often | `Target.Picked` (with `.At`) |
| `Effect.Charged(Meter.Press \| Meter.Auto, …)` | how it goes off (a meter ability) | none |
| `Effect.OnKill(Unit.Chance(20)?, …)`, `OnSmack`, `OnCrit`, `OnSwing` | a chance | `Target.Killed()`, `Target.Smacked()` |
| `Effect.OnStomp(…)`, `Effect.Defend(Guard.Early, Unit.Chance(25)?, …)`, `Effect.Soften(…)` | a guard, a chance | `Target.Stomper()` |
| `Effect.Aura(…)` (an `Action.Otherwise(…)` among them runs on the frames it doesn't hold) | | `Target.InAura` |
| `Effect.WaveStart`, `WaveClear`, `WaveOpen`, `WaveClose`, `FrameStart`, `EachFrame`, `OnPlaced`, `OnEnhanced`, `OnDestroyed`, `OnLost`, `Effect.OnLosses(Unit.Count(3), …)` | | none |

`Effect.PeelClock` is the peel's charged clock: the peel's adapter (`src/game/peelEffects.ts`) runs a peel's timed ability on it; nothing declares one by hand. `Effect.OnSlam` is gone: a meter ability is `Effect.Charged`.

**Modifiers** are chains, and only ever modify (what a trigger does is its arguments): `.Scope(Scope.X)`, `.Only(Cond.X)` (an event trigger's `when`, Every's `fireIf`), `.Cap(Unit.Chance(n))`, `.Nth(n, flag)`, `.OncePerWave(flag)`, `.Delay(Unit.Seconds(n))`, `.Outlives(Outlives.X)`, `.EvenIfDown`; Every's `.At(Pick.Front(…))`, `.Reset(Reset.Run)`, `.TicksWhile(Cond.X)`; Charged's `.Speed(Unit.Mult(1.1))` (the meter's speed). Actions have theirs: Damage's `.Knock(Unit.Amount(n))` and `.Push(…)`, Slow's `.Stack(SlowStack.X)` and `.Fixed`, Throw's `.Knock`, `.Blinds(Unit.Seconds(n))`, `.Ties(Unit.Seconds(n))`. The flags of `.Nth` and `.OncePerWave` stay strings: they're the counters' names in a pizza's saved flags. Nothing is named a lowercase `then`.

**Actions** (`src/effects/actions.ts`, under `Action.`), every part typed and every number in its unit:

| On feet | On pizzas | The run | Shapes |
|---|---|---|---|
| `Damage(Unit.Mult(2) \| Hit.Legend(…), at)`, `Burn(Unit.Mult(1) \| Dps.X, Unit.Seconds(3), at)`, `Slow(Unit.Percent(30), Unit.Seconds(2), at)`, `Stun(Unit.Seconds(1), at)`, `Freeze`, `Stone`, `Knock(Unit.Amount(900), at)`, `Mark(Unit.Mult(1.5), Unit.Seconds(4), at)`, `Chain(Unit.Mult(1.2), Unit.Count(3), at)`, `Execute(Unit.Percent(30), at)`, `Throw(Prop.X, Flight.Y, Unit.Mult(1.5) \| Hit.None, at, …riders)` | `Heal(Unit.Count(1), to)`, `Shield`, `Freshen` | `Tips(Unit.Amount(15) \| Pay.X, At.Y?)`, `Reroll()`, `Meter(Unit.Percent(5))`, `Crust(Unit.Count(1))`, `Summon(Ally.X)`, `Move(Move.X)` (a hero's or god's hand-built move), `Custom(Custom.X)`, `Announce()` | `Area(Area.Field \| Column, …)`, `Later(Unit.Seconds(n), …)`, `Otherwise(…)` |

**Targets** (`src/effects/targets.ts`, under `Target.`): `All`, `NearPeel(Unit.Px(r))`, `Random(Unit.Count(n))`, `Front(n)`, `Toughest(n)`, `NearPizzas(r)`, `Blast(n, r)`, `BlastFront`, `BlastToughest`; the moment's own foot (and, with a radius, the feet around it): `Killed(r?)`, `Smacked(r?)`, `Stomper(r?)`, `Picked`, `InAura`, `Each` (inside an Area), `Struck` (a Throw's riders, and the kits' `strike()`); pizzas: `WeakestPizza`, `EveryPizza`, `Neighbours`, `StalestPizza`. The moment is a type only (`FootTarget<'killed'>`, carried by the action as `Act<'killed'>`): each trigger kind accepts only its own, so `Target.Killed` in an OnSmack, `Target.Stomper` in an Every, `Target.Each` outside an Area don't compile. `src/effects/typeChecks.ts` holds the cases that must fail (each a `@ts-expect-error`, so `tsc` in `npm run check` fails if one starts compiling).

**Props and flights** (`src/effects/props.ts`): `Prop.Anchovy`… (41, the art's keys underneath), and how it flies, with the flight's own numbers: `Flight.Straight`, `Lob`, `Pierce`, `Split`, `Beam`, `Flight.Bounce(…later hits)`, `Ricochet(…)`, `Boomerang(…)`, `Explode(Unit.Px(r), Unit.Mult(splash)?)`, `Roll(Unit.Px(half))`, `Stick(Unit.Seconds(n))`. They're gameplay (where and when the hits land), so they're the action's.

**Looks** (`src/effects/looks.ts`, under `Look.` with the kit's named looks from `src/data/perkVocab.ts`). Looks are never inside actions or effects:
- each action kind has its default look in the view (a hit's flash in the item's colour, stun stars, freeze ice, burn flames, a mark's reticle, chain lightning, a shield's glow: `src/game/abilityFx.ts` and the scene's PeelFx);
- the item's `look:` is its theme: `Look.Burst(Colour.Red)` (or `Frost`, `Fire`, `Zap`, `Rain`, `Heal`, `Gold`, `Ink`, `Wind`, `Slam`) sets the colour and the style its actions' looks pick up (and a meter ability's big moment);
- `Look.For(Action.X, look)` gives one kind of action its own: a style (`Look.For(Action.Burn, Look.Fire(Colour.Orange))`) or, on a pizza, the kit's named look it plays after the action runs (`Look.For(Action.Slow, Look.Sticky)`; an area's plays as it opens). `Look.All(…)` puts several together.

**Colours** (`src/effects/colours.ts`): a named palette, `Colour.Gold`, `Colour.Red`… (96: every colour the abilities and procs used). A hex colour in a look is a lint error.

**Words** (`src/effects/actionWords.ts`): every trigger and action kind's `describe(e, words)`, in three registers: `'card'` (a topping's shop card: "Every 6s: hit 2 random feet for 1.5×, then burn them (1×/s, 3s)."), `'full'` (the Peel Locker and STATS: "Every 5s: hit every foot for 2.5× smack damage, then slow every foot by 30% for 2s.") and `'pizza'` (a pizza card's). A meter ability's lead keeps `{slam}`, filled with the player's key or button.

### Writing a peel ability

```ts
// src/game/abilities.ts, in ABILITIES under its peel's key
'foot:quack': Ability(
  'Duck and Cover',
  [
    Effect.OnStomp(Action.Shield(Unit.Count(1), Target.WeakestPizza)),
    Effect.Every(
      Unit.Seconds(6),
      Action.Throw(Prop.Duck, Flight.Lob, Unit.Mult(1), Target.Random(Unit.Count(1)), Action.Stun(Unit.Seconds(1), Target.Struck)),
    ),
  ],
  Look.Heal(Colour.Gold),
),
```

- **Its first effect is its ability**: `Effect.Charged(Meter.Press, …)` (pressed when the meter is full; `.Speed(Unit.Mult(1.1))` for a faster meter) or `Meter.Auto` (goes off by itself), `Effect.Every`, `OnSmack` / `OnKill` with a chance, `OnStomp`, `WaveStart`, or always-on `Effect.Stat` lines (the stats it starts with). **What comes after is its passive part** (a throwing peel's throw, a hero's passive), run like a topping's proc, after the toppings' procs; stats there are always on too. At most one passive trigger.
- **How the peel's bus runs it** is the adapter's (`src/game/peelEffects.ts`), as the game always did: a timed ability on the peel's charged clock (`Effect.PeelClock`, fed by time, the meter's top-ups, events, the head start and Pizza Slots), a kill's rolled at the kill and played 40 ms later, a wave's 0.6 s in, a stomp's even when the stomper is down; its chances at its meter boosts' strength.
- **A hero's or a god's signature**: `Signature(name, Move.X, Unit.Mult(speed), look, words, …passive)` (`.Text`: its words by hand, the move's numbers being the move's own); a hero with no button `NoButton(name, Move.X, look, words)` (Effect.OnLosses: once a wave, at the third slice lost). Zombie Outbreak's own peel is `Outbreak(name, look)`; every zombifiable foot's zombified copy is built from its foot's ability.
- **Its words** come from its effects (`'full'`); `.Text('…{slam}…')` writes them by hand (heroes, gods, one foot).
- **Read by the game** from the declaration (`Ability()` reads it once): `kind` (`active`, `auto`, `every`, `smack`, `kill`, `stomp`, `wave`, `always`), `acts`, `seconds`, `chance`, `also`, `stats`, `charge`, `color`, `vfx`, `custom` (its ability is a Move), `losses`.

### Writing a proc topping

A proc topping is a `Topping` whose effects are triggers, with a look:

```ts
Topping({
  id: 'fireball', name: 'Fireball', icon: '🔥',
  rarity: Rarity.Rare,
  maxLevel: 4,
  effects: [
    Effect.Every(
      Unit.Seconds(5),
      Action.Damage(Unit.Mult(1.5), Target.Blast(Unit.Count(1), Unit.Px(180))),
      Action.Burn(Unit.Mult(0.8), Unit.Seconds(3), Target.Blast(Unit.Count(1), Unit.Px(180))),
    ),
  ],
  look: Look.Fire(Colour.Red),
}),
```

- Its triggers: `Effect.Every`, `OnSmack` / `OnKill` with a chance, `OnStomp`, `WaveStart` (`procOf(u)` finds them). The peel's bus runs them as procs (a timer that looks at the field once a frame, a kill's roll 40 ms after the kill, a wave's 0.7 s in, a stomp's even when the stomper is down), after the peel's own ability, in the order the toppings were bought.
- **Its levels**: each level past the first grows it by the one rule, written once by trigger and action kind (`src/effects/procLevel.ts`): a chance ×(1 + 25% a level), at most 90%; a timer ÷(1 + 20% a level); a hit, burn, chain or throw (its later hits and splash too) ×(1 + 50% a level), a mark's extra the same; a slow ×(1 + 20% a level), at most 80%; a stun or freeze ×(1 + 25% a level); tips ×(1 + 50% a level), rounded as the cards show them. No proc needs a rule of its own, so none declares one.
- **Its card** reads its triggers in a card's words at that level (`procLine`, `src/game/cardText.ts`); four keep a written first level (Meatball Bounce, Pizza Cutter, Calzone Cannon, Rolling Cutter), checked as before.

### A pizza's triggers

The same form (docs/pizza-plan.md, section 18): `Effect.OnStomp(Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Stomper())).Scope(Scope.Target).Only(Cond.Slowable)`, its look on the pizza (`look: Look.For(Action.Slow, Look.Sticky)`). The perks' runner (`runAction`) works on the moment's own foot, at the firing's strength, through the statuses' rules (`src/effects/status.ts`), and plays each action's look from its pizza's `look` once the action has run (an area's as it opens). A trigger whose only work is its pizza saying so (Victory Lap's and Moon Cheese's quips, their numbers being per-hit ones) does `Action.Announce()`. `Effect.PerHit`, `Effect.Stat` and `Effect.Rule` keep their options objects: they aren't triggers.

### Two runners, one vocabulary

The perks' runner (`runAction`, `src/effects/actions.ts`) and the peel's (`GameScene.runEffects`: targets picked from the field, throws, marks, chains, moves) play the same action data, as the game always did: a trigger hands its actions whole to the host's `actions()` when it has one (the peel's bus), so actions that share a target hit the same feet ("…then burn them"); a delay (`Action.Later`) stays the bus's. A pizza never declares a peel-only action (`Chain`, `Execute`, `Shield`, `Freshen`, `Throw`, `Move`) and the peel runner no pizza one; the dev build logs either. (Since the pizza plan's batch 7, `Mark` runs on both: a pizza's mark is held in its own slot on the foot, `holdMark`, and a foot takes its strongest mark, `markOf`; docs/pizza-plan.md, section 19.)

### Card and Peel Locker text

- **Abilities**: from their effects (`describeAbility`: its parts in the `'full'` register; always-on stats in their stats' own words, `joinPhrases`). 627 of 649 read as before; 22 changed, all always-on stats now in the stats' words (below).
- **Procs**: identical, all 68 at every level they reach (351 rows).
- **Pizzas**: the 23 whose triggers had no words now have them (`triggerPhrase`, `src/game/pizzaText.ts`), and per-hit numbers learnt "near it", "while it has all its slices", "Smacks near it deal…", "Double damage…" and joining two for the same thing. 19 read generated text (7 in the same words), 4 keep a hand-written text, checked by the number audit, because it reads better: Sloppy Joe ("sticky": the generated "Feet that stomp it slow 40% for 3s" adds nothing), Pizza Fantasma ("pass right through"), Dragon Fruit Flambé and Disco Diner Pie (an area action: "breathe fire down a lane", "a dance beat"). Pizzas: 76 generated, 92 with a hand-written side (were 57 and 111).
- **Every change**, read through (the table: every ability, every proc level and the 23 pizzas, before and after):

| Item | Before | After |
|---|---|---|
| Rising Dough (`boss:doughboy`) | +1 slice regrowth per wave, +8% chance pizzas shrug off a stomp | every pizza regrows +1 slice after each wave, +8% chance pizzas shrug off a stomp |
| Proving Drawer (`foot:doughtoes`) | +1 slice regrowth per wave | every pizza regrows +1 slice after each wave |
| Double Shot (`foot:espresso`) | +40% meter charge, +5% double-smack chance | +40% meter charge, +5% double smacks |
| Campfire (`foot:fireside`) | smacks burn for 6/s | smacks burn +6 dmg/s |
| Garlic Aura (`foot:garlicgary`) | feet near pizzas take 8 dmg/s | feet near pizzas take +8 dmg/s |
| Gold Rush (`foot:golden`) | +25% tips, 3% of feet turn to gold | +25% tips, 3% of feet turn to gold (5× tips) |
| Seeing Double (`foot:mitosis`) | +12% double-smack chance | +12% chance to smack twice |
| Golden Years (`pizza:anniversary`) | +8% Golden Crusts, +10% tips | +8% end-of-run crusts, +10% tips |
| Rosemary Roast (`pizza:bianca`) | smacks burn for 4/s, +3% crit chance | smacks burn +4 dmg/s, +3% crit chance |
| Royal Combo (`pizza:comboking`) | comboBonus +1, +15% score | combos last +1s, +15% score |
| Golden Pie (`pizza:golden`) | 5% of feet turn to gold, +15% tips | 5% of feet turn to gold (5× tips), +15% tips |
| Gilded Peel (`pizza:goldmargherita`) | 6% of feet turn to gold, +10% tips | 6% of feet turn to gold (5× tips), +10% tips |
| Sun-Dried (`pizza:mediterranean`) | +12% tips, freshBonus +1 | +12% tips, +1 freshness on every pizza |
| Quick Fold (`pizza:nyslice`) | +1 tip per quick kill, +1 smack damage | +1 tip for every quick kill, +1 smack damage |
| Roman Rush (`pizza:romana`) | +8% double-smack chance, +0.5 smack damage | +8% double smacks, +0.5 smack damage |
| Tandoor Heat (`pizza:tandoori`) | smacks burn for 5/s, +10% damage to healthy feet | smacks burn +5 dmg/s, +10% damage to healthy feet |
| their zombified copies (`zombie:doughtoes`, `zombie:espresso`, `zombie:fireside`, `zombie:garlicgary`, `zombie:golden`, `zombie:mitosis`) | as their feet's | as their feet's |
| Pizza Romana | Smacks 10% faster with all slices left / Smacks 15% faster with all slices left | +10% double smacks while it has all its slices / +15% double smacks while it has all its slices |
| Garlic Bread Pizza | Stomps on it charge your meter 5% / Stomps on it charge your meter 8% | Stomps on it charge your meter 5% / Stomps on it charge your meter 7.5% |
| Quattro Pomodori | Its stomper slips (0.5s stun) / Its stomper slips (0.8s stun) | Feet that stomp it are stunned for 0.5s (not bosses) / Feet that stomp it are stunned for 0.8s (not bosses) |
| Veggie Supreme | Neighbours regrow a slice every 3 waves / Neighbours regrow a slice every 2 waves | Its neighbours regrow a slice every 3 waves it survives / Its neighbours regrow a slice every 2 waves it survives |
| Hot Honey Chicken | Stompers stick in hot honey and burn / Hot honey: 60% slow, burns 1.5×/s | Feet that stomp it slow 40% for 3s and burn ×1/s / Feet that stomp it slow 60% for 3s and burn ×1.5/s |
| Saffron & Lobster | Bosses take +15% damage at full slices / Bosses take +23% damage at full slices | +15% damage to bosses while it has all its slices / +23% damage to bosses while it has all its slices |
| Caviar Bianca | +1 Golden Crust per 10 waves it survives / +1 Golden Crust per 7 waves it survives | +1 Golden Crust every 10 waves it survives / +1 Golden Crust every 7 waves it survives |
| Smoked Salmon & Dill | Each wave's first stomper freezes for 2s / Each wave's first stomper freezes for 3s | Its first stomper each wave freezes for 2s (not bosses) / Its first stomper each wave freezes for 3s (not bosses) |
| Victory Lap | +10% dmg & tips on an act's first wave / +15% dmg & tips on an act's first wave | +10% damage and tips on an act's first wave / +15% damage and tips on an act's first wave |
| Inferno Calzone | Feet above it burn; it's fireproof / Feet above it burn 50% hotter; fireproof | Feet above it burn (6 dmg/s), fireproof / Feet above it burn (9 dmg/s), fireproof |
| Pizza Piñata | Kills above it: 20% burst into tips / Kills above it: 30% burst into tips | 20% of kills above it pay ×3 tips (at least 6) / 30% of kills above it pay ×3 tips (at least 6) |
| Lodge Fondue Pie | Feet that stomp it stick for 0.3s / Feet that stomp it stick for 0.5s | Feet that stomp it are stunned for 0.3s (not bosses) / Feet that stomp it are stunned for 0.5s (not bosses) |

The Peel Locker's always-on words were the abilities' own (`STAT_LABEL`, gone): two were broken ("comboBonus +1", "freshBonus +1") and "+1 slice regrowth per wave" read worse than the stats' words. The pizzas generated in the same words as before: Pugliese, Ham & Mushroom, Duck à l'Orange, Thousand-Foot Feast, Perfect Pie, Moon Cheese, Old Town Tarte.

Everything fits: `F.cardTextFit()` and `F.pizzaTextFit()` at desktop and phone size (in `npm run golden`); Smoked Salmon's first try ("Each wave's first stomper on it freezes…") ran to a fourth line in a phone's table tile and was shortened. The Peel Locker's tooltips are unclamped.

### The lint rule (`effects/no-old-shorthand`, `tools/eslint/procs.js`)

In the items' declarations and the code that builds actions at run time (`src/content/**` but the art, `src/data`, `src/effects`, `src/game`, `src/core`, `src/scenes`, the dev tools): no old builder (`ab`, `pr`, `plus`, `outbreak`, `D`, `B`, `S`, `ST`, `FZ`, `K`, `M`, `C`, `EX`, `H`, `SH`, `FR`, `T`, `STAT`, `TH`, `BL`, `By`, `F`) or namespace (`P.*`, `TRIG.*`); no removed kind or wrapper (`Effect.Proc`, `Effect.OnSlam`, `ProcTopping`, `Action.Ability` / `Show` / `Seq` / `Apply`, `Status.*`); no old data written out (`{ e: 'dmg' … }`, `{ trigger, fx }`, `{ t: 'every' }`); no options object on a trigger; no hex colour in a look (`Look.*(…)`, `look:`, an `Ability(…)`); nothing named `then`. 26 test cases (209 in all). The existing rules (one effect per line, arguments per line, no arithmetic, units, typed names) cover the new declarations as they are.

### Checks

- **`npm run check`** passes: types (with `src/effects/typeChecks.ts`'s 7 must-fail cases), the lint rules' 209 tests (26 new for `effects/no-old-shorthand`), the lint, the golden check: no differences (1,238 builds), the effects audit as before (260 toppings, 168 pizzas, 649 peels, 1,602 effects, the same off-switch tally) and now its runner check (every proc's, peel's and pizza's actions against its runner), item roles unchanged, every topping's and pizza's text fits at desktop and phone size.
- **`npm run sim:repeat`** passes: all 4 sets identical, every field.
- **Parity** (`--workers 2`, under `nice`, short runs: 10–15 waves), played on origin/main (3f689ac) and on this branch, every field of every run compared but the wall clock: **203 of 204 identical on the first pass; the one that differed (`pkillE`, Regular seed 2, from wave 15 only) was played again on both sides and is identical**, as was every other run.

  | Tables | What they cover |
  |---|---|
  | default (Mild, Regular, 2 seeds) | the starter tables |
  | peelsTrig, peelsThrow, peelsMix | Neon Pulse (timed), Ruby Rage (kill), Copper Conductor (smack chain), Gotcha! (stomp), Silver Lining (wave), Marble Run (active), Sapphire Tide (auto), Obsidian Edge (always); the throws and their riders (Margherita, Tiny Tantrum, Walk the Plank, Duck and Cover, Crust Lust, Pie Face, Lasso, Pickpocket); execute, chain, freeze, near-peel, near-pizzas, a passive kill heal, a passive stat, heals, ricochets |
  | zombie | Zombie Outbreak (the Zombie Toes, Zombie Fresh Kicks, Zombie Duck and Cover) |
  | hero, god | Superpeel, Batpeel, Flashfoot, Black Window (a passive smack stun), the Incredible Bulk (no button), I Am Crust; Zeus, Poseidon, Athena, the God Peel |
  | top1, top2, top3 | 29 proc toppings at levels 1–3: kill, smack, every, stomp and wave procs; damage, burn, slow, chain, throws (straight, bounce, boomerang, roll, explode), blasts, knock, stun, freeze, mark, tips, heal, shield |
  | ptimers, pkill, pkill2, pstomp, pstomp2, psmack, pwave, pwave2, pdef, paura, pborrow, pprops (each plain and `--enhance`) | the converted pizza triggers: Every, OnKill, OnStomp (light bot), OnSmack, WaveStart / WaveClear, Defend (light bot), Aura (with Otherwise), the borrowers' WaveOpen / OnPlaced, the props' EachFrame and WaveClose |
  | pL1 … pL16 (Regular, plain and enhanced) | the Legendaries L1–L18 |

- **Text**: the before/after table of every ability (649), every proc topping at every level (351 rows) and the 23 pizzas, read through: abilities 627 the same, 22 changed (above); procs all the same; pizzas 11 the same, 12 changed (above), 4 kept by hand.
- **`?dev` play** (own Vite on 5671 with its own cache, one headless Chrome on 9671; the auto-player, a PeelFx and ability-visual hook counting each event with its colour and style): Neon Pulse (timed, pink zap hits), Marble Run (active: its big moment played in white burst), Sapphire Tide (auto: blue wind), Ruby Rage (kill: red fire), Copper Conductor (smack: chains), Gotcha! (stomp), Silver Lining (wave: white shields), Classic Crust's throw (its passive part as a proc), Duck and Cover, Pie Face, Lasso, with proc toppings firing in their own themes (Fireball red fire blasts, Frost Nova freezes, Mark of the Peel pink marks, Acid green marks, Bubble Wrap cyan shields, Spiked Plates silver hits). No console errors.
- **Screenshots** (`scratchpad/effects-procs/`): the shop with proc toppings dealt (Fireball, Stink Bomb, Meatball Bounce, Frost Nova, Supernova; Anchovy Toss, Gold Rain, Calzone Cannon, Mark of the Peel, Spiked Plates) and a table of the newly generated pizzas, at desktop (1280×720) and phone (844×390); the Peel Locker (Duck and Cover at desktop, Proving Drawer at phone); play. `F.contrast()` clean in the shop at both sizes; `F.layout()` lists only the pizza tier tabs (by design). The Peel Locker with every peel unlocked shows one contrast note, the white NEW badge on its tiles (4.12, want 4.5): no UI or style changed here.
- **Review**: an independent review of the diff found no gameplay difference. Fixed from it: the chains return a copy (a declaration kept in a const and chained in two items is never changed under either); the damage's element comes from the item's theme, never from a per-kind look (a look can't change gameplay); the peel's adapters say so in the dev build when an item declares an option they set or an `Action.Later` among a peel's own actions; the delay's dead-pizza guard on both runners' paths; the pizza register's actions read the strength and the enhanced side; a stat declared twice by an ability is logged; the effects audit's runner check (above); `Effect.PeelClock` in the lint rule's triggers, and its `{ t: … }` check only on old trigger data; stale comments. Noted, not changed (What's left): the moment tag and the two runners' kinds aren't separated in the types, the lint rule matches by spelling.

### What's left

- **`Effect.PerHit`'s options** (`{ scope, when }`) are still an object: it isn't a trigger; it could take chains the same way.
- **The pizza kit's named looks** (`NamedLook`) are still string ids played by `PizzaPerkKit.LOOKS`, as before; a look with numbers of its own would want typing.
- **The two runners' actions share one type**: a peel-only action on a pizza (or the other way round) compiles, and is caught by the effects audit's runner check in `npm run golden` instead (`runner:` problems, `src/devEffectsAudit.ts`: every proc's, peel's and pizza's actions against the kinds and targets its runner plays, a proc topping's look). Splitting `ActionData` by runner would move that to compile time.
- **The moment tag is optional on the type** (`__moment?`): an action or target built some other way than its maker (a literal, a helper typed `ActionData`) isn't checked; `Effect.Every` takes `Target.Picked` whether or not it declares `.At` (its timers all do), and `OnSwing` reads its moment's foot as `Smacked`.
- **The peel's adapters set their own options** (the proc kill's delay and `NotByAbility`, a timer's `Cond.Ready`, the peel's clock): an ability or proc declaring one of those, or an `Action.Later` among a peel's own actions, is logged in the dev build (`checkAdapted`), not combined.
- **The lint rule matches names by spelling**: an alias (`Effect as E`) or an options object passed through a variable isn't seen, and a one-letter helper called `T()` in game code would be flagged.
- **No temporary wrapper** was left: `Effect.Proc`, `Action.Ability` and `Effect.OnSlam` are gone, and `Effect.PeelClock` is the peel bus's own clock kind (it was `Effect.Charged`), not a wrapper.

## The Pizzeria and the Golden Menu (2026-12-02, branch meta-effects)

The last two groups that changed play outside the effects API: the Pizzeria's permanent upgrades (`META`, `src/data/meta.ts`) had hand-written `desc` strings and were applied by code that knew each id (`Run.buildLedger`'s four stats, `save.meta.pies`, `.table`, `.indecisive`, `.preheat`, `.headstart` read where they mattered), and the Golden Menu's five items were a hand-built list in the shop with their words, limits and actions inline. Both are declared now, in the vocabulary every topping and pizza uses, and their text is generated from what they declare. A refactor: the golden check shows no differences, prices, limits, availability and the "Used at wave N" note are as they were.

### How an upgrade is declared

```ts
// src/data/meta.ts
Pizzeria({
  id: MetaId.Wrists, name: 'Strong Wrists', icon: '💪',
  costs: [75, 150, 250, 400, 600],
  effects: [
    Effect.Stat(
      Stat.Damage,
      Op.Boost(Unit.Percent(8)).PerLevel,
    ),
  ],
}),
```

- **Its id is typed**: `MetaId` (`src/data/shopNames.ts`, a leaf beside `GoldenId`); the strings underneath are the ones saves keep (`save.meta`, `save.metaSpent`).
- **Its effects** (at least one: `effects: Effects`), applied at its level:
  - a stat it changes: `Effect.Stat` on the run's ledger (`Run.buildLedger`, Phase.Build, before the toppings, in the Pizzeria's order), **from its own source**, `Source.Meta(MetaId.X)` (`'meta:wrists'`). STATS gives each its own chip (its icon and name; its tooltip "Pizzeria upgrade, LV2: +8% smack damage per level"), where there was one "Pizzeria upgrades" chip for all four. `RUN_META` and `META_SOURCE` are gone.
  - a number the run starts from: `Effect.Setup(Setup.X, Op.Add(Unit.Count(n)))` (below);
  - what it does as a new run begins: `Effect.RunStart(…actions)` (below).
- **Its text** is `pizzeriaText(m)` (`src/game/shopText.ts`): its effects' `describe()`, joined. No upgrade needs an override.

| Upgrade | Declares |
|---|---|
| Strong Wrists | `Effect.Stat(Stat.Damage, Op.Boost(Unit.Percent(8)).PerLevel)` |
| Tip Culture | `Effect.Stat(Stat.CoinMult, Op.Add(Unit.Percent(10)).PerLevel)` |
| Bigger Pies | `Effect.Setup(Setup.Slices, Op.Add(Unit.Count(1)).PerLevel)` |
| Lucky Apron | `Effect.Stat(Stat.Luck, Op.Add(Unit.Count(1)).PerLevel)` |
| Second Opinion | `Effect.Stat(Stat.FreeRerolls, Op.Add(Unit.Count(1)).PerLevel)` |
| Pre-Heated Peel | `Effect.RunStart(Action.Meter(Unit.Percent(100)))` |
| Head Start | `Effect.RunStart(RunAction.Topping(Rarity.Rare))` |
| Extra Table Space | `Effect.Setup(Setup.Pizzas, Op.Add(Unit.Count(1)))` |
| Indecisive Chef | `Effect.Setup(Setup.ToppingCards, Op.Add(Unit.Count(1)))` |

### How a Golden Menu item is declared

```ts
// src/data/goldenMenu.ts
Golden({
  id: GoldenId.Reroll, name: 'Golden Reroll',
  cost: 25,
  perRun: 2,
  effects: [
    Effect.Bought(RunAction.Reroll(Guarantee.Rarest)),
  ],
}),
```

- `cost` (Golden Crusts, before the Golden Menu's discounts: Golden Ticket, Owner's Discount, Royal Wedding, as before), `doubles` (its price doubles with each one bought this run: Enhance a Pizza, `Run.enhanceCost(cost)`, which counts `enhanceUses` as it always did), `perRun` (how many a run may buy) and its effects: what it does when it's bought, `Effect.Bought(…run actions)`.
- **The shop reads them** (`Shop.goldenItem`, `src/core/shop.ts`): its price, its text (`goldenText`, with the shop's rarest rarity and how many are left) and whether it's on offer. Each action may say why it can't be done: first a rule of the run's (`Revive`: "Off on Inferno", from the heat's `rebake`; `Card(r)`: "From wave 10", while that rarity isn't dealt; `Freshen`: "Freshness is off"), then the item's `perRun` ("Used at wave N" for one a run, "Used twice" for two), then nothing to do it to (`Revive`: "No pizza lost"; `Enhance`: "All enhanced"). That's the order each note came in before. One pick a shop, "Bought this shop" and "One per shop" are the shop's, as before.
- **Buying it** (`Shop.golden`) runs its actions in order (`goldenAct`); an `Enhance(Target.ChosenPizza)` opens the pizza picker first and pays once a pizza is picked, as before. No id is checked: the shop asks the item what it does.
- `GoldenItem['id']` (the shop's state) is a `GoldenId`.

| Item | Declares |
|---|---|
| Golden Rebake | `cost: 40, perRun: 1`, `Effect.Bought(RunAction.Revive(Target.LostPizza))` |
| Enhance a Pizza | `cost: 30, doubles: true`, `Effect.Bought(RunAction.Enhance(Target.ChosenPizza))` |
| Golden Reroll | `cost: 25, perRun: 2`, `Effect.Bought(RunAction.Reroll(Guarantee.Rarest))` |
| Golden Topping | `cost: 60, perRun: 1`, `Effect.Bought(RunAction.Card(Rarity.Legendary))` |
| Fresh Batch | `cost: 30, perRun: 1`, `Effect.Bought(RunAction.Freshen(Target.EveryPizza))` |

### What was added to the vocabulary

- **`.PerLevel`** on `Op.Add`, `Sub`, `Boost` and `Cut` (`src/effects/stat.ts`): the level goes into the value, one modifier of value × level at the item's own level (`perOp`, `opApplied`; `applyAll` now tells each effect the item's level, `EffectCtx.levels`). `EachLevelUp` wasn't the right shape for the Pizzeria: a topping's levels each add a modifier, so `Op.Boost(8%).EachLevelUp.Boost(8%)` compounds (×1.08² at LV2, ×1.469 at LV5, where Strong Wrists has always given ×1.16 and ×1.40), and five adds of 10% one by one can differ from one add of 50% in the last bit. The data keeps the maker and the value as written (`per: { make: 'Boost', value: 0.08 }`), so the total is worked out exactly as the old code did (`Op.Boost(Unit.scale(Unit.Percent(8), level))`). Its words add " per level" ("+8% smack damage per level"), or ", more each level" to words with no number in them ("Rarer cards and more golden feet, more each level"). Any item can use it; only the Pizzeria does.
- **`Effect.Setup(Setup.X, op)`** (`src/effects/setup.ts`): a number the run starts from that isn't a stat, with its base: `Setup.Slices` (a pizza's slices, `BASE_SLICES`), `Setup.Pizzas` (the table at the start, 3), `Setup.ToppingCards` (a shop's usual topping cards, 3: `usualCards`). The game asks for the number (`setupOf(save.meta, Setup.X)`, `src/data/meta.ts`: the base plus what the upgrades add at their levels), never for an upgrade: a new pizza on the table (the shop's and the scene's), the starting lineup (the scene, the menu, "Play again"), the shop's cards. Its words come from its definition ("Start with 4 pizzas instead of 3", "4 topping cards in every shop, not 3"). Not a stat on purpose: a new stat would show in the golden snapshot (every mixed build has the Pizzeria's upgrades), and these numbers are read before a run's stats exist.
- **`Effect.RunStart(…actions)`** (`src/effects/runStart.ts`): a new run's start (not a resumed one). The core runs its actions as the run begins (`Game.begin`, `runStartActs(save.meta)`: in the Pizzeria's order, once for each level): `Action.Meter(add)` fills the meter (never past full; `Action.Meter` is the in-play one, its type narrowed to `MeterAct` so a run's start can take it) and `RunAction.Topping(rarity)` owns a random permanent topping of that rarity at LV1 (its draw where Head Start's always was). Words: "Start every run with …".
- **`Effect.Bought(…actions)`** (`src/effects/bought.ts`): the moment a Golden Menu item is bought, run by the shop. Words: its actions', with what the shop knows (`boughtWords(e, { rarest })`: "Reroll with an epic").
- **Run actions** (`src/effects/runActions.ts`, under `RunAction.`): `Revive(Target.LostPizza)` (a destroyed pizza back with full slices, fully fresh), `Enhance(Target.ChosenPizza)`, `Freshen(Target.EveryPizza | StalestPizza)` (back to full freshness), `Reroll(Guarantee.Rarest)` (the shop's unbought cards dealt again, one of the rarest rarity dealt now guaranteed), `Card(rarity)` (one more card on the shelf), `Topping(rarity)`. A type of their own (`RunActData`), so no trigger in play can take one, nor a Golden Menu item a foot's action; their data names its list `does`, so the in-play runners and the audit's walkers (which read a trigger's `actions`) never see them.
- **Targets**: `Target.LostPizza` and `Target.ChosenPizza`, each a type of its own (`LostPizzaTarget`, `ChosenPizzaTarget`), so no in-play action takes them.
- **Sources**: `Source.Meta(id)` (was the one key `'meta'`); `readSource` gives `{ s: 'meta', id }`.
- **Tags**: `Tag.Setup(id)`, `Tag.Run(kind)` (and `run:start`, `run:bought`).
- **The effects audit** (`F.effectsAudit()`, in `npm run golden`) covers the 9 upgrades and the 5 items: every adapter on every effect; each declares something; an upgrade that changes a stat must show on STATS under its own source.
- `META_COSTS_V1` (Reset's refund for veterans' old prices) moved to its own leaf, `src/data/metaCosts.ts`: the save loads it, and `src/data/meta.ts` now loads the effects, which load the save (a cycle at load time otherwise).

### Text before and after

| Item | Before | After |
|---|---|---|
| Strong Wrists | +8% smack damage per level | the same |
| Tip Culture | +10% tips per level | the same |
| Bigger Pies | +1 slice on every pizza per level | the same |
| Lucky Apron | Better upgrade rarities | Rarer cards and more golden feet, more each level (Luck's own words: it does both) |
| Second Opinion | +1 free reroll in every shop | +1 free reroll in every shop per level (LV2 gives 2) |
| Pre-Heated Peel | Start every run with a full meter (Peel Slam or ability) | the same |
| Head Start | Start each run with a rare topping | Start every run with a rare topping |
| Extra Table Space | Start with 4 pizzas instead of 3 | the same |
| Indecisive Chef | 4 topping cards in every shop, not 3 | the same |
| Golden Rebake | A destroyed pizza back with full slices | the same |
| Enhance a Pizza | Pick a pizza: its perk gets about 50% stronger for the rest of the run. The price doubles each time. | the same |
| Golden Reroll | Reroll with an epic · 2 left (the rarest rarity dealt, the uses left) | the same |
| Golden Topping | A guaranteed legendary card | the same |
| Fresh Batch | Every pizza back to full freshness | the same |
| STATS | one "Pizzeria upgrades" chip (🏪, "Strong Wrists LV2 · Tip Culture LV1") | a chip per upgrade (💪 Strong Wrists, "Pizzeria upgrade, LV2: +8% smack damage per level") |

The notes ("Off on Inferno", "No pizza lost", "All enhanced", "Used twice", "From wave 10", "Freshness is off", "Used at wave N", "Used this run", "Bought this shop", "One per shop") are word for word.

### Checks

- `npm run check` passes: types, the lint rules' tests and the lint, the golden check: **no differences** (1,286 builds; every mixed build has random Pizzeria levels), the effects audit with the 9 upgrades and 5 items, every topping's and pizza's text fits.
- `npm run sim:repeat` passes.
- **`?dev`** (own Vite on 5643, own cache; one headless Chrome on 9643): bought Strong Wrists ×2, Tip Culture, Bigger Pies, Second Opinion, Pre-Heated Peel, Extra Table Space and Indecisive Chef in the Pizzeria, then Head Start and Lucky Apron; a new run began with 4 pizzas of 9 slices, a full meter and a random Rare (Crust Armour), and STATS named Strong Wrists on smack damage, Tip Culture on tips, Lucky Apron on luck and Second Opinion on free rerolls, each with its level and line. The shop dealt 4 topping cards. Each Golden Menu item used once (wave 40): Rebake brought the lost pizza back 8/8 and fully fresh, Reroll dealt four new cards with a Legendary, Topping added a fifth (a Legendary), Fresh Batch filled every pizza, Enhance opened the picker and enhanced the Margherita (its next price 60); Inferno's "Off on Inferno" and "From wave 10", Mild's "Freshness is off", two rerolls' "Used twice". No console errors.
- **Screenshots** (`scratchpad/meta-effects/`): the Pizzeria at desktop (1280×720) and phone (844×390), the shop's Golden Menu (and a tooltip) at both, STATS with the upgrades' chips at both. `F.contrast()` and `F.layout()` are clean, but for the pizza tier tabs (by design) and, on a phone, a dead pizza's EATEN stamp (4.2, unchanged by this).

- **Review:** an independent review of the diff found no behaviour difference (the stat numbers worked out the same way, the ledger's order, the random draws, the Golden Menu's prices, notes and their order, the setup numbers, the load order, the old `'meta'` key, save compatibility). Fixed from it: each declaration takes only the kinds its runner runs (an upgrade `Stat`, `Setup` or `RunStart`; a Golden Menu item `Bought`; `Effect.RunStart` a `ToppingAct` or the meter; `Effect.Bought` the shop's actions), so a run action nothing would run doesn't compile; `RunAction.Freshen` does nothing (and says so in the dev build) for a target other than every pizza or the stalest; the title screen's table reads the setup's base; comments on `.PerLevel` with `atLevel` and on a setup's words. Kept: "+1 free reroll in every shop per level" (it reads plainly), and the shop actions' kinds named apart from the in-play ones (`redeal`, `refresh`).
