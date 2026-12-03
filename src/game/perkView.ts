// The pizza perks' looks and sounds: the choreography of the rules in src/core/perkKit.ts. Its named looks (LOOKS: quips, sounds, the pizza's moment as a perk's action runs) and every one-off's
// pictures: the meteors, comets, meatballs and lava bombs in flight, the rings, the ghosts, the splats, the sand
// towers and walls, the ink and soot, the stone, the mazes, the embers, the whirls, the Bifröst, the coils, the chest.
// It draws what the rules tell it and decides nothing; cosmetic randomness is crand(), and the only clock timers here
// are looks that check the state they're drawn from (the sand wall's count, as it always did).

import { clockOf } from '../core/clock';
import Phaser from 'phaser';
import { drawChest, drawDiscoBall, drawGhostRing, drawLightBeam, drawMeatball, drawMeteor, drawMusicNote, drawWaltzGhost, drawComet, drawSandWall, drawMaze, drawEmbers, drawFeather, drawFleece } from '../art/perkProps';
import { drawBifrostBand, drawHowlingWolf, drawRuneStone, drawSerpentCoil } from '../art/perkPropsNorse';
import type { FootState } from '../core/foot';
import type { Arc, Bridge, Chest, Ember, Flight, Ghost, PerkLook, Ring, Splat, Wander } from '../core/perkKit';
import type { PizzaState } from '../core/pizza';
import { BORROW_POOL, SINK_PICKS, perkTextOf } from '../core/pizzaBorrow';
import { audio } from '../systems/audio';
import type { Arena } from './arena';
import { TILT } from '../art/pizzaArt';
import { toppingDrawer } from '../art/registry';
import { makeCanvas, rng } from '../art/util';
import { crand } from '../systems/cosmeticRandom';
import { LEGEND_SFX } from './pizzaLegends';
import type { Fire } from '../effects';
import { Look, type LookId } from './perkEffects';
import { footPic, pizzaPic } from './view/pictures';
import { Trait } from '../effects/trait';

/** Sounds the perks play that aren't loaded at boot (the scene loads them with the run): Granite Crust's stone,
 *  Disco Diner Pie's jukebox, Lodge Fondue Pie's cheese, and the Epic Chef's Specials' sounds from their bosses (the
 *  Kraken's ink, the Yeti's snowball, King Honk's pie, Sandcastle Sam's walls, T-Rex Toes' growl, Iron Heel's steam,
 *  the Chimney Sweep's soot, the Cosmic Croc's meteor, the Phantom King's stir). All CC0 or CC-BY and credited already. */
export const PERK_SFX = [
  'sfx_gargoyle_stone', 'sfx_smack_tail_jukebox', 'sfx_venomnom_goo',
  'sfx_kraken_squirt', 'sfx_kraken_inked', 'sfx_yeti_snowball', 'sfx_smack_snow_heavy', 'sfx_clownking_piesplat', 'sfx_clownking_honk',
  'sfx_sandcastle_walls', 'sfx_sandcastle_sandland', 'sfx_smack_sand_heavy', 'sfx_trex_growl', 'sfx_smack_stone_heavy', 'sfx_ironheel_steam',
  'sfx_ironheel_vent', 'sfx_sweep_soot', 'sfx_cosmiccroc_meteor', 'sfx_cosmiccroc_impact', 'sfx_phantomking_stir', 'sfx_phantomking_fade',
  'sfx_smack_ghost_heavy',
  // the Epic Pizzeria pizzas (step 4, batch 2), from Act 9's myths: the Colossus's anvil, Medusa's gaze and stone,
  // Cerberus's barks, the Minotaur's walls, Hades' flare, the Sirens' song, the Harpies' screech, Charybdis's whirlpool
  // and the Golden Fleece's coins
  'sfx_colossus_anvil', 'sfx_colossus_clang', 'sfx_medusa_gaze', 'sfx_medusa_petrify', 'sfx_medusa_crumble', 'sfx_cerberus_bark',
  'sfx_cerberus_growl', 'sfx_minotaur_walls', 'sfx_minotaur_snort', 'sfx_hades_flare', 'sfx_sirensong', 'sfx_harpy', 'sfx_whirlpool',
  'sfx_kraken_splash', 'sfx_hero_coins', 'sfx_smack_gold_heavy',
  // the Epic milestones and Echo Slice (step 4, batch 3), from Act 8's Norse bosses: Fenrir's howl and snap, the
  // Bifröst's parting clouds, the Skald's saga, Thrym's cracking ice, Surtr's fireball and ignite, Jörmungandr's
  // constrict and hiss, and the Mirror Peel's echo
  'sfx_fenrir_howl', 'sfx_fenrir_snap', 'sfx_sungap', 'sfx_skaldsong', 'sfx_thrym_crack', 'sfx_thrym_shatter', 'sfx_surtr_fireball',
  'sfx_surtr_ignite', 'sfx_jormungandr_constrict', 'sfx_jormungandr_hiss', 'sfx_mirrorpeel_echo',
  // the Legendaries (step 5): src/game/pizzaLegends.ts
  ...LEGEND_SFX,
];

/** Sandcastle Sundae's wall towers: its sandcastle topping, drawn large. */
function drawSandcastle(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(150, 150);
  ctx.translate(75, 84);
  ctx.scale(2.6, 2.6);
  toppingDrawer('sandcastle')?.draw(ctx, rng(5));
  return c;
}

type Img = Phaser.GameObjects.Image;

/** A ghost as drawn: its sprite and glow, its sway's phase, and the glide's start and end. */
interface GhostLook {
  img: Img;
  glow: Img;
  ph: number;
  gx: number;
  gy: number;
  from: { x: number; y: number; gx: number; gy: number } | null;
}

export class PerkView implements PerkLook {
  private a: Arena;
  private sc: Phaser.Scene;
  /** When a quip (or a pizza's moment) of each kind last played (they'd stack up over a busy wave). */
  private quipAt: Record<string, number> = {};
  private flights = new Map<Flight | Arc, Img[]>();
  private rings = new Map<Ring, { img: Img; glow: Img }>();
  private ghosts = new Map<Ghost, GhostLook>();
  private splats = new Map<PizzaState, Img>();
  private sandTowers: Img[] = [];
  private inkBlobs = new Map<FootState, { blobs: Img[]; tintAt: number }>();
  private sootClouds = new Map<FootState, { clouds: Img[]; tintAt: number }>();
  private cracks = new Map<FootState, { crack: Img; tintAt: number }>();
  private mazes = new Map<FootState, Img>();
  private whirls = new Map<FootState, { img: Img; tintAt: number }>();
  private coils = new Map<FootState, { img: Img; tintAt: number; co: { s: number } }>();
  private emberLooks = new Map<Ember, { img: Img; glow: Img; ph: number }>();
  private bridgeLooks = new Map<Bridge, { img: Img; glow: Img; ph: number }>();
  private chests = new Map<Chest, { img: Img; glow: Img }>();
  /** T-Rex Ribs: when its last shake played. */
  private quakeFx = -99;

  constructor(arena: Arena) {
    this.a = arena;
    this.sc = arena.sc;
    const tex: [string, () => HTMLCanvasElement][] = [
      ['pk_meatball', drawMeatball],
      ['pk_meteor', drawMeteor],
      ['pk_ring', drawGhostRing],
      ['pk_chest', () => drawChest(false)],
      ['pk_chest_open', () => drawChest(true)],
      ['pk_disco', drawDiscoBall],
      ['pk_note', drawMusicNote],
      ['pk_beam', drawLightBeam],
      ['pk_waltzghost', drawWaltzGhost],
      ['pk_comet', drawComet],
      ['pk_sandcastle', drawSandcastle],
      ['pk_sandwall', drawSandWall],
      ['pk_maze', drawMaze],
      ['pk_embers', drawEmbers],
      ['pk_feather', drawFeather],
      ['pk_fleece', drawFleece],
      ['pk_bifrost', drawBifrostBand],
      ['pk_coil', drawSerpentCoil],
      ['pk_wolf', drawHowlingWolf],
      ['pk_rune0', () => drawRuneStone(0)],
      ['pk_rune1', () => drawRuneStone(1)],
      ['pk_rune2', () => drawRuneStone(2)],
    ];
    for (const [k, draw] of tex) if (!this.sc.textures.exists(k)) this.sc.textures.addCanvas(k, draw());
  }

  /** A quip (or a pizza's moment) of this kind at most every `gap` seconds. */
  private every(key: string, gap: number): boolean {
    const now = this.a.now();
    if (now - (this.quipAt[key] ?? -99) < gap) return false;
    this.quipAt[key] = now;
    return true;
  }

  fired(pies: readonly PizzaState[]): void {
    for (const p of pies) pizzaPic(p).perkFired({ quip: false });
  }

  redraw(p: PizzaState): void {
    const pic = pizzaPic(p);
    if (pic.root.active) pic.redraw();
  }

  untint(f: FootState): void {
    footPic(f).stone(false);
    footPic(f).clearTint();
  }

  /** Fade images out (now: the scene is going, so destroy them without starting tweens). */
  private dropImgs(imgs: Img[], now = false): void {
    for (const o of imgs) {
      if (!o.active) continue;
      this.sc.tweens.killTweensOf(o);
      if (now) o.destroy();
      else this.sc.tweens.add({ targets: o, alpha: 0, duration: 250, onComplete: () => o.destroy() });
    }
  }

  /** Keep a foot tinted while the effect lasts: every smack's flash clears a tint, so it goes back on after. */
  private keepTint(fs: FootState, col: number, at: number, now: number): number {
    const f = footPic(fs);
    if (f.flashing || f.stunT > 0 || now - at < 0.2) return at;
    f.tint(col);
    return now;
  }

  // ════════════════════════════ the named looks ════════════════════════════

