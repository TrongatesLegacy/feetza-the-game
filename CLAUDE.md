# Feetza: project rules

## Working fast

- **Sim budget:** 2 min a command, 10 min an item; more needs Tron's OK. `npm run sim`, `sim:bench` and the peel-ranks script take `--budget <min>` (2 by default): they print their estimate, refuse to start over it and stop cleanly at it, keeping what finished. Shrink the job (fewer runs, waves or heats, a later `--from`) before raising it.
- **No polling:** no `sleep` loops on a job. Anything over about 2 minutes runs in the background and you wait for its notification.
- **Checks:** `npm run check:fast` (about 25 s: incremental tsc, eslint on the changed files, core:node) while working; the full `npm run check` once before the final commit.
- **Balance changes:** `npm run sim:bench -- --from W --waves N --heat h` plays 6 fixed seeds before (main) and after (your checkout), seed by seed. Start a few waves before the change shows. Peels: `node scripts/peel-ranks/run.mjs --remeasure <keys>` measures only those.
- **Screenshots:** `npm run shot -- "/?dev…" --name x [--js "<code>"]` saves `x-desk.png` and `x-phone.png` with `F.layout()` and `F.contrast()`, and shuts its own Vite and Chrome down. Use a new name every time.
- **Reviewers** run one after another, in the foreground, read-only, after the final commit; they don't re-sim.

## Run `npm run check` before merging

`npm run check:fast` while you work; `npm run check` once before the final commit. The full check runs typecheck, the lint rules and their tests, the core run in Node with no Phaser or page (`npm run core:node`), the golden check (stats, card text, the effects audit, item roles and the content check) and the parity check (a seed plays the same run in Node as in the browser, `npm run sim:parity`). Golden and parity run only when a file they depend on changed since main; the check says what it skipped and why, and `CHECK_ALL=1` runs everything. For anything gameplay, also run `npm run sim:repeat`. The balance sim (`npm run sim`) plays in Node by default; `--chrome` plays the real page. Fix layout with `npx eslint --fix <files>` on the files you changed; never run a whole-repo formatter.

The how-tos live as comments where you'd make the change: a peel ability at the top of `src/game/abilities.ts`, a pizza at `src/data/pizzaDefs.ts`, a Legendary at `src/game/legendary.ts`, a topping at `src/data/toppingDefs.ts`, the effect vocabulary at `src/effects/index.ts`, a fight at `src/core/bosses/fights.ts`, gameplay rules at `src/core/game.ts`, peels at `buildPeelDefs()` in `src/data/peelDefs.ts` (their looks in `src/game/peels.ts`), art packs at `scripts/prebuild/run.mjs`, sounds at `scripts/real-sfx/build.py`.

## Every new foot, boss, pizza, location or event gets a peel

Peels are the game's collection: anything new a player can meet comes with its peel in the same change. `buildPeelDefs()` makes the peel; you write its ability in `ABILITIES` (only the Classic Peel has the Peel Slam) and give it a look that fits. `npm run check` fails on a peel with no ability (`src/devContentAudit.ts`). Check in the Peel Locker (`?dev`, **🔓 Peels**; **🔒 Peels** puts the real unlocks back) that it has a sensible unlock goal and its thumbnail is centred on the handle with nothing cut off. New peel groups follow the same rules.

## Quality bar for new content

- **Every stage (5 waves) is a place:** its own backdrop with depth and ambient motion, its own music loop and ambience, and its own effects; never another stage's music or backdrop.
- **Every boss and mini-boss** has its own music and a sound for every move, plus a proper entrance and death.
- **Fidelity first:** match or beat the best existing art. Push animation where it helps: anticipation, squash and stretch, follow-through, and screen-level moments for big moves.
- **Review every batch** before calling it done, with a separate reviewer for each pass:
  - **Visual:** real screenshots at desktop and phone size, plus `F.contrast()` and `F.layout()`.
  - **Audio:** measure loudness with ffmpeg, check loops for gaps, and make sure every move has a sound. New audio is CC0 or CC-BY and credited in `public/audio/CREDITS.md` and `credits.json`.
  - **Gameplay:** auto-player runs on several seeds and heats, plus a fairness check on Mild.
  - **Code:** an independent review of the diff.
- **Feet style:** feet are drawn front-on. New feet move towards one continuous silhouette, with materials, one shared light direction and a simple rig, rather than shapes stacked on shapes. Until a pilot is approved, match the existing style.

`npm run check` holds the parts it can (every place's and fight's own music track, every fight's cards, every Legendary's look, aura, signature, peel and STATS tile); the rest is the reviews'.

## Keep boss info and phase cards in step with the fight

Whenever a boss or mini-boss fight changes (a new phase, move, target, rule, heat difference or counter-play), update what the player is told in the same change: its `howTo` (`src/content/feet/`), its `info` lines and its phase `cards` (in its brain, `src/core/bosses/`), with pictures of the right targets and wording for each heat where they differ. Play to each phase with `?dev` and check the cards. A card that describes the old fight is a bug.

## Zombies

Only ordinary, living feet can be zombified (the Zombie Loafer's bite, the zombie peels). Never bosses and mini-bosses, feet a boss summons as part of its fight (`summoned`), or the undead and not-quite-alive (`undead`: the Immortals, ghosts, skeletons, mummies, zombies…). Mark a new one so; keep them out of every zombify path. The check flags a foot whose name sounds undead but isn't marked.

Every zombifiable foot gets a `zombie:<footId>` peel automatically. When a foot is added or becomes zombifiable, check that its zombified art builds and looks right, its peel shows in the Peel Locker with its kill-one-zombified goal, and its ability combines the foot's perk with the zombie perk.
