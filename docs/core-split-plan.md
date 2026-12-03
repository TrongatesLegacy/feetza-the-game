# Core split plan: a game core in plain TypeScript, Phaser as its view

Status: **approved (2026-11-28, with Tron): the order is this plan and stage 1, then the Act 4 Legendaries built under stage 1's rule, then the rest of the split between Legendary batches, and last the balance sim rewritten to run the core in Node. Stage 1 done (2026-11-28, branch core-1): the game clock, every gameplay tween moved onto it, the lint rule, and visual text off the gameplay random sequence. Stage 2 done (2026-11-29, branch core-2): one clock (scene timers and `now()` on the game clock), the fixed 60-a-second step with the feet drawn between steps, and the timers' lint rule. Stage 3 done (2026-11-29, branch core-3): `Foot` and `Pizza` split into a plain-TypeScript state in `src/core/` and a Phaser view, the clickables' places off their pictures, and the core's lint rule. Stage 4 started (2026-11-29, branch core-4): the pizza declarations brought in line with the toppings' first (typed names, one builder, each pizza's effects on it, card text generated), then the first part of the kits: the Act 4–6 Legendaries' rules in `src/core/`, their looks told through a `Look` interface each. Stage 4's second part (2026-11-29, branch core-4b): the Act 1–3 Legendaries, the topping kit, Zombie Outbreak and the pizza perks' kit in the core, the one-offs' numbers on their pizzas with their card text generated. Stage 4 done (2026-11-29, branch core-4c): the hero and god kits' rules in the core, their looks and overlays in their views, the STATS tab reading the older one-offs' numbers from their pizzas. Stage 5 four slices of five (2026-11-29, branch core-5): a plain-TypeScript `Game` holds the run, the table, the field and the wave, with the waves, lanes and spawns, the smacks, damage, kills and stomps, the shop and its commands, and saves and snapshots as its rules; the peel's slice is left for a stage 5 part of its own. The camera shake draws on the cosmetic generator (a deliberate shift, its own commit). Stage 5 done (2026-11-30, branch core-5b): the peel's part, the last slice: the peel's place, stun and slow, its ability runner and the Peel Slam, the passives, the stats, each foot's upkeep, the kits' hosts and the world's step are the `Game`'s; `GameScene` steps it, sends it the player's input and draws. Stage 6 part 1 (2026-12-02, branch core-6a): the fights' frame (the director, the brain, the kit, beats and their choreography, the move script) and the twelve fights of Stages 1–6 in the core. Stage 6 part 2 (2026-12-02, branch core-6b): the twelve fights of Stages 7–12, so every fight of Acts 1–2 is the core's. Stage 6 part 3 (2026-12-03, branch core-6c): the Titan King (his DEVOUR too) and Jörmungandr with his rig, and the nemesis kit's entrance and arena swap. Stage 6 part 4 (2026-12-03, branch core-6d): Act 7 (Lex Lugtoe, Doomstomp, Ultoe, Thanfoot) and the rest of Act 8 (Fenrir, Thrym, Surtr). Stage 6 part 5 (2026-12-03, branch core-6e): Acts 9 and 10 (the Minotaur, Medusa, Cerberus, Hades; the Mirror Peel, the Sole Proprietor, the Ghost of Feet Future, the Sole Proprietor Unbound); Stage 6 done (2026-12-03, branch core-6f): the nemeses (Zeus; the Immortal Brute and Xerxes; the Red Sole, Venomnom and the Cheetoe; Bunion and the Jokester), so every fight is the core's, and the old fight path (`GameHost.fights`, the old kit and nemesis kit) is gone. Stage 7 (the core in Node) is next.** See "Stage 1: what was built", "Stage 2: what was built", "Stage 3: what was built", "Stage 4: what was built" (first, second and third parts), "Stage 5: what was built" (and its peel's part) and "Stage 6: what was built" (parts 1 to 6) at the end.

## The problem

The balance sim plays the real game in headless Chrome. It draws nothing, but it still runs every tween, particle, live backdrop and art painter, so it's slow (about 15–35× real time; a 40-wave table takes minutes). Tron wants a **renderless sim**: the game's state and rules as a pure TypeScript **core** that runs in plain Node, with Phaser as a **view** that listens to the core's events and draws.

The effects refactor already works this way for effects: they fire events and never draw (`PeelFx`, `Look`s). The rest of the game doesn't:

- **66 of the 97 files in `src/game`** (and `GameScene.ts`) import Phaser. Many of the 31 that don't are already core: `Run.ts`, `perkBus.ts`, `peelBus.ts`, `perkEffects.ts`, `perkStats.ts`, `shopDeals.ts`, `abilities.ts`, `src/effects/` (3,711 lines).
- **`Foot` and `Pizza` hold their state and their Phaser objects together.** `Foot.x` is the foot's place on the table and `Foot.root` its picture; `Foot.update` moves both.
- **`GameScene.ts` (5,962 lines) mixes rules and visuals**: waves, lanes, spawns, smacks, damage, kills, stomps, the shop's rules, saves, and the HUD, the camera, the backdrop and every flash and shake.
- **Gameplay waited on tweens** (stage 1 moved all of it off them: below).
- **The game has five clocks, and they disagree.** Stage 1 found them:

| Clock | What runs on it | Slowed by |
|---|---|---|
| The world's step (`GameScene.update`: `dt = real × scale`) | feet, pizzas, perks, bosses' brains, the timers in `Every` | hit-stop (×0.06), slow-mo (×0.3), Speed Force (`heroes.worldScale()`) |
| Phaser's tweens (`tweens.timeScale`, timed by `Date.now()`) | until stage 1: the flying hits, bosses' lunges and drops, feet's deaths | slow-mo only (×0.4), not hit-stop or Speed Force |
| Phaser's scene timers (`this.time.delayedCall`, `time.addEvent`) | 439 calls: wind-ups, props' time limits, bosses' move sequences, `Action.Later` and the triggers' `delay` | none of them |
| The scene's real seconds (`Arena.now()` = `GameScene.nowT`) | 184 reads in `src/game`: ink and soot holds, perk cooldowns (`until`), boss timers compared with `now()` | none (capped at 50 ms a frame) |
| The run timer (`run.elapsedUs`, the HUD's clock) | the time a run took | none: real time **by design, and it stays so** |

So a meteor's hit, a wind-up's landing and a foot's stride each kept a different time during a slow-mo. The core has **one** gameplay clock, the world's (the run timer stays real time, beside it).

## The target

### The core (`src/core/`, no Phaser, no DOM)

The core holds the whole game's state and rules, steps on a fixed clock and draws its gameplay randomness from seeded streams. It's built from what already exists, moved, not rewritten:

| Module | What | From |
|---|---|---|
| `clock.ts` | the game clock: tweens and timers on the world's time (stage 1) | new |
| `rng.ts` | the random streams: `play` (seeded; replaces `Math.random` in gameplay) and the run's seed | `Math.random`, `seedCosmetic` |
| `game.ts` | `Game`: the run (`Run`), the table, the field, the wave, the step | `GameScene`'s rules |
| `foot.ts` | `FootState`: place, speed, state machine, health, statuses, lane, brain data | `Foot.ts`'s rules (about 900 of its 1,323 lines) |
| `pizza.ts` | `PizzaState`: slices, freshness, shields, flags, perk | `Pizza.ts`'s rules (about 350 of 773) |
| `waves.ts`, `lanes.ts`, `spawns.ts` | the wave plan, lanes and spawning | `GameScene` (`beginWave`, `spawnTick`, `laneTick`, `assignLane`…: about 900 lines) |
| `combat.ts` | smacks, damage, crits, kills, stomps, chains | `GameScene` (`smack`, `hitFoot`, `dealDamage`, `killFoot`, `onStomp`, `applyStomp`…: about 1,100 lines) |
| `shop.ts` | the shop's state and its commands | `GameScene`'s shop (about 1,200 lines), `shopDeals.ts`, `Run.ts` |
| `perks/`, `peels/`, `toppings/` | the effect system's kits | `pizzaPerks.ts`, `pizzaLegends*.ts`, `toppingKit.ts`, `heroKit.ts`, `zombiePeel.ts` (their rules) |
| `bosses/` | the fights as timelines (below) | `src/game/bosses/*.ts`, `acts/*.ts` |
| `events.ts` | the core's events (below) | `PeelFx`, `Look`, and the scene's direct calls into `Fx` |
| `clickables.ts` | everything the peel can hit, with its hit shape, in core coordinates | `Clickable` (today its `x`/`y` often read a Phaser image's) |
| `bot.ts` | the sim's player | `src/devSim.ts`'s bot |

The data (`src/data/`, `src/content/feet`, `src/content/pizzas`), the effect vocabulary (`src/effects/`), `Run`, the buses and the declarations are core already and stay where they are.

### The core's interface

- **State** is plain objects the view reads (never writes): `game.feet: FootState[]`, `game.pizzas`, `game.run`, `game.clickables`, `game.wave`, `game.shop`, `game.peel` (its place, stun, slow), the boss bar's numbers. Read-only types (`Readonly<…>`) for the view.
- **Commands** are the only way in: `smack(x, y)`, `slam()`, `movePeel(x, y)`, the shop's (`buy(id)`, `reroll()`, `next()`, `heal(p)`, `reorder(from, to)`…), `pause()`/`resume()`, `useSecondChance()`, `leave()`. The sim's bot and the player's input both send them; nothing else changes state.
- **The step**: `game.step(dt)` with `dt = 1000 / 60` ms. One step moves the world (feet, pizzas, perks, bosses, the clock's tweens and timers) by `dt × scale` (hit-stop, slow-mo, Speed Force are core state) and the run timer by `dt`. The Chrome game calls it from `GameScene.update` with the frame's time (in fixed steps, an accumulator, at most a few per frame); the Node sim calls it in a loop.
- **Events** (typed, like `GameEvent`): what happened this step, for the view and the sounds: `FootSpawned`, `FootHit {foot, dmg, crit, source}`, `FootKilled`, `Stomped {foot, pizza, blocked}`, `SliceLost`, `PizzaDestroyed`, `Tips {n, at}`, `Quip {at, words, colour}` (words picked by the core where today they're a gameplay draw), `Look {look, at}` (the effect system's `Look`s and `PeelFx` fold in), `BossMove {boss, move, phase}`, `ShopOpened`, `WaveCleared`… Effects never draw already; after the split nothing in the core does.
- **Randomness**: one seeded `play` stream for every gameplay draw (rolls, picks, a foot's wander, a quip's words). Looks draw from the view's own cosmetic stream, which the core never sees, so **cosmetic numbers can no longer reach play**. (Today they do: a waiter's flung tray starts from where his swaying arm is drawn. The tray's start becomes core state.) The sounds' generator (`srand`) is the view's too.
- **The clock** (`GameClock`, stage 1): gameplay that waits or moves over time (a flight, a lunge, a wind-up, a prop's time limit) is a clock tween or timer, with Phaser's config shape so code moves onto it by changing where it's added.

### The view (`src/game/view/`, `src/scenes/`)

- **`GameScene` becomes the view**: it owns the `Game`, sends the input as commands, steps it, and draws: `FootView` (the rig, art, live art, shadows, icons, health bar) and `PizzaView` (the living pizza, freshness bar, perk label), reading their state each frame; the backdrop, camera, `Fx`, HUD and sounds, reacting to events.
- **Choreography** (a boss's squash on landing, a meteor's trail, a death's spin) is the view's own tweens, started on an event and timed from the core's numbers (a flight's duration, a move's wind-up). A view tween may never change state; the lint rule says so.
- **The HUD** reads the core's state each frame as it does now from the scene (`ui.hud.setScore(r.score)`, `setCombo`, `setSuper`, `setMomentum`, the boss bar) and shows events (banners, toasts).
- **The shop UI** is already data and callbacks (`src/ui/shopTypes.ts`: the scene builds a `ShopState` and the shop calls back). The core's `shop.ts` builds the same `ShopState` from its state (a pure function of the core), and the callbacks become commands. `ui.ts` (3,047 lines, DOM) doesn't change.

## Inventory: where rules and visuals live today

Sizes in lines. "Both" means one class or file holds state and Phaser objects together.

| File(s) | Lines | Holds |
|---|---|---|
| `src/scenes/GameScene.ts` | 5,962 | both: about 3,800 lines of rules (waves, lanes, spawns, smacks, damage, kills, stomps, shop rules, saves) and 2,100 of view (HUD, camera, backdrop, fx, input, cards) |
| `src/game/Foot.ts` | 1,323 | both: state and motion (`update`, statuses, guard, lanes) and its picture (rig, live art, shield, icons) |
| `src/game/Pizza.ts` | 773 | both: slices, freshness, shields, perk; its drawing and labels |
| `src/game/pizzaPerks.ts` | 2,938 | both: the perks' one-offs (`CUSTOM`) with their looks and props inline |
| `src/game/pizzaLegends.ts`, `pizzaLegends3.ts` | 828 + 712 | both: the Legendaries' one-offs and props |
| `src/game/toppingKit.ts` | 817 | both: the kit toppings' tricks and looks |
| `src/game/heroMoves.ts`, `godMoves.ts`, `heroKit.ts` | 2,167 + 2,064 + 524 | both: the heroes' and gods' moves, choreography inline |
| `src/game/zombiePeel.ts` | 704 | both: the outbreak's rules and looks |
| `src/game/bosses/*.ts` (17 files) | 20,327 | both, most entangled: moves are sequences of tweens and timers with the rules inside |
| `src/game/acts/*.ts` | 3,524 | both: act variants and their props |
| `src/game/events.ts`, `sightings.ts` | 267 + 181 | both: flyers, chests and sightings (the clickable rides the picture) |
| `src/game/guardShield.ts` | 1,166 | mostly view (the guard feet's shield art), some rules (block, chip) |
| `src/game/projectiles.ts` | 707 | both: the peel's thrown props; hits land when they arrive, on the world's `dt` already (`ThrowManager.update`) |
| `src/game/trayToss.ts` | 226 | both: the waiter's tray (flies on `game.loop.delta`, starts where the arm is drawn) |
| `src/game/Run.ts`, `perkBus.ts`, `peelBus.ts`, `perkEffects.ts`, `perkStats.ts`, `perkRules.ts`, `peelEffects.ts`, `shopDeals.ts`, `abilities.ts`, `peels.ts`, `buildStats.ts`, `cardText.ts`, `momentum.ts`, `dmgTally.ts`, `snapshot.ts`, `heatRules.ts`, `bosses.ts` (the director, minus its `tweens` and `fx` calls) | about 9,000 | rules, no Phaser (core already) |
| `src/effects/` | 3,711 | rules (core already) |
| `src/data/`, `src/content/feet`, `src/content/pizzas` | about 7,000 | data (core already; the feet's `art` hooks are the view's) |
| `src/game/Fx.ts`, `abilityFx.ts`, `pizzaAlive.ts`, `footLive.ts`, `liveKit.ts`, `legendAuras*.ts`, `legBadge.ts`, `zombieArt.ts`, `BackdropView.ts`, `sceneLive.ts`, `phaseCards.ts` (cards' data are core), `src/art/`, `src/content/art`, `src/content/style*`, `src/ui/` | about 250,000 | view |
| `src/systems/save.ts` | 392 | core, behind a storage interface (Node: in memory, as `?sim` already does) |

## How it gets there (each stage ships on its own, game unchanged)

Every stage keeps the game playing exactly as before, except where a stage says it shifts seeded runs once, deliberately. **The parity check for every stage:** `npm run check` (golden: no differences), `npm run sim:repeat`, and the stage's own scenario tables played before and after, every field compared. A stage that's a pure refactor must give identical runs; a stage that deliberately moves timing (stages 1 and 2) reports what changed and why, and every stage after it must be identical again.

1. **Gameplay timing off animations (done: see "Stage 1: what was built").** The game clock; every gameplay tween onto it; the lint rule; visual text off the gameplay random sequence.
2. **One clock: scene timers and real seconds onto the game clock (done: see "Stage 2: what was built").** The 439 `time.delayedCall` / `time.addEvent` calls (by file: `GameScene` 42, `act1b` 28, `pizzaPerks` 27, `act9` 27, `act10` 25, `act7` 22, `titanking` 19, `comics` 19, `act2b` 19, `heroMoves` 18, `pizzaLegends` 17, `gotham` 16, `act1a` 16, `godMoves` 15, and 30 more files) are sorted into gameplay (wind-ups landing: `windup()`, `dropOn`'s warning, `hitProp`'s `sec` and `onFail`, the second stomp of a double-stomper, Nonna's ladle's 240 ms, the cannon pie's and crouton's hits, `Action.Later` and the triggers' `delay` via `PlayCtx.later`, bosses' move sequences) and looks (a puff 80 ms later); the gameplay ones become `clock.after(ms, fn)` / clock tweens. The 184 gameplay reads of `now()` (real seconds: ink and soot holds, `until` cooldowns, boss timers) read `clock.now` instead. A lint rule (`effects/no-gameplay-in-timers`) like stage 1's, over timer callbacks. **This shifts seeded runs once** (anything on a scene timer or `now()` keeps the world's time from then on: slower in a slow-mo or Speed Force, frozen through a hit-stop), so it ships as its own change with the sim before and after. Its scenario tables: the bosses of acts 1–2 (their fights lean on timers most), the perks with `Later` and `delay`, ink and soot.
3. **Foot and Pizza split into state and view.** `FootState` (core) and `FootView` (draws it), `PizzaState` and `PizzaView`. The scene and the kits keep working on the same objects through a thin `Foot` that holds both (`foot.s` the state, `foot.v` the view) until the later stages stop using the view half. Positions that gameplay reads from a picture today move to state: clickables whose `x`/`y` read an image (`throwAtPeel`, `dropOn`, the fights' props, flyers, sightings), the waiter's tray. Pure refactor: identical runs. (Done: see "Stage 3: what was built".)
4. **The kits' rules out of their looks** (started: see "Stage 4: what was built (first part)"). `pizzaPerks.ts`, `pizzaLegends*.ts`, `toppingKit.ts`, `zombiePeel.ts`, `heroKit.ts`/`heroMoves.ts`/`godMoves.ts`: every one-off's look becomes a `Look` (or a `PeelFx`) event played by the view, its rules stay in the kit, now core. The `Custom` one-offs that share a shape become shared actions (a flight is `Action.Fly(time, hit)`, on the clock since stage 1). Their props' state (rings, ghosts, splats, walls, the hole) moves into core objects the view draws. Pure refactor.
5. **The scene's rules into the core** (done: see "Stage 5: what was built" and its peel's part). `Game` takes `GameScene`'s rules in slices, each a pure refactor: waves, lanes and spawns; smacks, damage, kills, stomps; the shop and its commands (`ShopState` from core state); saves and snapshots; the peel. `GameScene` keeps calling them until it only steps the `Game`, sends commands and draws. The randomness moves to `rng.play` at the same draws in the same order (identical runs).
6. **The bosses, act by act** (below; done: see "Stage 6: what was built", parts 1 to 6). Each act's fights are one change, with that act's boss waves as its scenario tables.
7. **The core runs in Node.** A Node test boots `Game` without Phaser, `window` or a canvas and plays a seeded run; anything that still reaches for Phaser fails it. The parity set (below) starts here.
8. **The sim rewrite** (below).

**Order:** stage 2 first (the clock is the core's spine, and it's the second and last deliberate shift), then 3 and 5's slices between Legendary batches, 4 alongside them, 6 an act at a time, 7 and 8 last.

## The bosses: the hardest part

20,327 lines in `src/game/bosses/` plus 3,524 in `src/game/acts/`. A fight today is a brain (`Brain`: `update`, `onPhase`, `onSmacked`, `onStomp`, `onDeath`) whose moves are written as chains: a tween moves the boss, its end starts a timer, the timer starts a prop, the prop's hit or time-out calls back. Rules and looks sit in the same callbacks: `a.shake`, `a.fx.ring`, `impactWord` beside `a.hitPizza`.

**How a move becomes core timeline plus view choreography:**
- **The timeline (core):** the move is a sequence on the game clock: the boss's motion as clock tweens of its state (`targets: f, y: …`: already so after stage 1), its waits as `clock.after`, its props as core clickables with hit counts and time limits, its outcomes as commands on the game (`hitPizza`, `stunPeel`, `damageFoot`). A small helper turns the chains into a readable script: `move(f).hop(to, 200).wait(160).hit(p, slices).then(next)`, built on `clock.tween` and `clock.after`, so a fight's code reads in order and can't leave a step on Phaser's time.
- **Events at each beat**: `BossMove`, `BossBeat {boss, beat: 'land' | 'windup' | 'strike' | …, at}`, `PropSpawned`, `PropHit`, `PropCleared`, `PropFailed`. The fight names its beats; the view's choreography for that fight listens.
- **The choreography (view):** per fight, a small file next to the art (`src/game/view/bosses/<act>.ts`) plays each beat: squash and stretch, the impact word, rings, shakes, the camera, the music cue. It reads the beat's numbers (when it lands, for how long) from the event, so a wind-up's look and its hit stay in step.
- **The phase cards and `howTo`** stay data, read from the brain (core) by the view (`phaseCards.ts` is data already).

**The rules that make it safe:**
- One act per change, its boss waves played before and after on every heat it differs on, every field identical.
- The boss lab (`?dev` + `devBossLab.ts`) plays each phase of each fight; each act's change is checked there by playing to each phase.
- The heaviest fights first, while the pattern is fresh: Act 1–2 (`act1a`, `act1b`, `act2a`, `act2b`: 6,560 lines), the Titan King (1,667) and Jörmungandr's rig (848), then the rest.
- Live backdrops that react to a fight (`a.sc.events.emit('redsole-march')`, the Bell Tower) listen to the fight's beats instead.

## The sim rewrite (stage 8)

- **A Node runner** (`scripts/sim/node.mjs`, run by `scripts/sim/run.mjs --node`, then by default): builds a `Game` per run with the run's seed and options, steps it at `dt` 1000/60 ms, and lets the bot act on its own schedule (`rate` ms), with no Vite, no Chrome and no page. TypeScript through `tsx` or a small esbuild bundle of `src/core` (esbuild comes with Vite).
- **The bot, ported**: `src/devSim.ts`'s bot (where it smacks, its accuracy, the light and idle bots, the shop's `rarity` and `auto` buying, the stall rules) moves to `src/core/bot.ts`, reading core state and sending commands. The Chrome sim uses the same bot, so the two play the same decisions.
- **Worker threads**: `--workers N` runs seeds on a `worker_threads` pool (one `Game` per worker at a time), so a table runs at the machine's cores.
- **The same CLI, report and results**: every option (`--heat`, `--runs`, `--waves`, `--peel`, `--lineup`, `--enhance`, `--toppings`, `--shop`, `--bot`, `--trace`, `--check`, `--from`…), `report.mjs`'s report and `results.json`'s fields are unchanged.
- **The Chrome sim stays as the parity check**: run by run, the Node sim and the Chrome sim must agree on every field. `npm run sim:parity` plays a small fixed set (like `sim:repeat`'s: the default table to wave 6, act1's projectiles, the zombie peel, top3's toppings, one boss wave of each act) on both and compares; it joins `npm run check` (a minute or two; Node's half takes seconds). `sim:repeat` keeps checking that each repeats itself.

## Risks

- **Seeded runs shift twice** (stages 1 and 2). Every number quoted from before them is from another seed in effect. After stage 2 every stage must be identical, and the scenario tables catch what isn't.
- **Order inside a frame.** Gameplay used to happen in Phaser's update order (scene timers, then tweens, then the scene's `update`); on the core it happens in the step's order. Stage 1 and 2 accept that change once; later stages must keep the core's order.
- **Hidden reads of the view.** Gameplay that reads a picture (a clickable's place from an image, the tray from the arm, a hit area from a texture's size, `f.root.scaleX` used as the boss's size) only shows when the core runs without a view. Stage 7's Node test finds the rest; stage 3 moves the known ones.
- **The bosses' size.** 24,000 lines, each fight its own. An act a change, the boss lab and the per-act tables are the safety net; the timeline helper keeps the ports uniform.
- **Two clocks for a while.** Until stage 2, scene timers and `now()` keep their own time beside the game clock: a move that mixes them (a clock tween whose end starts a scene timer) keeps both paces meanwhile.
- **Performance in the browser**: the view reading state each frame and the core's events instead of direct calls. Measured at each stage on a quiet machine (`?dev` FPS, a crowded boss wave), not assumed.

## Decisions (Tron, 2026-11-28)

1. **The step:** fixed 60 steps a second everywhere. An accumulator turns each frame into whole steps, and the view interpolates for smoothness. The Node sim and the real game run the same steps, and replays become possible.
2. **Hit-stop:** flights, lunges and foot deaths freeze with the world during a crit's hit-stop. One world, one clock.
3. **Between waves:** the game clock keeps running while the shop is open, so whatever is in the air lands or leaves.
4. **The run timer** stays real time, as today.
5. **New fights' choreography:** one view file per fight from the start (rules in the core, choreography in its view file).

## New content during the split (the Legendaries, feet, bosses)

- **From stage 1 on**: nothing a run depends on goes in a Phaser tween's or animation's callback, nor in a Phaser tween of a gameplay field. Use `clockOf(scene).tween({...})` (the same config) for anything that moves a foot or lands a hit, and keep Phaser's tweens for looks. The lint rule (`effects/no-gameplay-in-tweens`) fails `npm run check` otherwise.
- **New scene timers**: gameplay later goes on `clockOf(scene).after(ms, fn)` (or `clockOf(scene).timer({ delay, loop, repeat, callback })`, addEvent's config), never `time.delayedCall` / `time.addEvent` / `setTimeout`; gameplay reads the time from an arena's `now()` (the game clock), never `time.now`, `game.loop` or `performance.now()`. The lint rule (`effects/no-gameplay-in-timers`) fails `npm run check` otherwise. A look's timer whose object a gameplay timer checks (`if (!img.active) return`) goes on the clock with it.
- **Per-frame listeners** (`sc.events.on('update' | 'postupdate')`) are for looks: gameplay that runs every step is a clock ticker (`timer({ delay: 16, loop: true, … })`) or part of the step.
- **Gameplay reads no picture**: a clickable's `x`/`y` and any hit shape come from state (a plain object the clock tweens), not from an image's position.
- **Randomness**: gameplay from `Math.random` (it becomes `rng.play` in stage 5); looks from `crand()`/`cpick()`.
- **Legendaries**: as in the effects plan's "How to add a new item"; a flight is a clock tween with its hit in `onComplete`; its look a `Look`.
- **Bosses**: beats named in comments (`// beat: land`), rules and looks in separate statements, so stage 6's port is mechanical.

## Stage 1: what was built (2026-11-28, branch core-1)

### The game clock (`src/core/clock.ts`)

- **`GameClock`**: tweens and timers on the world's time. `tween(config)` takes Phaser's tween config (targets, numeric props as a value, `'+=n'`, `{ from, to }` or `{ getEnd }`, `duration`, `delay`, `ease`, `yoyo`, `hold`, `repeat` including −1, `onStart`, `onUpdate`, `onYoyo`, `onRepeat`, `onComplete`; a counter with `from`/`to` and `getValue()`), `after(ms, fn)`, `killTweensOf`, `isTweening`, `tick(sec)`. Phaser's eases, copied formula for formula. A tween added during a tick starts on the next. `onUpdate` is called as Phaser calls it: once per prop per target, each after its value is set (a meteor's trail and a portal's shrink keep their pace). Phaser options it doesn't support (`repeatDelay`, `completeDelay`, `loop`, `timeScale`, `paused`, `persist`, `hold` without `yoyo`…) throw rather than being tweened as props. Pure TypeScript, written so Node runs it with its types stripped (`node --experimental-strip-types`): no Phaser, no DOM, no parameter properties.
- **Ticked with the world**: `GameScene.update` ticks it with `dt` (real time × hit-stop × slow-mo × Speed Force: the step the feet move on) every frame the game isn't paused, between waves and after a run's end too (what's in the air lands or goes).
- **`clockOf(scene)`**: the game scene binds its clock as it's created (`bindClock`, cleared each run); the feet, fights and kits reach it through their scene. A scene with no clock bound (the title screen's demo feet, a cutscene) gets one ticked by its own frames.
- **Killing a target's tweens** (`tweens.killTweensOf(img)`, `isTweening`) reaches its clock tweens too: the game scene's tween manager forwards them, so a smacked prop or a cancelled lunge stops as before.
- **Looks that carry a hit move with it.** A meteor's image is tweened on the clock with its hit: the look keeps the world's pace, so the hit and the picture land together. (The view stage splits the picture from the state.)

### Every gameplay outcome that waited on a tween, and where it went

Found by a type-aware scan of all 619 tween and animation callbacks and 1,024 tween configs (each callback's calls resolved to their declarations, each write to its type), then read one by one. **131 tweens moved onto the clock**, in 33 files. No sprite animations exist (`anims` is unused); the only other listeners are camera fades (leaving a run: not gameplay).

- **The flying hits** (`pizzaPerks.ts`, `GameScene.ts`, `toppingKit.ts`): Meteorite Margherita's meteor, Comet Calzone's comet, Bolognese's meatball (its drop and its roll), Snowball Pie's snowball (stun or slow), Volcano Calzone's lava bombs (hit and burn), Surtr's Ember Crust's spreading fire (the ember's flight, then the burn), Phantom Waltz's ghost flying to its post (it starts guarding when it gets there), the Olive Launcher's olive, Wood-Fired's fireball, Spare Napkin's heal.
- **The ink and soot lane change** don't wait on a tween (the foot is relaned as it's inked; the hold runs on `now()`: stage 2). What did: **a foot blinking to its new lane** (`Foot.blinkTo`: its `x` jumped to the new lane at the blink's midpoint, `onYoyo`), now on the clock.
- **Feet** (`Foot.ts`, `Pizza.ts`): a foot's death and its escape (it leaves the field, `state = 'gone'`, when its yank ends), the double-stomper's hop, a dodge, the piston lift of a pizza (its `y`).
- **The boss kit** (`bosses/kit.ts`): `throwAtPeel` (lands: the peel is hit), `dropOn` (the fall, its per-frame "boss gone" check, and the slice it takes).
- **The fights**, 89 tweens in 17 files: every boss lunge, hop, charge, slide and entrance that moves the foot (`targets: f`, 60 tweens: the boss's place is gameplay) or ends in a hit, a stun, a freeze, a summon, a shield or the end of a puppet hold: the Head Waiter's delivery and the King's decoy shuffle, the grab trap, the rocket, the sand, the pie lob (Act 1); the T-Rex's snack, the camera spin under which smacks land (`refreshPointer`), the eaten foot's exit (Act 1b); the drop, the peel toss, the kraken's ink (Act 2a); the falling props, the Zombie Loafer's bites, the cough cloud (Act 2b); Doomstomp's rampage, Thanfoot's stones to their sockets, the bombs (Act 7); the ice line, the fire trail (Act 8); the Minotaur's charge, wall crash and daze, Cerberus's heads (Act 9); the drops, the collection agents' shift, the buy-out stamp that doubles the next shop's prices, the Ghost of Feet Future's stomp (Act 10); Venom's surge hops, the Jokester's gifts and bombs (Gotham); the Titan King's seat moves, rock falls, chain drag across the pizzas, the chains' anchors (where their weak points are smacked) and the swing's phases, the pierce; Kratos's return to sender and wave; the Red Sole's blitz, Venomnom's tongue, the Flash's dash (comics); Leonidas's trample; the entrances in `nzkit` and Act 9.
- **Scene timers paired with a moved tween** (the review): a double-stomper's second stomp (180 ms, with its hop), the Red Sole's next step after a stomp (350 ms) and the Flash's landing (300 ms) were scene timers timed to end with a tween; they're `clock.after` now, so the step and the motion keep one pace in a slow-mo or Speed Force.
- **The heroes and gods** (`heroMoves.ts` 14, `godMoves.ts` 5): landings that stun, the coin barrage, the sword and dash sweeps, the portal's kills, the gavel, the chain hits, the sliders; Poseidon's wave, lifts, the marks, the golden apples' slices, the lightning.
- **Acts and events**: the bat-gold (Gotham), the slice saved (Act 9), the Persian arrows that pin the peel, the rainbow sweep, the lightning and the web (`variants.ts`); wave-event flyers and chests and hero sightings (missed when their flight ends; the top hat's card drop).

**Left on Phaser's tweens, as looks** (checked): `abilityFx.ts`'s throws (a look; the hits land on `projectiles.ts`'s own `dt`), the cutscenes (`ending.ts`, `trailer.ts`), the speech bubbles, the whip and rays, Loki's secret on the Pizzeria board (not a run), live backdrops.

### What changes for a player

- **Flights, lunges and deaths now keep the world's pace.** Before, they ran on the tweens' clock: 0.4× in a slow-mo (the world 0.3×), full speed through a hit-stop (the world 0.06×) and through Speed Force. Now they slow with the world. Noticeable:
  - **a meteor, comet, meatball or lava bomb in flight during a slow-mo** (a boss's phase change or death: 0.6–1.4 s) lands about a third later in real time than before (0.3× not 0.4×), still exactly as the world sees it;
  - **during Speed Force** (the Flashfoot, ×0.25) a flight takes four times as long in real time, as the feet do; before, flights ignored it;
  - **a crit's hit-stop** (70 ms at ×0.06) now freezes whatever is in flight and a dying foot's yank for that moment (before, they carried on through it);
  - the bosses' lunges and drops likewise.
  Outside those moments nothing changes: at full speed the clock and the tweens run alike.
- **Seeded runs shift** (see the sim below): the order inside a frame changed (gameplay used to land inside Phaser's tween step, before the scene's update; it lands at the start of the world's step now), and the timings above.

### The lint rule (`effects/no-gameplay-in-tweens`, `tools/eslint/tweens.js`)

- **Where**: the callbacks (`onStart`, `onUpdate`, `onYoyo`, `onRepeat`, `onLoop`, `onComplete`, `onActive`, `onStop`) of an object given to a Phaser tween maker (`X.tweens.add`, `addCounter`, `chain`, `addMultiple`, `timeline`), and listeners of a tween's or sprite's own events (`on`/`once` with `'complete'`, `'yoyo'`, `'repeat'`, `'animationcomplete'`… or a `Phaser.Tweens.Events` / `Phaser.Animations.Events` name; not a scene's, loader's or input's events). Everything inside them is checked, nested functions and timers too. `src/**` but the dev tools and the trailer.
- **"Gameplay", precisely** (by spelling, as the other rules):
  - calls of gameplay verbs: damage and kills (`dealDamage`, `damageFoot`, `hitFoot`, `killFoot`, `hurt`, `kill`, `legendDmg`, `smack`); slices and pizzas (`hitPizza`, `hitSoft`, `heal`, `healPizza`, `loseSlice`, `freezePerk`, `freezeSolid`, `ignite`, `possess`); a foot's state (`stun`, `knock`, `setState`, `escape`, `die`, `revive`, `zombify`, `morphIntoLoafer`, `slow`, `dodge`, `blinkTo`); the peel (`stunPeel`, `slowPeel`); spawns, lanes and the fight's flow (`spawn`, `spawnExtraBoss`, `relane`, `assignLane`, `lockLane`, `retreat`, `setMinions`, `pauseSpawns`, `order`, `hurry`, `cancelHurry`, `takeLane`, `windup`, `hitProp`, `twin`, `shield`); tips, score and the meter (`giveTips`, `addScore`, `addCoins`, `chargeMeter`, `recompute`); the continuations fights pass down (`onLand`, `onLanded`, `land`, `onHit`, `onClear`, `onFail`);
  - gameplay random draws: `Math.random()`, `rnd()`, `Phaser.Math.Between`/`FloatBetween`/`RND`, `Phaser.Utils.Array.GetRandom`/`Shuffle` (`crand`/`cpick` are allowed);
  - writes to gameplay fields (`hp`, `maxHp`, `armor`, `puppet`, `shielded`, `target`, `laneX`, `laneSide`, `laneRow`, `stunT`, `slowT`, `slowPct`, `burnT`, `burnDps`, `burnFromAbility`, `frozen`, `vuln`, `phase`, `hurry`, `speedMul`, `held`, `pinned`, `vy`, `hoverY`, `stateT`, `coins`, `score`, `super`, `combo`, `buyout`), to anything under a `brain` or the `run`, and to a foot's `x`/`y` (`f.x`, `foot.y`, `boss.x`).
  - A call through a look's own object is never gameplay: anything under `fx`, `audio`, `cameras`, `add`, `make`, `tweens`, `textures` (`a.fx.burn` is a flame).
- **And a Phaser tween of a foot's place**: `targets: f` (`foot`, `boss`; `this` inside `Foot.ts`) with an `x` or a `y`. A foot's picture (`f.root`) is a look.
- **Allowed only by listing**: a visual-only callback that uses one of those names says so right before it, with its reason: `// visual-only: <why>`. One in the game: the ending's cutscene (`dust.spawn`, a particle puff).
- **Tests**: 29 cases (11 valid, 18 invalid) in `tools/eslint/effects.test.js` (120 in all). Run over the code before this stage, the rule reports 176 problems in 26 files: every one of them is among the moves above (plus the cutscene's puff, now listed).
- **What it can't see**, and the scan caught: gameplay through a generic name (`f.destroy()` at a death's end, a `done = true` flag that a clickable reads, `g.ready = true`, a counter tween whose value a clickable reads), and a callback passed by name (`onComplete: done`). Those were found by the type-aware scan and moved; the rule keeps the common shapes out.

### Visual text off the gameplay random sequence (its own commit, 230229e)

Phaser gives every `Text` and `TileSprite` a texture key that draws 31 numbers from `Math.random`. `src/systems/cosmeticText.ts` (installed in `main.ts` before the game boots) runs `scene.add.text`, `scene.add.tileSprite`, `scene.make.text` and `scene.make.tileSprite` under `cosmetic()`, so the keys come from the cosmetic generator. (No game code makes one with `new`.) A damage number or quip made when `Fx`'s text pool is empty no longer moves gameplay rolls, and nor does a pizza's label. **This shifts seeded runs once.** The golden check's snapshot moved for the builds whose seeded picks drew after a pizza was placed (each pizza made a `Text` from the build's seeded `Math.random`): Arcobaleno's, Mystery Meat's and Kitchen Sink's picks in 29 numbers of their builds and the mixed builds holding them (written with `npm run golden -- --write`); no other number moved.

### Checks

- **`npm run check`** passes: types, the lint rules' 120 tests, the lint (the new rule included), and the golden check (no differences after the Text commit's snapshot).
- **`npm run sim:repeat`** passes: all 4 sets identical, every field.
- **Scenario tables, before (the Text commit, 230229e) and after (this stage, run again after the review's fixes: the same numbers)**, 2 runs × 15 waves each, every field compared (`scripts/sim/run.mjs --runs 2 --waves 15 --shop auto --workers 2`):

  | Table | Run | First wave that differs | Reached | Slices lost | Crusts |
  |---|---|---|---|---|---|
  | projectiles (`--lineup dragonfruit,discodiner,meteorite,cometcalzone,snowballpie`, Mild) | seed 1 | 2 | 16 → 16 | 3 → 4 | 95 → 95 |
  | | seed 2 | 8 | 16 → 16 | 3 → 3 | 93 → 92 |
  | kills (`bolognese,volcano,embershade,phantomwaltz,surtrsember`, Mild) | seed 1 | 15 | 16 → 16 | 5 → 5 | 92 → 92 |
  | | seed 2 | 5 | 16 → 16 | 2 → 2 | 94 → 97 |
  | ink and soot (`squidinknero,chimneysoot,meteorite`, Mild, the light bot) | seed 1 | 3 | lost at 5 → lost at 5 | 23 → 14 | 11 → 13 |
  | | seed 2 | 2 | lost at 5 → lost at 5 | 20 → 28 | 11 → 11 |
  | toppings (`--toppings woodfired:2,sparenapkin:1`, Mild) | seed 1 | 5 | 16 → 16 | 8 → 2 | 94 → 94 |
  | | seed 2 | 7 | 16 → 16 | 4 → 8 | 95 → 95 |
  | Regular (`meteorite,cometcalzone,bolognese`) | seed 1 | 2 | 16 → 16 | 13 → 39 | 186 → 184 |
  | | seed 2 | 2 | 16 → 16 | 54 → 41 | 180 → 187 |

  **No run stays identical, as expected**: every kill now leaves the field on the world's time (a death's yank slows with a crit's hit-stop and a slow-mo, so a dead foot leaves its lane a few frames later or sooner), and gameplay lands at the start of the world's step rather than inside Phaser's tween step, so the gameplay random draws come in another order from the first kill on. Like the Text commit, it's a new seed in effect: each run reaches the same wave, crusts move by under 4% (the light bot's ink table, which loses at wave 5 with 11 crusts, by 2), and slices lost swing both ways (the light bot's ink table and Regular seed 1 most: they lose pizzas, where one late stomp decides a slice). Boss waves 5, 10 and 15 (Act 1's fights) are inside every table.
- **Every boss wave** (`--from N --waves N`, Regular, waves 5 to 200 in steps of 5: 40 fights, every act's): no errors. The bot reaches the next wave or loses as a fresh kit does; wave 200 stalls on a screen the bot can't get past, as it does before this stage.
- **The clock alone in Node** (`node --experimental-strip-types`, a scratch test): yoyo, repeat, `onYoyo`/`onRepeat`/`onComplete` order, a tween stopped in its own `onUpdate` or `onYoyo` (no `onComplete`), `after`, and the unsupported options throwing.
- **Review**: an independent review of the diff. Fixed from it: `onUpdate` once per prop per target, as Phaser (it was once a frame: a portal's shrink ran at half rate, trails were thinner); the three scene timers paired with a moved tween onto the clock; a tween stopped in `onYoyo` no longer gets one more update; unsupported Phaser options throw; the lint rule also flags a Phaser tween of a foot's place and `this.x` in `Foot.ts`. Noted, not changed: the game clock is cleared at the next run's start rather than at the scene's shutdown (its tweens hold their targets until then); the dev style sheet's slow motion (`tweens.timeScale`) doesn't slow the clock.
- **`?dev` play** (own Vite on port 5640, one headless Chrome): the meteor, the comet, the meatball, the snowball, Volcano Calzone's lava bombs and Surtr's spreading fire, each fired by hand on a fresh run: each picture flies and lands on its foot as the hit lands (the clock moves both, so they land on the same step), the foot's health, stun or death changed only then, and no console errors.

## Stage 2: what was built (2026-11-29, branch core-2)

### One clock

- **Scene timers.** All 438 `time.delayedCall` / `time.addEvent` calls (44 files) were sorted by a script that read each callback (anything but draws, sounds, words, tints and picture clean-up counted as play), then read through by hand. **282 moved onto the game clock**: `clockOf(scene).after(ms, fn)`, and the repeating ones `clockOf(scene).timer({ delay, loop, repeat, callback })` (the same config as `addEvent`, so a move only changes where it's added); in `GameScene`, `this.clock.after`. They are every wind-up landing, prop time limit and `onFail`, every step of a boss's move sequence, `PlayCtx.later` (so `Action.Later` and a trigger's `delay`), the topping kit's `later`, the second hit of a double smack, Nonna's ladle, the curse fire, the revives, the wave's start (`waveActive`), the boss and mini spawns, the next wave after the shop, the end-of-wave flow (`afterEvents`), the act and victory screens' timing, and the looks a moved timer checks (the Cosmic Crouton's portal closing, the ability visuals' clean-up, a boss mark's life). **156 stay on Phaser's timers as looks**: 106 sounds, puffs, rings, bubbles and tints in game files, 19 per-frame drawers and UI (rings and bars redrawn each frame, the shop's toasts, the end-of-run screens, art loading), and 31 in cutscenes, menus and live backdrops.
- **`ClockTween`** gained `remove()` / `destroy()` (a scene timer's names), and `GameClock.timer()` (repeat + 1 calls, or `loop` for ever; `remove()` inside the callback stops it there).
- **`now()`.** `Arena.now()` and the hosts' `now` (the ability visuals', the topping kit's, the heroes') return the game clock's `now`, so all of the about 150 reads of `now()` in `src/game` (ink and soot holds, `until` cooldowns, marks, boss timers, `slammedAt`) keep the world's time. In `GameScene`, 19 gameplay reads of `nowT` moved to `this.clock.now` (marks, Quick Tips' window, the insulation and pizza cutter cooldowns, the slam stamp, the tracker's tick, `afterEvents`); 13 lines stay real time, each listed (`// real-time: <why>`): the pointer's last move, the smack log, the clickables' housekeeping sweep, the garlic aura's pulse, and the hero goals' wave and boss times (they time the player, like the run timer). The Short Order Cook's hand and the baby dinos ran on `sc.time.now` (now `a.now()`), the waiter's tray on `game.loop.delta` (now the clock's step), and the Titan King's Devour on a per-frame listener (now a clock ticker).

### The fixed step (Tron's decision 1)

- **`GameScene.update`** puts the frame's real time (capped at 50 ms) into an accumulator and runs the world in whole steps of 1/60 s (`worldStep`, at most 4 a frame). Hit-stop, slow-mo and Speed Force scale each step into the world's `dt` as before, the clock ticks with it (in the shop too: decision 3), and the lane caches are per step. The run timer, the backdrop, the HUD, the pad, the peel's picture and the pizzas' faces stay per frame.
- **The view between steps.** A foot's picture (its root and shadow) is drawn between where the last step began and where it ended, by the fraction of a step left in the accumulator (`Foot.beginStep` / `drawBetween` / `endBetween`). It's put back on the state before the next step, so gameplay never sees it, and it's skipped for a picture something else has moved (a death's yank, a puppet hold, a jump of more than 120 px). Clock tweens (a meteor) move by steps: smooth at 60 Hz, 60 updates a second on faster screens.
- **The sim** steps exactly 1000/60 ms a frame, so a frame is one step, as before; it turns the drawing between steps off (`lerpFeet`), so its pictures stay on the state.

### The lint rule (`effects/no-gameplay-in-timers`, `tools/eslint/timers.js`)

- **Timer callbacks**: a scene timer's (`X.time.delayedCall`, `X.time.addEvent({ callback })`) and a page timer's (`setTimeout`, `setInterval`), checked with stage 1's gameplay check (shared from `tweens.js`, which gained the run's flow: `beginWave`, `spawnBoss`, `spawnMini`, `spawnFoot`, `gameOver`, `victory`, `actComplete`, `openUpgrades`, `placeNewPizza`, `applyStomp`). A callback passed by name, or a config made elsewhere, is reported too (it can't be seen into). Allowed by listing: `// visual-only: <why>` before the callback (the live backdrops' `later` / `every` helpers, the end-of-run screens).
- **Real-time reads**: `X.time.now`, `X.loop.delta / time / now / rawDelta`, `performance.now()`, `Date.now()` and, in `GameScene.ts`, `this.nowT`. Each one left is listed with `// real-time: <why>` on its line or the line before (20 listings: the 13 above, the art eviction's timing, the stone tint's timing, the Serpent rig's build budget, the Edges goal). The art painters and loaders, systems, UI, boot, menu, cutscenes and dev tools are outside the rule.
- **Tests**: 33 cases (14 valid, 19 invalid) in `tools/eslint/effects.test.js` (153 in all).
- **What it can't see**: gameplay behind a generic name (a local `fire()` or `charge()`: the sorting script and the read-through found those), a per-frame listener (`events.on('update')`) doing play, and a future gameplay caller of a listed shared helper.

### What a player could notice

- **Everything a fight or a perk waits for now keeps the world's pace.** A wind-up, a prop's time limit, a boss's next move, a perk's `Later`, a trigger's delay, an ink or soot hold and a cooldown all slow with the world. During a slow-mo (a boss's phase change or death, a new foot's card: ×0.3 for 0.6–1.4 s) they take about three times as long in real time; through a crit's hit-stop (70 ms at ×0.06) they pause; during Speed Force (×0.25) they take four times as long, as the feet do. Before, they ran in real time, so a slow-mo shortened every wind-up and hold as the feet saw it.
- **The flow around a boss's death** (the victory and ACT COMPLETE screens, the next shop, the boss bonus pizza) now waits out the death's slow-mo: about a second later in real time. The end-of-run screens don't (they stay real time).
- **The fixed step**: on a 60 Hz screen nothing changes (a frame is a step). On a 120 or 144 Hz screen the feet are drawn between steps, smooth as before; a clock tween's picture (a meteor, a lunge) moves 60 times a second. A slow machine (30 fps) plays two steps a frame instead of one long one.

### Checks

- **`npm run check`** passes: types, the lint rules' 153 tests, the lint (both clock rules), the golden check (no differences).
- **`npm run sim:repeat`** passes: all 4 sets identical, every field.
- **Scenario tables**, before (origin/main, c4a50b9) and after, 2 runs each (`--runs 2 --shop auto --workers 2`), every field compared:

  | Table | First wave that differs | Reached | Slices lost (seed 1, seed 2) | Crusts (seed 1, seed 2) |
  |---|---|---|---|---|
  | Head Waiter (`--from 3 --waves 3`, Regular) | identical | 4 → 4 | 2 → 2, 1 → 1 | 20 → 20, 19 → 19 |
  | Bigfoot (wave 5) | 5 | 6 → 6 | 4 → 1, 3 → 3 | 46 → 47, 45 → 45 |
  | Chimney Sweep (wave 8) | 8 | 9 → 9 | 8 → 9, 9 → 2 | 34 → 33, 34 → 37 |
  | Iron Heel (wave 10) | 10 | 11 → 11 | 16 → 22, 19 → 16 | 64 → 63, 64 → 65 |
  | Sandcastle (wave 13) | 13 | 14 → 14 | 4 → 12, 18 → 14 | 47 → 47, 51 → 48 |
  | Clown King (wave 15) | 15 | 16 → 16 | 20 → 28, 7 → 9 | 77 → 75, 89 → 89 |
  | Short Order Cook (wave 18) | 18 | 19 → 19 | 34 → 39, 37 → 34 | 61 → 62, 62 → 65 |
  | T-Rex (wave 20) | 20 | won → lost at 20 (both) | 38 → 40, 37 → 40 | 101 → 48, 93 → 46 |
  | `Later` perks (`--lineup pirate,colossusforge,skaldssaga,oldtowntarte,seasidefritto`, Mild, 15 waves) | 2, 3 | 16 → 16 | 7 → 11, 11 → 15 | 97 → 88, 99 → 90 |
  | `Later` perks enhanced (`mooncheese,victorylap,pirate,colossusforge --enhance`) | 2, 2 | 16 → 16 | 7 → 12, 17 → 10 | 97 → 97, 94 → 92 |
  | trigger `delay` (`--peel ruby --toppings flour:2,saucesplash:2`, Mild) | 1, 3 | 16 → 16 | 16 → 19, 8 → 9 | 95 → 93, 94 → 93 |
  | trigger `delay` (`--peel silver --toppings cheeseburst:2`, Mild) | 1, 3 | 16 → 16 | 3 → 4, 27 → 17 | 104 → 95, 90 → 94 |
  | ink and soot (`squidinknero,chimneysoot,meteorite`, Mild, the light bot) | 4, 2 | lost at 5 → lost at 8, lost at 5 → lost at 5 | 14 → 40, 28 → 30 | 13 → 31, 11 → 11 |
  | Mild (15 waves) | 1 | 16 → 16 | 5 → 2, 1 → 4 | 93 → 98, 94 → 113 |
  | Regular (15 waves) | 1 | 16 → 16 | 53 → 39, 26 → 13 | 190 → 194, 211 → 190 |

  (The boss tables count slices lost in the fight; the T-Rex's from `lostBy`, since the lost wave isn't logged.)

  **What changed and why.** Every timer and `now()` read on the world's time moves the moment gameplay happens whenever the world isn't at full speed, and the moved timers fire inside the step (after the heroes and the peel, before the spawns and the feet) rather than in Phaser's timer update before the scene's. So from a run's first slow-down or crit the random draws come in another order: a new seed in effect, as in stage 1. On Mild and Regular that's wave 1 (a fresh save's first feet each bring their NEW FOOT card's slow-mo); in the boss tables, the fight. The Head Waiter's wave plays identically. Every run reaches the same wave but three. The ink table's seed 1 (the light bot) now lasts to wave 8: an ink or soot hold is longer in real time through a slow-mo, so the bot's one smack every 2 s lands more often while the foot is held. The **T-Rex** now beats the starter kit with seeds 1 and 2, where before the kit lost 37–38 of its 40 slices and won. Played with 8 seeds before and after (`--from 20 --waves 20 --runs 8`), the kit wins 4 of 8 before and 2 of 8 after, losing a similar 37–40 slices to the T-Rex and its dinos either way. The fight was already on the edge for the starter kit, and the dinos' runs, their time limits and the T-Rex's moves now all slow together in a slow-mo (before, a dino's run and its time limit kept real time while the feet and the bot's smacks kept the world's). Worth watching on the next balance pass. Elsewhere crusts move by under 10% in the 15-wave tables, and slices lost swing both ways, as in stage 1.
- **`?dev` play** (own Vite on port 5641, one headless Chrome on 9461). The clock against real time in a fight: at full speed a second of real time is 1,000 ms of game time and a 200 ms clock timer fires at 208–214 ms; in a slow-mo 300 ms (the timer at 656–662 ms, the feet moving at the same rate); in a hit-stop 30 ms in 500 (the timer still waiting); with Speed Force (×0.25) 254 ms (the timer at 786–801 ms). Iron Heel and the T-Rex (acts 1 and 2), Doomstomp and Thanfoot (act 7), the Minotaur, Cerberus and Hades (act 9) and the Titan King's Devour, each played with the bot for 20–80 s, with slow-mos and hit-stops in every fight (the first four pushed through every phase to their death and on to the shop), and the `Later` perks' table on Mild: no console errors. The feet's pictures were drawn between steps throughout (sampled hundreds of times in the Titan King's fight).
- **Review**: an independent review of the diff. Fixed from it: the Cosmic Crouton's portal closing (a look on Phaser's time) could beat its kill (on the clock) in a slow world and leave the foot marked as in the portal: the closing is on the clock, and a closed portal clears the mark. The ability visuals' clean-up (2 s) moved to the clock with the steps it cleans up. The Titan King's Devour stepped per frame (now a clock ticker, so a frame of two steps plays as two). A picture drawn between steps is put back an axis at a time. The lint rule learned the run's flow verbs and reports a config made elsewhere. Noted, not changed: labels and bubbles that follow a foot on a clock ticker trail its drawn picture by up to a step on fast feet; the live backdrops' shared `later` / `every` helpers are listed as looks for all their callers; the end-of-boss flow stretches under Speed Force too.

### What stage 3 starts from

- Gameplay runs on one clock: the world's step, fixed at 60 a second, with the game clock's tweens and timers and `now()` on it. What's left on Phaser's time is looks, and both lint rules keep it so. The run timer is real time, beside it.
- **Every later stage must give identical runs** (`npm run check`, `sim:repeat`, and its own tables against this stage's).
- The known reads of the view that stage 3 moves to state are unchanged: clickables whose `x`/`y` read an image (`hitProp`'s image follows `o.follow()` on a clock ticker: its place is state that lives on the image), `throwAtPeel`, `dropOn`, the fights' props, flyers, sightings, and the waiter's tray. Drawing between steps only moves feet's roots and shadows, and never during a step, so it hides no read of the view; anything a foot's root carries (a weak point in its container) is seen by input between frames where the player sees it.
- Per-frame listeners that read game state for looks (the Titan King's quake, the zombie peel's chunks, act 8's sun beam watch) stay per frame; a listener that does play becomes a clock ticker (see "New content during the split").

## Stage 3: what was built (2026-11-29, branch core-3)

### Foot: state and view

- **`FootState` (`src/core/foot.ts`, 923 lines, no Phaser, no DOM)**: everything a foot is and does in play. Its place, size (`scale`, `sizeMul`), state machine (`FootMode`: enter, hover, descend, stomp, lift, dying, gone, with the old type name `FootState` freed for the class), health and armour, statuses (burn, slow, stun, freeze, marks, cheer, hurry), lane fields, guard rhythm and shield (`guardTick`, `guardChip`, `guardBlock`, `guardAway`…), brain data and the whole `update` step: every trait's movement (zigzag, burst, flutter, floaty, teleport, switch, hop, antigrav, clumsy, feint, roll, flee, bury, phase, bulk, regen, double stomp), `knock`, `dodge`, `stun`, `revive`, `escape` and `die`. Its hit shape (`distanceTo`, `cy`, `showAllY`) reads a `FootShape` (the drawn foot's three metrics, handed in by the view's art: `src/game/assets.ts` FootMeta). It reaches the game clock through a getter (`clock()`), looked up when needed as before.
- **`FootView` (`src/game/view/FootView.ts`, 652 lines)**: the picture. The leg, art and cuff, the rig, live art, the shadow, the health bar, the trait icons, the stun stars, glows, auras, tints and flashes, and drawing between steps (stage 2). It reads the state each step and never writes it (one exception: it hands the state its shield's picture, `guardFx`, as it builds it).
- **What the state tells the view** (`FootLook`, an interface in the core): `stepped` (the flash timer and the wobble), `draw` (where the old `render` was called, at every exit of `update`), `invisible`, `bulked`, `phasing`, `buried`, `stunTicked`, `stunned`, `stunEnded`, `knocked`, `blinked`, `died`, `escaped`, `leaving`, `revived`, `heldAsZombie`, `releasing`, `destroyed`. Each is called where the old `Foot` touched its picture, in the same order, so the cosmetic draws (`crand`) come in the order they always did. (They matter: the waiter's tray starts where the shield is drawn, below.) The guard shield's picture (`src/game/guardShield.ts`) is the state's `guardFx`, typed by the core's `GuardLook`.
- **The state's own motions.** A teleporting foot's blink (its `x` jumps at the fade's midpoint) and the yank as it dies or escapes (it's `gone` when the yank ends) used to be clock tweens of the picture (`root`). They are clock tweens of the state's `anim` (blink, squash, rise, stage) with the same durations and eases, and the view draws the picture from them (`leaving()` maps them to the root's scale, height and spin exactly as the old tweens moved it). `aliasTweens(root, anim)` (`src/core/clock.ts`) keeps a fight's `killTweensOf(f.root)` stopping them, as it did; `tweenAliases` lets the scene's tween manager stop their Phaser tweens too.
- **`Foot` (`src/game/Foot.ts`, 176 lines)**: `class Foot extends FootState`, holding its view (`foot.v`), with `foot.s` the state (the foot itself). It builds the view after the state (the sway's `crand` draw and the art first, as before) and passes the view's API through (`root`, `shadow`, `flash`, `tint`, `addLiveArt`, `enableRig`, `styleWorld`, `setPhaseAura`, `setSize`, `makeShiny`, `cropLeg`, `liveHost`, `leanExtra`…), so the scene, the fights and the kits work on the same objects unchanged. A subclass rather than a wrapper holding two objects: the hooks, targets, links, lists and the many fights that tween a foot's `x`/`y` keep the one object they always had, and the state's code has no picture to reach.

### Pizza: state and view

- **`PizzaState` (`src/core/pizza.ts`, 292 lines)**: place (`x`, `y`, `baseY`), size (`scale`, which was `s`: `.s` is the state now), slices, freshness, shields, traps, flags, the perk freeze, the Ghost's possession, `perk` / `ownPerk` and the perk lines, `takeSlices`, `heal`, `revive`, `setLift` (a clock tween of `y`, as before), `pizzaHooks`. `removed` replaces the old `!root.active` checks (set when it's destroyed, or when its picture's root is: a scene torn down). The borrowers' perks and lines (Arcobaleno, Mystery Meat, Echo Slice, Kitchen Sink) moved to `src/core/pizzaBorrow.ts` and the size numbers to `src/core/pizzaShape.ts`; `pizzaPerks.ts` and `pizzaArt.ts` re-export them.
- **`PizzaView` (`src/game/view/PizzaView.ts`, 619 lines)**: the plate, the pie and its footprints (`prints`, a look now), the face, the labels and strike, the freshness bar, the shield dome and hologram, traps, the frost badge, the gold rim, the finish and the living layer. Told through `PizzaLook`: `changed`, `frozen`, `freezeHeld`, `freezeTicked`, `thawed`, `lifted`, `stomped`, `healed`, `revivedPie`, `shielded`, `trapsChanged`, `destroyed`.
- **`Pizza` (`src/game/Pizza.ts`, 88 lines)**: `class Pizza extends PizzaState` with `pizza.v` and `pizza.s`, the view's API passed through.
- **Code that reached private parts by a cast** (`as unknown as { img }`: a boss's `imgOf`, the Ghost's `ghostify`, act 8's `pizzaImg`, the finale's echoes, the cyber ghost's live art) now reads `foot.v.img` / `pizza.v.img`; the pizza's old `.s` readers (in six files) read `.scale`.

### Positions off pictures

Every clickable whose `x`/`y` (or hit shape) read an image now reads a state object (`at`) that the picture is drawn from, with the same numbers at the same moments:
- **the boss kit** (`bosses/kit.ts`): `throwAtPeel`'s flight, `dropOn`'s fall (a clock tween of `at`; its spin a look beside it), `hitProp` (`Prop.at`: the prop's place, following `o.follow()`; the picture is drawn there each tick). The props whose own code read `prop.img` for their hit shape or landing (act 2b's and act 10's falling props, the Kraken's pinned tentacle) read `prop.at`;
- **the fights' own props**: the Kraken's drop and ink blob (act 2a), Iron Heel's launcher (its slide's own `lx`, `ly`), the Sweep's chimneys and Iron Heel's valves (their places, kept with the pizzas), the Clown King's pie, the Titan King's falling rocks, the Jokester's gifts, Venomnom's tongue tip, the Persian archers' arrows, the goons' bombs;
- **events**: the wave event flyers (`events.ts`), hero sightings and the Signal (`sightings.ts`), the Garlic Dip pot (`toppingKit.ts`);
- **the waiter's tray** (`trayToss.ts`): its place and how wide it's drawn (which face is up, its scale) are state; the batted tray's flight back reads them.

Moving the event ids, names and roll to `src/core/waveEvents.ts` cut the core's last runtime path to Phaser (`perkRules` → `perkEffects` → `Run` → `upgrades` → `toppingsEvents` → `game/events.ts`; the event toppings are `src/content/toppings/events.ts` since items-by-role).

### The lint rule (`effects/core-is-plain`, `tools/eslint/core.js`)

On `src/core/**`: an import of Phaser (value, type or `import()`); an import of a module that imports Phaser (a type from a picture's file brings Phaser's types in); a value import that reaches a module importing Phaser however far down (named as a chain); a read of the page's globals (`window`, `document`, `localStorage`, `requestAnimationFrame`, `Image`…) or a DOM or Phaser type. 20 tests (5 valid, 15 invalid, an import cycle among them) against small fixtures (`tools/eslint/fixtures/core-plain/`): 173 in all. What it doesn't follow: the page used further down (`src/systems/save.ts`'s localStorage and `src/systems/gamepad.ts`, reached through `data/pizzas` → `slamMode` → `abilities`): stage 7's Node test.

### Checks

- **`npm run check`** passes: types, the lint rules' 173 tests, the lint (the core rule included), the golden check (no differences).
- **`npm run sim:repeat`** passes: all 4 sets identical, every field; and each of its 12 runs identical to the same run before this stage.
- **Parity**: 17 tables played before (origin/main, 3f19587) and after, 2 runs each (`--runs 2 --shop auto --workers 2`, 11 to 88 s a table), every field compared, the traced ones step by step (every foot's place, health, state, slow and stun each step of the traced wave, and when every random draw came):

  | Table | Runs | Result |
  |---|---|---|
  | default (`--heat mild,regular --waves 15`) | 4 | identical |
  | Iron Heel (`--from 10 --waves 10`, act 1) | 2 | identical |
  | T-Rex (`--from 20 --waves 20`, act 2) | 2 | identical |
  | Cosmic Croc (`--from 30 --waves 30`, act 3) | 2 | identical (seed 1 stalls at the fight's end screen, before and after) |
  | Kraken (`--from 45 --waves 45`, act 5) | 2 | identical |
  | Zombie Loafer (`--from 58 --waves 58`) | 2 | identical (2 and 4 zombies at once) |
  | Phantom King (`--from 60 --waves 60`: possession) | 2 | identical |
  | Thanfoot (`--from 70 --waves 70`, act 7) | 2 | identical |
  | ink and soot (`squidinknero,chimneysoot,meteorite`, Mild, the light bot) | 2 | identical |
  | blinkers: Starlight Stella (`--from 27 --waves 29`), Chimney Charlie (`--from 36 --waves 39`) | 4 | identical |
  | the Chariot (`--from 86 --waves 89`) | 2 | identical |
  | zombies (`--peel zombie:sneaker`, Mild and Regular, 10 waves) | 4 | identical (2–3 zombies at once) |
  | pizza perks (`--lineup formaggi,meteorite,squidinknero --toppings shield:2,trap:2`, Regular: shields, traps, freshness, ink freezes) | 2 | identical |
  | traced, step by step: the Head Waiter's tray (`--trace 3`), Starlight Stella's blinks (`--trace 27`), the Chariot (`--trace 87`) | 6 | identical, every step and every draw's time |

  Flyers, chests and sightings come up in the longer tables. The fights that move a prop on Phaser's time (below) aren't in them; their numbers are unchanged by construction (the same tween, of `at` instead of the picture).
- **`?dev` play** (own Vite on port 5655, one headless Chrome on 9655): every moving trait spawned at once on a Regular table (teleport, zigzag, burst, flutter, floaty, invisible, bury, bulk, phase, flee, double, hop, switch, antigrav, clumsy, feint, roll, guard, regen, dodge, the Chariot), stunned, slowed, smacked and killed by the bot; pizzas with shields, traps, stale, frozen and possessed (screenshot); the Head Waiter with his tray (act 1), Iron Heel, the Clown King and the T-Rex (acts 1 and 2) and the Colossus (act 3) pushed through every phase to their deaths (each yanked off and `gone`), the Cosmic Croc; the zombie peel turning, biting and bursting feet. No console errors. Desktop and phone (844×390) screenshots; `F.contrast()` and `F.layout()` report nothing.

### What's left (picture reads that stay, and why)

Moving these would change seeded runs, so they wait for a stage that may (or a deliberate shift with Tron):
- **Hand-offs from a picture at a moment**: the waiter's tray starts where the shield piece is drawn (`guardAway`'s `GuardSnap`, including the foot's sway, whose phase is a cosmetic draw), the goon's bomb where it hangs on his toe. From then on they're state.
- **Props moving on Phaser's time**: a few props' places are tweened by Phaser tweens (now tweens of `at`, so the leak is in plain sight): the Titan King's rock as it breaks loose, the Jokester's gift's bob, the Garlic Dip pot's landing, the Signal's drift and fade, and the Red Sole's cube, Zeus's bolt and Leonidas's prop (their bob or rattle). Each is marked in its code ("stage 3's left-overs").
- **The Kraken's tentacle and a few walls**: the tentacle's hit test reads its picture's rotation and squash (the squash tweened on Phaser's time); Gotham's bomb and act 8's and act 9's walls are placed from their pictures.
- **Weak points on the rig**: a foot's hit spots that follow its drawn rig and root (`styleWorld`: the Chariot's hub, live-art spots, 18 calls in 9 files) and the bosses' drawn size (`f.root.scaleX` read as the boss's size, about 50 reads in 25 files, tweened by looks), `getWorldTransformMatrix` reads (14, mostly looks).
- **Textures' sizes**: the tray's faces' widths; the foot's hit shape from its drawn metrics (`FootShape`), which stage 7 needs as data.

### What stages 4 and 5 start from

- **Feet and pizzas are core objects with a view.** `FootState` and `PizzaState` run without Phaser; the kits and the scene still use `Foot` and `Pizza` (the state with its view). Stage 4's kits and stage 5's `Game` take `FootState` / `PizzaState` and send looks; the view half (`f.root`, `f.flash()`, `p.v`…) is what's left to move out of the rules, file by file. A rule that touches the picture says so by going through `.v` once the pass-throughs on `Foot` and `Pizza` are retired.
- **Every later stage must still give identical runs**: the same tables (the parity script compares every field, and the traced tables every step).
- **The core lint rule** covers anything new in `src/core/`: no Phaser, nothing that reaches it, nothing of the page.
- **Clickables are state**: new ones read a state object (`Prop.at` for `hitProp`); a picture is drawn from it, never read by the hit.

## Stage 4: what was built (first part, 2026-11-29, branch core-4)

Stage 4 was done in two parts, as the brief allowed: Part A brings the pizza declarations in line with the toppings' (the kits' moves touch the same files, so it went first), and Part B moves the first coherent part of the kits, the Act 4–6 Legendaries' rules, into the core. Both are pure refactors.

### Part A: pizzas declared like toppings

Every pizza is declared with one builder, with typed names, and declares its perk's effects (stats, tips, table numbers, triggers, rules) beside it; the old central tables (`PERK_STATS`, `PERK_TIPS`, `PERK_EFFECTS`) are indexes built from the pizzas, the triggers' order on each moment kept by `src/data/perkOrder.ts`, and the card text is generated (57 pizzas) or written by hand and checked (111). In full: docs/effects-plan.md, "Pizzas declared like toppings"; how to declare a new one: docs/pizza-plan.md, section 18.

### Part B: the Act 4–6 Legendaries' rules in the core

- **`src/core/legends4.ts`, `legends5.ts`, `legends6.ts`** (were `src/game/pizzaLegends4/5/6.ts`): Pigeon King's Catch, Second Rise, Cathedral Crust; Queen's Glide, Brain Freeze, Kraken's Hoard; Hammy Ha, The Witching Hour, Yeti's Igloo. Plain TypeScript under `effects/core-is-plain`: they work on `FootState` and `PizzaState`, reach the field through a `LegendArena` (the feet, the pizzas, `now()`, the game `clock()`) and the kit through a `LegendHost` (`src/core/legendHost.ts`: strengths, who grants a perk, a hit, a kill, a heal), and their props are plain state objects (`Swoop`, `Risen`, `Glide`, `Avalanche`, `Charge`, `Rewind`, the stones and igloos in the pizzas' flags).
- **Their looks are events the view plays**: each act's `LegendsNLook` interface (in its core file) lists every moment the rules tell the view, with the state objects; `src/game/legendView4/5/6.ts` implement it. The interfaces are written as function properties, so TypeScript checks a view's parameters strictly: a view that needs a foot's or a pizza's picture says so with `footPic` / `pizzaPic` (`src/game/view/pictures.ts`), in plain sight.
- **Picture reads that left the rules**: the pigeon's grip read the foot's drawn metrics through `f.meta` (the same object as the state's `f.shape`: it reads `f.shape.footHeight` now, the same number); a risen dough foot's picture (its art key, origin and scale) is the view's, made as it rises (it was copied into the rule's `Risen`); the pizzas lighting up as the pigeon flies (`perkFired`, a look) is the view's `fired()`, called at the same point, so the cosmetic draws come in the same order.
- **Shared helpers typed for the core**: `ordinaryFoot`/`stoneable` take a `FootState`, `grantsPerk` any `PizzaState`.

### Checks

- **`npm run check`** passes: types, the lint rules' 183 tests (10 new for `effects/typed-pizza-names`), the lint, the golden check (no differences; the pizza text audit, the moment order, every topping picture drawn, the pizza text fit at desktop and phone size).
- **`npm run sim:repeat`** passes: all 4 sets identical, every field.
- **Parity**: 32 tables, 2 runs each (`--runs 2 --waves 15 --shop auto --workers 2`, under `nice`, 10–60 s a table), played on origin/main (c5737d1), after Part A and after Part B, every field compared: **identical, all 76 runs, both times**.

  | Tables | What they cover |
  |---|---|
  | default (Mild, Regular) | the starter tables |
  | timers, timersE | Meteorite, Disco Diner, Steam Bun, Comet Calzone, Siren's Song (plain, enhanced) |
  | kill, killE | Bolognese, Piñata, Cream Pie, Phantom Waltz, Ember Shade; Golden Fleece, Surtr, Skald's Saga, Rinkside Pretzel, Rubber Duck |
  | stomp, stompE (the light bot) | Garlic Bread, Sloppy Joe, Labyrinth, Fondue, Pomodori; Hot Honey, Salmon, Ragnarok, Raclette, Pugliese |
  | smack, smackE | Dragon Fruit, Squid Ink, Snowball, Charybdis, Three-Headed; T-Rex Ribs |
  | wave, waveE | the Forge, Old Town, Seaside Fritto, Moon Cheese, Victory Lap; Pirate, Tuna, Perfect Pie, Kitchen Sink |
  | defence, defenceE (the light bot) | Cream Pie, Fantasma, Oyster, Granite, Sandcastle Sundae; Formaggi, Sicilian, Phantom Waltz, Stromboli, Grandma |
  | aura, auraE | Chicken Pesto, Chorizo, Inferno, Tikka, Burrata; Marinara |
  | stats, statsE | Margherita, Pepperoni, The Golden Pie, Blue Plate, Stargazer (the tips sum, the stats' fold); Napoli DOC, Peel Collector, Speed Slice, Combo King, Arcobaleno (the table numbers) |
  | L1, L4, L7, L10, L13, L16 and each enhanced | the Legendaries L1–L18, three a table, Regular |
  | zombie | the zombie peel, Mild and Regular, 10 waves |
  | hero, god | Superpeel, Batpeel, Flashfoot; Zeus, Poseidon, Athena (Mild) |

- **The derived indexes against the old tables**, item by item (a Node script over Vite's module loader): every trigger in the same order (164), every rule (43), every perk's stats at strength 1 and 1.5 (35), every card text before the generator was switched on (168 × 2).
- **`?dev` play** (own Vite on port 5674 with its own cache, one headless Chrome on 9671): each family's lineup (timers, kill ×2, stomp ×2, smack, wave, defence, aura, L1–L3, L4–L6, L7–L9, L10–L12 plain and enhanced, L13–L15, L16–L18) played by the bot, counting each pizza's moments and each Act 4–6 view call: every family's look played (meteors, comets, the dance, ink, snowballs, whirlpools, bites, embers, ghosts, sand walls, Tikka, Burrata…; the pigeon's swoop and carry, the dough rising and biting, the stones; the hoard growing and scattering; Hammy Ha's charge and beam, the Witching Hour's rewind, the igloos), and Queen's Glide and Brain Freeze's avalanche set off by hand (the glide skated and hit; every ordinary foot frozen in ice, screenshot). No console errors.
- **Screenshots** (desktop 1280×720, phone 844×390): the shop (Your Table's tiles with the longest generated texts, the counter), STATS' pizza perks, the Pizzeria's pizzas (168 tiles, none clipped) and the Pizzapedia; `F.contrast()` clean everywhere, `F.layout()` lists only the pizza tier tabs (by design).
- **Review**: an independent review of the diff. It found nothing that changes play (it checked the order, the folds, the tips, the table loop and the Legendaries' move itself). Fixed from it: a trigger with no line in the moment order now fails the golden check (it would have run last, silently); the text audit checks each side against its own numbers (an enhanced text still showing the plain number is caught; it found Lahmacun's "6 slices" leaning on a coincidence), reads "2,700" as one number and fails an empty text; the rules' card percentages round like the rest of the card; the Look interfaces became strict (above); the indexes are built on first use, not at module load; the lint rule reads its names from the name modules; stale comments.

### What was left after the first part

The rest of the kits, the shared actions and the one-offs' numbers: see "Stage 4: what was built (second part)" below for what the second part did and what's still left.

### What stage 5 started from (after the first part)

- **The Act 4–6 Legendaries' rules are core** and need only a `LegendArena`, a `LegendHost` and a `Look`; stage 5's `Game` provides the first two from its own state, the view keeps the third.
- **Every pizza's behaviour is data on the pizza** (its effects, in its moment order), read by the bus through `perkEffects()`; the Node sim of stage 7 loads them as plain modules (the dev tools already load the pizzas' registry, `src/content/pizzaData.ts`, and the indexes in Node through Vite's module loader).
- **Every later stage must still give identical runs**: the same 32 parity tables (above) and the golden check.

## Stage 4: what was built (second part, 2026-11-29, branch core-4b)

Every kit except the heroes' and gods' now keeps its rules in `src/core/` (plain TypeScript under `effects/core-is-plain`) and its looks in a view. Each one tells its view what to draw through a strict `Look` interface (function properties, as in the first part), and keeps its props as plain state. This part is a pure refactor except for one deliberate fix, Night Shift, which has its own commit (below). As the brief allowed, the split is by whole kits: the hero and god kits are left as they are (below).

### What moved

- **The Act 1–3 Legendaries**: `src/core/legends1.ts` (Nonna's ladle, Silver Service, The First Bake), `legends2.ts` (Big Top Pie, Sandcastle Citadel, Tidal Tiki) and `legends3.ts` (Cosmic Crouton, Roar Roast, Black Olive Hole); their views are `src/game/legendView1/2/3.ts`.
  - Their props are state: `Swat`, `TrayRun`, `Cannon`, `CitadelWall`, `Tide`, `Portal`, `Hole`, `Caught`.
  - Two checks of a picture's `active` gated play (the cannon's barrel and the portal). Each is now the prop's `cut`, set when the scene goes, which was the only thing that destroyed those pictures early.
  - `src/game/pizzaLegends.ts` only builds the seven acts with their views (`LegendKit implements LegendActs`). `pizzaLegends3.ts` is gone.
- **The topping kit**: `src/core/toppingKit.ts` (`KitHost`, plain state and the game clock; `ToppingLook`), with its view in `src/game/toppingView.ts`.
  - Wood-Fired's fireball and Spare Napkin's napkin fly as `Flier` states, on the clock tweens they always had.
  - `Projectiles.ok` became `throwable` (`src/core/targets.ts`).
- **Zombie Outbreak**: `src/core/outbreak.ts` (`OutbreakHost`, `OutbreakLook`), with its view in `src/game/outbreakView.ts`.
  - `canZombify` moved to `src/core/zombify.ts`.
  - A turn still waits for its look to be built, as it always has: the view's `turn` says whether it could build it.
- **The pizza perks' kit**: `src/core/perkKit.ts` (was `src/game/pizzaPerks.ts`).
  - It holds the bus's host, the one-offs (`CUSTOM`), the factors and flags, the table-shaped numbers and the scene's hooks. It reaches the game through a `PerkArena` and a `PerkHost`.
  - Its view is `src/game/perkView.ts`: the named `LOOKS`, every one-off's pictures and the quips' spacing.
  - Its props are state: `Flight`, `Arc`, `Ring`, `Ghost`, `Wander`, `Splat`, `Ember`, `Bridge`, `Chest`, `Held`, `Lost`.
  - The flights (meteors, comets, meatballs, lava bombs, snowballs, Surtr's fireballs) are clock tweens of their state, with the same targets and props as the pictures they used to move. The clock calls `onUpdate` once per prop per target, so a look that draws on each update still draws as often.
  - Each look is told at the point where the old kit drew it, in the same order against the hits and kills, so the cosmetic draws (`crand`) come in the same order as before.
- **The effects vocabulary and the perk bus are typed on the core's state** (`FootState`, `PizzaState`). `src/effects/*` and `src/game/perkBus.ts` no longer name the game's `Foot` and `Pizza`. Where the scene needs a foot's or a pizza's picture, it gets it back through `footPic` / `pizzaPic`.

### The one-offs' numbers on their pizzas, and their card text

- **The numbers.** `Action.Custom` now takes the numbers its one-off runs on, for example `Action.Custom(Custom.Meteor, { hit: Unit.Mult(3) })`, with `Enh(plain, enhanced)` where the two differ.
  - The kit reads them with `num(n, key, enhanced)`. The Forge's and the Saga's ledger bonuses read theirs through `numsOf`.
  - The arithmetic is the same, in the same order, as the literals they replace. Where there was no factor there is now a ×1, and `Unit.Percent(n)` is `n/100`, which equals the old literal.
- **The card words.** `src/game/customCard.ts` gives each one-off its card words, built from its numbers and its trigger's (an Every's seconds, a chance, an Nth). A one-off's words may also speak for a per-hit number declared beside it (`covers`).
- **What moved: 117 pizzas now read generated text (76 before), and 54 keep a hand-written side.** Of the 41 pizzas that moved to generated text, 33 read exactly as before and 8 changed:

| Pizza | Before | After |
|---|---|---|
| Ragnarok Roast | Stompers are frozen, then burned / Stompers frozen 2s, then burned hotter | Stompers frozen 1.5s, then burned 10/s / … 2s, then burned 15/s |
| Rinkside Pretzel Pie (enhanced) | Smacks 8% faster for 3s after a kill | Smacks 7.5% faster for 3s after a kill (what it gives) |
| Granite Crust (plain) | Once a wave a stomp on it turns to stone | Once a wave a stomp turns to stone: 1s |
| Cream Pie Supreme (plain) | Kills leave a pie splat: next foot slips | Kills leave a pie splat: slips for 1s |
| Colossus Forge (enhanced) | +1.5% damage a wave survived (max 60%) | +1.5% damage per wave survived (max 60%) |
| Golden Fleece | Bosses and mini-bosses drop +50% tips | +50% tips from bosses and mini-bosses |
| Frostbite | Chilled or frozen feet take +25% damage | +25% damage to chilled or frozen feet |
| Serpent's Coil (plain) | Once a wave: first diver coiled, held 3s | First diver each wave: coiled 3s |

- **Still hand-written among the old one-offs:**
  - Pirate's Treasure, Arcobaleno, Mystery Meat, Untouchable and Phantom Waltz: their cards show no kit number.
  - Kitchen Sink: its 5% is the borrowers' `sinkPct`, which its quip also uses.
- Every card fits at desktop and phone size.

### Night Shift (its own commit, 292e872: a deliberate fix)

- **The change.** Night Shift now reads `Cond.NightStage` (`src/data/nightStages.ts`), and `Cond.Night` is gone.
- **What moved.** Its +20% now also counts on waves 21–25, 61–65, 71–75, 86–90 and 96–100: the Alpine Lodge, Metropizza Rooftops, Jotunheim, Tartarus and the First Pizzeria, with their boss arenas and the nemesis places on them. No wave lost it.
- **Golden and parity.** Golden shows no differences, because no golden build is on those waves, so nothing was re-recorded. The 15-wave parity tables don't reach those waves either.

### `Action.Fly`: not done, a deliberate change of its own

`Action.Fly(time, hit)` would be one shared flight, its hit landing through `Action.Damage`. It would replace the kits' own flights: the meteor, comet, meatball, lava bombs, snowball, Surtr's fire, the fireball, the napkin and the cannon pie. It would shift seeded runs, for two reasons:
- its hits would go through the shared actions' damage path, with another source, knock and STATS tag;
- the cannon pie would move onto the game clock.

It needs its own change, with the sim run before and after.

### Debt (gameplay that still leans on a view, each as it always was)

- **Big Top Pie's ×8 lands as its picture's 360 ms Phaser tween ends** (`src/game/legendView2.ts`, `cannonFire`'s `land`).
  - It is marked `// phaser-time debt:`, a new listing that the lint rule (`effects/no-gameplay-in-tweens`) accepts for exactly this case.
  - The listing excuses the whole callback, so any new use must be listed here.
  - It moves to the game clock with `Action.Fly`.
- **The Garlic Dip pot's fall** is its picture's Phaser tween of `at` (`src/game/toppingView.ts`), left over from stage 3.
- **Zombie Outbreak's turn waits for its look to be built**: the view's `turn` returns false if it can't build it.
- **Some numbers are still written twice**:
  - the STATS tab (`src/game/buildStats.ts`) writes some one-offs' numbers by hand: the meteor's ×3 and 15 s, the comet's, the Forge's 40, the Gorgon's ×2, the bridge's 40%, the Saga's 3 and Three Bites';
  - Granite's view has its own stone-flash times;
  - Seaside Fritto's and Old Town's quips have their own numbers.
- **The core still imports these from the game** (plain modules, so the lint passes; stages 5 and 7 move them):
  - `legends1.ts` reads `legendDmg` (`src/game/legendary.ts`, which reaches `save.ts`);
  - `legends6.ts` reads `isBossWave`;
  - `perkKit.ts` reads the bus (`src/game/perkBus.ts`), `perkEffects.ts`, `perkStats.ts` and `perkRules.ts`;
  - `outbreak.ts` reads `ZOMBIE_PERK` (`abilities.ts`).
- **A little memory per scene**: the Act 1–2 views keep a map entry for a ladle or cannon cut by the scene going.

### Checks

- **`npm run check`** passes: types, the lint rules' tests (2 new for `phaser-time debt`), the lint (the core rule included), and golden with no differences (the pizza text audit and fit included).
- **`npm run sim:repeat`** passes.
- **Parity.** Short sims (`--runs 2 --waves 15 --shop auto --workers 2`, under `nice`) were compared with origin/main (7eadaf6), every field. There are 44 tables:
  - the 32 from the first part: default, every pizza perk family plain and enhanced, stats, L1–L18, zombie, hero and god;
  - 12 new: the kit toppings (7 tables), the proc toppings (3), and heroes and gods on Regular.

  Results:

  | When | Tables | Result |
  |---|---|---|
  | after the Act 1–3 Legendaries, the topping kit and the outbreak moved | their own | identical |
  | after the perk kit moved | all 44 (108 runs) | identical |
  | after the numbers moved | the pizza families, stats, L1, L7, zombie, one kit and one proc table (48 runs) | identical |

- **`?dev` play** used its own Vite on port 5686 (its own cache) and one headless Chrome on 9686.
  - 19 scenarios were played by the bot: every pizza family, the Norse and odd one-offs, L1–L9 plain and enhanced, the kit toppings and the zombie peel.
  - Every call into the converted views was counted: 168 different look moments played, across every converted kit.
  - The console showed no errors.
- **Review.** One independent review of the diff found nothing that changes play.
  - Fixed from it:
    - Volcano Calzone's slow motion is now called from the core (it was called from the view).
    - The chest's tips come from its place, not its picture's.
    - The lava blast is drawn where the bomb lands.
    - A comet's halo no longer stays in the view's map.
  - Noted, not changed: the debt above.

### What's left of stage 4

- **The hero and god kits** (`src/game/heroKit.ts`, `heroMoves.ts`, `godMoves.ts`): about 4,750 lines and 81 moves and passives, with their choreography inline. Their rules come out of their looks as the other kits' now have, in a part of its own.
- **`Action.Fly`** (above), as its own deliberate change.

### What stage 5 starts from

- **Every pizza, topping, Legendary and the outbreak run in the core.** Each needs only its arena and host (plain state and the game clock) and its `Look`. Stage 5's `Game` provides the first two, and the view keeps the third. The heroes and gods still run in `src/game/`, with their looks inline.
- **Every one-off's numbers are data on its pizza**, read by the kit and by its card words.
- **Every later stage must still give identical runs**: the 44 parity tables above and the golden check.

## Stage 4: what was built (third part, 2026-11-29, branch core-4c)

The last of stage 4: the hero and god kits (`heroKit.ts`, `heroMoves.ts`, `godMoves.ts`: about 4,750 lines, 81 moves and the passives) keep their rules in `src/core/` and their looks in views, as the other kits do since the first two parts. A pure refactor: golden shows no differences, `sim:repeat` passes and the parity runs are identical (below). Stage 4 is done.

### What moved

- **The kit's rules**: `src/core/heroKit.ts`. It holds:
  - `HeroHost`: the game as the moves see it, as plain state. Feet and pizzas are `FootState` and `PizzaState`, there's the peel's place (its state) and the game clock. The save's reads are on the host now: the owned peels, the worn skin, the bosses beaten and a peel's pantheon.
  - Transformations, with their mods, `onHit`, `st` and `wv`.
  - Timed effects, `timed` and `volley`: one copy of each, shared by the heroes and the gods.
  - The foot pickers and the statuses.
  - The registries `MOVES` and `PASSIVES`.
  - `shuffle` and `getRandom`: Phaser's `Shuffle` and `GetRandom`, draw for draw.
- **The heroes' and gods' rules**: `src/core/heroMoves.ts` (with `HeroDirector`) and `src/core/godMoves.ts`, every move and passive as it was:
  - the same hits and statuses;
  - the same `Math.random` draws, in the same order;
  - the same clock tweens and timers, one for one, with the same durations and eases.
- **What the rules tell the views**: three strict `Look` interfaces (function properties, as before):
  - `HeroKitLook`: the shared moments (shout, flash, beam, lightning strike, quip, shake, rumble, sounds, toast, frost, a foot's resize), the transformations' bar and the overlays;
  - `HeroMovesLook` and `GodMovesLook`: each move's and passive's moments, with plain state objects (`Timed`, `Held`, `Gear`, `Flier`, `Construct`, `Roots`, `Portal`, `Spell`, `Stare`; the gods' `Blades`, `Blessed`, `Spellbound`, `Wave`, `Runner`, `Anvil`).
  - A look that draws every frame is told each frame (`…Step`), at the point where the old code drew it. So the cosmetic draws (`crand`) come in the same order as before (see "A leak found" below for why that matters).
- **The views**:
  - `src/game/heroView.ts`: `HeroKitView`, the kit's shared moments, the bar under the meter, the peel's size and the overlays; and `HeroMovesView`, the heroes' looks.
  - `src/game/godView.ts`: `GodMovesView`, the gods' looks: the Kratos Peel's flames, fire rings and blades, the God Peel's halo, Athena's pick.
  - Each view keeps a move's pictures by its state object, and drops them when the move ends.
- **The overlays are core state.** `Overlay` (its spec, its fade-in, alive) is made, faded and killed by the rules; the view draws it (the darkness with its spotlight, tints, scanlines, rain).
  - None of them changes play. What a dark or a storm does to the feet was already each move's own rule, and stays in the core: Night Falls slows the feet outside the spotlight, Speed Force's slow world is `mods.world`, Stormy Weather's rain slows the feet outdoors.
- **Pictures that gameplay read are state now**:
  - the Sun Chariot's and the Golden Boar's place (their hit band), the board, Hawkcrust's dive, the crescent discs, the gavel, the wasp, the squirrels, the trident, Odin's ravens and spears, the apples and Deadpeel's coins: each is a `Flier` or `Runner` the rules move (on the clock tweens they always had), and the view follows it;
  - the passives' pictures that lived in `k.st` (the blades and their chains, Odin's runes, the God Peel's halo and its trail point, Spider-Pan's tingle) are the views' own.
- **Shared constants out of picture files.** `GREEK_HOME` and `HOME_GROUND_BONUS` moved to `src/data/stages.ts` (from `acts/act9.ts`), and `GOD_PEEL` to `src/data/moveNames.ts` (from `peels.ts`).
- **The acts' hero moves** (`src/game/acts/variants.ts`, `gotham.ts`, `leonidas.ts`) work on the core kit. They still draw inline, reaching the kit's view through `heroPic(k)` (`src/game/view/pictures.ts`, beside `footPic`). Stage 6 splits them with their acts (debt, below).

### The debts the brief listed

- **Cleared: the STATS numbers written by hand.** The STATS tab (`src/game/buildStats.ts`) reads the older one-offs' numbers from their pizzas' declarations, through `oneOff(perk, id)` (`src/core/perkKit.ts`). That's the action's numbers and its trigger's seconds and Nth; the kit's `numsOf` uses the same lookup. The numbers it reads:
  - the meteor's ×3 and 15 s;
  - the comet's ×4 and 12 s;
  - the Forge's 1% and 40;
  - Three Bites' 3rd and 2nd;
  - the Gorgon's ×2 and 3 s and 5 s;
  - the bridge's 40%;
  - the Saga's 3%.

  Every tile prints as before.
- **Left: Big Top Pie's ×8** still lands as its picture's 360 ms Phaser tween ends (`legendView2.ts`, the `phaser-time debt` listing). Phaser's time isn't the game clock's: the clock slows with hit-stop, slow motion and Speed Force, and Phaser's tween doesn't. So moving the landing shifts any run where one of those falls inside the flight. It can't stay identical; it goes with `Action.Fly`, as planned.
- **Left: the Garlic Dip pot's fall** is still its picture's Phaser tween of `at`, and a smack reads `at`. That's the same reason: on the clock, a smack during a hit-stop or a slow motion in the 520 ms fall would meet the pot at another height. It goes with the same deliberate change.

### Debt (new or still open)

- **The acts' hero moves draw inline** (`variants.ts`, `gotham.ts`, `leonidas.ts`) through `heroPic(k)`. Gotham's split boomerang still checks its picture (`img.active`), and the Ghost of Sparta's ember aura keeps its image in `k.st`, both as they always were. They move with stage 6.
- **The core still imports from the game**: `heroKit.ts` reads `traced` (`src/game/packTrace.ts`, plain).
- **Everything else listed after the second part still stands**: the outbreak's turn, the numbers written twice in Granite's view and two quips, and the core's other imports from the game.

### A leak found (not changed): the camera shake draws on the gameplay random sequence

Phaser's camera shake rolls its offsets with `Math.random` every frame it shakes. So any shake gated by a cosmetic draw (Heat Vision's `crand() < 0.3`), or a shake started a frame earlier or later, moves every gameplay draw after it.

- Our first pass drew Heat Vision's scorch marks after both beams' hits, instead of after each beam's. That changed the order of the cosmetic draws, and it showed: the Superpeel's runs differed. Drawing them where they were made the runs identical again.
- It's why every look here is told where the old code drew it.
- The fix belongs to stage 5: the shake drawn on the cosmetic generator, as `Fx.emit` already does for particles. That fix will shift seeded runs once.

A second, older wobble showed while checking: on the original code (2c10272), Regular's god table `G2r` isn't repeatable. Aphrodite's and Persephone's seed-2 runs changed between two plays of the same table on the same code: 593 against 601 game seconds, and 597 against 603. They change with the order the two Chrome windows take the jobs in. Played on their own, in either order, they repeat. So a run still depends on something outside its seed. It needs finding, and `sim:repeat` doesn't cover it yet.

### Checks

- **`npm run check`** passes: the types, the lint rules' 211 tests, the lint (the core's rule on the three new core files) and golden with no differences (1,262 builds, the text audits and fits).
- **`npm run sim:repeat`** passes: all 4 sets identical, every field.
- **Parity.** Short sims (`--runs 2 --waves 15 --shop auto --workers 2`, under `nice`, about 3 minutes a table) were played on 2c10272 and on this branch, and every field compared:
  - 25 tables, 396 runs;
  - every hero and god peel, the God Peel and the Spartan Sandals, on Mild and on Regular (2 seeds each);
  - the variants and nemesis peels (Ghost of Sparta, Superpeel Prime, Iron Pan Infinity, Thor Unleashed, Odin Ascended, Zeus Unbound, Shield of Liberty, Symbiote Pan, Amazon Queen, the Dark Kneader, Leonidas, Hot Gates);
  - three Endgame peels;
  - the default tables.

  | Pass | Result |
  |---|---|
  | first | 393 of 396 identical. The 3 Superpeel runs differed (the scorch order, above). |
  | after the fix | Superpeel identical. Persephone's one run differed in `G2r`. |
  | `G2r` again, on the original code | The original code isn't repeatable there: see the wobble above. Persephone's run matches the original code played in the same job order (603 s both). The table differs from that second base play only in Aphrodite's run, which the original code also varied on. |

  No other table showed a difference.
- **`?dev` play.** Own Vite on port 5640 with its own cache; one headless Chrome on 9640.
  - Every registered move (106, the acts' variants and Endgame moves included) was fired in a live wave, with each call into the three views counted.
  - Every move played its looks: its own moments, the bar, the shouts and the overlays (dark, tint, scanlines, rain). The one move with no kit-view call is Shield of Liberty: its look is the shared projectile's.
  - Every peel with a passive (85) was set and ticked.
  - The console showed no errors.
  - Screenshots at desktop (1280×720) and phone (844×390): Night Falls' darkness and spotlight, Stormy Weather's storm and rain, Awesome Mix's scanlines, Radar Sense's darkness under the feet.
  - `F.contrast()` and `F.layout()` came back clean at both sizes.
- **Review.** One independent review of the diff found no gameplay difference: every move, passive, draw, clock tween and number was checked against the old files. Fixed from it:
  - Speed Force's view entry is now dropped when the transformation ends;
  - a foot's resize no longer sets its size from the view: the picture follows the state through `Foot.drawSize`.

### What stage 5 starts from

- **Every kit runs in the core**: the pizzas, toppings, Legendaries, the outbreak, and the hero and god kits. Each needs only its host and arena (plain state and the game clock) and its `Look`. Stage 5's `Game` provides the first two, and the view keeps the third. What's left of the game's rules in `src/game/` and `src/scenes/` is the scene's own (stage 5), the bosses and acts (stage 6, with the acts' hero moves) and the projectiles.
- **The camera shake's draws** come off the gameplay sequence in stage 5, as a deliberate shift with its own before-and-after sims. The `G2r` wobble needs finding first.
- **Every later stage must still give identical runs**: the 44 parity tables of the second part, the 25 hero and god tables above and the golden check.

## Stage 5: what was built (2026-11-29, branch core-5)

Four of the five slices, each its own commit and a pure refactor: golden shows no differences and `sim:repeat` passes after every one. As Tron decided for this stage (the fast lane), there were no parity or balance sims; a parity pass waits for the end of the split. The fifth slice, the peel, is left as a part of its own (below), with the kits' hosts that hang on it. A sixth commit is the deliberate shift: the camera shake on the cosmetic generator.

### The shape

- **`Game` (`src/core/game.ts`)**: the run (`Run`), the table (`pizzas`), the field (`feet`, `clickables`), the wave (the plan and its counters, the boss, mini-boss and second bar, the events, the orders, locked lanes, the retreat, the minion pool, the paused spawns, the hurry), the place and backdrop (`location`, `backdrop`: the heroes' and the fights' rules read them), the game clock, the kits (made by the scene with their views, held by the `Game`), the tallies, momentum, the hero goals' bookkeeping, the guard stats, the peel's ability, the hit-stop and slow-mo, combat's counters, and the run's flow flags (`over`, `paused`, `inUpgrade`). Its rules are in one file per slice: `lanes.ts`, `waves.ts`, `combat.ts`, `shop.ts`, `saves.ts` (each a class over the `Game`: `game.lanes`, `game.waves`, `game.combat`, `game.shop`, `game.saves`). It runs without Phaser or the page (`effects/core-is-plain`).
- **The scene owns one** (`scene.core`, made in its constructor and `reset()` at each run's start, as the scene's own fields were). The scene's Arena (what the fights and events call) passes on to it: `spawn`, `spawnExtraBoss`, `hitPizza`, `damageFoot`, `lockLane`, `retreat`, `order`, `hurry`, `inWave`, `layoutPizzas`. These are the host interface the bosses reach the core through until stage 6, not wrappers to remove: stage 6 gives the fights the `Game` directly.
- **`F` and `P`**: `Game<F extends FootState, P extends PizzaState>`. The scene's `Game<Foot, Pizza>` hands in its feet and pizzas with their pictures, so its own code keeps full types; the core only uses them as `FootState` and `PizzaState`. The Node sim of stage 7 uses `Game<FootState, PizzaState>`. Feet and pizzas are made by the host (`makeFoot`, `makePizza`: the picture is the view's).
- **`GameLook`**: what the view is told, each called where the scene drew it, so the cosmetic draws (`crand`) come in the order they always did. The effects layer as `FxLook` (the `Fx` calls the rules made, one for one), a foot's flash, blush and tint, the HUD's bars, banners and toasts, the sounds, and named moments where a look did more than one thing or drew its own randomness (the kill's JACKPOT or OUCH, a soggy pizza's drops, a scorch, a shiny's call-out, the waves' and bosses' arrivals, the place's music and backdrop, the shop's screen and windows, a pizza's drop-in and layout, enhancing, milestones).
- **`GameHost`**: what the core reaches that isn't in it yet, each named for what it does (the list is the debt below).
- **Randomness** (`src/core/rng.ts`): `rng.play()` (the gameplay stream), `pick` and `shuffle` (Phaser's `GetRandom` and `Shuffle`, draw for draw, `pick`'s null for an empty list included). `play` reads the page's `Math.random` at each draw, which the sim and golden seed, so every draw stays where it was; stage 7 gives it its own seed. Every `Math.random()` in `src/core/` is `rng.play()` now (the kits' too). The tweens' and timers' lint rule counts `rng.play()` as a gameplay draw (1 new test).

### What moved, by slice

1. **Waves, lanes and spawns** (`lanes.ts`, `waves.ts`): every lane function (the table's lanes, spans, the boss's reach and covered lanes, blocked, used and free lanes, `assignLane`, `laneTick`, `pickTarget`, `relane`, `laneFor`, `bumpForSummon`, `lockLane`, `retreat`, `order`); `beginWave`, the wave's banner text, `spawnBoss`, `spawnMini` and its escort, `spawnFoot` (elites, shinies, lanes, the first-sighting card), the fights' `spawn` and `spawnExtraBoss`, the boss hand-over, `spawnTick` (war bands, swarms, the mini-boss, events, the golden foot, a boss's reinforcements), `checkWaveEnd`, `waveClear` (feats, the clear bonus, regrowth, freshness, the flow on), `afterEvents`, `tickFreshness`, `thawPerks`, the place (`showLocation`'s state). `Clickable` and `labelOf` moved to `src/core/clickables.ts`; `PEEL_HEATS` and `SHINY_FOOT_CHANCE` to `src/data/difficulty.ts`; the hero goals' events are typed on `FootState`.
2. **Smacks, damage, kills, stomps** (`combat.ts`): what a smack reaches (the scene keeps the input's gate and the peel's swing), `hitFoot`, `dealDamage` (with `DamageOpts`, `AUTO_SOURCES`), `glance`, `chain`, `killFoot`, `explode`, `bossDown`, `addScore`, `onStomp` (every defence in its order), `applyStomp`, `pizzaDestroyed`, `hitPizza`, `damageFoot`.
3. **The shop and its commands** (`shop.ts`): the open shop's state (`Shop.cur`), the shop a Continue resumes into, the heal and rebake prices' climb, the pick window's latch; the `ShopState` built from that state alone; the screen's buttons as commands (`buy`, `reroll`, `heal`, `healPizza`, `slots`, `slotsTake`, `rebake`, `reheat`, `movePizza`, `reorder`, `buyPizza`, `golden`, `next`, and `open`); the deal, prices, Clearance, Stockroom Key, Buy One Get One, Pick and Peel Roulette's draws, Pizza Slots' draws and prizes, the counter's offers and specials, a topping's one-time effects as it's bought, the free consumable, the milestones; the table's pizzas (`addPizza`, `placeNewPizza`, `layoutPizzas`). The screen's element, its windows, the STATS tab and the wait for the next stage's art pack stay the view's.
4. **Saves and snapshots** (`saves.ts`): `snapshot`, `restore` (with the perks' and Legendaries' own state and the stage's feat, which the scene restored after it), `save`.

### Hidden reads of the scene, moved with it

The fights, live backdrops and dev tools that reached the scene's private state by a cast now read `scene.core`: the fights' `SceneBits` (Act 7's gangs' spawns, the Persians' lanes and smack damage, Act 9's home ground, which swaps the ability, and its events, Act 10's peel and wave, the act 7, 8 and Gotham bosses' run, backdrop and ability, Gotham's tips, `nzkit`), Act 1b's smack damage (a gameplay number: with the read broken it would have fallen back to 10), the live backdrops' boss checks and `'core' in scene` (13 backdrops tell a fight scene by it), the finale's feet and peel, the balance sim (its damage, slice-loss and shop bookkeeping wrap the core's own methods, so the core's calls to itself go through them as the scene's did), `?dev`'s bot and tools, golden, the effects audit, the boss lab, the trailer and the prebuild's measure.

### Found, kept as it was

- **Surtr's sword** (`src/game/bosses/act8.ts`) read `ability.trigger.t`, which abilities don't have, so with any ability equipped it threw as the sword rose. Fixed after stage 5 (2026-11-30): it reads `ability.kind`, so a meter peel is told to fire on the flash and the others strike the rune, as the caption always meant.

### Debt

- **What the core still reaches through the host** (`GameHost`), and the stage that moves each:
  - the bosses' director (`attach`, `afterDamage`, `phaseCount`, `moveOf`, `onSmacked`, `brainOf`, `pierces`, `onStomp`), the content's hooks (`parry`, `hit`, `spare`, `kill`, `steal`, `scorch`, and `wave` for a place), the acts' hero feet (`heroFootDmg`, `heroFootStomp`), the phase cards and banners (`phaseCard`, `phaseBanner`), victory and ACT COMPLETE: stage 6;
  - the peel (`stunPeel`, `slowPeel`, `footTick`: magnets pull the pointer), the stats (`recompute`), Peel Roulette's options and the swap (`rouletteOptions`, `swapPeel`), possession's picture (`possess`): stage 5's peel part;
  - the projectiles (`blindMiss`, `clearThrows`), the events' flyers and the hero sightings (`startWaveEvent`, `signal`, `sightingChance`, `sightingDue`), the event drops and peel unlocks (`rollDrop`, `peelAchievements`, `peelAchievementsSoon`, `shinyPeel`, `placePeelNear`: `src/game/peels.ts` reaches the art), the finale's buyout flag (`takeBuyout`), the first-time cards (`introCard`, `newFootCard`, whose slow-down is a page timer, as it always was), the art's warming and eviction, the dev smack log: they move as their modules split (stage 6 for the events and fights' props; stage 7 finds what's left);
  - `realNow`: the hero goals time the player in real time (as the run timer); `realTimer`: Pizza Slots' reels stop on a page timer; `shown(f)`: a lane reads whether a boss's picture is showing (as it always has). Each is a read of the page or the picture that stage 7's Node test needs answered (the sim's host can answer them from state).
- **Still in the scene, still rules** (the peel's part of stage 5; moved since: see "Stage 5: what was built (the peel's part)" below): the peel's place, stun, slow and the slam stamp; the ability runner (`fireAbility`, `runEffects`, `applyAbilityEffect`, `abilityTargets`, `slamFired`, `peelSlam`, `peelTick`, `syncPeelBus`, `peelAt`, `chargeMeter`, `swapAbility`, `swapPeel`, `rouletteOptions`); the passives (cutters, olives, the garlic aura, burns, stink, regrowth: the cutters' and olives' hits ride their pictures' places and a clock tween of the olive's picture); the stats (`computeStats`, `recompute`); `footTick`'s rules (the magnet, the medic, the mark); the second chance; the world's step itself (`worldStep`: the hit-stop and slow-mo are the core's state now, the step still the scene's). And the brief's last point for this stage: **the kits' hosts and arenas** (the perk kit's, the topping kit's, the outbreak's, the heroes', the peel bus's) are still built by the scene; they lean on the peel's runner and the stats, so they move with that part.
- **Still the scene's**: the HUD's per-frame reads, the cards and pause, the end-of-run screens. They're the view's by the plan.

### Checks

- **`npm run check`** passes after every slice: the types, the lint rules' tests (212: one new for `rng.play()`), the lint (`effects/core-is-plain` over the six new core files) and golden with no differences (1,286 builds after the rebase, the text audits and fits).
- **`npm run sim:repeat`** passes after every slice: all 4 sets identical, every field.
- **`?dev` play** (own Vite on port 5633 with its own cache, one headless Chrome on 9633, under `nice`): a Regular run from wave 1 played by the bot to wave 6 (the wave 5 boss, Bigfoot, among them), a card bought in the wave 3 shop through the core's command, the run saved, the page reloaded and the run continued into its WELCOME BACK! shop with the same tips and table, and on into the next waves; a Hot kit start at wave 14: reroll, heal, the reorder and a move, a counter pizza bought (the swap window), Next Wave, and the bot on into the Clown King's fight. No console errors or warnings.
- **Review**: one independent review of the whole diff, method by method against the old scene, looking for gameplay differences. It found no difference in the moved rules (the waves, lanes, combat, shop and saves, the looks' order, the draws, the resets, the sim's wrappers, Act 10's overrides of the smack and slam). It found three readers of the scene's old fields that the sweep had missed, all fixed in the slice they belong to:
  - **Act 8's trolls** (`src/game/acts/act8.ts`, `relaneTo`) read `assignLane` and `laneCache` off the scene behind a guard, so a troll's sniff to the pizza under the peel silently stopped (a gameplay difference that golden and `sim:repeat` don't reach). It reads the core's lanes now, as the Persians' do;
  - `?dev`'s `F.saveScenario()` (`src/dev.ts`) read `snapshot` off the scene: it reads `core.saves.snapshot()`;
  - the golden runner (`scripts/golden/run.mjs`) waited for the scene's `run` (its full 10 s, every time): it waits for `core.run`.
- **Rebased** onto origin/main (bbc2569: Act 10's Legendaries). Its hooks in the scene's code moved with the code: the Proprietor's Deed in the shop's deal, prices and buy (`src/core/shop.ts`), the echoes' tips, the Sole Proprietor's feat and the Very First Slice's last stand in combat (`src/core/combat.ts`), the slice's save (`src/core/saves.ts`); its core file's draws are on `rng.play` too.

### The camera shake on the cosmetic generator (its own commit: a deliberate shift)

- **The change.** Phaser's camera shake rolls its two offsets from `Math.random` every frame it shakes (found in stage 4's third part). Its update now runs under `cosmetic()` (`installCosmeticShake`, `src/systems/cosmeticText.ts`, installed in `main.ts` beside the text keys), as `Fx.emit` does for particles: a shake is only ever a look, and its numbers come from the cosmetic generator.
- **This shifts seeded runs once**, as stage 1's text keys did: from the first shake of a seeded run (the first crit, big stomp or boss arrival), the gameplay draws after it come in another order than before. Nothing a player sees changes (the shake looks the same). A run no longer depends on how many frames a shake ran for, which a cosmetic draw could gate (Heat Vision's scorch marks) and the frame rate could move.
- **Checked**: ten shake updates in a live game drew no `Math.random` and twenty cosmetic numbers. Golden shows no differences (it plays no frames). `sim:repeat` passes: each run repeats itself, its numbers a new seed in effect. As Tron decided, no before-and-after sims for it: the parity pass at the end of the split starts from this.
- **Left as listed debt, for stages 7–8**: the `G2r` job-order wobble (Aphrodite's and Persephone's Regular seed-2 runs change with the order the sim's two Chrome windows take their jobs in: see stage 4's third part). The Node sim takes Chrome's job order out of it.

### What stage 6 starts from

- **The run's state is the core's** (`scene.core`): a fight reaches the field, the wave and the run through its Arena, which passes on to the `Game`; stage 6 gives each act's fights the `Game` (its lanes, waves, combat and shop) and the director's calls go off the host.
- **Every look a rule calls is a named moment**: a fight's view can listen to its beats the same way (`GameLook` is the pattern).
- **The peel's part of stage 5 comes first if it's done before stage 6** (done: see below; it's independent of the fights): the peel's state and runner, the passives, the stats and the kits' hosts into the `Game`, then the step (`Game.step`).
- **Every later stage must still give identical runs** against this one (the shake's shift included): golden and `sim:repeat`, and the parity pass Tron will run at the end of the split.

## Stage 5: what was built (the peel's part, 2026-11-30, branch core-5b)

The last slice of stage 5: everything "Stage 5: what was built" listed as left for the peel's part moved into the `Game`, so stage 5 is done. A pure refactor: golden shows no differences and `sim:repeat` passes. As Tron decided (the fast lane), no parity or balance sims: the parity pass waits for the end of the split. It's one commit for the code: the runner, the stats, the passives and the step call each other in both directions (the runner's procs come from the stats, the stats sync the peel bus and the cutters, the step runs all three), so no part of it builds on its own.

### What moved

- **The peel** (`src/core/peel.ts`, `game.peel`): where it is (`pos`) and where the player aims it (`pointer`: the mouse, the pad, a lane; magnets, Act 9's charioteer and Act 10's black hole pull it), its stun and slow (`stun`, `slow`, and `follow`, its step: real seconds, as before), the slam's stamp (`lastSlam`, the fights' `slammedAt`); the commands `aim(x, y)` and `moveTo(x, y)`.
  - **The runner**: `fire` (the ability, its visual's hit list, Freeze Frame and Cajun Shrimp on a meter ability), `run` and `apply` (every action kind the peel plays, the shared targets' cache), `targets` (every target kind; `random` and `blast` shuffle on `rng.play`, Phaser's `Shuffle` draw for draw), `at` (where a peel moment goes off), `charge` (the meter, or a timed passive brought forward), `tick` (an automatic ability on a full meter, then the bus's step for the ability and the procs), `syncBus` and `busHost` (the peel bus's host).
  - **The Peel Slam and the meter**: `slam` (the player's press: a meter ability, or the Classic's slam landing 230 ms later on the game clock), `slamFired`.
  - **Swaps**: `begin` (the run's peel and ability, the slam's mode and wording, `slamless`), `swapPeel` (Peel Roulette), `swapAbility` (Shape-Shift), `rouletteOptions` (its draws on `rng.play`: Phaser's `GetRandom` per ability and `Shuffle`, as before, including the 99-card count `recompute` asks for).
- **The stats** (`src/core/build.ts`, `game.build`): `compute` (the ledger: the build, the peel's always-on stats, the kit's and perks' modifiers, the Ghost) and `recompute` (the freshness caps, the procs at their levels on the peel bus, the cutters and auras, the shop's situational toppings), with `chainToppings` (the goals read it) and `procs`.
- **The passives** (`src/core/passives.ts`, `game.passives`): the orbiting cutters (their count, orbit and cooldowns: their places were always worked out from the peel's, now they're the state the pictures follow), the olives (a pizza picked on `rng.play`; the flight is a clock tween of an `Olive` state the picture follows, where it was a clock tween of the picture itself), the garlic aura and Tarte Flambée's heat, burns and a held shield snuffing them, stink, cheering, a foot's pace, regrowth; and `footTick`, each foot's upkeep: the magnet (it pulls `peel.pointer`), the medic (`rng.play`), Tandoori's mark. The timers that always carried over between runs (the orbit, the olives' and the garlic's) still do.
- **The kits' hosts** (`src/core/hosts.ts`): `toppingKitHost`, `outbreakHost`, `perkKitArena` and `perkKitHost`, `heroKitHost`, the peel bus's (`peel.busHost`), and `runView` (what the goal trackers see). The view makes each kit with its look and hands it the host from here.
- **The step** (`Game.step`, `Game.advance`): the whole world step as `worldStep` had it (the lane caches, hit-stop, slow-mo and Speed Force, the heroes and goal trackers, the peel, the clock, spawns, lanes, perks thawing, the feet, the fights, the passives, the STATS pace, momentum and its tip, the perks, the peel's tick, the props, the outbreak, the kit, the combo, the wave's end), and the accumulator that turns a frame's real time into fixed steps (`advance` returns how far the world is into its next step, for drawing the feet between). The frame's other core work: `timeRun` (the run timer, real time, and its stop on the victory screen: `timerStopped`), `sweepClickables` (dropping long-dead targets, real time, as before: its timers carry over between runs, as they always did) and `addClickable`.
- **Also moved**: the Ghost's possession (`Game.possess`: its flags, its looks, the stats), the world's slow motion (`Game.dramatic`), a new run's start (`Game.begin`: the Pizzeria's Head Start, Preheated Oven, endless, the perks' start, Endless+'s seed, a dev start's kit, all on `rng.play`), and the feet leaving at the run's end (`Game.feetLeave`, on `rng.play`).

### `GameHost` and `GameLook`

- **Gone from `GameHost`**: `stunPeel`, `slowPeel`, `possess`, `footTick`, `recompute`, `rouletteOptions`, `swapPeel` (the core's own now).
- **New in `GameHost`**, each a read or a part of the game that isn't the core's yet: the fights' step (`director.update`), the content's per-foot moment and its answer to a new ability (`content.footTick`, `content.abilityChanged`: the acts, stage 6), the acts' hero feet's per-foot moment (`heroFootTick`: stage 6), the thrown props (`throwAt`, `stepThrows`: `src/game/projectiles.ts`, which still draws its fallback target on Phaser's `GetRandom`), whether a window is open (`modalOpen`), the peels the roulette may deal and a god's pantheon (`unlockedPeels`, `peelExists`, `pantheon`: `src/game/peels.ts` reaches the art), and `devError`.
- **New in `GameLook`**, each told where the scene drew it, so the cosmetic draws come in the order they always did: the step's (`footStep`, `slowTweens`, `sortFeet`, `momentumTip`, `styleLive`, `shinyGlint`), the peel's (`peelTint`, `peelFx`: the ability visuals' events, typed on the view's feet; `abilityPlayed`, `peelSlam`, `slamLands`, `frost`, `abilityReady`, `slamLabel`, `heroSounds`, `peelLook`, `peelSwapped`, `borrowedLook`), the passives' (`cutters`, `cutterAt`, `garlicAuras`, `garlicPulse`, `olive`, `oliveAt`, `oliveLanded`, `cheering`, `burning`, `stinking`) and `crusts`. A look that draws its own randomness (a sparkle now and then) draws it in the view.

### Readers of the moved fields, moved with them

Searched across the repo (the bosses, acts, live backdrops, kits, dev tools, the sim, golden, the trailer and the scripts):

- **Act 2b's hot-water bowl** read and wrote the scene's `peelSlowT` (it melts a slow): it reads the core's `peel.slowT`. With the read broken it would have silently stopped melting.
- **Act 9's charioteer** and **Act 10's black hole** pulled the scene's `pointer`: they pull `core.peel.pointer`. **Act 9's home ground**, **Act 9's statues** (`src/game/bosses/act9.ts`), **Act 8's frost** and **Act 10's** eaten pizzas called the scene's `recompute`: they call `core.build.recompute()`. Act 10's own overrides of the scene's `smack` and `peelSlam` still work: both are still the scene's input commands. The core's own calls to `possess` (a boss down, a pizza destroyed) now skip the scene's guard for a fight's timer after the scene has gone; the core only runs while the scene does, so it never applied to them.
- **The live kit's eyes** (`src/game/liveKit.ts`) followed the scene's `peelPos`: they follow `core.peel.pos`.
- **The balance sim and `?dev`'s bot** set the scene's `pointer` and `peelPos` (`core.peel.moveTo`) and called its `recompute`; `?dev`'s ending preview held the scene's `timerStopped`; golden and the effects audit called `computeStats` (`core.build.compute()`); the trailer moved the pointer and synced the cutters (`core.passives.syncCutters()`).
- `HitRec` (the ability visual's hit list) and `PeelFxData` (now generic on the foot) are the core's types; `src/game/abilityFx.ts` and `src/game/peelFxEvents.ts` use them.

### What the scene still holds

`GameScene` (2,105 lines, from 3,110) steps the `Game` (`advance`, `timeRun`, `sweepClickables`), sends it the player's input as commands (`aim`, `moveTo`, `smack`, `slam`, the shop's), and draws: its host and look, the HUD, the cards, the screens. What it still holds as rules is debt:

- **The input's gate and aim**: `smack` checks the run is on and the peel isn't stunned before sending the smack (and plays the swing), `padInput`'s aim assist and lane picking. By the plan these are the view's input; stage 8's bot sends the same commands.
- **The wave events' host** (`startWaveEvent`: an event's tips, heal, meter, crusts, the mimic, its drop, its first sighting) and the drops (`rollDrop`): they move with the events' flyers (stage 6).
- **The run's end and the second chance** (`gameOver`'s bookkeeping: the bests, the crusts, milestones and peels earned; `useSecondChance`: the crusts paid, the pizzas revived, the feet sent off, the wave again), **the victory and ACT COMPLETE screens' flow** (`victory`, `actComplete`, `leaveRun`: the run's flags and saves) and the run's goals (`beginRunGoals`, `runSummary`): stage 7's Node test plays a run to its end and needs them in the core.
- **The first-time cards and phase cards** pause the game (`fightCard` sets `core.paused`); the NEW FOOT card's slow-down is a page timer (as before): stage 7.
- **The fights' Arena** (`freezePerk`, the guard on `possess` for a fight's timer after the scene has gone, and the rest of the Arena's pass-throughs): the host interface the bosses reach the core through until stage 6.
- **A new run's set-up in `create`** around `Game.begin`: the table (the lineup, `randomLineup` from the title screen) and the restore's call, a dev kit start's wave (`run.wave`), when the first wave or shop opens (on the game clock), a resumed shop's free rerolls and `endingShown`, the hero goals' first wave and tips, the `runStart` event, the finale's buyout flag: stage 7 (a `Game` that starts a run on its own).

### Debt (new or still open)

- **What the core reaches through the host**, and the stage that moves it: the bosses' director (now with its step), the content's hooks (now with the per-foot moment and the ability change), the acts' hero feet, the phase cards and banners, victory and ACT COMPLETE: stage 6. The projectiles (`throwAt`, `stepThrows`, `blindMiss`, `clearThrows`), the events' flyers and sightings, the drops and peel unlocks (`unlockedPeels`, `peelExists`, `pantheon`, `rollDrop`, `peelAchievements`, …), the first-time cards, the art's warming: as their modules split (stage 6 for the events and props, stage 7 for what's left). `modalOpen`, `realNow`, `realTimer` and `shown(f)` are the page's or a picture's reads that stage 7's Node host answers from state.
- **The projectiles' draws** (`src/game/projectiles.ts`: the fallback target and a pick on Phaser's `GetRandom`, the clutter, arcs and bows on `Math.random`) are on the gameplay stream but not through `rng.play`: the same draws, as always; they move with the projectiles.
- **Everything listed after the first four slices still stands** (the `G2r` job-order wobble for stages 7–8 among it).

### Checks

- **`npm run check`** passes: the types, the lint rules' tests, the lint (`effects/core-is-plain` over the four new core files, the timers' and tweens' rules over the olive's clock tween) and golden with no differences (1,286 builds, the text audits and fits).
- **`npm run sim:repeat`** passes: all 4 sets identical, every field.
- **`?dev` play** (own Vite on port 5655 with its own cache, one headless Chrome on 9655, under `nice`): Regular runs from the wave 2 shop with Orbiting Cutter, Olive Launcher, Garlic Breath and Chili Flakes, a card bought through the shop's command, then waves played by the bot:
  - Marble Run (a meter peel) fired three times, each landing (`lastSlam` moved) and dealing its damage;
  - Neon Pulse (a timed passive peel) going off by itself;
  - the Classic's Peel Slam pressed three times, its damage filed as the slam's;
  - the cutters, olives, garlic and burns all dealing their damage (the STATS tally);
  - Peel Roulette's draw and a swap to Emerald Grove, Shape-Shift borrowing Marble Run and handing it back, a stun (its grey and its end) and a slow (the peel trailing the pointer), the Ghost taking a pizza and letting go;
  - the run saved in its shop, the page reloaded, the run continued into its shop with the same wave, tips, toppings, table and peel, and on into the next wave.

  No console errors.
- **Review**: one independent review of the whole diff, method by method against the old scene, looking for gameplay differences and missed readers. It found no gameplay difference (the order of statements, draws and looks; what resets per run and what carries over; the sim's wrappers; Act 10's overrides) and no missed reader. Fixed from it: the tweens' lint rule names the peel's new commands (`charge`, `fire`, `slam`, `swapPeel`, `swapAbility`…) as gameplay; a stale comment on `possess`; this section's list of what `create` still holds and the projectiles' draws.

### What stage 6 starts from

- **The run is the core's**: the `Game` holds the run, the table, the field, the wave, the peel, the stats and every kit's host, and steps itself (`Game.step`). A fight reaches it through its Arena, which passes on to the `Game`; stage 6 gives each act's fights the `Game` directly, and the director's calls (its step included) go off the host.
- **The fights' readers of the core** (the `SceneBits` casts in `src/game/acts/` and `src/game/bosses/`) read `scene.core`: stage 6 turns each into the fight's own handle on the `Game`.
- **Every later stage must still give identical runs** against this one: golden and `sim:repeat`, and the parity pass Tron will run at the end of the split.

## Stage 6: what was built (part 1, 2026-12-02, branch core-6a)

The fights' frame, and the first half of Acts 1–2's fights: the twelve fights of Stages 1–6 (`act1a`, `act1b`: the Head Waiter, Bigfoot, the Chimney Sweep, the Iron Heel, Sandcastle Sam, King Honk, the Short-Order Shoe, T-Rex Toes, Ice Skate Ivy, the Colossus, the UFO Toe and the Cosmic Croc) moved whole into the core. A pure refactor: golden shows no differences and `sim:repeat` passes after every commit. As Tron decided (the fast lane), no parity or balance sims: the parity pass waits for the end of the split. `act2a` and `act2b` (the other twelve) are part 2.

### The frame (its own commit)

- **The director is the core's** (`src/core/bosses/director.ts`, `game.director`): every boss's phases, moves and hooks, as `src/game/bosses.ts`'s `BossDirector` had them, statement for statement. `GameHost.director` is gone: the core calls its own director. The fights in the core get the `Game` as their arena; the fights not moved yet are made by the host and run with the scene as theirs (`GameHost.fights`: `make(id)` and `arena`). What it showed is `GameLook`'s: `bossAttached` (the picture's size for the squashes), `bossPhased` (the phase's sound, flash, shake, rumble, aura and the transform's rearing up, which still kills the boss picture's tweens through the scene's tween manager, as before), `bossEmbers`.
- **The brain and what every fight shares as data** (`src/core/bosses/brain.ts`): `Brain<A, F, P>` (generic on its arena), `PhaseCard`, `PhaseShow`, `Every`, `auraFor`, `heatScale`. `src/game/bosses/kit.ts` takes them from there for the fights not moved yet (its `Brain` is `Brain<Arena, Foot, Pizza>` plus `cardArt`).
- **The core's fight kit** (`src/core/bosses/kit.ts`): `heat`, `rnd` (on `rng.play`), `laneOf`, `mark`, `hitProp` (its state, `PropState`, is what the smack reads and the picture follows), `dropOn`, `windup`, `hitWindup`, `shield`, `twin`, `takeLane`, `retreat`, `bossMove`. Their looks are `src/game/view/bosses/kit.ts`, from the kit's beats.
- **Beats** (`src/core/bosses/beats.ts`): each fight declares its beats as a union generic on the foot and pizza (`HeadWaiterBeat<F, P>`…) and tells them with `g.look.boss(fight, beat)`. A fight's choreography is a `Choreo<Beat, Arena>`: one player per beat, checked complete by the types, registered by name (`choreo('headwaiter', {...})`) in its view file. `BossViews` (`src/game/view/bosses/index.ts`, `scene.bossViews`) plays each beat, then tells anything listening (`on(fight, beat, fn)`): live backdrops listen there, never to the scene's events.
- **`Game` gained** `bossPhases()`, `heatCount()` and `freezePerk()` (its look `perkFrozen`); the scene's Arena passes on to them. The Arena has the `Game` itself (`a.core`), for the fights and acts not moved yet in place of `SceneBits` casts.
- **Readers of the scene's old director, moved with it**: Act 7's Doom sets its phase count (`director.setPhaseCount`), Gotham's mini reads it (`phaseCount`), the trailer's `brainOf`, and the Surtr, Fenrir and Jörmungandr backdrops' phase counts (`scene.core.director`).

### The move script (`src/core/bosses/script.ts`)

A move written in order on the game clock:

```ts
move(g, f).to({ y: p.surfaceY + 4 }, 220, 'Quad.In').if(() => f.alive).do(land).go();
move(g, f)
  .to(() => ({ y: f.y - 70 }), 220, 'Quad.Out') // worked out as the step starts
  .if(() => f.alive && v.alive) // ends the script here otherwise
  .to(() => ({ x: v.x, y: vy - 30 }), 480, 'Back.In')
  .do(bite) // outcomes and beats
  .to({ y: HOVER_Y }, 500, 'Back.Out', { delay: 350 }) // a wait folded into the tween, as `delay:` was
  .go();
```

- `to(props, ms, ease, { delay })` tweens the script's target (the boss, or any state object: `move(g, prop.at)`); `hop(to, ms)` is `to({ x, y })`; `wait(ms)` is `clock.after`; `do(fn)` runs an outcome or tells a beat and goes straight on; `if(test)` ends the script when it fails; `hit(p, slices, label)` takes slices unless the pizza's gone; `go()` starts it, `stop()` ends it where it is.
- **Each step starts as the one before ends**, as the chains of `onComplete` it replaces did (a tween added as the last completes starts on the clock's next tick), so a chain moved onto it keeps every step where it was. A chain's `delay:` stays the step's own `delay`: two steps (`wait`, then `to`) would lose the rest of the tick between them and shift the step.
- (`then` is a name the lint forbids: it makes an object a thenable; the step is `do`.)

**For the next acts, a fight moves like this:**
1. Copy the brain into `src/core/bosses/<act>.ts` with `g: FightGame` for `a`: `a.allFeet()` is `g.feet`, `a.alivePizzas()` `g.alivePizzas()`, `a.spawn` `g.waves.spawn`, `a.hitPizza` `g.combat.hitPizza`, `a.damageFoot` `g.combat.damageFoot`, `a.stunPeel` `g.peel.stun`, `a.slowPeel` `g.peel.slow`, `a.peelPoint()` `g.peel.pos`, `a.now()` `g.clock.now`, `a.slammedAt()` `g.peel.lastSlam`, `a.cancelHurry()` `g.hurryT = 0`, `a.hurry` `g.hurry`, `a.setMinions(x)` `g.minionPool = x`, `a.lockLane` `g.lanes.lockLane`, `a.retreat` `g.lanes.retreat`, `a.heat()` `g.run.heat`, `a.freezePerk` `g.freezePerk`, `a.bossMove` the kit's `bossMove`, `f.meta` `f.shape`, `f.setSize(m, ms)` `f.sizeMul = m` and a beat, `clockOf(a.sc)` `g.clock`, `Math.random()` `rng.play()`, `Phaser.Utils.Array.Shuffle` `shuffle`, `Phaser.Math.Clamp` a `clamp`, the kit's helpers the core kit's.
2. Every look (`a.quip`, `a.sfx`, `a.fx.*`, `a.shake`, pictures, `f.tint`, `f.setPhaseAura`, `f.root`, scene timers) becomes a beat named for what happened, told where the look was, carrying the numbers and state objects its look reads; the look goes into the fight's `choreo` in `src/game/view/bosses/<act>.ts` unchanged. Pictures are kept in the view's `WeakMap`s keyed by the beats' state objects. A clock tween of a picture with a gameplay `onComplete` (a foot leaving: `onComplete: () => w.destroy()`) becomes a core counter tween with the same duration, delay and ease plus a beat, told just before it, whose look tweens the picture on the clock.
3. State the old code kept on a picture becomes the fight's own (`plates.length` → `plates`, `glintImg` → `glinting`, a prop's texture → `prop.setKey`).
4. Watch the scene's `tweens.killTweensOf`: it kills game-clock tweens too (and those of a picture's aliases). A kill that stopped a gameplay tween becomes the core's own `stop()` (the kit's drop stops its fall); one that only stops looks stays in the view.
5. Register it in `src/core/bosses/fights.ts` and its view in `src/game/view/bosses/fights.ts`, delete it from `src/game/bosses.ts`'s registry, and search the repo for its readers.
6. Play every phase in the boss lab on Mild and Hot, counting the beats each phase told (below).

### What moved, by fight

- **The Head Waiter**: the lane hold (the `act1a` beats `hold`/`unhold`: the shake is drawn each step, after the feet), the tray toss (now `src/core/bosses/trayToss.ts`: the tray's place, face and drawn width step on the clock and the 'tray' beats draw it; Waiter Walt's fling in `src/game/acts/trattoria.ts` uses it too), the deliveries (their walk, path, hand-over, heal and drop), the service round, the waiters' bows. `GuardSnap` carries its faces' widths (`kw`, `bw`), which the tray's hit shape read off its textures. The Trattoria's oven flares on the 'tray' beats `landed` and `batted` (it listened to the scene's `tray-clang`).
- **Bigfoot**: Big Step's ring (`BigStep`: its time, window and clicks are state; the view draws them each step), Ground Pound's trap (a core prop whose texture follows its build), the twin and its block. The slam and the trap's snap-and-rise are move scripts.
- **The Chimney Sweep and Sandcastle Sam**: the covers (soot and sand columns: core props, the feet under them held at the top), the chimneys (their bricks and places), the hop, the walls, High Tide's pour (a 380 ms counter tween; its picture tweens beside it).
- **The Iron Heel**: Power Blast (the launcher's slide, passes and reload are `Blast` state; the rockets 380 ms counter tweens), the vents (their places on `rng.play`), the overheat, the pistons (`Piston`) and rockets.
- **King Honk**: the honk, the shuffle (its leap a move script; the decoys' and the King's sizes are state, `sizeMul`, and their pictures follow: `sized`), the pies (`Pie`), the splats.
- **The Short-Order Shoe**: the hand's reach and jolt (state; the hand a core prop following it), its sleeve and whip-back (the view's), the retreat.
- **T-Rex Toes**: the dinos (their dash, frames and dust as state and beats; the run line, shadow and blink are the view's own timers on the clock), Snack Time (its lunge a move script, the snack's removal a counter tween), the roar and its second stomps.
- **Ice Skate Ivy**: the snow (its freezing timer is the core's, each flake a beat), the axel and its boosts.
- **The Colossus**: the shell's pieces and chips, the parry (`glinting`, `stance`), the plates (a count; their pictures on him the view's), the blacksmiths (their walk, wind-up pose, swing, blows and leaving).
- **The UFO Toe**: the saucers' holds and hops, the beams (their hit box worked out as Phaser's rectangle did).
- **The Cosmic Croc**: the gravity flip (a look: the camera's turn and the pointer kept fresh are the view's, as the player's input is), the meteors (the kit's `dropOn`), the black hole's pull.

### Debt (new or still open)

- **The other twelve fights** (`act2a`, `act2b`: moved in part 2) and every later act still run through `GameHost.fights` with the scene as their arena, with `src/game/bosses/kit.ts`'s helpers (the core kit's, their pictures inline): part 2 moves Act 2's, later parts the rest; then `GameHost.fights` and the old kit go.
- **A cosmetic draw that times a removal**: the T-Rex's frightened feet leave after a delay the view draws (`crand() * 300`: the `flee` beat's `delay`), as they always did. They're dying already (off the field), so nothing a player does reaches them; a fixed delay is a deliberate shift for the parity pass to judge.
- **Hand-offs from pictures** (as stage 3's tray): the tray toss starts where the shield piece is drawn and is as wide as its textures (`GuardSnap`); the Head Waiter's salver swings in from where the carried tray is drawn (`handOver`'s `from`, filled in by the view: it only goes to the guard's look). Stage 7's Node host answers them from state.
- **A look's numbers in the state's bag**: a boss's picture size for the squashes (`f.brain.baseSX`, `baseSY`) is written by the view (`bossAttached`, King Honk's `shuffled` and `solved`), because Act 7's fights read and write it there. It moves into the view's own map with Act 7.
- **The view's kills reaching the clock**: the director's transform look (`bossPhased`) still stops the boss picture's tweens through the scene's tween manager, which reaches the game clock (and the foot's `anim` tweens, its alias), as it always did.
- **One fight's pictures at a time**: the Colossus's glint, parry shield and blacksmith's line and the Cosmic Croc's readable-texts pass are kept at the act1b view's module level (as each fight's closure kept them, one fight at a time); a fight ending without its `onDeath` would leave them stale (Save & Menu clears the director, so none does).
- Everything listed under stage 5 still stands.

### Checks

- **`npm run check`** passes after every commit (the frame, act1a, act1b and this one): the types, the lint rules' tests (212), the lint (`effects/core-is-plain` over `src/core/bosses/`, the tweens' and timers' rules over the views) and golden with no differences (1,286 builds, the text audits and fits).
- **`npm run sim:repeat`** passes after every commit: all 4 sets identical, every field (the default table to wave 6 plays the Head Waiter's and Bigfoot's waves; act1's table to wave 15 the first three stages' fights).
- **Boss lab** (own Vite on port 5644 with its own cache, one headless Chrome on 9644, muted, under `nice`; a driver that launches each phase as the lab does, closes its card, plays it by smacking props and the boss and counts every beat each phase told): every phase of every moved fight on Mild and Hot, and the minis' third and the bosses' fourth phase on Extra Hot. Every move fired and played its look and sounds, with no console errors: the Head Waiter's tosses, bats, deliveries (seen, walk, hand-over and heal, recall), service, short-staffed and MORE STAFF; Bigfoot's ring (hits and misses, crushed), trap (built, snapped, pounded) and twin; the Sweep's soot, hops, chimneys and bricks; the Iron Heel's Power Blast (backfire, wrong lane, the beam), vents and steam, overheat, pistons, valves, presses and rockets; Sandcastle Sam's walls and High Tide; King Honk's honk (and its interruption), shuffles, pies (blocked and splatted) and wipes; the Short-Order Shoe's hand (cancelled and to go); the T-Rex's dinos, Snack Time and roar; Ivy's snow, frostbite, axels and boosts; the Colossus's cracks, parries, blacksmiths and plates; the UFO Toe's beams and twin; the Cosmic Croc's meteors (smashed and landed), the gravity flip and the black hole (closed and failed). Waiter Walt's flung trays (the core's tray toss) in the Head Waiter's waves. The phase cards are the fights' data, unchanged (Bigfoot's phase 2 card previewed). Screenshots at desktop size (1600×900): `shot-*.png` (Big Step's ring, Power Blast's launcher, a delivery, a blacksmith's line, the gravity flip, Snack Time, King Honk's decoys, the UFO's two beams) and `lab-*.png` (each phase mid-play), in the session's scratchpad.
- **Review**: one independent review of the whole diff, statement by statement against the old fights, kit, tray toss, director and Waiter Walt, and a search of the repo for readers of what moved. It found no gameplay difference (every draw, clock tween and timer, outcome and kill in the same place and order) and no missed reader. From its notes: the T-Rex's list of markers now lets go of the ones whose time has run out (it only grew; looks only).
- **Rebased** onto origin/main (the Pizzeria upgrades and the Golden Menu on the effects API: no file in common) and checked again.

### What part 2 starts from

- The frame is done: the director, the brain, the kit, beats and `BossViews`, the move script. Part 2 moves `src/game/bosses/act2a.ts` and `act2b.ts` (Dough Boy, Nonna's Slipper, the Pigeon King, the Gargoyle, the Jellyfish Flip-Flop, Kraken Toes, Milkshake Max, the Queen of the Rink, the Lumberjack, the Yeti Ski Boot, the Zombie Loafer and the Phantom King) by the recipe above. Their own helpers (`act2a`'s `drop`, `counter` and `ticker`; `act2b`'s `laneFall` and the Loafer's outbreak) move with them; the old kit's `throwAtPeel` and `screenSplat` join the core kit when a moved fight first needs them. `act2b`'s hot-water bowl reads `core.peel` through a cast: it becomes `g.peel`.
- **Every later part must still give identical runs** against this one: golden and `sim:repeat`, and the parity pass at the end of the split.

## Stage 6: what was built (part 2, 2026-12-02, branch core-6b)

The rest of Acts 1–2's fights: the twelve fights of Stages 7–12 (`act2a`, `act2b`: Dough Boy, Nonna's Slipper, the Pigeon King, the Gargoyle, the Jellyfish Flip-Flop, Kraken Toes, Milkshake Max, the Queen of the Rink, the Lumberjack, the Yeti Ski Boot, the Zombie Loafer and the Phantom King) moved whole into the core by part 1's recipe, one commit a file. A pure refactor: golden shows no differences and `sim:repeat` passes after every commit. As Tron decided (the fast lane), no parity or balance sims: the parity pass waits for the end of the split. Every fight of Acts 1–2 is now the core's; `src/game/bosses/act2a.ts` and `act2b.ts` are gone.

### What moved

- **The act's own helpers.** `act2a`'s drop (the kit's `dropOn` with a hook for what else a landing does, its own start height, sounds and the reticle fading with it), its counter (the flock and cracks left: a `Counter` the view's badge follows) and its ticker are `src/core/bosses/act2a.ts`'s, their looks the `act2a` beats. `act2b`'s lane fall (`laneFall`, `Fall`: the column, chevrons and shadow are the `act2b` beats' looks, the chainsaw's buzz still on `rng.play`) and `Bin` are `src/core/bosses/act2b.ts`'s.
- **The core kit gained** `throwAtPeel` (`Thrown`: its flight on the clock, the picture following it to the end, as it always did, even batted away) and `screenSplat` (`ScreenSplat`), their looks `src/game/view/bosses/kit.ts`'s.
- **Dough Boy**: the dough balls (the act's drop), the rising (its call-out every other time, `rise`).
- **Nonna's Slipper**: the rolling pin (`RollPin`: its roll, knock-back and frames are the ticker's, the frames through the prop's `setKey`; its squash, ghost and dust the view's), the slippers, the peel snatch (`Snatch`: the reach, the swing, the tug of war and its meter are state the view draws each step; the peel thrown at a pizza is a 450 ms counter tween, its picture tweened beside it).
- **The Pigeon King and the Gargoyle**: the bombs, the flocks and wards (the counters), the swoops, the stone form (its fissures the view's: their paths were always a cosmetic draw), the storm.
- **The Jellyfish**: the dim, charge and glow (the halo, sign and tint drawn each step from the `glowing` beat). The tint it last put on is the view's own (it was `f.brain.jellyTint`, a look's number in the state's bag).
- **Kraken Toes**: the splash (the act's drop, with the freshness), the tentacle grab (`Tentacle`: its sway worked out on the clock, its rotation as Phaser's `angle` setter wraps it, square again after a smack as the old `steady` left it), the ink (`Ink`: its arc on the clock, its dribble the view's).
- **Milkshake Max**: the bowl and the warm-up (`Bowl`, drawn each step), the brain freeze, Bottoms Up (`Straw`). The hot-water bowl melts a slow through `g.peel.slowT` (it was a `SceneBits`-style cast).
- **The Queen of the Rink**: the pucks (`throwAtPeel`), the shuffle (the pizzas' new places are set in the core; the view rolls their pictures there), the speed dash.
- **The Lumberjack and the Yeti**: Timber, Double Chop, the icicles, snowballs and the avalanche (lane falls and `throwAtPeel`).
- **The Zombie Loafer**: the shared fight (`LoaferFight`, now kept per `Game` rather than per scene), the bite, the zombies (`Zombie`: their art, `ZombieLook`, is the view's, kept by the zombie), the spreading bites, the morph into a second Loafer (the bitten foot's fade is a 120 ms counter tween), the cough and the sick pizza (`Cough`, `Sick`: the cloud's flight a 500 ms counter tween). The groan the sick pizza shouts is still drawn on the gameplay stream, as it always was.
- **The Phantom King**: the Fade's whoosh, the echoes (their moves: the wind-ups, the throws with `throwAtPeel`, King Honk's pie's `screenSplat`, the Cosmic Croc's meteor with the kit's `dropOn`; an echo's size is its state's `sizeMul`, drawn by the view), the possession, the curse's hops (`Stir`) and the exorcism.

### Readers of what moved

Searched across the repo (the bosses and acts not moved yet, the live backdrops, the kits, dev tools, the sim, golden, the trailer and the scripts):

- **Act 8** (`src/game/bosses/act8.ts`, still on the scene) used `act2b`'s `laneFall` and `Bin`: the scene-arena `laneFall` moved, as it was, into the old kit (`src/game/bosses/kit.ts`), beside the other helpers of the fights not moved yet; `Bin` is the core's.
- **`GameScene`** keeps the Phantom King's echoes' art (`ECHO_IDS`): from the core file.
- No live backdrop listens to these fights (none of them emitted on the scene's events); the balance sim and the bot read what they always did (`f.brain.marked`, `f.brain.echo`, the clickables).

### Debt (new or still open)

- **Hand-offs from the view** (as stage 3's tray and part 1's `GuardSnap`), each as it always was, for stage 7's Node host to answer from state: Nonna's tug of war reads the mouse (the `tugAim` beat fills `Snatch.ptr` from the pointer: the player's input, not the peel's aim); the Kraken's tentacle's hit shape reads its drawn height (`Tentacle.sy`, the rise and the squeeze are Phaser tweens of the picture); Milkshake Max's straw drops in on a Phaser tween of its state (`Straw.st.k`, as before: the prop's place follows it).
- **The Phantom King's possession** goes through the core's own `possess`, which skips the scene's guard for a timer after the scene has gone (as stage 5 noted for the core's other calls): the clock only runs while the scene does, so it never applies; stage 7's Node host has no scene to guard.
- **A drawn pace in a look's timing**: the Zombie Loafer's zombie art (`ZombieLook`) and the puff and groan after a bite run on the scene's real time, as they always did (looks only; they check the fight's state before they play).
- **The fights not moved yet** (Act 7 on, the nemeses) still run through `GameHost.fights` with the scene as their arena and the old kit's helpers (now with Act 8's `laneFall`); part 3 moves the Titan King and Jörmungandr's rig, then the rest by act; then `GameHost.fights` and the old kit go.
- Everything else listed under part 1 and stage 5 still stands (none of part 1's debt was these fights').

### Checks

- **`npm run check`** passes after every commit (act2a, act2b and this one): the types, the lint rules' tests, the lint (`effects/core-is-plain` over the two new core files, the tweens' and timers' rules over the views) and golden with no differences (1,286 builds, the text audits and fits).
- **`npm run sim:repeat`** passes after every commit: all 4 sets identical, every field. (Its sets stop at wave 15, so none plays these fights: the boss lab and the review are their check.)
- **Boss lab** (own Vite on port 5671 with its own cache, one headless Chrome on 9671, muted, under `nice`; part 1's driver, counting every beat each phase told): every phase of every moved fight on Mild and Hot, and the minis' third and the bosses' fourth phase on Extra Hot, played twice: smacking props and the boss, and again without a smack, so the misses land too. Every move fired and played its look and sounds, with no console errors: Dough Boy's balls (smashed and landed) and rising; Nonna's rolling pin (stopped and flattened), slippers, and the peel snatch (thrown at a pizza, and won back by pulling the mouse away: real mouse moves sent to the page); the Pigeon King's bombs, flock, ward and exposure; the Gargoyle's swoops, stone form (cracked, broken and run out), storm and ward; the Jellyfish's charge, glow, stings and HIT NOW; the Kraken's splashes, tentacles (freed and dragged under) and ink (blocked and landed, the freshness lost); Milkshake Max's bowl (warmed up, a freeze melted and stopped, a freeze landed), Bottoms Up (snapped and slurped); the Rink Queen's pucks (batted and landed), shuffles and dashes (interrupted and landed); the Lumberjack's saws and axes (smashed and landed); the Yeti's icicles, snowballs and avalanches; the Zombie Loafer's bites, zombies, a second Loafer on Hot and up, the cough (sick, munching, cured) and the cure at the end; the Phantom King's Fade, echoes (their throws, splats, wind-ups, banished), possession, the curse's hops and the exorcism (a slam landing). The phase cards are the fights' data, unchanged. Screenshots at desktop size (1600×900) in the session's scratchpad (`core-6b/`): `lab-*.png` (each phase mid-play), `shot-nonna-tug.png`, `shot-milkshake-bowl.png`, `shot-phantom-exorcised.png`, `shot-loafer.png`.
- **Review**: one independent review of the whole diff, statement by statement against the old fights and kit, and a search of the repo for readers of what moved. It found no gameplay difference (every draw, clock tween and timer, outcome and kill in the same place and order; the tentacle's rotation and the Loafer's `g.feet.includes` check equivalent to the pictures they replace) and no missed reader; its notes are in the debt above (the hand-offs, and the possession's guard below).

### What part 3 starts from

- Acts 1–2 are the core's: twenty-four fights by the recipe in part 1. Part 3 moves the Titan King (`src/game/bosses/titanking.ts`, `titanDevour.ts`: the heaviest of the rest) and Jörmungandr's rig (`jormRig.ts`, with Act 8's Jörmungandr), then the rest by act (Act 7, 8, 9, 10, Gotham, Kratos, the comics' minis, Leonidas), their live backdrops onto beats (the Cheetoe, the Jokester, the Titan King, the Sole Unbound and Xerxes scenes listen to the scene's events today). When Act 8 moves, the old kit's `laneFall` goes with it (onto the core's).
- **Every later part must still give identical runs** against this one: golden and `sim:repeat`, and the parity pass at the end of the split.

## Stage 6: what was built (part 3, 2026-12-03, branch core-6c)

The two heaviest fights left: Kronos the Titan King (with his head's DEVOUR) and Jörmungandr with his rig, moved whole into the core by part 1's recipe, one commit a fight. A pure refactor: golden shows no differences and `sim:repeat` passes after every commit. As Tron decided (the fast lane), no parity or balance sims: the parity pass waits for the end of the split. `src/game/bosses/titanking.ts` and `titanDevour.ts` are gone, and so is Act 8's Jörmungandr (`src/game/bosses/act8.ts` keeps Fenrir, Thrym and Surtr).

### What moved

- **The nemesis kit's shared rules** (`src/core/bosses/nzkit.ts`, fight 'nzkit'): the arena swap (`enterArena`, `leaveArena`: the `Game`'s `backdrop` is set in the core, the backdrop's crossfade, the grade and the music are the 'arena' beats' looks; `always` crossfades in Act 8's way, which never checked what was up), the entrance (the drop on the clock, its crash a beat, the 500 ms to the boss landing), `hitSoft` (HANGING ON! a beat) and `once`. Their looks are `src/game/view/bosses/nzkit.ts`, with the nemeses' shatter (its slow-mo beat is the core's `g.dramatic`, which only sets the slow-mo and so may come before or after the looks) and the countdown ring. The nemesis fights not moved yet keep `src/game/bosses/nzkit.ts`.
- **Kronos** (`src/core/bosses/titanking.ts`): TIME EATER (the hourglass is the core kit's `hitProp`; its flip, ticks and sand ring are the 'glassUp' beat's), the Hoplites, DEVOUR's brain side, the whole of TITAN UNCHAINED: the stride to his seat, the two pull chains (`Pull`: anchor, hp, shake, the weak link's place), the clickables on the weak links and along the chains, the rocks (`Rock`: its fall a clock tween of `at`, paused by a blow), the crumble's start and stop (its cracks, dust and rumble are the view's own, as they always were), the pull's countdown, the rip (`Rip`: its torn end tweened along the table on the clock, the pizzas it crosses crushed; AGAIN when a perk brings pizzas back), the shield (`Dome`; its countdown, its window, the slam when it runs out), the chain blades (`Swing`: their swing on the clock, hanging, pierced), his blocks and his death. State the old fight kept on pictures is the fight's own: whether the crumble, the shield's countdown and the dome are up (`crumbling`, `shieldUi`, `tk.dome`), a blade's being done (it read `run.box.active`). The `Titan` object is what the view reads (the part of phase 3, the pulls, the dome).
- **DEVOUR** (`src/core/bosses/titanDevour.ts`): the head's timeline, stepped on the clock as it was: the rise and sink, the pull along the path (`u`, the whack's hiccup), the springs a whack sets off (they tilt and jolt the head: its hit shape), the mouth's opening (the jaw's drop is the hit shape too), the choke, the chomp, the spit and the leftover's landing (the slices taken then). The head's picture, the pizza carried along its path, the particles, the lane shade and the inhale's sound are `src/game/view/bosses/titanDevour.ts`, played from 'devourStep' (the first half of the old step: the lane, the sound, the spawners and the particles) and 'devourDraw' (the second: the pizza, the head painted, the ring and its counter), with the spit and the landing between them where they always were. The leftover lands when the old picture-guarded block would have run: the pizza's picture is gone only when its state is `removed`.
- **Jörmungandr** (`src/core/bosses/jormungandr.ts`): the head (`Head`: its place and pose, eased each step), its cycle (`Cycle`: wait, tell, rise, up, dazed, bite, breath, dive), the frost breath and the pizzas it froze (a set; the rime on each is the view's, kept by pizza), the coil (`Squeeze`), the venom (the core kit's `throwAtPeel`), the recoil and his death. The head's mouth and aim (`mouthOffset`, `aimTilt`, `HEAD_S`, `HEAD_TILT`) are the core's; the rig that draws him is the view's (`src/game/view/bosses/jormRig.ts`, moved from `src/game/bosses/`). The reticles are the core kit's `mark`, tinted by the view (`markImage`).
- **The phase cards' art** for a fight in the core comes from the registry's `CARD_ART` (`src/game/bosses.ts`): Kronos's `titanFightArt`, the serpent's `jormCardArt` (now in its view file).

### Readers of what moved

Searched across the repo (the fights not moved yet, the live backdrops, the kits, the dev tools, the sim, golden, the trailer and the scripts):

- **The Titans' Prison** (`src/content/art/scene-titanking.ts`) listened to the scene's events ('titanking-glass', '-devour', '-pull', '-shield'): it hears the beats through `BossViews` now ('glass', 'devour' with its x, 'pullOn' and 'crumbleStop', 'shieldRoar'). Its lip follows the core's `ridgeAt`. The beats it hears tell nothing else in their choreography (or tell it first, with no cosmetic draw between), so its draws come where the old events' did.
- **The trailer's Kronos shot** (`src/trailer.ts`) heard 'titanking-devour' for the head's x and called the brain's `dev.devour` with the scene: it hears the 'devour' beat once and calls the dev hook with the `Game` (the pull's optional length kept). A preview of the shot (`F.trailer('p_', false, { from: 20.75, to: 25.5, every: 30 })`) renders the head rising, breathing in and being whacked.
- **The Surtr, Fenrir and Jörmungandr backdrops** read the director's phase counts from the core (part 1); Jörmungandr's still does, so nothing changed there. **`src/game/laneShade.ts`** (King Leonidas's shield wall) reads the lane the head marks, a view's mark as before.
- `src/game/bosses/kratos.ts` no longer registers Kronos; Act 8's `brains` no longer has Jörmungandr. No dev tool, sim script or test read the dev hooks or the rig.

### Debt (new or still open)

- **Hand-offs from the view** (as stage 3's tray and parts 1–2's), each as it always was, for stage 7's Node host to answer from state: the pull chains are laid by the view where his sky chains hang (his foot's live art: `f.styleWorld`), each with a cosmetic shake, so the weak link's place and the chain's curve the smacks read are handed back on each step's 'chainsTick' beat (`Pull.wx`, `wy`, `cv`; the chain's start, `Pull.anchor`, on the 'chain' beat); a rock's x is jittered by a cosmetic draw (the 'rockAim' beat fills `Rock.x`); a rock breaks loose on a Phaser tween of its state (`Rock.at.y`, in the view, as it always did); Jörmungandr's fight waits for his rig to be built (a time-budgeted build: `Serpent.ready`) and his head's hit shape is the head as drawn, its smacked-back snout and swung jaw (`Serpent.dist`, the foot's `distanceTo`).
- **The view's own timers on the clock**, where the old fight put them (the hit counters' follow, the ripped chain's follow, the death's sand bursts): looks only, but in the clock's list in the same order as before. A view clock timer needs no gameplay of its own; stage 7's Node host has none.
- **The arena swap's backdrop check**: the old swap did nothing without the scene's backdrop; the core sets the `Game`'s `backdrop` whether or not a view shows it (the game scene always has one, so nothing changes there; a host without a backdrop would differ, and the heroes' NIGHT rules read `backdrop`).
- **A look's timing in the brain**: Kronos's next boast is due when the view says (`next` on the 'taunt' beat: a cosmetic draw, as it always was); the fight's art being ready (`tk.artReady`) is the view's word, though nothing in the rules reads it.
- **The scene shutting down mid-DEVOUR** used to finish the devour through the scene's shutdown event, lane and boss included; the view now lets go of its pictures and its sound then, and the core's devour is left with the run (the clock is cleared and the lanes reset with the next run's `reset`).
- **The fights not moved yet** (Act 7, the rest of Act 8, Acts 9 and 10, Gotham, Zeus and the rest of Kratos's Tartarus, the comics' minis, Leonidas) still run through `GameHost.fights` with the scene as their arena and the old kit's helpers; the old `src/game/bosses/nzkit.ts` stays for the nemeses not moved yet.
- Everything else listed under parts 1 and 2 and stage 5 still stands (none of it was these fights': the director's transform look still stops the boss picture's tweens through the scene's manager, for every boss).

### Checks

- **`npm run check`** passes after every commit (the Titan King, Jörmungandr and this one): the types, the lint rules' tests, the lint (`effects/core-is-plain` over the four new core files: the head's geometry and the fight's art sizes come from content files that reach no Phaser), and golden with no differences.
- **`npm run sim:repeat`** passes after every commit: all 4 sets identical, every field. (Its sets stop at wave 15, so neither fight is played: the boss lab and the review are their check.)
- **Boss lab** (own Vite on port 5673 with its own cache, one headless Chrome on 9673, muted, under `nice`; part 1's driver counting every beat each phase told, with Kronos's fixed three phases): every phase of both fights on Mild and Hot (Kronos's on every heat are the same three; Jörmungandr's third on Extra Hot), smacking and again without smacks, and the dev hooks to reach each move. Every move fired and played its look and sounds, with no console errors. Kronos: the entrance, the hourglass (smashed, and run out: TIME EATEN), the head (choked and SAVED!, and the chomp, spit and DEVOURED! landing), the chain pull (the links lit with their counters, clanks, heaves, rocks smashed and landed, both chains snapped), the rip when the pull ran out (the run lost under it), the shield (raised, its countdown, blocks, the banner), the blades (hanging, hit, pierced, too slow), the shield dropped and back (BACK, SPARTAN!), his death. Jörmungandr: the hiss, the surfacing, the bite and the frost breath (frozen pizzas and their rime, melting when eaten), the recoil and daze, the coil (squeezed, released), the venom (batted back, and landed on the peel), the dives and plunges, his death and the location back. The phase cards are the fights' data and show their art (Kronos's phase 3 and Jörmungandr's phase 2 previewed with `F.phaseCard`). Screenshots at desktop size (1600×900) in the session's scratchpad (`core-6c/`): `lab-*.png` (phases mid-play), `shot-titan-devour.png`, `shot-titan-pull.png`, `shot-titan-blade.png`, `shot-jorm-frost.png`, `shot-jorm-coil.png`, `shot-jorm-death.png`, `card-*.png`, and the trailer's Kronos frame `shot-trailer-kronos.jpg`.
- **Review**: one independent review of the whole diff, statement by statement against the old fights, the old kits and Act 8, and a search of the repo for readers of what moved. It found no gameplay difference (every outcome, guard, gameplay draw, clock tween and timer in the same place and order, the cosmetic draws in the same order, the arena's listeners hearing the beats where the events fired) and no reader left on the old modules, events or hooks. From its notes: the fight's own screens (the countdowns, the crumble, the hidden sky chains) were kept per scene in the view, so a run quit mid-fight could hand a stale one to the next: they're kept by the fight now, as its closure kept them; the comments that placed Kronos's and Jörmungandr's fights in the old files point at the new ones; the rest is in the debt above (the pull chains' start, the view's own clock timers, the arena swap's backdrop check).

### What part 4 starts from

- Acts 1–2, the Titan King and Jörmungandr are the core's, with the nemesis kit's shared rules (`src/core/bosses/nzkit.ts`) ready for the other nemeses. Part 4 moves the rest by act, by part 1's recipe: Act 7 (`act7.ts`: its Doom sets its own phase count; `f.brain.baseSX`/`baseSY` move into the view with it), the rest of Act 8 (Fenrir, Thrym, Surtr: with them the old kit's `laneFall` goes onto the core's, and the Surtr and Fenrir backdrops keep reading the director), Act 9, Act 10, then the nemeses (Gotham, Zeus and Kratos's Tartarus, the comics' minis, Leonidas: the Cheetoe, Jokester, Sole Unbound and Xerxes scenes listen to the scene's events today and move onto beats as Kronos's did). When the last moves, `GameHost.fights`, the old kit and the old nemesis kit go.
- **Every later part must still give identical runs** against this one: golden and `sim:repeat`, and the parity pass at the end of the split.

## Stage 6: what was built (part 4, 2026-12-03, branch core-6d)

Act 7's four fights (Lex Lugtoe, Doomstomp, Ultoe and Thanfoot) and the rest of Act 8 (Fenrir's Paw, Thrym the Frost King and Surtr) moved whole into the core by part 1's recipe, one commit an act. A pure refactor: golden shows no differences and `sim:repeat` passes after every commit. As Tron decided (the fast lane), no parity or balance sims: the parity pass waits for the end of the split. `src/game/bosses/act7.ts` and `act8.ts` are gone; their act files in `src/game/acts/` are the acts' feet (the comic layer, the gangs, the trolls and the rest), not fights, and stay where they are.

### What moved

- **Act 7** (`src/core/bosses/act7.ts`, its choreography `src/game/view/bosses/act7.ts`, fights 'act7', 'lexlugtoe', 'doomstomp', 'ultoe', 'thanfoot'). The act's shared moments are the 'act7' beats: the splash-page entrance (the drop on the clock, its landing the `slammed` beat), the death burst (`g.dramatic` in the core, the burst a beat), the minis' music and the stage's coming back, and each boss's last line. The speech bubbles and impact words are the act's comic layer (`src/game/acts/act7.ts`), which the view calls.
  - **Lex Lugtoe**: the price (state, `Lex.price`: still drawn on the gameplay stream every 3 s, as it always was) and the price tags that read it (the view's, drawn each step from the `tags` beat, with his chatter), SOLD and the case's drop (the case a picture keyed by its `Case`), the padlock (the core kit's `hitProp`), the lane lock and perk freeze, the case broken or lifted, the armour sealed in phase 3.
  - **Doomstomp**: his phase count (`g.director.setPhaseCount`, the core's director, as part 1 left it), the rampage (its hops are clock tweens of the boss as before; the roar line is a gameplay draw, passed to its beat), the bone quake (its spikes the kit's props), the knockouts (the phase change's squash stopped through the scene's tween manager in the `ko` and `rise` beats, at the same place as before, so it reaches the foot's `anim` clock tweens as it always did; he grows by `sizeMul` and his picture follows: `drawSize`), and the last life: the spare hook (`doomSpare(g, f, source)`, which `src/game/acts/act7.ts`'s `spare` calls with the scene's `Game`), the daze, the meter it charges, the nudges, LAST-DITCH! and its five blows (their words gameplay draws, as they always were).
  - **Ultoe**: the boot (its 80 ms clock timer is the core's: it lets go of the boss at the twelfth tick; the flicker is the `boot` beat), the drones and their phase auras, UPLOADING (the bar and its tick the view's, as always on the scene's own timer), the glitch, the jump (the host's picture is hidden on the `hostGone` beat before it dies, as before: the lanes' `shown()` reads it), his drone body (`sizeMul`; its texture and size the `body` beat's), the core blinking off (FIREWALL: the countdown is the core's), VIRUS's fake cores, the crash.
  - **Thanfoot**: the portal entrance, the stones (`Comet`: a stone's flight is a clock tween of its state, to the socket worked out as it starts, as the comet picture's was; the picture follows it), the sock and its powers (SPACE's blink, REALITY's perk freeze, SOUL's healing, TIME's drag on the peel, MIND's hurry, POWER's extra slice), the props in the sockets, the Snap (its wind-up, its cancelling, the halving and the sock emptied).
- **The rest of Act 8** (`src/core/bosses/act8.ts`, its choreography `src/game/view/bosses/act8.ts`, fights 'act8', 'fenrir', 'thrym', 'surtr'). The minis' arena swap is the nemesis kit's (`enterArena(g, id, true)`, `leaveArena`: Act 8's way, always crossfaded, as part 3 set up); the hail and the fireballs are the core's lane fall (`src/core/bosses/act2b.ts`'s `laneFall`), so the old kit's `laneFall` is gone; the act's Mild-friendly hit (Surtr's sweep and burns: its `spareLast` is the fight's, not the heat's) tells the 'act8' `hanging` beat.
  - **Fenrir's Paw**: Gleipnir (`Chain`: its anchor, strain, breaks and whether it's loose, which the view draws each step; its chain, shackle and pips are the view's), the strain and the breaks, loose (the links on the table, the core kit's props), the race (glide, crouch with its marker following the pizza, pounce, rest), the rebinding, the stun and the vulnerable window.
  - **Thrym**: the frozen pizzas (the heal and `takeSlices` overrides are the core's, as before), the fortress (`Slot`, `Wall`: the slots and their blocks are state; each slot's crack, then its wall's block once sealed, is the view's, kept by slot as the fight kept it), the seal, the keystone and the walls breaking, the heal behind the walls, the hail, the spreading ice (`Spread`: its 1,400 ms clock tween, the line drawn from its beat).
  - **Surtr**: the burning pizzas (`Burn`; the glow is the view's, kept by burn), the embers (the core kit's `mark`, tinted by the view), the fireballs, the running flame (`Fuse`: its clock tween and prop; the trail the view's), the sword (`Sword`: raising, the counter window and its timing against the Peel Slam, TOO EARLY!, the rune for peels that can't be fired, parried and shattered, the sweep). `f.brain.swordWindow`, which `?dev`'s bot and the sim's bot read, is set and cleared as before.
- **A look's number out of the state's bag** (part 1's debt): a boss picture's own size for the squashes (`f.brain.baseSX`, `baseSY`) is the view's own map now (`src/game/view/bosses/director.ts`: `baseScale`, `setBaseScale`), noted as a fight begins (`bossAttached`) and after a fight changes it (King Honk's shuffles, Doomstomp's growth, Ultoe's drone body); the director's transform look, Sandcastle Sam's and Doomstomp's squashes read it there.

### Readers of what moved

Searched across the repo (the fights not moved yet, the acts, the live backdrops, the kits, the dev tools, the sim, golden, the trailer and the scripts):

- **Doomstomp's spare hook**: `src/game/acts/act7.ts` imported `doomSpare` from the old fight; it calls the core's with `a.core`. The core's combat asks the host's content hooks as before (`host.content.spare`), so the order of the calls is unchanged.
- **`f.brain.swordWindow`** (`src/dev.ts`, `src/devSim.ts`) and **`f.brain.dying`** (only Ultoe's own fight): unchanged on the brain's data. Nothing outside the views read `baseSX`/`baseSY`.
- **The backdrops**: the Surtr and Fenrir backdrops read the core's director and `bossFoot`/`miniFoot` (unchanged); `src/content/live/act8.ts` reads `bossFoot`. The Doomstomp, Doom Lab and Metropizza backdrops emit their own events to the act's layer (`src/game/acts/act7.ts`); none of these fights emitted or heard a scene event, so no backdrop moved onto beats in this part.
- **The trailer's Surtr shot** plays the fight with the bot, as before. **Act 8's trolls and the rest of `src/game/acts/act8.ts`** are untouched (they never reached these fights).
- Comments that placed the fights in the old files (the feet's and props' files for both acts) point at the new ones.

### Debt (new or still open)

- **Hand-offs from the view** (as parts 1–3's), each as it always was, for stage 7's Node host to answer from state: Thanfoot's sockets ride his foot as drawn, its squash and stretch included (`Sock.scale`, filled in by the view on the `sock` beat: the picture's `root` scale, which his squashes and the phase change's rear-up tween); Fenrir's fallen links drop onto the table on a Phaser tween of their state (`LinkFall.y`, on the view's `linkFall` beat), which their hit spots follow.
- **A screen's flag in a beat**: Surtr's sword marks the scene's one-time "PEEL SLAM READY!" toast as said (`slamHinted`) on the `swordUp` beat, as the fight did through a cast; it's a screen's, never a rule's.
- **Gameplay draws that only pick words or a shown number** stay on the gameplay stream, as they always were: Doomstomp's roar line and his last-ditch blows' words, and Lex's price (only a tag shows it). Moving them to the cosmetic generator would shift seeded runs: a deliberate change for the parity pass to judge.
- **The fights not moved yet** (Acts 9 and 10, Gotham, Zeus and the rest of Kratos's Tartarus, the comics' minis, Leonidas) still run through `GameHost.fights` with the scene as their arena and the old kit's helpers; the old `src/game/bosses/nzkit.ts` stays for the nemeses not moved yet.
- Everything else listed under parts 1–3 and stage 5 still stands, except part 1's "look's numbers in the state's bag" (the base size), cleared above. The arena swap's backdrop check (part 3) now covers Fenrir's arena too.

### Checks

- **`npm run check`** passes after every commit (Act 7, Act 8, the review's fixes and this one): the types, the lint rules' tests, the lint (`effects/core-is-plain` over the two new core files: their data, the stones, the sockets and the drone's size, come from content and data files that reach no Phaser), and golden with no differences.
- **`npm run sim:repeat`** passes after every commit: all 4 sets identical, every field. (Its sets stop at wave 15, so none of these fights is played: the boss lab and the review are their check.)
- **Boss lab** (own Vite on port 5676 with its own cache, one headless Chrome on 9676, muted, under `nice`; part 1's driver counting every beat each phase told, with Doomstomp's fixed three phases, plus the sounds each move played): every phase of every moved fight on Mild and Hot (the minis' third and the bosses' fourth phase on Extra Hot), smacking props and the boss, and again without a smack so the misses land, plus scenes held at a moment (the boss's health held, the pizzas topped up) to reach the long ones. Every move fired and played its look and sounds, with no console errors. Lex: the tags and their price, SOLD, the cases (broken, and lifted when their time ran out), the sealed armour, his death and the stage's music back. Doomstomp: the rampage (interrupted, and its THOOMs landing), the bone quake (snapped, and SHUNK!), both knockouts and his rising bigger, the last life (dazed, the meter charged, the nudges, LAST-DITCH! and its five blows; and finished by the Peel Slam). Ultoe: the boot, the drones, UPLOADING, the glitch and the jump into a drone's body, FIREWALL, VIRUS's fakes, his crash with every drone. Thanfoot: the portal, the stones streaking in and socketed, knocked out (PLINK!), the powers (blinks, the perk winking out, the healing, the peel slowed, POWER's stomps), the Snap's wind-up, the Snap itself (every pizza halved) and its cancelling, his death. Fenrir: the strain and the breaks, loose with the links falling onto the table, the crouches (knocked off) and pounces (with the claws' freeze), bound again, his death and the location back. Thrym: the frozen pizzas and the thaws, the blocks (cracked, smashed), the seal (the walls, the shield, the heal behind them), the keystone smashed and THE KING IS EXPOSED!, the hail (on ice and on a pizza), the spreading ice, his death. Surtr: the embers and the flames (doused, burning a slice off, HANGING ON! on Mild), the fireballs, the running flame, the sword (parried on the flash, TOO EARLY!, and the sweep when nobody counters), his death. The phase cards are the fights' data, unchanged (Doomstomp's phase 3 and Surtr's sword previewed with `F.phaseCard`). Screenshots at desktop size (1600×900) in the session's scratchpad (`core-6d/`): `lab-*.png` (each phase mid-play), `shot-thanfoot-snapwind.png`, `shot-thanfoot-snap.png`, `shot-doom-dazed.png`, `shot-doom-death.png`, `shot-ultoe-jump.png`, `shot-lex-case.png`, `shot-fenrir-loose.png`, `shot-thrym-sealed.png`, `shot-surtr-window.png`, `shot-surtr-tooearly.png`, `shot-surtr-sweep.png`, `shot-surtr-death.png`, `card-doomstomp-3.png`, `card-surtr-4.png`.
- **Review**: one independent review of the whole diff, statement by statement against the old fights, the old kit and the acts, and a search of the repo for readers of what moved. It found no gameplay difference (every draw, clock tween and timer, outcome and guard in the same place and order; the picture reads that decide play, Thanfoot's sockets, Ultoe's hidden host, the knockouts' kill and Fenrir's links, kept at the same moment) and no missed reader. From its notes: Ultoe's boot said ONLINE! twice (its timer ticks 13 times, as it always did), once now (looks only); the comments on the core's lane fall and bin, Thanfoot's `Sock` and the Act 8 view's screen flag are put right; the arena swap's backdrop check is in the debt above.

### What part 5 starts from

- Acts 1–2, 7 and 8, the Titan King and Jörmungandr are the core's. Part 5 moves Act 9 (`src/game/bosses/act9.ts`) and Act 10 (`act10.ts`) by part 1's recipe, then the nemeses (Gotham, Zeus and Kratos's Tartarus, the comics' minis, Leonidas: the Cheetoe, Jokester, Sole Unbound and Xerxes scenes listen to the scene's events today and move onto beats as Kronos's did; Gotham's mini reads the director's phase count, which is the core's). The helpers the moved fights share (`Bin` and `laneFall` in `src/core/bosses/act2b.ts`, the nemesis kit) are ready for them. When the last moves, `GameHost.fights`, the old kit and the old nemesis kit go.
- **Every later part must still give identical runs** against this one: golden and `sim:repeat`, and the parity pass at the end of the split.

## Stage 6: what was built (part 5, 2026-12-03, branch core-6e)

Act 9's four fights (the Minotaur, Medusa, Cerberus, Hades and the Titans) and Act 10's four (the Mirror Peel, the Sole Proprietor, the Ghost of Feet Future, the Sole Proprietor Unbound) moved whole into the core by part 1's recipe, one commit an act. A pure refactor: golden shows no differences and `sim:repeat` passes after every commit. As Tron decided (the fast lane), no parity or balance sims: the parity pass waits for the end of the split. `src/game/bosses/act9.ts` and `act10.ts` are gone; the acts' files in `src/game/acts/` are the acts' feet, Charybdis, the home ground and the finale's layers, not fights, and stay where they are (Act 9's own arena swap went: its minis use the nemesis kit's).

### What moved

- **Act 9** (`src/core/bosses/act9.ts`, its choreography `src/game/view/bosses/act9.ts`, fights 'act9', 'minotaur', 'medusa', 'cerberus', 'hades'). The act's shared moments are the 'act9' beats: its own entrance (the drop on the clock, 650 ms, its landing the `landed` beat, then 450 ms to the boss landing: not the nemesis kit's, whose numbers differ) and the shatter (`g.dramatic` in the core, the pieces the view's, with the act's own shake and shard textures). The minis' arena swap is the nemesis kit's (`enterArena(g, id, true)`, `leaveArena`: always crossfaded, as Act 9's own was), so `src/game/acts/act9.ts` lost its `enterArena` and `leaveArena`.
  - **The Minotaur**: the maze (`Wall`: a pizza and its cracks; the wall's picture follows its pizza on the `wallAt` beat each step), the shifts, the snort (`f.brain.snort`, still read by the Labyrinth's backdrop) and its count, the pawing (`Charge`: the lane glow, the rocking and the steam are the view's, the glow still on the clock as it always was), the charge and gore, the blind crash into the nearest wall, the daze.
  - **Medusa**: the statues (`Statue`, in a module map cleared as each fight starts, as before; the perk off, the `takeSlices` override that cracks instead, the crumble), her eyes (the view's, on her root), the stare (`Stare`: its cone the view's, on the scene's own time as before; the peel caught in the cone is the core's sum, on `f.shape`), the mirror and her reflection (`Mirror`: the clickable, the hits, the damage through it), the snakes and their strikes (the kit's `dropOn`).
  - **Cerberus**: the boss hidden as the shared bar (its root, and each step its shadow, as before), the three paws (spawned and linked; their temper badge and aura are the view's, and the paws' live art still reads the badge), each paw's share of the bar and the overflow, the tempers (the fireball's `dropOn`, the ice shard's `throwAtPeel`, the poison prop), a paw beaten (shattered, the others GONE WILD!), the pack's howl. The share bars are drawn from the `bars` beat each step.
  - **Hades and the Titans**: the phase plan (`setPhases` from the heat), the Titans raised (`Rift`; the rift and the chains are the view's) and sent back, Kronos's hourglass (the kit's prop; its ticking the view's scene timer, as before), Atlas's tilt (`Tilt`: the side on `rng.play`; the camera's lean the view's; the pizzas' slide sets `p.x` in the core and the `roll` beat rolls their pictures there, as `rollTo` did), the table levelled (`g.shop.layoutPizzas()`), Hyperion's flares (`Burn`: the burn's clock timer and its slices the core's, the flames the view's), the shadows (`Shadow`: the drag on its clock timer, the slice carried as state the view draws), his death.
- **Act 10** (`src/core/bosses/act10.ts`, its choreography `src/game/view/bosses/act10.ts`, fights 'act10', 'mirrorpeel', 'soleprop', 'ghostfuture', 'soleunbound'). The act's lane drop (`LaneDrop`: its progress a clock tween; the column, the shadow and the wobble the view's from the `dropAt` beat) is in the 'act10' beats, with the glass shards, the glitch and the stage's music coming back.
  - **The player's input, taken by a fight**: the Mirror Peel used to replace the scene's `smack` and the Unbound the scene's `peelSlam`, and the scene deleted both overrides at shutdown. Now the peel has them: `Peel.smackWatch` (the fights watching every smack; the scene's `smack` tells `peel.smacked(x, y)` after every press, landed or blocked, as the wrapper saw them) and `Peel.slamTaken` (asked by `Peel.press()`, which the scene's slam calls: the HUD, the key, the pad and the bots; the trailer calls `peel.slam()` directly, which went round the old override too). The scene's shutdown clears both (the core lives on with the reused scene instance).
  - **The Mirror Peel**: its look (your peel on its root, the ring), the mirrored ability (the wind-up on `f.brain`, its ring the view's on the scene's time as before, cancelled through the kit's `hitWindup`; fired: the slices, your own stun or slow, its heal), the copied smacks (the lane drop).
  - **The Sole Proprietor**: the meeting (his lines on the scene's own time, as before), the deed and SOLD (the stamp's 180 ms drop is a core counter tween beside the picture's clock tween; the buyout lands as it ends), the buyout itself (`finaleState` moved from `src/game/finale.ts` into the core file; the scene's shop host takes it as before), the shift (its clock, and the boss bar as the clock: the HUD's, from the `shift` beat each step), the agents (`agents()` is the core's; the scene keeps warming their art), the shift's end. The Proprietor's Deed milestone (`save.pizzaGoals.solepropHot`, in `src/core/combat.ts`) is untouched: his death still comes through the core's damage.
  - **The Ghost of Feet Future**: the prediction (the peel's smoothed motion, the foreseen test on `f.shape`), the future peel, its line and the shimmer (the view's, from the `foresight` beat each step), the history (on `rng.play`), the future stomps (`Print`: the pale foot's 140 ms drop is a core counter tween beside the picture's), the rewind, FORESEEN! and the overload.
  - **The Sole Proprietor Unbound**: the fist (the lane drop), frost and fire, the stone gaze (`Gaze`; the beam the view's; the peel caught on the beam is the core's sum, Phaser's `Line.GetNearestPoint` clamped, written out), the black hole (`Hole`: the pull on the pointer and the feet, the swallows), the Last Slice (the gulps: `flags.eaten` the core's, where each pizza sat the view's; the golden peel; the chewing clock; the montage and the last smack), his fall and the pizzas freed. His comic words on a smack in phase 1 were a cosmetic draw in the brain: they're the view's now, on the `smacked` beat.

### Readers of what moved

Searched across the repo (the fights not moved yet, the acts, the live backdrops, the kits, the dev tools, the sim, golden, the trailer and the scripts):

- **The live backdrops** listened to the scene's events: the Cerberus arena (`cerberus-howl`, `cerberus-temper`), the Hades arena (`hades-titan`, `hades-banish`), the Sole Proprietor's office (`soleprop-sold`, `-tick`, `-shift-over`) and the Dawn of Time (`soleunbound-phase`, `-hole`, `-hole-closed`, `-beaten`). They hear the beats through `BossViews` now (`howl`, `temper`; `titanRise`, `banished`; `sold`, `second`, `shiftOver`; `act`, `holeOpen`, `holeClosed`, `beaten`), each told where its event fired. The Labyrinth's backdrop reads `f.brain.snort` and `puppet` (unchanged).
- **`GameScene`** imports `agents` and `finaleState` from the core file. The paws' live art (`src/content/styleLive/acts-e-2b.ts`) reads the temper badge on the paw's root, which the view still hangs there.
- **The trailer** plays Cerberus and Medusa with the bot (unchanged); the dev tools and the bots smack and slam through the scene, as before. Comments that placed the fights in the old files (the feet, the props, the stages and the backdrops) point at the new ones.

### Debt (new or still open)

- **A hand-off from the view** (as parts 1–4's), as it always was, for stage 7's Node host to answer from state: the Last Slice's montage plays the peels on the wall of peels as far as the wall has been drawn (it's built two peels a frame; the `montage` beat fills `Montage.ids` from it, and the equipped peel's id stands in when there's none).
- **The view's own clock tweens and timers**: the Minotaur's lane glow is a look on the game clock, where the fight put it; the Sole Proprietor's stamp and the Ghost's pale foot are pictures tweened on the clock beside their core counter tweens (looks only, as part 1's recipe has it).
- **One fight's pictures at a time**: the Sole Proprietor's watch, the Ghost's future peel and the Unbound's chewing ring are kept at the Act 10 view's module level (as each fight's closure kept them); a fight ending without its `onDeath` would leave them stale (Save & Menu clears the director, so none does).
- **The arena swap's backdrop check** (part 3) now covers the Minotaur's and Cerberus's arenas too.
- **The fights not moved yet** (Gotham, Zeus and the rest of Kratos's Tartarus, the comics' minis, Leonidas) still run through `GameHost.fights` with the scene as their arena and the old kit's helpers; the old `src/game/bosses/nzkit.ts` stays for them.
- Everything else listed under parts 1–4 and stage 5 still stands.

### Checks

- **`npm run check`** passes after every commit (Act 9, Act 10 and this one): the types, the lint rules' tests, the lint (`effects/core-is-plain` over the two new core files: the abilities, the stages' minions and the feet come from files that reach no Phaser), and golden with no differences.
- **`npm run sim:repeat`** passes after every commit: all 4 sets identical, every field. (Its sets stop at wave 15, so none of these fights is played: the boss lab and the review are their check.)
- **Boss lab** (own Vite on port 5677 with its own cache, one headless Chrome on 9677, muted, under `nice`; part 1's driver counting every beat each phase told, with the Sole Proprietor's one phase and the Unbound's five): every phase of every moved fight on Mild and Hot (the minis' third and the bosses' fourth phase on Extra Hot), smacking props and the boss, and again without a smack so the misses land, plus scenes driven to the moves a dev start skips (Atlas's tilt and Hyperion's flares, reached by sending each Titan back; the agents, by clearing the table; the golden peel unleashed by the slam). Every move fired and played its look and sounds, with no console errors. The Minotaur: the walls and their shifts, the snort counted down, the blind crash (WHAM!), the charges and gores, the runs of two and three. Medusa: the stare and its cone, the mirror (its hits, BLINDED BY HER OWN STARE!, a statue freed), STONED!, the statues cracked and crumbled, the snake strikes (smashed and landed), her death. Cerberus: the paws and their bars, every temper (fireballs smashed and landed, shards batted and FROZEN PEEL!, poison cleaned up and landed), the pack's howl, paws beaten and the others gone wild, his death. Hades: the Titans raised and sent back, the hourglass (shattered, and TIME SLOWS!), the tilt, the slide and the stomp, the flares and burns, the shadows, LORD OF THE DEAD. The Mirror Peel: the mirrored ability (cancelled, and fired), the copied smacks (smashed and landed), its death. The Sole Proprietor: the meeting, SOLD, the shift, the agents, SHIFT OVER! and his death. The Ghost: the foresight, its blocks and overloads, the future stomps (PREDICTED!), the rewind, its death. The Unbound: the fists (POW! and KRAK!), frost and fire, the gaze (reflected, and petrified), the black hole (collapsed, and swallowing), the Last Slice (the gulps, the golden peel by a smack and by the slam, the chewing, the montage, FOR GOOD!) and the pizzas freed. The phase cards are the fights' data, unchanged. Screenshots at desktop size (1600×900) in the session's scratchpad (`core-6e/`): `lab-*.png` (each phase mid-play), `shot-minotaur-crash.png`, `shot-medusa-mirror.png`, `shot-cerberus-howl.png`, `shot-hades-tilt.png`, `shot-hades-flare.png`, `shot-mirrorpeel-copy.png`, `shot-soleprop-sold.png`, `shot-soleprop-agents.png`, `shot-ghost-stomp.png`, `shot-unbound-gaze.png`, `shot-unbound-hole.png`, `shot-unbound-gather.png`, `shot-unbound-montage.png`, `shot-unbound-smackhim.png`, `shot-unbound-death.png`.
- **Review**: one independent review of the whole diff, statement by statement against the old fights, the old kits and the acts, and a search of the repo for readers of what moved. It found no gameplay difference (every gameplay draw, clock tween and timer, outcome and guard in the same place and order; the smack watch and the taken slam reaching every caller the old overrides did) and no missed reader. Its look-only notes: the shift's watch hands are drawn after the boss bar's health is set (they were drawn before); the wall's light goes off by the wall as it is then (not the list taken at the montage's start: the same list once the wall is built); Cerberus's share bars are made on their first draw, in the same step.

### What part 6 starts from

- Acts 1–2 and 7–10, the Titan King and Jörmungandr are the core's. Part 6 moves the nemeses by part 1's recipe: Gotham (`src/game/bosses/gotham.ts`: its mini reads the core's director's phase count), Zeus and the rest of Kratos's Tartarus (`kratos.ts`), the comics' minis (`comics.ts`: the Red Sole's, Cheetoe's and Jokester's scenes listen to the scene's events today and move onto beats as these acts' did) and Leonidas (`leonidas.ts`; the Xerxes scene the same). The nemesis kit (`src/core/bosses/nzkit.ts`) and the core's lane fall and bin are ready for them. When the last moves, `GameHost.fights`, the old kit (`src/game/bosses/kit.ts`) and the old nemesis kit (`src/game/bosses/nzkit.ts`) go.
- **Every later part must still give identical runs** against this one: golden and `sim:repeat`, and the parity pass at the end of the split.

## Stage 6: what was built (part 6, 2026-12-03, branch core-6f)

The last of the fights: the nemeses (Zeus; King Leonidas's Immortal Brute and Xerxes; the comic heroes' Red Sole, Venomnom and Cheetoe; Batpeel's Bunion and the Jokester) moved whole into the core by part 1's recipe, one commit a file, then the old fight path removed. A pure refactor: golden shows no differences and `sim:repeat` passes after every commit. As Tron decided (the fast lane), no parity or balance sims: the parity pass waits for the end of the split. `src/game/bosses/` is gone: every fight is the core's, and **stage 6 is done**.

### What moved

- **Zeus** (`src/core/bosses/zeus.ts`, its choreography `src/game/view/bosses/zeus.ts`, fight 'zeus'): the storm clouds over the pizzas and their strikes, the thunderbolts hurled at the peel (his words a gameplay draw, as they always were) and batted back into him, Poseidon's trident and wave (`Wave`: the sweep's 1,100 ms counter tween washes the feet in its path back up; the trident flying home is a 380 ms counter tween beside the picture's clock tween), Ares's war helmet and war cry (`Helm`), Hera's crown and its three peacock gems (`Crown`), his boasts and his death (the death's six bolts are core clock timers telling `deathBolt`, whose place the view picks). The nemesis view kit gained `scatter` and `cameo` (Olympian medallions).
- **King Leonidas's nemeses** (`src/core/bosses/leonidas.ts`, its choreography `src/game/view/bosses/leonidas.ts`, fights 'immortalbrute', 'xerxes'):
  - **The Immortal Brute**: the horde and its war horn, its guard while two or more stand, DENIED! and the Immortals he calls back out of the smoke, DEVOUR's hook (`Hook`: the chain and its countdown the view's), the blade on a chain (`Whirl`; its spin, chain and countdown the view's), NO RETREAT, the spawns paused while he stands (`g.spawnsPaused`).
  - **Xerxes**: the arrow storm (the sky's dark the view's, in the bin as a `Dark`), the war rhino (`Rhino`: its column and countdown, turned or charging; the charge's 380 ms counter tween beside the picture's clock tween), the war elephants and the golden ward (a `warded` flag; the ward's picture follows him from the `wardAt` beat each step), his boasts.
- **The comic heroes' minis** (`src/core/bosses/comics.ts`, its choreography `src/game/view/bosses/comics.ts`, fights 'redsole', 'venomnom', 'cheetoe'), with the act's speech bubbles and impact words (`src/game/acts/act7.ts`, which the view calls):
  - **The Red Sole**: the Cosmic Crouton (`Cube`) and its backfire or beam, the hydrant turrets (`Turret`) and their sprays, the Skull Blitz (its goose-steps and stomps are clock tweens of the boss, its heel-clicks the core kit's `windup`) and MARCH HALTED!.
  - **Venomnom**: the tongue (`Lash`: its reach a counter tween, its tip the clickable; the drool and the tongue's curve the view's), the goo and its drain (the perk frozen on the clock), the sonic emitters (their places the arena's `VL.emitters`) and their pulse, the goo twin (the core kit's `twin`).
  - **The Cheetoe**: the dash (her afterimage a beat each step of the clock tween), the pounce and its claw marks, the claw frenzy (`Claws`: the lines on `rng.play` as before; the rake's distance to a line written out as Phaser's `Distance.BetweenPoints`), the hunt (the bushes shuffled on `rng.play`), FOUND YOU! and the ambush.
- **Batpeel's Gotham** (`src/core/bosses/gotham.ts`, its choreography `src/game/view/bosses/gotham.ts`, fights 'bunion', 'jokester'):
  - **Bunion**: the Venom vials (`Vial`: their level, place and prop), PUMPED! and DRAINED!, the surge (its roar's swelling the view's; its end stops his picture's tweens through the scene's manager, as before) and the rampage, THE BREAK (`Strain`: the grab, the strain and its creaks, LET GO! or SNAP!), the faster vials after it. His own drop-in and arena swap: the swap is the nemesis kit's (`enterArena(g, 'bunion', true)`: Gotham's always crossfaded), and Gotham's own `hitSoft` was the nemesis kit's, rule for rule.
  - **The Jokester**: the joke boxes in flight (`Box`: the arc is core state the picture follows, so a bomb's prop starts where the box landed to the bit), the bombs, the gifts (`Gift`), the laughing gas and its dancers (`d.brain.dancing`, `phased`, the slow; a dancer's own picture scale moved out of the brain's bag, `danceSX`/`danceSY`, into the view's map), the Punchline's trick props (the jack-in-the-box, the cream pie and its `screenSplat`, the wind-up teeth, the 10-ton weight on the core kit's `dropOn`, the BANG! gun), the dizzy window (his stars a picture the view follows him with), his jack-in-the-box entrance (his picture hidden and shown at the same moments: the lanes' `shown()` reads it). His phase count comes from the core's director (`g.director.phaseCount(f)`), as part 1 left it.
- **The old fight path, removed** (its own commit): `GameHost.fights` and the director's `SceneFights` (the director makes every brain from `FIGHTS` and runs it with the `Game`); the old fight kit (`src/game/bosses/kit.ts`) and the old nemesis kit (`src/game/bosses/nzkit.ts`); `sceneBrain` and the brains' `cardArt` (the registry `src/game/bosses.ts` now only lists `FIGHTS` for the phase cards and the boss lab, with `CARD_ART`). The acts that used the old kit take the heat's table from the core (`heatScale(a.heat())`: Act 7's gangs, the Persians, the gods' feet), and the Spartan Sandal's thrown shield (`src/game/acts/gods.ts`) is the core kit's `throwAtPeel` on `a.core` (the same flight, clickable and looks, through the kit's beats). The Arena lost the calls only the old fights made (`spawnExtraBoss`, `slowPeel`, `peelGuarded`, `phaseBanner`, `bossMove`, `dramatic`, `hurry`, `hurrying`, `cancelHurry`, `order`, `possess`, `possessed`, `layoutPizzas`, `heatCount`, `lockLane`, `retreat`, `setMinions`, `pauseSpawns`), and the scene the methods nothing else called (it keeps `possess`, `phaseBanner` and `layoutPizzas`, which its host and the dev tools call). The acts' `SceneBits` casts for the core (Act 7's, Act 9's, the Persians') read `a.core`.

### Readers of what moved

Searched across the repo (the acts, the live backdrops, the kits, the dev tools, the sim, golden, the trailer and the scripts):

- **The live backdrops** listened to the scene's events, and hear the beats through `BossViews` now, each told where its event fired (a beat whose event fired mid-sequence was split there, so the backdrop's cosmetic draws come where they did): the Storm Throne (`zeus-bolt`, `-olympian`, `-crown` → `bolt` and `deathBolt`, `olympian`, `crown` and `crownEnd`), the Goat Path (`brute-horde`, `-whirl`, `-feed` → `horn`, `whirl`, `feed`), the God-King's Pavilion (`xerxes-volley`, `-rhino`, `-elephants`, `-bribe` → `arrows`, `rhino` and `charge` with their power, `elephants`, `bribe`, and the bribing boasts on `taunt`, whose line the view picks), the Red Sole's (`cube`, `cubeEnd`, `backfire`, `beam`, `hydrant`, `capped`, `goose`, `stomp`), Venomnom's (`tongue`, `bind`, `splitOff`, `pulse`, `emitter`), the Cheetoe's (`pounce`, `frenzy`, `hunt`, `flush`, `ambush`, `huntEnd`), the Pit (`pumped`, `surge`, `drain`, `spent`, `break`) and the Ha-Ha Funhouse (`boom`, `phase`). No scene event of a fight is left.
- **`d.brain.dancing`** is still the fight's flag (nothing else reads it); `danceSX`/`danceSY` had no other reader. `victim.brain.hooked` and `returned` (the Immortals' own live art and act) are set as before.
- No dev tool, sim script, golden or the trailer called the scene methods removed with the old path; golden and the effects audit call the scene's `layoutPizzas`, which stays. Comments that placed the fights in the old files (the feet, props, peels, arenas, `nemesis.ts`, `abilities.ts`, `phaseCards.ts` and the scene kit's README) point at the new ones.

### Debt (new or still open)

New in this part, each as it always was, for stage 7's Node host to answer from state:

- **Hand-offs from the view**: Bunion's vials ride his picture as drawn, its squashes included (`Rig.sx`, `sy`: the root scale, filled in on the `rigAim` beat each step and before a vial's prop is made); Venomnom's tongue starts from its mouth as drawn (`Lash.sx`, `sy` on the `tongueAim` beat); Hera's gems circle by an angle a scene timer turns (`Crown.ang`); a storm cloud's rattle, the Cosmic Crouton's bob, the rhino's jolt, a gift's bob and the wind-up teeth's walk are Phaser tweens of their places (`PropState.at`, `Gift.at`, `Teeth.pos`).
- **A look's timing in the brain**: every nemesis's next boast is due when the view says (`Taunt.next`, a cosmetic draw, as Kronos's), and Xerxes's bribe glint follows the line the view picked.
- **Gameplay draws that only pick words** stay on the gameplay stream, as they always were: Zeus's thunderbolt line, the Jokester's PRESENTS! and Punchline lines.
- **One fight's pictures at a time**: the Jokester's dizzy stars are kept at the Gotham view's module level (as the fight's closure kept them).
- **A look bug kept as it was**: Poseidon's wave picture is destroyed as the trident's countdown ends (the old fight's bin did it), so its sink and its sweep play on a picture already gone. A look fix for after the split.

### All of stage 6's debt still open

- **Hand-offs from the view** (every part's; stage 7's Node host answers each from state): the tray toss's start and width (`GuardSnap`) and the Head Waiter's salver's start; Nonna's tug of war reading the mouse; the Kraken's tentacle's drawn height; Milkshake Max's straw on a Phaser tween of its state; the Titan King's pull chains laid where his sky chains hang (`Pull.wx`, `wy`, `cv`, `anchor`), a rock's jitter and its breaking loose; Jörmungandr's rig build (`Serpent.ready`) and his head's hit shape as drawn (`Serpent.dist`); Thanfoot's sockets on his foot as drawn (`Sock.scale`); Fenrir's falling links on a Phaser tween of their state; the Last Slice's montage reading the wall of peels; and this part's (above).
- **The view's own clock tweens and timers**, looks only, where the old fights put them (the Titan King's counters, ripped chain and sand bursts, the Minotaur's lane glow, the Sole Proprietor's stamp and the Ghost's pale foot, Zeus's returning trident, Xerxes's charging rhino): stage 7's Node host has no view to add them.
- **Cosmetic draws that time or place something**: the T-Rex's frightened feet leaving after a drawn delay; the boasts' timing (Kronos and every nemesis); the montage's peels.
- **Gameplay draws that only pick words or a shown number**: Doomstomp's roar line and last-ditch words, Lex's price, Zeus's and the Jokester's lines, the sick pizza's groan. Moving them to the cosmetic generator shifts seeded runs: for the parity pass to judge.
- **The view's kills reaching the clock**: the director's transform look, Doomstomp's knockouts, Bunion's surge end and the Jokester's dizzy end stop a boss picture's tweens through the scene's manager, which reaches the foot's `anim` clock tweens (its alias), as they always did.
- **One fight's pictures at a time** at a view's module level: the Colossus's glint, parry shield and blacksmiths' line, the Cosmic Croc's readable texts (act1b), the Sole Proprietor's watch, the Ghost's future peel, the Unbound's chewing ring (act10), the Jokester's stars.
- **The arena swap's backdrop check**: the core sets the `Game`'s `backdrop` whether or not a view shows it (every nemesis's arena now).
- **The scene's guards the core skips**: the Phantom King's possession (and the core's other `possess` calls) skip the scene's guard for a timer after the scene has gone; the scene shutting down mid-DEVOUR leaves the core's devour to the next run's reset; a screen's flag set from a beat (Surtr's `slamHinted`).
- **What the core still reaches through the host** (stage 5's list, minus the fights): the phase cards and banners, the content's hooks and the acts' hero feet, the projectiles (with their own draws on Phaser's `GetRandom` and `Math.random`), the events' flyers and sightings, the drops and peel unlocks, the first-time cards, the art's warming, and the page's reads (`modalOpen`, `realNow`, `realTimer`, `shown(f)`).
- **What the scene still holds as rules** (stage 5's list): the input's gate and aim, the wave events' host and the drops, the run's end and the second chance, the victory and ACT COMPLETE flow and the run's goals, the cards' pauses, a new run's set-up around `Game.begin`.
- **The acts** (`src/game/acts/`) still run on the scene's Arena: their feet's behaviours and props, with their looks inline (Act 7's comic layer and gangs, Act 8's trolls, Act 9's charioteer and home ground, the Persians, the gods' feet, Charybdis, the Trattoria's Waiter Walt), and a few `SceneBits` casts for what the Arena has no call for (the projectiles, the backdrop's wave, the lanes' hooks).

### Checks

- **`npm run check`** passes after every commit (Zeus, Leonidas, the comics, Gotham, the old path's removal and this one): the types, the lint rules' tests, the lint (`effects/core-is-plain` over the four new core files: the vials', the mouth's and the emitters' numbers come from content files that reach no Phaser), and golden with no differences.
- **`npm run sim:repeat`** passes after every commit: all 4 sets identical, every field. (Its sets stop at wave 15, so none of these fights is played: the boss lab and the review are their check.)
- **Boss lab** (own Vite on port 5681 with its own cache, one headless Chrome on 9681, muted, under `nice`; part 1's driver counting every beat each phase told): every phase of every moved fight on Mild and Hot (the minis' third and the bosses' fourth phase on Extra Hot, Zeus's King of the Sky on Extra Hot), smacking props and the boss, and again without a smack so the misses land. Every move fired and played its look and sounds, with no console errors and no beat without its choreography. Zeus: the clouds (scattered, and striking), the bolts (batted back, and landing on the peel), Poseidon's trident (knocked out and flown home, and the wave sweeping), Ares's helmet (silenced, and the war cry landing), Hera's crown and gems (dethroned), his death and its bolts. The Immortal Brute: the horde and its guard, DEVOUR's hook (devoured), the blade (snagged, and CLEAVED!). Xerxes: the arrow storm (volleys smashed), the rhino (turned, and charging and trampling), the elephants and the ward, the bribes, his death. The Red Sole: the Crouton (backfired, and the beam), the turrets (capped, and spraying), the blitz (stomps, and halted). Venomnom: the tongue (cut, and snatching), the goo and its drain, the emitters and their pulse, the twin and its melting. The Cheetoe: the pounce (spoiled, and landing with its claw marks), the frenzy's rakes, the hunt (found, fireflies, and the ambush). Bunion: the vials (pumped, drained and winded), THE BREAK (let go, and SNAP!), the surge, the rampage and VENOM SPENT, his death. The Jokester: his entrance, the boxes (bombs defused and blowing, gifts broken and opened), the gas and its dancers, every trick prop of the Punchline (each beaten and each landing), the dizzy window and AGAIN! AGAIN!, his death. The phase cards are the fights' data, unchanged. Screenshots at desktop size (1600×900) in the session's scratchpad (`core-6f/`): `lab-*.png` (each phase mid-play), `shot-zeus-crown.png`, `shot-bunion-break.png`.
- **Review**: one independent review of the whole diff, statement by statement against the old fights, the old kits and the acts, and a search of the repo for readers of what moved. It found no gameplay difference (every gameplay draw, clock tween and timer, outcome and guard in the same place and order; the hand-offs kept at the same moment; the Spartan's shield throw the same on the core kit) and no reader left on the old modules, events, fields or the removed scene methods. From its notes: `CLAUDE.md`'s pointer to the fights' phase cards now names `src/core/bosses/`; the rest are look-only orderings (the slow motion of a death now starts just before its sound, a few pictures made a moment before or after a backdrop hears its beat, with no cosmetic draw between) and the boasts' timing in the debt above (with no view, the next boast stays at its base time).

### What stage 7 starts from

- **Every fight is the core's**: forty-eight brains in `src/core/bosses/` with the `Game` as their arena, their looks a choreography in `src/game/view/bosses/` played from their beats; the director, the kit, the nemesis kit, the move script and the tray toss are the core's. Nothing in `src/core/` imports Phaser or the page (the lint rule says so), but some core files import data modules that reach the page further down (the stage 7 Node test is the check: `src/systems/save.ts`'s storage, the content art modules the fights read numbers from, `src/game/Run.ts`).
- **Stage 7 (the core in Node)**: a Node test boots `Game` with a host and a look that draw nothing, and plays a seeded run. What it must answer, from state rather than a picture: the hand-offs listed above (each fills a field on a beat; a Node look leaves the last value, or the host fills it from state), the host's calls (above), and the scene's rules still in `GameScene` and the acts. The acts are the largest piece left on the scene: a stage 7 slice moves their rules into the core as the fights' were.
- **Every later stage must still give identical runs** against this one: golden and `sim:repeat`, and the parity pass Tron will run at the end of the split.