  /** What's shown when a perk's action runs (its pizza's look: Look.For(Action.X, Look.Y), src/effects/looks.ts): quips, sounds, the pizza's moment. Never gameplay. */
  private readonly LOOKS: Record<Exclude<LookId, typeof Look.NightMark>, (fire: Fire) => void> = {
    [Look.Fired]: (fire) => {
      for (const p of fire.pizzas) pizzaPic(p).perkFired();
    },
    [Look.Pinata]: ({ foot: f }) => {
      if (!f) return;
      this.a.fx.party(f.cx, f.cy, 50);
      this.a.quip(f.cx, f.cy - 120, 'PIÑATA!', '#ff7ad9', 46);
      audio.sfx('sfx_combo', { rate: 1.2 });
    },
    [Look.FreeReroll]: ({ pizza: t }) => {
      if (!t) return;
      this.a.quip(t.x, t.surfaceY - 170, 'FREE REROLL!', '#ffb347', 36);
      pizzaPic(t).perkFired({ quip: false });
      audio.sfx('sfx_coin', { rate: 1.3 });
    },
    [Look.Feast]: ({ pizza: p }) => {
      if (!p) return;
      this.a.quip(p.x, p.surfaceY - 180, 'FEAST! +1 SLICE ALL ROUND', '#7dff9a', 34);
      pizzaPic(p).perkFired({ quip: false });
    },
    [Look.GarlicMeter]: ({ pizza: p }) => {
      if (!p) return;
      this.a.quip(p.x, p.surfaceY - 150, 'GARLIC BUTTER: METER UP', '#ffe08a', 30);
      pizzaPic(p).perkFired({ quip: false });
    },
    [Look.Sticky]: ({ foot: f }) => {
      if (!f) return;
      footPic(f).tint(0xb07a4a);
      this.a.quip(f.x, f.cy - 120, 'STICKY!', '#d8a060', 36);
    },
    [Look.Fondue]: ({ foot: f, pizza: p }) => {
      if (!f) return;
      footPic(f).tint(0xffd870);
      this.a.quip(f.x, f.cy - 120, 'STUCK IN THE FONDUE!', '#ffd870', 34);
      this.a.sfx('sfx_venomnom_goo', { volume: 0.45, rate: 1.25, throttle: 200 });
      if (p) pizzaPic(p).perkFired({ quip: false });
    },
    [Look.Slipped]: ({ foot: f }) => {
      if (!f) return;
      this.a.quip(f.x, f.cy - 120, 'SLIPPED!', '#ff6a4d', 38);
      this.a.sfx('sfx_boing', { volume: 0.6, rate: 1.4 });
    },
    [Look.HotHoney]: ({ foot: f }) => {
      if (!f) return;
      if (!f.native(Trait.ImmuneSlow)) footPic(f).tint(0xffc040);
      this.a.quip(f.x, f.cy - 120, 'HOT HONEY!', '#ffb020', 38);
      this.a.sfx('sfx_fire', { volume: 0.5 });
    },
    [Look.ColdSmoked]: ({ foot: f }) => {
      if (!f) return;
      this.a.fx.frost(f.cx, f.cy);
      this.a.quip(f.x, f.cy - 120, 'COLD SMOKED!', '#a8e0ff', 38);
      this.a.sfx('sfx_freeze');
    },
    [Look.OldTown]: (fire) => {
      const p = fire.pizza;
      if (!p) return;
      this.a.quip(p.x, p.surfaceY - 170, `OLD TOWN: +${Math.round(6 * fire.k())} TIPS`, '#ffd23f', 32);
      pizzaPic(p).perkFired({ quip: false });
    },
    [Look.MoonCheese]: (fire) => {
      this.a.quip(960, 330, 'MOON CHEESE: DOUBLE DAMAGE!', '#cfe4ff', 40);
      for (const p of fire.pizzas) pizzaPic(p).perkFired({ quip: false });
    },
    [Look.VictoryLap]: () => this.a.quip(960, 330, 'VICTORY LAP!', '#ffd23f', 44),
    [Look.Tuna]: ({ pizzas: [p] }) => {
      if (!p) return;
      this.a.quip(p.x, p.surfaceY - 170, 'TUNA TIME!', '#ffe08a', 34);
      pizzaPic(p).perkFired({ quip: false });
    },
    [Look.PerfectPie]: ({ pizzas: [p] }) => {
      if (p) this.a.quip(p.x, p.surfaceY - 190, 'PERFECT PIE!', '#ffd23f', 36);
    },
    [Look.FireLane]: ({ foot, ev, pizzas }) => void (foot && this.fireLane(foot.cx || ('x' in ev ? ev.x : 0), pizzas)),
    [Look.DanceBreak]: ({ pizzas }) => this.danceBreak(pizzas),
    [Look.DanceNote]: ({ foot }) => void (foot && this.danceNote(foot)),
    [Look.GhostPass]: ({ foot: f, pizza: p }) => {
      if (!f || !p) return;
      const a = this.a;
      a.quip(f.x, p.surfaceY - 140, 'PASSED RIGHT THROUGH!', '#bfe8ff', 38);
      pizzaPic(p).perkFired({ quip: false });
      a.sfx('sfx_whoosh', { volume: 0.7, rate: 0.6 });
      a.fx.ring(p.x, p.surfaceY - 20, 0xbfe8ff, 2, 0.45);
      this.sc.tweens.add({ targets: pizzaPic(p).root, alpha: { from: 0.25, to: 1 }, duration: 600, ease: 'Sine.Out' });
    },
    [Look.GoldenCrust]: ({ pizza: p }) => {
      if (!p) return;
      this.a.quip(p.x, p.surfaceY - 190, '+1 GOLDEN CRUST', '#ffd23f', 36);
      pizzaPic(p).perkFired({ quip: false });
      this.a.fx.glint(p.x, p.surfaceY - 60, 8);
    },
  };

  /** (Midnight Slice's mark is Act 7's view's: the kit sends it there.) */
  show(look: LookId, fire: Fire): void {
    if (look !== Look.NightMark) this.LOOKS[look](fire);
  }

  /** Dragon Fruit Flambé: a tall column of fire from the table up through the lane. */
  private fireLane(x: number, pies: readonly PizzaState[]): void {
    const a = this.a;
    const table = (a.alivePizzas()[0]?.surfaceY ?? 820) - 20;
    const col = this.sc.add.image(x, table, 'glow').setOrigin(0.5, 1).setTint(0xff6a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9, 0.2).setAlpha(0.95);
    const core = this.sc.add.image(x, table, 'glow').setOrigin(0.5, 1).setTint(0xfff0a0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4, 0.2).setAlpha(1);
    a.fxLayer.add([col, core]);
    this.sc.tweens.add({ targets: col, scaleY: table / 120, duration: 160, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: core, scaleY: table / 130, duration: 160, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: [col, core], alpha: 0, scaleX: 0.2, delay: 260, duration: 420, onComplete: () => { col.destroy(); core.destroy(); } });
    for (let y = table; y > 80; y -= 55) this.sc.time.delayedCall((table - y) * 0.25, () => a.fx.burn(x + (crand() - 0.5) * 60, y));
    a.quip(x, 260, 'DRAGON FIRE!', '#ff7a3a', 40);
    a.sfx('sfx_fire', { volume: 0.8 });
    this.fired(pies);
    a.shake(160, 0.004);
  }

  /** Disco Diner Pie's dance break: the ball drops in over the pie and swings its light across the table. */
  private danceBreak(pies: readonly PizzaState[]): void {
    const a = this.a;
    const src = pies[0];
    const cols = [0xff4a9a, 0x38d8ff, 0xffd23f, 0x7dff7a];
    a.quip(960, 300, 'DANCE BREAK!', '#ff7ad9', 54);
    a.sfx('sfx_smack_tail_jukebox', { volume: 0.9 });
    this.sc.time.delayedCall(260, () => a.sfx('sfx_smack_tail_jukebox', { volume: 0.7, rate: 1.26 }));
    this.fired(pies);
    if (src) {
      // the ball drops in above the pie, spins its light about and goes back up
      const bx = src.x;
      const by = src.surfaceY - 330;
      const ball = this.sc.add.image(bx, -140, 'pk_disco').setScale(1.15);
      const halo = this.sc.add.image(bx, by, 'glow').setTint(0xffd8f4).setBlendMode(Phaser.BlendModes.ADD).setScale(1.6).setAlpha(0);
      a.fxLayer.add([halo, ball]);
      this.sc.tweens.add({ targets: ball, y: by, duration: 320, ease: 'Back.Out' });
      this.sc.tweens.add({ targets: halo, alpha: 0.55, duration: 300, yoyo: true, hold: 1300 });
      this.sc.tweens.add({ targets: ball, angle: { from: -8, to: 8 }, duration: 300, yoyo: true, repeat: 3, ease: 'Sine.InOut' });
      this.sc.tweens.add({ targets: ball, y: -160, delay: 1900, duration: 360, ease: 'Back.In', onComplete: () => { ball.destroy(); halo.destroy(); } });
      // four beams of coloured light swing out of the ball across the table
      for (let i = 0; i < 4; i++) {
        const beam = this.sc.add.image(bx, by, 'pk_beam').setOrigin(0.5, 0).setTint(cols[i]).setBlendMode(Phaser.BlendModes.ADD).setScale(1.6, 1.5).setAlpha(0);
        beam.setRotation(-0.9 + i * 0.6);
        a.fxLayer.addAt(beam, 0);
        this.sc.tweens.add({ targets: beam, alpha: 0.75, duration: 220, delay: 200 + i * 60 });
        this.sc.tweens.add({ targets: beam, rotation: beam.rotation + (i % 2 ? -0.7 : 0.7), duration: 900, delay: 200, yoyo: true, ease: 'Sine.InOut' });
        this.sc.tweens.add({ targets: beam, alpha: 0, delay: 1800, duration: 300, onComplete: () => beam.destroy() });
      }
    }
  }

