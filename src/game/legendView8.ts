// Act 8's Legendaries' looks and sounds (docs/pizza-plan.md, section 20): the choreography of the rules in
// src/core/legends8.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it, from
// their plain state objects, and decides nothing: cosmetic randomness is crand(), and nothing here waits on or moves
// anything a run depends on (the bridge's split, the lightning's hops and the feast are the rules', on the game clock).
//
// - Bifröst Rainbow: as the wave starts Heimdall's horn sounds and the Bifröst springs up behind the linked pies, an
//   arch of the seven colours from one to the other (behind the pies and the feet, so their faces, labels, freshness
//   bars and shields draw over it), shimmering, a glint running along it now and then. A stomp on a linked pie sends
//   its share along the bridge as a bead of rainbow light to the other pie ("SHARED!"); a share that would have
//   finished a pie flares the whole bridge and crosses over ("THE BRIDGE HOLDS!"). It fades when it comes down.
// - Hammer Feast: Mjölnir flashes in over the smacked foot and Thor's lightning cracks down from it; the bolt forks on
//   from foot to foot (jagged blue-white bolts), each foot flashing and spitting sparks, the screen flickering.
// - Valhalla Feast: the hall's golden light pours down over the table in shafts, a Valkyrie's wings lift the fallen
//   pie's light away, Valhalla's mead horn tips over the table, golden runes rise off every pie that regrows ("THE
//   FEAST OF THE FALLEN!", "REGROWN!"); the war horn, the feast, the Valkyrie's swoop.
// Restrained: everything plays behind the pies, over the feet or high over the table, never on a pie's face, label,
// freshness bar or shield; in a boss fight every moment plays lighter (paler bridges, fewer sparks, softer shakes,
// quieter sounds, a smaller hammer).

import Phaser from 'phaser';
import { W } from '../config';
import { drawBifrost, drawBoltSpark, drawGjallarhorn, drawGoldShield, drawHallShaft, drawMeadHorn, drawMjolnir, drawPrismSpark, drawRuneGlow, drawValkyrieWing, boltPoints, HALL, RAINBOW, RUNES, STORM } from '../art/perkPropsLegend8';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import type { FootState } from '../core/foot';
import { footPic, pizzaPic } from './view/pictures';
import type { PizzaState } from '../core/pizza';
import type { Bolt, Feast, Legends8Look, Rainbow } from '../core/legends8';

/** Sounds these moments play that aren't loaded at boot (all credited already): the Bifröst's parting clouds,
 *  Heimdall's horn and a glint; Thor's thunder, his hammer's smack, a zap and Zeus's bolt; the war horn, the gods'
 *  feast, a Valkyrie's swoop and the Skald's song. */
export const LEGEND8_SFX = [
  'sfx_sungap', 'sfx_hero_gjallarhorn', 'sfx_smack_tail_glint', 'sfx_hero_glint',
  'sfx_hero_thunder', 'sfx_hero_thundergod', 'sfx_smack_hero_thor', 'sfx_zap', 'sfx_zeus_bolt', 'sfx_thunder',
  'sfx_warhorn', 'sfx_divinefeast', 'sfx_valkyrieswoop', 'sfx_skaldsong',
];

const ADD = Phaser.BlendModes.ADD;
const TAU = Math.PI * 2;
const BAND = RAINBOW.map((c) => Number.parseInt(c.slice(1), 16));
const BLUE = [0x6ac8ff, 0xbfe8ff, 0xe8f6ff];
const GOLD = [0xffc23a, 0xfff0b8, 0xffe27a];

/** Make the moments' textures (once a scene). */
export function ensure8(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_bifrostarch', drawBifrost],
    ['pk_prismspark', drawPrismSpark],
    ['pk_gjallarhorn', drawGjallarhorn],
    ['pk_mjolnir', drawMjolnir],
    ['pk_boltspark', drawBoltSpark],
    ['pk_meadhorn', drawMeadHorn],
    ['pk_valkwing', drawValkyrieWing],
    ['pk_hallshaft', drawHallShaft],
    ['pk_goldshield', drawGoldShield],
  ];
  for (let i = 0; i < RUNES.length; i++) {
    tex.push([`pk_thorrune${i}`, () => drawRuneGlow(i, STORM.blue)]);
    tex.push([`pk_valrune${i}`, () => drawRuneGlow(i, HALL.gold)]);
  }
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

