// A foot's picture: the leg, the art and the cuff, its rig and live art, shadow,
// health bar, trait icons, stun stars, glows and tints. It draws the foot's state (src/core/foot.ts) and is told what
// happens to it (FootLook); it never changes the state.

import { aliasTweens, clockOf } from '../../core/clock';
import Phaser from 'phaser';
import { HOVER_Y } from '../../config';
import type { FootLook } from '../../core/foot';
import { makeGuardFx } from '../guardShield';
import type { FootType } from '../../data/feet';
import type { FootMeta } from '../assets';
import type { Foot } from '../Foot';
import { crand } from '../../systems/cosmeticRandom';
import { Trait } from '../../effects/trait';
import { typeHas } from '../../data/footTraits';

const LEG_LEN = 1500;

/** How much further down (world px) a leg's bottom edge must go to tuck inside the foot. The leg is drawn behind
 * the foot, so its square bottom corners show wherever the foot is narrower than the leg (a boot's neck, a narrow
 * cuff). Push the edge down until the foot is at least as wide as the leg, but no more than a third of the foot. */
const tuckCache = new Map<string, number>();
function legTuck(scene: Phaser.Scene, type: FootType, m: FootMeta, footTop: number): number {
  const hit = tuckCache.get(type.id);
  if (hit !== undefined) return hit;
  let tuck = 0;
  try {
    const ft = scene.textures.get(m.footKey).getSourceImage() as HTMLCanvasElement;
    const lt = scene.textures.get(m.legKey).getSourceImage() as HTMLCanvasElement;
    const fw = ft.width;
    const fh = ft.height;
    const fd = ft.getContext('2d')!.getImageData(0, 0, fw, fh).data;
    const ld = lt.getContext('2d')!.getImageData(0, 0, lt.width, 1).data;
    // the leg's solid width (its canvas has a little clear padding)
    let la = -1;
    let lb = -1;
    for (let x = 0; x < lt.width; x++) if (ld[x * 4 + 3] > 128) (la < 0 && (la = x), (lb = x));
    const legSolid = la < 0 ? lt.width : lb - la + 1;
    const rowWidth = (y: number) => {
      let a = -1;
      let b = -1;
      for (let x = 0; x < fw; x++) if (fd[(y * fw + x) * 4 + 3] > 128) (a < 0 && (a = x), (b = x));
      return a < 0 ? 0 : b - a + 1;
    };
    // leg bottom in the foot texture's rows (contact is at originY · height)
    const res = m.textures.res;
    const start = Math.round((-footTop + 16 * type.scale) * res + m.originY * fh);
    const limit = Math.min(fh - 1, start + Math.round(fh * 0.33));
    let y = Math.max(0, start);
    if (rowWidth(y) < legSolid - 2) {
      while (y < limit && rowWidth(y) < legSolid - 2) y++;
      // only tuck when it actually hides the corners; otherwise leave the leg as drawn
      tuck = y < limit ? (y - start + 2) / res : 0;
    }
  } catch {
    tuck = 0;
  }
  tuckCache.set(type.id, tuck);
  return tuck;
}

