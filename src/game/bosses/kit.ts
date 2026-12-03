// Shared boss kit: the Brain interface, timing helpers, projectiles and props every fight uses,
// the heat scaling table, and the set-piece mechanics (lane takeover, retreat, hit-counter props,
// shields, twins), for the fights not moved into the core yet (the core's own kit is src/core/bosses/kit.ts).

import { type ClockTween, aliasTweens, clockOf } from '../../core/clock';
import type { Bin } from '../../core/bosses/act2b';
import Phaser from 'phaser';
import { type Brain as CoreBrain, type HeatScale, type PhaseCard, type PhaseShow, Every, auraFor, heatScale } from '../../core/bosses/brain';
import type { Arena } from '../arena';
import type { Foot } from '../Foot';
import type { Pizza } from '../Pizza';
import { crand } from '../../systems/cosmeticRandom';

/** A fight not moved into the core yet: its brain reaches the game through the scene (Arena). */
export interface Brain extends CoreBrain<Arena, Foot, Pizza> {
  /** Textures the fight draws only once it starts (key → draw), so its phase cards can show them before then. */
  cardArt?(): Record<string, () => HTMLCanvasElement>;
}

export type { PhaseCard, PhaseShow, HeatScale };
export { Every, auraFor, heatScale };

export const rnd = <T>(a: T[]): T | undefined => a[Math.floor(Math.random() * a.length)];

/** A slow projectile thrown at the peel. Smack it to bat it away; let it land and it hits the peel. */
export function throwAtPeel(a: Arena, key: string, from: { x: number; y: number }, sec: number, onLand: () => void, onSmack: () => void, spin = 6, look: { scale?: number; tint?: number } = {}): void {
  const to = { ...a.peelPoint() };
  // (where it is: state the smack reads; the picture follows it)
  const at = { x: from.x, y: from.y };
  const img = a.sc.add.image(from.x, from.y, key).setScale(look.scale ?? 1);
  if (look.tint !== undefined) img.setTint(look.tint);
  a.fxLayer.add(img);
  let done = false;
  const st = { t: 0 };
  clockOf(a.sc).tween({
    targets: st,
    t: 1,
    duration: sec * 1000,
    ease: 'Sine.In',
    onUpdate: () => {
      const k = st.t;
      at.x = from.x + (to.x - from.x) * k;
      at.y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 160;
      img.setPosition(at.x, at.y);
      img.rotation += spin * 0.016;
    },
    onComplete: () => {
      if (done) return;
      done = true;
      img.destroy();
      const p = a.peelPoint();
      if (a.inWave() && Math.hypot(p.x - to.x, p.y - to.y) < 220) onLand();
    },
  });
  a.addClickable({
    get x() {
      return at.x;
    },
    get y() {
      return at.y;
    },
    r: 70,
    priority: 2,
    alive: () => !done,
    hit: () => {
      if (done) return;
      done = true;
      a.fx.impact(img.x, img.y, true);
      a.sfx('sfx_slap_2', { volume: 0.8 });
      a.sc.tweens.add({ targets: img, y: img.y - 500, x: img.x + (crand() - 0.5) * 300, angle: 720, alpha: 0, duration: 500, onComplete: () => img.destroy() });
      onSmack();
    },
  });
}

/** A marker that sits on the screen for `sec`. */
export function mark(a: Arena, key: string, x: number, y: number, sec: number, scale = 1): Phaser.GameObjects.Image {
  const img = a.sc.add.image(x, y, key).setScale(scale).setAlpha(0);
  a.fxLayer.add(img);
  a.sc.tweens.add({ targets: img, alpha: 1, duration: 150 });
  a.sc.tweens.add({ targets: img, scale: scale * 1.12, duration: 300, yoyo: true, repeat: -1 });
  clockOf(a.sc).after(sec * 1000, () => img.destroy());
  return img;
}

