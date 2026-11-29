// Act 9's Legendaries' looks and sounds (docs/pizza-plan.md, section 21): the choreography of the rules in
// src/core/legends9.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it, from
// their plain state objects, and decides nothing: cosmetic randomness is crand(), and nothing here waits on or moves
// anything a run depends on (the stone's time, the wander's steps and the barks' hits are the rules', on the game
// clock).
//
// - Gorgon's Last Look: Medusa's gorgoneion rises behind the stomped pie, her eyes flare and a green glare beams up to
//   the foot; an ordinary foot greys over into a statue with a web of cracks on it (stone flecks puffing off), a boss
//   is coiled round by a ring of snake shadows instead; "LAST LOOK! ×3"; Medusa's gaze, petrify and hiss. When it
//   wears off the stone crumbles away (Medusa's crumble).
// - Ariadne's Thread: a golden thread springs from the clew at the pie's back to the diving foot, a golden question
//   mark over it ("LOST THE WAY!"); as it wanders off the thread pays out behind it, gold motes drifting off it, and
//   when it's off the table the thread slips away ("WANDERED OFF!"). The maze's walls grinding, a lilting note, a
//   whoosh; far off, the Minotaur's snort.
// - Triple Crown: smoke billows up behind the pie and Cerberus's three heads rise out of it, eyes lit in fire, ice
//   and poison; each lunges at its foot in turn ("BARK!"), a ring of its colour bursting on the foot; "TRIPLE
//   CROWN!"; Cerberus's growl, three barks and each head's breath.
// Restrained: everything plays behind the pies or over the feet, never on a pie's face, label, freshness bar or
// shield; in a boss fight every moment plays lighter (fewer flecks and motes, smaller heads, softer shakes, quieter
// sounds).

import Phaser from 'phaser';
import { W } from '../config';
import { drawEmberEyes, drawGorgonEye, drawGorgoneion, drawHoundHead, drawLostMark, drawSmokePuff, drawSnakeShadow, drawStoneCrack, drawThreadClew, drawThreadSpark, HEADS } from '../art/perkPropsLegend9';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import type { FootState } from '../core/foot';
import { footPic, pizzaPic } from './view/pictures';
import type { PizzaState } from '../core/pizza';
import type { Bark, Legends9Look, Petrify, Wander } from '../core/legends9';

/** Sounds these moments play that aren't loaded at boot (all credited already): Medusa's gaze, petrify, hiss, glow
 *  and crumble; the Minotaur's walls and snort, the Sirens' note, a whoosh; Cerberus's growl, bark and each head's
 *  breath (fire, ice, poison). */
export const LEGEND9_SFX = [
  'sfx_medusa_gaze', 'sfx_medusa_petrify', 'sfx_medusa_hiss', 'sfx_medusa_glow', 'sfx_medusa_crumble',
  'sfx_minotaur_walls', 'sfx_minotaur_snort', 'sfx_sirensong', 'sfx_hero_whoosh',
  'sfx_cerberus_growl', 'sfx_cerberus_bark', 'sfx_cerberus_fire', 'sfx_cerberus_ice', 'sfx_cerberus_poison',
];

const ADD = Phaser.BlendModes.ADD;
const TAU = Math.PI * 2;
const GLARE = 0x9dff6a;
const STONE = 0xb4b0a4;
const GOLD = 0xffcf4a;
const HEAD_COL = HEADS.map((c) => Number.parseInt(c.slice(1), 16));
const HEAD_SFX = ['sfx_cerberus_fire', 'sfx_cerberus_ice', 'sfx_cerberus_poison'];

/** Make the moments' textures (once a scene). */
export function ensure9(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_gorgoneion', drawGorgoneion],
    ['pk_gorgoneye', drawGorgonEye],
    ['pk_snakeshadow', drawSnakeShadow],
    ['pk_stonecrack9', drawStoneCrack],
    ['pk_threadclew', drawThreadClew],
    ['pk_threadspark', drawThreadSpark],
    ['pk_lostmark', drawLostMark],
    ['pk_smokepuff', drawSmokePuff],
  ];
  HEADS.forEach((c, i) => {
    tex.push([`pk_houndhead${i}`, () => drawHoundHead(c)]);
    tex.push([`pk_embereyes${i}`, () => drawEmberEyes(c)]);
  });
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

