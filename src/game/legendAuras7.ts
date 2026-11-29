// Act 7's Legendaries' auras and signatures on the table (docs/pizza-plan.md, section 19), plugged into the living
// pizzas' hooks (AURAS and SIGNATURES in src/game/pizzaAlive.ts) like the earlier acts' (src/game/legendAuras*.ts).
// Each stays round and under the pie: glows and lights under the plate, what circles or rises round it between the
// plate and the pie (passing behind it), so the face, slices, labels, freshness bar and shield always draw over it.
// Calm (reduced motion) and basic (low graphics) still show it, quieter; a stale or perk-frozen pie's aura dims.
// Cosmetic: crand().
//
// - Doom Gauntlet: crackling green energy: a toxic glow under the plate, a ring of energy turning under it with black
//   krackle riding in it, sparks of krackle popping off the plate's edge and arcs flicking up.
// - Star-Spangled Crust: a spinning shield rim: Captain Pizzeria's red, white and blue rings turning under the plate,
//   white stars running round its edge (dimmer as they pass behind the pie), a glint sweeping round.
// - Midnight Slice: rain streaks and a searchlight beam: an indigo glow under the plate, the beam sweeping slowly
//   across the table behind the pie, rain falling round it and splashing on the table; on a night stage (its flag,
//   night) the night deepens and the beam brightens.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { legendLook } from './legendary';
import { ensure7 } from './legendView7';
import { AURAS, SIGNATURES, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';

const ADD = Phaser.BlendModes.ADD;
const TAU = Math.PI * 2;
const GREEN = [0x6dff7a, 0x2ed65a, 0xe6ffe0];
const STARS = [0xffffff, 0xff5a6a, 0xa8bcff];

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
}

const mote = (img: Phaser.GameObjects.Image): Mote => ({ img: img.setVisible(false), t: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, s0: 0, s1: 0, a: 0 });
const free = (ms: Mote[]) => ms.find((m) => m.t >= m.life);

function stepMotes(ms: Mote[], dt: number, q = 1): void {
  for (const m of ms) {
    if (m.t >= m.life) {
      m.img.setVisible(false);
      continue;
    }
    m.t += dt;
    const u = Math.min(1, m.t / m.life);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.img
      .setVisible(true)
      .setPosition(m.x, m.y)
      .setScale(m.s0 + (m.s1 - m.s0) * u)
      .setAlpha(q * m.a * Math.sin(Math.PI * Math.min(1, u * 1.1)));
  }
}

// ════════════════════════════ Doom Gauntlet ════════════════════════════