/** The pizza in the boss's lane: the alive pizza nearest to it (drops stay in the boss's own lane). */
export function laneOf(a: Arena, f: Foot): Pizza | null {
  const ps = a.alivePizzas();
  if (!ps.length) return null;
  return ps.reduce((best, p) => (Math.abs(p.x - f.x) < Math.abs(best.x - f.x) ? p : best));
}

/** Something falls onto a marked pizza in the boss's lane. It's broadcast first: a reticle on the pizza,
 * a glowing column down the lane, and the object appearing at the top and wobbling for a moment.
 * Then it falls slowly at a steady speed. Smack it any time before it lands; if it lands, the pizza loses a slice. */
export function dropOn(a: Arena, f: Foot, p: Pizza, key: string, sec: number, label: string, look: { scale?: number; tint?: number; color?: string; fallSfx?: string; landSfx?: string } = {}): void {
  const tx = p.x;
  const ty = p.surfaceY - 30;
  const warn = 0.9;
  const fall = sec + 1.1;
  const top = 90;
  mark(a, 'p_reticle', tx, ty, warn + fall, 0.75);
  // the lane lights up from the drop point down to the pizza
  // drawn in front of the boss (it hovers over the lane), translucent so the boss still reads
  const col = a.sc.add.graphics();
  a.fxLayer.add(col);
  const tint = look.tint ?? 0xffd23f;
  col.fillStyle(tint, 0.13).fillRoundedRect(tx - 60, top - 40, 120, ty - top + 60, 30);
  col.lineStyle(5, tint, 0.6).strokeRoundedRect(tx - 60, top - 40, 120, ty - top + 60, 30);
  a.sc.tweens.add({ targets: col, alpha: { from: 0.5, to: 1 }, duration: 300, yoyo: true, repeat: -1 });
  a.quip(tx, ty - 150, '!', look.color ?? '#ff8a6a', 60);
  const scale = look.scale ?? 0.8;
  // (where it is: state the smack reads, falling on the clock; the picture follows it, and stopping the picture's
  // tweens stops its fall too)
  const at = { x: tx, y: top };
  const img = a.sc.add.image(tx, top, key).setScale(0);
  aliasTweens(img, at);
  if (look.tint !== undefined) img.setTint(look.tint);
  a.fxLayer.add(img);
  a.sfx('sfx_warning', { volume: 0.35, rate: 1.3, throttle: 200 });
  let done = false;
  const finish = () => {
    done = true;
    col.destroy();
  };
  // wind-up: pops in and wobbles at the top of the lane
  a.sc.tweens.add({ targets: img, scale, duration: 220, ease: 'Back.Out' });
  a.sc.tweens.add({ targets: img, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: Math.max(1, Math.round((warn * 1000) / 220) - 1) });
  clockOf(a.sc).after(warn * 1000, () => {
    if (done) return;
    if (!f.alive || !a.inWave()) {
      finish();
      img.destroy();
      return;
    }
    a.sfx(look.fallSfx ?? 'sfx_whoosh', look.fallSfx ? { throttle: 200 } : { volume: 0.5, rate: 0.7 });
    // (its spin is a look, beside the fall)
    const spin = clockOf(a.sc).tween({ targets: img, angle: 200, duration: fall * 1000, ease: 'Linear' });
    clockOf(a.sc).tween({
      targets: at,
      y: ty,
      duration: fall * 1000,
      ease: 'Linear',
      // the boss went down (or the wave ended) mid-fall: it goes too, instead of hanging over the pizza
      onUpdate: (tw) => {
        if (!done) img.y = at.y;
        if (done || (f.alive && a.inWave())) return;
        finish();
        tw.stop();
        spin.stop();
        a.sc.tweens.add({ targets: img, alpha: 0, scale: img.scale * 0.6, duration: 200, onComplete: () => img.destroy() });
      },
      onComplete: () => {
        if (done) return;
        finish();
        img.destroy();
        if (!f.alive || p.dead) return;
        a.fx.explosion(tx, ty, 110);
        if (look.landSfx) a.sfx(look.landSfx);
        a.hitPizza(p, 1, label, look.color ?? '#ff8a6a');
      },
    });
  });
  a.addClickable({
    get x() {
      return at.x;
    },
    get y() {
      return at.y;
    },
    r: 120,
    priority: 2,
    // a forgiving box around the falling object: taller than wide, since it's moving down
    contains: (x, y) => Math.abs(x - at.x) < 110 && Math.abs(y - at.y) < 140,
    alive: () => !done,
    hit: () => {
      if (done) return;
      finish();
      a.sc.tweens.killTweensOf(img);
      a.fx.impact(img.x, img.y, true);
      a.sfx('sfx_slap_2', { volume: 0.8 });
      a.quip(img.x, img.y - 70, 'SMASHED!', '#7dff9a', 34);
      a.sc.tweens.add({ targets: img, alpha: 0, scale: 0.2, duration: 220, onComplete: () => img.destroy() });
    },
  });
  // the wave ending (or the boss going down) clears it
  clockOf(a.sc).after((warn + fall) * 1000 + 50, () => {
    if (!done) finish();
  });
}

