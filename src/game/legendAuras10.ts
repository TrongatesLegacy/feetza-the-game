// Act 10's Legendaries' auras and signatures on the table (docs/pizza-plan.md, section 22), plugged into the living
// pizzas' hooks (AURAS and SIGNATURES in src/game/pizzaAlive.ts) like the earlier acts' (src/game/legendAuras*.ts).
// Each stays round and under the pie: glows and lights under the plate, what circles or rises round it between the
// plate and the pie (passing behind it), so the face, slices, labels, freshness bar and shield always draw over it.
// Calm (reduced motion) and basic (low graphics) still show it, quieter; a stale or perk-frozen pie's aura dims.
// Cosmetic: crand().
//
// - The Proprietor's Deed: floating gold coins and a ledger glow: his gold light under the plate on a violet ring,
//   gold coins rising off the plate's back, turning as they go, a glint of gold now and then.
// - Oven Between Worlds: a swirling portal: the vortex turning behind the pie in the colours of the Legendary whose
//   power it holds this wave (its own violet before it has borrowed one), that Legendary's slice turning small in
//   its eye, sparks winding in to it; the fire's orange under the plate.
// - The Very First Slice: a sunrise glow and rising embers: the dawn's warm light under the plate and behind the
//   pie, a fan of its rays slowly turning there, embers rising off the plate; once its last stand is spent, the
//   rays are paler (the sun is up).

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import { legendLook } from './legendary';
import { ensure10 } from './legendView10';
import { AURAS, SIGNATURES, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';
import { WORLDS_POOL } from '../core/pizzaBorrow';
import { PIZZA_BY_PERK } from '../content/pizzaData';
import { ensurePizzaArt } from './assets';

const ADD = Phaser.BlendModes.ADD;
const TAU = Math.PI * 2;

interface Mote {
  img: Phaser.GameObjects.Image;
  t: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  s0: number;
  s1: number;
  a: number;
  ph: number;
}

const mote = (img: Phaser.GameObjects.Image): Mote => ({ img: img.setVisible(false), t: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, s0: 0, s1: 0, a: 0, ph: 0 });
const free = (ms: Mote[]) => ms.find((m) => m.t >= m.life);

function stepMotes(ms: Mote[], dt: number, q = 1, spin = false): void {
  for (const m of ms) {
    if (m.t >= m.life) {
      m.img.setVisible(false);
      continue;
    }
    m.t += dt;
    const u = Math.min(1, m.t / m.life);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const s = m.s0 + (m.s1 - m.s0) * u;
    // (a coin turns as it rises: its face edge-on and back)
    const sx = spin ? s * Math.max(0.08, Math.abs(Math.cos(m.t * 3 + m.ph))) : s;
    m.img
      .setVisible(true)
      .setPosition(m.x, m.y)
      .setScale(sx, s)
      .setAlpha(q * m.a * Math.sin(Math.PI * Math.min(1, u * 1.1)));
  }
}

/** A mote rising off the plate's back half (behind the pie). */
function rise(m: Mote, f: AuraFrame, s: number, speed: number, size: number, life: number): void {
  const a = Math.PI + crand() * Math.PI;
  m.x = Math.cos(a) * f.prx * (0.7 + crand() * 0.4);
  m.y = -4 + Math.sin(a) * f.pry * (0.8 + crand() * 0.3);
  m.vx = (crand() - 0.5) * 12 * s;
  m.vy = -speed * (0.7 + crand() * 0.6) * s;
  m.t = 0;
  m.life = life * (0.7 + crand() * 0.6);
  m.s0 = size * (0.7 + crand() * 0.5) * s;
  m.s1 = m.s0 * 0.7;
  m.a = 0.9;
  m.ph = crand() * 6;
}

// ════════════════════════════ The Proprietor's Deed ════════════════════════════

AURAS.proprietorsdeed = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure10(sc);
  const look = legendLook('proprietorsdeed');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.22);
  const ring = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0x6a5aa8).setAlpha(0.3);
  const gilt = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const coins: Mote[] = Array.from({ length: 7 }, () => mote(sc.add.image(0, 0, 'pk_deedcoin')));
  const glints: Mote[] = Array.from({ length: 4 }, () => mote(sc.add.image(0, 0, 'pk_goldglint').setBlendMode(ADD)));
  c.under.add([glow, ring, gilt]);
  c.mid.add([...coins.map((m) => m.img), ...glints.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let gl = 0;
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const br = calm ? 0 : Math.sin(t * 1.3);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.2 + 0.05 * br + 0.35 * flare));
      ring.setPosition(0, -4).setScale((f.prx * 2.35) / 256, (f.pry * 2.4) / 256).setAlpha(q * (0.28 + 0.1 * flare));
      // (the gilt edge: a slow shimmer running round)
      gilt.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.14 + 0.08 * Math.max(0, Math.sin(t * 2.2)) + 0.3 * flare));
      acc += dt * (calm ? 0.3 : 0.9 + 4 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(coins);
        if (!m) break;
        rise(m, f, s, 20, 0.34, 2.4);
      }
      stepMotes(coins, dt, q, !calm);
      gl += dt * (calm ? 0.2 : 0.8) * q;
      while (gl >= 1) {
        gl -= 1;
        const m = free(glints);
        if (!m) break;
        rise(m, f, s, 6, 0.4, 0.7);
      }
      stepMotes(glints, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (!lastF || lastF.calm) return;
      for (let i = 0; i < Math.round(3 * k); i++) {
        const m = free(coins);
        if (!m) break;
        rise(m, lastF, c.s(), 60, 0.4, 1.2);
      }
    },
    setVisible(v) {
      for (const o of [glow, ring, gilt]) o.setVisible(v);
      if (!v) for (const m of [...coins, ...glints]) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ Oven Between Worlds ════════════════════════════

/** The Legendary whose power an oven holds now (its pizza's id), from its flags; '' before it has borrowed one. */
function borrowedId(flags: Record<string, number | boolean>): string {
  if (flags.worlds === undefined) return '';
  return PIZZA_BY_PERK[WORLDS_POOL[Number(flags.worlds) % WORLDS_POOL.length]]?.id ?? '';
}

AURAS.ovenbetweenworlds = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure10(sc);
  const own = legendLook('ovenbetweenworlds');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(0xff7a2a).setBlendMode(ADD).setAlpha(0.22);
  const rim = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(own.col).setBlendMode(ADD).setAlpha(0.22);
  // the vortex behind the pie: two swirls turning against each other, and the borrowed slice in its eye
  const sw = sc.add.image(0, 0, 'pk_ovenswirl').setBlendMode(ADD);
  const sw2 = sc.add.image(0, 0, 'pk_ovenswirl').setBlendMode(ADD);
  let slice: Phaser.GameObjects.Image | null = null;
  const sparks: Mote[] = Array.from({ length: 8 }, () => mote(sc.add.image(0, 0, 'pk_portalspark').setBlendMode(ADD)));
  c.under.add([glow, rim]);
  c.mid.add([sw, sw2, ...sparks.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let held = '-';
  let col = own.col;
  let col2 = own.col2;
  const sync = () => {
    const id = borrowedId(c.flags());
    if (id === held) return;
    held = id;
    const look = id ? legendLook(id) : own;
    col = look.col;
    col2 = look.col2;
    sw.setTint(col);
    sw2.setTint(col2);
    rim.setTint(col);
    for (const m of sparks) m.img.setTint(crand() < 0.5 ? col : col2);
    slice?.destroy();
    slice = null;
    if (id) {
      ensurePizzaArt(id);
      if (sc.textures.exists(`slice_${id}`)) {
        slice = sc.add.image(0, 0, `slice_${id}`);
        c.mid.add(slice);
      }
    }
    flare = Math.max(flare, 0.8);
  };
  return {
    update(dt, f) {
      sync();
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.1);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const fk = calm ? 0 : 0.05 * Math.sin(t * 6) * Math.sin(t * 1.7);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.22 + fk + 0.3 * flare));
      rim.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.2 + 0.25 * flare));
      // the vortex sits behind the pie's back, its lower half hidden by the pie
      const px = 0;
      const py = -f.ry * 1.05;
      const k = (f.rx * 1.6) / 256;
      const spin = calm ? 0 : t;
      sw.setPosition(px, py).setScale(k * (1 + 0.15 * flare), k * 0.8 * (1 + 0.15 * flare)).setRotation(-spin * 0.9).setAlpha(q * (0.8 + 0.2 * flare));
      sw2.setPosition(px, py).setScale(k * 0.8, k * 0.64).setRotation(spin * 0.6 + 1).setAlpha(q * (0.65 + 0.25 * flare));
      if (slice) {
        const a = calm ? 0 : t * 0.8;
        slice.setPosition(px + Math.cos(a) * f.rx * 0.12, py - f.ry * 0.18 + Math.sin(a) * f.ry * 0.05).setScale(0.16 * s).setRotation(Math.sin(t * 1.3) * 0.25).setAlpha(q * 0.95);
      }
      // sparks winding in to its eye
      acc += dt * (calm ? 0.3 : 2 + 5 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(sparks);
        if (!m) break;
        const an = crand() * TAU;
        const rr = f.rx * (0.55 + crand() * 0.2);
        m.x = px + Math.cos(an) * rr;
        m.y = py + Math.sin(an) * rr * 0.6;
        m.vx = (px - m.x) * 0.9;
        m.vy = (py - m.y) * 0.9;
        m.t = 0;
        m.life = 0.9 + crand() * 0.4;
        m.s0 = 0.4 * s;
        m.s1 = 0.12 * s;
        m.a = 0.9;
      }
      stepMotes(sparks, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
    },
    setVisible(v) {
      for (const o of [glow, rim, sw, sw2]) o.setVisible(v);
      slice?.setVisible(v);
      if (!v) for (const m of sparks) m.img.setVisible(false);
    },
    destroy() {
      slice?.destroy();
    },
  };
};