AURAS.doomgauntlet = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure7(sc);
  const look = legendLook('doomgauntlet');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.26);
  const toxic = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.16);
  const ring = sc.add.image(0, 0, 'pk_shockring').setBlendMode(ADD).setAlpha(0.4);
  const ring2 = sc.add.image(0, 0, 'pk_shockring').setBlendMode(ADD).setAlpha(0.2);
  const krackle: Mote[] = Array.from({ length: 10 }, () => mote(sc.add.image(0, 0, 'pk_krackle').setBlendMode(ADD)));
  c.under.add([toxic, glow, ring2, ring]);
  c.mid.add(krackle.map((m) => m.img));
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let lastF: AuraFrame | null = null;
  const pop = (f: AuraFrame, burst: boolean) => {
    const m = free(krackle);
    if (!m) return;
    const s = c.s();
    const a = Math.PI + crand() * Math.PI;
    m.x = Math.cos(a) * f.prx * (0.95 + crand() * 0.12);
    m.y = -4 + Math.sin(a) * f.pry * (0.95 + crand() * 0.12);
    m.vx = (burst ? Math.cos(a) * 60 : (crand() - 0.5) * 10) * s;
    m.vy = -(burst ? 70 : 18 + crand() * 22) * s;
    m.t = 0;
    m.life = 0.35 + crand() * 0.4;
    m.s0 = (0.25 + crand() * 0.2) * s;
    m.s1 = m.s0 * 0.4;
    m.a = 0.95;
    m.img.setTint(GREEN[Math.floor(crand() * 3)]).setRotation(crand() * TAU);
  };
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.4);
      const q = f.quiet ? 0.45 : 1;
      // (the energy's crackle: a flicker over a slow breath)
      const fl = calm ? 0 : 0.06 * Math.sin(t * 17) * Math.sin(t * 5.3) + 0.04 * Math.sin(t * 1.3);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.26 + fl + 0.3 * flare));
      toxic.setPosition(0, -2).setScale((f.prx * 2.0) / 256, (f.pry * 2.0) / 256).setAlpha(q * (0.16 + fl + 0.2 * flare));
      ring.setPosition(0, -4).setScale((f.prx * 2.3) / 236, (f.pry * 2.3) / 236).setAlpha(q * (0.42 + fl * 2 + 0.4 * flare));
      const u = calm ? 0.5 : (t * 0.45) % 1;
      ring2.setPosition(0, -4).setScale((f.prx * (2.1 + 0.7 * u)) / 236, (f.pry * (2.1 + 0.7 * u)) / 236).setAlpha(q * 0.3 * Math.sin(Math.PI * u));
      acc += dt * (calm ? 0.6 : 3 + 8 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        pop(f, false);
      }
      stepMotes(krackle, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (lastF && !lastF.calm) for (let i = 0; i < Math.round(6 * k); i++) pop(lastF, true);
    },
    setVisible(on) {
      for (const o of [glow, toxic, ring, ring2]) o.setVisible(on);
      if (!on) for (const m of krackle) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ Star-Spangled Crust ════════════════════════════

AURAS.starspangled = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure7(sc);
  const look = legendLook('starspangled');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const blue = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.16);
  // the shield's rings under the plate, turning (seen flat on the table: squashed as the plate is)
  const shield = sc.add.image(0, 0, 'pk_starshield').setAlpha(0.42);
  const rim = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0xffffff).setBlendMode(ADD).setAlpha(0.3);
  const sweep = sc.add.image(0, 0, 'pk_starspark').setBlendMode(ADD).setAlpha(0.9);
  // white stars running round the edge
  const N = 8;
  const stars = Array.from({ length: N }, (_, i) => sc.add.image(0, 0, 'pk_starspark').setBlendMode(ADD).setTint(STARS[i % 3]));
  c.under.add([blue, glow, shield, rim]);
  c.mid.add([...stars, sweep]);
  let t = crand() * 10;
  let flare = 0;
  let spin = 0;
  return {
    update(dt, f) {
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      // (it spins faster for a moment when stomped or thrown)
      spin += dt * (calm ? 0 : 0.6 + 5 * flare);
      const br = calm ? 0 : Math.sin(t * 1.4);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.2 + 0.04 * br + 0.3 * flare));
      blue.setPosition(0, -2).setScale((f.prx * 2.0) / 256, (f.pry * 2.0) / 256).setAlpha(q * (0.14 + 0.04 * br + 0.2 * flare));
      // the shield laid flat under the plate (its turning is the stars' run round its rim: a squashed picture turned
      // would tilt off the table)
      shield.setPosition(0, -4).setScale((f.prx * 2.32) / 147, (f.pry * 2.32) / 147).setAlpha(q * (0.42 + 0.3 * flare));
      rim.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.28 + 0.06 * br + 0.4 * flare));
      for (let i = 0; i < N; i++) {
        const a = spin + (i / N) * TAU;
        const x = Math.cos(a) * f.prx * 1.13;
        const y = -4 + Math.sin(a) * f.pry * 1.13;
        const behind = Math.sin(a) < 0;
        stars[i]
          .setPosition(x, y)
          .setScale((0.32 + 0.1 * Math.sin(t * 3 + i)) * s)
          .setRotation(a)
          .setAlpha(q * (behind ? 0.3 : 0.85) * (0.8 + 0.4 * flare));
      }
      // a glint sweeping round the rim now and then
      const u = calm ? -1 : (t * 0.35) % 1;
      sweep.setVisible(u >= 0 && u < 0.3);
      if (u >= 0 && u < 0.3) {
        const a = Math.PI + (u / 0.3) * Math.PI;
        sweep.setPosition(Math.cos(a) * f.prx * 1.13, -4 + Math.sin(a) * f.pry * 1.13).setScale(0.6 * s).setAlpha(q * Math.sin((u / 0.3) * Math.PI));
      }
    },
    flare(k) {
      flare = Math.max(flare, k);
    },
    setVisible(on) {
      for (const o of [glow, blue, shield, rim, sweep, ...stars]) o.setVisible(on);
    },
    destroy() {},
  };
};

// ════════════════════════════ Midnight Slice ════════════════════════════