  /** The dance break on a foot: a note bouncing over it in time, and a ring of the light on it. */
  private danceNote(f: FootState): void {
    const a = this.a;
    const cols = [0xff4a9a, 0x38d8ff, 0xffd23f, 0x7dff7a];
    for (let n = 0; n < 2; n++) {
      const note = this.sc.add.image(f.cx + (n ? 40 : -40), f.cy - 90, 'pk_note').setTint(cols[(n + Math.floor(f.cx)) % 4]).setScale(0.75).setAlpha(0);
      a.fxLayer.add(note);
      this.sc.tweens.add({ targets: note, alpha: 1, duration: 140, delay: n * 220 });
      this.sc.tweens.add({ targets: note, y: note.y - 36, duration: 260, delay: n * 220, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
      this.sc.tweens.add({ targets: note, alpha: 0, x: note.x + (n ? 30 : -30), delay: 1500 + n * 220, duration: 400, onComplete: () => note.destroy() });
    }
    a.fx.ring(f.cx, f.cy + 40, cols[Math.floor(f.cx) % 4], 1.3, 0.4);
  }

  // ════════════════════════════ flights ════════════════════════════

  private flown(k: Flight | Arc): Img[] {
    return this.flights.get(k) ?? [];
  }

  private land(k: Flight | Arc): void {
    for (const o of this.flown(k)) o.destroy();
    this.flights.delete(k);
  }

  meteor(m: Flight): void {
    const img = this.sc.add.image(m.x, m.y, 'pk_meteor').setScale(0.85);
    this.a.fxLayer.add(img);
    this.flights.set(m, [img]);
    this.a.sfx('sfx_whoosh', { volume: 0.6, rate: 0.7 });
  }

  meteorAt(m: Flight): void {
    const [img] = this.flown(m);
    img?.setPosition(m.x, m.y);
    if (crand() < 0.5 && img) this.a.fx.burn(img.x + 20, img.y - 20);
  }

  meteorHit(m: Flight, f: FootState): void {
    const a = this.a;
    this.land(m);
    a.fx.explosion(f.cx, f.cy, 180);
    a.shake(180, 0.006);
    a.sfx('sfx_explosion', { volume: 0.7, throttle: 80 });
  }

  meteorQuip(f: FootState): void {
    this.a.quip(f.x, f.cy - 130, 'METEOR!', '#ff9a3a', 40);
  }

  comet(head: Flight, halo: Flight, f: FootState, pies: PizzaState[], _light: boolean): void {
    const a = this.a;
    const dir = f.cx > 1200 ? -1 : 1;
    // (its tail streams up behind it, whichever side it comes from)
    const m = this.sc.add.image(head.x, head.y, 'pk_comet').setScale(0.9).setFlipX(dir < 0).setOrigin(dir < 0 ? 1 - 110 / 320 : 110 / 320, 210 / 320);
    const hl = this.sc.add.image(halo.x, halo.y, 'glow').setTint(0x7ab8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(1.1).setAlpha(0.8);
    a.fxLayer.add([hl, m]);
    this.flights.set(head, [m, hl]);
    a.sfx('sfx_cosmiccroc_meteor', { volume: 0.6, throttle: 200 });
    this.fired(pies);
    this.cometDir.set(head, dir);
  }

  private cometDir = new WeakMap<Flight, number>();

  cometAt(head: Flight): void {
    const [m, hl] = this.flown(head);
    if (!m) return;
    m.setPosition(head.x, head.y);
    hl?.setPosition(head.x, head.y);
    const dir = this.cometDir.get(head) ?? 1;
    if (crand() < 0.7) this.a.fx.propTrail(m.x + dir * 14, m.y - 14, crand() < 0.5 ? 0x9ad0ff : 0xffffff, 0.7);
  }

  cometHit(head: Flight, f: FootState, light: boolean): void {
    const a = this.a;
    this.land(head);
    a.fx.explosion(f.cx, f.cy, light ? 120 : 170);
    a.fx.ring(f.cx, f.cy + 20, 0x9ad0ff, 2, 0.45);
    a.shake(light ? 110 : 170, light ? 0.004 : 0.006);
    a.sfx('sfx_cosmiccroc_impact', { volume: 0.6, throttle: 120 });
  }

  cometQuip(f: FootState): void {
    this.a.quip(f.x, f.cy - 140, 'COMET! ×4', '#9ad0ff', 42);
  }

  meatball(b: Flight): void {
    const ball = this.sc.add.image(b.x, b.y, 'pk_meatball').setScale(0.9);
    this.a.fxLayer.add(ball);
    this.flights.set(b, [ball]);
  }

  meatballAt(b: Flight): void {
    this.flown(b)[0]?.setPosition(b.x, b.y).setAngle(b.angle);
  }

  meatballRoll(_b: Flight): void {
    audio.sfx('sfx_boing', { volume: 0.4, rate: 0.7, throttle: 120 });
  }

  meatballGone(b: Flight): void {
    this.land(b);
  }

  meatballHit(t: FootState): void {
    const a = this.a;
    a.fx.impact(t.cx, t.cy, false);
    a.fx.splat(t.cx, t.cy, false);
    a.quip(t.x, t.cy - 110, 'MEATBALL!', '#ff8a5a', 34);
  }

  erupt(p: PizzaState): void {
    const a = this.a;
    a.flash(500, 255, 110, 30);
    a.shake(900, 0.016);
    a.rumble(1, 600);
    a.fx.explosion(p.x, p.surfaceY - 40, 420);
    a.quip(p.x, p.surfaceY - 220, 'ERUPTION!', '#ff5a1a', 72);
    pizzaPic(p).perkFired({ quip: false });
    a.sfx('sfx_explosion');
    a.sfx('sfx_fire');
    for (let i = 0; i < 24; i++) this.sc.time.delayedCall(i * 40, () => a.fx.burn(p.x + (crand() - 0.5) * 220, p.surfaceY - crand() * 200));
  }

  lavaBomb(b: Flight): void {
    const bomb = this.sc.add.image(b.x, b.y, 'glow').setTint(0xff5a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.35);
    this.a.fxLayer.add(bomb);
    this.flights.set(b, [bomb]);
  }

  lavaAt(b: Flight): void {
    const [bomb] = this.flown(b);
    bomb?.setPosition(b.x, b.y);
    if (crand() < 0.4 && bomb) this.a.fx.burn(bomb.x, bomb.y);
  }

  lavaHit(b: Flight, f: FootState): void {
    this.land(b);
    // (where the bomb came down: its flight ends on the foot's place as it was thrown)
    if (f.alive) this.a.fx.explosion(b.x, b.y, 140);
  }

  snowball(a: Arc, p: PizzaState): void {
    const ball = this.sc.add.image(a.x0, a.y0, 'p_snowball').setScale(0.85);
    this.a.fxLayer.add(ball);
    this.flights.set(a, [ball]);
    this.a.sfx('sfx_yeti_snowball', { volume: 0.55, throttle: 120 });
    pizzaPic(p).perkFired({ quip: false });
  }

  snowballAt(s: Arc): void {
    const [ball] = this.flown(s);
    if (!ball) return;
    const u = s.u;
    ball.setPosition(s.x0 + (s.tx() - s.x0) * u, s.y0 + (s.ty() - s.y0) * u - Math.sin(Math.PI * u) * s.lift).setRotation(u * 7);
    if (crand() < 0.35) this.a.fx.propTrail(ball.x, ball.y, 0xdff2ff, 0.4);
  }

  snowballHit(s: Arc, t: FootState): void {
    const a = this.a;
    this.land(s);
    a.fx.frost(t.cx, t.cy);
    a.fx.ring(t.cx, t.cy + 30, 0xbfe8ff, 1.3, 0.45);
    // packed snow bursting off it
    for (let i = 0; i < 8; i++) {
      const ang = crand() * Math.PI * 2;
      const c = this.sc.add.image(t.cx, t.cy, 'p_snowball').setScale(0.18 + crand() * 0.14);
      a.fxLayer.add(c);
      this.sc.tweens.add({ targets: c, x: c.x + Math.cos(ang) * 90, y: c.y + Math.sin(ang) * 60 + 50, alpha: 0, scale: 0.05, duration: 420, ease: 'Quad.Out', onComplete: () => c.destroy() });
    }
    a.sfx('sfx_smack_snow_heavy', { volume: 0.6, throttle: 100 });
  }

  snowballQuip(t: FootState, frozen: boolean): void {
    if (frozen) this.a.quip(t.x, t.cy - 130, t.insulated ? 'SNOWBALL! (INSULATED)' : 'SNOWBALL! FROZEN', '#bfe8ff', 34);
    else this.a.quip(t.x, t.cy - 130, 'SNOWBALL! CHILLED', '#bfe8ff', 34);
  }

  spreadStart(x: number, y: number, pies: PizzaState[]): void {
    const a = this.a;
    a.sfx('sfx_surtr_fireball', { volume: 0.45, throttle: 250 });
    if (this.every('surtrQuip', 1.5)) a.quip(x, y - 140, "SURTR'S FIRE SPREADS!", '#ffb060', 34);
    if (this.every('surtrFire', 1.5)) this.fired(pies);
  }

  private spreadPrev = new WeakMap<Arc, { px: number; py: number }>();

  spreadBall(s: Arc): void {
    const ball = this.sc.add.image(s.x0, s.y0, 'p_fireball').setScale(0.5);
    this.a.fxLayer.add(ball);
    this.flights.set(s, [ball]);
    this.spreadPrev.set(s, { px: s.x0, py: s.y0 });
  }

  spreadAt(s: Arc): void {
    const [ball] = this.flown(s);
    const prev = this.spreadPrev.get(s);
    if (!ball || !prev) return;
    const u = s.u;
    const tx = s.tx();
    const ty = s.ty();
    const bx = s.x0 + (tx - s.x0) * u;
    const by = s.y0 + (ty - s.y0) * u - Math.sin(Math.PI * u) * s.lift;
    // (it points the way it flies, its flames trailing: the drawing falls head down)
    if (bx !== prev.px || by !== prev.py) ball.setRotation(Math.atan2(by - prev.py, bx - prev.px) - Math.PI / 2);
    ball.setPosition(bx, by);
    prev.px = bx;
    prev.py = by;
    if (crand() < 0.6) this.a.fx.propTrail(bx, by, crand() < 0.5 ? 0xff7a1a : 0xffd070, 0.45);
  }

  spreadLand(s: Arc, o: FootState, caught: boolean): void {
    const a = this.a;
    const tx = s.tx();
    const ty = s.ty();
    this.land(s);
    a.fx.burn(tx, ty);
    a.fx.ring(tx, ty + 20, 0xff7a1a, 1.1, 0.45);
    a.sfx('sfx_surtr_ignite', { volume: 0.35, throttle: 200 });
    if (!caught) return;
    for (let i = 0; i < 3; i++) this.sc.time.delayedCall(i * 80, () => o.alive && a.fx.burn(o.cx + (crand() - 0.5) * 50, o.cy + (crand() - 0.5) * 50));
  }

  // ════════════════════════════ timers and kills ════════════════════════════

  steamVents(pies: PizzaState[], _light: boolean): void {
    const a = this.a;
    a.quip(960, 300, 'STEAM VENTS!', '#e8f0ff', 50);
    a.sfx('sfx_ironheel_vent', { volume: 0.75 });
    a.sfx('sfx_ironheel_steam', { volume: 0.6 });
    this.fired(pies);
  }

  steamJet(f: FootState, light: boolean): void {
    const a = this.a;
    const table = (a.alivePizzas()[0]?.surfaceY ?? 820) - 10;
    const x = f.cx;
    // a jet of steam rushing up the lane from the table to the foot, its glow behind it
    const jet = this.sc.add.image(x, table, 'glow').setOrigin(0.5, 1).setTint(0xf4f8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.7, 0.2).setAlpha(0.7);
    a.fxLayer.addAt(jet, 0);
    this.sc.tweens.add({ targets: jet, scaleY: Math.max(0.5, (table - f.cy) / 110), duration: 140, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: jet, alpha: 0, scaleX: 0.25, delay: 200, duration: 380, onComplete: () => jet.destroy() });
    for (let i = 0; i < (light ? 4 : 7); i++) {
      const puff = this.sc.add.image(x + (crand() - 0.5) * 40, table, 'p_steam').setScale(0.2).setAlpha(0.85);
      a.fxLayer.addAt(puff, 0);
      this.sc.tweens.add({ targets: puff, y: f.cy + 40 + crand() * 80, x: puff.x + (crand() - 0.5) * 60, scale: 0.45 + crand() * 0.25, alpha: 0, delay: i * 35, duration: 520 + crand() * 200, ease: 'Quad.Out', onComplete: () => puff.destroy() });
    }
    a.fx.ring(x, table - 10, 0xe8f0ff, 1.2, 0.35);
  }

  sirenSong(src: PizzaState | undefined, pies: PizzaState[]): void {
    const a = this.a;
    a.quip(960, 300, "SIREN'S SONG!", '#8ff0e0', 50);
    a.sfx('sfx_sirensong', { volume: 0.7 });
    this.fired(pies);
    if (src) {
      // the song rolling out over the table from the pie, in soft rings
      for (let i = 0; i < 3; i++) this.sc.time.delayedCall(i * 180, () => a.fx.ring(src.x, src.surfaceY - 30, 0x8ff0e0, 1.6 + i * 0.5, 0.4));
    }
  }

  sirenFoot(src: PizzaState | undefined, f: FootState, stunned: boolean, light: boolean): void {
    const a = this.a;
    if (stunned) footPic(f).tint(0x9ae8e0);
    // notes drifting from the pie to it, and swaying over it
    const sx = src?.x ?? 960;
    const sy = (src?.surfaceY ?? 820) - 60;
    for (let n = 0; n < (light ? 1 : 2); n++) {
      const note = this.sc.add.image(sx, sy, 'p9_note').setScale(0.3).setAlpha(0).setTint(n ? 0xd8c8ff : 0x9af0e0);
      a.fxLayer.add(note);
      const tx = f.cx + (n ? 40 : -40);
      const ty = f.cy - 90;
      this.sc.tweens.add({ targets: note, alpha: 1, duration: 120, delay: n * 160 });
      this.sc.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 520,
        delay: n * 160,
        ease: 'Sine.Out',
        onUpdate: (tw) => {
          const u = tw.getValue() ?? 0;
          note.setPosition(sx + (tx - sx) * u, sy + (ty - sy) * u - Math.sin(Math.PI * u) * 90).setScale(0.3 + 0.25 * u);
        },
      });
      this.sc.tweens.add({ targets: note, angle: { from: -14, to: 14 }, duration: 300, yoyo: true, repeat: 2, delay: 680 + n * 160, ease: 'Sine.InOut' });
      this.sc.tweens.add({ targets: note, alpha: 0, y: ty - 50, delay: 1500 + n * 160, duration: 400, onComplete: () => note.destroy() });
    }
    a.fx.ring(f.cx, f.cy + 30, 0x8ff0e0, 1.1, 0.4);
  }

  fleece(f: FootState, pct: number, pies: PizzaState[]): void {
    const a = this.a;
    const x = f.cx;
    const y = Math.max(220, f.cy - 60);
    const glow = this.sc.add.image(x, y, 'glow').setTint(0xffd04a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4).setAlpha(0);
    const img = this.sc.add.image(x, y - 80, 'pk_fleece').setScale(0.4).setAlpha(0);
    a.fxLayer.add([glow, img]);
    this.sc.tweens.add({ targets: img, y, scale: 1, alpha: 1, duration: 420, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: glow, scale: 1.6, alpha: 0.7, duration: 420, yoyo: true, hold: 700 });
    this.sc.tweens.add({ targets: img, angle: { from: -5, to: 5 }, duration: 400, yoyo: true, repeat: 1, delay: 420, ease: 'Sine.InOut' });
    this.sc.tweens.add({ targets: img, alpha: 0, y: y - 60, delay: 1500, duration: 400, onComplete: () => { img.destroy(); glow.destroy(); } });
    a.fx.glint(x, y, 6);
    a.fx.ring(x, y + 40, 0xffd04a, 2, 0.45);
    a.sfx('sfx_smack_gold_heavy', { volume: 0.5 });
    this.sc.time.delayedCall(200, () => a.sfx('sfx_hero_coins', { volume: 0.5 }));
    a.quip(x, y - 120, `GOLDEN FLEECE: +${pct}% TIPS`, '#ffd23f', 38);
    this.fired(pies);
  }

  saga(p: PizzaState, pct: number, light: boolean): void {
    const a = this.a;
    const x = p.x;
    const y = p.surfaceY - 60;
    a.sfx('sfx_skaldsong', { volume: 0.7, throttle: 1500 });
    a.fx.ring(p.x, p.surfaceY - 24, 0xffd070, 2, 0.45);
    for (let i = 0; i < (light ? 2 : 3); i++) {
      const r = this.sc.add.image(x + (i - 1) * 56, y, `pk_rune${i}`).setScale(0.15).setAlpha(0).setAngle((i - 1) * 8);
      a.fxLayer.add(r);
      this.sc.tweens.add({ targets: r, y: y - 110 - i * 20, scale: 0.55, alpha: 1, duration: 520, delay: i * 140, ease: 'Back.Out' });
      this.sc.tweens.add({ targets: r, alpha: 0, y: y - 170 - i * 20, delay: 1300 + i * 140, duration: 400, onComplete: () => r.destroy() });
    }
    const tints = [0xffd070, 0x6a9ae0, 0xe8584a];
    for (let i = 0; i < (light ? 3 : 6); i++) {
      const n = this.sc.add.image(x + (crand() - 0.5) * 80, y, 'p9_note').setScale(0.22).setTint(tints[i % 3]).setAlpha(0);
      a.fxLayer.add(n);
      this.sc.tweens.add({ targets: n, alpha: 1, duration: 150, delay: i * 90 });
      this.sc.tweens.add({ targets: n, y: y - 150 - crand() * 70, x: n.x + (crand() - 0.5) * 90, angle: (crand() - 0.5) * 40, delay: i * 90, duration: 1100, ease: 'Sine.Out' });
      this.sc.tweens.add({ targets: n, alpha: 0, delay: 900 + i * 90, duration: 350, onComplete: () => n.destroy() });
    }
    a.quip(p.x, p.surfaceY - 210, `SKALD'S SAGA: +${pct}% DAMAGE`, '#ffd070', 32);
    pizzaPic(p).perkFired({ quip: false });
  }

  forgeStrike(p: PizzaState, pct: number, light: boolean): void {
    const a = this.a;
    const y = p.surfaceY - 40;
    a.sfx('sfx_colossus_anvil', { volume: 0.6 });
    this.sc.time.delayedCall(140, () => a.sfx('sfx_colossus_clang', { volume: 0.45, rate: 0.9 }));
    a.fx.ring(p.x, p.surfaceY - 20, 0xffa040, 1.8, 0.45);
    // sparks thrown up and out off the pie, falling back as they cool
    for (let i = 0; i < (light ? 8 : 16); i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.4;
      const sp = 220 + crand() * 260;
      const s = this.sc.add.image(p.x + (crand() - 0.5) * 40, y, 'glow').setTint(crand() < 0.5 ? 0xffd070 : 0xff7a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.08 + crand() * 0.06);
      a.fxLayer.add(s);
      this.sc.tweens.add({ targets: s, x: s.x + Math.cos(ang) * sp * 0.6, y: s.y + Math.sin(ang) * sp * 0.5 + 90, alpha: 0, scale: 0.02, duration: 520 + crand() * 300, ease: 'Quad.Out', onComplete: () => s.destroy() });
    }
    // a bronze plate glinting up off the pie
    const plate = this.sc.add.image(p.x, y, 'p_colossus_glint').setScale(0.3).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
    a.fxLayer.add(plate);
    this.sc.tweens.add({ targets: plate, y: y - 70, scale: 0.6, alpha: 0, duration: 600, ease: 'Quad.Out', onComplete: () => plate.destroy() });
    a.quip(p.x, p.surfaceY - 180, `THE FORGE: +${pct}% DAMAGE`, '#ffb060', 32);
    pizzaPic(p).perkFired({ quip: false });
  }

  lossTipsQuip(ps: PizzaState[], pct: number): void {
    this.a.quip(ps[0].x, ps[0].surfaceY - 190, `SEASIDE FRITTO: +${pct}% TIPS`, '#8fe0ff', 30);
    this.fired(ps);
  }

  frostFire(f: FootState, p: PizzaState, frozen: boolean): void {
    const a = this.a;
    if (frozen) {
      a.fx.frost(f.cx, f.cy);
      a.sfx('sfx_freeze');
    }
    a.quip(f.x, f.cy - 120, 'FIRE AND ICE!', '#ffb070', 38);
    pizzaPic(p).perkFired({ quip: false });
  }

  frostFireBurn(f: FootState): void {
    this.a.fx.burn(f.cx, f.cy);
    this.a.sfx('sfx_fire', { volume: 0.6 });
  }

  // ════════════════════════════ stomps ════════════════════════════

  shellShut(f: FootState, p: PizzaState): void {
    const a = this.a;
    a.quip(f.x, p.surfaceY - 140, 'SHELL SHUT!', '#cfe8e0', 38);
    pizzaPic(p).perkFired({ quip: false });
    a.sfx('sfx_shield', { volume: 0.7 });
    a.fx.ring(p.x, p.surfaceY - 20, 0xcfe8e0, 2, 0.45);
  }

  /** Granite Crust: the pie flashes grey and cracks, stone dust bursts off it. */
  stone(f: FootState, p: PizzaState, boss: boolean, sec: number): void {
    const a = this.a;
    const pic = pizzaPic(p);
    pic.stoneFlash(boss ? 650 : Math.round(sec * 1000));
    pic.perkFired({ quip: false });
    a.quip(f.x, p.surfaceY - 150, 'TURNED TO STONE!', '#f2ece0', 44);
    a.sfx('sfx_gargoyle_stone', { volume: 0.75, rate: 1.15 });
    a.shake(140, 0.004);
    a.fx.ring(p.x, p.surfaceY - 24, 0xcfc6b4, 2.2, 0.45);
    a.fx.ring(f.x, p.surfaceY - 60, 0xffffff, 1.4, 0.5);
    // the dust and chips flying off the stone
    for (let i = 0; i < 14; i++) {
      const ang = Math.PI + crand() * Math.PI;
      const sp = 140 + crand() * 260;
      const chip = this.sc.add.image(f.x + (crand() - 0.5) * 80, p.surfaceY - 40, i % 3 ? 'crumb2' : 'shard').setTint(i % 2 ? 0x9a9488 : 0xcfc6b4).setScale(0.5 + crand() * 0.5);
      a.fxLayer.add(chip);
      this.sc.tweens.add({ targets: chip, x: chip.x + Math.cos(ang) * sp * 0.5, y: chip.y + Math.sin(ang) * sp * 0.4 + 60, angle: (crand() - 0.5) * 360, alpha: 0, duration: 520 + crand() * 260, ease: 'Quad.Out', onComplete: () => chip.destroy() });
    }
    for (let i = 0; i < 5; i++) a.fx.puff(f.x + (crand() - 0.5) * 120, p.surfaceY - 30, 2);
  }

  /** The foot greys over and stands stunned: a pale flash of stone, then it stays grey while it stands there. */
  stoned(fs: FootState): void {
    const f = footPic(fs);
    f.flash(0xe8e0d0, 110);
    this.sc.time.delayedCall(130, () => f.alive && f.stunT > 0 && f.tint(0xa09c96));
  }

  halfStomp(f: FootState, p: PizzaState, whole: number): void {
    this.a.quip(f.x, p.surfaceY - 150, whole > 0 ? 'ONLY HALF A SLICE!' : 'HALF A SLICE: SAVED!', '#ffe08a', 36);
    this.a.sfx('sfx_boing', { volume: 0.5, rate: 0.85 });
    pizzaPic(p).perkFired({ quip: false });
  }

  pieSplat(f: FootState, p: PizzaState, s: Splat): void {
    const a = this.a;
    const r = p.radius;
    const dx = s.dx;
    // (on the back half of the pie, where the feet come down: its face is on the front half)
    const ly = p.surfaceY - p.y - r * TILT * 0.42;
    const img = this.sc.add.image(dx, ly, 'p_creamsplat').setAlpha(0.96);
    img.setDisplaySize(r * 0.62, r * 0.62 * TILT);
    const sx = img.scaleX;
    const sy = img.scaleY;
    img.setScale(0);
    pizzaPic(p).addOnPie(img);
    this.splats.set(p, img);
    // the pie falls from where the foot went down and lands face first
    const pie = this.sc.add.image(f.cx, f.cy, 'p_pie2').setScale(0.4);
    a.fxLayer.add(pie);
    this.sc.tweens.add({
      targets: pie,
      x: p.x + dx,
      y: p.surfaceY - r * TILT * 0.42,
      angle: 200,
      duration: 260,
      ease: 'Quad.In',
      onComplete: () => {
        pie.destroy();
        if (!img.active) return;
        this.sc.tweens.add({ targets: img, scaleX: sx, scaleY: sy, duration: 160, ease: 'Back.Out' });
        for (let i = 0; i < 6; i++) {
          const ang = Math.PI + crand() * Math.PI;
          const c = this.sc.add.image(p.x + dx, p.surfaceY - r * TILT * 0.42, 'p_cream').setScale(0.03 + crand() * 0.03);
          a.fxLayer.add(c);
          this.sc.tweens.add({ targets: c, x: c.x + Math.cos(ang) * 80, y: c.y + Math.sin(ang) * 40 + 30, alpha: 0, duration: 380, ease: 'Quad.Out', onComplete: () => c.destroy() });
        }
        a.sfx('sfx_clownking_piesplat', { volume: 0.5, throttle: 150 });
        if (this.every('pieQuip', 1.5)) a.quip(p.x + dx, p.surfaceY - 120, 'PIE SPLAT!', '#fff0e0', 30);
      },
    });
  }

  slip(f: FootState, p: PizzaState, pies: PizzaState[]): void {
    const a = this.a;
    const img = this.splats.get(p);
    this.splats.delete(p);
    if (img) this.sc.tweens.add({ targets: img, scaleX: img.scaleX * 1.7, alpha: 0, duration: 380, ease: 'Quad.Out', onComplete: () => img.destroy() });
    footPic(f).flash(0xfff4e4, 120);
    for (let i = 0; i < 8; i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.4;
      const c = this.sc.add.image(f.x + (crand() - 0.5) * 60, p.surfaceY - 30, 'p_cream').setScale(0.03 + crand() * 0.04);
      a.fxLayer.add(c);
      this.sc.tweens.add({ targets: c, x: c.x + Math.cos(ang) * 120, y: c.y + Math.sin(ang) * 90 + 60, alpha: 0, angle: crand() * 300, duration: 520, ease: 'Quad.Out', onComplete: () => c.destroy() });
    }
    a.sfx('sfx_clownking_honk', { volume: 0.4, throttle: 300 });
    a.sfx('sfx_boing', { volume: 0.5, rate: 1.3 });
    a.quip(f.x, p.surfaceY - 150, 'SLIPPED ON THE PIE!', '#fff0e0', 36);
    this.fired(pies);
  }

  splatsGone(_all: boolean): void {
    for (const img of this.splats.values()) if (img.active) img.destroy();
    this.splats.clear();
  }

  sandUp(each: readonly (readonly [PizzaState, number])[], left: () => number): void {
    const a = this.a;
    const ps = each.map(([p]) => p);
    for (const [p, n] of each) {
      for (let i = 0; i < n; i++) {
        // alternately left and right of the plate, stepping outwards
        const side = i % 2 ? 1 : -1;
        const x = p.x + side * p.radius * (1.12 + Math.floor(i / 2) * 0.2);
        const t = this.sc.add.image(x, p.y + p.radius * TILT * 0.5, 'pk_sandcastle').setOrigin(0.5, 0.92);
        t.setScale((p.radius * 0.3) / t.width);
        const s = t.scaleY;
        t.setScale(t.scaleX, 0);
        a.fxLayer.addAt(t, 0);
        this.sandTowers.push(t);
        this.sc.tweens.add({ targets: t, scaleY: s, delay: 500 + i * 120, duration: 300, ease: 'Back.Out' });
      }
    }
    this.sc.time.delayedCall(560, () => a.sfx('sfx_sandcastle_sandland', { volume: 0.45 }));
    // (its count as it stands 900 ms in: a look, on the clock as it always was)
    clockOf(this.sc).after(900, () => {
      const p = ps.find((q) => !q.dead);
      if (!p || !left()) return;
      a.quip(p.x, p.surfaceY - 170, `SAND WALL: ${left()} STOMPS`, '#ffd88a', 30);
      pizzaPic(p).perkFired({ quip: false });
    });
  }

  sandBlock(f: FootState, p: PizzaState): void {
    const a = this.a;
    const tower = this.sandTowers.pop();
    if (tower) {
      this.sc.tweens.killTweensOf(tower);
      this.sc.tweens.add({ targets: tower, scaleY: 0, alpha: 0, duration: 300, ease: 'Quad.In', onComplete: () => tower.destroy() });
    }
    // (it rises from the back of the pie, between the foot and it, clear of the pie's face)
    const wall = this.sc.add.image(f.x, p.surfaceY - p.radius * TILT * 0.35, 'pk_sandwall').setOrigin(0.5, 1).setScale(0.72, 0);
    a.fxLayer.addAt(wall, 0);
    this.sc.tweens.add({ targets: wall, scaleY: 0.72, duration: 150, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: wall, scaleY: 0, alpha: 0, delay: 520, duration: 320, ease: 'Quad.In', onComplete: () => wall.destroy() });
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.2;
      const sp = 120 + crand() * 200;
      const g = this.sc.add.image(f.x + (crand() - 0.5) * 150, p.surfaceY - 20, 'crumb2').setTint(crand() < 0.5 ? 0xe2b46a : 0xc89a52).setScale(0.5 + crand() * 0.5);
      a.fxLayer.add(g);
      this.sc.tweens.add({ targets: g, x: g.x + Math.cos(ang) * sp * 0.5, y: g.y + Math.sin(ang) * sp * 0.5 + 80, angle: crand() * 360, alpha: 0, duration: 600, ease: 'Quad.Out', onComplete: () => g.destroy() });
    }
  }