// ════════════════════════════ The Very First Slice ════════════════════════════

AURAS.veryfirstslice = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure10(sc);
  const look = legendLook('veryfirstslice');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.25);
  const dawn = sc.add.image(0, 0, 'glow').setTint(0xff7a4a).setBlendMode(ADD).setAlpha(0.2);
  const rim = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col2).setBlendMode(ADD).setAlpha(0.2);
  // the dawn's rays fanning up behind the pie
  const rays = sc.add.image(0, 0, 'pk_dawnrays').setOrigin(0.5, 1).setBlendMode(ADD).setTint(0xffd27a);
  const embers: Mote[] = Array.from({ length: 9 }, () => mote(sc.add.image(0, 0, 'pk_dawnember').setBlendMode(ADD)));
  c.under.add([glow, rim]);
  c.mid.add([dawn, rays, ...embers.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      // (its last stand spent: the sun is up, the dawn's rays paler)
      const up = c.flags().firstSpent ? 0.55 : 1;
      const br = calm ? 0 : Math.sin(t * 0.9);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.24 + 0.05 * br + 0.35 * flare));
      rim.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.18 + 0.3 * flare));
      dawn.setPosition(0, f.cy - f.ry * 0.85).setScale((f.rx * 2.8) / 256, (f.ry * 1.6) / 256).setAlpha(q * up * (0.3 + 0.06 * br + 0.3 * flare));
      rays.setPosition(0, f.cy - f.ry * 0.35).setScale((f.rx * 2.1) / 256, (f.ry * 1.5) / 256).setRotation(calm ? 0 : Math.sin(t * 0.35) * 0.06).setAlpha(q * up * (0.22 + 0.06 * br + 0.3 * flare));
      acc += dt * (calm ? 0.4 : 1.8 + 6 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(embers);
        if (!m) break;
        rise(m, f, s, 30, 0.42, 1.6);
      }
      stepMotes(embers, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (!lastF || lastF.calm) return;
      for (let i = 0; i < Math.round(4 * k); i++) {
        const m = free(embers);
        if (!m) break;
        rise(m, lastF, c.s(), 70, 0.5, 0.9);
      }
    },
    setVisible(v) {
      for (const o of [glow, rim, dawn, rays]) o.setVisible(v);
      if (!v) for (const m of embers) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ signatures ════════════════════════════

/** A soft pulse of its light spreading over the table round it, under the plate. */
function pulse(c: SigCtx, col: number, k = 1): void {
  const u = c.under;
  if (!u || !u.active) return;
  const sc = c.scene;
  const g = sc.add.image(0, -4 * c.s, 'glow').setTint(col).setBlendMode(ADD).setAlpha(0.5 * k).setScale((300 * c.s) / 256, (150 * c.s) / 256);
  const r = sc.add.image(0, 0, 'ring').setTint(col).setBlendMode(ADD).setAlpha(0.7 * k).setScale((240 * c.s) / 256, (120 * c.s) / 256);
  u.add([g, r]);
  sc.tweens.add({ targets: g, scaleX: (720 * c.s) / 256, scaleY: (330 * c.s) / 256, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => g.destroy() });
  sc.tweens.add({ targets: r, scaleX: (820 * c.s) / 256, scaleY: (380 * c.s) / 256, alpha: 0, duration: 600, ease: 'Quad.Out', onComplete: () => r.destroy() });
}

SIGNATURES.proprietorsdeed = {
  stomp(c) {
    pulse(c, legendLook('proprietorsdeed').col, c.light ? 0.6 : 1);
    // his coins jingle
    audio.sfx('sfx_hero_coins', { volume: c.light ? 0.12 : 0.22, rate: 1.1, throttle: 500 });
  },
  fire(c) {
    pulse(c, 0xfff3b0, 0.7);
  },
};

SIGNATURES.ovenbetweenworlds = {
  stomp(c) {
    // a ripple of the vortex's violet, then the fire's orange
    const n = c.calm ? 1 : 2;
    for (let i = 0; i < n; i++) clockOf(c.scene).after(i * 100, () => pulse(c, i ? 0xff9a3a : legendLook('ovenbetweenworlds').col, (c.light ? 0.5 : 0.85) * (1 - i * 0.3)));
    audio.sfx('sfx_finale_warp', { volume: c.light ? 0.08 : 0.15, rate: 1.5, throttle: 600 });
  },
  fire(c) {
    pulse(c, 0xf4eaff, 0.75);
  },
};

SIGNATURES.veryfirstslice = {
  stomp(c) {
    pulse(c, legendLook('veryfirstslice').col, c.light ? 0.6 : 1);
    // the first oven's fire crackles
    audio.sfx('sfx_soleunbound_fire', { volume: c.light ? 0.08 : 0.15, rate: 1.4, throttle: 600 });
  },
  fire(c) {
    pulse(c, 0xfff4d8, 0.8);
  },
};