/** The back of a pie (behind its face: where its centrepiece sits). */
const back = (p: PizzaState) => ({ x: p.x, y: p.surfaceY - p.radius * 0.35 });

/** A look's pictures on its foot. */
interface LookPics {
  crack: Phaser.GameObjects.Image | null;
  snakes: Phaser.GameObjects.Image[];
  tintAt: number;
  ph: number;
}

/** A wander's pictures. */
interface ThreadPics {
  g: Phaser.GameObjects.Graphics;
  mark: Phaser.GameObjects.Image;
  moteAt: number;
}

export class Legends9View implements Legends9Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  private looks = new Map<Petrify, LookPics>();
  private threads = new Map<Wander, ThreadPics>();
  private heads = new Map<Bark, Phaser.GameObjects.Image[]>();

  constructor(arena: Arena, img: Legends9View['img'], every: Legends9View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure9(this.sc);
  }

  private lightPies(perk: string): void {
    for (const p of this.a.alivePizzas()) if (p.perk === perk) pizzaPic(p).perkFired({ quip: false });
  }

  // ════════════════════════════ Gorgon's Last Look ════════════════════════════

  /** Where a statue's crack shows: low on the foot, the part that's always on screen. */
  private crackY(f: FootState): number {
    return f.y - f.shape.footHeight * f.scale * 0.3;
  }

  lastLook(pt: Petrify, fresh: boolean): void {
    const a = this.a;
    const sc = this.sc;
    const f = pt.f;
    const light = pt.light;
    const look = legendLook('gorgonlastlook');
    const o = back(pt.pie);
    // Medusa's gorgoneion rises behind the pie and her eyes flare (a refreshed look: only the glare)
    if (fresh) {
      const head = this.img(o.x, o.y + 20, 'pk_gorgoneion', 'back').setScale(0.1).setAlpha(0);
      sc.tweens.add({ targets: head, y: o.y - 70, scale: light ? 0.42 : 0.56, alpha: 1, duration: 220, ease: 'Back.Out' });
      sc.tweens.add({ targets: head, alpha: 0, y: o.y - 90, delay: 900, duration: 380, onComplete: () => head.destroy() });
    }
    // (a refreshed look's eyes sit up here too, above the freshness bar, never on it)
    const ey = o.y - 74;
    for (const s of [-1, 1]) {
      const e = this.img(o.x + s * (fresh ? 18 : 14), ey, 'pk_gorgoneye').setBlendMode(ADD).setScale(0.05, 0.02).setAlpha(0.95);
      sc.tweens.add({ targets: e, scaleX: light ? 0.35 : 0.5, scaleY: light ? 0.3 : 0.42, duration: 140, delay: 120, yoyo: true, hold: 380, onComplete: () => e.destroy() });
    }
    // the glare: a green wedge from her eyes up to the foot, its white core, fading
    const g = sc.add.graphics().setBlendMode(ADD);
    a.fxLayer.addAt(g, 0);
    const tx = f.cx;
    const ty = f.cy;
    const ang = Math.atan2(ty - ey, tx - o.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const wide = light ? 18 : 30;
    const beam = { k: 0 };
    sc.tweens.add({
      targets: beam,
      k: 1,
      duration: 160,
      delay: 140,
      yoyo: true,
      hold: 300,
      onUpdate: () => {
        g.clear();
        for (const [w, c, al] of [[wide, GLARE, 0.35], [wide * 0.35, 0xeaffd8, 0.8]] as const) {
          g.fillStyle(c, al * beam.k);
          g.beginPath();
          g.moveTo(o.x + nx * 4, ey + ny * 4);
          g.lineTo(tx + nx * w, ty + ny * w);
          g.lineTo(tx - nx * w, ty - ny * w);
          g.lineTo(o.x - nx * 4, ey - ny * 4);
          g.closePath();
          g.fillPath();
        }
      },
      onComplete: () => g.destroy(),
    });
    a.sfx('sfx_medusa_gaze', { volume: light ? 0.32 : 0.5, throttle: 250 });
    if (fresh) clockOf(sc).after(120, () => a.sfx('sfx_medusa_hiss', { volume: light ? 0.25 : 0.4, throttle: 500 }));
    // the foot: a statue (an ordinary one) or coiled in snake shadows (a boss)
    clockOf(sc).after(300, () => {
      if (!f.alive) return;
      // (a refreshed look only flashes the foot: its pictures are the first look's)
      if (!fresh) {
        if (this.looks.has(pt)) footPic(f).flash(0xeaffd8, 90);
        return;
      }
      const pics: LookPics = { crack: null, snakes: [], tintAt: -1, ph: crand() * TAU };
      this.looks.set(pt, pics);
      a.fx.ring(f.cx, f.cy + 20, GLARE, light ? 1 : 1.5, 0.5);
      if (pt.stone) {
        a.sfx('sfx_medusa_petrify', { volume: light ? 0.32 : 0.5, throttle: 250 });
        footPic(f).flash(0xf0ece0, 140);
        footPic(f).stone(true, 'look');
        pics.crack = this.img(f.cx, this.crackY(f), 'pk_stonecrack9').setAlpha(0).setScale(0.2);
        sc.tweens.add({ targets: pics.crack, alpha: 0.95, scale: Math.min(1.1, 0.55 * f.scale + 0.4), duration: 220, ease: 'Quad.Out' });
        // grey stone flecks puff off it as it sets
        for (let i = 0; i < (light ? 4 : 9); i++) {
          const an = crand() * TAU;
          const c = this.img(f.cx + Math.cos(an) * 30, f.cy + Math.sin(an) * 40, 'crumb2').setTint(crand() < 0.5 ? 0xc8c4b8 : 0x8a877c).setScale(0.4 + crand() * 0.4);
          sc.tweens.add({ targets: c, x: c.x + Math.cos(an) * 60, y: c.y + Math.sin(an) * 40 + 50, alpha: 0, angle: crand() * 180, duration: 520, ease: 'Quad.Out', onComplete: () => c.destroy() });
        }
        a.shake(light ? 60 : 120, light ? 0.002 : 0.004);
      } else {
        // a boss isn't stone: three snake shadows coil round it while her look holds
        a.sfx('sfx_medusa_glow', { volume: light ? 0.3 : 0.42, throttle: 300 });
        for (let i = 0; i < 3; i++) pics.snakes.push(this.img(f.cx, f.cy, 'pk_snakeshadow').setAlpha(0).setScale(0.9));
        sc.tweens.add({ targets: pics.snakes, alpha: 1, duration: 260 });
      }
      const mult = Math.round(pt.mult * 100) / 100;
      const qy = pt.stone ? f.cy - 150 : f.y - f.shape.footHeight * f.scale - 40;
      if (this.every('lastLookQuip', 0.8)) a.quip(f.cx, Math.max(300, qy), pt.stone ? `LAST LOOK! ×${mult}` : `CURSED! ×${mult}`, look.css, light ? 32 : 40);
    });
    this.lightPies(pt.perk);
  }

  lookStep(pt: Petrify, now: number): void {
    const L = this.looks.get(pt);
    if (!L) return;
    const f = pt.f;
    if (L.crack) {
      L.crack.setPosition(f.cx, this.crackY(f));
      // (a smack's flash clears the grey: it goes back on after)
      const pic = footPic(f);
      if (!pic.flashing && now - L.tintAt > 0.2) {
        pic.tint(STONE);
        L.tintAt = now;
      }
    }
    if (L.snakes.length) {
      L.ph += 0.03;
      const rx = f.shape.halfWidth * f.scale * 1.15;
      const ry = 40 * f.scale + 20;
      L.snakes.forEach((s, i) => {
        const an = L.ph + (i / 3) * TAU;
        s.setPosition(f.cx + Math.cos(an) * rx, f.cy + 20 + Math.sin(an) * ry).setRotation(an + Math.PI / 2).setScale(Math.sin(an) > 0 ? 1.05 : 0.8).setAlpha(Math.sin(an) > 0 ? 1 : 0.6);
      });
    }
  }

  lookEnd(pt: Petrify): void {
    const L = this.looks.get(pt);
    this.looks.delete(pt);
    if (!L) return;
    const f = pt.f;
    const drop = [...L.snakes, ...(L.crack ? [L.crack] : [])];
    this.sc.tweens.add({ targets: drop, alpha: 0, duration: 220, onComplete: () => { for (const o of drop) o.destroy(); } });
    if (L.crack) footPic(f).stone(false, 'look');
    if (!f.alive) return;
    if (L.crack) {
      if (f.stunT <= 0) footPic(f).clearTint();
      this.a.sfx('sfx_medusa_crumble', { volume: pt.light ? 0.25 : 0.38, throttle: 300 });
      for (let i = 0; i < (pt.light ? 4 : 8); i++) {
        const c = this.img(f.cx + (crand() - 0.5) * 80, f.cy + (crand() - 0.5) * 70, 'crumb2').setTint(crand() < 0.6 ? 0xc8c4b8 : 0x6a675e).setScale(0.35 + crand() * 0.4);
        this.sc.tweens.add({ targets: c, y: c.y + 130, alpha: 0, angle: crand() * 220, duration: 620, ease: 'Quad.In', onComplete: () => c.destroy() });
      }
    }
  }

  // ════════════════════════════ Ariadne's Thread ════════════════════════════

  /** Where the thread ties on: the clew at the back of the pie, and the foot's ankle. */
  private threadEnds(w: Wander): { x0: number; y0: number; x1: number; y1: number } {
    const o = back(w.pie);
    const f = w.f;
    return { x0: o.x + 26, y0: o.y - 10, x1: f.x, y1: f.y - f.shape.footHeight * f.scale * 0.85 };
  }

  threadLost(w: Wander): void {
    const a = this.a;
    const light = w.light;
    const look = legendLook('ariadnethread');
    const g = this.sc.add.graphics();
    a.underLayer.add(g);
    const f = w.f;
    const mark = this.img(f.cx - w.side * 90, Math.max(90, f.cy - 40), 'pk_lostmark').setScale(0).setAlpha(0.95);
    this.sc.tweens.add({ targets: mark, scale: light ? 0.8 : 1.15, duration: 220, ease: 'Back.Out' });
    this.threads.set(w, { g, mark, moteAt: 0 });
    // a puff of gold where it springs from the clew
    const e = this.threadEnds(w);
    a.fx.ring(e.x0, e.y0, GOLD, light ? 0.7 : 1, 0.45);
    for (let i = 0; i < (light ? 4 : 8); i++) {
      const s = this.img(e.x0, e.y0, 'pk_threadspark', 'back').setBlendMode(ADD).setScale(0.4 + crand() * 0.4);
      this.sc.tweens.add({ targets: s, x: s.x + (crand() - 0.5) * 120, y: s.y - 30 - crand() * 70, alpha: 0, duration: 600 + crand() * 300, onComplete: () => s.destroy() });
    }
    if (this.every('threadQuip', 0.9)) a.quip(f.cx, Math.max(330, f.cy - 60), 'LOST THE WAY!', look.css, light ? 30 : 38);
    a.sfx('sfx_minotaur_walls', { volume: light ? 0.22 : 0.36, rate: 1.15, throttle: 500 });
    a.sfx('sfx_sirensong', { volume: light ? 0.15 : 0.26, rate: 1.3, throttle: 900 });
    if (this.every('threadSnort', 6)) clockOf(this.sc).after(500, () => a.sfx('sfx_minotaur_snort', { volume: light ? 0.15 : 0.24, throttle: 600 }));
    this.lightPies(w.perk);
    this.threadStep(w);
  }

  threadStep(w: Wander): void {
    const T = this.threads.get(w);
    if (!T) return;
    const f = w.f;
    const e = this.threadEnds(w);
    // a sagging golden thread, paid out behind it: a soft glow, the gold, a pale glint along its top
    const mx = (e.x0 + e.x1) / 2;
    const my = Math.max(e.y0, e.y1) + 40 + Math.abs(e.x1 - e.x0) * 0.08;
    const g = T.g;
    g.clear();
    for (const [lw, c, al] of [[w.light ? 6 : 9, GOLD, 0.25], [w.light ? 2.4 : 3.2, 0xffcf4a, 0.95], [1.1, 0xfff0b8, 0.9]] as const) {
      g.lineStyle(lw, c, al);
      g.beginPath();
      g.moveTo(e.x0, e.y0);
      const n = 20;
      for (let k = 1; k <= n; k++) {
        const u = k / n;
        const v = 1 - u;
        g.lineTo(v * v * e.x0 + 2 * v * u * mx + u * u * e.x1, v * v * e.y0 + 2 * v * u * my + u * u * e.y1);
      }
      g.strokePath();
    }
    T.mark.setPosition(f.cx - w.side * 90 + Math.sin(w.u * 18) * 10, Math.max(90, f.cy - 40) - Math.abs(Math.sin(w.u * 9)) * 14).setRotation(Math.sin(w.u * 12) * 0.3);
    // gold motes drift off the thread now and then
    T.moteAt -= 1;
    if (T.moteAt <= 0) {
      T.moteAt = w.light ? 10 : 5;
      const u = crand();
      const v = 1 - u;
      const s = this.img(v * v * e.x0 + 2 * v * u * mx + u * u * e.x1, v * v * e.y0 + 2 * v * u * my + u * u * e.y1, 'pk_threadspark', 'back').setBlendMode(ADD).setScale(0.3 + crand() * 0.3);
      this.sc.tweens.add({ targets: s, y: s.y - 40 - crand() * 30, alpha: 0, duration: 700, onComplete: () => s.destroy() });
    }
  }

  threadGone(w: Wander, off: boolean): void {
    const T = this.threads.get(w);
    this.threads.delete(w);
    if (!T) return;
    this.sc.tweens.add({ targets: [T.g, T.mark], alpha: 0, duration: 380, onComplete: () => { T.g.destroy(); T.mark.destroy(); } });
    if (!off) return;
    const look = legendLook('ariadnethread');
    const x = w.side < 0 ? 300 : W - 300;
    if (this.every('threadOff', 0.9)) this.a.quip(x, Math.max(300, w.y1 - 60), 'WANDERED OFF!', look.css2, w.light ? 28 : 34);
    this.a.sfx('sfx_hero_whoosh', { volume: w.light ? 0.2 : 0.34, throttle: 300 });
  }

  // ════════════════════════════ Triple Crown ════════════════════════════

  barkRise(b: Bark): void {
    const a = this.a;
    const sc = this.sc;
    const light = b.light;
    const look = legendLook('triplecrown');
    const pie = b.pies[0] ?? this.a.alivePizzas()[0];
    const o = pie ? back(pie) : { x: W / 2, y: 760 };
    // smoke billows up behind the pie
    for (let i = 0; i < (light ? 4 : 7); i++) {
      const s = this.img(o.x + (crand() - 0.5) * 160, o.y + 10, 'pk_smokepuff', 'back').setScale(0.5 + crand() * 0.4).setAlpha(0);
      sc.tweens.add({ targets: s, alpha: 0.85, y: o.y - 120 - crand() * 80, scale: s.scale * 1.8, duration: 700 + crand() * 300, ease: 'Sine.Out' });
      sc.tweens.add({ targets: s, alpha: 0, delay: 900, duration: 600, onComplete: () => s.destroy() });
    }
    // the three heads rise out of it, fanned left, middle, right (fire, ice, poison)
    const imgs: Phaser.GameObjects.Image[] = [];
    const k = light ? 0.75 : 1.2;
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * (light ? 130 : 190);
      const h = this.img(o.x + dx, o.y - 40, `pk_houndhead${i}`).setScale(k * 0.4).setAlpha(0).setAngle((i - 1) * 14);
      sc.tweens.add({ targets: h, alpha: 1, y: o.y - (i === 1 ? 330 : 280) * (light ? 0.8 : 1), scale: k, duration: 260, delay: i * 40, ease: 'Back.Out' });
      imgs.push(h);
    }
    this.heads.set(b, imgs);
    clockOf(sc).after(1250, () => {
      sc.tweens.add({ targets: imgs, alpha: 0, y: '-=30', duration: 360, onComplete: () => { for (const h of imgs) h.destroy(); } });
      this.heads.delete(b);
    });
    if (this.every('crownQuip', 2)) a.quip(o.x, o.y - (light ? 400 : 500), 'TRIPLE CROWN!', look.css, light ? 34 : 44);
    a.sfx('sfx_cerberus_growl', { volume: light ? 0.25 : 0.42, throttle: 400 });
    for (const p of b.pies) pizzaPic(p).perkFired({ quip: false });
  }

  barkHit(b: Bark, i: number, f: FootState): void {
    const a = this.a;
    const sc = this.sc;
    const light = b.light;
    const col = HEAD_COL[i % 3];
    // the head lunges at its foot, jaws first, then pulls back
    const h = this.heads.get(b)?.[i];
    if (h?.active) {
      const hx = h.x;
      const hy = h.y;
      const tx = hx + (f.cx - hx) * 0.35;
      const ty = hy + (f.cy - hy) * 0.35;
      sc.tweens.add({ targets: h, x: tx, y: ty, scale: h.scale * 1.18, duration: 90, yoyo: true, ease: 'Quad.Out', onComplete: () => h.active && h.setPosition(hx, hy) });
    }
    footPic(f).flash(col, 110);
    a.fx.ring(f.cx, f.cy, col, light ? 0.8 : 1.2, 0.5);
    for (let k = 0; k < (light ? 3 : 7); k++) {
      const an = crand() * TAU;
      const s = this.img(f.cx, f.cy, i === 1 ? 'pk_threadspark' : 'crumb2', false).setBlendMode(ADD).setTint(col).setScale(0.4 + crand() * 0.4);
      sc.tweens.add({ targets: s, x: f.cx + Math.cos(an) * (50 + crand() * 50), y: f.cy + Math.sin(an) * (40 + crand() * 40), alpha: 0, duration: 340 + crand() * 160, onComplete: () => s.destroy() });
    }
    // its eyes flash on the foot
    const eyes = this.img(f.cx, f.cy - 30, `pk_embereyes${i % 3}`).setBlendMode(ADD).setScale(light ? 0.8 : 1.1).setAlpha(0.95);
    sc.tweens.add({ targets: eyes, alpha: 0, scale: eyes.scale * 1.4, duration: 420, onComplete: () => eyes.destroy() });
    if (this.every(`bark${i}`, 0.5)) a.quip(f.cx, Math.max(380, f.cy + 40), 'BARK!', ['#ff9a5a', '#9ae6ff', '#b8ff8a'][i % 3], light ? 22 : 28);
    a.sfx('sfx_cerberus_bark', { volume: light ? 0.25 : 0.4, rate: [0.95, 1.05, 1.15][i % 3] + crand() * 0.05, throttle: 60 });
    a.sfx(HEAD_SFX[i % 3], { volume: light ? 0.12 : 0.2, throttle: 120 });
    // (one shake for the bark, on the last head: the camera's shake draws on the gameplay random sequence)
    if (i === b.heads.length - 1) a.shake(light ? 60 : 110, light ? 0.002 : 0.0035);
  }

  clear(): void {
    for (const [, L] of this.looks) {
      L.crack?.destroy();
      for (const s of L.snakes) s.destroy();
    }
    this.looks.clear();
    for (const [, T] of this.threads) {
      T.g.destroy();
      T.mark.destroy();
    }
    this.threads.clear();
    for (const [, hs] of this.heads) for (const h of hs) h.destroy();
    this.heads.clear();
  }
}