  sandBlocked(f: FootState, p: PizzaState, left: number, pies: PizzaState[]): void {
    const a = this.a;
    a.shake(100, 0.003);
    a.sfx('sfx_sandcastle_walls', { volume: 0.55, throttle: 120 });
    a.sfx('sfx_smack_sand_heavy', { volume: 0.5 });
    a.quip(f.x, p.surfaceY - 160, left > 0 ? 'SAND WALL!' : 'SAND WALL CRUMBLED!', '#ffd88a', 40);
    this.fired(pies);
  }

  sandGone(all: boolean): void {
    this.dropImgs(this.sandTowers, all);
    this.sandTowers = [];
  }

  // ——— Phantom Waltz's ghosts ———

  /** Where a ghost guards its pizza: beside the pie, over its rim, clear of its face. */
  private ghostSpot(p: PizzaState): [number, number] {
    const side = p.x > 960 ? -1 : 1;
    return [p.x + side * p.radius * 0.95, p.surfaceY - 150];
  }

  ghostRise(g: Ghost, f: FootState, pies: PizzaState[]): void {
    const a = this.a;
    const img = this.sc.add.image(f.cx, f.cy, 'pk_waltzghost').setScale(0.2).setAlpha(0);
    const glow = this.sc.add.image(f.cx, f.cy, 'glow').setTint(0xc8a8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9).setAlpha(0);
    a.fxLayer.add([glow, img]);
    const [gx, gy] = this.ghostSpot(g.p);
    this.ghosts.set(g, { img, glow, ph: crand() * 6, gx, gy, from: null });
    // up out of the fallen foot, a twirl, then off to its pizza
    this.sc.tweens.add({ targets: img, alpha: 0.92, scale: 0.72, y: f.cy - 90, duration: 380, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: glow, alpha: 0.5, y: f.cy - 90, duration: 380, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: img, angle: 360, delay: 380, duration: 520, ease: 'Sine.InOut' });
    a.sfx('sfx_phantomking_stir', { volume: 0.45, throttle: 400 });
    if (this.every('ghostQuip', 1.5)) a.quip(f.x, f.cy - 150, 'A FRIENDLY GHOST!', '#d8c8ff', 32);
    this.fired(pies);
  }