export class FootView implements FootLook {
  private readonly scene: Phaser.Scene;
  /** The foot it draws (its state, read each frame). */
  private readonly f: Foot;
  private readonly type: FootType;
  private readonly meta: FootMeta;
  readonly root: Phaser.GameObjects.Container;
  readonly leg: Phaser.GameObjects.TileSprite;
  /** Leg, art and cuff together: outline glows (elite, golden, shiny, phase auras) go round this one silhouette,
   * so they run up the leg instead of cutting across the ankle. */
  private body: Phaser.GameObjects.Container;
  readonly img: Phaser.GameObjects.Image;
  readonly cuff?: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Image;
  private hpBar: Phaser.GameObjects.Graphics;
  private stars?: Phaser.GameObjects.Container;
  private wobbleT: number;
  private flashT = 0;
  /** Extra lean (radians) the foot's own moves add (reaching back for a new shield). */
  leanExtra = 0;
  /** Extra lean (radians) a boss's effect adds on top (a zombie foot's sickly sway and twitches). */
  leanFx = 0;
  /** The shield piece's containers: they follow the rig like its light twin (attachShield). */
  private shieldSwing?: Phaser.GameObjects.Container;
  private shieldSquash?: Phaser.GameObjects.Container;
  private icons?: Phaser.GameObjects.Container;
  /** Live art layered round the drawn foot (src/game/footLive.ts): images follow its tint, flashes and fades. */
  readonly liveImgs: Phaser.GameObjects.Image[] = [];
  private liveAbove = 0;
  private fxAbove = 0;
  /** The leg's rest y (the rig drops it as the foot squashes). */
  private legY = 0;
  /** The rig (src/game/footRig.ts): the art hangs from the ankle (swing) and squashes at the sole (squash). */
  private rig: { swing: Phaser.GameObjects.Container; squash: Phaser.GameObjects.Container; lightSwing: Phaser.GameObjects.Container; light: Phaser.GameObjects.Container } | null = null;
  /** The live art's owner: told when the foot dies, escapes or is destroyed. */
  liveHost: { die(): void; destroy(): void } | null = null;
  /** Keep the still art whatever the graphics setting (a dev view's still column). */
  forceStill = false;
  /** Set once a dev view crops the leg (cropLeg): things hung from above stop at the crop instead. */
  legCropped = false;
  /** The yank off the table (died / escaped), drawn from the state's anim: where it started and where it ends. */
  private leave: { boss: boolean; spin: number; sy0: number; sy1: number; y0: number; y1: number; r0: number } | null = null;

