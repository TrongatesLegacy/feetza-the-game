// A pizza's shield count as a hologram: the number of stomps its shield still blocks, floating under the dome over the
// pizza's back edge (clear of its face, its label and its freshness bar), glowing in the shield's cyan, slightly
// see-through, with scanlines through it; it bobs gently and flickers now and then. When a hit takes a life it
// glitches (torn, its colours split, jittering) and counts down; the last one glitches and collapses into a line and
// is gone with the shield. Shown for every count, 1 included.
//
// Looks only: it reads the count it's given and runs on the pizza's update (cosmetic randomness from crand()).

import Phaser from 'phaser';
import { makeCanvas } from '../art/util';
import { crand } from '../systems/cosmeticRandom';

/** The digits are painted this tall (canvas px) and drawn down to the room under the dome. */
const FONT = 96;
const PAD = 22;

/** The texture of one count: the digits in cyan light, a dark edge so they read on any backdrop, scanlines cut out. */
function holoTex(scene: Phaser.Scene, n: number): string {
  const key = `shieldHolo_${n}`;
  if (scene.textures.exists(key)) return key;
  const text = String(n);
  const font = `${FONT}px "Lilita One", Fredoka, sans-serif`;
  const [m] = makeCanvas(4, 4);
  const mg = m.getContext('2d')!;
  mg.font = font;
  const tw = Math.ceil(mg.measureText(text).width);
  const w = tw + PAD * 2;
  const h = Math.round(FONT * 0.86) + PAD * 2;
  const [c, g] = makeCanvas(w, h);
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const x = w / 2;
  const y = h / 2 + FONT * 0.04;
  // the projector's halo round the digits
  g.save();
  g.shadowColor = 'rgba(60,230,255,0.9)';
  g.shadowBlur = 16;
  g.fillStyle = 'rgba(90,220,255,0.55)';
  g.fillText(text, x, y);
  g.restore();
  // a dark edge (so a bright backdrop never swallows it), then the light itself: white-hot at the top, the shield's
  // cyan below, a bright rim
  g.strokeStyle = 'rgba(4,34,56,0.85)';
  g.lineWidth = 9;
  g.strokeText(text, x, y);
  const gr = g.createLinearGradient(0, y - FONT * 0.42, 0, y + FONT * 0.42);
  gr.addColorStop(0, '#f2feff');
  gr.addColorStop(0.45, '#9af2ff');
  gr.addColorStop(1, '#36c8f0');
  g.fillStyle = gr;
  g.fillText(text, x, y);
  g.strokeStyle = 'rgba(214,252,255,0.9)';
  g.lineWidth = 2;
  g.strokeText(text, x, y);
  // scanlines: thin rows taken out of it all (the halo too)
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgba(0,0,0,0.42)';
  for (let yy = 1; yy < h; yy += 6) g.fillRect(0, yy, w, 2);
  scene.textures.addCanvas(key, c);
  return key;
}

export class ShieldHolo {
  private root: Phaser.GameObjects.Container;
  private glow: Phaser.GameObjects.Image;
  private main: Phaser.GameObjects.Image;
  /** The glitch's split colours and its torn band. */
  private ghosts: Phaser.GameObjects.Image[];
  private tear: Phaser.GameObjects.Image;
  /** The count it shows (a glitch swaps to a new one half way). */
  private want = 0;
  private glitchT = 0;
  /** Appearing (0…1) and collapsing away (0…1, after the last life's glitch). */
  private inT = 1;
  private outT = -1;
  private flickT = 0;
  private flickA = 1;
  private jx = 0;
  private jitterT = 0;
  private bob = crand() * 10;
  /** Where it floats (local to the pizza) and the digits' height. */
  private cy = 0;
  private h = 30;

