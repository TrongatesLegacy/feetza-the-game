// The run's flow, as rules: a new run's set-up around `Game.begin` and its opening, the cards that pause the fight
// (first-time cards and the bosses' phase cards, one at a time), ACT COMPLETE and the journey's victory (and the
// ending before it), the run's end with its second chance, and what the run's end pays out and saves. The screens
// are the view's (src/scenes/GameScene.ts), told through `RunFlowLook` (GameLook.flow); their buttons call back here.

import { persist, phaseCardsMuted, PHASE_CARDS_OFF, save } from '../systems/save';
import { isBossWave, bossFor, loopOf } from '../game/Run';
import { JOURNEY_WAVES, actName, actOf, waveInJourney } from '../data/stages';
import { FOOT_BY_ID } from '../data/feet';
import { setupOf } from '../data/meta';
import { Setup } from '../effects';
import type { HeatId } from '../data/difficulty';
import type { RunSnapshot } from '../game/snapshot';
import { UPGRADE_BY_ID } from '../content/toppingData';
import { finaleState } from './bosses/act10';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';
import { randomLineup } from './shop';

/** In `save.seenIntros`: this phase of this boss has had its card. */
export const phaseSeenKey = (id: string, phase: number): string => `phase:${id}:${phase}`;

/** The bosses' phase cards are on (the sim and Node mute them; a player can turn them off). */
export function phaseCardsOn(): boolean {
  return !phaseCardsMuted.on && !save.seenIntros.includes(PHASE_CARDS_OFF);
}

export type IntroId = 'kinds' | 'swap' | 'freshness' | 'phases' | 'mini' | 'events' | 'golden' | 'tiers' | 'rebake' | 'crumble' | 'sell' | 'sungap';

/** How a run starts (the scene's start data). */
export interface RunStart {
  lineup?: string[];
  heat?: HeatId;
  /** Dev only: start at wave 31 with a starter kit (the old Act 2 start; the new-run screen no longer offers it). */
  act2?: boolean;
  /** Dev only: start in the shop before `wave` with a starter kit sized for that wave (5 pizzas, toppings, tips). */
  kit?: boolean;
  /** Keep going past the journey's end (endless) instead of ending the run there. */
  endless?: boolean;
  /** Endless+: from wave 101 every place, boss and foot is shuffled (unlocked by beating wave 100). */
  endlessPlus?: boolean;
  /** Resume a saved run (or a dev scenario) in its shop. */
  snapshot?: RunSnapshot;
  /** Dev: jump straight to a boss or mini-boss, optionally at a health fraction. */
  boss?: { id: string; hp?: number };
  /** Dev: begin at this wave with this many tips. */
  wave?: number;
  tips?: number;
}

/** A card's opener: shows it, calls `closed` once it's dismissed, and returns a function that presses its OK. */
export type CardOpen = (closed: () => void) => () => void;

/** The run's screens and the cards (the view's). None changes state: their buttons call the flow back. */
export interface RunFlowLook<F extends FootState> {
  /** The fight pauses for a card (`on`), or runs again. */
  cardPause(on: boolean): void;
  /** A first-time card; `closed` once it's dismissed. Returns a function that presses its OK. */
  intro(id: IntroId, closed: () => void): () => void;
  /** This boss phase's card, if it has one (null: none): it opens with `done` (`off`: the player turned the cards off). */
  phaseCard(f: F, phases: number, heat: HeatId): ((done: (off: boolean) => void) => () => void) | null;
  /** ACT COMPLETE: its screen (Keep Going: flow.keepGoing; bank the run: flow.bank). */
  actComplete(n: number): void;
  /** The finale's ending plays (`done` once it has). */
  ending(done: () => void): void;
  /** The journey's victory screen (`legend`: after the ending; Keep Going when endless: flow.keepGoingEndless). */
  victory(legend: boolean): void;
  /** The run is over: the screens close and its sounds play (`quit`: left by choice). */
  over(quit: boolean): void;
  /** The end-of-run screens: the second chance first when it's offered (flow.secondChance), then the summary and its
   *  stats (flow.finish pays out as they come up). */
  overScreens(o: { quit: boolean; victory: boolean; banked: boolean; canSecond: boolean }): void;
  /** The second chance taken: its screen closes (`wave` replays). */
  secondChance(wave: number, phase: 'closing' | 'taken'): void;
}

export class RunFlow<F extends FootState, P extends PizzaState> {
  /** The card on screen pausing the fight: pressing its OK (Esc). */
  cardOk: (() => void) | null = null;
  /** Cards waiting for the one on screen to close (a mini-boss and the boss changing phase on the same smack). */
  private cardQueue: (() => void)[] = [];
  /** The ACT COMPLETE (or endless victory) screen is up (a save made now comes back to it). */
  actUp = false;
  /** The finale's ending has played this run (the victory screen follows it). */
  endingShown = false;