AURAS.midnightslice = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure7(sc);
  const look = legendLook('midnightslice');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const night = sc.add.image(0, 0, 'glow').setTint(0x2a2a70).setBlendMode(ADD).setAlpha(0.22);
  // the searchlight's beam, sweeping across the table behind the pie (laid on it from the back)
  const beam = sc.add.image(0, 0, 'pk_searchbeam').setOrigin(0.5, 1).setBlendMode(ADD).setAlpha(0.3);
  const pool = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.18);
  const rain: Mote[] = Array.from({ length: 14 }, () => mote(sc.add.image(0, 0, 'pk_rainstreak').setAngle(10)));
  const splash: Mote[] = Array.from({ length: 6 }, () => mote(sc.add.image(0, 0, 'ring').setBlendMode(ADD).setTint(0xc8d8ff)));
  c.under.add([night, glow, pool, beam]);
  c.mid.add([...rain.map((m) => m.img), ...splash.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let dark = 0;
  let lastF: AuraFrame | null = null;
  const drop = (f: AuraFrame, hard: boolean) => {
    const m = free(rain);
    if (!m) return;
    const s = c.s();
    const a = crand() * TAU;
    const rr = 1.0 + crand() * 0.35;
    const gx = Math.cos(a) * f.prx * rr;
    const gy = -4 + Math.sin(a) * f.pry * rr;
    m.x = gx + 16 * s;
    m.y = gy - (90 + crand() * 50) * s;
    m.vx = -30 * s;
    m.vy = (hard ? 420 : 300) * s;
    m.t = 0;
    m.life = (gy - m.y) / m.vy;
    m.s0 = (0.6 + crand() * 0.3) * s;
    m.s1 = m.s0;
    m.a = 0.7;
    // (where it lands, a splash ring on the table)
    const sp = free(splash);
    if (sp && crand() < 0.6) {
      sp.x = gx;
      sp.y = gy;
      sp.vx = 0;
      sp.vy = 0;
      sp.t = -m.life;
      sp.life = 0.3;
      sp.s0 = 0.04 * s;
      sp.s1 = 0.16 * s;
      sp.a = 0.6;
    }
  };
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      // (deeper on a night stage)
      const want = c.flags().night ? 1 : 0;
      dark += (want - dark) * Math.min(1, dt * 2);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const br = calm ? 0 : Math.sin(t * 0.9);
      night.setPosition(0, -2).setScale((f.prx * 3.0) / 256, (f.pry * 3.1) / 256).setAlpha(q * (0.2 + 0.14 * dark));
      glow.setPosition(0, -4).setScale((f.prx * 2.4) / 256, (f.pry * 2.7) / 256).setAlpha(q * (0.18 + 0.05 * br + 0.3 * flare));
      // the beam swings slowly from side to side behind the pie, its pool of light sliding on the table
      const sw = calm ? 0 : Math.sin(t * 0.5) * 0.55;
      beam.setPosition(0, -f.pry * 0.2).setScale((1.1 * s), (f.pry * 2.4) / 512).setRotation(sw).setAlpha(q * (0.22 + 0.16 * dark + 0.3 * flare));
      pool.setPosition(Math.sin(sw) * -f.prx * 1.3, -f.pry * 1.1).setScale((f.prx * 1.3) / 256, (f.pry * 0.6) / 256).setAlpha(q * (0.14 + 0.12 * dark + 0.2 * flare));
      acc += dt * (calm ? 1 : 5 + 5 * dark + 10 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        drop(f, flare > 0.3);
      }
      stepMotes(rain, dt, q);
      for (const m of splash) {
        if (m.t < 0) {
          m.t += dt;
          m.img.setVisible(false);
          continue;
        }
      }
      stepMotes(splash.filter((m) => m.t >= 0), dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (lastF && !lastF.calm) for (let i = 0; i < Math.round(6 * k); i++) drop(lastF, true);
    },
    setVisible(on) {
      for (const o of [glow, night, beam, pool]) o.setVisible(on);
      if (!on) for (const m of [...rain, ...splash]) m.img.setVisible(false);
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

SIGNATURES.doomgauntlet = {
  stomp(c) {
    pulse(c, legendLook('doomgauntlet').col, c.light ? 0.6 : 1);
    // the gauntlet's crackle
    audio.sfx('sfx_thanfoot_snapwind', { volume: c.light ? 0.18 : 0.3, rate: 1.4, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xe6ffe0, 0.8);
  },
};

SIGNATURES.starspangled = {
  stomp(c) {
    pulse(c, legendLook('starspangled').col, c.light ? 0.6 : 1);
    if (!c.calm) pulse(c, 0x6a8aff, c.light ? 0.35 : 0.6);
    // a ring off the shield
    audio.sfx('sfx_hero_shieldblock', { volume: c.light ? 0.2 : 0.32, rate: 1.3, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xffffff, 0.7);
  },
};

SIGNATURES.midnightslice = {
  stomp(c) {
    pulse(c, legendLook('midnightslice').col, c.light ? 0.6 : 1);
    // far-off thunder over the rooftops
    audio.sfx('sfx_thunder', { volume: c.light ? 0.12 : 0.2, rate: 1.2, throttle: 600 });
  },
  fire(c) {
    pulse(c, 0xfff2b8, 0.7);
  },
};