  constructor(private scene: Phaser.Scene) {
    const add = scene.add;
    this.glow = add.image(0, 0, 'glow').setTint(0x40d8ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.main = add.image(0, 0, '__WHITE').setAlpha(0);
    this.ghosts = [0xff40e8, 0x40ffe8].map((t) => add.image(0, 0, '__WHITE').setTint(t).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    this.tear = add.image(0, 0, '__WHITE').setAlpha(0);
    this.root = add.container(0, 0, [this.glow, ...this.ghosts, this.main, this.tear]).setVisible(false);
  }

  /** The object to add to the pizza's container. */
  get obj(): Phaser.GameObjects.Container {
    return this.root;
  }

  /** Float at local y `cy`, the digits `h` px tall. */
  place(cy: number, h: number): void {
    this.cy = cy;
    this.h = h;
    this.layout();
  }

  /** The shield's lives (0: it's gone). */
  set(n: number, dead: boolean): void {
    if (dead) {
      this.want = 0;
      this.outT = -1;
      this.root.setVisible(false);
      return;
    }
    if (n === this.want) return;
    const was = this.want;
    this.want = n;
    if (n > 0 && (was === 0 || !this.root.visible)) {
      // switched on: it materialises
      this.inT = 0;
      this.outT = -1;
      this.glitchT = 0;
      this.setTex(n);
      this.root.setVisible(true);
      return;
    }
    if (n < was) {
      // a life lost: a glitch, swapping to the new count half way (the last one then collapses away)
      // (the last one, its dome already gone, glitches only briefly before it collapses)
      this.glitchT = n === 0 ? 0.15 : 0.42;
      return;
    }
    // more lives (a shield topped up): the new count at once, with a little pulse
    this.glitchT = 0;
    this.outT = -1;
    this.setTex(n);
    this.inT = 0.55;
  }

  private setTex(n: number): void {
    const key = holoTex(this.scene, n);
    for (const im of [this.main, this.tear, ...this.ghosts]) im.setTexture(key);
    this.layout();
  }

  private layout(): void {
    const fh = this.main.frame?.height ?? 1;
    // (the digits stand about 0.7 of the font size)
    this.root.setScale(this.h / (FONT * 0.7));
    this.glow.setScale((this.main.width * 1.1) / 256, (fh * 0.9) / 256);
  }

  update(dt: number): void {
    if (!this.root.visible) return;
    this.bob += dt;
    let alpha = 0.9;
    let sy = 1;
    let sx = 1;
    // materialising: it scans in from a line, flickering
    if (this.inT < 1) {
      this.inT = Math.min(1, this.inT + dt / 0.28);
      const u = this.inT;
      sy = Math.max(0.05, u ** 0.6);
      sx = 1 + (1 - u) * 0.25;
      alpha *= u < 1 && crand() < 0.35 ? 0.45 : 1;
    }
    // now and then a flicker (a brief dip, a hair's shift)
    this.flickT -= dt;
    if (this.flickT <= 0 && crand() < dt * 0.5) {
      this.flickT = 0.06 + crand() * 0.12;
      this.flickA = 0.35 + crand() * 0.35;
    }
    if (this.flickT > 0) alpha *= this.flickA + (crand() < 0.5 ? 0.15 : 0);
    // the glitch
    let gl = 0;
    if (this.glitchT > 0) {
      const before = this.glitchT;
      this.glitchT = Math.max(0, this.glitchT - dt);
      gl = Math.sin((this.glitchT / 0.42) * Math.PI);
      // (half way it shows the new count; the last life's goes nowhere: it collapses instead)
      if (before > 0.21 && this.glitchT <= 0.21 && this.want > 0) {
        this.setTex(this.want);
      }
      if (this.glitchT <= 0 && this.want === 0) this.outT = 0;
    }
    if (gl > 0) {
      this.jitterT -= dt;
      if (this.jitterT <= 0) {
        this.jitterT = 0.035;
        this.jx = (crand() - 0.5) * 22 * gl;
      }
      alpha *= crand() < 0.3 ? 0.55 : 1;
    } else this.jx *= Math.max(0, 1 - dt * 20);
    // the last life gone: it collapses into a bright line and goes
    if (this.outT >= 0) {
      this.outT += dt / 0.2;
      const u = Math.min(1, this.outT);
      sy = Math.max(0.03, 1 - u);
      sx = 1 + u * 0.4;
      alpha *= 1 - u * 0.6;
      if (u >= 1) {
        this.outT = -1;
        this.root.setVisible(false);
        return;
      }
    }
    const by = this.cy + Math.sin(this.bob * 2.1) * 3;
    this.root.setPosition(0, by);
    for (const im of [this.main, this.tear, ...this.ghosts]) im.setScale(sx, sy);
    this.glow.setAlpha(0.3 * alpha * (1 + gl * 0.5));
    this.main.setPosition(this.jx, 0).setAlpha(alpha);
    // the split colours either side while it glitches
    this.ghosts.forEach((im, i) => im.setPosition(this.jx + (i ? 1 : -1) * (6 + 10 * gl), (i ? 1 : -1) * 2 * gl).setAlpha(0.55 * gl));
    // a torn band, shifted sideways
    if (gl > 0.2 && crand() < 0.6) {
      const fh = this.main.frame.height;
      const fw = this.main.frame.width;
      const y0 = Math.floor(crand() * fh * 0.7);
      this.tear.setCrop(0, y0, fw, Math.max(6, fh * (0.08 + crand() * 0.16))).setPosition(this.jx + (crand() - 0.5) * 40 * gl, 0).setAlpha(alpha);
    } else this.tear.setAlpha(0);
  }

  destroy(): void {
    this.root.destroy();
  }
}
