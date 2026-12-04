// The hero kit's and the heroes' looks and sounds: the choreography of the rules in
// src/core/heroKit.ts and src/core/heroMoves.ts, kept in their own view file. It draws what the rules tell it, from
// their plain state objects, and decides nothing: cosmetic randomness is crand(), and its timing is Phaser's (a look's
// tweens and timers) or the rules' own frame and clock, through the moments they tell.
//
// - HeroKitView: the kit's shared moments (shouts, flashes, beams, lightning strikes, quips, the camera), the
//   transformations' countdown bar under the meter, the peel's size and the overlays (darkness with a soft spotlight
//   following the peel, tints, scanlines, rain).
// - HeroMovesView: each hero's move and passive, drawn as it always was.

import Phaser from 'phaser';
import { H, TABLE_Y, W } from '../config';
import { UPGRADE_BY_ID } from '../content/toppingData';
import type { FootState } from '../core/foot';
import type { HeroKitLook, Overlay, Transform } from '../core/heroKit';
import { PASSIVE_N } from '../data/moveNums';
import type { Construct, Flier, Gear, HeatVision, Held, HeroMovesLook, Portal, Roots, Spell, Stare, Timed } from '../core/heroMoves';
import type { PizzaState } from '../core/pizza';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { save } from '../systems/save';
import type { Fx } from './Fx';
import { footPic } from './view/pictures';
import '../ui/heroes.css';

export const FONT = '"Lilita One", "Fredoka", system-ui, sans-serif';
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
const ADD = Phaser.BlendModes.ADD;

const GOLD = 0xffd23f;
const CYAN = 0x5fd8ff;
const PURPLE = 0xa77dff;
const PINK = 0xff7ad9;

/** The scene, as the hero kit's view sees it. */
export interface HeroViewHost {
  scene: Phaser.Scene;
  fx: Fx;
  layers: { under: Phaser.GameObjects.Container; pizzas: Phaser.GameObjects.Container; feet: Phaser.GameObjects.Container; fx: Phaser.GameObjects.Container; cursor: Phaser.GameObjects.Container };
  peel: () => Phaser.GameObjects.Image;
  /** Where the peel is (its state). */
  peelPos: () => { x: number; y: number };
  /** The peel's normal display scale (before any hero size change). */
  peelScale: () => number;
  toast: (img: string | null, title: string, text: string) => void;
  /** Where the tips counter is on screen. */
  coinPos: () => { x: number; y: number };
  quip: (x: number, y: number, msg: string, color?: string, size?: number) => void;
  shake: (ms: number, k: number) => void;
  flash: (ms: number, r: number, g: number, b: number) => void;
  rumble: (k: number, ms: number) => void;
}

/** An overlay's picture. */
interface OverlayPic {
  objs: (Phaser.GameObjects.GameObject & { setAlpha(a: number): unknown; alpha: number })[];
  rt: Phaser.GameObjects.RenderTexture | null;
  spot: Phaser.GameObjects.Image | null;
  drops: { x: number; y: number; v: number }[];
  g: Phaser.GameObjects.Graphics | null;
}

type HeroPlayer = (e: { readonly beat: string }, v: HeroKitView) => void;
/** The act hero moves' choreography (src/game/view/acts/), by the moves' name. */
const HERO_CHOREO: Record<string, Record<string, HeroPlayer>> = {};

/** Add an act's hero moves' choreography (each view file registers its own as it loads). */
export function heroChoreo<B extends { readonly beat: string }>(name: string, c: { [K in B['beat']]: (e: Extract<B, { beat: K }>, v: HeroKitView) => void }): void {
  HERO_CHOREO[name] = c as unknown as Record<string, HeroPlayer>;
}

/** The kit's own view: the shared moments, the bar, the peel's size and the overlays. The heroes' and gods' views
 *  draw with its helpers (an image on the fx layer, a beam, a strike). */
export class HeroKitView implements HeroKitLook {
  readonly host: HeroViewHost;
  private bar: HTMLElement | null = null;
  private barFill: HTMLElement | null = null;
  private pics = new Map<Overlay, OverlayPic>();

  constructor(host: HeroViewHost) {
    this.host = host;
  }

  get sc(): Phaser.Scene {
    return this.host.scene;
  }

  get fx(): Fx {
    return this.host.fx;
  }

  get layers(): HeroViewHost['layers'] {
    return this.host.layers;
  }

  peel(): Phaser.GameObjects.Image {
    return this.host.peel();
  }

  peelPos(): { x: number; y: number } {
    return this.host.peelPos();
  }

  get reducedMotion(): boolean {
    return save.settings.reducedMotion;
  }

  // ——— transformations ———
  transformStart(r: Transform): void {
    if (r.shout) this.shout(r.shout, r.color);
    if (r.sfx) audio.sfx(r.sfx, { volume: 1 });
    this.showBar(r.label, r.color);
  }

  transformStep(r: Transform): void {
    if (this.barFill) this.barFill.style.width = `${Math.max(0, (r.left / r.sec) * 100)}%`;
    // the last 3 seconds flicker
    if (this.bar) this.bar.classList.toggle('ending', r.left < 3);
  }

  transformEnd(r: Transform, quiet: boolean): void {
    this.hideBar();
    if (!quiet) {
      const p = this.host.peelPos();
      this.host.fx.puff(p.x, p.y, 10);
      audio.sfx(r.endSfx ?? 'sfx_hero_end', { volume: 0.7 });
    }
  }

  peelSize(size: number, ms: number): void {
    const peel = this.host.peel();
    this.sc.tweens.killTweensOf(peel);
    this.sc.tweens.add({ targets: peel, scale: this.host.peelScale() * size, duration: ms, ease: 'Back.Out' });
  }

  private showBar(label: string, color: number): void {
    const hud = document.querySelector('.hud');
    if (!hud) return;
    this.bar?.remove();
    const fill = document.createElement('i');
    const b = document.createElement('div');
    b.className = 'hero-bar';
    b.style.setProperty('--c', hex(color));
    const t = document.createElement('span');
    t.textContent = label;
    b.append(fill, t);
    hud.append(b);
    this.bar = b;
    this.barFill = fill;
  }

  private hideBar(): void {
    const b = this.bar;
    this.bar = null;
    this.barFill = null;
    if (!b) return;
    b.classList.add('out');
    window.setTimeout(() => b.remove(), 400);
  }

  // ——— overlays ———
  overlayOn(o: Overlay): void {
    const spec = o.spec;
    const sc = this.sc;
    const L = this.layers;
    const pic: OverlayPic = { objs: [], rt: null, spot: null, drops: [], g: null };
    let obj: OverlayPic['objs'][number];
    if (spec.kind === 'tint') {
      const r = sc.add.rectangle(W / 2, H / 2, W, H, spec.color);
      if (spec.blend === 'multiply') r.setBlendMode(Phaser.BlendModes.MULTIPLY);
      else if (spec.blend === 'add') r.setBlendMode(Phaser.BlendModes.ADD);
      if (spec.below === 'feet') sc.children.moveBelow(r as unknown as Phaser.GameObjects.GameObject, L.feet);
      else sc.children.moveBelow(r as unknown as Phaser.GameObjects.GameObject, L.fx);
      obj = r;
    } else if (spec.kind === 'dark') {
      const rt = sc.add.renderTexture(0, 0, W, H).setOrigin(0, 0);
      sc.children.moveBelow(rt as unknown as Phaser.GameObjects.GameObject, L.fx);
      pic.rt = rt;
      pic.spot = sc.make.image({ key: 'glow', add: false });
      obj = rt;
    } else if (spec.kind === 'scanlines') {
      const g = sc.add.graphics();
      for (let y = 0; y < H; y += 6) {
        g.fillStyle(0x000000, 0.22);
        g.fillRect(0, y, W, 2);
      }
      g.fillStyle(spec.color, 0.12);
      g.fillRect(0, 0, W, H);
      sc.children.moveBelow(g as unknown as Phaser.GameObjects.GameObject, L.cursor);
      obj = g;
    } else {
      const g = sc.add.graphics();
      sc.children.moveBelow(g as unknown as Phaser.GameObjects.GameObject, L.fx);
      pic.g = g;
      for (let i = 0; i < 90; i++) pic.drops.push({ x: crand() * (W + 300), y: crand() * H, v: 1400 + crand() * 700 });
      obj = g;
    }
    pic.objs.push(obj);
    obj.setAlpha(0);
    sc.tweens.add({ targets: obj, alpha: spec.kind === 'dark' || spec.kind === 'rain' ? 1 : spec.alpha, duration: o.fadeIn });
    this.pics.set(o, pic);
  }

