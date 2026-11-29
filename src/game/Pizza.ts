// A pizza as the scene and the kits use it (docs/core-split-plan.md, stage 3): its state and rules (PizzaState,
// src/core/pizza.ts) with its picture (PizzaView, src/game/view/PizzaView.ts). `pizza.s` is the state (the pizza
// itself), `pizza.v` the picture; the picture's API is passed through here until the later stages stop using it.

import { clockOf } from '../core/clock';
import Phaser from 'phaser';
import { PizzaState, pizzaHooks as stateHooks } from '../core/pizza';
import type { PizzaType } from '../data/pizzaDefs';
import { PizzaView } from './view/PizzaView';

/** Told whenever slices grow back (heal, or a revive from dead), wherever it came from: hero goals count them. */
export const pizzaHooks = stateHooks as { healed?: (p: Pizza, n: number) => void; revived?: (p: Pizza, slices: number) => void };

export class Pizza extends PizzaState {
  readonly scene: Phaser.Scene;
  /** Its picture. */
  readonly v: PizzaView;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer | Phaser.GameObjects.Container, type: PizzaType, x: number, y: number, s: number, slices: number) {
    super(type, x, y, s, slices, () => clockOf(scene));
    this.scene = scene;
    this.v = new PizzaView(scene, layer, this);
    this.look = this.v;
    // (its scene torn down takes it off the table, as taking it away does)
    this.v.root.once(Phaser.GameObjects.Events.DESTROY, () => (this.removed = true));
    this.v.bringToLife();
  }

  /** Its state (the pizza itself: the rules never need the picture). */
  get s(): PizzaState {
    return this;
  }

  // ——— the picture, passed through ———

  get root(): Phaser.GameObjects.Container {
    return this.v.root;
  }
  rebuildLife(): void {
    this.v.rebuildLife();
  }
  get faceY(): number {
    return this.v.faceY;
  }
  get faceS(): number {
    return this.v.faceS;
  }
  setTop(top: HTMLCanvasElement | null): void {
    this.v.setTop(top);
  }
  perkFired(o: { quip?: boolean; text?: string } = {}): void {
    this.v.perkFired(o);
  }
  stoneFlash(ms = 650): void {
    this.v.stoneFlash(ms);
  }
  addOnPie(o: Phaser.GameObjects.GameObject): void {
    this.v.addOnPie(o);
  }
  /** Slide along the table to a new x (rolling pizzas). */
  rollTo(x: number, ms = 700): void {
    this.x = x;
    this.v.rollTo(x, ms);
  }
  layout(x: number, s: number, animate = true): void {
    this.x = x;
    this.scale = s;
    this.v.layout(x, animate);
  }
  redraw(): void {
    this.v.redraw();
  }
  refreshPerkLine(): void {
    this.v.refreshPerkLine();
  }
  /** Hide the perk caption (the menu screen doesn't need it). */
  hideLabel(): this {
    this.v.hideLabel();
    return this;
  }
  hurt(): void {
    this.v.hurt();
  }
  update(dt: number, threatX: number | null, threat: number): void {
    this.fear = threat;
    this.v.update(dt, threatX, threat);
  }
}