  ghostGlide(g: Ghost, u: number): void {
    const L = this.ghosts.get(g);
    if (!L) return;
    // (from wherever its rise left it, as the clock tween of its pictures did)
    L.from ??= { x: L.img.x, y: L.img.y, gx: L.glow.x, gy: L.glow.y };
    L.img.setPosition(L.from.x + (L.gx - L.from.x) * u, L.from.y + (L.gy - L.from.y) * u);
    L.glow.setPosition(L.from.gx + (L.gx - L.from.gx) * u, L.from.gy + (L.gy - L.from.gy) * u);
  }

  ghostReady(g: Ghost): void {
    this.ghosts.get(g)?.img.setAngle(0);
  }

  ghostStep(g: Ghost, now: number): void {
    const L = this.ghosts.get(g);
    if (!L) return;
    const [gx, gy] = this.ghostSpot(g.p);
    const x = gx + Math.sin(now * 1.4 + L.ph) * 14;
    const y = gy + Math.sin(now * 2.2 + L.ph) * 9;
    L.img.setPosition(x, y).setRotation(Math.sin(now * 1.4 + L.ph) * 0.14);
    L.glow.setPosition(x, y + 6).setAlpha(0.38 + Math.sin(now * 3 + L.ph) * 0.1);
  }

  ghostAway(g: Ghost): void {
    const L = this.ghosts.get(g);
    this.ghosts.delete(g);
    if (!L) return;
    this.sc.tweens.killTweensOf([L.img, L.glow]);
    this.sc.tweens.add({ targets: [L.img, L.glow], alpha: 0, y: '-=120', duration: 700, onComplete: () => { L.img.destroy(); L.glow.destroy(); } });
  }

  ghostSwoop(g: Ghost, f: FootState): void {
    const L = this.ghosts.get(g);
    this.ghosts.delete(g);
    if (!L) return;
    const a = this.a;
    this.sc.tweens.killTweensOf([L.img, L.glow]);
    this.sc.tweens.add({
      targets: [L.img, L.glow],
      x: f.cx,
      y: f.cy + 20,
      duration: 140,
      ease: 'Quad.In',
      onComplete: () => {
        a.fx.ring(f.cx, f.cy, 0xc8a8ff, 1.6, 0.45);
        this.sc.tweens.add({ targets: [L.img, L.glow], alpha: 0, scale: 0.9, duration: 360, ease: 'Quad.Out', onComplete: () => { L.img.destroy(); L.glow.destroy(); } });
      },
    });
  }

  ghostBlock(g: Ghost, f: FootState, pies: PizzaState[]): void {
    const a = this.a;
    a.quip(f.x, g.p.surfaceY - 160, 'BOO! BLOCKED!', '#d8c8ff', 44);
    a.sfx('sfx_smack_ghost_heavy', { volume: 0.55 });
    a.sfx('sfx_phantomking_fade', { volume: 0.4, throttle: 300 });
    this.fired(pies);
  }

  ghostsBack(gone: readonly Ghost[], kept: readonly Ghost[]): void {
    for (const g of gone) {
      const L = this.ghosts.get(g);
      this.ghosts.delete(g);
      L?.img.destroy();
      L?.glow.destroy();
    }
    for (const g of kept) {
      const L = this.ghosts.get(g);
      L?.img.setVisible(true);
      L?.glow.setVisible(true);
    }
  }

  ghostsHide(ghosts: readonly Ghost[], all: boolean): void {
    for (const g of ghosts) {
      const L = this.ghosts.get(g);
      if (!L) continue;
      if (all) {
        L.img.destroy();
        L.glow.destroy();
        this.ghosts.delete(g);
        continue;
      }
      this.sc.tweens.killTweensOf([L.img, L.glow]);
      L.img.setAngle(0).setScale(0.72).setAlpha(0.92).setVisible(false);
      L.glow.setAlpha(0.4).setVisible(false);
    }
  }

  // ════════════════════════════ held feet ════════════════════════════

  inkSpray(f: FootState, light: boolean): void {
    const a = this.a;
    // the spray: ink drops flung off the foot
    for (let i = 0; i < (light ? 3 : 6); i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.6;
      const sp = 90 + crand() * 160;
      const d = this.sc.add.image(f.cx + (crand() - 0.5) * 40, f.cy + (crand() - 0.5) * 40, 'p_ink').setScale(0.03 + crand() * 0.04).setAlpha(0.95);
      a.fxLayer.add(d);
      this.sc.tweens.add({ targets: d, x: d.x + Math.cos(ang) * sp, y: d.y + Math.sin(ang) * sp * 0.6 + 70, scale: d.scale * 0.5, alpha: 0, duration: 420 + crand() * 200, ease: 'Quad.Out', onComplete: () => d.destroy() });
    }
    a.sfx('sfx_kraken_squirt', { volume: 0.45, rate: 1.1 + crand() * 0.2, throttle: 140 });
  }

  inked(f: FootState, _ink: Wander, pies: PizzaState[]): void {
    const a = this.a;
    const blobs = [0, 1].map((i) => {
      const b = this.sc.add.image(f.cx, f.cy, 'p_inkblob').setScale(0.32 - i * 0.08).setAlpha(0.9).setRotation(crand() * 6);
      a.fxLayer.add(b);
      return b;
    });
    // (it's tinted inky once the smack's flash is over: a flash clears it)
    this.inkBlobs.set(f, { blobs, tintAt: 0 });
    if (this.every('inkQuip', 1.2)) a.quip(f.x, f.cy - 130, 'INKED! LOST ITS LANE', '#c8a8ff', 32);
    if (this.every('inkFire', 1.5)) {
      a.sfx('sfx_kraken_inked', { volume: 0.4, throttle: 400 });
      this.fired(pies);
    }
  }

  inkStep(f: FootState, now: number, end: boolean): void {
    const L = this.inkBlobs.get(f);
    if (!L) return;
    L.blobs.forEach((b, i) => b.setPosition(f.cx + (i ? 26 : -18), f.cy + (i ? -30 : 10)));
    if (end) {
      this.inkBlobs.delete(f);
      this.dropImgs(L.blobs);
      return;
    }
    L.tintAt = this.keepTint(f, 0x6a5a8a, L.tintAt, now);
  }

  sootGust(f: FootState, t: PizzaState): void {
    const a = this.a;
    // a gust of soot up the chimney (a column off the pie), then the cloud wraps the foot
    const col = this.sc.add.image(f.cx, t.surfaceY - 20, 'p_sootcol').setOrigin(0.5, 1).setAlpha(0.75);
    col.setScale(0.32, 0.05);
    a.fxLayer.addAt(col, 0);
    this.sc.tweens.add({ targets: col, scaleY: Math.max(0.1, (t.surfaceY - f.cy) / col.height), duration: 220, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: col, alpha: 0, delay: 260, duration: 400, onComplete: () => col.destroy() });
    const clouds = [0, 1, 2].map((i) => {
      const c = this.sc.add.image(f.cx, f.cy, 'p_soot').setScale(0.1).setAlpha(0);
      a.fxLayer.add(c);
      this.sc.tweens.add({ targets: c, scale: 0.4 + i * 0.06, alpha: 0.78, delay: 120 + i * 60, duration: 260, ease: 'Quad.Out' });
      return c;
    });
    this.sootClouds.set(f, { clouds, tintAt: 0 });
  }

