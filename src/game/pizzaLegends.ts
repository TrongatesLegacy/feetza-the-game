// The Legendaries' perks, kept out of the Epics' kit (src/game/pizzaPerks.ts)
// and run through it: the kit calls in at each moment (a wave starting and clearing, every frame, a stomp about to land,
// the scene going) and hands over its strength and table helpers. Each act's rules are in the core
// (src/core/legends1.ts … legends10.ts: plain state, no Phaser) and its looks in its
// view (src/game/legendView1.ts … legendView10.ts), told through the act's Look interface. This kit only builds them:
// the field the rules see (a LegendArena), the sprites the views draw with, the quips' spacing and the scene going.
//
// On the trigger bus: every moment of these perks is declared on its pizza
// (src/content/pizzas/legendaries/) and runs as a one-off of the kit's (Custom.*), in the old order: the walls and the
// tide as a wave starts, the ladle and the Citadel among a stomp's defences, the cannon and the tray as Effect.Every
// timers, the tide, the hole and the roar's timers every frame, the portal on a smack. Their hits go through the shared
// Action.Damage with Hit.Legend (legendDmg), except the ladle's ×5, worked out as the swing starts (as it always was).

import Phaser from 'phaser';
import type { Arena } from './arena';
import { Act1Legends } from '../core/legends1';
import { Legends1View } from './legendView1';
import { Act2Legends } from '../core/legends2';
import { Legends2View } from './legendView2';
import { Act3Legends } from '../core/legends3';
import { Legends3View, LEGEND3_SFX } from './legendView3';
import { Act4Legends } from '../core/legends4';
import { Legends4View, LEGEND4_SFX } from './legendView4';
import { Act5Legends } from '../core/legends5';
import { Legends5View, LEGEND5_SFX } from './legendView5';
import { Act6Legends } from '../core/legends6';
import { Legends6View, LEGEND6_SFX } from './legendView6';
import { Act7Legends } from '../core/legends7';
import { Legends7View, LEGEND7_SFX } from './legendView7';
import { Act8Legends } from '../core/legends8';
import { Legends8View, LEGEND8_SFX } from './legendView8';
import { Act9Legends } from '../core/legends9';
import { Legends9View, LEGEND9_SFX } from './legendView9';
import { Act10Legends } from '../core/legends10';
import { Legends10View, LEGEND10_SFX } from './legendView10';
import { Legends11 } from '../core/legends11';
import { Legends11View, LEGEND11_SFX } from './legendView11';
import { clockOf } from '../core/clock';
import type { LegendActs, LegendArena, LegendHost } from '../core/legendHost';

/** Sounds the Legendaries' perks play that aren't loaded at boot: Nonna's spoon and rolling pin, the Head Waiter's
 *  tray, wood and sauce smacks. All credited already. (The Legendaries' own synthesized sounds, sfx_legendbake,
 *  sfx_legendpuff, sfx_legendfanfare, sfx_legendreveal and sfx_legendstamp, have one-word names: loaded at boot.) */
export const LEGEND_SFX = [
  'sfx_nonna_spoon', 'sfx_nonna_pin', 'sfx_smack_wood_heavy', 'sfx_smack_sauce_heavy', 'sfx_smack_sauce_1',
  'sfx_headwaiter_traytoss', 'sfx_headwaiter_traybat', 'sfx_headwaiter_trayclang', 'sfx_headwaiter_service', 'sfx_smack_metal_heavy',
  // Act 2: King Honk's horn, pie and slide whistle, a cannon boom and the feet's giggles; Sandcastle Sam's walls, pour and
  // shovel; the Beach's wave, gulls and splashes
  'sfx_clownking_honkwind', 'sfx_clownking_honk', 'sfx_clownking_piesplat', 'sfx_clownking_pie', 'sfx_clownking_leap', 'sfx_hitboom', 'sfx_jokester_giggle',
  'sfx_sandcastle_walls', 'sfx_sandcastle_pour', 'sfx_sandcastle_shovel', 'sfx_sandcastle_sandland', 'sfx_smack_sand_heavy',
  'sfx_zeus_wave', 'sfx_seagull', 'sfx_kraken_splash', 'sfx_smack_water_heavy', 'sfx_smack_water_1', 'sfx_smack_tail_kinghonk',
  // Act 3: src/core/legends3.ts (its looks: src/game/legendView3.ts)
  ...LEGEND3_SFX,
  // Act 4: src/core/legends4.ts (its looks: src/game/legendView4.ts)
  ...LEGEND4_SFX,
  // Act 5: src/core/legends5.ts (its looks: src/game/legendView5.ts)
  ...LEGEND5_SFX,
  // Act 6: src/core/legends6.ts (its looks: src/game/legendView6.ts)
  ...LEGEND6_SFX,
  // Act 7: src/core/legends7.ts (its looks: src/game/legendView7.ts)
  ...LEGEND7_SFX,
  // Act 8: src/core/legends8.ts (its looks: src/game/legendView8.ts)
  ...LEGEND8_SFX,
  // Act 9: src/core/legends9.ts (its looks: src/game/legendView9.ts)
  ...LEGEND9_SFX,
  // Act 10: src/core/legends10.ts (its looks: src/game/legendView10.ts)
  ...LEGEND10_SFX,
  // batch 11: src/core/legends11.ts (its looks: src/game/legendView11.ts)
  ...LEGEND11_SFX,
];

