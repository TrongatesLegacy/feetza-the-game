// Act 5's Legendaries' auras and signatures on the table (docs/pizza-plan.md, section 16), plugged into the living
// pizzas' hooks (AURAS and SIGNATURES in src/game/pizzaAlive.ts) like the earlier acts' (src/game/legendAuras*.ts).
// Each stays round and under the pie: glows and lights under the plate, what circles or rises round it between the
// plate and the pie (passing behind it), so the face, slices, labels, freshness bar and shield always draw over it.
// Calm (reduced motion) and basic (low graphics) still show it, quieter; a stale or perk-frozen pie's aura dims.
// Cosmetic: crand().
//
// - Queen's Glide: the rink's mirror ball overhead, its spots of coloured light sweeping round the table under the
//   pie (pink, cyan, gold), a neon rim breathing round the plate, sparkles twinkling at its edge.
// - Brain Freeze: a frosty pink glow, a ring of frost round the plate, snowflakes swirling round it in a slow vortex
//   and a cold breath drifting off it.
// - Kraken's Hoard: lantern light and a slow wine-dark shimmer on the water under it, the Kraken's tentacle rising
//   behind the pie, swaying, and the hoard at the plate's edge: a doubloon for every wave it's gone unstomped.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { legendLook } from './legendary';
import { ensure5 } from './legendView5';
import { AURAS, SIGNATURES, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';

const ADD = Phaser.BlendModes.ADD;
const NEON = [0xff3fa4, 0x39f3ff, 0xffd23f];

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
  spin: number;
}

const mote = (img: Phaser.GameObjects.Image): Mote => ({ img: img.setVisible(false), t: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, s0: 0, s1: 0, a: 0, ph: 0, spin: 0 });
const free = (ms: Mote[]) => ms.find((m) => m.t >= m.life);

function stepMotes(ms: Mote[], dt: number, sway = 0, q = 1): void {
  for (const m of ms) {
    if (m.t >= m.life) {
      m.img.setVisible(false);
      continue;
    }
    m.t += dt;
    const u = Math.min(1, m.t / m.life);
    m.x += (m.vx + Math.sin(m.t * 2.2 + m.ph) * sway) * dt;
    m.y += m.vy * dt;
    m.img
      .setVisible(true)
      .setPosition(m.x, m.y)
      .setScale(m.s0 + (m.s1 - m.s0) * u)
      .setRotation(m.img.rotation + m.spin * dt)
      .setAlpha(q * m.a * Math.sin(Math.PI * Math.min(1, u * 1.1)));
  }
}

// ════════════════════════════ Queen's Glide ════════════════════════════

