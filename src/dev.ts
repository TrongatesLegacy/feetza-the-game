// Dev-only tooling (tree-shaken out of production builds): screenshots + a simple auto-player.
import type Phaser from 'phaser';
import type { HeatId } from './data/difficulty';
import type { RunSnapshot } from './game/snapshot';
import { phaseCardsMuted, save } from './systems/save';
import { PizzaId } from './data/pizzaNames';
import { rng } from './core/rng';

type AnyScene = Phaser.Scene & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

let realRandom = Math.random;

/** Seed the runs: the game's random streams (src/core/rng.ts: every run from now on starts from n) and Math.random
 *  (a seeded generator, mulberry32: the page's own draws). seed(null) restores both. */
function seed(n: number | null): void {
  rng.pin(n);
  if (n === null) {
    Math.random = realRandom;
    return;
  }
  realRandom = realRandom ?? Math.random;
  let a = n >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function skipIntros(): void {
  // (the player's own phase cards seen are kept; phase cards are muted for this page only, not saved off)
  save.seenIntros = [...new Set([...save.seenIntros, 'shop', 'kinds', 'swap', 'freshness', 'phases', 'mini', 'events', 'golden', 'tiers', 'rebake', 'crumble', 'sell', 'sungap'])];
  phaseCardsMuted.on = true;
  save.tutorialDone = true;
}

function scenarioSnapshot(o: { wave: number; heat: HeatId; lineup?: string[]; owned: Record<string, number>; coins: number }): RunSnapshot {
  const ids = o.lineup ?? [PizzaId.Margherita, PizzaId.Pepperoni, PizzaId.Funghi];
  return {
    version: 1, heat: o.heat, act2Start: false, wave: o.wave, score: 0, coins: o.coins, owned: o.owned, cooldowns: {}, armed: [], super: 0,
    rerollCost: 10, healCost: 30, reviveCost: 120, reheatUses: 0, bestCombo: 0, feetSmacked: 0, bossesBeaten: [], firstKills: 0, slicesLost: 0,
    pizzasBought: 0, eventCrusts: 0, goldenUsed: {}, newUnlocks: [], elapsed: 0, secondChances: 0, rentedSpecial: null,
    pizzas: ids.map((id, i) => ({ id, slices: 8, max: 8, fresh: [10, 8, 6, 9, 7][i % 5], dead: false })), counter: [], bossBonusGiven: false,
  };
}

/** Bot shopping: rebake an eaten pizza, heal when hurt, reheat stale pizzas, buy the best affordable card, then next wave. */
function botShop(g: AnyScene): void {
  const st = g.core.shop.cur?.state;
  if (!st || g.__botBusy) return;
  g.__botBusy = true;
  setTimeout(() => (g.__botBusy = false), 250);
  // a Pick or Peel Roulette window: take the first choice (the Saffron Crown's picker: crown the first pizza)
  const pick = document.querySelector<HTMLElement>('.pickwin .card, .pickwin .roul-tile, .crown2 .swapfoot .btn');
  if (pick) return pick.click();
  // (an eaten pizza first: it crumbles away at Next Wave)
  const dead = st.table.findIndex((p: any) => p.rebake?.can); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (dead >= 0) return g.core.shop.rebake(dead);
  const hurt = st.table.some((p: any) => !p.dead && p.slices <= p.max / 2); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (hurt && st.heal.can && st.coins >= st.heal.cost + 20) return g.core.shop.heal();
  const stale = st.table.findIndex((p: any) => p.reheat?.can && p.fresh <= 2); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (stale >= 0) return g.core.shop.reheat(stale);
  // last pizza standing: take the free pizza before moving on
  if (st.lastStand) {
    const free = st.offers.find((o: any) => o.cost <= st.coins); // eslint-disable-line @typescript-eslint/no-explicit-any
    if (free) {
      g.core.shop.buyPizza(free.id);
      // a full table asks where it goes: take the default (a toast pizza first)
      setTimeout(() => document.querySelector<HTMLElement>('.swap2 .swapfoot .btn.green')?.click(), 60);
      return;
    }
  }
  const rank: Record<string, number> = { legendary: 4, epic: 3, rare: 2, common: 1 };
  const card = st.cards.filter((c: any) => !c.sold && (c.free || st.coins >= c.price)).sort((a: any, b: any) => rank[b.rarity] - rank[a.rarity])[0]; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (card) return g.core.shop.buy(card.id);
  const dev = (window as unknown as { F: { log: Record<string, unknown>[] } }).F;
  dev.log.push({ wave: st.wave, coins: st.coins, slices: st.table.reduce((n: number, p: any) => n + p.slices, 0), pizzas: st.table.filter((p: any) => !p.dead).length, owned: Object.keys(g.core.run.owned).length, crusts: st.progress.runCrusts, t: Math.round(g.core.run.elapsed) }); // eslint-disable-line @typescript-eslint/no-explicit-any
  g.core.shop.next();
}

export function installDevTools(game: Phaser.Game): void {
  let botOn = false;
  /** The dev bot draws the game scene (off for fast balance runs). */
  let botRender = true;
  void import('./devBossLab').then((m) => m.installBossLab(game));
  void import('./devLookLab').then((m) => m.installLookLab());
  void import('./devStyleSheet').then((m) => m.installStyleSheet());
  // (the before/after page shows the redrawn scenes' old art: dev only, src/content/scenes.ts)
  void Promise.all([import('./devStages'), import('./game/sceneLoad').then((m) => m.loadLegacyScenes())]).then(([m]) => m.installStageSheet());
  void import('./devCards').then((m) => m.installCardSheet());
  // the smack recorder is always on in dev (what each click did goes to .dev-logs/smacks.jsonl); the 🎯 Hitboxes
  // button (or ?dev&hitboxes) shows every target's hit area and where smacks land
  void import('./game/smackLog').then((m) => {
    m.startSmackLog();
    if (new URLSearchParams(location.search).has('hitboxes')) m.smackLog.overlay = true;
    const add = () => {
      const fab = document.querySelector('.bl-fab');
      if (!fab) return void setTimeout(add, 300);
      const b = document.createElement('button');
      const sync = () => (b.textContent = m.smackLog.overlay ? '🎯 Hitboxes on' : '🎯 Hitboxes');
      sync();
      b.title = 'Show every clickable target\'s hit area and where smacks land (all smacks are logged to .dev-logs/smacks.jsonl)';
      b.addEventListener('click', () => {
        m.smackLog.overlay = !m.smackLog.overlay;
        sync();
      });
      fab.appendChild(b);
    };
    add();
  });
  // ?dev&show=welcome opens a screen straight away, for headless screenshots of DOM screens
  const showParam = new URLSearchParams(location.search).get('show');
  if (showParam) {
    setTimeout(async () => {
      await (window as unknown as { F: { boot(): Promise<void> } }).F.boot();
      const { ui } = await import('./ui/ui');
      document.querySelectorAll('.screen').forEach((e) => e.remove());
      if (showParam === 'welcome') ui.welcome({ keep: () => {}, fresh: () => {} });
    }, 0);
  }
  const api = {
    game,
    scene: (k: string) => game.scene.getScene(k) as AnyScene,
    /** Save a screenshot of the game canvas (no DOM) to the dev shot folder. */
    shot(name = 'shot'): Promise<string> {
      return new Promise((resolve) => {
        game.renderer.snapshot((img) => {
          const src = (img as HTMLImageElement).src;
          fetch(`/__shot?name=${encodeURIComponent(name)}`, { method: 'POST', body: src }).then(() => resolve(name));
        });
      });
    },
    async boot(): Promise<void> {
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      // already past the splash (the menu or a run is up): nothing to do. It used to wait 60 s for a splash that
      // was long gone, so every dev page (Stages, Style, Looks) took a minute to open after the first time
      const up = () => game.scene.isActive('Menu') || game.scene.isActive('Game');
      // (and the props a run shows, the topping cards' code and the core sounds, which load behind the splash: a dev
      // page's run finds them in)
      const props = async () => void (await Promise.all([(await import('./game/assets')).propSpritesReady(), (await import('./game/cardScenes')).cardScenesReady(), (await import('./systems/audio')).audio.coreReady()]));
      if (up()) return props();
      for (let i = 0; i < 400 && !document.querySelector('.splash-hint') && !up(); i++) await sleep(150);
      if (up()) return props();
      // (the splash's own screen: the loading screen may still be fading out, and the first .screen is then that)
      (document.querySelector('.splash-hint')?.closest('.screen') ?? document.querySelector('.screen'))?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      // (the tap waits for the title's room, loading behind the splash)
      for (let i = 0; i < 100 && !up(); i++) await sleep(100);
      await sleep(800);
      await props();
    },
    /**
     * Start a run from any point. Pass a lineup array (old form) or a scenario:
     * { lineup, heat, wave, tips, boss: { id, hp }, snapshot, act2, kit, endless, seed, upgrades: { heavy: 3 }, intros: false }.
     * kit: true starts in the shop before `wave` with 5 pizzas, toppings and tips sized for that wave,
     * e.g. F.startGame({ wave: 61, kit: true }). For acts 7–10 before their stages exist, see fakeStages.
     */
    /** The balance simulator: one whole run as fast as the CPU allows (see src/devSim.ts, scripts/sim/run.mjs). */
    /** The art cache (src/game/artCache.ts): F.artCache.stats(), F.artCache.clear() (the next load draws everything
     * again), F.artCache.pending() (art still to draw in idle time). */
    artCache: {
      stats: async () => {
        const [{ artCacheDev }, { artPending }] = await Promise.all([import('./game/artCache'), import('./game/assets')]);
        return { ...(await artCacheDev.stats()), artPending: artPending() };
      },
      clear: async () => (await import('./game/artCache')).artCacheDev.clear(),
      pending: async () => (await import('./game/assets')).artPending(),
    },
    /** The pre-built art packs (src/game/packs.ts): what's loaded, hits and misses, bytes fetched, decode time. */
    packs: async () => (await import('./game/packs')).packsDev(),
    /** The golden check's builds (src/devGolden.ts; npm run golden): every build's stats on the running Game scene. */
    golden: async () => (await import('./devGolden')).goldenRun(game.scene.getScene('Game') as AnyScene),
    /** Hand-written card text checked against the effects (src/game/cardText.ts): problems, and how many toppings
     *  read generated text, which have an override, and how many the scene runs itself. */
    cardTextAudit: async () => (await import('./devCardText')).audit(),
    /** Every topping, pizza and peel through the effect adapters (src/devEffectsAudit.ts; a run must be up: F.startGame
     *  first): what declares no effect, what STATS doesn't show, what reads its own off-switch. */
    effectsAudit: async () => (await import('./devEffectsAudit')).effectsAudit(game.scene.getScene('Game') as AnyScene),
    /** The audit's problems (what fails npm run check): none when every item declares, shows and keeps the off-switch. */
    effectsProblems: async () => {
      const m = await import('./devEffectsAudit');
      const a = m.effectsAudit(game.scene.getScene('Game') as AnyScene);
      return { problems: m.problemsOf(a), counts: a.counts, outlives: a.outlives, gated: a.gated, ownRules: a.ownRules.length, cardOnly: a.cardOnly };
    },
    /** Every topping and pizza in its role's file (src/devItemRoles.ts): problems (none: all in place), the files'
     *  counts, and how many of its own tests ran. */
    itemRoles: async () => (await import('./devItemRoles')).itemRoles(),
    /** The content rules CLAUDE.md asks of anything new (src/devContentAudit.ts): peels' abilities, the fights' howTo,
     *  names, info and phase cards, every place's and fight's own music, the undead marked, each Legendary's parts. */
    contentProblems: async () => (await import('./devContentAudit')).contentProblems(),
    /** Every peel's rank, counted by role and grade (src/game/peelRanks.ts): the golden check's summary line. */
    peelRanks: async () => {
      const { PEELS } = await import('./game/peels');
      const { peelGrade, peelRole } = await import('./game/peelRanks');
      const by: Record<string, Record<string, number>> = {};
      for (const p of PEELS) {
        const r = peelRole(p.id) ?? 'none';
        by[r] ??= {};
        const g = peelGrade(p.id) ?? 'none';
        by[r][g] = (by[r][g] ?? 0) + 1;
      }
      return { peels: PEELS.length, by };
    },
    /** With the shop open: every topping's card text, all levels, both heats, that doesn't fit a shop card's 4-line
     *  text block in one of the shop's layouts (empty: all fit). */
    cardTextFit: async () => (await import('./devCardText')).fit(),
    /** The topping cards' art: which toppings have none yet (the `[cards] … have no art` line), and scenes for none. */
    cardArtAudit: async () => (await import('./game/cardArt')).cardArtAudit(),
    /** Each card's art: its texture memory against its budget (src/art/scene/card.ts CardSceneSpec.budget). */
    cardArtMemory: async () => (await import('./game/cardArt')).cardArtMemory(),
    /** What the topping cards on the page hold now: their art, the page's canvases, their module caches (bytes). */
    cartMemory: async () => (await import('./ui/cardArt')).cartMemory(),
    /** How long each slice of the topping cards going live took (src/ui/cardArt.ts's go-live queue). */
    cartGoLive: async () => (await import('./ui/cardArt')).cartGoLiveLog(),
    /** With Your Toppings open: its STATS tab, the FROM popover holding `top:<id>`'s chip opened, and the chip's
     *  card pop-up shown (src/ui/tips.ts), as a hover or a tap shows it. True if the chip was found. */
    tipCard: async (id: string) => {
      document.querySelector<HTMLElement>('#yt-tab-stats')?.click();
      await new Promise((r) => setTimeout(r, 300));
      const find = () => document.querySelector<HTMLElement>(`[data-tip-card="top:${id}"]`);
      let chip = find();
      if (!chip) return false;
      // (its category's sub-tab, if the chip is in a hidden pane)
      const pane = chip.closest<HTMLElement>('[id^="st-pane-"]');
      if (pane?.hidden) {
        document.querySelector<HTMLElement>(`#${pane.id.replace('st-pane-', 'st-tab-')}`)?.click();
        await new Promise((r) => setTimeout(r, 300));
        chip = find();
        if (!chip) return false;
      }
      const pw = chip.closest('.st-pw');
      pw?.classList.add('open');
      pw?.querySelector('button')?.setAttribute('aria-expanded', 'true');
      chip.scrollIntoView({ block: 'center' });
      await new Promise((r) => setTimeout(r, 200));
      (await import('./ui/tips')).showTipOn(chip);
      return true;
    },
    /** The topping cards' art sheet (src/devCards.ts; ?dev&cards): every card with art, alive, at every size. */
    cardSheet: async () => (await import('./devCards')).openCardSheet(),
    /** With the shop open: every pizza's text (plain, enhanced, every meter wording) in the table tiles and counter rows (src/devCardText.ts). */
    pizzaTextFit: async () => (await import('./devCardText')).pizzaFit(),
    /** In a run: every peel's generated ability line in the Peel Locker and every foot's generated trait lines on the
     *  new-foot card that don't fit, at this screen's budget (src/devCardText.ts). */
    peelTextFit: async (screen: 'desktop' | 'phone') => (await import('./devCardText')).peelFit(screen),
    sim: {
      run: async (o: import('./devSim').SimOpts) => (await import('./devSim')).simRun(game, o, (opts) => api.startGame(opts)),
      ready: async () => (await import('./devSim')).simReady(),
    },
    /** The living table pizzas (src/game/pizzaAlive.ts): F.pizzaFx.tier('epic') shows every table pizza at a tier (null:
     *  their own), .stomp(i) and .fire(i) play pizza i's reactions (all with no i), .calm() clears the feet and holds the
     *  wave (for still shots). */
    pizzaFx: {
      off: async (on = true) => ((await import('./game/pizzaAlive')).aliveDev.off = on),
      tier: async (t: import('./data/rarity').Rarity | null) => {
        const { aliveDev } = await import('./game/pizzaAlive');
        aliveDev.tier = t;
        for (const p of (game.scene.getScene('Game') as AnyScene).core.pizzas ?? []) p.rebuildLife();
      },
      stomp: (i?: number) => ((game.scene.getScene('Game') as AnyScene).core.pizzas as any[]).forEach((p, j) => (i === undefined || i === j) && p.takeSlices(1, p.x)), // eslint-disable-line @typescript-eslint/no-explicit-any
      fire: (i?: number) => ((game.scene.getScene('Game') as AnyScene).core.pizzas as any[]).forEach((p, j) => (i === undefined || i === j) && p.perkFired()), // eslint-disable-line @typescript-eslint/no-explicit-any
      calm: () => {
        const g = game.scene.getScene('Game') as AnyScene;
        g.core.waves.spawnTick = () => {};
        for (const f of g.core.feet) f.destroy();
        g.core.feet = [];
      },
    },
    /** A Legendary topping's moment in a wave, now (src/game/legendMoments.ts): F.legendMoment('eclipse'), or its
     *  light repeat with `true`. Any Legendary topping with card art plays (one with no moment of its own yet in gold,
     *  silent); its cooldown is ignored. */
    legendMoment: async (id: string, light = false): Promise<string> => {
      const g = game.scene.getScene('Game') as AnyScene;
      return g?.legendMoments && g.sys.isActive() ? g.legendMoments.dev(id, light) : 'no run is on: start one first';
    },
    /** The moments' dev switch and log: F.legendMoments().off = true turns them off (a wave's frame times with and
     *  without them); .log lists what each banner took to make and each moment to start (ms). */
    legendMoments: async () => (await import('./game/legendMoments')).momentDev,
    startGame(opts?: string[] | Record<string, any>): void { // eslint-disable-line @typescript-eslint/no-explicit-any
      const o = Array.isArray(opts) ? { lineup: opts } : (opts ?? {});
      if (o.seed !== undefined) seed(Number(o.seed));
      if (o.intros === false) skipIntros();
      else if (!botOn) phaseCardsMuted.on = false;
      document.querySelectorAll('.screen').forEach((e) => e.remove());
      const data = { ...o };
      if (o.upgrades || o.coins !== undefined) {
        // a scenario with upgrades starts from a snapshot in the shop of wave-1
        const wave = Math.max(0, (o.wave ?? 1) - 1);
        data.snapshot = scenarioSnapshot({ wave, heat: o.heat ?? 'regular', lineup: o.lineup, owned: o.upgrades ?? {}, coins: o.coins ?? o.tips ?? 0 });
      }
      const g = game.scene.getScene('Game');
      if (g && (g.sys.isActive() || g.sys.isPaused())) {
        if (g.sys.isPaused()) g.scene.resume();
        g.scene.restart(data);
        return;
      }
      game.scene.getScenes(true).forEach((s) => s.scene.stop());
      game.scene.start('Game', data);
    },
    /** Dev: reload with n stand-in stages added to the journey (repeats of real ones), so acts past the
     * real ones and wave 100 can be tested end to end: F.fakeStages(8) → a 100-wave journey. 0 removes them. */
    fakeStages(n = 8): void {
      const q = new URLSearchParams(location.search);
      if (n > 0) q.set('fakeStages', String(n));
      else q.delete('fakeStages');
      location.search = q.toString().replace(/=(&|$)/g, '$1');
    },
    /** The journey as built (with any fake stages): waves, acts and stages. */
    async journey(): Promise<{ waves: number; acts: number; stages: number }> {
      const m = await import('./data/stages');
      return { waves: m.JOURNEY_WAVES, acts: m.ACT_COUNT, stages: m.STAGES.length };
    },
    /** Save the current run as a scenario (same shape as the run save). */
    saveScenario(): unknown {
      const g = game.scene.getScene('Game') as AnyScene;
      return g?.core.saves.snapshot();
    },
    /** Show this pizza as a Rare Find on the new-run screen (now if it's open, else on its next deal). */
    async rareFind(id: string): Promise<void> {
      const { forceRareFind } = await import('./ui/ui');
      forceRareFind(id);
    },
    /**
     * Jump straight to the ending (src/game/ending.ts): over the running game (its play held while it runs), or a
     * new run at wave 99 when none is up. Nothing is saved (no Pizza Legend title, no Endless+). `all` (default)
     * marches every foot of the journey, as if all had been fought; `all: false` uses this save's fought feet.
     */
    async ending(o: { all?: boolean } = {}): Promise<string> {
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      let g = game.scene.getScene('Game') as AnyScene;
      if (!g?.sys.isActive()) {
        await api.boot();
        api.startGame({ wave: 99, intros: false });
        for (let i = 0; i < 100 && !(game.scene.getScene('Game') as AnyScene)?.sys.isActive(); i++) await sleep(100);
        await sleep(2500);
        g = game.scene.getScene('Game') as AnyScene;
      }
      const [{ playEnding }, { ui }] = await Promise.all([import('./game/ending'), import('./ui/ui')]);
      const held = { inUpgrade: g.core.inUpgrade, timerStopped: g.core.timerStopped };
      g.core.inUpgrade = true;
      g.core.timerStopped = true;
      ui.setPlaying(false);
      playEnding(g, () => {
        g.core.inUpgrade = held.inUpgrade;
        g.core.timerStopped = held.timerStopped;
        ui.setPlaying(!held.inUpgrade);
      }, { preview: true, all: o.all ?? true });
      return 'ending';
    },
    /** Deterministic randomness for fair before/after comparisons. */
    seed,
    skipIntros,
    /** Preview a boss phase's card (src/ui/phaseCard.ts) over whatever is on screen, e.g. F.phaseCard('titanking', 2).
     *  `phases` defaults to the boss's phase count on that heat. Nothing is saved; OK just closes it. */
    async phaseCard(id: string, phase = 1, heat: HeatId = 'regular', phases?: number): Promise<string> {
      const [{ ui }, { phaseCardFor }, { bossPhaseInfo }, { heatStats }, { FOOT_BY_ID }] = await Promise.all([import('./ui/ui'), import('./game/phaseCards'), import('./game/bosses'), import('./data/heatEffects'), import('./data/feet')]);
      const n = phases ?? bossPhaseInfo(id)?.fixed ?? (FOOT_BY_ID[id]?.mini ? Math.max(1, heatStats(heat).bossPhases - 1) : heatStats(heat).bossPhases);
      const c = phaseCardFor(id, phase, Math.max(n, phase), heat);
      if (!c) return `no fight for ${id}`;
      for (const s of document.querySelectorAll('.phasecard')) s.closest('.screen')?.remove();
      // a fight behind it holds still while the preview is up
      const g = game.scene.getScene('Game') as AnyScene;
      const hold = !!g?.sys.isActive();
      if (hold) {
        g.scene.pause();
        g.core.paused = true;
      }
      ui.phaseCard(c, () => {
        if (!hold) return;
        g.core.paused = false;
        if (g.sys.isPaused()) g.scene.resume();
      });
      return `${c.bossName} · phase ${phase} · ${c.name}`;
    },
    /** Peels: unlock everything, or make shiny feet common (n = chance multiplier) for testing. */
    peels: {
      unlockAll: async () => {
        const { PEELS } = await import('./game/peels');
        const { save, persist } = await import('./systems/save');
        save.peels = PEELS.map((p) => p.id);
        persist();
      },
      shinyBoost: (n: number) => {
        const g = game.scene.getScene('Game') as AnyScene;
        if (g) g.core.shinyBoost = n;
      },
    },
    /**
     * The auto-player: smacks the lowest foot, wipes boss props, and shops with a simple strategy
     * (heal when hurt, reheat stale pizzas, buy the best affordable topping, then next wave).
     * Balance runs: warp steps the game several times a frame; `{ render: false }` also stops drawing the
     * game scene (the logic, timers and DOM keep running), which lets a high warp run at full speed.
     */
    bot(on = true, accuracy = 0.9, rate = 260, warp = 1, opts: { render?: boolean } = {}): void {
      botOn = on;
      botRender = opts.render ?? true;
      skipIntros();
      if (!on) {
        // undo any time warp
        const g0 = game.scene.getScene('Game') as AnyScene;
        const sys0 = g0?.sys as unknown as { sceneUpdate?: ((t: number, d: number) => void) & { orig?: (t: number, d: number) => void } } | undefined;
        if (g0 && sys0?.sceneUpdate?.orig) {
          sys0.sceneUpdate = sys0.sceneUpdate.orig;
          g0.time.timeScale = 1;
          g0.tweens.timeScale = 1;
          g0.tweenBase = 1;
        }
        g0?.scene.setVisible(true);
        return;
      }
      // the bot acts every `rate` ms of game time: inside the warped steps when warping (so a high warp doesn't
      // make it react less often), otherwise on a timer
      let gameMs = 0;
      const loop = () => {
        if (!botOn) return;
        const g = game.scene.getScene('Game') as AnyScene;
        // time warp for balance runs: the scene steps several times a frame, timers and tweens keep pace
        type Step = ((t: number, d: number) => void) & { warped?: number; orig?: (t: number, d: number) => void };
        const sys = g?.sys as unknown as { sceneUpdate?: Step } | undefined;
        // Phaser calls the bound copy it keeps on sys (re-bound on every scene start), not scene.update
        if (g && sys?.sceneUpdate && warp > 1 && sys.sceneUpdate.warped !== warp) {
          const step = sys.sceneUpdate.orig ?? sys.sceneUpdate;
          const warped: Step = (t: number, d: number) => {
            for (let i = 0; i < warp; i++) {
              step.call(g, t, d);
              gameMs += Math.min(50, d);
              if (botOn && gameMs >= rate) {
                gameMs = 0;
                act(g);
              }
            }
          };
          warped.warped = warp;
          warped.orig = step;
          sys.sceneUpdate = warped;
          g.time.timeScale = warp;
          g.tweens.timeScale = warp;
          g.tweenBase = warp;
        }

        // warping: the steps drive the bot; otherwise (or in the shop, where the scene may be paused) the timer does
        if (warp <= 1 || !g || g.core.inUpgrade || g.core.over || !game.scene.isActive('Game')) act(g);
        else if (g && !botRender && g.sys.settings.visible) g.scene.setVisible(false);
        setTimeout(loop, warp > 1 ? 100 : rate);
      };
      const act = (g: AnyScene | undefined): void => {
        // no drawing while a balance run warps (set again each tick: a restart makes the scene visible)
        if (g && !botRender && g.sys.settings.visible) g.scene.setVisible(false);

        if (g && (game.scene.isActive('Game') || game.scene.isPaused('Game'))) {
          const intro = document.querySelector<HTMLElement>('.intro .btn, .second .btn.cream');
          if (intro) intro.click();
          if (g.core.feet && !g.core.inUpgrade && !g.core.over) {
            const prop = (g.core.clickables ?? []).find((c: any) => c.alive() && (c.priority ?? 0) >= 2); // eslint-disable-line @typescript-eslint/no-explicit-any
            // the lowest foot, skipping any with a guard up (as a player would) unless that's all there is: then it smacks the
            // raised shield, which cracks it and in the end breaks it (src/game/guardShield.ts)
            const ts = g.core.feet.filter((f: any) => f.hittable).sort((a: any, b: any) => b.y - a.y); // eslint-disable-line @typescript-eslint/no-explicit-any
            const t = ts.find((f: any) => !f.shielded && !f.guardUp) ?? ts.find((f: any) => !f.shielded) ?? ts[0]; // eslint-disable-line @typescript-eslint/no-explicit-any
            if (prop && Math.random() < accuracy) {
              g.core.peel.pointer.x = prop.x;
              g.core.peel.pointer.y = prop.y;
              g.smack(prop.x, prop.y);
            } else if (t && Math.random() < accuracy) {
              g.core.peel.moveTo(t.cx, t.cy);
              g.smack(t.cx, t.cy);
            }
            // (and straight away when Surtr's sword window opens, as a player would)
            if (g.core.run?.super >= 1 && (Math.random() < 0.05 || g.core.feet.some((f: any) => f.alive && f.brain?.swordWindow))) g.peelSlam(); // eslint-disable-line @typescript-eslint/no-explicit-any
          }
          if (g.core.inUpgrade && g.core.shop.cur) botShop(g);
          // ACT COMPLETE (and an endless victory): keep going
          else if (g.core.inUpgrade && g.actEl && !g.core.paused && !g.__botBusy) {
            g.__botBusy = true;
            setTimeout(() => (g.__botBusy = false), 400);
            api.log.push({ act: true, wave: g.core.run.wave, t: Math.round(g.core.run.elapsed), slices: g.core.run.slicesLost });
            g.actEl.querySelector('.v-choice .btn.green')?.click();
          }
        }
      };
      loop();
    },
    /**
     * Layout audit: on-screen text that runs off the stage, is cut off (overflowing a fixed box),
     * or in-game callouts drawn outside the 1920x1080 view. Run it during play and on every screen.
     */
    layout(): { where: string; text: string; issue: string }[] {
      const out: { where: string; text: string; issue: string }[] = [];
      const stage = document.getElementById('stage')?.getBoundingClientRect();
      if (stage) {
        const els = document.querySelectorAll<HTMLElement>('#ui *');
        for (const el of els) {
          if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim())) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          // skip text that is faded out or mid entrance/exit animation (banners zoom in from 2.4x)
          let op = 1;
          let animating = false;
          for (let n: HTMLElement | null = el; n && n.id !== 'ui'; n = n.parentElement) {
            op *= Number(getComputedStyle(n).opacity);
            // entrances (first 700 ms) and anything a running animation is moving (toasts sliding out)
            // (and ones parked off screen by a finished exit animation, waiting to be removed)
            const anims = n.getAnimations?.() ?? [];
            const running = anims.filter((an) => an.playState === 'running');
            const tf = getComputedStyle(n).transform;
            const moved = tf !== 'none' && tf !== 'matrix(1, 0, 0, 1, 0, 0)';
            if (running.some((an) => Number(an.currentTime ?? 0) < 700) || (anims.length && moved)) animating = true;
          }
          if (op < 0.3 || animating) continue;
          const r = el.getBoundingClientRect();
          if (!r.width) continue;
          const text = (el.textContent ?? '').trim().slice(0, 50);
          // items further down a scrolling list are reachable by scrolling, not off screen
          let inScroller = false;
          for (let n = el.parentElement; n && n.id !== 'ui'; n = n.parentElement) {
            const o = getComputedStyle(n).overflowY;
            if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) {
              inScroller = true;
              break;
            }
          }
          if (!inScroller && (r.left < stage.left - 2 || r.right > stage.right + 2 || r.top < stage.top - 2 || r.bottom > stage.bottom + 2)) out.push({ where: 'dom', text, issue: 'off screen' });
          // text spilling out of its own card (a nowrap row or a long title wider than the panel)
          const card = el.parentElement?.closest<HTMLElement>('.panel, .shop-sec, .card, .callout, .btn');
          if (card && card !== el) {
            const c = card.getBoundingClientRect();
            if (r.left < c.left - 2 || r.right > c.right + 2) out.push({ where: 'dom', text, issue: 'outside its card' });
          }
          if (el.scrollWidth > el.clientWidth + 2 && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') && el.clientWidth > 0 && textOverruns(el, r, cs)) out.push({ where: 'dom', text, issue: 'cut off' });
        }
        // blocks of a screen laid out side by side or one over another (the shop's heading, sections and Next Wave
        // row, a panel) mustn't overlap (a section running into its neighbour or the screen's foot), nor a section's
        // cards, tiles and offers run past its edges (outside a scrolling list)
        const blocks = [...document.querySelectorAll<HTMLElement>('#ui .shop2 > *, #ui .shop-left > *, #ui .shop-right > *, #ui .screen > .panel')].filter((b) => b.getBoundingClientRect().width > 0 && !b.getAnimations?.().some((an) => an.playState === 'running'));
        const meet = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
        for (let i = 0; i < blocks.length; i++)
          for (let j = i + 1; j < blocks.length; j++) {
            // (a modal over the shop is another screen: only blocks of one screen are compared)
            if (blocks[i].contains(blocks[j]) || blocks[j].contains(blocks[i]) || blocks[i].closest('.screen') !== blocks[j].closest('.screen')) continue;
            if (meet(blocks[i].getBoundingClientRect(), blocks[j].getBoundingClientRect())) out.push({ where: 'dom', text: `${blocks[i].className} / ${blocks[j].className}`.slice(0, 50), issue: 'blocks overlap' });
          }
        for (const sec of document.querySelectorAll<HTMLElement>('#ui .shop-sec')) {
          const c = sec.getBoundingClientRect();
          for (const k of sec.querySelectorAll<HTMLElement>('.card, .ptile, .offer')) {
            const r = k.getBoundingClientRect();
            if (!r.width || k.closest('.cards.row') || getComputedStyle(k).transform !== 'none') continue;
            if (r.bottom > c.bottom + 2 || r.top < c.top - 2 || r.right > c.right + 2) out.push({ where: 'dom', text: (k.textContent ?? '').trim().slice(0, 50), issue: 'past its section' });
          }
        }
        // a window's own parts (its title, tabs, body and button row) sit inside it: one pushed past its bottom or top
        // edge (a tall Settings tab shoving the buttons over the frame) is cut off by the frame
        for (const panel of document.querySelectorAll<HTMLElement>('#ui .screen > .panel')) {
          if (panel.getAnimations?.().some((an) => an.playState === 'running')) continue;
          const c = panel.getBoundingClientRect();
          if (!c.width) continue;
          for (const k of panel.children) {
            const r = k.getBoundingClientRect();
            const pos = getComputedStyle(k).position;
            // (a part still sliding or popping in is judged once it lands)
            if (!r.width || pos === 'absolute' || pos === 'fixed' || k.getAnimations?.().some((an) => an.playState === 'running')) continue;
            if (r.bottom > c.bottom + 2 || r.top < c.top - 2) out.push({ where: 'dom', text: (k.textContent ?? '').trim().slice(0, 50), issue: `past its window (${Math.round(Math.max(r.bottom - c.bottom, c.top - r.top))} px)` });
          }
        }
        // pills side by side in one row (status, rank, kind chips, tags) must match: one height, one centre line, so
        // a row of them reads as a set (a pill with a badge or an emoji inside it grows taller than its neighbours)
        const rows = new Map<Element, DOMRect[]>();
        for (const el of document.querySelectorAll<HTMLElement>('#ui .chip, #ui .pill')) {
          const r = el.getBoundingClientRect();
          if (!r.width || !el.parentElement || getComputedStyle(el).position === 'absolute') continue;
          const list = rows.get(el.parentElement) ?? [];
          list.push(r);
          rows.set(el.parentElement, list);
        }
        for (const [parent, list] of rows) {
          for (let i = 1; i < list.length; i++) {
            const a = list[0];
            const b = list[i];
            const ca = a.top + a.height / 2;
            const cb = b.top + b.height / 2;
            if (Math.abs(ca - cb) > Math.max(a.height, b.height) / 2) continue; // a wrapped row: not side by side
            if (Math.abs(a.height - b.height) > 2 || Math.abs(ca - cb) > 2) {
              out.push({ where: 'dom', text: (parent.textContent ?? '').trim().slice(0, 50), issue: `uneven pills (${Math.round(a.height)} vs ${Math.round(b.height)} px tall, centres ${Math.round(Math.abs(ca - cb))} px apart)` });
              break;
            }
          }
        }
      }
      const g = game.scene.getScene('Game') as AnyScene;
      if (g?.sys?.isActive()) {
        const walk = (o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
          // a hidden container hides its text too (Nonna's parked tug panel, an eaten pizza's label)
          if (o.visible === false) return;
          if (o.list) o.list.forEach(walk);
          if (o.type === 'Text' && o.visible && o.alpha > 0.2 && o.text) {
            const b = o.getBounds();
            if (b.left < -2 || b.right > 1922 || b.top < -2 || b.bottom > 1082) out.push({ where: 'canvas', text: o.text.slice(0, 50), issue: 'off screen' });
          }
        };
        g.children.list.forEach(walk);
      }
      return out;
    },
    /** Sample the layout audit for `ms` milliseconds; returns every distinct problem seen. */
    watchLayout(ms = 10000): Promise<{ where: string; text: string; issue: string }[]> {
      const seen = new Map<string, { where: string; text: string; issue: string }>();
      return new Promise((resolve) => {
        const t = setInterval(() => {
          for (const i of (window as unknown as { F: { layout(): { where: string; text: string; issue: string }[] } }).F.layout()) seen.set(i.where + i.issue + i.text, i);
        }, 120);
        setTimeout(() => {
          clearInterval(t);
          resolve([...seen.values()]);
        }, ms);
      });
    },
    /** Per-wave log the bot fills in: tips earned/spent, slices lost, upgrades owned. */
    log: [] as Record<string, unknown>[],
  };
  // F.trailer('f_') renders the trailer, F.trailer('v_', true) its 9:16 cut; a preview: F.trailer('p_', false, { from: 20, to: 30, every: 6 })
  const trailer = (prefix = 'f_', vertical = false, o: { from?: number; to?: number; every?: number } = {}) =>
    import('./trailer').then((m) => m.recordTrailer(game, { prefix, vertical, start: (s) => api.startGame(s), ...o }));
  (window as unknown as { F: typeof api & { contrast: typeof contrastAudit; trailer: typeof trailer } }).F = Object.assign(api, { contrast: contrastAudit, trailer });
}