  sooted(f: FootState, t: PizzaState): void {
    const a = this.a;
    footPic(f).tint(0x6a6462);
    a.sfx('sfx_sweep_soot', { volume: 0.5, throttle: 250 });
    if (this.every('sootQuip', 1.2)) a.quip(f.x, f.cy - 140, 'LOST IN SOOT!', '#cfc6bc', 34);
    if (this.every('sootFire', 1.5)) pizzaPic(t).perkFired({ quip: false });
  }

  sootStep(f: FootState, now: number, end: boolean, inked: boolean): void {
    const L = this.sootClouds.get(f);
    if (!L) return;
    L.clouds.forEach((c, i) => c.setPosition(f.cx + Math.cos(now * 1.3 + i * 2.1) * 50, f.cy + Math.sin(now * 1.1 + i * 2.1) * 34 - 10).setRotation(now * 0.3 + i));
    if (end) {
      this.sootClouds.delete(f);
      this.dropImgs(L.clouds);
      return;
    }
    if (!inked) L.tintAt = this.keepTint(f, 0x6a6462, L.tintAt, now);
  }

  released(f: FootState): void {
    if (f.stunT <= 0) footPic(f).clearTint();
  }

  whirlpool(f: FootState, pies: PizzaState[]): void {
    const a = this.a;
    const img = this.sc.add.image(f.cx, f.y + 14, 'ev_charybdis').setAlpha(0).setBlendMode(Phaser.BlendModes.NORMAL);
    img.setScale(200 / img.width, (200 / img.width) * 0.4);
    a.fxLayer.addAt(img, 0);
    this.sc.tweens.add({ targets: img, alpha: 0.9, duration: 160 });
    this.whirls.set(f, { img, tintAt: -1 });
    for (let i = 0; i < 8; i++) {
      const ang = crand() * Math.PI * 2;
      const b = this.sc.add.image(f.cx + Math.cos(ang) * 70, f.y + 14 + Math.sin(ang) * 22, 'glow').setTint(0xbfe8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.06);
      a.fxLayer.add(b);
      this.sc.tweens.add({ targets: b, x: f.cx, y: f.y + 14, scale: 0.02, alpha: 0, duration: 500 + crand() * 300, ease: 'Quad.In', onComplete: () => b.destroy() });
    }
    a.sfx('sfx_whirlpool', { volume: 0.4, throttle: 500 });
    a.sfx('sfx_kraken_splash', { volume: 0.35, throttle: 200 });
    if (this.every('whirlQuip', 1.2)) a.quip(f.x, f.cy - 140, 'WHIRLPOOL!', '#9ae0ff', 36);
    if (this.every('whirlFire', 1.5)) this.fired(pies);
  }

  whirlStep(fs: FootState, now: number, end: boolean): void {
    const L = this.whirls.get(fs);
    if (!L) return;
    L.img.setPosition(fs.cx, fs.y + 14).setRotation(now * 5);
    if (end) return;
    const f = footPic(fs);
    if (!f.flashing && now - L.tintAt > 0.2) {
      f.tint(0x8ac8e8);
      L.tintAt = now;
    }
  }

  whirlGone(f: FootState): void {
    const L = this.whirls.get(f);
    this.whirls.delete(f);
    if (L) this.dropImgs([L.img]);
    if (f.alive && f.stunT <= 0) footPic(f).clearTint();
  }