/** A splat on the screen that hides what's behind it until smacked `hits` times. */
export function screenSplat(a: Arena, key: string, x: number, y: number, hits: number, label: string): void {
  const img = a.sc.add.image(x, y, key).setScale(0.2).setAlpha(0.95);
  a.fxLayer.add(img);
  a.sc.tweens.add({ targets: img, scale: 1, duration: 260, ease: 'Back.Out' });
  let left = hits;
  a.addClickable({
    x,
    y,
    r: 230,
    priority: 1,
    alive: () => left > 0,
    hit: () => {
      left--;
      a.fx.puff(x + (crand() - 0.5) * 160, y + (crand() - 0.5) * 120, 8);
      a.sfx('sfx_squish', { volume: 0.6, rate: 1.2 });
      img.setScale(img.scale * 0.8);
      if (left <= 0) {
        a.quip(x, y - 80, label, '#ffffff', 40);
        a.sc.tweens.add({ targets: img, alpha: 0, scale: 0.2, duration: 200, onComplete: () => img.destroy() });
      }
    },
  });
  clockOf(a.sc).after(9000, () => {
    if (left > 0) {
      left = 0;
      a.sc.tweens.add({ targets: img, alpha: 0, duration: 600, onComplete: () => img.destroy() });
    }
  });
}

/** A wind-up over a pizza: smack the boss `need` times before it lands to cancel. */
export function windup(a: Arena, f: Foot, key: string, sec: number, label: string, need: number, land: () => void): void {
  f.brain.windup = need;
  f.brain.windupCancelled = false;
  a.quip(f.x, f.cy - 160, label, '#ffd23f', 44);
  f.tint(0xffb0a0);
  a.sc.tweens.add({ targets: f.root, scaleY: f.root.scaleY * 0.88, duration: sec * 500, yoyo: true });
  clockOf(a.sc).after(sec * 1000, () => {
    f.tint(null);
    const cancelled = !!f.brain.windupCancelled;
    f.brain.windup = 0;
    if (!f.alive || cancelled) return;
    land();
  });
  void key;
}

/** Called from onSmacked: counts a hit against an active wind-up. Returns true if it just got cancelled. */
export function hitWindup(f: Foot, a: Arena, stun = 1.5): boolean {
  const left = Number(f.brain.windup ?? 0);
  if (left <= 0) return false;
  f.brain.windup = left - 1;
  if (left - 1 <= 0) {
    f.brain.windupCancelled = true;
    f.tint(null);
    a.quip(f.x, f.cy - 140, 'INTERRUPTED!', '#7dff9a', 46);
    a.sfx('sfx_crit');
    f.stun(stun);
    return true;
  }
  return false;
}

// ——— Heat scaling ———