  overlayStep(o: Overlay, dt: number): void {
    const pic = this.pics.get(o);
    if (!pic) return;
    const spec = o.spec;
    if (pic.rt && pic.spot && spec.kind === 'dark') {
      const p = this.host.peelPos();
      pic.rt.clear();
      pic.rt.fill(spec.color ?? 0x05060f, spec.alpha);
      const s = (spec.spot * 2) / Math.max(1, pic.spot.width);
      pic.spot.setScale(s);
      pic.rt.erase(pic.spot, p.x, p.y);
      pic.spot.setScale(s * 0.6);
      pic.rt.erase(pic.spot, p.x, p.y);
    }
    if (pic.g && spec.kind === 'rain') {
      const g = pic.g;
      g.clear();
      g.lineStyle(2, spec.color ?? 0xbfd8ff, spec.alpha);
      for (const d of pic.drops) {
        d.y += d.v * dt;
        d.x -= d.v * 0.25 * dt;
        if (d.y > H) {
          d.y = -40;
          d.x = crand() * (W + 300);
        }
        g.lineBetween(d.x, d.y, d.x - 10, d.y + 40);
      }
    }
  }

  overlayOff(o: Overlay, ms: number): void {
    const pic = this.pics.get(o);
    if (!pic) return;
    this.pics.delete(o);
    for (const obj of pic.objs) this.sc.tweens.add({ targets: obj, alpha: 0, duration: ms, onComplete: () => obj.destroy() });
    pic.spot?.destroy();
  }

  overlayKill(o: Overlay): void {
    const pic = this.pics.get(o);
    if (!pic) return;
    this.pics.delete(o);
    for (const obj of pic.objs) obj.destroy();
    pic.spot?.destroy();
  }

  // ——— moments ———
  /** A huge shout slammed onto the screen. */
  shout(text: string, color: number, size = 120): void {
    const t = this.sc.add
      .text(W / 2, 400, text, { fontFamily: FONT, fontSize: `${size}px`, color: hex(color), stroke: '#2a1810', strokeThickness: 18 })
      .setOrigin(0.5)
      .setScale(2.4)
      .setAlpha(0)
      .setAngle(-4);
    this.layers.fx.add(t);
    this.sc.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: t, alpha: 0, y: 340, delay: 1100, duration: 380, onComplete: () => t.destroy() });
    this.host.shake(260, 0.008);
    this.host.rumble(0.6, 220);
  }

  flash(color: number, ms = 180): void {
    this.host.flash(ms, (color >> 16) & 255, (color >> 8) & 255, color & 255);
  }

  /** An image on the fx layer (props drawn in src/content/props/heroes.ts). */
  img(key: string, x: number, y: number, scale = 1): Phaser.GameObjects.Image {
    const i = this.sc.add.image(x, y, this.sc.textures.exists(key) ? key : 'soft').setScale(scale);
    this.layers.fx.add(i);
    return i;
  }

  /** A glowing line from a to b that fades (beams, chains, arcs). */
  beam(x0: number, y0: number, x1: number, y1: number, color: number, width = 18, ms = 260): void {
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.layers.fx.add(g);
    for (const [w, c, a] of [[width * 2, color, 0.3], [width, color, 0.75], [width * 0.35, 0xffffff, 1]] as const) {
      g.lineStyle(w, c, a);
      g.lineBetween(x0, y0, x1, y1);
    }
    this.sc.tweens.add({ targets: g, alpha: 0, duration: ms, ease: 'Quad.In', onComplete: () => g.destroy() });
  }

  /** A lightning bolt from the sky onto a point. */
  strike(x: number, y: number, color = 0xd8f0ff): void {
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.layers.fx.add(g);
    const pts: [number, number][] = [[x + (crand() - 0.5) * 120, -20]];
    const n = 7;
    for (let i = 1; i < n; i++) pts.push([x + (crand() - 0.5) * 70, (y * i) / n]);
    pts.push([x, y]);
    for (const [w, c, a] of [[22, color, 0.3], [9, color, 0.85], [3, 0xffffff, 1]] as const) {
      g.lineStyle(w, c, a);
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (const [px, py] of pts.slice(1)) g.lineTo(px, py);
      g.strokePath();
    }
    this.sc.tweens.add({ targets: g, alpha: 0, duration: 240, onComplete: () => g.destroy() });
    this.host.fx.ring(x, y, color, 0.6, 0.6);
  }

  quip(x: number, y: number, msg: string, color?: string, size?: number): void {
    this.host.quip(x, y, msg, color, size);
  }

  shake(ms: number, k: number): void {
    this.host.shake(ms, k);
  }

  rumble(k: number, ms: number): void {
    this.host.rumble(k, ms);
  }

  sfx(key: string, volume = 1): void {
    audio.sfx(`sfx_hero_${key}`, { volume, throttle: 60 });
  }

  toast(title: string, text: string): void {
    this.host.toast(null, title, text);
  }

  frozen(f: FootState): void {
    this.host.fx.frost(f.cx, f.cy);
  }

  resized(f: FootState, ms: number): void {
    footPic(f).drawSize(ms);
  }

  clear(_now: boolean): void {
    this.bar?.remove();
    this.bar = null;
  }

  act(name: string, e: { readonly beat: string }): void {
    const p = HERO_CHOREO[name]?.[e.beat];
    if (p) p(e, this);
    else console.error(`[heroes] no choreography for ${name}'s ${e.beat}`);
  }
}

/** A graphic that follows the peel while a transformation runs. */
function onPeel(v: HeroKitView, draw: (g: Phaser.GameObjects.Graphics, t: number) => void): { g: Phaser.GameObjects.Graphics; tick: (t: number) => void; kill: () => void } {
  const g = v.sc.add.graphics();
  v.layers.cursor.add(g);
  return {
    g,
    tick: (t) => {
      const p = v.peelPos();
      const peel = v.peel();
      g.setPosition(p.x, p.y).setRotation(peel.rotation).setScale(peel.scale / 0.62);
      g.clear();
      draw(g, t);
    },
    kill: () => g.destroy(),
  };
}