  constructor(private g: Game<F, P>) {}

  private get look(): RunFlowLook<F> {
    return this.g.look.flow;
  }

  reset(): void {
    this.cardOk = null;
    this.cardQueue = [];
    this.actUp = false;
    this.endingShown = false;
  }

  // ——— a new run ———

  /** Dev starts: the wave a kit start begins at (31 for the old Act 2 start). */
  kitWave(o: RunStart): number {
    return o.act2 ? 31 : Math.max(2, o.wave ?? 31);
  }

  /** The table: a resumed run's, or a new one (a kit start's five, the lineup asked for, or a random one). */
  table(o: RunStart): void {
    const g = this.g;
    finaleState.buyout = false;
    if (o.snapshot) g.saves.restore(o.snapshot);
    else g.shop.startTable(o.act2 || o.kit ? randomLineup(5) : o.lineup?.length ? o.lineup : randomLineup(setupOf(save.meta, Setup.Pizzas)));
  }

  /** The run begins (its peel already begun): the Pizzeria's run-start upgrades and a kit's toppings (Game.begin),
   *  where every goal stands, the stats, and the goal trackers told. */
  begin(o: RunStart): void {
    const g = this.g;
    const snap = o.snapshot;
    const kit = o.act2 || o.kit;
    if (!snap) g.begin({ endless: !!o.endless, endlessPlus: !!o.endlessPlus, kit: kit ? this.kitWave(o) : null, act2: !!o.act2, tips: o.tips });
    // where every goal stands as the run begins, for the end-of-run summary
    if (!g.run.startPeels) g.beginRunGoals();
    g.build.recompute();
    g.syncPerkWave(g.run.wave + 1);
    g.heroT.firstWave = snap ? snap.wave + 1 : kit ? this.kitWave(o) : (o.wave ?? 1);
    g.heroT.coins = g.run.coins;
    g.tracker.emit('runStart', {});
  }

  /** The run's opening: a resumed run back in its shop (or on its ACT COMPLETE screen), a kit start in the shop before
   *  its wave, a dev boss start, or the first wave 700 ms in. */
  open(o: RunStart): void {
    const g = this.g;
    const snap = o.snapshot;
    g.tutorial = !save.tutorialDone && !snap && !o.act2 && !o.kit;
    if (snap) {
      // resume in the shop of the wave that was cleared
      g.waves.showLocation(snap.wave, true);
      const rs = snap.shop;
      const cards = rs?.cards.map((id) => UPGRADE_BY_ID[id]).filter(Boolean);
      g.freeRerollsLeft = rs ? rs.freeRerolls : g.run.stats.freeRerolls;
      const keep = rs && cards?.length ? { cards, sold: new Set(rs.sold), free: rs.free, goldenBought: rs.goldenBought, lastStand: rs.lastStand } : undefined;
      // saved on the ACT COMPLETE (or endless victory) screen: back to it, then its shop
      if (snap.actPending && !rs) {
        // the victory screen was saved after the ending played: Continue goes straight back to it
        if (waveInJourney(snap.wave) === JOURNEY_WAVES) this.endingShown = true;
        g.clock.after(500, () => (waveInJourney(snap.wave) === JOURNEY_WAVES ? this.victory() : this.actComplete(snap.wave)));
      } else g.clock.after(500, () => g.shop.open(rs?.bossReward ?? isBossWave(snap.wave), keep, 'WELCOME BACK!'));
    } else if ((o.act2 || o.kit) && !o.boss) {
      const kw = this.kitWave(o);
      g.run.wave = kw - 1;
      g.waves.showLocation(kw, true);
      g.clock.after(600, () => g.shop.open(isBossWave(kw - 1), undefined, `${actName(actOf(kw)).toUpperCase()} · STOCK UP`));
    } else if (o.boss) {
      const t = FOOT_BY_ID[o.boss.id];
      const wave = t?.minWave ?? 5;
      const boss = o.boss;
      g.clock.after(700, () => g.waves.beginWave(wave, boss));
    } else {
      // the opening wave's feet start building now, in the moments before it begins (and the art the title screen
      // made that this stage won't use goes)
      g.host.evictArt(o.wave ?? 1);
      g.host.warmFeet(o.wave ?? 1);
      g.clock.after(700, () => g.waves.beginWave(o.wave ?? 1));
    }
  }

  // ——— the cards ———