/** Default scaling for every set-piece (a fight's own numbers win where it has them). Mild … Inferno. */
export function heat(a: Arena): HeatScale {
  return heatScale(a.heat());
}

// ——— Lane takeover ———

export interface Takeover {
  p: Pizza;
  /** Give the lane back: the boss carries on as normal and feet may use the lane again. */
  release(): void;
}

/** The boss claims a pizza's lanes and holds still over them, just above its usual hover height: regular
 * feet move out and none come in until `release()`. The boss doesn't dive while it holds the lane. */
export function takeLane(a: Arena, f: Foot, p?: Pizza | null): Takeover | null {
  const pick = p && !p.dead ? p : rnd(a.alivePizzas());
  if (!pick) return null;
  f.target = pick;
  f.pinned = true;
  a.lockLane(pick, true);
  a.sfx('sfx_kit_lane', { throttle: 300 });
  let done = false;
  return {
    p: pick,
    release: () => {
      if (done) return;
      done = true;
      a.lockLane(pick, false);
      f.pinned = false;
    },
  };
}

// ——— Retreat ———

/** Every regular foot backs off to the top and waits; no new feet arrive. Returns the function that ends it. */
export function retreat(a: Arena): () => void {
  a.retreat(true);
  a.quip(960, 230, 'STAND BACK!', '#ffffff', 40);
  a.sfx('sfx_kit_retreat', { throttle: 400 });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    a.retreat(false);
  };
}

// ——— Hit-counter props ———

export interface Prop {
  img: Phaser.GameObjects.Image;
  /** Where it is: the smack's target (state). Move this, not the picture: the picture is drawn here every step. */
  at: { x: number; y: number };
  /** Hits still needed. */
  left(): number;
  alive(): boolean;
  /** Remove it as cleared (no onFail). */
  clear(): void;
  /** Remove it quietly (the fight ended). */
  destroy(): void;
}

export interface PropOpts {
  key: string;
  x: number;
  y: number;
  scale?: number;
  tint?: number;
  /** Hits to clear it. */
  hits: number;
  /** Hit radius (px), or a custom shape. */
  r?: number;
  contains?: (x: number, y: number) => boolean;
  /** Seconds before it fails on its own (calls onFail). Omit for no time limit. */
  sec?: number;
  /** Where it should be each frame (it follows a moving thing). Return null to stop following. */
  follow?: () => { x: number; y: number } | null;
  /** Under the pizzas instead of over the feet. */
  under?: boolean;
  onHit?: (left: number) => void;
  onClear?: () => void;
  onFail?: () => void;
  /** Quip when it's cleared. */
  label?: string;
  /** Badge offset from the prop's centre. */
  badgeDy?: number;
  /** Themed sounds for a hit and for the clearing hit (default: the kit's prop hit and clear). */
  hitSfx?: string;
  clearSfx?: string;
}