/** The gear that follows the peel: Iron Pan's plates, Wolverpeel's claws, the scarab's shell. */
const GEAR: Record<Gear['kind'], (g: Phaser.GameObjects.Graphics, t: number) => void> = {
  plates: (g) => {
    // red and gold plates over the head, and a glowing core
    g.lineStyle(5, 0x2a1810, 1);
    g.fillStyle(0xb81d24, 1);
    g.fillRoundedRect(-62, -70, 124, 60, 16);
    g.strokeRoundedRect(-62, -70, 124, 60, 16);
    g.fillStyle(0xe8b23a, 1);
    g.fillRoundedRect(-36, -58, 72, 40, 10);
    g.strokeRoundedRect(-36, -58, 72, 40, 10);
    g.fillStyle(0xd8f6ff, 1);
    g.fillRect(-26, -44, 18, 6);
    g.fillRect(8, -44, 18, 6);
    g.fillStyle(0x9ff0ff, 0.9);
    g.fillCircle(0, 30, 12);
    g.strokeCircle(0, 30, 12);
  },
  claws: (g, t) => {
    const pop = Math.min(1, t * 6);
    for (const dx of [-20, 0, 20]) {
      g.fillStyle(0xd8dde4, 1);
      g.lineStyle(4, 0x2a1810, 1);
      g.beginPath();
      g.moveTo(dx - 5, -70);
      g.lineTo(dx, -70 - 70 * pop);
      g.lineTo(dx + 5, -70);
      g.closePath();
      g.fillPath();
      g.strokePath();
    }
  },
  shell: (g, t) => {
    const pop = Math.min(1, t * 5);
    g.lineStyle(5, 0x2a1810, 1);
    for (const s of [-1, 1]) {
      g.fillStyle(0x2a5ad8, 1);
      g.beginPath();
      g.arc(0, -10, 96 * pop, s > 0 ? -1.4 : Math.PI + 1.4 - 1.6, s > 0 ? 0.2 : Math.PI + 1.4, false);
      g.lineTo(0, -10);
      g.closePath();
      g.fillPath();
      g.strokePath();
    }
    g.fillStyle(0x9ff0ff, 0.9);
    g.fillCircle(0, -70 * pop, 10);
  },
};

/** Draw a quadratic curve a → b bowing through `mid` (Stretch, Mr Elastic Cheese, I Am Crust's roots). */
function curve(g: Phaser.GameObjects.Graphics, x0: number, y0: number, mx: number, my: number, x1: number, y1: number, points: number): void {
  new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(x0, y0), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(x1, y1)).draw(g, points);
}

/** The heroes' moves and passives, drawn. Pictures that last are kept by the state object the rules hand over. */
export class HeroMovesView implements HeroMovesLook {
  private v: HeroKitView;
  /** Each running move's pictures, by its state. */
  private held = new Map<object, Record<string, unknown>>();
  private senseG: Phaser.GameObjects.Graphics | null = null;

  constructor(v: HeroKitView) {
    this.v = v;
  }

  private get sc(): Phaser.Scene {
    return this.v.sc;
  }

  private get fx(): Fx {
    return this.v.fx;
  }

  private keep<T extends Record<string, unknown>>(s: object, pics: T): T {
    this.held.set(s, pics);
    return pics;
  }

  private got<T>(s: object): T | undefined {
    return this.held.get(s) as T | undefined;
  }

  private drop<T>(s: object): T | undefined {
    const p = this.held.get(s) as T | undefined;
    this.held.delete(s);
    return p;
  }

  private sfx(key: string, volume = 1): void {
    this.v.sfx(key, volume);
  }

  // ——— Superpeel ———
  heatVision(s: HeatVision): void {
    this.sfx('heatvision');
    // the eyes glow first: anticipation
    const eyes = [-1, 1].map((side) => {
      const p = this.v.peelPos();
      const e = this.v.img('glow', p.x + side * 14, p.y - 12, 0.05).setTint(0xff3a2a).setBlendMode(ADD);
      this.sc.tweens.add({ targets: e, scale: 0.5, duration: 450, ease: 'Quad.In' });
      return e;
    });
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(g);
    this.keep(s, { eyes, g });
  }

  heatVisionStep(s: HeatVision): void {
    const pics = this.got<{ eyes: Phaser.GameObjects.Image[]; g: Phaser.GameObjects.Graphics }>(s);
    if (!pics) return;
    const p = this.v.peelPos();
    const peel = this.v.peel();
    pics.eyes.forEach((e, i) => e.setPosition(p.x + (i ? 14 : -14) + Math.sin(peel.rotation) * 6, p.y - 12));
    const g = pics.g;
    g.clear();
    if (!s.beams.length) return;
    for (const b of s.beams) {
      for (const [w, c, a] of [[40, 0xff2a1a, 0.25], [18, 0xff4a2a, 0.75], [6, 0xfff0e0, 1]] as const) {
        g.lineStyle(w, c, a);
        g.lineBetween(b.ex, b.ey, b.fx, b.fy);
      }
    }
    if (crand() < 0.3) this.v.shake(60, 0.003);
  }

  heatVisionScorch(x: number, y: number): void {
    if (crand() < 0.6) this.fx.burn(x, y);
  }

  heatVisionHit(f: FootState): void {
    this.fx.burn(f.cx, f.cy);
    this.fx.explosion(f.cx, f.cy, 90);
  }

  heatVisionEnd(s: HeatVision): void {
    const pics = this.drop<{ eyes: Phaser.GameObjects.Image[]; g: Phaser.GameObjects.Graphics }>(s);
    if (!pics) return;
    pics.g.destroy();
    pics.eyes.forEach((e) => e.destroy());
  }

  // ——— Batpeel ———
  lightsOut(): void {
    this.v.quip(W / 2, 300, 'LIGHTS OUT', '#ffd23f', 64);
  }

  wingBlast(f: FootState): void {
    this.fx.explosion(f.cx, f.cy, 140);
    audio.sfx('sfx_explosion', { volume: 0.4, throttle: 90 });
  }

  // ——— Wonder Wedge ———
  weakSpot(s: Held): void {
    const t = s.f;
    this.v.quip(t.x, t.cy - 140, 'WEAK SPOT!', '#ffd23f', 40);
    // the weak spot glows for 6 s
    const ring = this.v.img('glow', t.cx, t.cy, 0.5).setTint(GOLD).setBlendMode(ADD).setAlpha(0.8);
    this.keep(s, { ring });
  }

  weakSpotStep(s: Held): void {
    const ring = this.got<{ ring: Phaser.GameObjects.Image }>(s)?.ring;
    if (!ring) return;
    ring.setPosition(s.f.cx, s.f.cy).setScale(0.45 + Math.sin(s.t * 8) * 0.08);
    if (!s.f.alive) ring.setVisible(false);
  }

  weakSpotEnd(s: Held): void {
    this.drop<{ ring: Phaser.GameObjects.Image }>(s)?.ring.destroy();
  }

  // ——— The Flashfoot ———
  speedForce(s: Spell): void {
    this.keep(s, { last: { ...this.v.peelPos() } });
  }

  speedForceOff(s: Spell): void {
    this.drop(s);
  }

  speedForceStep(s: Spell): void {
    const pics = this.got<{ last: { x: number; y: number } }>(s);
    if (!pics) return;
    const p = this.v.peelPos();
    if (Math.hypot(p.x - pics.last.x, p.y - pics.last.y) > 30) {
      this.fx.lightning(pics.last.x, pics.last.y, p.x, p.y);
      pics.last = { ...p };
    }
  }

  // ——— Aqua-Toe ———
  callDeep(s: Timed): void {
    const fins = [0, 1, 2].map((i) => {
      const img = this.sc.add.image(-200, TABLE_Y + 6, this.sc.textures.exists('h_fin') ? 'h_fin' : 'soft').setScale(0.9);
      this.v.layers.under.add(img);
      return { img, ph: i * 2.1 };
    });
    const water = this.sc.add.graphics();
    this.v.layers.under.add(water);
    this.keep(s, { fins, water });
  }

  callDeepStep(s: Timed): void {
    const pics = this.got<{ fins: { img: Phaser.GameObjects.Image; ph: number }[]; water: Phaser.GameObjects.Graphics }>(s);
    if (!pics) return;
    const t = s.t;
    const water = pics.water;
    water.clear();
    water.fillStyle(0x3fb6e0, 0.28 * Math.min(1, t * 2, (10 - t) * 2));
    for (let x = 0; x < W; x += 40) water.fillRect(x, TABLE_Y - 10 + Math.sin(t * 3 + x * 0.02) * 6, 40, 40);
    for (const fin of pics.fins) {
      const x = W / 2 + Math.sin(t * 0.9 + fin.ph) * (W * 0.48);
      fin.img.setPosition(x, TABLE_Y + 4 + Math.sin(t * 5 + fin.ph) * 4).setFlipX(Math.cos(t * 0.9 + fin.ph) < 0);
    }
  }

