// A foot as the scene and the kits use it (docs/core-split-plan.md, stage 3): its state and rules (FootState,
// src/core/foot.ts) with its picture (FootView, src/game/view/FootView.ts). `foot.s` is the state (the foot itself),
// `foot.v` the picture; the picture's API is passed through here until the later stages stop using it.

import { clockOf } from '../core/clock';
import type Phaser from 'phaser';
import { FootState, type FootHooksOf, type FootMode } from '../core/foot';
import type { FootType } from '../data/feet';
import { ensureFootArt, type FootMeta } from './assets';
import type { Pizza } from './Pizza';
import { crand } from '../systems/cosmeticRandom';
import { FootView } from './view/FootView';

export type { GuardSnap } from '../core/foot';
/** Where a foot is in its stomp (core/foot.ts FootMode). */
export type FootStateName = FootMode;

export type FootHooks = FootHooksOf<Foot, Pizza>;

/** Feet are drawn a touch larger than their texture so they read clearly against the busy backdrops. */
const FOOT_DISPLAY = 1.12;

export class Foot extends FootState {
  readonly scene: Phaser.Scene;
  /** The drawn foot's textures and metrics. */
  readonly meta: FootMeta;
  /** Its picture. */
  readonly v: FootView;
  declare target: Pizza | null;
  declare link: Foot | null;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, shadowLayer: Phaser.GameObjects.Container, type: FootType, x: number, opts: { hpMult: number; speedMult: number; elite: boolean; hooks: FootHooks }) {
    // (the picture's cosmetic draws come in the order they always have: its sway's phase, then its art)
    const wobble = crand() * 10;
    // drawn now if nothing warmed it first (src/game/assets.ts)
    const meta = ensureFootArt(scene, type.id)!;
    super(type, x, { ...opts, displayScale: FOOT_DISPLAY, shape: meta, clock: () => clockOf(scene) });
    this.scene = scene;
    this.meta = meta;
    this.v = new FootView(scene, layer, shadowLayer, this, meta, wobble);
    this.look = this.v;
    this.v.attachGuard();
  }

  /** Its state (the foot itself: the rules never need the picture). */
  get s(): FootState {
    return this;
  }

  // ——— the picture, passed through ———

  get root(): Phaser.GameObjects.Container {
    return this.v.root;
  }
  get shadow(): Phaser.GameObjects.Image {
    return this.v.shadow;
  }
  get liveHost(): { die(): void; destroy(): void } | null {
    return this.v.liveHost;
  }
  set liveHost(h: { die(): void; destroy(): void } | null) {
    this.v.liveHost = h;
  }
  get leanExtra(): number {
    return this.v.leanExtra;
  }
  set leanExtra(v: number) {
    this.v.leanExtra = v;
  }
  get leanFx(): number {
    return this.v.leanFx;
  }
  set leanFx(v: number) {
    this.v.leanFx = v;
  }
  get forceStill(): boolean {
    return this.v.forceStill;
  }
  set forceStill(v: boolean) {
    this.v.forceStill = v;
  }
  get legCropped(): boolean {
    return this.v.legCropped;
  }
  syncIcons(): void {
    this.v.syncIcons();
  }
  attachShield(): Phaser.GameObjects.Container {
    return this.v.attachShield();
  }
  trackLiveImage(o: Phaser.GameObjects.Image): void {
    this.v.trackLiveImage(o);
  }
  shieldBehind(on: boolean): void {
    this.v.shieldBehind(on);
  }
  cropLeg(top: number): void {
    this.v.cropLeg(top);
  }
  get legTopLocal(): number {
    return this.v.legTopLocal;
  }
  get visualAlpha(): number {
    return this.v.visualAlpha;
  }
  setVisualAlpha(a: number): void {
    this.v.setVisualAlpha(a);
  }
  addLiveArt(o: Phaser.GameObjects.GameObject, below: boolean, additive = false): void {
    this.v.addLiveArt(o, below, additive);
  }
  addLiveFx(o: Phaser.GameObjects.GameObject, below: boolean): void {
    this.v.addLiveFx(o, below);
  }
  enableRig(): void {
    this.v.enableRig();
  }
  styleWorld(dx: number, dy: number): [number, number] {
    return this.v.styleWorld(dx, dy);
  }
  setRigPose(swing: number, sx: number, sy: number): void {
    this.v.setRigPose(swing, sx, sy);
  }
  artPieces(): (Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite)[] {
    return this.v.artPieces();
  }
  setBodyScale(sx: number, sy: number): void {
    this.v.setBodyScale(sx, sy);
  }
  removeLiveArt(o: Phaser.GameObjects.Image): void {
    this.v.removeLiveArt(o);
  }
  setArtTexture(key: string): void {
    this.v.setArtTexture(key);
  }
  /** Resize the whole foot (art and hit area) to `mul` of its normal size. */
  setSize(mul: number, ms = 250): void {
    this.sizeMul = mul;
    this.drawSize(ms);
  }
  /** The picture follows the state's size (sizeMul) over ms. */
  drawSize(ms = 250): void {
    this.v.resize(this.sizeMul, this.baseScale / this.type.scale, ms);
  }
  /** Turn this foot shiny: a white-gold glow and a sweeping shine (sparkles are emitted by the scene). */
  makeShiny(): void {
    this.shiny = true;
    this.v.shine();
  }
  setPhaseAura(color: number | null): void {
    this.v.setPhaseAura(color);
  }
  get flashing(): boolean {
    return this.v.flashing;
  }
  tintNow(): number | null {
    return this.v.tintNow();
  }
  tint(color: number | null): void {
    this.v.tint(color);
  }
  /** Its picture drained to stone grey (or back). */
  stone(on: boolean, by?: string): void {
    this.v.stone(on, by);
  }
  flash(color = 0xffffff, ms = 70): void {
    this.v.flash(color, ms);
  }
  clearTint(): void {
    this.v.clearTint();
  }
  beginStep(): void {
    this.v.beginStep();
  }
  drawBetween(k: number): void {
    this.v.drawBetween(k);
  }
  endBetween(): void {
    this.v.endBetween();
  }
  render(dt: number): void {
    this.v.render(dt);
  }
}