/** Where the bridge stands on a pie: at its back edge (behind it, so the pie draws over the bridge's foot). */
const foot = (p: PizzaState) => ({ x: p.x, y: p.surfaceY - p.radius * 0.3 });

/** A point on the arch from a to b (u 0…1): a quadratic rising `lift` above the higher end. */
function archAt(a: { x: number; y: number }, b: { x: number; y: number }, u: number, lift: number): { x: number; y: number } {
  const cx = (a.x + b.x) / 2;
  const cy = Math.min(a.y, b.y) - lift * 2;
  const v = 1 - u;
  return { x: v * v * a.x + 2 * v * u * cx + u * u * b.x, y: v * v * a.y + 2 * v * u * cy + u * u * b.y };
}
const liftOf = (a: { x: number }, b: { x: number }) => 90 + Math.abs(b.x - a.x) * 0.16;

interface Bead {
  from: PizzaState;
  to: PizzaState;
  t: number;
  img: Phaser.GameObjects.Image;
}

interface BridgeLook {
  g: Phaser.GameObjects.Graphics;
  /** 0 → 1 as it springs up; then held; down: fading out. */
  grow: number;
  fade: number;
  down: boolean;
  flare: number;
  ph: number;
  glintAt: number;
  beads: Bead[];
}

export class Legends8View implements Legends8Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  private bridges = new Map<Rainbow, BridgeLook>();
  private stepping = false;

  constructor(arena: Arena, img: Legends8View['img'], every: Legends8View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure8(this.sc);
  }

  /** Keep the bridges drawn on their pies (only while there's one). */
  private follow(): void {
    if (this.stepping) return;
    this.stepping = true;
    this.sc.events.on('update', this.step, this);
  }

  private step(_t: number, dms: number): void {
    const dt = Math.min(0.05, dms / 1000);
    for (const [b, L] of this.bridges) {
      L.ph += dt;
      L.grow = Math.min(1, L.grow + dt * 2.2);
      L.flare = Math.max(0, L.flare - dt * 1.6);
      if (L.down) L.fade -= dt * 2.5;
      if (L.fade <= 0) {
        this.drop(b, L);
        continue;
      }
      this.drawBridge(b, L, dt);
    }
    if (!this.bridges.size) {
      this.sc.events.off('update', this.step, this);
      this.stepping = false;
    }
  }

  private drop(b: Rainbow, L: BridgeLook): void {
    L.g.destroy();
    for (const d of L.beads) d.img.destroy();
    this.bridges.delete(b);
  }

  /** The arch between each pair of neighbouring linked pies (left to right), seven bands, shimmering. */
  private drawBridge(b: Rainbow, L: BridgeLook, dt: number): void {
    const g = L.g;
    g.clear();
    const pies = b.pies.filter((p) => !p.dead).sort((p, q) => p.x - q.x);
    const base = (b.light ? 0.26 : 0.4) * L.fade;
    const w = b.light ? 5 : 7;
    for (let s = 0; s + 1 < pies.length; s++) {
      const a0 = foot(pies[s]);
      const a1 = foot(pies[s + 1]);
      const lift = liftOf(a0, a1);
      const n = 28;
      // it springs from both ends and meets at the top
      const half = L.grow / 2;
      for (let i = 0; i < BAND.length; i++) {
        const off = (i - 3) * w;
        const al = base * (0.85 + 0.15 * Math.sin(L.ph * 2.4 + i * 0.7)) + L.flare * 0.4;
        g.lineStyle(w + 0.6, BAND[i], Math.min(1, al));
        for (const [u0, u1] of [[0, half], [1 - half, 1]] as const) {
          g.beginPath();
          for (let k = 0; k <= n; k++) {
            const u = u0 + ((u1 - u0) * k) / n;
            const p = archAt(a0, a1, u, lift - off);
            if (k) g.lineTo(p.x, p.y);
            else g.moveTo(p.x, p.y);
          }
          g.strokePath();
        }
      }
      // the crystal deck's light along its top
      g.lineStyle(2, 0xe8f8ff, Math.min(1, base * 1.4 + L.flare * 0.5));
      g.beginPath();
      for (let k = 0; k <= n; k++) {
        const u = (k / n) * L.grow;
        const p = archAt(a0, a1, u, lift + 4 * w);
        if (k) g.lineTo(p.x, p.y);
        else g.moveTo(p.x, p.y);
      }
      g.strokePath();
    }
    // a glint running along it now and then
    L.glintAt -= dt;
    if (L.glintAt <= 0 && L.grow >= 1 && !L.down && pies.length >= 2) {
      L.glintAt = 1.6 + crand() * 1.4;
      const s = Math.floor(crand() * (pies.length - 1));
      const a0 = foot(pies[s]);
      const a1 = foot(pies[s + 1]);
      const gl = this.img(a0.x, a0.y, 'pk_prismspark', 'back').setBlendMode(ADD).setScale(0.5).setAlpha(b.light ? 0.5 : 0.8);
      const o = { u: 0 };
      this.sc.tweens.add({ targets: o, u: 1, duration: 900, ease: 'Sine.InOut', onUpdate: () => {
        const p = archAt(a0, a1, o.u, liftOf(a0, a1) + 4 * w);
        gl.setPosition(p.x, p.y).setRotation(o.u * 3);
      }, onComplete: () => gl.destroy() });
    }
    // the beads of a split running along it
    for (const d of [...L.beads]) {
      d.t += dt / 0.45;
      const a0 = foot(d.from);
      const a1 = foot(d.to);
      const p = archAt(a0, a1, Math.min(1, d.t), liftOf(a0, a1));
      d.img.setPosition(p.x, p.y).setScale(0.5 + 0.35 * Math.sin(Math.PI * Math.min(1, d.t))).setRotation(d.t * 4);
      if (d.t >= 1) {
        L.beads.splice(L.beads.indexOf(d), 1);
        d.img.destroy();
        this.a.fx.ring(a1.x, a1.y + 20, 0xe8f8ff, b.light ? 0.5 : 0.8, 0.4);
      }
    }
  }

  // ════════════════════════════ Bifröst Rainbow ════════════════════════════

  bridgeUp(b: Rainbow): void {
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.a.underLayer.add(g);
    this.bridges.set(b, { g, grow: 0, fade: 1, down: false, flare: 0.6, ph: crand() * 6, glintAt: 0.8, beads: [] });
    this.follow();
    const look = legendLook('bifrostrainbow');
    // Heimdall's horn over the owner pie, raised and sounding
    const o = foot(b.owner);
    const horn = this.img(o.x + 40, o.y - 150, 'pk_gjallarhorn').setScale(b.light ? 0.4 : 0.55).setAlpha(0).setAngle(-12);
    this.sc.tweens.add({ targets: horn, alpha: 0.95, y: o.y - 190, duration: 300, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: horn, angle: -20, duration: 160, yoyo: true, repeat: 2, delay: 300 });
    this.sc.tweens.add({ targets: horn, alpha: 0, delay: 1200, duration: 400, onComplete: () => horn.destroy() });
    // sparkles where the bridge's feet touch the pies
    for (const p of b.pies) {
      const f = foot(p);
      for (let i = 0; i < (b.light ? 3 : 6); i++) {
        const s = this.img(f.x + (crand() - 0.5) * 80, f.y - crand() * 30, 'pk_prismspark', 'back').setBlendMode(ADD).setScale(0.2 + crand() * 0.3);
        this.sc.tweens.add({ targets: s, y: s.y - 40 - crand() * 50, alpha: 0, duration: 600 + crand() * 400, onComplete: () => s.destroy() });
      }
    }
    this.a.sfx('sfx_hero_gjallarhorn', { volume: b.light ? 0.25 : 0.42 });
    this.a.sfx('sfx_sungap', { volume: b.light ? 0.25 : 0.4, throttle: 600 });
    if (this.every('bifrostQuip', 2)) this.a.quip(o.x, o.y - 270, 'BIFRÖST!', look.css, b.light ? 34 : 44);
    pizzaPic(b.owner).perkFired({ quip: false });
  }

  bridgeSplit(b: Rainbow, from: PizzaState, took: Map<PizzaState, number>, held: PizzaState | null): void {
    const L = this.bridges.get(b);
    if (!L) return;
    L.flare = Math.max(L.flare, held ? 1 : 0.5);
    for (const [q, n] of took) {
      if (q === from || n <= 0) continue;
      const img = this.img(foot(from).x, foot(from).y, 'pk_prismspark', 'back').setBlendMode(ADD).setScale(0.6);
      L.beads.push({ from, to: q, t: 0, img });
    }
    const look = legendLook('bifrostrainbow');
    if (held) {
      const f = foot(held);
      this.a.quip(f.x, f.y - 230, 'THE BRIDGE HOLDS!', look.css, b.light ? 32 : 40);
      for (let i = 0; i < 3; i++) clockOf(this.sc).after(i * 90, () => this.a.fx.ring(f.x, f.y + 20, BAND[(i * 3) % 7], 0.9 + i * 0.25, 0.4));
      this.a.sfx('sfx_hero_glint', { volume: b.light ? 0.3 : 0.5 });
      this.a.sfx('sfx_sungap', { volume: b.light ? 0.2 : 0.32, rate: 1.2, throttle: 300 });
    } else if (this.every('bifrostShare', 1.2)) {
      const f = foot(from);
      this.a.quip(f.x, f.y - 210, 'SHARED!', look.css2, b.light ? 26 : 32);
    }
    this.a.sfx('sfx_smack_tail_glint', { volume: b.light ? 0.25 : 0.4, rate: 0.9 + crand() * 0.3, throttle: 120 });
    pizzaPic(b.owner).perkFired({ quip: false });
  }

  bridgeDown(b: Rainbow): void {
    const L = this.bridges.get(b);
    if (L) L.down = true;
  }

  // ════════════════════════════ Hammer Feast ════════════════════════════

  /** A jagged bolt from a to b in three layers (a blue glow, a pale body, a white core), fading fast. */
  private zap(x0: number, y0: number, x1: number, y1: number, light: boolean, big = false): void {
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.a.fxLayer.add(g);
    const pts = boltPoints(crand, x0, y0, x1, y1, big ? 10 : 7, big ? 46 : 30);
    const k = light ? 0.65 : 1;
    for (const [w, c, al] of [[big ? 20 : 14, 0x4cc9f0, 0.35], [big ? 8 : 6, 0xbfe8ff, 0.9], [big ? 3 : 2, 0xffffff, 1]] as const) {
      g.lineStyle(w * k, c, al);
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
      g.strokePath();
    }
    // a fork off its middle
    if (!light) {
      const m = pts[Math.floor(pts.length / 2)];
      const a = Math.atan2(y1 - y0, x1 - x0) + (crand() < 0.5 ? 0.7 : -0.7);
      const fp = boltPoints(crand, m[0], m[1], m[0] + Math.cos(a) * 60, m[1] + Math.sin(a) * 60, 4, 12);
      g.lineStyle(3, 0xbfe8ff, 0.8);
      g.beginPath();
      g.moveTo(fp[0][0], fp[0][1]);
      for (const p of fp.slice(1)) g.lineTo(p[0], p[1]);
      g.strokePath();
    }
    this.sc.tweens.add({ targets: g, alpha: 0, duration: big ? 320 : 240, ease: 'Quad.In', onComplete: () => g.destroy() });
  }

  private struck(b: Bolt, f: FootState): void {
    footPic(f).flash(0xbfe8ff, 90);
    for (let i = 0; i < (b.light ? 3 : 6); i++) {
      const a = crand() * TAU;
      const s = this.img(f.cx, f.cy, 'pk_boltspark').setBlendMode(ADD).setScale(0.5 + crand() * 0.5).setTint(BLUE[i % 3]);
      this.sc.tweens.add({ targets: s, x: f.cx + Math.cos(a) * (40 + crand() * 50), y: f.cy + Math.sin(a) * (30 + crand() * 40), alpha: 0, scale: 0.2, duration: 260 + crand() * 160, onComplete: () => s.destroy() });
    }
    this.a.fx.ring(f.cx, f.cy, 0x6ac8ff, b.light ? 0.55 : 0.8, 0.5);
  }

  boltStrike(b: Bolt, f: FootState): void {
    const look = legendLook('hammerfeast');
    // Mjölnir flashes in high over the foot, raised, and the lightning cracks down from it
    const hy = Math.max(250, f.cy - 300);
    const hammer = this.img(f.cx, hy - 40, 'pk_mjolnir').setScale(0.15).setAlpha(0).setAngle(-25);
    this.sc.tweens.add({ targets: hammer, y: hy, scale: b.light ? 0.42 : 0.58, alpha: 1, angle: 8, duration: 120, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: hammer, alpha: 0, scale: b.light ? 0.5 : 0.7, y: hy - 30, delay: 380, duration: 300, onComplete: () => hammer.destroy() });
    const halo = this.img(f.cx, hy, 'glow').setBlendMode(ADD).setTint(look.col).setScale(0.4).setAlpha(0.9);
    this.sc.tweens.add({ targets: halo, scale: b.light ? 1.4 : 2.2, alpha: 0, duration: 420, onComplete: () => halo.destroy() });
    this.zap(f.cx + (crand() - 0.5) * 20, hy + 40, f.cx, f.cy, b.light, true);
    this.struck(b, f);
    // the sky flickers
    if (!b.light) this.a.flash(80, 190, 230, 255);
    this.a.shake(b.light ? 120 : 220, b.light ? 0.003 : 0.006);
    this.a.sfx('sfx_hero_thunder', { volume: b.light ? 0.3 : 0.5, throttle: 200 });
    this.a.sfx('sfx_smack_hero_thor', { volume: b.light ? 0.3 : 0.45, throttle: 200 });
    if (this.every('hammerQuip', 2.5)) this.a.quip(f.cx, Math.max(320, f.cy - 150), 'HAMMER FEAST!', look.css, b.light ? 34 : 44);
    for (const p of this.a.alivePizzas()) if (p.perk === b.perk) pizzaPic(p).perkFired({ quip: false });
  }

  boltHop(b: Bolt, from: { x: number; y: number }, f: FootState): void {
    this.zap(from.x, from.y, f.cx, f.cy, b.light);
    this.struck(b, f);
    this.a.sfx('sfx_zap', { volume: b.light ? 0.2 : 0.32, rate: 0.9 + b.hit.length * 0.06, throttle: 50 });
    if (b.hit.length >= 4 && this.every('hammerChain', 2.5)) this.a.quip(f.cx, Math.max(320, f.cy - 120), `×${b.hit.length}`, '#e8f6ff', b.light ? 24 : 30);
  }

  // ════════════════════════════ Valhalla Feast ════════════════════════════

  feast(F: Feast): void {
    const a = this.a;
    const sc = this.sc;
    const light = F.light;
    const look = legendLook('valhallafeast');
    // the hall's light pours down over the table in slanting shafts (behind the pies)
    const table = (F.pies[0]?.surfaceY ?? 820) - 40;
    for (let i = 0; i < (light ? 3 : 5); i++) {
      const x = W * (0.15 + i * (light ? 0.35 : 0.175)) + (crand() - 0.5) * 60;
      const shaft = this.img(x, 40, 'pk_hallshaft', 'back').setOrigin(0.5, 0).setBlendMode(ADD).setAlpha(0).setScale(1.4 + crand() * 0.6, (table - 40) / 512).setAngle(14);
      sc.tweens.add({ targets: shaft, alpha: light ? 0.35 : 0.6, duration: 350, delay: i * 60 });
      sc.tweens.add({ targets: shaft, alpha: 0, delay: 1600 + i * 60, duration: 600, onComplete: () => shaft.destroy() });
    }
    // a Valkyrie's wings lift the fallen pie's light away
    const fx0 = F.fallen.x;
    const fy0 = F.fallen.surfaceY - 40;
    const soul = this.img(fx0, fy0, 'glow').setBlendMode(ADD).setTint(look.col2).setScale(0.6).setAlpha(0.9);
    const wings = [-1, 1].map((s) => this.img(fx0 + s * 46, fy0 - 10, 'pk_valkwing').setOrigin(0.08, 0.6).setScale(s * (light ? 0.42 : 0.55), light ? 0.42 : 0.55).setAlpha(0));
    sc.tweens.add({ targets: [soul, ...wings], y: `-=${light ? 280 : 360}`, duration: 1500, ease: 'Sine.In' });
    sc.tweens.add({ targets: wings, alpha: 1, duration: 260 });
    sc.tweens.add({ targets: wings, angle: { from: -6, to: 14 }, duration: 220, yoyo: true, repeat: 3, ease: 'Sine.InOut' });
    sc.tweens.add({ targets: [soul, ...wings], alpha: 0, delay: 1100, duration: 500, onComplete: () => { soul.destroy(); for (const w of wings) w.destroy(); } });
    // Valhalla's mead horn tips over the table, high up, and golden runes rise off every pie that regrows
    const horn = this.img(W / 2, 330, 'pk_meadhorn').setScale(light ? 0.4 : 0.55).setAlpha(0).setAngle(20);
    sc.tweens.add({ targets: horn, alpha: 1, y: 360, duration: 280, ease: 'Back.Out' });
    sc.tweens.add({ targets: horn, angle: -35, delay: 280, duration: 520, ease: 'Sine.InOut' });
    sc.tweens.add({ targets: horn, alpha: 0, delay: 1500, duration: 450, onComplete: () => horn.destroy() });
    for (const p of F.pies) {
      const top = p.surfaceY - p.radius * 0.45;
      a.fx.healBurst(p.x, p.surfaceY);
      a.fx.ring(p.x, p.surfaceY, GOLD[0], light ? 0.8 : 1.1, 0.45);
      for (let i = 0; i < (light ? 3 : 6); i++) {
        const r = this.img(p.x + (crand() - 0.5) * p.radius * 1.6, top, `pk_valrune${Math.floor(crand() * RUNES.length)}`, 'back').setBlendMode(ADD).setScale(0.6 + crand() * 0.4).setAlpha(0);
        sc.tweens.add({ targets: r, alpha: 0.9, duration: 200, delay: 200 + i * 90 });
        sc.tweens.add({ targets: r, y: top - 120 - crand() * 90, alpha: 0, delay: 400 + i * 90, duration: 900 + crand() * 400, ease: 'Sine.Out', onComplete: () => r.destroy() });
      }
      if (F.shields > 0) {
        const s = this.img(p.x, top - 30, 'pk_goldshield').setScale(0.2).setAlpha(0);
        sc.tweens.add({ targets: s, scale: 0.9, alpha: 1, duration: 260, delay: 500, ease: 'Back.Out' });
        sc.tweens.add({ targets: s, y: top + 10, scale: 0.4, alpha: 0, delay: 1100, duration: 400, onComplete: () => s.destroy() });
      }
      clockOf(sc).after(650, () => a.quip(p.x, p.surfaceY - p.radius * 0.55 - 230, 'REGROWN!', look.css2, light ? 28 : 34));
      pizzaPic(p).perkFired({ quip: false });
    }
    a.quip(W / 2, 300, 'THE FEAST OF THE FALLEN!', look.css, light ? 40 : 52);
    a.shake(light ? 140 : 240, light ? 0.003 : 0.005);
    a.sfx('sfx_warhorn', { volume: light ? 0.3 : 0.5 });
    a.sfx('sfx_divinefeast', { volume: light ? 0.35 : 0.6 });
    clockOf(sc).after(120, () => a.sfx('sfx_valkyrieswoop', { volume: light ? 0.25 : 0.4 }));
    clockOf(sc).after(500, () => a.sfx('sfx_heal', { volume: light ? 0.35 : 0.55 }));
    for (const p of this.a.alivePizzas()) if (p.perk === F.perk && !F.pies.includes(p)) pizzaPic(p).perkFired({ quip: false });
  }

  clear(): void {
    for (const [b, L] of this.bridges) this.drop(b, L);
    this.bridges.clear();
    if (this.stepping) this.sc.events.off('update', this.step, this);
    this.stepping = false;
  }
}