/** A whackable thing with a visible count of hits left. It fails into `onFail` if `sec` runs out first. */
export function hitProp(a: Arena, o: PropOpts): Prop {
  // (where it is: state the smack reads, following o.follow(); the picture is drawn there)
  const at = { x: o.x, y: o.y };
  const img = a.sc.add.image(o.x, o.y, o.key).setScale(0);
  if (o.tint !== undefined) img.setTint(o.tint);
  (o.under ? a.underLayer : a.fxLayer).add(img);
  const scale = o.scale ?? 1;
  a.sc.tweens.add({ targets: img, scale, duration: 240, ease: 'Back.Out' });
  const badge = a.sc.add.container(o.x, o.y + (o.badgeDy ?? -80));
  // a chunky counter with a pulsing ring, so "hit this N times" reads at a glance
  const pulse = a.sc.add.circle(0, 0, 34, 0xffd23f, 0).setStrokeStyle(5, 0xffd23f, 0.9);
  const disc = a.sc.add.circle(0, 0, 34, 0x2a1810, 0.94).setStrokeStyle(5, 0xfff6e2);
  const txt = a.sc.add.text(0, 1, String(o.hits), { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '44px', color: '#fff6e2' }).setOrigin(0.5);
  badge.add([pulse, disc, txt]);
  a.sc.tweens.add({ targets: pulse, scale: { from: 1, to: 1.6 }, alpha: { from: 0.9, to: 0 }, duration: 900, repeat: -1 });
  a.fxLayer.add(badge);
  let left = o.hits;
  let live = true;
  const ticker = clockOf(a.sc).timer({
    delay: 16,
    loop: true,
    callback: () => {
      if (!live) return;
      const to = o.follow?.();
      if (to) {
        at.x = to.x;
        at.y = to.y;
      }
      img.setPosition(at.x, at.y);
      // the hit count stays on screen and clear of the top HUD and the boss bar, however high the prop rides
      const bx = Phaser.Math.Clamp(at.x, 50, 1870);
      const by = at.y + (o.badgeDy ?? -80) * (img.scale / scale || 1);
      badge.setPosition(bx, Math.max(by, bx > 470 && bx < 1450 ? 268 : 165));
    },
  });
  const end = (fade = true) => {
    live = false;
    ticker.remove();
    badge.destroy();
    if (fade) a.sc.tweens.add({ targets: img, alpha: 0, scale: scale * 0.3, duration: 220, onComplete: () => img.destroy() });
    else img.destroy();
  };
  const timer = o.sec !== undefined
    ? clockOf(a.sc).after(o.sec * 1000, () => {
        if (!live) return;
        end();
        o.onFail?.();
      })
    : null;
  a.addClickable({
    get x() {
      return at.x;
    },
    get y() {
      return at.y;
    },
    label: o.key.replace(/^p_(nz_)?/, ''),
    r: o.r ?? 90,
    priority: 2,
    contains: o.contains,
    alive: () => live,
    hit: () => {
      if (!live) return;
      left--;
      txt.setText(String(Math.max(0, left)));
      a.fx.impact(img.x, img.y, left <= 0);
      if (left <= 0) a.sfx(o.clearSfx ?? 'sfx_kit_propclear');
      else a.sfx(o.hitSfx ?? 'sfx_kit_prophit', { throttle: 60 });
      a.sc.tweens.add({ targets: badge, scale: { from: 1.35, to: 1 }, duration: 160 });
      a.sc.tweens.add({ targets: img, angle: { from: -6, to: 6 }, duration: 60, yoyo: true });
      o.onHit?.(left);
      if (left <= 0) {
        timer?.remove();
        if (o.label) a.quip(img.x, img.y - 90, o.label, '#7dff9a', 38);
        end();
        o.onClear?.();
      }
    },
  });
  return {
    img,
    at,
    left: () => left,
    alive: () => live,
    clear: () => {
      if (!live) return;
      timer?.remove();
      end();
    },
    destroy: () => {
      if (!live) return;
      timer?.remove();
      end(false);
    },
  };
}

// ——— Shields ———

const bubbles = new WeakMap<Foot, Phaser.GameObjects.Image>();