  bite(f: FootState): void {
    const jaw = this.v.img('h_jaws', f.cx, f.y + 30, 0.3);
    this.sc.tweens.add({ targets: jaw, y: f.y - 20, scale: 0.9, duration: 140, yoyo: true, onComplete: () => jaw.destroy() });
    this.fx.propBurst(f.cx, f.y, CYAN, 1);
    this.sfx('bite', 0.8);
  }

  callDeepEnd(s: Timed): void {
    const pics = this.drop<{ fins: { img: Phaser.GameObjects.Image }[]; water: Phaser.GameObjects.Graphics }>(s);
    if (!pics) return;
    pics.fins.forEach((f) => f.img.destroy());
    pics.water.destroy();
  }

  // ——— Green Lampshade ———
  construct(s: Construct): void {
    const big = this.sc.add.image(W / 2, 520, 'peel').setOrigin(0.5, 100 / 360).setScale(0).setTintFill(0x7dff9a).setAlpha(0.7).setBlendMode(ADD).setAngle(-90);
    this.v.layers.fx.add(big);
    this.sc.tweens.add({ targets: big, scale: 3.4, duration: 450, ease: 'Back.Out' });
    this.keep(s, { big });
  }

  constructPass(): void {
    this.sfx('sweep', 0.8);
  }

  constructStep(s: Construct): void {
    const big = this.got<{ big: Phaser.GameObjects.Image }>(s)?.big;
    big?.setPosition(s.x, 560).setAngle(s.ltr ? -80 + s.u * 20 : -100 - s.u * 20).setFlipY(!s.ltr);
  }