  /** A first-time card; `after` runs once it's closed (or straight away if it isn't shown). */
  introCard(id: IntroId, after?: () => void): void {
    const g = this.g;
    if (save.seenIntros.includes(id) || (id === 'freshness' && g.run.heatStats.freshDrain <= 0)) {
      after?.();
      return;
    }
    save.seenIntros.push(id);
    persist();
    // in the shop nothing is running: the card just opens over it
    if (g.inUpgrade) {
      this.look.intro(id, () => after?.());
      return;
    }
    this.card((closed) =>
      this.look.intro(id, () => {
        after?.();
        closed();
      }),
    );
  }

  /** Pause the fight for a card, one at a time. `open` shows it, calls `closed` once it's dismissed (after its own
   *  follow-up, so a card that leads to another keeps the fight paused) and returns a function that presses its OK. */
  card(open: CardOpen): void {
    const g = this.g;
    if (this.cardOk) {
      this.cardQueue.push(() => this.card(open));
      return;
    }
    g.paused = true;
    this.look.cardPause(true);
    let done = false;
    this.cardOk = () => {};
    const ok = open(() => {
      if (done) return;
      done = true;
      this.cardOk = null;
      const next = this.cardQueue.shift();
      if (next) {
        next();
        if (this.cardOk) return;
      }
      if (g.over) return;
      g.paused = false;
      this.look.cardPause(false);
    });
    // (a card closed as it opened, with no page to show it: Node's)
    if (!done) this.cardOk = ok;
  }

  /** The run is ending with a card up (the last pizza fell on the same frame a phase card opened): forget the card
   *  and its queue, and let the world run again, so the game over plays out. */
  dropCards(): void {
    if (!this.cardOk && !this.cardQueue.length) return;
    this.cardOk = null;
    this.cardQueue = [];
    this.g.paused = false;
    this.look.cardPause(false);
  }

  /** Show this boss phase's card if the player hasn't seen it (and hasn't turned the cards off). `after` runs once
   *  it's closed. False (and `after` doesn't run) when there's no card to show. */
  phaseCard(f: F, after: () => void): boolean {
    const g = this.g;
    if (!phaseCardsOn() || g.over || !f.alive || (f !== g.bossFoot && f !== g.miniFoot)) return false;
    const key = phaseSeenKey(f.type.id, f.phase);
    if (save.seenIntros.includes(key)) return false;
    const card = this.look.phaseCard(f, g.director.phaseCount(f), g.run.heat);
    if (!card) return false;
    this.card((closed) => {
      // (a card waiting in line for a boss that has gone since: skip it, still unseen)
      if (!f.alive || g.over) {
        queueMicrotask(closed);
        return () => {};
      }
      if (!save.seenIntros.includes(key)) save.seenIntros.push(key);
      persist();
      return card((off) => {
        if (off && phaseCardsOn()) {
          save.seenIntros.push(PHASE_CARDS_OFF);
          persist();
        }
        after();
        closed();
      });
    });
    return true;
  }

  /** A boss reached a new phase. The first time a player meets it, a card pauses the fight to show what to hit, then
   *  a short banner; after that (or with phase cards off), the explained banner. */
  phaseBanner(f: F, name: string, info: string): void {
    const g = this.g;
    // (an extra of a boss changes phase quietly: its own bar shows it)
    if (f !== g.bossFoot && f !== g.miniFoot && f.brain.extraBoss) return;
    if (!this.phaseCard(f, () => f.alive && g.banner(`PHASE ${f.phase}`, name, 'phase'))) g.banner(`PHASE ${f.phase}`, name, 'phase', info);
  }

  // ——— the acts' ends and the journey's ———

  /** An act's last boss is down: celebrate, then keep going (to the boss shop) or bank the run. The clock keeps
   *  running, as in the shop. */
  actComplete(n: number): void {
    const g = this.g;
    if (g.over) return;
    g.inUpgrade = true;
    this.look.actComplete(n);
    this.actUp = true;
    g.saves.save();
  }

  /** ACT COMPLETE's Keep Going: the boss shop (false: the screen isn't up, or the game is paused over it). */
  keepGoing(): boolean {
    if (!this.actUp || this.g.paused) return false;
    this.actUp = false;
    this.g.shop.open(true);
    return true;
  }

  /** The endless victory's Keep Going: the journey again, from its shop. */
  keepGoingEndless(): boolean {
    if (!this.actUp || this.g.paused) return false;
    this.actUp = false;
    this.g.timerStopped = false;
    this.g.shop.open(true, undefined, 'ENDLESS MODE · STOCK UP');
    return true;
  }