/** A visible force field: the boss takes no damage while it's up (smacks show BLOCKED). */
export function shield(a: Arena, f: Foot, on: boolean): void {
  f.shielded = on;
  // survive the phase-change beat, which restores the shield state from before it
  f.brain.wasShielded = on;
  let b = bubbles.get(f);
  if (on && !b) {
    b = a.sc.add.image(0, -f.meta.footHeight * f.type.scale * 0.5, 'p_bubble').setAlpha(0);
    b.setScale((f.meta.halfWidth * f.type.scale * 2.6) / 512);
    f.root.add(b);
    bubbles.set(f, b);
    a.sc.tweens.add({ targets: b, alpha: 0.85, duration: 200 });
    a.sc.tweens.add({ targets: b, scaleX: b.scaleX * 1.04, scaleY: b.scaleY * 0.97, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    a.sfx('sfx_kit_shieldup');
  } else if (!on && b) {
    bubbles.delete(f);
    const img = b;
    a.sc.tweens.killTweensOf(img);
    a.sc.tweens.add({ targets: img, alpha: 0, scale: img.scale * 1.3, duration: 220, onComplete: () => img.destroy() });
    a.sfx('sfx_kit_shielddown');
  }
}

// ——— Twins ———

/** A second copy of the boss that shares its health bar (every hit lands on `f`). It joins from above
 * another pizza. The brain moves both; kill it in onDeath with `twin.die()`. */
export function twin(a: Arena, f: Foot): Foot | null {
  const others = a.alivePizzas().filter((p) => p !== f.target);
  const p = rnd(others) ?? f.target;
  const t = a.spawn(f.type.id, p ?? null, p?.x);
  if (!t) return null;
  t.link = f;
  t.brain.twin = true;
  t.maxHp = f.maxHp;
  t.hp = f.hp;
  t.phase = f.phase;
  t.speedMul = f.speedMul;
  t.setPhaseAura(auraFor(f.phase));
  t.y = -300;
  a.quip(t.x, 220, 'TWO OF THEM!', '#ff8a6a', 50);
  return t;
}

// ——— Lane falls (Act 8's fights; Act 2's own are the core's, src/core/bosses/act2b.ts) ———

export interface FallOpts {
  key: string;
  scale: number;
  /** Seconds it wobbles at the top before it starts to fall (it can already be smacked). */
  warn: number;
  /** Seconds to fall from the top to the pizza. */
  fall: number;
  hits?: number;
  /** Degrees per frame while it falls. */
  spin?: number;
  /** Side-to-side buzz in px (chainsaws). */
  jitter?: number;
  /** Where it starts (screen y). */
  fromY?: number;
  /** Half the hit box (px). */
  halfW: number;
  halfH: number;
  /** Lane glow colour. */
  color: number;
  label?: string;
  /** Where the hit-count badge sits, from the prop's centre (on its body, so it never hides under the HUD). */
  badgeDy?: number;
  onLand(p: Pizza): void;
  /** Called once it's gone either way (smashed, landed or cleared). */
  onEnd?(): void;
}

/** Game y below the boss bar and its move line: anything the player must hit starts below this. */
const SAFE_TOP = 260;

/** Something comes down a pizza's lane. It drops in just under the boss bar and wobbles there while a
 * lane column (with chevrons pointing at the pizza) and a reticle warn; then it falls at a steady speed
 * while its shadow on the pizza grows. Smack it (once, unless `hits` says more) before it lands. */
export function laneFall(a: Arena, p: Pizza, o: FallOpts, bin: Bin): void {
  const x0 = p.x;
  // the whole prop starts below the boss bar, so the thing to hit is never hidden behind the HUD
  const top = Math.max(o.fromY ?? 0, SAFE_TOP + o.halfH);
  const total = o.warn + o.fall;
  const endY = () => p.surfaceY - 40;
  const ret = mark(a, 'p_reticle', x0, p.surfaceY - 30, total, 0.6);
  // the lane column and the shadow on the pizza: redrawn every frame (chevrons scroll down the lane)
  const col = a.sc.add.graphics().setAlpha(0);
  const shadow = a.sc.add.graphics();
  a.fxLayer.add([shadow, col]);
  a.sc.tweens.add({ targets: col, alpha: 1, duration: 180 });
  const drawLane = (cx: number, y: number, k: number) => {
    const y0 = top - o.halfH - 24;
    const y1 = endY() + 34;
    const pulse = 0.75 + Math.sin(a.now() * 10) * 0.25;
    col.clear();
    col.fillStyle(o.color, 0.16 * pulse).fillRoundedRect(cx - 74, y0, 148, y1 - y0, 36);
    col.lineStyle(9, 0x2a1810, 0.35).strokeRoundedRect(cx - 74, y0, 148, y1 - y0, 36);
    col.lineStyle(5, o.color, 0.6 + 0.35 * pulse).strokeRoundedRect(cx - 74, y0, 148, y1 - y0, 36);
    // chevrons between the prop and the pizza, sliding down towards it
    const from = y + o.halfH + 30;
    const step = 70;
    const off = (a.now() * 140) % step;
    for (let cy = from + off; cy < y1 - 50; cy += step) {
      const fade = Math.min(1, (cy - from) / 60) * Math.min(1, (y1 - 50 - cy) / 60);
      if (fade <= 0) continue;
      const pts = [new Phaser.Math.Vector2(cx - 26, cy - 12), new Phaser.Math.Vector2(cx, cy + 10), new Phaser.Math.Vector2(cx + 26, cy - 12)];
      col.lineStyle(13, 0x2a1810, 0.5 * fade).strokePoints(pts, false);
      col.lineStyle(7, o.color, 0.95 * fade).strokePoints(pts, false);
    }
    // its shadow on the pizza: small and faint up top, wide and dark just before it lands
    shadow.clear();
    shadow.fillStyle(0x000000, 0.12 + 0.33 * k).fillEllipse(cx, p.surfaceY - 6, o.halfW * (0.9 + 0.9 * k), o.halfW * (0.3 + 0.32 * k));
  };
  a.sfx('sfx_warning', { volume: 0.35, rate: 1.3, throttle: 200 });
  const st = { t: 0 };
  const yAt = () => {
    const s = st.t * total;
    // drops in from just above its start (eased), wobbles, then falls straight down
    if (s < o.warn) return top - 120 * Math.pow(1 - Math.min(1, s / 0.3), 3);
    return top + (endY() - top) * ((s - o.warn) / o.fall);
  };
  let ended = false;
  let tw: ClockTween | null = null;
  const finish = (smashed: boolean) => {
    if (ended) return;
    ended = true;
    tw?.remove();
    a.sc.tweens.killTweensOf(col);
    // the lane warning fades out rather than vanishing
    a.sc.tweens.add({ targets: [col, shadow], alpha: 0, duration: 220, onComplete: () => { col.destroy(); shadow.destroy(); } });
    if (ret.active) a.sc.tweens.add({ targets: ret, alpha: 0, duration: 160, onComplete: () => ret.destroy() });
    if (!smashed) prop.destroy();
    o.onEnd?.();
  };
  const prop: Prop = hitProp(a, {
    key: o.key,
    x: x0,
    y: top - 120,
    scale: o.scale,
    hits: o.hits ?? 1,
    contains: (px, py) => Math.abs(px - prop.at.x) < o.halfW && Math.abs(py - prop.at.y) < o.halfH,
    follow: () => ({ x: p.x + (o.jitter ? (Math.random() - 0.5) * o.jitter : 0), y: yAt() }),
    label: o.label ?? 'SMASHED!',
    badgeDy: o.badgeDy ?? 0,
    onClear: () => finish(true),
  });
  const forget = bin.add(() => finish(false));
  drawLane(x0, top, 0);
  tw = clockOf(a.sc).tween({
    targets: st,
    t: 1,
    duration: total * 1000,
    ease: 'Linear',
    onUpdate: () => {
      const s = st.t * total;
      // the lane follows its pizza if the table re-lays out mid-fall
      drawLane(p.x, prop.img.y, s < o.warn ? 0 : (s - o.warn) / o.fall);
      if (s < o.warn) prop.img.angle = Math.sin(s * 18) * 12;
      else if (o.spin) prop.img.angle += o.spin;
    },
    onComplete: () => {
      tw = null;
      if (ended) return;
      const x = prop.at.x;
      const y = prop.at.y;
      forget();
      if (!a.inWave() || p.dead) return;
      a.fx.explosion(x, y, 100);
      a.shake(200, 0.006);
      o.onLand(p);
    },
  });
}