  /** wobble: its sway's phase (drawn by the foot first, to keep the cosmetic draws in their order). */
  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, shadowLayer: Phaser.GameObjects.Container, f: Foot, meta: FootMeta, wobble: number) {
    this.scene = scene;
    this.f = f;
    this.type = f.type;
    this.meta = meta;
    this.wobbleT = wobble;
    const type = f.type;
    const m = meta;
    const k = 1 / m.textures.res;
    const rel = f.scale / type.scale; // elite enlargement relative to the drawn texture
    this.root = scene.add.container(f.x, f.y);
    this.root.setScale(rel);
    const legTex = scene.textures.get(m.legKey).getSourceImage() as HTMLCanvasElement;
    const legW = legTex.width * k;
    const footTop = m.footHeight * type.scale; // world px from contact up to ankle
    // a styled leg ends where its join says; the others are tucked in far enough to hide their corners
    const legBottom = m.textures.legEnd !== undefined ? (m.textures.legEnd - m.footHeight) * type.scale : -footTop + 16 * type.scale + legTuck(scene, type, m, footTop);
    this.leg = scene.add.tileSprite(0, legBottom, legW, LEG_LEN, m.legKey).setOrigin(0.5, 1).setTileScale(k, k);
    this.img = scene.add.image(0, 0, m.footKey).setOrigin(0.5, m.originY).setScale(k);
    this.body = scene.add.container(0, 0, [this.leg, this.img]);
    this.root.add(this.body);
    this.legY = legBottom;
    if (m.cuffKey) {
      this.cuff = scene.add.image(0, -footTop + 4 * type.scale, m.cuffKey).setScale(k);
      this.body.add(this.cuff);
    }
    this.hpBar = scene.add.graphics();
    this.root.add(this.hpBar);
    layer.add(this.root);

    this.shadow = scene.add.image(f.x, 0, 'shadow').setAlpha(0).setVisible(false);
    shadowLayer.add(this.shadow);

    if (type.art.ghost) {
      this.leg.setAlpha(0.7);
      this.img.setAlpha(0.8);
    }
    if (f.elite || type.id === 'golden') {
      this.body.postFX?.addGlow(f.elite ? 0xff4dd2 : 0xffe066, 4, 0, false, 0.1, 12);
    }
    if (type.mini) this.root.setScale(rel);
    // the state's own motions (a blink, the yank as it dies) are stopped with the picture's tweens
    aliasTweens(this.root, f.anim);
  }

  /** The shield piece and its badge, for a guard foot (after the foot is built: it reads the foot's picture). */
  attachGuard(): void {
    this.buildIcons();
    // a guard foot's shield is a piece of its own, with a badge counting down to its drop
    if (typeHas(this.type, Trait.Guard)) this.f.guardFx = makeGuardFx(this.f);
  }

  /** Trait badges on the cuff, so players can see what a foot does before it does it. */
  private buildIcons(): void {
    // (a guard foot's shield badge stands in for its trait icon: src/game/guardShield.ts)
    const ts = this.type.traits.filter((t) => t !== Trait.Tiny && t !== Trait.Guard).slice(0, 3);
    if (!ts.length || this.type.boss || !this.scene.textures.exists(`trait_${ts[0]}`)) return;
    const c = this.scene.add.container(0, -this.meta.footHeight * this.type.scale - 70);
    ts.forEach((t, i) => {
      const k = `trait_${t}`;
      if (!this.scene.textures.exists(k)) return;
      c.add(this.scene.add.image((i - (ts.length - 1) / 2) * 46, 0, k).setScale(0.9));
    });
    this.icons = c;
    this.root.add(c);
    this.syncIcons();
  }

  syncIcons(): void {
    if (!this.icons) return;
    const on = (this.scene.registry.get('traitIcons') as boolean | undefined) ?? true;
    this.icons.setVisible(on && this.f.alive);
  }

  /** Hang a shield piece in front of the foot (a gameplay layer: it shows whatever the graphics settings). It sits
   * over the foot's art and follows its rig. Returns the container to put it in (in the foot's own frame). */
  attachShield(): Phaser.GameObjects.Container {
    if (this.shieldSquash) return this.shieldSquash;
    const ankle = -this.meta.footHeight * this.type.scale;
    const swing = this.scene.add.container(0, ankle);
    const squash = this.scene.add.container(0, -ankle);
    swing.add(squash);
    this.root.addAt(swing, this.root.getIndex(this.body) + 1);
    this.shieldSwing = swing;
    this.shieldSquash = squash;
    return squash;
  }

  /** An image of the foot's that tints, flashes and fades with it (a shield piece). */
  trackLiveImage(o: Phaser.GameObjects.Image): void {
    this.liveImgs.push(o);
  }

  /** Put the shield piece behind the foot's art (fetching a new one from behind its back) or back in front. */
  shieldBehind(on: boolean): void {
    const sw = this.shieldSwing;
    if (!sw) return;
    if (on) {
      // (back where it was afterwards: over the glow and effects added above the foot since)
      this.shieldAt = this.root.getIndex(sw);
      this.root.remove(sw);
      this.root.addAt(sw, this.root.getIndex(this.body));
    } else if (this.shieldAt >= 0) {
      this.root.remove(sw);
      this.root.addAt(sw, Math.min(this.shieldAt, this.root.length));
      this.shieldAt = -1;
    }
  }
  private shieldAt = -1;

  // ——— told by the rules (FootLook) ———

  stepped(dt: number): void {
    this.wobbleT += dt;
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) this.clearTint();
    }
  }

  draw(dt: number): void {
    this.render(dt);
  }

  invisible(seen: boolean): void {
    const a = seen ? 1 : 0.07;
    this.img.setAlpha(a);
    this.leg.setAlpha(a);
    this.cuff?.setAlpha(a);
    this.icons?.setAlpha(seen ? 1 : 0.5);
  }

  bulked(): void {
    this.scene.tweens.add({ targets: this.img, scaleX: this.img.scaleX * 1.05, duration: 120, yoyo: true });
  }

  phasing(phased: boolean): void {
    const a = phased ? 0.18 + Math.sin(this.f.age * 30) * 0.06 : this.type.art.ghost ? 0.82 : 1;
    this.img.setAlpha(a);
    this.leg.setAlpha(a * 0.85);
  }

  buried(on: boolean): void {
    this.img.setAlpha(on ? 0.25 : 1);
    this.leg.setAlpha(on ? 0.25 : 1);
  }

  stunTicked(dt: number): void {
    if (this.stars) this.stars.rotation += dt * 5;
  }

  stunned(frozen: boolean): void {
    if (frozen) this.clearTint();
    if (!this.stars && !frozen) {
      const c = this.scene.add.container(0, -this.meta.footHeight * this.type.scale - 10);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        c.add(this.scene.add.image(Math.cos(a) * 46, Math.sin(a) * 14, 'star5').setScale(0.55));
      }
      this.stars = c;
      this.root.add(c);
    }
  }

  stunEnded(): void {
    this.stars?.destroy();
    this.stars = undefined;
    this.clearTint();
  }

  knocked(): void {
    this.scene.tweens.add({ targets: this.root, scaleY: { from: 0.86, to: this.root.scaleX }, duration: 220, ease: 'Back.Out' });
  }

  blinked(alpha: number): void {
    this.root.alpha = alpha;
  }

  died(boss: boolean): void {
    this.auraTween?.remove();
    this.auraTween = null;
    this.liveHost?.die();
    // the killing blow flashes white; make sure the flash clears since update() stops running now
    clockOf(this.scene).after(boss ? 140 : 70, () => {
      this.flashT = 0;
      if (this.root.active) this.clearTint();
    });
    this.hpBar.clear();
    this.icons?.setVisible(false);
    this.stars?.destroy();
    this.shadow.setVisible(false);
    const spin = (crand() < 0.5 ? -1 : 1) * (boss ? 0.15 : 0.35);
    this.leave = { boss, spin, sy0: NaN, sy1: this.root.scaleX * 0.78, y0: NaN, y1: NaN, r0: NaN };
  }

  escaped(): void {
    this.shadow.setVisible(false);
    this.liveHost?.die();
    this.leave = { boss: false, spin: NaN, sy0: NaN, sy1: NaN, y0: NaN, y1: -900, r0: NaN };
  }

  leaving(): void {
    const l = this.leave;
    if (!l || !this.root.active) return;
    const a = this.f.anim;
    const r = this.root;
    // (each leg of it starts from where the picture is as it begins, as a tween of the picture would)
    if (a.stage === 1) {
      // the squash (and back, for a foot)
      if (Number.isNaN(l.sy0)) l.sy0 = r.scaleY;
      r.scaleY = l.sy0 + (l.sy1 - l.sy0) * a.squash;
      return;
    }
    // then up and away
    if (Number.isNaN(l.y0)) {
      l.y0 = r.y;
      l.r0 = r.rotation;
      if (Number.isNaN(l.y1)) l.y1 = -this.meta.footHeight * this.f.scale - 200;
    }
    r.y = l.y0 + (l.y1 - l.y0) * a.rise;
    if (!Number.isNaN(l.spin)) r.rotation = l.r0 + (l.spin - l.r0) * a.rise;
  }

  revived(): void {
    this.flash(0x7dff9a, 300);
  }

  heldAsZombie(): void {
    this.img.setAlpha(1);
    this.leg.setAlpha(1);
    this.cuff?.setAlpha(1);
    this.icons?.setAlpha(1);
  }

  releasing(): void {
    this.auraTween?.remove();
    this.auraTween = null;
    this.liveHost?.destroy();
    this.liveHost = null;
  }

  destroyed(): void {
    this.root.destroy();
    this.shadow.destroy();
  }

  // ——— the picture's own API (the scene, the fights and the live art use it through Foot) ———

  /** Dev views: crop the leg so it ends at local y `top` (above the foot) instead of running off screen. */
  cropLeg(top: number): void {
    this.legCropped = true;
    const h = Math.max(1, Math.round(this.leg.y - top));
    if (Math.abs(this.leg.height - h) >= 1) this.leg.setSize(this.leg.width, h);
    // the tile pattern starts at the sprite's top: shift it so it stays fixed to the leg's bottom (the foot), as
    // an uncropped leg's does, or the foot seems to slide up and down a still leg as it moves
    this.leg.tilePositionY = (LEG_LEN - this.leg.height) / this.leg.tileScaleY;
  }

  /** The top of the leg in the foot's own frame (far off screen in play; the card's top when a dev view crops it). */
  get legTopLocal(): number {
    return this.leg.y - this.leg.height;
  }

  /** How visible the foot's own art is now (faded by invisibility, phasing, portals and the like). */
  get visualAlpha(): number {
    return this.img.alpha;
  }

  setVisualAlpha(a: number): void {
    this.img.setAlpha(a);
    this.leg.setAlpha(a);
    this.cuff?.setAlpha(a);
    for (const o of this.liveImgs) o.setAlpha(a);
  }

  /** Add live art round the drawn foot: `below` stacks it under the foot's art (over the leg), otherwise over it.
   * Each call goes above the earlier ones on its side. Images are tinted, flashed and faded with the foot. On a
   * rigged foot the art goes on the rig, so it swings and squashes with the foot. */
  addLiveArt(o: Phaser.GameObjects.GameObject, below: boolean, additive = false): void {
    // additive light (glow, overheat) rides a twin of the rig that sits over it, outside the rig's post-FX
    // (an additive layer inside a post-FX'd container breaks its transparency: the foot turned see-through)
    if (additive && this.rig) {
      this.rig.light.add(o);
      if (o instanceof Phaser.GameObjects.Image) this.liveImgs.push(o);
      return;
    }
    // without a rig, additive light goes just over the body (its post-FX would break it the same way)
    if (additive) {
      this.root.addAt(o, this.root.getIndex(this.body) + 1 + this.fxAbove++);
      if (o instanceof Phaser.GameObjects.Image) this.liveImgs.push(o);
      return;
    }
    const parent = this.img.parentContainer ?? this.root;
    const i = parent.getIndex(this.img);
    if (below) parent.addAt(o, i);
    else parent.addAt(o, i + 1 + this.liveAbove++);
    if (o instanceof Phaser.GameObjects.Image) this.liveImgs.push(o);
  }

  /** Add live effects in the foot's own frame but off the rig (particle emitters that keep the layer's frame):
   * `below` under the foot's art, otherwise over it. */
  addLiveFx(o: Phaser.GameObjects.GameObject, below: boolean): void {
    // never inside the body: its outline glows would ring every particle, and additive ones would break its
    // transparency. Below goes behind the leg and the foot, above over both.
    if (below) this.root.addAt(o, this.root.getIndex(this.body));
    else this.root.addAt(o, this.root.getIndex(this.rig?.lightSwing ?? this.body) + 1 + this.fxAbove++);
  }

  /** Hang the foot's art on a rig (once): a container at the ankle that swings, holding one at the sole that
   * squashes, holding the art. Live art added after this goes on the rig too. */
  enableRig(): void {
    if (this.rig) return;
    const ankle = -this.meta.footHeight * this.type.scale;
    const swing = this.scene.add.container(0, ankle);
    const squash = this.scene.add.container(0, -ankle);
    swing.add(squash);
    const i = this.body.getIndex(this.img);
    this.body.remove(this.img);
    this.body.addAt(swing, i);
    squash.add(this.img);
    const lightSwing = this.scene.add.container(0, ankle);
    const light = this.scene.add.container(0, -ankle);
    lightSwing.add(light);
    this.root.addAt(lightSwing, this.root.getIndex(this.body) + 1);
    this.rig = { swing, squash, lightSwing, light };
  }

  /** A point of the foot's design space (src/art/style: centre x 110, sole at its contact y) in world
   * coordinates, following the rig and the foot's own transform. */
  styleWorld(dx: number, dy: number): [number, number] {
    const ts = this.type.scale;
    let x = (dx - 110) * ts;
    let y = (dy - this.meta.footHeight) * ts;
    if (this.rig) {
      const { swing, squash } = this.rig;
      const a = swing.y;
      const qx = x * squash.scaleX;
      const qy = -a + y * squash.scaleY;
      const c = Math.cos(swing.rotation);
      const s = Math.sin(swing.rotation);
      x = qx * c - qy * s;
      y = qx * s + qy * c + a;
    }
    const r = this.root;
    const c = Math.cos(r.rotation);
    const s = Math.sin(r.rotation);
    const lx = x * r.scaleX;
    const ly = y * r.scaleY;
    return [r.x + lx * c - ly * s, r.y + lx * s + ly * c];
  }

  /** Where foot-wide FX (glows, shines, the phase aura) go: the body, leg and foot as one silhouette. */
  private fxHost(): Phaser.GameObjects.Components.FX | null {
    return this.body.postFX;
  }

  /** Pose the rig: swing (radians, round the ankle) and squash (scale at the sole). The leg follows the ankle
   * down as the foot squashes, so they never part. */
  setRigPose(swing: number, sx: number, sy: number): void {
    if (!this.rig) return;
    this.rig.swing.rotation = swing;
    this.rig.squash.setScale(sx, sy);
    this.rig.lightSwing.rotation = swing;
    this.rig.light.setScale(sx, sy);
    if (this.shieldSwing) {
      this.shieldSwing.rotation = swing;
      this.shieldSquash!.setScale(sx, sy);
    }
    const drop = this.meta.footHeight * this.type.scale * (1 - sy);
    this.leg.y = this.legY + drop;
    if (this.cuff) this.cuff.y = -this.meta.footHeight * this.type.scale + 4 * this.type.scale + drop;
  }

  /** The foot's painted pieces: the leg, the art, the cuff and its live images (not the additive light layers).
   * Whole-foot re-skins (the Zombie Loafer's bite: src/game/zombieArt.ts) swap their textures. */
  artPieces(): (Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite)[] {
    const out: (Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite)[] = [this.leg, this.img];
    if (this.cuff) out.push(this.cuff);
    for (const o of this.liveImgs) if (o.active && o.blendMode !== Phaser.BlendModes.ADD && !out.includes(o)) out.push(o);
    return out;
  }

  /** Squash or stretch the foot's body (leg, art and cuff) from the sole, on top of whatever its root does: an
   * effect's own pose (a zombie foot's convulsions) that never fights the root's tweens (knocks, resizes, death). */
  setBodyScale(sx: number, sy: number): void {
    this.body.setScale(sx, sy);
  }

  /** Take an image added with addLiveArt off the foot again (and destroy it). */
  removeLiveArt(o: Phaser.GameObjects.Image): void {
    const i = this.liveImgs.indexOf(o);
    if (i >= 0) this.liveImgs.splice(i, 1);
    o.destroy();
  }

  /** Draw the foot with another texture of the same frame (its live art draws the rest). */
  setArtTexture(key: string): void {
    this.img.setTexture(key);
  }

  /** Grow or shrink the picture to the foot's size now (its state's sizeMul), over `ms`. */
  resize(mul: number, baseRel: number, ms: number): void {
    const rel = baseRel * mul;
    if (ms > 0) this.scene.tweens.add({ targets: this.root, scaleX: rel, scaleY: rel, duration: ms, ease: 'Back.Out' });
    else this.root.setScale(rel);
  }

  private auraFx: Phaser.FX.Glow | null = null;
  private auraTween: Phaser.Tweens.Tween | null = null;

  /** A white-gold glow and a sweeping shine for a shiny (sparkles are emitted by the scene). */
  shine(): void {
    this.fxHost()?.addGlow(0xfff6c0, 5, 0, false, 0.1, 14);
    this.fxHost()?.addShine(0.7, 0.35, 4);
  }

  /** A pulsing coloured outline that shows the boss's phase at a glance (null clears it). */
  setPhaseAura(color: number | null): void {
    this.auraTween?.remove();
    this.auraTween = null;
    if (this.auraFx) this.fxHost()?.remove(this.auraFx);
    this.auraFx = null;
    const host = this.fxHost();
    if (color === null || !host) return;
    this.auraFx = host.addGlow(color, 6, 0, false, 0.1, 14);
    this.auraTween = this.scene.tweens.add({ targets: this.auraFx, outerStrength: { from: 4, to: 10 }, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** A hit's flash is showing (it clears the tint when it ends). */
  get flashing(): boolean {
    return this.flashT > 0;
  }

  /** The tint it wears now (null: none), to put back after a passing one. */
  tintNow(): number | null {
    return this.img.isTinted ? this.img.tintTopLeft : null;
  }

  /** Turned to stone (Gorgon's Gaze, Gorgon's Last Look): its colours drained to grey (a colour matrix on WebGL;
   *  a tint alone can only darken skin to brown), so with a pale stone tint over it it reads as a statue.
   *  Each stone that holds it (by) keeps it grey until the last one lets go, so Gorgon's Gaze crumbling never
   *  un-greys a foot Gorgon's Last Look still holds; off with no `by` lets every one go. */
  private stoneFx: [Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite, Phaser.FX.Controller][] = [];
  private stoneBy = new Set<string>();
  stone(on: boolean, by?: string): void {
    if (on) this.stoneBy.add(by ?? 'stone');
    else if (by === undefined) this.stoneBy.clear();
    else this.stoneBy.delete(by);
    if (on && this.stoneFx.length > 0) return;
    if (!on && this.stoneBy.size > 0) return;
    for (const [o, fx] of this.stoneFx) if (o.active) o.preFX?.remove(fx);
    this.stoneFx = [];
    if (!on) return;
    for (const o of [this.img, this.leg, this.cuff, ...this.liveImgs]) {
      const fx = o?.preFX?.addColorMatrix();
      if (!o || !fx) continue;
      fx.grayscale(1);
      this.stoneFx.push([o, fx as unknown as Phaser.FX.Controller]);
    }
  }

  tint(color: number | null): void {
    for (const o of [this.img, this.leg, this.cuff, ...this.liveImgs]) {
      if (!o) continue;
      if (color === null) o.clearTint();
      else o.setTint(color);
    }
  }

  // ——— Drawn between steps ———
  // The world moves on fixed steps (60 a second) and a frame can fall between two of them: the foot's picture is then
  // drawn that far between where it was as the last step began and where it ended, so its motion stays smooth at any
  // frame rate. Its place on the table (x, y) is the state's, always; only the picture (the root and the shadow) is
  // moved, and it's put back before the next step, so gameplay never sees it. A picture something else has moved
  // (a death's yank, a puppet hold, a jump of more than a short way) is left alone.

  /** Where the last step began (NaN until the foot has stepped once). */
  private stepFrom = { x: NaN, y: NaN };
  /** The picture's offset from the state while it's drawn between steps. */
  private between: { x: number; y: number; ox: number; oy: number; sx: number; osx: number } | null = null;

  /** A step begins: the picture goes back to the state, and the state's place is kept to draw from. */
  beginStep(): void {
    this.endBetween();
    this.stepFrom.x = this.f.x;
    this.stepFrom.y = this.f.y;
  }

  /** Draw the picture `k` (0..1) of the way from where the last step began to where it ended. */
  drawBetween(k: number): void {
    this.endBetween();
    const f = this.f;
    if (!f.alive || !this.root.active || this.root.x !== f.x || this.root.y !== f.y) return;
    const dx = (this.stepFrom.x - f.x) * (1 - k);
    const dy = (this.stepFrom.y - f.y) * (1 - k);
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy) || Math.abs(dx) > 120 || Math.abs(dy) > 120) return;
    const osx = this.shadow.x;
    this.root.setPosition(f.x + dx, f.y + dy);
    this.shadow.x += dx;
    this.between = { x: this.root.x, y: this.root.y, ox: f.x, oy: f.y, sx: this.shadow.x, osx };
  }

  /** Put the picture back on the state (unless something else has moved it meanwhile). */
  endBetween(): void {
    const b = this.between;
    if (!b) return;
    this.between = null;
    // (each axis on its own: a tween of the picture's y alone leaves its x to be put back)
    if (this.root.active && this.root.x === b.x) this.root.x = b.ox;
    if (this.root.active && this.root.y === b.y) this.root.y = b.oy;
    if (this.shadow.active && this.shadow.x === b.sx) this.shadow.x = b.osx;
  }

  render(dt: number): void {
    const f = this.f;
    if (!f.alive) return;
    const lean = f.state === 'descend' ? Phaser.Math.Clamp(f.vy / 2400, -0.08, 0.08) : 0;
    const wob = f.state === 'hover' ? Math.sin(this.wobbleT * 5) * 0.03 : Math.sin(this.wobbleT * 9) * 0.008;
    this.root.setPosition(f.x, f.y);
    this.root.rotation += (wob + lean * (f.x > 960 ? -1 : 1) + this.leanExtra + this.leanFx - this.root.rotation) * Math.min(1, dt * 10);
    // telegraph shadow on the target pizza
    const t = f.target;
    if (t && !t.dead && (f.state === 'descend' || f.state === 'hover' || f.state === 'stomp')) {
      const prox = Phaser.Math.Clamp(1 - (f.stompY - f.y) / (f.stompY - HOVER_Y + 60), 0, 1);
      const w = this.meta.halfWidth * 2 * f.scale;
      this.shadow
        .setVisible(true)
        .setPosition(f.x, t.surfaceY + 6)
        .setScale(((0.45 + 0.55 * prox) * w) / 300, ((0.45 + 0.55 * prox) * w * 0.38) / 110)
        .setAlpha(0.18 + 0.55 * prox);
    } else {
      this.shadow.setAlpha(Math.max(0, this.shadow.alpha - dt * 3));
    }
    this.drawHp();
    f.guardFx?.update(dt);
  }

  private drawHp(): void {
    const f = this.f;
    const g = this.hpBar;
    g.clear();
    if (!f.hitOnce || f.isBossLike || f.hp <= 0) return;
    if (f.has(Trait.Invisible) && f.revealT <= 0 && f.state !== 'stomp') return;
    const w = 90;
    const y = -this.meta.footHeight * this.type.scale - 34;
    const fr = Phaser.Math.Clamp(f.hp / f.maxHp, 0, 1);
    g.fillStyle(0x2a1810, 0.85).fillRoundedRect(-w / 2 - 3, y - 3, w + 6, 14, 7);
    g.fillStyle(fr > 0.5 ? 0x7be04a : fr > 0.25 ? 0xffc42e : 0xff4d3d, 1).fillRoundedRect(-w / 2, y, Math.max(6, w * fr), 8, 4);
    if (f.armor > 0) {
      g.fillStyle(0xc7ccd4, 1).fillCircle(-w / 2 - 10, y + 4, 7);
      g.lineStyle(2, 0x2a1810, 1).strokeCircle(-w / 2 - 10, y + 4, 7);
    }
  }

  flash(color = 0xffffff, ms = 70): void {
    this.flashT = ms / 1000;
    this.img.setTintFill(color);
    this.leg.setTintFill(color);
    this.cuff?.setTintFill(color);
    // (not the additive light layers: filled, a glow or heat layer drawn at rest lights up as a solid shape of its
    // own, a second, rest-pose set of toes over the foot)
    for (const o of this.liveImgs) if (o.blendMode !== Phaser.BlendModes.ADD) o.setTintFill(color);
  }

  clearTint(): void {
    const f = this.f;
    const slowTint = f.slowT > 0 || f.frozen ? 0xa8dcff : f.burnT > 0 ? 0xffc0a0 : null;
    for (const o of [this.img, this.leg, this.cuff, ...this.liveImgs]) {
      if (!o) continue;
      o.clearTint();
      if (slowTint) o.setTint(slowTint);
    }
  }
}
