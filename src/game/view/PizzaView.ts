// A pizza's picture: the plate, the pie and its footprints, the face, the labels,
// the freshness bar, the shield's dome and hologram, the traps, the frost badge, the gold rim and its living layer. It
// draws the pizza's state (src/core/pizza.ts) and is told what happens to it (PizzaLook); it never changes the state.

import Phaser from 'phaser';
import { PIZZA_CANVAS_H, PIZZA_CANVAS_W, PIZZA_R, PIZZA_SIZE, SIDE, TILT, renderPizza, sideFor, type Footprint } from '../../art/pizzaArt';
import { makeCanvas } from '../../art/util';
import { SHIELD_GLINT_FRAMES, SHIELD_RY, SHIELD_RY_SQUARE } from '../../art/sprites';
import { crand } from '../../systems/cosmeticRandom';
import { HOLD_FREEZE, type PizzaLook } from '../../core/pizza';
import { ensurePizzaArt, pizzaTops } from '../assets';
import { PizzaAlive, bakedTop } from '../pizzaAlive';
import { ShieldHolo } from '../shieldHolo';
import { clearOfKeepOuts, hudKeepOut } from '../hudKeepOut';
import type { Pizza } from '../Pizza';
// (the legendaries' auras and signatures plug into the living layer's hooks)
import '../legendAuras';
import '../legendAuras3';
import '../legendAuras4';
import '../legendAuras5';
import '../legendAuras6';
import '../legendAuras7';
import '../legendAuras8';
import '../legendAuras9';
import '../legendAuras10';
import '../legendAuras11';
import '../legendAuras12';
import { Shape } from '../../data/pizzaNames';

let uid = 0;

export class PizzaView implements PizzaLook {
  private readonly scene: Phaser.Scene;
  /** The pizza it draws (its state, read as it changes). */
  private readonly p: Pizza;
  readonly root: Phaser.GameObjects.Container;
  /** Footprint decals on the pie (where it was stomped). */
  prints: Footprint[] = [];
  private frost?: Phaser.GameObjects.Image;
  /** Snowflake badge with the seconds left on a perk freeze. */
  private frostBadge?: Phaser.GameObjects.Container;
  private frostText?: Phaser.GameObjects.Text;
  private freshBar: Phaser.GameObjects.Graphics;
  /** Enhanced look: a gold rim with a warm glow, a star, and sparkles twinkling round the crust. */
  /** A Rare Find's finish: a coloured glow under it and sparkles drifting up off it. */
  private finishFx?: { glow: Phaser.GameObjects.Image; sparks: Phaser.GameObjects.Image[]; tweens: Phaser.Tweens.Tween[] };
  private gold?: { rim: Phaser.GameObjects.Graphics; glow: Phaser.GameObjects.Image; badge: Phaser.GameObjects.Image; sparks: Phaser.GameObjects.Image[]; tweens: Phaser.Tweens.Tween[] };