AURAS.queensglide = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure5(sc);
  const look = legendLook('queensglide');
  // the rink's neon glow, and its rim breathing round the plate
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.28);
  const cool = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.14);
  const rim = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col).setBlendMode(ADD).setAlpha(0.25);
  // the mirror ball's spots sweeping round the table
  const spots = Array.from({ length: 12 }, (_, i) => ({ img: sc.add.image(0, 0, 'glow').setTint(NEON[i % 3]).setBlendMode(ADD), a: (i / 12) * Math.PI * 2 + crand() * 0.3, r: 1.05 + crand() * 0.5, k: 0.07 + crand() * 0.05 }));
  const twinkles: Mote[] = Array.from({ length: 8 }, () => mote(sc.add.image(0, 0, 'pk_sparkle').setBlendMode(ADD)));
  c.under.add([cool, glow, ...spots.map((o) => o.img), rim]);
  c.mid.add(twinkles.map((m) => m.img));
  let t = crand() * 10;
  let spin = crand() * 6;
  let flare = 0;
  let acc = 0;
  let lastF: AuraFrame | null = null;
  const twinkle = (f: AuraFrame, burst: boolean) => {
    const m = free(twinkles);
    if (!m) return;
    const s = c.s();
    const a = crand() * Math.PI * 2;
    m.x = Math.cos(a) * f.prx * (1.0 + crand() * 0.15);
    m.y = -4 + Math.sin(a) * f.pry * (1.0 + crand() * 0.15) - (burst ? 10 * s : 0);
    m.vx = burst ? Math.cos(a) * 60 * s : 0;
    m.vy = burst ? -30 * s : -4 * s;
    m.t = 0;
    m.life = burst ? 0.6 : 0.5 + crand() * 0.5;
    m.s0 = (0.25 + crand() * 0.2) * s;
    m.s1 = m.s0 * 0.4;
    m.a = 0.9;
    m.ph = 0;
    m.spin = (crand() - 0.5) * 3;
    m.img.setTint(NEON[Math.floor(crand() * 3)]);
  };
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      const s = c.s();
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      const q = f.quiet ? 0.45 : 1;
      spin += dt * (calm ? 0.1 : 0.45 + 2.2 * flare);
      const br = calm ? 0 : Math.sin(t * 1.6);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.3 + 0.05 * br + 0.3 * flare));
      cool.setPosition(f.prx * 0.35, -2).setScale((f.prx * 2.2) / 256, (f.pry * 2.2) / 256).setAlpha(q * (0.14 + 0.05 * Math.sin(t * 1.1 + 1) + 0.15 * flare));
      rim.setPosition(0, -4).setScale((f.prx * 2.2 * (1 + 0.02 * br)) / 256, (f.pry * 2.25 * (1 + 0.02 * br)) / 256).setAlpha(q * (0.22 + 0.08 * br + 0.3 * flare)).setTint(NEON[Math.floor(t * 0.5) % 2]);
      // (the spots go round together, as the ball turns, each at its own distance; they flick on and off as they pass
      // the ball's gaps)
      for (const o of spots) {
        const a = o.a + spin;
        const x = Math.cos(a) * f.prx * o.r;
        const y = -4 + Math.sin(a) * f.pry * o.r;
        const on = calm ? 0.7 : 0.55 + 0.45 * Math.sin(t * 3 + o.a * 5);
        o.img.setPosition(x, y).setScale(o.k * s * 4, o.k * s * 2.2).setAlpha(q * on * (0.5 + 0.4 * flare));
      }
      acc += dt * (calm ? 0.6 : 2.4 + 6 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        twinkle(f, false);
      }
      stepMotes(twinkles, dt, 0, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (lastF && !lastF.calm) for (let i = 0; i < Math.round(5 * k); i++) twinkle(lastF, true);
    },
    setVisible(on) {
      for (const o of [glow, cool, rim, ...spots.map((x) => x.img)]) o.setVisible(on);
      if (!on) for (const m of twinkles) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ Brain Freeze ════════════════════════════

AURAS.brainfreeze = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure5(sc);
  const look = legendLook('brainfreeze');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.26);
  const cold = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.16);
  const frost = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0xe8f4ff).setBlendMode(ADD).setAlpha(0.3);
  // snowflakes swirling round it in a slow vortex (each on its own orbit, rising a little and drifting back)
  const flakes = Array.from({ length: 14 }, (_, i) => ({ img: sc.add.image(0, 0, 'pk_snowflake'), a: (i / 14) * Math.PI * 2, r: 1.02 + crand() * 0.35, h: crand(), sp: 0.4 + crand() * 0.4, k: 0.22 + crand() * 0.2, rot: crand() * 6 }));
  const breath: Mote[] = Array.from({ length: 8 }, () => mote(sc.add.image(0, 0, 'glow').setTint(0xf4f8ff)));
  c.under.add([cold, glow, frost]);
  c.mid.add([...flakes.map((o) => o.img), ...breath.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  const puff = (f: AuraFrame) => {
    const m = free(breath);
    if (!m) return;
    const s = c.s();
    const a = Math.PI * (0.15 + crand() * 0.7);
    m.x = Math.cos(a) * f.prx * 0.95;
    m.y = -4 + Math.sin(a) * f.pry * 0.9;
    m.vx = Math.cos(a) * 8 * s;
    m.vy = 10 * s;
    m.t = 0;
    m.life = 1.8 + crand();
    m.s0 = 0.12 * s;
    m.s1 = 0.3 * s;
    m.a = 0.18;
    m.ph = crand() * 6;
    m.spin = 0;
  };
  return {
    update(dt, f) {
      const calm = f.calm || f.basic;
      const s = c.s();
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      const q = f.quiet ? 0.45 : 1;
      const br = calm ? 0 : Math.sin(t * 1.2);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.28 + 0.04 * br + 0.3 * flare));
      cold.setPosition(0, -2).setScale((f.prx * 2.1) / 256, (f.pry * 2.1) / 256).setAlpha(q * (0.16 + 0.04 * br + 0.25 * flare));
      frost.setPosition(0, -4).setScale((f.prx * 2.2) / 256, (f.pry * 2.25) / 256).setAlpha(q * (0.3 + 0.08 * br + 0.35 * flare));
      for (const o of flakes) {
        o.a += dt * (calm ? 0.1 : o.sp * (1 + 3 * flare));
        o.h = (o.h + dt * (calm ? 0.04 : 0.12)) % 1;
        o.rot += dt * (calm ? 0.2 : 1);
        const x = Math.cos(o.a) * f.prx * o.r;
        const y = -4 + Math.sin(o.a) * f.pry * o.r - o.h * 50 * s;
        // (behind the pie at the back: the mid layer draws under the pie, so they pass behind it)
        o.img.setPosition(x, y).setScale(o.k * s).setRotation(o.rot).setAlpha(q * 0.85 * Math.sin(Math.PI * o.h));
      }
      acc += dt * (calm ? 0.4 : 1.4) * q;
      while (acc >= 1) {
        acc -= 1;
        puff(f);
      }
      stepMotes(breath, dt, calm ? 1 : 4, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      // the flakes whirl up
      for (const o of flakes) o.h = Math.min(0.5, o.h);
    },
    setVisible(on) {
      for (const o of [glow, cold, frost, ...flakes.map((x) => x.img)]) o.setVisible(on);
      if (!on) for (const m of breath) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ Kraken's Hoard ════════════════════════════

/** Where each doubloon sits in the hoard (local to its pile's foot, in plate radii): a little heap, bottom first. */
const PILE: [number, number, number][] = [
  [0, 0, 0], [0.16, 0.02, 0.4], [-0.15, 0.03, -0.3], [0.07, -0.08, 0.2], [-0.06, -0.09, -0.5], [0.24, -0.05, 0.6], [-0.22, -0.04, 0.1], [0.01, -0.17, 0], [0.13, -0.15, -0.3], [-0.1, -0.16, 0.4],
];

AURAS.krakenshoard = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure5(sc);
  const look = legendLook('krakenshoard');
  // the lantern's light and the wine-dark water under the plate, shimmering in slow rings
  const deep = sc.add.image(0, 0, 'glow').setTint(0x3a1460).setBlendMode(ADD).setAlpha(0.3);
  const lamp = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.24);
  const ripples = Array.from({ length: 3 }, (_, i) => ({ img: sc.add.image(0, 0, 'ring').setTint(i % 2 ? 0x9a5ad8 : 0x5a3ad0).setBlendMode(ADD), ph: i / 3 }));
  // the tentacle rising behind the pie, swaying
  const arm = sc.add.image(0, 0, 'pk_tentacle').setOrigin(0.5, 1);
  // the hoard at the plate's edge, and its glints
  const coins = PILE.map(() => sc.add.image(0, 0, 'pk_coin').setVisible(false));
  const gleam = sc.add.image(0, 0, 'pk_sparkle').setBlendMode(ADD).setTint(0xfff2b0).setAlpha(0);
  c.under.add([deep, lamp, ...ripples.map((o) => o.img)]);
  c.mid.add([arm, ...coins, gleam]);
  let t = crand() * 10;
  let flare = 0;
  let lash = 0;
  let glintT = 1 + crand() * 2;
  return {
    update(dt, f) {
      const calm = f.calm || f.basic;
      const s = c.s();
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      lash = Math.max(0, lash - dt * 2.2);
      const q = f.quiet ? 0.45 : 1;
      const br = calm ? 0 : Math.sin(t * 0.8);
      deep.setPosition(0, -2).setScale((f.prx * 3) / 256, (f.pry * 3.1) / 256).setAlpha(q * (0.3 + 0.05 * br));
      lamp.setPosition(-f.prx * 0.25, -6).setScale((f.prx * 2.3) / 256, (f.pry * 2.5) / 256).setAlpha(q * (0.24 + 0.04 * Math.sin(t * 2.3) + 0.3 * flare));
      for (const o of ripples) {
        const u = calm ? 0.5 : (t * 0.16 + o.ph) % 1;
        o.img.setPosition(0, -2).setScale((f.prx * (2.0 + 0.8 * u)) / 256, (f.pry * (2.0 + 0.8 * u)) / 256).setAlpha(q * 0.16 * Math.sin(Math.PI * u) * (1 + 1.5 * flare));
      }
      // the tentacle: behind the pie at its back right, swaying; it lashes up when the pie's stomped
      const sway = calm ? 0 : Math.sin(t * 0.9) * 0.12 + Math.sin(t * 2.1) * 0.03;
      arm.setPosition(f.rx * 0.58, f.cy - f.ry * 0.45).setScale(0.6 * s * (1 + 0.15 * lash), 0.6 * s * (1 + 0.5 * lash)).setRotation(0.18 + sway - lash * 0.3).setAlpha(q);
      // the hoard: a doubloon a wave, at the plate's front left edge
      const n = Math.max(0, Math.min(PILE.length, Number(c.flags().hoard ?? 0)));
      const px = -f.prx * 1.02;
      const py = -4 + f.pry * 0.32;
      for (let i = 0; i < coins.length; i++) {
        const [dx, dy, r] = PILE[i];
        coins[i].setVisible(i < n).setPosition(px + dx * f.prx, py + dy * f.prx).setScale(0.5 * s, 0.36 * s).setRotation(r * 0.3).setAlpha(q);
      }
      // a gleam on it now and then
      glintT -= dt;
      if (n > 0 && glintT <= 0 && !calm) {
        glintT = 1.4 + crand() * 2;
        const [dx, dy] = PILE[Math.floor(crand() * n)];
        gleam.setPosition(px + dx * f.prx, py + dy * f.prx - 4 * s).setScale(0.4 * s).setAlpha(1);
      }
      gleam.setAlpha(Math.max(0, gleam.alpha - dt * 2.5) * q).setRotation(gleam.rotation + dt);
    },
    flare(k) {
      flare = Math.max(flare, k);
      lash = Math.max(lash, k);
    },
    setVisible(on) {
      for (const o of [deep, lamp, arm, gleam, ...ripples.map((x) => x.img)]) o.setVisible(on);
      if (!on) for (const o of coins) o.setVisible(false);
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

SIGNATURES.queensglide = {
  stomp(c) {
    pulse(c, legendLook('queensglide').col, c.light ? 0.6 : 1);
    if (!c.calm) pulse(c, 0x39f3ff, c.light ? 0.35 : 0.6);
    // a skate's spin on the ice
    audio.sfx('sfx_iceskate_axel', { volume: c.light ? 0.25 : 0.4, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xffd6f0, 0.7);
  },
};

SIGNATURES.brainfreeze = {
  stomp(c) {
    pulse(c, legendLook('brainfreeze').col, c.light ? 0.6 : 1);
    pulse(c, 0xe0f0ff, c.light ? 0.4 : 0.7);
    // a cold crackle
    audio.sfx('sfx_frostchill', { volume: c.light ? 0.25 : 0.4, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xe0f0ff, 0.9);
  },
};

SIGNATURES.krakenshoard = {
  stomp(c) {
    pulse(c, 0x9a5ad8, c.light ? 0.6 : 1);
    // the water slaps
    audio.sfx('sfx_smack_water_1', { volume: c.light ? 0.25 : 0.4, throttle: 400 });
  },
  fire(c) {
    pulse(c, legendLook('krakenshoard').col, 0.8);
  },
};