  /** Bank the run from ACT COMPLETE (false: the screen isn't up, or the game is paused over it). */
  bank(): boolean {
    if (!this.actUp || this.g.paused) return false;
    this.actUp = false;
    this.gameOver({ quit: true, banked: true });
    return true;
  }

  /** The journey's end: the full victory. The clock stops; endless runs can keep going (the journey again, harder). */
  victory(): void {
    const g = this.g;
    if (g.over) return;
    g.inUpgrade = true;
    const r = g.run;
    // the Sole Proprietor Unbound's fall plays the ending first (the first time through the journey)
    if (bossFor(r.wave) === 'soleunbound' && loopOf(r.wave) === 0 && !this.endingShown) {
      this.endingShown = true;
      g.timerStopped = true;
      this.look.ending(() => this.victory());
      return;
    }
    g.timerStopped = true;
    this.look.victory(this.endingShown);
    // endless: the run goes on, so it saves here and the pause menu works over the screen
    if (r.endless) {
      this.actUp = true;
      g.saves.save();
    }
  }

  /** The victory screen's bank: the run ends a winner. */
  bankVictory(): void {
    this.actUp = false;
    this.gameOver({ quit: true, victory: true });
  }

  // ——— the run's end ———

  /** What a second chance costs now (it doubles each time). */
  secondChanceCost(): number {
    return 80 * 2 ** this.g.run.secondChances;
  }

  /** The run is over: everything stops, the feet leave, and the end-of-run screens follow. */
  gameOver(o: { quit?: boolean; victory?: boolean; banked?: boolean } = {}): void {
    const g = this.g;
    if (g.over) return;
    const quit = !!o.quit;
    const victory = !!o.victory;
    const banked = !!o.banked;
    this.dropCards();
    this.actUp = false;
    g.over = true;
    g.waveActive = false;
    g.throws.clear();
    g.kit.hide();
    g.inUpgrade = false;
    g.run.combo = 0;
    this.look.over(quit);
    g.director.clear();
    if (!quit) g.slowMo = 1.2;
    g.feetLeave();
    const canSecond = !quit && !victory && !banked && g.run.heat !== 'inferno' && save.crusts >= this.secondChanceCost();
    this.look.overScreens({ quit, victory, banked, canSecond });
  }

  /** The run really ends (not before the Second Chance choice: taking it keeps the hero going): its payout, records
   *  and milestones saved. Returns the crusts it earned and whether it set a new best. */
  finish(victory: boolean): { crusts: number; newBest: boolean } {
    const g = this.g;
    const r = g.run;
    g.tracker.emit('runEnd', { victory });
    g.heroes.shutdown();
    // bosses and events were banked as they happened; the score and waves pay out now
    const crusts = r.crustsEarned(g.figOnTable());
    // records are per heat, by wave (to 100); the retired wave-31 starts (dev only now) don't write any
    const best = save.best[r.heat] ?? { score: 0, wave: 0 };
    const newBest = !r.act2Start && r.score > best.score;
    if (!r.act2Start) save.best[r.heat] = { score: Math.max(best.score, r.score), wave: Math.max(best.wave, r.wave) };
    save.crusts += r.endCrusts(g.figOnTable());
    save.runs++;
    g.perkKit.runEnd(victory);
    if (r.score > save.bestScore) save.bestScore = r.score;
    if (r.wave > save.bestWave) save.bestWave = r.wave;
    // the wave you went out on counts as reached (as it always has), so milestones come after the bests
    g.shop.checkMilestones();
    // peels earned on the last wave show on the summary
    g.earnPeels(false);
    save.tutorialDone = true;
    save.run = null;
    persist();
    return { crusts, newBest };
  }

  /** Replay the wave you lost with 3 pizzas at half slices (false: it can't be afforded). */
  secondChance(): boolean {
    const g = this.g;
    const cost = this.secondChanceCost();
    if (save.crusts < cost) return false;
    save.crusts -= cost;
    g.run.secondChances++;
    persist();
    this.look.secondChance(g.run.wave, 'closing');
    g.over = false;
    const dead = [...g.pizzas].sort((a, b) => b.maxSlices - a.maxSlices).slice(0, 3);
    for (const p of dead) {
      p.revive(Math.ceil(p.maxSlices / 2));
      p.setFresh(Math.max(p.fresh, 4));
    }
    for (const f of g.feet) if (f.alive) f.escape();
    g.director.clear();
    g.bossFoot = null;
    g.miniFoot = null;
    g.bossBar2 = null;
    g.clickables = [];
    g.host.possess(null);
    g.build.recompute();
    const w = g.run.wave;
    g.bannerShown();
    this.look.secondChance(w, 'taken');
    g.clock.after(1800, () => g.waves.beginWave(w));
    return true;
  }
}