  private plate: Phaser.GameObjects.Image;
  readonly img: Phaser.GameObjects.Image;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tex: Phaser.Textures.CanvasTexture;
  private texKey: string;
  private shield: Phaser.GameObjects.Image;
  /** The shield's glint (a band of light following the dome's curve over it, now and then). */
  private shieldSweep: Phaser.GameObjects.Image;
  /** The glint: seconds to the next one, and the one passing (its progress, speed and direction). */
  private glintWait = 1 + crand() * 3;
  private glintT = -1;
  private glintSpeed = 1;
  private glintDir = 1;
  /** The shield's lives, a hologram floating under the dome (../shieldHolo.ts). */
  private shieldHolo: ShieldHolo;
  private shieldFlash = 0;
  private trapImg: Phaser.GameObjects.Image;
  private face: Phaser.GameObjects.Container;
  private eyes: Phaser.GameObjects.Image[] = [];
  private pupils: Phaser.GameObjects.Image[] = [];
  private squints: Phaser.GameObjects.Image[] = [];
  private mouth: Phaser.GameObjects.Image;
  private label: Phaser.GameObjects.Text;
  /** The perk line under the name (crossed out while the pizza is stale). */
  private perkLabel: Phaser.GameObjects.Text;
  private strike: Phaser.GameObjects.Graphics;
  private hurtTimer = 0;
  private blinkTimer = 2 + crand() * 3;
  private lookX = 0;
  private bob = crand() * 10;
  /** Its living layer (src/game/pizzaAlive.ts): bubbling, steam, glisten, its tier's effects and reactions. */
  private life?: PizzaAlive;
  /** Drawn with another top for a moment (its pieces lifted out while they hop). */
  private topOverride: HTMLCanvasElement | null = null;
  /** Granite Crust: the pie is stone until then (scene time, ms); a redraw keeps it grey. */
  private stoneUntil = 0;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer | Phaser.GameObjects.Container, p: Pizza) {
    this.scene = scene;
    this.p = p;
    const type = p.type;
    // its top and slice sprite, drawn now if nothing warmed them first (src/game/assets.ts)
    ensurePizzaArt(type.id);
    this.root = scene.add.container(p.x, p.y);
    layer.add(this.root);

    this.plate = scene.add.image(0, 0, type.shape === Shape.Square ? 'plateSquare' : 'plate');
    [this.canvas, this.ctx] = makeCanvas(PIZZA_CANVAS_W, PIZZA_CANVAS_H);
    const key = `pz_inst_${uid++}`;
    this.texKey = key;
    this.tex = scene.textures.addCanvas(key, this.canvas)!;
    this.img = scene.add.image(0, 0, key);
    // pizza centre in canvas space
    this.img.setOrigin((10 + PIZZA_SIZE / 2) / PIZZA_CANVAS_W, (6 + (PIZZA_SIZE / 2) * TILT) / PIZZA_CANVAS_H);
    this.trapImg = scene.add.image(-PIZZA_R * 0.95, 30, 'trap').setVisible(false).setScale(0.9);
    // the shield: a force-field dome over the pizza (standing on the plate), a shimmer sweeping it and the count of
    // the stomps it still blocks floating under it as a hologram
    this.shield = scene.add.image(0, -40, type.shape === Shape.Square ? 'shieldSquare' : 'shield').setOrigin(0.5, 240 / 366).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    const glintKey = type.shape === Shape.Square ? 'shieldGlintSquare' : 'shieldGlint';
    const glintTex = scene.textures.get(glintKey);
    if (!glintTex.has('0')) {
      const fw = glintTex.source[0].width / SHIELD_GLINT_FRAMES;
      for (let i = 0; i < SHIELD_GLINT_FRAMES; i++) glintTex.add(String(i), 0, fw * i, 0, fw, glintTex.source[0].height);
    }
    this.shieldSweep = scene.add.image(0, -40, glintKey, '0').setOrigin(0.5, 240 / 366).setVisible(false).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.shieldHolo = new ShieldHolo(scene);

    this.face = scene.add.container(0, 0);
    for (const sx of [-1, 1]) {
      const e = scene.add.image(sx * 30, 0, 'eye');
      const q = scene.add.image(sx * 30, 2, 'pupil');
      const sq = scene.add.image(sx * 30, 0, sx < 0 ? 'squintL' : 'squintR').setVisible(false);
      this.eyes.push(e);
      this.pupils.push(q);
      this.squints.push(sq);
      this.face.add([e, q, sq]);
    }
    this.mouth = scene.add.image(0, 34, 'mouthSmile');
    this.face.add(this.mouth);
    const labelStyle = {
      fontFamily: '"Fredoka", system-ui, sans-serif',
      fontStyle: '600',
      fontSize: '22px',
      color: '#fff6e2',
      stroke: '#2a1810',
      strokeThickness: 6,
      align: 'center',
    };
    this.label = scene.add.text(0, 0, type.name, labelStyle).setOrigin(0.5, 0).setAlpha(0.92);
    this.perkLabel = scene.add.text(0, 0, type.perkText, labelStyle).setOrigin(0.5, 0).setAlpha(0.92);
    this.strike = scene.add.graphics();
    this.freshBar = scene.add.graphics();
    this.root.add([this.plate, this.trapImg, this.img, this.face, this.shield, this.shieldSweep, this.label, this.perkLabel, this.strike, this.freshBar, this.shieldHolo.obj]);
    this.makeFinish();
  }

  /** The living layer and the first drawing (once the pizza holds its picture: the layer reads it). */
  bringToLife(): void {
    this.life = new PizzaAlive(this.p, this.plate, this.img, this.face);
    this.applyScale();
    this.redraw();
  }

  /** Dev: build its living layer again (after F.pizzaFx.tier changes the tier shown). */
  rebuildLife(): void {
    this.life?.destroy();
    this.life = new PizzaAlive(this.p, this.plate, this.img, this.face);
    this.applyScale();
    this.redraw();
  }

  /** The face's middle (local) and scale, kept clear by the living layer. */
  get faceY(): number {
    return this.face.y;
  }

  get faceS(): number {
    return this.face.scaleX;
  }

  /** Draw the pie with another top for now (null: its own). */
  setTop(top: HTMLCanvasElement | null): void {
    if (this.topOverride === top) return;
    this.topOverride = top;
    this.redraw();
  }

  /** Its perk just fired (a moment, not every frame): its tier's show (src/game/pizzaAlive.ts). quip: false when the
   *  caller says its own; text names the effect. */
  perkFired(o: { quip?: boolean; text?: string } = {}): void {
    this.life?.fire(o);
  }

  /** Granite Crust: the pie turns to stone for a moment (grey, a crack across it, a pale flash) and back. */
  stoneFlash(ms = 650): void {
    if (!this.root.active || this.p.dead) return;
    const sc = this.scene;
    this.stoneUntil = sc.time.now + ms - 10; // real-time: the stone tint's own time (a look)
    this.img.setTint(0xb4ada0);
    this.plate.setTint(0xc8c2b6);
    const crack = sc.add.graphics();
    const lift = sideFor(this.p.type.shape) * this.p.scale;
    const r = PIZZA_R * this.p.scale;
    // a crack across the stone, jagged, with a branch off it
    let x = -r * 0.86;
    let dy = (crand() - 0.5) * r * 0.3;
    const pts: [number, number][] = [[x, -lift + dy * TILT]];
    for (let i = 0; i < 7; i++) {
      x += r * 0.245;
      dy += (crand() - 0.5) * r * 0.22;
      pts.push([x, -lift + dy * TILT]);
    }
    const [bx, by] = pts[3];
    const branch: [number, number][] = [[bx, by], [bx + r * 0.12, by + r * 0.14 * TILT], [bx + r * 0.2, by + r * 0.3 * TILT]];
    for (const [w, col, a] of [[8, 0x2a2622, 0.85], [2.6, 0xf2ece0, 0.75]] as [number, number, number][]) {
      crack.lineStyle(w, col, a);
      for (const l of [pts, branch]) {
        crack.beginPath();
        l.forEach(([px, py], i) => (i ? crack.lineTo(px, py) : crack.moveTo(px, py)));
        crack.strokePath();
      }
    }
    this.root.addAt(crack, this.root.getIndex(this.img) + 1);
    const flash = sc.add.image(0, -lift, 'glow').setTint(0xfff6e8).setBlendMode(Phaser.BlendModes.ADD).setScale((r * 2.2) / 256, (r * 2.2 * TILT) / 256).setAlpha(0.6);
    this.root.addAt(flash, this.root.getIndex(crack) + 1);
    sc.tweens.add({ targets: flash, alpha: 0, duration: 380, ease: 'Quad.Out', onComplete: () => flash.destroy() });
    sc.tweens.add({ targets: this.root, scaleX: { from: 1.05, to: 1 }, scaleY: { from: 0.95, to: 1 }, duration: 260, ease: 'Back.Out' });
    sc.tweens.add({
      targets: crack,
      alpha: 0,
      delay: ms - 250,
      duration: 250,
      onComplete: () => {
        crack.destroy();
        if (!this.root.active) return;
        this.plate.clearTint();
        this.redraw();
      },
    });
  }

  /** Something lying on the pie (Cream Pie Supreme's splat), in local space: over the pie, under its face and labels. */
  addOnPie(o: Phaser.GameObjects.GameObject): void {
    this.root.addAt(o, this.root.getIndex(this.face));
  }

  private applyScale(): void {
    const s = this.p.scale;
    const lift = sideFor(this.p.type.shape) * s;
    this.plate.setScale(s);
    this.img.setScale(s).setY(-lift);
    this.face.setScale(Math.max(0.75, s * 1.15)).setY(-lift + PIZZA_R * TILT * s * 0.32);
    const ds = s;
    this.shield.setScale(ds).setY(0);
    this.shieldSweep.setScale(ds * 2).setY(0);
    // (the count floats under the dome's crown, over the pizza's back edge: between the top of the freshness bar and
    // the dome, clear of the face and the label; never smaller than reads on a phone)
    const barTop = -lift - PIZZA_R * TILT * s - 22 * Math.max(0.8, s * 1.1) - 4;
    // (a square pizza's box has a lower, flatter lid than the round dome's crown: the count stays under it)
    const crown = -(this.p.type.shape === Shape.Square ? SHIELD_RY_SQUARE : SHIELD_RY) * ds;
    // (the same size on every pizza: sized for a thin crust, so a deep dish's stands a little higher under the dome;
    // its top kept clear of the dome's rim line and glow)
    const fits = barTop + (lift - SIDE * s) - crown - 14;
    // too little room under it (a small pizza on a full table, a square pizza's low lid): the count floats just over
    // the crown instead, clear of the lid's line rather than straddling it
    if (fits >= 32) this.shieldHolo.place(barTop - 2 - fits * 0.5, fits);
    else this.shieldHolo.place(crown - 8 - 16, 32);
    this.trapImg.setScale(s * 1.1).setPosition(-PIZZA_R * s * 1.02, 34 * s);
    this.label.setY((PIZZA_R + 40) * TILT * s + 14);
    this.fitLabel();
    this.drawFresh();
    this.drawGold();
    this.placeFinish();
    this.life?.place();
  }

  private makeFinish(): void {
    const f = this.p.type.finish;
    if (!f?.glow) return;
    const sc = this.scene;
    const glow = sc.add.image(0, 0, 'glow').setTint(f.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45);
    this.root.addAt(glow, 1);
    const tweens = [sc.tweens.add({ targets: glow, alpha: { from: 0.3, to: 0.6 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' })];
    const sparks: Phaser.GameObjects.Image[] = [];
    if (f.sparkle) {
      for (let i = 0; i < 5; i++) {
        const sp = sc.add.image(0, 0, 'star').setTint(f.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        this.root.add(sp);
        sparks.push(sp);
        tweens.push(
          sc.tweens.add({
            targets: sp,
            alpha: { from: 0, to: 0.9 },
            scale: { from: 0.15, to: 0.6 },
            angle: { from: 0, to: 120 },
            duration: 700,
            yoyo: true,
            repeat: -1,
            repeatDelay: 600 + i * 230,
            delay: i * 340,
            onRepeat: () => this.placeSparkle(sp),
          }),
        );
        this.placeSparkle(sp);
      }
    }
    // Pizza Fantasma drifts gently, like a ghost should
    if (f.ghost) tweens.push(sc.tweens.add({ targets: this.img, alpha: { from: 0.75, to: 1 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));
    this.finishFx = { glow, sparks, tweens };
  }

  private placeFinish(): void {
    const fx = this.finishFx;
    if (!fx) return;
    const s = this.p.scale;
    const cy = -sideFor(this.p.type.shape) * s;
    fx.glow.setPosition(0, cy).setScale((PIZZA_R * s * 3) / 256, (PIZZA_R * TILT * s * 3.8) / 256);
    for (const o of [fx.glow, ...fx.sparks]) o.setVisible(!this.p.dead);
  }

  /** A sparkle somewhere over the pizza's surface. */
  private placeSparkle(sp: Phaser.GameObjects.Image): void {
    const a = crand() * Math.PI * 2;
    const d = Math.sqrt(crand()) * 0.9;
    const cy = -sideFor(this.p.type.shape) * this.p.scale;
    sp.setPosition(Math.cos(a) * PIZZA_R * this.p.scale * d, cy + Math.sin(a) * PIZZA_R * TILT * this.p.scale * d - 20 * this.p.scale);
  }

  /** Gold rim, glow, star and sparkles for an enhanced pizza (made on first use). */
  private drawGold(): void {
    const on = this.p.enhanced && !this.p.dead;
    if (!on && !this.gold) return;
    if (!this.gold) {
      const sc = this.scene;
      const glow = sc.add.image(0, 0, 'glow').setTint(0xffc93a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
      const rim = sc.add.graphics();
      const badge = sc.add.image(0, 0, 'star5');
      const sparks = Array.from({ length: 7 }, () => sc.add.image(0, 0, 'star').setTint(0xfff0a0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
      // the glow sits under the pizza, the rim on its crust, the star and sparkles over it
      this.root.addAt(glow, 2);
      this.root.addAt(rim, this.root.getIndex(this.img) + 1);
      this.root.add([badge, ...sparks]);
      const tweens = sparks.map((sp, i) =>
        sc.tweens.add({
          targets: sp,
          alpha: { from: 0, to: 1 },
          scale: { from: 0.1, to: 0.8 },
          angle: { from: 0, to: 90 },
          duration: 520,
          yoyo: true,
          repeat: -1,
          repeatDelay: 380 + i * 170,
          delay: i * 260,
          onRepeat: () => this.placeSpark(sp),
        }),
      );
      sparks.forEach((sp) => this.placeSpark(sp));
      tweens.push(sc.tweens.add({ targets: glow, alpha: { from: 0.35, to: 0.6 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));
      this.gold = { rim, glow, badge, sparks, tweens };
    }
    const g = this.gold;
    for (const o of [g.rim, g.glow, g.badge, ...g.sparks]) o.setVisible(on);
    if (!on) return;
    const s = this.p.scale;
    const cy = -sideFor(this.p.type.shape) * s;
    const rx = PIZZA_R * s * 1.01;
    const ry = PIZZA_R * TILT * s * 1.01;
    g.glow.setPosition(0, cy).setScale((rx * 2.9) / 256, (ry * 3.6) / 256);
    // a gold band round the crust: dark outline, gold, then a bright highlight on top
    g.rim.clear();
    g.rim.lineStyle(20 * s, 0x2a1810, 1).strokeEllipse(0, cy, rx * 2, ry * 2);
    g.rim.lineStyle(13 * s, 0xf2b316, 1).strokeEllipse(0, cy, rx * 2, ry * 2);
    g.rim.lineStyle(5 * s, 0xfff0a0, 1).strokeEllipse(0, cy - 3 * s, rx * 2 - 4 * s, ry * 2 - 4 * s);
    g.badge.setPosition(rx * 0.82, cy - ry * 0.95).setScale(Math.max(0.7, s * 1.25));
  }

  /** A sparkle somewhere on the gold rim. */
  private placeSpark(sp: Phaser.GameObjects.Image): void {
    const a = crand() * Math.PI * 2;
    const cy = -sideFor(this.p.type.shape) * this.p.scale;
    sp.setPosition(Math.cos(a) * PIZZA_R * this.p.scale * 1.01, cy + Math.sin(a) * PIZZA_R * TILT * this.p.scale * 1.01);
  }

  /** Name and perk sit on two fixed lines and shrink to fit the plate's width instead of wrapping. */
  private fitLabel(): void {
    const s = this.p.scale;
    const room = Math.min(420, Math.max(240, PIZZA_R * 2.3 * s));
    const want = Math.max(0.8, s * 1.1);
    this.label.setScale(1);
    this.perkLabel.setScale(1);
    const w = Math.max(this.label.width, this.perkLabel.width);
    let k = Math.min(want, room / Math.max(1, w));
    // clear of the HUD's corner buttons (mute and pause, the Peel Slam): slid inward off them, shrunk only if it must
    const top = this.p.y + this.label.y;
    const bottom = top + (this.label.height - 10 + this.perkLabel.height) * k;
    const clear = clearOfKeepOuts(this.p.x, w * k, top, bottom, PIZZA_R * 0.5 * s);
    k *= clear.k;
    const dx = clear.x - this.p.x;
    this.fitFor = { x: this.p.x, v: hudKeepOut.version };
    this.label.setScale(k).setX(dx);
    this.perkLabel.setScale(k).setX(dx).setY(this.label.y + (this.label.height - 10) * k);
    // stale, frozen or possessed: a line through the perk (it's switched off)
    this.strike.clear();
    if (this.p.perkOff && this.perkLabel.visible) {
      const pw = (this.perkLabel.width - 8) * k;
      const y = this.perkLabel.y + this.perkLabel.height * k * 0.52;
      this.strike.lineStyle(6 * k, 0x2a1810, 1).lineBetween(dx - pw / 2 - 4, y, dx + pw / 2 + 4, y);
      this.strike.lineStyle(3 * k, 0xff8a6a, 1).lineBetween(dx - pw / 2 - 3, y, dx + pw / 2 + 3, y);
    }
  }
  /** Where the lines were last fitted: its place on the table and the HUD's buttons then (refitted when either moves). */
  private fitFor = { x: NaN, v: -1 };

  // ——— told by the rules (PizzaLook) ———

  changed(): void {
    this.redraw();
  }

  frozen(): void {
    if (!this.frost) {
      this.frost = this.scene.add.image(0, -10, 'glow').setTint(0x9ad8ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55);
      this.root.add(this.frost);
    }
    this.frost.setScale((PIZZA_R * 2.4) / 256, (PIZZA_R * 1.1) / 256).setVisible(true);
    if (!this.frostBadge) {
      const disc = this.scene.add.circle(0, 0, 30, 0x1d4a6e, 0.95).setStrokeStyle(4, 0xd8f2ff);
      const flake = this.scene.add.text(0, -2, '❄', { fontFamily: 'Fredoka, sans-serif', fontSize: '34px', color: '#e8f8ff' }).setOrigin(0.5);
      this.frostText = this.scene.add.text(0, 44, '', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '28px', color: '#e8f8ff', stroke: '#1d4a6e', strokeThickness: 6 }).setOrigin(0.5);
      this.frostBadge = this.scene.add.container(PIZZA_R * 0.95, -PIZZA_R * 0.55, [disc, flake, this.frostText]);
      this.root.add(this.frostBadge);
    }
    this.frostBadge.setVisible(true).setScale(0.3);
    this.scene.tweens.add({ targets: this.frostBadge, scale: 1, duration: 260, ease: 'Back.Out' });
    this.frostText?.setText(this.frostLabel());
    this.redraw();
  }

  freezeHeld(): void {
    this.frostText?.setText(this.frostLabel());
  }

  /** The badge's line: the seconds left, or none for a freeze held till the fight ends. */
  private frostLabel(): string {
    return this.p.perkFrozenT >= HOLD_FREEZE / 2 ? '' : `${Math.max(1, Math.ceil(this.p.perkFrozenT))}s`;
  }

  freezeTicked(): void {
    if (this.frost) this.frost.setAlpha(0.55 + Math.sin(this.bob * 4) * 0.2);
    this.frostText?.setText(this.frostLabel());
  }

  thawed(): void {
    this.frost?.setVisible(false);
    this.frostBadge?.setVisible(false);
    this.redraw();
  }

  lifted(): void {
    this.root.y = this.p.y;
  }

  stomped(worldX: number, removed: number): void {
    // footprint decal in top-down pizza space
    const local = (worldX - this.p.x) / this.p.scale;
    this.prints.push({
      x: PIZZA_SIZE / 2 + Phaser.Math.Clamp(local, -90, 90) + (crand() - 0.5) * 40,
      y: PIZZA_SIZE / 2 + (crand() - 0.5) * 80,
      rot: (crand() - 0.5) * 0.8,
      s: 0.8 + crand() * 0.4,
    });
    if (this.prints.length > 5) this.prints.shift();
    this.hurtTimer = 0.9;
    this.redraw();
    this.scene.tweens.add({ targets: this.root, scaleY: { from: 0.86, to: 1 }, scaleX: { from: 1.08, to: 1 }, duration: 380, ease: 'Elastic.Out' });
    // crumbs, and its tier's reaction
    if (removed) this.life?.stomp(worldX);
  }

  healed(): void {
    if (this.p.slices >= this.p.maxSlices * 0.75) this.prints = this.prints.slice(-1);
    this.redraw();
  }

  revivedPie(): void {
    this.prints = [];
    this.redraw();
  }

  shielded(was: number): void {
    const n = this.p.shieldCharges;
    // a charge spent: the field flares (and flickers as it reforms, or bursts when the last one goes)
    if (n < was) this.shieldFlash = 1;
    const on = n > 0 && !this.p.dead;
    this.shield.setVisible(on);
    this.shieldSweep.setVisible(on);
    // the hits it still blocks: the hologram under the dome (it glitches down a life at a time)
    this.shieldHolo.set(Math.max(0, n), this.p.dead);
  }

  trapsChanged(): void {
    this.trapImg.setVisible(this.p.traps > 0 && !this.p.dead);
  }

  destroyed(): void {
    this.gold?.tweens.forEach((t) => t.remove());
    this.finishFx?.tweens.forEach((t) => t.remove());
    this.life?.destroy();
    this.root.destroy();
    if (this.scene.textures.exists(this.texKey)) this.scene.textures.remove(this.texKey);
  }

  // ——— the picture's own API (the scene and the kits use it through Pizza) ———

  private drawFresh(): void {
    const g = this.freshBar;
    if (!g.active) return;
    g.clear();
    if (!this.p.freshOn || this.p.dead) return;
    const s = Math.max(0.8, this.p.scale * 1.1);
    const w = 120 * s;
    const y = -sideFor(this.p.type.shape) * this.p.scale - PIZZA_R * TILT * this.p.scale - 22 * s;
    const f = Phaser.Math.Clamp(this.p.fresh / this.p.maxFresh, 0, 1);
    g.fillStyle(0x2a1810, 0.8).fillRoundedRect(-w / 2 - 3, y - 3, w + 6, 12 * s, 6 * s);
    if (f > 0) g.fillStyle(f <= 0.3 ? 0xe5402a : 0x6fd35a, 1).fillRoundedRect(-w / 2, y, Math.max(6, w * f), 6 * s, 3 * s);
  }

  /** Slide along the table to x (rolling pizzas). */
  rollTo(x: number, ms: number): void {
    this.scene.tweens.add({ targets: this.root, x, duration: ms, ease: 'Sine.InOut' });
  }

  /** Move to its new place and size on the table. */
  layout(x: number, animate: boolean): void {
    if (animate) {
      this.scene.tweens.add({ targets: this.root, x, duration: 600, ease: 'Back.Out' });
    } else this.root.x = x;
    this.applyScale();
  }

  redraw(): void {
    if (!this.root.active) return;
    const p = this.p;
    const top = pizzaTops[p.type.id];
    renderPizza(this.ctx, {
      type: p.type,
      // (Rare and up: a richer bake)
      top: this.topOverride ?? (this.life?.set.bake ? bakedTop(p.type, top) : top),
      alive: p.alive,
      prints: this.prints,
      shield: false,
    });
    this.tex.refresh();
    this.face.setVisible(!p.dead);
    this.label.setText(p.type.name);
    this.perkLabel.setText(p.perkLine);
    const col = p.dead ? '#ff8a6a' : p.stale ? '#cfe0a8' : '#fff6e2';
    this.label.setColor(col).setAlpha(p.dead ? 0.75 : 0.92);
    // an enhanced perk reads in gold
    this.perkLabel.setColor(p.enhanced && !p.dead && !p.stale ? '#ffd23f' : col).setAlpha(p.dead ? 0.75 : p.stale ? 0.8 : p.enhanced ? 1 : 0.92);
    if (this.scene.time.now < this.stoneUntil) this.img.setTint(0xb4ada0); // real-time: the stone tint's own time (a look)
    else if (p.perkFrozen) this.img.setTint(0xb8e2ff);
    else if (p.stale) this.img.setTint(0xc8d4a0);
    else this.img.clearTint();
    this.fitLabel();
    this.drawFresh();
    this.drawGold();
    this.placeFinish();
    this.life?.slicesChanged();
  }

  /** Re-read the perk's line (perks whose text counts with the wave, like Tuna & Sweetcorn's), without a redraw. */
  refreshPerkLine(): void {
    if (!this.root.active || !this.perkLabel.visible) return;
    const line = this.p.perkLine;
    if (line === this.perkLabel.text) return;
    this.perkLabel.setText(line);
    this.fitLabel();
  }

  /** Hide the perk caption (the menu screen doesn't need it). */
  hideLabel(): void {
    this.label.setVisible(false);
    this.perkLabel.setVisible(false);
    this.strike.clear();
  }

  hurt(): void {
    this.hurtTimer = 0.8;
  }

  /** Each frame: the face (eyes on the most threatening foot), the shield's shimmer and the living layer. */
  update(dt: number, threatX: number | null, threat: number): void {
    const p = this.p;
    this.bob += dt;
    if (p.dead) this.shieldHolo.set(0, true);
    this.shieldHolo.update(dt);
    this.life?.update(dt);
    if (this.label.visible && (this.fitFor.x !== p.x || this.fitFor.v !== hudKeepOut.version)) this.fitLabel();
    if (p.dead) return;
    // eyes track the most threatening foot
    const target = threatX === null ? Math.sin(this.bob * 0.6) * 0.4 : Phaser.Math.Clamp((threatX - p.x) / 200, -1, 1);
    this.lookX += (target - this.lookX) * Math.min(1, dt * 8);
    const scared = threat > 0.55;
    const eyeScale = 1 + threat * 0.35;
    this.blinkTimer -= dt;
    let blink = 1;
    if (this.blinkTimer < 0) {
      blink = Math.max(0.1, Math.abs(this.blinkTimer + 0.06) / 0.06);
      if (this.blinkTimer < -0.12) this.blinkTimer = 2 + crand() * 4;
    }
    this.hurtTimer -= dt;
    const hurt = this.hurtTimer > 0;
    for (let i = 0; i < 2; i++) {
      this.eyes[i].setScale(eyeScale, eyeScale * (hurt ? 0 : blink)).setVisible(!hurt);
      this.pupils[i]
        .setVisible(!hurt && blink > 0.5)
        .setPosition((i ? 30 : -30) + this.lookX * 7, (scared ? -6 : 2) - threat * 4)
        .setScale(scared ? 0.7 : 1);
      this.squints[i].setVisible(hurt);
    }
    this.mouth.setTexture(hurt ? 'mouthWobble' : scared ? 'mouthO' : 'mouthSmile');
    // nervous shiver
    const shake = scared ? Math.sin(this.bob * 60) * 1.5 * threat : 0;
    this.face.x = shake;
    if (this.shield.visible) {
      // the field breathes, and flickers back after a hit
      this.shieldFlash = Math.max(0, this.shieldFlash - 0.04);
      const flick = this.shieldFlash > 0 ? (Math.sin(this.bob * 90) > 0 ? 1 : 0.4) * this.shieldFlash : 0;
      this.shield.setAlpha(0.8 + Math.sin(this.bob * 3) * 0.12 + flick * 0.4);
      // now and then a glint of light runs over the dome, following its curve (its own timing, speed and way)
      if (this.glintT < 0) {
        this.glintWait -= dt;
        this.shieldSweep.setAlpha(0);
        if (this.glintWait <= 0) {
          this.glintT = 0;
          this.glintSpeed = 0.7 + crand() * 0.5;
          this.glintDir = crand() < 0.5 ? 1 : -1;
        }
      } else {
        this.glintT += dt * this.glintSpeed;
        if (this.glintT >= 1) {
          this.glintT = -1;
          this.glintWait = 3 + crand() * 5;
          this.shieldSweep.setAlpha(0);
        } else {
          const u = this.glintDir > 0 ? this.glintT : 1 - this.glintT;
          this.shieldSweep.setFrame(String(Math.min(SHIELD_GLINT_FRAMES - 1, Math.floor(u * SHIELD_GLINT_FRAMES)))).setAlpha(Math.sin(this.glintT * Math.PI) * 0.55);
        }
      }
    }
  }
}