  constructHit(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy, 0x7dff9a, 1.2);
  }

  constructEnd(s: Construct): void {
    const big = this.drop<{ big: Phaser.GameObjects.Image }>(s)?.big;
    if (big) this.sc.tweens.add({ targets: big, alpha: 0, scale: 4, duration: 250, onComplete: () => big.destroy() });
  }

  // ——— Spider-Pan ———
  web(s: Timed): void {
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    const anchors = Array.from({ length: 9 }, (_, i) => ({ x: (i / 8) * W, y: 180 + (i % 2) * 90 }));
    this.keep(s, { g, anchors });
  }

  webStep(s: Timed): void {
    const pics = this.got<{ g: Phaser.GameObjects.Graphics; anchors: { x: number; y: number }[] }>(s);
    if (!pics) return;
    const { g, anchors } = pics;
    const t = s.t;
    g.clear();
    const a = Math.min(1, t * 3, (10 - t) * 2);
    g.lineStyle(3, 0xf4f8ff, 0.75 * a);
    for (let i = 0; i < anchors.length - 1; i++) {
      const p = anchors[i];
      const q = anchors[i + 1];
      g.lineBetween(p.x, p.y, q.x, q.y);
      g.lineBetween(p.x, 0, p.x, p.y);
      g.lineBetween(p.x, p.y, (p.x + q.x) / 2, 0);
    }
    g.lineStyle(2, 0xf4f8ff, 0.45 * a);
    for (let k2 = 1; k2 <= 3; k2++) {
      g.beginPath();
      anchors.forEach((p, i) => (i ? g.lineTo(p.x, p.y - k2 * 40) : g.moveTo(p.x, p.y - k2 * 40)));
      g.strokePath();
    }
  }

  stuck(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy, 0xf4f8ff, 1);
    this.v.quip(f.x, f.cy - 110, 'STUCK!', '#f4f8ff', 32);
    this.sfx('web', 0.6);
  }

  webEnd(s: Timed): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  // ——— gear on the peel ———
  gear(s: Gear): void {
    this.keep(s, { pic: onPeel(this.v, GEAR[s.kind]) });
  }

  gearStep(s: Gear): void {
    this.got<{ pic: ReturnType<typeof onPeel> }>(s)?.pic.tick(s.t);
  }

  gearOff(s: Gear): void {
    this.drop<{ pic: ReturnType<typeof onPeel> }>(s)?.pic.kill();
  }

  // ——— Iron Pan ———
  repulsor(x: number, y: number, f: FootState): void {
    this.v.beam(x, y, f.cx, f.cy, 0x9ff0ff, 12, 180);
    this.sfx('repulsor', 0.55);
  }

  unibeam(x: number): void {
    // the Unibeam: straight down the centre lane
    this.sfx('unibeam');
    this.v.beam(x, -40, x, TABLE_Y, 0xd8f6ff, 120, 500);
    this.v.shake(400, 0.01);
  }

  // ——— Captain Pizzeria ———
  shieldBounce(): void {
    this.sfx('shield');
  }

  // ——— Black Window ———
  ledger(): void {
    this.sfx('ledger');
  }

  ledgerMark(f: FootState): void {
    footPic(f).flash(0xff2a2a, 200);
    this.v.quip(f.x, f.cy - 120, 'MARKED', '#ff4a3a', 30);
    this.fx.ring(f.cx, f.cy, 0xff2a2a, 0.7, 0.9);
  }

  // ——— Hawk-Eye-Talian ———
  quiver(): void {
    this.sfx('quiver');
  }

  trick(f: FootState, label: string): void {
    this.v.quip(f.x, f.cy - 150, label, '#c9a8ff', 30);
  }

  magnetZap(f: FootState, o: FootState): void {
    this.fx.lightning(f.cx, f.cy, o.cx, o.cy);
  }

  // ——— Wolverpeel ———
  slash(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy, 0xc8102e, 0.6);
    this.sfx('slash', 0.5);
  }

  bleeding(feet: readonly FootState[], dt: number): void {
    for (const f of feet) if (f.brain.bleed && crand() < dt * 6) this.fx.propBurst(f.cx, f.cy + 20, 0xc8102e, 0.3);
  }

  // ——— Stormy Weather ———
  storm(): void {
    this.sfx('storm');
  }

  thunder(): void {
    this.v.flash(0xd8f0ff, 90);
    audio.sfx('sfx_zap', { volume: 0.8 });
    this.sfx('thunder', 0.7);
  }

  // ——— Cyclopizza ———
  optic(s: Timed): void {
    this.sfx('optic');
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(g);
    this.keep(s, { g });
  }

  opticStep(s: Timed): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (!g) return;
    const p = this.v.peelPos();
    g.clear();
    const w = 70 + Math.sin(s.t * 30) * 6;
    for (const [ww, c, a] of [[w * 1.6, 0xff2a2a, 0.22], [w, 0xff3a2a, 0.65], [w * 0.3, 0xfff0e0, 1]] as const) {
      g.fillStyle(c, a);
      g.fillRect(p.x - ww / 2, -20, ww, p.y - 10);
    }
  }

  opticScorch(f: FootState): void {
    if (crand() < 0.5) this.fx.burn(f.cx, f.cy);
  }

  opticEnd(s: Timed): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  // ——— Black Pan-ther ———
  kinetic(x: number): void {
    this.sfx('kinetic');
    const p = this.v.peelPos();
    for (let i = 0; i < 3; i++) this.sc.time.delayedCall(i * 90, () => this.fx.ring(p.x, p.y, PURPLE, 2.6 + i, 0.8));
    this.v.flash(0xa77dff, 160);
    this.v.shake(380, 0.012);
    this.v.quip(W / 2, 380, `KINETIC RELEASE ×${x.toFixed(1)}`, '#c9a8ff', 56);
  }

  // ——— Doctor Strangeloaf ———
  rewind(s: Timed): void {
    // a clock face spinning backwards
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    this.keep(s, { g });
  }

  rewindStep(s: Timed): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (!g) return;
    const t = s.t;
    g.clear();
    g.lineStyle(10, 0x7dff9a, 0.7 * (1 - t / 0.9));
    g.strokeCircle(W / 2, H / 2, 260 + t * 80);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - t * 9;
      g.lineBetween(W / 2 + Math.cos(a) * 220, H / 2 + Math.sin(a) * 220, W / 2 + Math.cos(a) * 250, H / 2 + Math.sin(a) * 250);
    }
    const a = -t * 14;
    g.lineBetween(W / 2, H / 2, W / 2 + Math.cos(a) * 180, H / 2 + Math.sin(a) * 180);
  }

  rewindEnd(s: Timed): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  restored(p: PizzaState, back: number): void {
    this.v.quip(p.x, p.surfaceY - 150, `+${back} RESTORED`, '#7dff9a', 36);
  }

  // ——— Scarlet Pitch ———
  hex(): void {
    this.sfx('hex');
    this.v.flash(0xff4a8a, 160);
  }

  hexed(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy, PINK, 1);
  }

  hexLabel(f: FootState, label: string): void {
    this.v.quip(f.x, f.cy - 120, label, '#ff9ad5', 26);
  }

  goldHex(f: FootState): void {
    footPic(f).tint(0xffd23f);
    this.fx.glint(f.cx, f.cy, 6);
  }

  // ——— Dare-Dough ———
  radar(s: Spell): void {
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    this.keep(s, { g, lit: new Set<FootState>(), ping: 0 });
  }

  radarStep(s: Spell, live: readonly FootState[], dt: number): void {
    const pics = this.got<{ g: Phaser.GameObjects.Graphics; lit: Set<FootState>; ping: number }>(s);
    if (!pics) return;
    for (const f of live) {
      if (pics.lit.has(f)) continue;
      pics.lit.add(f);
      footPic(f).tint(0x3a0a0a);
      if (!f.isBossLike) footPic(f).setPhaseAura(0xff2a2a);
    }
    pics.ping += dt;
    const p = this.v.peelPos();
    const g = pics.g;
    g.clear();
    const r = (pics.ping % 1) * 900;
    g.lineStyle(4, 0xff2a2a, 0.6 * (1 - (pics.ping % 1)));
    g.strokeCircle(p.x, p.y, r);
  }

  radarEnd(s: Spell): void {
    const pics = this.drop<{ g: Phaser.GameObjects.Graphics; lit: Set<FootState> }>(s);
    if (!pics) return;
    pics.g.destroy();
    for (const f of pics.lit) {
      if (!f.alive) continue;
      footPic(f).clearTint();
      if (!f.isBossLike) footPic(f).setPhaseAura(null);
    }
  }

  // ——— Deadpeel ———
  maxEffort(_free: boolean): void {
    this.sfx('coins');
    const pill = document.querySelector('.hud .pill');
    pill?.classList.add('grabbed');
    window.setTimeout(() => pill?.classList.remove('grabbed'), 1100);
  }

  coin(c: Flier): void {
    const from = this.v.host.coinPos();
    const f = c.f!;
    const img = this.v.img('t_coin', from.x, from.y, 0.4);
    this.keep(c, { img, x0: from.x, y0: from.y, x1: f.cx, y1: f.cy });
  }

  coinAt(c: Flier): void {
    const pics = this.got<{ img: Phaser.GameObjects.Image; x0: number; y0: number; x1: number; y1: number }>(c);
    if (!pics) return;
    pics.img.setPosition(pics.x0 + (pics.x1 - pics.x0) * c.u, pics.y0 + (pics.y1 - pics.y0) * c.u).setAngle(c.angle);
  }

  coinHit(c: Flier): void {
    this.drop<{ img: Phaser.GameObjects.Image }>(c)?.img.destroy();
    audio.sfx('sfx_hitcoin', { volume: 0.5, throttle: 50 });
  }

  effortQuip(i: number, free: boolean): void {
    const lines = free
      ? ['NO TIPS? RUDE.', 'IOU, FEET', 'PUT IT ON MY TAB']
      : ['KEEP THE CHANGE!', 'TIP JAR’S EMPTY!', 'WORTH EVERY PENNY', 'COIN-OPERATED HERO', 'MAKE IT RAIN!', 'IS THIS IN THE BUDGET?'];
    // a line every 14 coins (each stays up ~1.1 s), left and right of the peel in turn, so two never stack
    const p = this.v.peelPos();
    const j = i / 14;
    this.v.quip(p.x + (j % 2 ? 190 : -190), p.y - 120, lines[j % lines.length], '#ff4a5a', 34);
  }

  // ——— Silver Slicer ———
  boardRun(): void {
    this.sfx('board');
  }

  board(b: Flier): void {
    const img = this.v.img('h_board', b.x, b.y, 1).setFlipX(!b.ltr);
    this.sfx('whoosh', 0.7);
    this.keep(b, { img });
  }

  boardAt(b: Flier): void {
    this.got<{ img: Phaser.GameObjects.Image }>(b)?.img.setPosition(b.x, b.y);
    this.fx.trail(b.x, b.y, 0xe8edf2);
  }

  boardHit(f: FootState): void {
    this.fx.glint(f.cx, f.cy, 4);
  }

  boardGone(b: Flier): void {
    this.drop<{ img: Phaser.GameObjects.Image }>(b)?.img.destroy();
  }

  // ——— I Am Crust ———
  crust(s: Roots): void {
    this.sfx('crust');
    this.v.quip(W / 2, 330, 'I AM CRUST!', '#7be04a', 64);
    const tree = this.sc.add.image(W / 2, TABLE_Y + 10, this.sc.textures.exists('h_tree') ? 'h_tree' : 'soft').setOrigin(0.5, 1).setScale(0, 0);
    this.v.layers.under.add(tree);
    this.sc.tweens.add({ targets: tree, scaleX: 1, scaleY: 1, duration: 600, ease: 'Back.Out' });
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    this.keep(s, { tree, g });
  }

  crustStep(s: Roots): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (!g) return;
    g.clear();
    const grow = Math.min(1, s.t * 3);
    for (const [i, f] of s.grabbed.entries()) {
      if (!f.alive) continue;
      const sx = W / 2 + (i - 2.5) * 60;
      const sy = TABLE_Y - 40;
      const ex = sx + (f.cx - sx) * grow;
      const ey = sy + (f.cy - sy) * grow;
      for (const [w, c] of [[16, 0x2a1810], [9, 0x8a5a32]] as const) {
        g.lineStyle(w, c, 1);
        curve(g, sx, sy, (sx + ex) / 2 + (i % 2 ? 80 : -80), (sy + ey) / 2, ex, ey, 16);
      }
    }
  }

  crustEnd(s: Roots): void {
    const pics = this.drop<{ tree: Phaser.GameObjects.Image; g: Phaser.GameObjects.Graphics }>(s);
    if (!pics) return;
    pics.g.destroy();
    this.sc.tweens.add({ targets: pics.tree, alpha: 0, duration: 600, onComplete: () => pics.tree.destroy() });
  }

  // ——— Rocket Rucola ———
  bigGun(s: Spell): void {
    this.sfx('biggun');
    const p = this.v.peelPos();
    this.keep(s, { gun: this.v.img('h_biggun', p.x + 40, p.y - 40, 0.9) });
  }

  bigGunShot(s: Spell, i: number): void {
    const q = this.v.peelPos();
    this.got<{ gun: Phaser.GameObjects.Image }>(s)
      ?.gun.setPosition(q.x + 40, q.y - 40)
      .setAngle(i % 2 ? -8 : 4);
  }

  bigGunAway(s: Spell): void {
    const gun = this.drop<{ gun: Phaser.GameObjects.Image }>(s)?.gun;
    if (gun) this.sc.tweens.add({ targets: gun, alpha: 0, duration: 250, onComplete: () => gun.destroy() });
  }

  // ——— Star-Lard ———
  mixOn(s: Spell): void {
    audio.duck(0.08, 300);
    let tape: Phaser.Sound.BaseSound | null = null;
    if (this.sc.cache.audio.exists('music_tape')) {
      // the tape is mastered 3 LU under the stage music: lift it to match
      tape = this.sc.sound.add('music_tape', { volume: save.settings.music * 1.4 });
      tape.play();
    }
    this.keep(s, { tape });
    this.v.quip(W / 2, 300, '♪ NOW PLAYING ♪', '#ff9f1c', 54);
  }

  mixBeat(): void {
    const p = this.v.peelPos();
    this.fx.glint(p.x, p.y - 60, 2);
  }

  mixNote(): void {
    const p = this.v.peelPos();
    this.v.quip(p.x + (crand() - 0.5) * 300, 220, '♪', '#ffd23f', 50);
  }

  mixOff(s: Spell): void {
    const tape = this.drop<{ tape: Phaser.Sound.BaseSound | null }>(s)?.tape;
    tape?.stop();
    tape?.destroy();
    audio.duck(1, 600);
  }

  // ——— Captain Marvellous ———
  binaryOn(s: Spell): void {
    this.keep(s, { glow: this.v.peel().preFX?.addGlow(0xffd23f, 6, 0, false, 0.1, 14) });
  }

  photon(f: FootState): void {
    this.fx.explosion(f.cx, f.cy, 130);
    this.sfx('photon', 0.5);
  }

  binaryStep(): void {
    const p = this.v.peelPos();
    if (crand() < 0.5) this.fx.trail(p.x, p.y, GOLD);
  }

  binaryOff(s: Spell): void {
    const glow = this.drop<{ glow: Phaser.FX.Glow | undefined }>(s)?.glow;
    if (glow) this.v.peel().preFX?.remove(glow);
  }

  // ——— Shazamozza ———
  shazam(): void {
    const p = this.v.peelPos();
    this.v.strike(p.x, p.y, 0xfff6a0);
    this.v.flash(0xffffff, 200);
  }

  shazamStep(): void {
    const q = this.v.peelPos();
    if (crand() < 0.08) this.fx.lightning(q.x - 40, q.y - 120, q.x + 20, q.y - 40);
  }

  // ——— Cy-Pork ———
  boomTube(s: Portal): void {
    this.sfx('boomtube');
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(g);
    this.keep(s, { g });
  }

  boomTubeStep(s: Portal): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (!g) return;
    const { x: px, y: py, t } = s;
    g.clear();
    const open = Math.min(1, t * 3) * Math.min(1, (1.6 - t) * 3);
    for (let i = 0; i < 4; i++) {
      g.lineStyle(14 - i * 3, i % 2 ? 0x9ff0ff : 0xffffff, 0.8 * open);
      g.strokeEllipse(px, py, (220 - i * 26) * open, (130 - i * 16) * open);
    }
    for (let i = 0; i < 6; i++) {
      const a = t * 6 + (i / 6) * Math.PI * 2;
      g.lineStyle(4, 0x5fd8ff, 0.6 * open);
      g.lineBetween(px + Math.cos(a) * 60 * open, py + Math.sin(a) * 36 * open, px + Math.cos(a + 0.6) * 110 * open, py + Math.sin(a + 0.6) * 64 * open);
    }
  }

  boomTubeEnd(s: Portal): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  // ——— Robin Pizza ———
  sidekick(s: Spell): void {
    // a little copy of your own peel
    const buddy = this.sc.add.image(0, 0, 'peel').setOrigin(0.5, 100 / 360).setScale(0.32).setAngle(-20);
    this.v.layers.cursor.add(buddy);
    this.keep(s, { buddy, pos: { ...this.v.peelPos() } });
  }

  sidekickStep(s: Spell, dt: number): void {
    const pics = this.got<{ buddy: Phaser.GameObjects.Image; pos: { x: number; y: number } }>(s);
    if (!pics) return;
    const p = this.v.peelPos();
    const pos = pics.pos;
    pos.x += (p.x - 90 - pos.x) * Math.min(1, dt * 6);
    pos.y += (p.y + 50 - pos.y) * Math.min(1, dt * 6);
    pics.buddy.setPosition(pos.x, pos.y);
  }

  sidekickHit(s: Spell, f: FootState): void {
    const buddy = this.got<{ buddy: Phaser.GameObjects.Image }>(s)?.buddy;
    if (buddy?.active) this.sc.tweens.add({ targets: buddy, angle: -60, duration: 60, yoyo: true });
    this.fx.impact(f.cx + 20, f.cy, false);
  }

  sidekickOff(s: Spell): void {
    this.drop<{ buddy: Phaser.GameObjects.Image }>(s)?.buddy.destroy();
  }

  // ——— Martian Mozzarella ———
  shift(n: number): void {
    const p = this.v.peelPos();
    this.fx.puff(p.x, p.y, n);
  }

  // ——— Green Pepper Arrow ———
  boxingArrow(): void {
    this.sfx('arrow');
  }

  glove(t: FootState): void {
    const glove = this.v.img('h_glove', t.cx, t.cy + 40, 0.2);
    this.sc.tweens.add({ targets: glove, scale: 0.8, y: t.cy, duration: 120, ease: 'Back.Out', onComplete: () => this.sc.tweens.add({ targets: glove, alpha: 0, delay: 300, duration: 200, onComplete: () => glove.destroy() }) });
    this.sfx('boxing');
    this.v.shake(200, 0.008);
  }

  outOfHere(t: FootState): void {
    this.v.quip(t.x, t.cy - 140, 'OUT OF HERE!', '#7be04a', 40);
    this.sc.tweens.add({ targets: footPic(t).root, angle: 540, duration: 520 });
  }

  // ——— Plastic Pan ———
  stretchArm(f: FootState): void {
    const p = this.v.peelPos();
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    for (const [w, c] of [[20, 0x2a1810], [13, 0xc8202a], [5, 0xffd23f]] as const) {
      g.lineStyle(w, c, 1);
      curve(g, p.x, p.y, (p.x + f.cx) / 2, Math.min(p.y, f.cy) - 80, f.cx, f.cy, 20);
    }
    this.sc.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
    this.sfx('boing', 0.4);
  }

  // ——— Hawkcrust ———
  dive(d: Flier): void {
    this.sfx('dive');
    const peel = this.sc.add.image(d.x, d.y, 'peel').setOrigin(0.5, 100 / 360).setScale(1.6).setAngle(180);
    this.v.layers.fx.add(peel);
    this.keep(d, { peel });
  }

  diveAt(d: Flier): void {
    this.got<{ peel: Phaser.GameObjects.Image }>(d)?.peel.setPosition(d.x, d.y);
    this.fx.trail(d.x, d.y - 120, 0xffd23f);
  }

  diveHit(f: FootState): void {
    this.fx.impact(f.cx, f.cy, true);
  }

  diveLand(d: Flier): void {
    this.v.shake(300, 0.012);
    this.fx.ring(d.x, TABLE_Y - 40, GOLD, 1.6, 0.4);
    const peel = this.drop<{ peel: Phaser.GameObjects.Image }>(d)?.peel;
    if (peel) this.sc.tweens.add({ targets: peel, alpha: 0, y: TABLE_Y - 120, duration: 300, onComplete: () => peel.destroy() });
  }

  // ——— Blue Beetroot ———
  scarabShot(x: number, y: number, f: FootState): void {
    this.v.beam(x, y - 30, f.cx, f.cy, 0x5fd8ff, 14, 200);
    this.sfx('blast', 0.45);
  }

  // ——— Booster Gouda ———
  sponsored(spent: number): void {
    this.sfx('sponsored');
    this.v.quip(W / 2, 320, spent >= 50 ? 'SPONSORED! −50 TIPS' : spent ? `SPONSORED! −${spent} TIPS` : 'SPONSOR PULLED OUT', '#ffd23f', 50);
  }

  sponsorBeam(x: number, y: number, f: FootState): void {
    this.v.beam(x, y - 20, f.cx, f.cy, GOLD, 22, 420);
    this.fx.glint(f.cx, f.cy, 5);
  }

  // ——— Static Cling ———
  zap(f: FootState, o: FootState): void {
    this.fx.lightning(f.cx, f.cy, o.cx, o.cy);
  }

  zapped(): void {
    audio.sfx('sfx_zap', { throttle: 60, volume: 0.6 });
  }

  overloadStep(): void {
    const p = this.v.peelPos();
    if (crand() < 0.25) this.fx.lightning(p.x + (crand() - 0.5) * 120, p.y - 60 - crand() * 60, p.x + (crand() - 0.5) * 60, p.y);
  }

  // ——— Zatanna Panna ———
  backwards(): void {
    this.sfx('backwards');
    const t = this.sc.add.text(W / 2, 400, 'BACKWARDS!', { fontFamily: '"Lilita One", sans-serif', fontSize: '120px', color: '#e0c8ff', stroke: '#2a1810', strokeThickness: 18 }).setOrigin(0.5).setFlipX(true).setAlpha(0);
    this.v.layers.fx.add(t);
    this.sc.tweens.add({ targets: t, alpha: 1, scale: { from: 2, to: 1 }, duration: 220, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: t, alpha: 0, delay: 1000, duration: 300, onComplete: () => t.destroy() });
    this.sc.tweens.add({ targets: this.v.peel(), angle: '+=360', duration: 500 });
  }

  rewound(f: FootState): void {
    this.fx.glint(f.cx, f.cy, 4);
  }

  // ——— Swamp Thin Crust ———
  bog(s: Timed): void {
    this.sfx('bog');
    const g = this.sc.add.graphics();
    this.v.layers.under.add(g);
    this.keep(s, { g });
  }

  bogStep(s: Timed, dt: number): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (!g) return;
    const t = s.t;
    const a = Math.min(1, t * 2, (10 - t) * 2);
    g.clear();
    g.fillStyle(0x3a5a22, 0.75 * a);
    g.fillRect(0, TABLE_Y - 30, W, H - TABLE_Y + 30);
    g.fillStyle(0x5a7a2a, 0.6 * a);
    for (let x = 0; x < W; x += 60) g.fillEllipse(x + Math.sin(t * 2 + x) * 10, TABLE_Y - 26 + Math.sin(t * 3 + x * 0.1) * 5, 80, 22);
    if (crand() < dt * 12) this.fx.stinkPuff(crand() * W, TABLE_Y - 10);
  }

  bogged(f: FootState): void {
    if (f.y > TABLE_Y - 200) this.fx.stinkPuff(f.cx, f.y);
  }

  bogEnd(s: Timed): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  // ——— Night Wings ———
  stick(f: FootState, i: number): void {
    this.fx.propBurst(f.cx + (i % 2 ? 30 : -30), f.cy - 20, 0x3a8aff, 0.6);
    this.sfx('stick', 0.45);
  }

  // ——— Ghost Roaster ———
  penance(s: Stare, sliced: number): void {
    this.sfx('penance');
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(g);
    this.keep(s, { g });
    const f = s.f;
    this.v.quip(f.x, f.cy - 160, sliced ? `${sliced} SLICE${sliced > 1 ? 'S' : ''} STOMPED` : 'PENANCE', '#ff9a2a', 40);
  }

  penanceStep(s: Stare): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (!g) return;
    const f = s.f;
    g.clear();
    if (!f.alive) return;
    const p = this.v.peelPos();
    for (const side of [-1, 1]) {
      g.lineStyle(10 + s.t * 10, 0xff7a1a, 0.6);
      g.lineBetween(p.x + side * 12, p.y - 12, f.cx + side * 10, f.cy - 10);
      g.lineStyle(3, 0xfff0c0, 1);
      g.lineBetween(p.x + side * 12, p.y - 12, f.cx + side * 10, f.cy - 10);
    }
    if (crand() < 0.5) this.fx.burn(f.cx, f.cy);
  }

  penanceEnd(s: Stare): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  penanceHit(f: FootState): void {
    this.fx.explosion(f.cx, f.cy, 160);
    this.v.shake(250, 0.01);
  }

  // ——— Moon Knife ———
  crescents(): void {
    this.sfx('crescent');
  }

  disc(d: Flier): void {
    this.keep(d, { img: this.v.img('t_crescent', d.x, d.y, 0.55) });
  }

  discStep(d: Flier): void {
    const img = this.got<{ img: Phaser.GameObjects.Image }>(d)?.img;
    img?.setPosition(d.x, d.y).setAngle(d.angle);
    if (crand() < 0.5) this.fx.propTrail(d.x, d.y, 0xd8f0ff, 0.4);
  }

  discHit(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy, 0xd8f0ff, 0.6);
  }

  discGone(d: Flier): void {
    this.drop<{ img: Phaser.GameObjects.Image }>(d)?.img.destroy();
  }

  // ——— She-Bulk ———
  objection(g: Flier): void {
    this.sfx('objection');
    this.v.shout('OBJECTION!', 0x7be04a, 110);
    this.keep(g, { img: this.v.img('h_gavel', g.x, g.y, 1).setAngle(g.angle) });
  }

  gavelAt(g: Flier): void {
    this.got<{ img: Phaser.GameObjects.Image }>(g)?.img.setPosition(g.x, g.y).setAngle(g.angle);
  }

  gavelDown(g: Flier): void {
    this.v.shake(450, 0.016);
    this.v.rumble(1, 300);
    this.fx.ring(W / 2 + 160, 260, 0x7be04a, 3, 0.5);
    const img = this.drop<{ img: Phaser.GameObjects.Image }>(g)?.img;
    if (img) this.sc.tweens.add({ targets: img, alpha: 0, delay: 500, duration: 300, onComplete: () => img.destroy() });
  }

  // ——— Wasabi Wasp ———
  swarm(): void {
    this.sfx('buzz');
  }

  wasp(w: Flier): void {
    this.keep(w, { img: this.v.img('h_wasp', w.x, w.y, 0.5) });
  }

  waspAt(w: Flier): void {
    this.got<{ img: Phaser.GameObjects.Image }>(w)?.img.setPosition(w.x, w.y);
  }

  sting(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy, 0x7be04a, 0.6);
  }

  waspGone(w: Flier): void {
    const img = this.drop<{ img: Phaser.GameObjects.Image }>(w)?.img;
    if (img) this.sc.tweens.add({ targets: img, alpha: 0, scale: 0.2, duration: 200, onComplete: () => img.destroy() });
  }

  // ——— Gambeet ———
  cards(): void {
    this.sfx('cards');
  }

  // ——— Ice Cream Man ———
  ice(s: Timed): void {
    this.sfx('ice');
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    this.keep(s, { g });
  }

  iceStep(s: Timed): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (!g) return;
    const t = s.t;
    const a = Math.min(1, t * 3, (10 - t) * 2);
    g.clear();
    g.fillStyle(0xd8f6ff, 0.28 * a);
    g.fillRect(0, 200, W, 160);
    g.lineStyle(3, 0xffffff, 0.6 * a);
    g.lineBetween(0, 200, W, 200);
    g.lineBetween(0, 360, W, 360);
    for (let x = (t * 200) % 240; x < W; x += 240) g.lineBetween(x, 220, x + 80, 240);
  }

  slid(f: FootState): void {
    if (crand() < 0.4) this.fx.frost(f.cx, f.cy);
  }

  iceEnd(s: Timed): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  // ——— Human Scorch ———
  flameStep(patches: readonly { x: number; t: number }[], dt: number): void {
    const p = this.v.peelPos();
    if (crand() < 0.7) this.fx.burn(p.x + (crand() - 0.5) * 50, p.y - 30);
    for (const pt of patches) if (crand() < dt * 14) this.fx.burn(pt.x + (crand() - 0.5) * 160, TABLE_Y + 60);
  }

  // ——— Mr Elastic Cheese ———
  elastic(s: Spell): void {
    this.sfx('elastic');
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    this.keep(s, { g });
  }

  elasticHit(s: Spell, f: FootState, n: number): void {
    const g = this.got<{ g: Phaser.GameObjects.Graphics }>(s)?.g;
    if (g) {
      const p = this.v.peelPos();
      g.clear();
      for (const [w, c] of [[22, 0x2a1810], [14, 0x2a4ab8], [6, 0x5fa8ff]] as const) {
        g.lineStyle(w, c, 1);
        curve(g, p.x, p.y, (p.x + f.cx) / 2, Math.min(p.y, f.cy) - 120, f.cx, f.cy, 20);
      }
    }
    this.fx.impact(f.cx, f.cy, n === 1);
    audio.slap(0.8);
  }

  elasticEnd(s: Spell): void {
    this.drop<{ g: Phaser.GameObjects.Graphics }>(s)?.g.destroy();
  }

  // ——— Squirrel Gourmet ———
  nutParade(): void {
    this.sfx('squirrels');
  }

  squirrel(s: Flier): void {
    this.keep(s, { img: this.v.img('h_squirrel', s.x, s.y, 0.5) });
  }

  squirrelAt(s: Flier): void {
    this.got<{ img: Phaser.GameObjects.Image }>(s)?.img.setPosition(s.x, s.y);
  }

  squirrelMiss(s: Flier): void {
    const img = this.drop<{ img: Phaser.GameObjects.Image }>(s)?.img;
    if (img) this.sc.tweens.add({ targets: img, x: W + 120, duration: 600, onComplete: () => img.destroy() });
  }

  squirrelHit(s: Flier, f: FootState, hit: boolean): void {
    if (hit) this.fx.puff(f.cx, f.cy, 4);
    const img = this.drop<{ img: Phaser.GameObjects.Image }>(s)?.img;
    if (img) this.sc.tweens.add({ targets: img, y: H + 100, x: img.x + 120, duration: 500, ease: 'Quad.In', onComplete: () => img.destroy() });
  }

  // ——— the Incredible Bulk ———
  bulkOn(): void {
    this.v.peel().setTint(0x7be04a);
  }

  bulkSmash(f: FootState): void {
    this.fx.ring(f.cx, f.cy + 20, 0x7be04a, 1.2, 0.4);
    this.v.shake(90, 0.005);
  }

  bulkOff(): void {
    this.v.peel().clearTint();
  }

  // ——— passives ———
  gadget(name: 'smoke' | 'grapple' | 'gel'): void {
    this.gadgetOff();
    const el = document.createElement('div');
    el.className = 'hero-gadget';
    el.textContent = { smoke: '💨 Smoke pellet', grapple: '🪝 Grapple', gel: '💥 Gel charge' }[name];
    document.querySelector('.hud')?.append(el);
  }

  gadgetUsed(label: string): void {
    document.querySelector<HTMLElement>('.hud .hero-gadget')?.classList.add('used');
    const p = this.v.peelPos();
    this.v.quip(p.x, p.y - 110, label, '#ffd23f', 34);
    this.sfx('gadget', 0.7);
  }

  gadgetOff(): void {
    document.querySelector<HTMLElement>('.hud .hero-gadget')?.remove();
  }

  smoke(f: FootState): void {
    this.fx.puff(f.cx, f.cy, 14);
  }

  grapple(f: FootState): void {
    const p = this.v.peelPos();
    this.v.beam(p.x, p.y, f.cx, f.cy, 0x3a3d4c, 8, 300);
  }

  gel(s: Held): void {
    const t = s.f;
    this.keep(s, { blob: this.v.img('glow', t.cx, t.cy, 0.25).setTint(0x7dff9a).setBlendMode(ADD) });
  }

  gelStep(s: Held): void {
    this.got<{ blob: Phaser.GameObjects.Image }>(s)?.blob.setPosition(s.f.cx, s.f.cy);
  }

  gelEnd(s: Held, blast: boolean): void {
    this.drop<{ blob: Phaser.GameObjects.Image }>(s)?.blob.destroy();
    if (!blast) return;
    this.fx.explosion(s.f.cx, s.f.cy, 160);
    audio.sfx('sfx_explosion', { volume: 0.7 });
  }

  roped(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'ROPED!', '#ffd23f', 40);
  }

  ping(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'PING!', '#ffe680', 38);
    this.sfx('ping', 0.7);
  }

  blur(x: number, y: number, f: FootState): void {
    this.v.beam(x, y, f.cx, f.cy, GOLD, 10, 160);
  }

  blurDone(): void {
    this.sfx('blur', 0.5);
  }

  spiderSense(live: readonly FootState[], t: number): void {
    let g = this.senseG;
    if (!g || !g.active) {
      g = this.sc.add.graphics();
      this.v.layers.fx.add(g);
      this.senseG = g;
    }
    g.clear();
    for (const f of live) {
      if (f.state !== 'descend') continue;
      const eta = (f.stompY - f.y) / Math.max(60, f.vy);
      if (eta > PASSIVE_N.spiderpan.before) continue;
      // the tingle: wavy lines over the foot
      g.lineStyle(4, 0xff3a2a, 0.9);
      for (const s of [-1, 0, 1]) {
        g.beginPath();
        const x0 = f.cx + s * 40;
        const y0 = f.cy - f.shape.footHeight * f.scale * 0.6 - 30;
        for (let i = 0; i <= 4; i++) g.lineTo(x0 + Math.sin(t * 40 + i) * 6, y0 - i * 10);
        g.strokePath();
      }
    }
  }

  spiderSenseOff(): void {
    this.senseG?.clear();
  }

  ledgerClosed(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'LEDGER CLOSED', '#ff4a3a', 30);
  }

  meterBlock(): void {
    const p = this.v.peelPos();
    this.fx.ring(p.x, p.y, PURPLE, 0.6, 1);
  }

  mystic(p: PizzaState): void {
    this.fx.ring(p.x, p.surfaceY - 30, 0x7dff9a, 2.4, 0.45);
    this.v.quip(p.x, p.surfaceY - 170, 'MYSTIC SHIELD!', '#7dff9a', 42);
    this.sfx('mystic', 0.8);
  }

  shrinkRay(): void {
    this.sfx('shrink', 0.6);
  }

  shrink(x: number, y: number, f: FootState): void {
    this.v.beam(x, y, f.cx, f.cy, 0xff6a5a, 8, 200);
  }

  backFromDead(p: PizzaState): void {
    this.v.quip(p.x, p.surfaceY - 160, 'BACK FROM THE DEAD!', '#ff4a5a', 38);
  }

  herald(list: string[]): void {
    this.v.toast('HERALD · NEXT WAVE', list.join(', '));
  }

  goldenHeist(f: FootState): void {
    this.v.quip(f.x, f.cy - 150, 'GOLDEN HEIST!', '#ffd23f', 36);
  }

  nineLives(p: PizzaState, left: number): void {
    this.v.quip(p.x, p.surfaceY - 180, `NINE LIVES: ${left} LEFT`, '#c9a8ff', 32);
  }

  fromTheFuture(ids: string[]): void {
    this.v.toast('FROM THE FUTURE · NEXT SHOP', ids.map((id) => UPGRADE_BY_ID[id]?.name ?? id).join(', '));
  }

  chains(): void {
    this.sfx('chain', 0.6);
  }

  chain(x: number, y: number, f: FootState): void {
    this.v.beam(x, y, f.cx, f.cy, 0xff7a1a, 10, 260);
  }
}