  gazeStart(f: FootState, p: PizzaState): void {
    const a = this.a;
    const x0 = p.x;
    const y0 = p.surfaceY - 30;
    // two eyes opening on the back of the pie, then the glare
    for (const s of [-1, 1]) {
      const e = this.sc.add.image(x0 + s * 22, y0 - 8, 'glow').setTint(0x9dff6a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.05, 0.02).setAlpha(0.95);
      a.fxLayer.add(e);
      this.sc.tweens.add({ targets: e, scaleX: 0.22, scaleY: 0.12, duration: 160, yoyo: true, hold: 360, onComplete: () => e.destroy() });
    }
    const len = Math.max(60, Math.hypot(f.cx - x0, f.cy - y0));
    const beam = this.sc.add.image(x0, y0, 'pk_beam').setOrigin(0.5, 0).setTint(0x9dff6a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    beam.setRotation(Math.atan2(f.cy - y0, f.cx - x0) - Math.PI / 2).setScale(0.8, len / 512);
    const core = this.sc.add.image(x0, y0, 'pk_beam').setOrigin(0.5, 0).setTint(0xeaffd8).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    core.setRotation(beam.rotation).setScale(0.28, len / 512);
    a.fxLayer.addAt(core, 0);
    a.fxLayer.addAt(beam, 0);
    this.sc.tweens.add({ targets: beam, alpha: 1, duration: 140, delay: 120 });
    this.sc.tweens.add({ targets: core, alpha: 0.9, duration: 140, delay: 120 });
    this.sc.tweens.add({ targets: [beam, core], alpha: 0, scaleX: 0.1, delay: 620, duration: 320, onComplete: () => { beam.destroy(); core.destroy(); } });
    a.sfx('sfx_medusa_gaze', { volume: 0.55, throttle: 300 });
    pizzaPic(p).perkFired({ quip: false });
  }

  /** Where a stone foot's crack shows: low on the foot, the part that's always on screen. */
  private stoneY(f: FootState): number {
    return f.y - f.shape.footHeight * f.scale * 0.22;
  }

  gazeSet(f: FootState): void {
    const a = this.a;
    a.sfx('sfx_medusa_petrify', { volume: 0.5, throttle: 300 });
    footPic(f).flash(0xf0ece0, 120);
    a.fx.ring(f.cx, f.cy + 30, 0x9dff6a, 1.4, 0.45);
    // grey stone flecks puff off it as it sets
    for (let i = 0; i < 8; i++) {
      const ang = crand() * Math.PI * 2;
      const c = this.sc.add.image(f.cx + Math.cos(ang) * 30, f.cy + Math.sin(ang) * 40, 'crumb2').setTint(crand() < 0.5 ? 0xb8b6ac : 0x8a877c).setScale(0.4 + crand() * 0.4);
      a.fxLayer.add(c);
      this.sc.tweens.add({ targets: c, x: c.x + Math.cos(ang) * 50, y: c.y + Math.sin(ang) * 40 + 40, alpha: 0, duration: 500, ease: 'Quad.Out', onComplete: () => c.destroy() });
    }
    footPic(f).stone(true, 'gaze');
    const crack = this.sc.add.image(f.cx, this.stoneY(f), 'p9_crack2').setAlpha(0).setScale(0.95);
    a.fxLayer.add(crack);
    this.sc.tweens.add({ targets: crack, alpha: 0.95, duration: 200 });
    this.cracks.set(f, { crack, tintAt: -1 });
  }

  gazeQuip(f: FootState): void {
    this.a.quip(f.x, f.cy - 140, 'TURNED TO STONE! ×2', '#c8ffa0', 36);
  }

  stoneStep(fs: FootState, now: number, end: boolean): void {
    const L = this.cracks.get(fs);
    if (!L) return;
    L.crack.setPosition(fs.cx, this.stoneY(fs));
    if (end) return;
    // (a smack's flash clears the grey: it goes back on after)
    const f = footPic(fs);
    if (!f.flashing && now - L.tintAt > 0.2) {
      f.tint(0xb4b0a4);
      L.tintAt = now;
    }
  }

  crumble(f: FootState): void {
    const a = this.a;
    const L = this.cracks.get(f);
    this.cracks.delete(f);
    if (L) this.dropImgs([L.crack]);
    footPic(f).stone(false, 'gaze');
    if (!f.alive) return;
    if (f.stunT <= 0) footPic(f).clearTint();
    a.sfx('sfx_medusa_crumble', { volume: 0.35, throttle: 300 });
    for (let i = 0; i < 6; i++) {
      const c = this.sc.add.image(f.cx + (crand() - 0.5) * 70, f.cy + (crand() - 0.5) * 60, 'crumb2').setTint(0xb8b6ac).setScale(0.35 + crand() * 0.35);
      a.fxLayer.add(c);
      this.sc.tweens.add({ targets: c, y: c.y + 120, alpha: 0, angle: crand() * 200, duration: 600, ease: 'Quad.In', onComplete: () => c.destroy() });
    }
  }

  lose(f: FootState, p: PizzaState): void {
    const a = this.a;
    const maze = this.sc.add.image(f.cx, f.cy - 120, 'pk_maze').setScale(0).setAlpha(0.95);
    a.fxLayer.add(maze);
    this.sc.tweens.add({ targets: maze, scale: 0.8, duration: 220, ease: 'Back.Out' });
    this.mazes.set(f, maze);
    // the Minotaur's walls jut up either side of the pie for a moment
    for (const s of [-1, 1]) {
      const w = this.sc.add.image(f.x + s * 80, p.surfaceY - 10, 'p9_wall').setOrigin(0.5, 1).setScale(0.3, 0);
      a.fxLayer.addAt(w, 0);
      this.sc.tweens.add({ targets: w, scaleY: 0.3, duration: 140, ease: 'Back.Out' });
      this.sc.tweens.add({ targets: w, scaleY: 0, alpha: 0, delay: 500, duration: 260, ease: 'Quad.In', onComplete: () => w.destroy() });
    }
    a.sfx('sfx_minotaur_walls', { volume: 0.4, rate: 1.2, throttle: 400 });
    if (this.every('mazeQuip', 1.2)) a.quip(f.x, f.cy - 160, 'LOST IN THE LABYRINTH!', '#f2d08a', 32);
    if (this.every('mazeFire', 1)) pizzaPic(p).perkFired({ quip: false });
  }

  mazeStep(f: FootState, now: number): void {
    this.mazes.get(f)?.setPosition(f.cx, f.cy - f.shape.footHeight * f.type.scale * 0.55 - 40).setRotation(now * 1.6);
  }

  mazeGone(f: FootState): void {
    const m = this.mazes.get(f);
    this.mazes.delete(f);
    if (m) this.dropImgs([m]);
  }

  /** Where the coils sit on a foot: round its middle. */
  private coilY(f: FootState): number {
    return f.y - f.shape.footHeight * f.scale * 0.34;
  }

  coil(fs: FootState, p: PizzaState, sec: number): void {
    const a = this.a;
    const f = footPic(fs);
    f.flash(0x9ad8b0, 100);
    // the serpent's body whips up out of the pie to the foot, then wraps it
    const sx = p.x;
    const sy = p.surfaceY - 30;
    const len = Math.max(40, sy - f.cy);
    const lash = this.sc.add.image(sx, sy, 'glow').setOrigin(0.5, 1).setTint(0x3f8a6a).setScale(0.18, 0.1).setAlpha(0.9);
    a.fxLayer.addAt(lash, 0);
    this.sc.tweens.add({ targets: lash, x: f.cx, scaleY: len / 110, duration: 140, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: lash, alpha: 0, scaleX: 0.05, delay: 160, duration: 220, onComplete: () => lash.destroy() });
    const full = Phaser.Math.Clamp((f.meta.footHeight * f.scale * 0.95) / 260, 0.45, 1.3);
    const img = this.sc.add.image(f.cx, this.coilY(f), 'pk_coil').setScale(full * 0.3).setAlpha(0);
    a.fxLayer.add(img);
    this.sc.tweens.add({ targets: img, alpha: 1, duration: 160, delay: 120 });
    const co = { s: full * 0.3 };
    this.coils.set(fs, { img, tintAt: -1, co });
    // (the coils tighten: their size grows in through the hold)
    this.sc.tweens.add({ targets: co, s: full, duration: 260, delay: 120, ease: 'Back.Out' });
    a.fx.ring(f.cx, f.cy + 30, 0x5fcf9a, 1.3, 0.45);
    a.sfx('sfx_jormungandr_constrict', { volume: 0.5, throttle: 400 });
    this.sc.time.delayedCall(200, () => a.sfx('sfx_jormungandr_hiss', { volume: 0.35, throttle: 400 }));
    a.quip(f.x, f.cy - 150, `COILED! HELD ${sec}s`, '#9af0c0', 36);
    pizzaPic(p).perkFired({ quip: false });
  }

  coilStep(fs: FootState, now: number, end: boolean): void {
    const L = this.coils.get(fs);
    if (!L) return;
    const sq = 1 + 0.05 * Math.sin(now * 9);
    L.img.setPosition(fs.cx, this.coilY(fs)).setScale(L.co.s * sq, L.co.s / sq);
    if (end) return;
    // (sea-green while it's held: it's a stun, so keepTint would skip it; a smack's flash clears it, so it goes back on)
    const f = footPic(fs);
    if (!f.flashing && now - L.tintAt > 0.2) {
      f.tint(0x9ad8b0);
      L.tintAt = now;
    }
  }

  coilGone(f: FootState): void {
    const L = this.coils.get(f);
    this.coils.delete(f);
    if (L) this.dropImgs([L.img]);
    if (f.alive && f.stunT <= 0) footPic(f).clearTint();
  }

  heldGone(all: boolean): void {
    for (const ink of this.inkBlobs.values()) this.dropImgs(ink.blobs, all);
    for (const so of this.sootClouds.values()) this.dropImgs(so.clouds, all);
    this.inkBlobs.clear();
    this.sootClouds.clear();
    for (const [f, st] of this.cracks) {
      this.dropImgs([st.crack], all);
      if (!all && f.alive) footPic(f).stone(false, 'gaze');
    }
    for (const m of this.mazes.values()) this.dropImgs([m], all);
    for (const w of this.whirls.values()) this.dropImgs([w.img], all);
    for (const e of this.emberLooks.values()) this.dropImgs([e.img, e.glow], all);
    this.cracks.clear();
    this.mazes.clear();
    this.whirls.clear();
    this.emberLooks.clear();
    for (const b of this.bridgeLooks.values()) this.dropImgs([b.img, b.glow], all);
    this.bridgeLooks.clear();
    for (const co of this.coils.values()) this.dropImgs([co.img], all);
    this.coils.clear();
  }

  // ════════════════════════════ smacks ════════════════════════════

  tripleBite(f: FootState, p: PizzaState): void {
    if (this.every('biteQuip', 1.2)) this.a.quip(f.x, f.cy - 140, 'THREE BITES!', '#ffb070', 34);
    if (this.every('biteFire', 1)) pizzaPic(p).perkFired({ quip: false });
  }

  tripleHead(f: FootState, i: number, side: number): void {
    const a = this.a;
    const heads = ['p9_temper_fire', 'p9_temper_ice', 'p9_temper_poison'];
    const tints = [0xff8a3a, 0x9ad8ff, 0x9dff6a];
    const x = f.cx + side * (60 - i * 50);
    const y = f.cy - 30 + (i % 2 ? 26 : -10);
    const head = this.sc.add.image(x - side * 30, y, heads[i]).setScale(0.12).setAlpha(0);
    a.fxLayer.add(head);
    this.sc.tweens.add({ targets: head, x, scale: 0.62, alpha: 1, duration: 90, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: head, alpha: 0, scale: 0.5, delay: 260, duration: 220, onComplete: () => head.destroy() });
    a.fx.ring(f.cx, f.cy + 10, tints[i], 0.9, 0.5);
    a.sfx('sfx_cerberus_bark', { volume: 0.32, rate: [0.95, 1.05, 1.15][i] + crand() * 0.05, throttle: 60 });
  }

  tripleHit(f: FootState): void {
    this.a.fx.impact(f.cx + (crand() - 0.5) * 40, f.cy + (crand() - 0.5) * 40, false);
  }

  quake(f: FootState, k: number, was: boolean, pies: PizzaState[], light: boolean): void {
    const a = this.a;
    const now = a.now();
    if (now - this.quakeFx < 0.4) return;
    this.quakeFx = now;
    a.shake(light ? 80 : 130, light ? 0.002 : 0.0035);
    a.sfx('sfx_smack_stone_heavy', { volume: 0.4, rate: 0.7, throttle: 250 });
    a.fx.ring(f.cx, f.cy + 40, 0xffb070, 1.2, 0.4);
    for (const p of a.alivePizzas()) for (let i = 0; i < (light ? 1 : 2); i++) a.fx.puff(p.x + (crand() - 0.5) * p.radius * 1.7, p.surfaceY + p.radius * 0.32, 2);
    if (was) return;
    a.sfx('sfx_trex_growl', { volume: 0.5, throttle: 1500 });
    if (this.every('quakeQuip', 2.5)) a.quip(960, 300, `TABLE SHAKE! +${Math.round(10 * k)}% DAMAGE`, '#ffb070', 40);
    this.fired(pies);
  }

  bridgeHit(f: FootState, mult: number, bridges: readonly Bridge[], light: boolean): void {
    if (!this.every('bridgeHit', 0.3)) return;
    const a = this.a;
    const cols = [0xff4d4d, 0xff9f1c, 0xffd23f, 0x5fe06a, 0x4cc9f0, 0x6a7dff, 0xb06bff];
    for (let i = 0; i < (light ? 4 : 7); i++) {
      const ang = (i / 7) * Math.PI * 2 + crand() * 0.4;
      const s = this.sc.add.image(f.cx, f.cy, 'glow').setTint(cols[i % 7]).setBlendMode(Phaser.BlendModes.ADD).setScale(0.07);
      a.fxLayer.add(s);
      this.sc.tweens.add({ targets: s, x: f.cx + Math.cos(ang) * 70, y: f.cy + Math.sin(ang) * 50 - 30, scale: 0.02, alpha: 0, duration: 380 + crand() * 160, ease: 'Quad.Out', onComplete: () => s.destroy() });
    }
    if (this.every('bridgeQuip', 3)) a.quip(f.x, f.cy - 140, `BIFRÖST! +${Math.round((mult - 1) * 100)}%`, '#ffe0a0', 30);
    if (this.every('bridgeFire', 2)) for (const b of bridges) pizzaPic(b.src).perkFired({ quip: false });
  }

  frostbiteHit(f: FootState, pct: number, pies: PizzaState[], light: boolean): void {
    if (!this.every('frostbiteFx', 0.25)) return;
    const a = this.a;
    a.fx.ring(f.cx, f.cy + 20, 0xbfe8ff, 1, 0.45);
    for (let i = 0; i < (light ? 2 : 4); i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.8;
      const h = this.sc.add.image(f.cx + (crand() - 0.5) * 40, f.cy + (crand() - 0.5) * 30, 'p_hail').setScale(0.24 + crand() * 0.1).setRotation(crand() * 6);
      a.fxLayer.add(h);
      this.sc.tweens.add({ targets: h, x: h.x + Math.cos(ang) * 90, y: h.y + Math.sin(ang) * 60 + 70, rotation: h.rotation + 3, alpha: 0, duration: 480, ease: 'Quad.Out', onComplete: () => h.destroy() });
    }
    a.sfx('sfx_thrym_crack', { volume: 0.3, rate: 1.2 + crand() * 0.2, throttle: 300 });
    if (this.every('frostbiteQuip', 2.5)) a.quip(f.x, f.cy - 140, `FROSTBITE! +${pct}%`, '#bfe8ff', 32);
    if (this.every('frostbiteFire', 1.5)) this.fired(pies);
  }

  // ════════════════════════════ auras and the table ════════════════════════════

  embers(e: Ember, pies: PizzaState[]): void {
    const a = this.a;
    const glow = this.sc.add.image(e.x, e.y, 'glow').setTint(0xff6a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setAlpha(0);
    const img = this.sc.add.image(e.x, e.y, 'pk_embers').setScale(0.2).setAlpha(0);
    a.fxLayer.add([glow, img]);
    this.sc.tweens.add({ targets: img, scale: 0.8, alpha: 1, duration: 260, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: glow, scale: 0.75, alpha: 0.5, duration: 260 });
    this.emberLooks.set(e, { img, glow, ph: crand() * 6 });
    a.sfx('sfx_hades_flare', { volume: 0.25, rate: 1.3, throttle: 500 });
    if (this.every('emberFire', 2)) this.fired(pies);
  }

  emberGlow(e: Ember): void {
    const L = this.emberLooks.get(e);
    if (!L) return;
    const now = this.a.now();
    const fl = Math.sin(now * 7 + L.ph) * 0.04 + Math.sin(now * 11.3 + L.ph) * 0.03;
    L.img.setScale(0.8 + fl, 0.8 - fl);
    L.glow.setAlpha(0.42 + fl * 3);
    if (crand() < 0.04) this.a.fx.propTrail(e.x + (crand() - 0.5) * 30, e.y - 20, crand() < 0.5 ? 0xff8a3a : 0x6ab8ff, 0.35);
  }

  emberCatch(e: Ember, f: FootState, dps: number): void {
    const a = this.a;
    const L = this.emberLooks.get(e);
    this.emberLooks.delete(e);
    // the embers leap onto it and it catches
    if (L) {
      this.sc.tweens.killTweensOf([L.img, L.glow]);
      this.sc.tweens.add({ targets: [L.img, L.glow], x: f.cx, y: f.cy, scale: 0.2, alpha: 0, duration: 220, ease: 'Quad.In', onComplete: () => { L.img.destroy(); L.glow.destroy(); } });
    }
    for (let i = 0; i < 4; i++) this.sc.time.delayedCall(i * 70, () => f.alive && a.fx.burn(f.cx + (crand() - 0.5) * 50, f.cy + (crand() - 0.5) * 50));
    a.sfx('sfx_fire', { volume: 0.4, throttle: 200 });
    if (this.every('emberQuip', 1.2)) a.quip(f.x, f.cy - 130, `EMBERS! ${Math.round(dps)}/s`, '#ff9a5a', 32);
  }

  harpyGust(p: PizzaState, feet: FootState[], light: boolean): void {
    const a = this.a;
    a.sfx('sfx_harpy', { volume: 0.4, throttle: 400 });
    a.sfx('sfx_whoosh', { volume: 0.5, rate: 0.8, throttle: 200 });
    if (this.every('harpyQuip', 3)) a.quip(p.x, p.surfaceY - 200, 'HARPY GUST!', '#d8c0ff', 36);
    pizzaPic(p).perkFired({ quip: false });
    const table = p.surfaceY - 30;
    for (const f of feet) {
      // feathers whirled up from the pie past the foot, and streaks of wind
      for (let i = 0; i < (light ? 2 : 4); i++) {
        const fe = this.sc.add.image(f.x + (crand() - 0.5) * 80, table, 'pk_feather').setScale(0.5 + crand() * 0.2).setRotation(crand() * 6).setAlpha(0.95);
        a.fxLayer.add(fe);
        this.sc.tweens.add({ targets: fe, y: f.cy - 60 - crand() * 80, x: fe.x + (crand() - 0.5) * 120, rotation: fe.rotation + (crand() - 0.5) * 8, duration: 520 + crand() * 200, delay: i * 50, ease: 'Quad.Out' });
        this.sc.tweens.add({ targets: fe, alpha: 0, delay: 500 + i * 50, duration: 300, onComplete: () => fe.destroy() });
      }
      for (let i = 0; i < 3; i++) {
        const sx = f.x + (i - 1) * 34;
        const st = this.sc.add.image(sx, table - 40, 'glow').setOrigin(0.5, 1).setTint(0xf0e8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.06, 0.2).setAlpha(0.6);
        a.fxLayer.addAt(st, 0);
        this.sc.tweens.add({ targets: st, y: f.cy + 40, scaleY: 1.1, alpha: 0, duration: 380, delay: i * 40, ease: 'Quad.Out', onComplete: () => st.destroy() });
      }
    }
  }

  timeStop(pies: PizzaState[]): void {
    const a = this.a;
    a.flash(300, 140, 220, 255);
    a.quip(960, 300, 'TIME STOP!', '#9ae6ff', 56);
    a.sfx('sfx_freeze', { volume: 0.8 });
    for (const p of pies) {
      a.fx.ring(p.x, p.surfaceY - 30, 0x9ae6ff, 2.4, 0.45);
      pizzaPic(p).perkFired({ quip: false });
    }
  }

  timeStopFrost(f: FootState, dt: number): void {
    if (crand() < dt * 3) this.a.fx.frost(f.cx, f.cy);
  }

  chorizo(f: FootState): void {
    this.a.quip(f.x, f.cy - 120, 'CHORIZO FLARE!', '#ff7a3a', 34);
    this.a.sfx('sfx_fire', { volume: 0.5, throttle: 200 });
  }

  burrata(p: PizzaState): void {
    this.a.quip(p.x, p.surfaceY - 170, 'BURRATA BALM', '#fff6e2', 32);
    pizzaPic(p).perkFired({ quip: false });
  }

  bossShield(p: PizzaState): void {
    this.a.fx.ring(p.x, p.surfaceY - 30, 0xffe680, 2, 0.45);
    pizzaPic(p).perkFired({ quip: false });
  }

  rainbow(p: PizzaState, next: number): void {
    this.a.quip(p.x, p.surfaceY - 190, `RAINBOW: ${perkTextOf(BORROW_POOL[next], p.enhanced).toUpperCase()}`, '#ff9ae6', 26);
    pizzaPic(p).perkFired({ quip: false });
  }

  mysteryReveal(p: PizzaState, _line: string): void {
    this.a.quip(p.x, p.surfaceY - 190, 'MYSTERY MEAT REVEALED!', '#c8a8ff', 34);
    pizzaPic(p).perkFired({ quip: false });
    this.a.sfx('sfx_levelup', { volume: 0.5, rate: 1.3 });
  }

  sinkWave(p: PizzaState, pct: number, pick: number): void {
    this.a.quip(p.x, p.surfaceY - 190, `KITCHEN SINK: +${pct}% ${SINK_PICKS[pick].toUpperCase()}`, '#ffd23f', 28);
    pizzaPic(p).perkFired({ quip: false });
  }

  bridgeUp(b: Bridge, p: PizzaState): void {
    const a = this.a;
    const lane = b.lane;
    const top = 70;
    const h = Math.max(200, lane.surfaceY - 20 - top);
    const glow = this.sc.add.image(lane.x, lane.surfaceY - 30, 'glow').setTint(0xfff2c8).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2, 0.5).setAlpha(0);
    const img = this.sc.add.image(lane.x, lane.surfaceY - 20, 'pk_bifrost').setOrigin(0.5, 1).setScale((b.r * 2) / 200, 0).setAlpha(0.32);
    a.underLayer.add([glow, img]);
    this.sc.tweens.add({ targets: img, scaleY: h / 512, duration: 520, ease: 'Quad.Out' });
    this.sc.tweens.add({ targets: glow, alpha: 0.5, duration: 300, yoyo: true, hold: 400 });
    this.bridgeLooks.set(b, { img, glow, ph: crand() * 6 });
    a.sfx('sfx_sungap', { volume: 0.5, throttle: 600 });
    this.sc.time.delayedCall(200, () => a.sfx('sfx_smack_tail_glint', { volume: 0.5, throttle: 300 }));
    a.quip(lane.x, lane.surfaceY - 210, `RAINBOW BRIDGE: +${Math.round(40 * b.k)}% HERE`, '#ffe0a0', 30);
    pizzaPic(p).perkFired({ quip: false });
  }

  bridgeStep(b: Bridge, now: number): void {
    const L = this.bridgeLooks.get(b);
    L?.img.setAlpha(0.28 + 0.06 * Math.sin(now * 2.2 + L.ph));
  }

  bridgeGone(b: Bridge): void {
    const L = this.bridgeLooks.get(b);
    this.bridgeLooks.delete(b);
    if (L) this.dropImgs([L.img, L.glow]);
  }

  olympian(p: PizzaState): void {
    const a = this.a;
    a.fx.healBurst(p.x, p.surfaceY);
    a.fx.ring(p.x, p.surfaceY - 30, 0xffe680, 2.4, 0.45);
    a.quip(p.x, p.surfaceY - 170, 'THE GODS SAY NOT TODAY!', '#ffe680', 38);
    pizzaPic(p).perkFired({ quip: false });
    a.sfx('sfx_shield');
  }

  untouchable(p: PizzaState): void {
    const a = this.a;
    a.fx.healBurst(p.x, p.surfaceY);
    a.fx.ring(p.x, p.surfaceY - 30, 0xffffff, 2.4, 0.45);
    a.quip(p.x, p.surfaceY - 160, 'UNTOUCHABLE!', '#ffffff', 48);
    pizzaPic(p).perkFired({ quip: false });
    a.sfx('sfx_heal');
  }

  howl(p: PizzaState, src: PizzaState, pies: PizzaState[], light: boolean): void {
    const a = this.a;
    const x = p.x;
    const y = p.surfaceY;
    a.sfx('sfx_fenrir_howl', { volume: 0.8, throttle: 600 });
    this.sc.time.delayedCall(120, () => a.sfx('sfx_fenrir_snap', { volume: 0.45 }));
    this.fired(pies);
    a.shake(light ? 100 : 170, light ? 0.003 : 0.005);
    // the wolf rises behind its own pie (the lost one, for a last howl), throws back its head and howls, and fades
    const wy = src.surfaceY - 90;
    a.quip(src.x, wy - 340, "FENRIR'S HOWL! THE FEET FLEE", '#dfe4ff', 40);
    const wolf = this.sc.add.image(src.x, wy + 30, 'pk_wolf').setOrigin(0.5, 1).setScale(0.3).setAlpha(0);
    a.fxLayer.addAt(wolf, 0);
    this.sc.tweens.add({ targets: wolf, y: wy, scale: 0.85, alpha: 1, duration: 280, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: wolf, angle: -7, duration: 500, delay: 280, ease: 'Sine.Out' });
    this.sc.tweens.add({ targets: wolf, alpha: 0, y: wy - 40, delay: 1000, duration: 420, onComplete: () => wolf.destroy() });
    // the howl rolling out over the table, and Gleipnir's links flung off the pie
    for (let i = 0; i < 3; i++) this.sc.time.delayedCall(140 + i * 150, () => a.fx.ring(x, y - 150, 0xdfe4ff, 2 + i * 0.9, 0.45));
    for (let i = 0; i < (light ? 4 : 7); i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.6;
      const sp = 180 + crand() * 200;
      const link = this.sc.add.image(x + (crand() - 0.5) * 50, y - 40, 'p_chainlink').setScale(0.3 + crand() * 0.15).setRotation(crand() * 6);
      a.fxLayer.add(link);
      this.sc.tweens.add({ targets: link, x: link.x + Math.cos(ang) * sp, y: link.y + Math.sin(ang) * sp * 0.6 + 80, rotation: link.rotation + (crand() - 0.5) * 8, alpha: 0, duration: 650 + crand() * 250, ease: 'Quad.Out', onComplete: () => link.destroy() });
    }
  }

  howlFlee(f: FootState): void {
    // a streak of wind behind it as it flees
    const st = this.sc.add.image(f.cx, f.cy + 60, 'glow').setOrigin(0.5, 0).setTint(0xdfe4ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.1, 0.6).setAlpha(0.55);
    this.a.fxLayer.addAt(st, 0);
    this.sc.tweens.add({ targets: st, scaleY: 1.6, alpha: 0, duration: 420, ease: 'Quad.Out', onComplete: () => st.destroy() });
  }

  echoed(e: PizzaState, name: string): void {
    this.a.quip(e.x, e.surfaceY - 190, `ECHOING ${name.toUpperCase()}!`, '#7df9ff', 30);
    this.a.sfx('sfx_mirrorpeel_echo', { volume: 0.45, throttle: 400 });
    pizzaPic(e).perkFired({ quip: false });
  }

  ringsSync(rings: readonly Ring[]): void {
    // keep the sprites in step with the rings
    for (const [r, L] of this.rings) {
      if (rings.includes(r)) continue;
      L.img.destroy();
      L.glow.destroy();
      this.rings.delete(r);
    }
    for (const r of rings) {
      if (this.rings.has(r)) continue;
      const glow = this.sc.add.image(0, 0, 'glow').setTint(0x8aff9a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.85).setAlpha(0.45);
      const img = this.sc.add.image(0, 0, 'pk_ring').setAlpha(0.85);
      this.a.fxLayer.add([glow, img]);
      this.rings.set(r, { img, glow });
    }
  }

  ringAt(r: Ring, now: number): void {
    const L = this.rings.get(r);
    if (!L) return;
    L.img.setPosition(r.x, r.y).setRotation(r.ang * 1.5).setScale(1.15 + Math.sin(r.ang) * 0.12);
    L.glow.setPosition(r.x, r.y).setAlpha(0.35 + Math.sin(now * 5) * 0.1);
  }

  ringHit(r: Ring): void {
    this.a.fx.impact(r.x, r.y, false);
    this.a.sfx('sfx_slap_2', { volume: 0.35, rate: 1.2, throttle: 80 });
  }

  ringsGone(): void {
    for (const L of this.rings.values()) {
      L.img.destroy();
      L.glow.destroy();
    }
    this.rings.clear();
  }

  nonna(): void {
    this.a.banner("NONNA'S SECRET!", 'Every pizza back to full', 'clear');
    this.a.sfx('sfx_heal');
    this.a.sfx('sfx_levelup', { volume: 0.6 });
  }

  nonnaRing(p: PizzaState): void {
    this.a.fx.ring(p.x, p.surfaceY - 30, 0xff9a9a, 2, 0.45);
  }

  // ——— Pirate's Treasure ———

  chest(c: Chest): void {
    const a = this.a;
    const glow = this.sc.add.image(c.x, c.y, 'glow').setTint(0xffd23f).setBlendMode(Phaser.BlendModes.ADD).setScale(1.4).setAlpha(0.5);
    const img = this.sc.add.image(c.x, -120, 'pk_chest').setScale(0.9);
    a.fxLayer.add([glow, img]);
    this.chests.set(c, { img, glow });
    this.sc.tweens.add({ targets: img, y: c.y, duration: 700, ease: 'Bounce.Out' });
    this.sc.tweens.add({ targets: glow, alpha: { from: 0.3, to: 0.65 }, duration: 700, yoyo: true, repeat: -1 });
    a.quip(c.x, 300, 'TREASURE! SMACK IT OPEN', '#ffd23f', 40);
    a.sfx('sfx_levelup', { volume: 0.5, rate: 0.9 });
  }

  chestOpen(c: Chest, _crusts: number): void {
    const a = this.a;
    const L = this.chests.get(c);
    if (!L) return;
    L.img.setTexture('pk_chest_open');
    this.sc.tweens.add({ targets: L.img, scaleY: { from: 0.7, to: 0.9 }, duration: 300, ease: 'Back.Out' });
    a.fx.party(L.img.x, L.img.y - 40, 70);
    a.shake(160, 0.005);
    audio.sfx('sfx_coin');
    a.sfx('sfx_combo');
  }

  chestBanked(c: Chest, crusts: number): void {
    const L = this.chests.get(c);
    const x = L ? L.img.x : c.x;
    const y = L ? L.img.y : c.y;
    this.a.quip(x, y - 150, `+${crusts} GOLDEN CRUST${crusts > 1 ? 'S' : ''}`, '#ffd23f', 40);
  }

  chestGone(c: Chest, missed: boolean): void {
    const L = this.chests.get(c);
    this.chests.delete(c);
    if (!L) return;
    if (missed && !c.open) this.a.quip(L.img.x, 300, 'THE TREASURE SANK!', '#c8a060', 34);
    this.sc.tweens.killTweensOf(L.glow);
    this.sc.tweens.add({ targets: [L.img, L.glow], alpha: 0, y: '+=60', duration: 500, onComplete: () => { L.img.destroy(); L.glow.destroy(); } });
  }

  chestStep(c: Chest): void {
    const L = this.chests.get(c);
    if (L) L.img.y += Math.sin(this.a.now() * 3) * 0.3;
  }
}