// ——— Contrast audit ———
type RGBA = [number, number, number, number];

function parseColors(str: string): RGBA[] {
  const out: RGBA[] = [];
  for (const m of str.matchAll(/rgba?\(([^)]+)\)/g)) {
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    out.push([p[0], p[1], p[2], p.length > 3 ? p[3] : 1]);
  }
  return out;
}

function lum([r, g, b]: RGBA): number {
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function ratio(a: RGBA, b: RGBA): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function blend(top: RGBA, under: RGBA): RGBA {
  const a = top[3];
  return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
}

/** Background colours behind an element: solid colour or every stop of a gradient. null = drawn over the game canvas. */
function backgroundsOf(el: Element): RGBA[] | null {
  let node: Element | null = el;
  while (node && node.id !== 'stage') {
    const cs = getComputedStyle(node);
    const stops = parseColors(cs.backgroundImage).filter((c) => c[3] > 0.5);
    if (stops.length) return stops.map((c) => blend(c, [255, 255, 255, 1]));
    const bg = parseColors(cs.backgroundColor)[0];
    if (bg && bg[3] > 0.5) return [blend(bg, [255, 255, 255, 1])];
    node = node.parentElement;
  }
  return null;
}

/** The layout audit's "cut off": does the text itself run past its box's content edge? (scrollWidth alone also counts
 *  what's drawn on purpose outside the box, such as a pizza tier tab's curves where it meets the frame: ::before and
 *  ::after hung off its sides.) */
function textOverruns(el: HTMLElement, r: DOMRect, cs: CSSStyleDeclaration): boolean {
  const range = document.createRange();
  range.selectNodeContents(el);
  const t = range.getBoundingClientRect();
  const left = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
  const right = r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
  return t.left < left - 2 || t.right > right + 2;
}

/** Check every visible text element in the overlay. Returns the failures. */
function contrastAudit(): { text: string; fg: string; ratio: number; need: number; note?: string }[] {
  const fails: { text: string; fg: string; ratio: number; need: number; note?: string }[] = [];
  const root = document.getElementById('ui');
  if (!root) return fails;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !(n.textContent ?? '').trim()) continue;
    if (el.closest('svg')) continue; // SVG text uses its own fill/stroke (the logo is outlined)
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.3) continue;
    const fg = parseColors(cs.color)[0];
    if (!fg || fg[3] === 0) continue; // e.g. background-clip text
    const size = parseFloat(cs.fontSize);
    const bold = Number(cs.fontWeight) >= 600 || /Lilita/.test(cs.fontFamily);
    const large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    const strokeW = parseFloat(cs.getPropertyValue('-webkit-text-stroke-width')) || 0;
    const text = (n.textContent ?? '').trim().slice(0, 40);
    if (strokeW > 0) {
      // outlined text: the outline carries the contrast
      const stroke = parseColors(cs.getPropertyValue('-webkit-text-stroke-color'))[0];
      const rr = stroke ? ratio(fg, stroke) : 21;
      if (rr < 3) fails.push({ text, fg: cs.color, ratio: +rr.toFixed(2), need: 3, note: 'fill vs outline' });
      continue;
    }
    const bgs = backgroundsOf(el);
    if (!bgs) {
      const shadow = cs.textShadow && cs.textShadow !== 'none';
      if (!shadow) fails.push({ text, fg: cs.color, ratio: 0, need, note: 'over game art with no outline or shadow' });
      continue;
    }
    const worst = Math.min(...bgs.map((b) => ratio(blend(fg, b), b)));
    if (worst < need) fails.push({ text, fg: cs.color, ratio: +worst.toFixed(2), need });
  }
  return fails;
}