export class LegendKit implements LegendActs {
  private a: Arena;
  private sc: Phaser.Scene;
  /** Sprites in flight (dropped at once if the scene goes). */
  private live = new Set<Phaser.GameObjects.GameObject>();
  private quipAt: Record<string, number> = {};
  /** Act 1's perks (src/core/legends1.ts) and their looks (src/game/legendView1.ts). */
  readonly act1: Act1Legends;
  /** Act 2's perks (src/core/legends2.ts) and their looks (src/game/legendView2.ts). */
  readonly act2: Act2Legends;
  /** Act 3's perks (src/core/legends3.ts) and their looks (src/game/legendView3.ts). */
  readonly act3: Act3Legends;
  /** Act 4's perks (src/core/legends4.ts) and their looks (src/game/legendView4.ts). */
  readonly act4: Act4Legends;
  /** Act 5's perks (src/core/legends5.ts) and their looks (src/game/legendView5.ts). */
  readonly act5: Act5Legends;
  /** Act 6's perks (src/core/legends6.ts) and their looks (src/game/legendView6.ts). */
  readonly act6: Act6Legends;
  /** Act 7's perks (src/core/legends7.ts) and their looks (src/game/legendView7.ts). */
  readonly act7: Act7Legends;
  /** Act 8's perks (src/core/legends8.ts) and their looks (src/game/legendView8.ts). */
  readonly act8: Act8Legends;
  /** Act 9's perks (src/core/legends9.ts) and their looks (src/game/legendView9.ts). */
  readonly act9: Act9Legends;
  /** Act 10's perks (src/core/legends10.ts) and their looks (src/game/legendView10.ts). */
  readonly act10: Act10Legends;
  /** Batch 11's (The Séance, the Saffron Crown: src/core/legends11.ts) and their looks (src/game/legendView11.ts). */
  readonly batch11: Legends11;

  constructor(arena: Arena, host: LegendHost) {
    this.a = arena;
    this.sc = arena.sc;
    const img = (x: number, y: number, k: string, u?: boolean | 'back') => this.img(x, y, k, u);
    const every = (k: string, g: number) => this.every(k, g);
    // (the core's view of the field: plain state and the game clock)
    const field: LegendArena = { allFeet: () => arena.allFeet(), allPizzas: () => arena.allPizzas(), alivePizzas: () => arena.alivePizzas(), now: () => arena.now(), clock: () => clockOf(arena.sc), peelPoint: () => arena.peelPoint() };
    this.act1 = new Act1Legends(field, host, new Legends1View(arena, img, every));
    this.act2 = new Act2Legends(field, host, new Legends2View(arena, img));
    this.act3 = new Act3Legends(field, host, new Legends3View(arena, img, every, () => host.bossFight()));
    this.act4 = new Act4Legends(field, host, new Legends4View(arena, img, every));
    this.act5 = new Act5Legends(field, host, new Legends5View(arena, img, every));
    this.act6 = new Act6Legends(field, host, new Legends6View(arena, img, every));
    this.act7 = new Act7Legends(field, host, new Legends7View(arena, img, every));
    this.act8 = new Act8Legends(field, host, new Legends8View(arena, img, every));
    this.act9 = new Act9Legends(field, host, new Legends9View(arena, img, every));
    this.act10 = new Act10Legends(field, host, new Legends10View(arena, img, every));
    this.batch11 = new Legends11(field, host, new Legends11View(arena, img, every));
  }

  private every(key: string, gap: number): boolean {
    const now = this.a.now();
    if (now - (this.quipAt[key] ?? -99) < gap) return false;
    this.quipAt[key] = now;
    return true;
  }

  /** A sprite in flight: over the table (`under`: under the other effects), or `back` behind the pizzas. */
  private img(x: number, y: number, key: string, under: boolean | 'back' = false): Phaser.GameObjects.Image {
    const o = this.sc.add.image(x, y, key);
    if (under === 'back') this.a.underLayer.add(o);
    else if (under) this.a.fxLayer.addAt(o, 0);
    else this.a.fxLayer.add(o);
    this.live.add(o);
    o.once('destroy', () => this.live.delete(o));
    return o;
  }

  // ——— the run ———

  runStart(): void {
    this.act1.runStart();
    this.act2.runStart();
    this.act3.runStart();
    this.act4.runStart();
    this.act5.runStart();
    this.act6.runStart();
    this.act7.runStart();
    this.act8.runStart();
    this.act9.runStart();
    this.act10.runStart();
    this.batch11.runStart();
  }

  /** Every hit's multiplier from the Legendaries now (Roar Roast's +30%). */
  damageMult(): number {
    return this.act3.damageMult();
  }

  // ——— the scene ———

  /** The scene is shutting down: everything in flight goes at once (no tweens). */
  clear(): void {
    this.act2.clear();
    this.act3.clear();
    this.act4.clear();
    this.act5.clear();
    this.act6.clear();
    this.act7.clear();
    this.act8.clear();
    this.act9.clear();
    this.act10.clear();
    this.batch11.clear();
    for (const o of [...this.live]) o.destroy();
    this.live.clear();
  }
}
