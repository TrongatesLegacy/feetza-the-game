// Act 9's Legendaries' auras and signatures on the table (docs/pizza-plan.md, section 21), plugged into the living
// pizzas' hooks (AURAS and SIGNATURES in src/game/pizzaAlive.ts) like the earlier acts' (src/game/legendAuras*.ts).
// Each stays round and under the pie: glows and lights under the plate, what circles or rises round it between the
// plate and the pie (passing behind it), so the face, slices, labels, freshness bar and shield always draw over it.
// Calm (reduced motion) and basic (low graphics) still show it, quieter; a stale or perk-frozen pie's aura dims.
// Cosmetic: crand().
//
// - Gorgon's Last Look: hissing snake-shadow swirls: a pale green glare under the plate on a ring of grey stone,
//   four snake shadows swirling round the plate on the table, now and then Medusa's eyes opening behind the pie.
// - Ariadne's Thread: a glowing golden thread circling it: a warm gold light under the plate, a thread looped round
//   the plate, a bead of light running along it, gold motes drifting off; the Labyrinth's walls faint on the table.
// - Triple Crown: three ember eyes glowing in smoke: Tartarus's ember light under the plate, smoke drifting up
//   behind the pie, three pairs of eyes in it (fire, ice, poison) opening and closing in turn, embers rising.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import { legendLook } from './legendary';
import { ensure9 } from './legendView9';
import { AURAS, SIGNATURES, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';

const ADD = Phaser.BlendModes.ADD;
const TAU = Math.PI * 2;
const HEAD_COL = [0xff6a2a, 0x5ad0ff, 0x8aff5a];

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
  m.s1 = m.s0 * 0.6;
  m.a = 0.9;
}

// ════════════════════════════ Gorgon's Last Look ════════════════════════════

AURAS.gorgonlastlook = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure9(sc);
  const look = legendLook('gorgonlastlook');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const stone = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0xd8d2c0).setAlpha(0.35);
  // four snake shadows swirling round the plate, on the table (under it: the plate and the pie draw over them)
  const snakes = Array.from({ length: 4 }, () => sc.add.image(0, 0, 'pk_snakeshadow'));
  // Medusa's eyes, behind the pie, opening now and then
  const eyes = [-1, 1].map(() => sc.add.image(0, 0, 'pk_gorgoneye').setBlendMode(ADD).setAlpha(0));
  c.under.add([glow, stone, ...snakes]);
  c.mid.add(eyes);
  let t = crand() * 10;
  let flare = 0;
  let open = 0;
  let nextLook = 2 + crand() * 3;
  let lookT = 0;
  return {
    update(dt, f) {
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const br = calm ? 0 : Math.sin(t * 1.4);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.16 + 0.05 * br + 0.35 * flare));
      stone.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.3 + 0.2 * flare));
      // (calm: they lie still round the plate)
      const sp = calm ? 0 : 0.35 + 1.4 * flare;
      snakes.forEach((o, i) => {
        const a = t * sp + (i / 4) * TAU;
        const wob = calm ? 0 : Math.sin(t * 3 + i) * 0.15;
        o.setPosition(Math.cos(a) * f.prx * 1.18, -4 + Math.sin(a) * f.pry * 1.22)
          .setRotation(a + Math.PI / 2 + wob)
          .setScale(0.42 * s, 0.42 * s * (0.65 + 0.35 * Math.abs(Math.cos(a))))
          .setAlpha(q * (0.35 + 0.25 * Math.max(0, Math.sin(a)) + 0.3 * flare));
      });
      // her eyes open for a moment every few seconds (and on a flare)
      nextLook -= dt;
      if (nextLook <= 0 && !calm) {
        nextLook = 4 + crand() * 4;
        lookT = 1.1;
      }
      lookT = Math.max(0, lookT - dt);
      const want = Math.max(lookT > 0 ? 1 : 0, flare);
      open += (want - open) * Math.min(1, dt * 10);
      eyes.forEach((e, i) => e.setPosition((i ? 1 : -1) * f.rx * 0.16, -f.ry * 0.55).setScale(0.32 * s, 0.32 * s * Math.max(0.05, open)).setAlpha(q * open * 0.9));
    },
    flare(k) {
      flare = Math.max(flare, k);
    },
    setVisible(v) {
      for (const o of [glow, stone, ...snakes, ...eyes]) o.setVisible(v);
    },
    destroy() {},
  };
};

// ════════════════════════════ Ariadne's Thread ════════════════════════════

AURAS.ariadnethread = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure9(sc);
  const look = legendLook('ariadnethread');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.22);
  const walls = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0xe8d8b0).setAlpha(0.22);
  // the thread looped round the plate, drawn each frame (its back half behind the pie, its front on the table)
  const thread = sc.add.graphics().setBlendMode(ADD);
  const bead = sc.add.image(0, 0, 'pk_threadspark').setBlendMode(ADD);
  const motes: Mote[] = Array.from({ length: 8 }, () => mote(sc.add.image(0, 0, 'pk_threadspark').setBlendMode(ADD)));
  c.under.add([glow, walls, thread, bead]);
  c.mid.add(motes.map((m) => m.img));
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const br = calm ? 0 : Math.sin(t * 1.2);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.2 + 0.04 * br + 0.3 * flare));
      walls.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.55) / 256).setAlpha(q * (0.18 + 0.1 * flare));
      // a thread wound one and a bit times round, a little wobble in it, as if paid out by hand
      thread.clear();
      const n = 64;
      for (const [w, col, al] of [[5, 0xffcf4a, 0.22], [1.8, 0xffd35a, 0.85], [0.8, 0xfff0b8, 0.9]] as const) {
        thread.lineStyle(w * s, col, q * al * (0.75 + 0.25 * br + 0.3 * flare));
        thread.beginPath();
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          const a = u * TAU * 1.15 + t * (calm ? 0 : 0.25);
          const rr = 1.12 + 0.06 * u + (calm ? 0 : 0.015 * Math.sin(u * 30 + t * 2));
          const x = Math.cos(a) * f.prx * rr;
          const y = -4 + Math.sin(a) * f.pry * rr;
          if (k) thread.lineTo(x, y);
          else thread.moveTo(x, y);
        }
        thread.strokePath();
      }
      // a bead of light running along it
      const ba = (calm ? 0 : t * 1.4) % TAU;
      bead.setPosition(Math.cos(ba) * f.prx * 1.14, -4 + Math.sin(ba) * f.pry * 1.14).setScale(0.5 * s).setAlpha(q * (0.7 + 0.3 * flare));
      acc += dt * (calm ? 0.4 : 1.6 + 6 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(motes);
        if (!m) break;
        rise(m, f, s, 22, 0.34, 1.8);
      }
      stepMotes(motes, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (!lastF || lastF.calm) return;
      for (let i = 0; i < Math.round(3 * k); i++) {
        const m = free(motes);
        if (!m) break;
        rise(m, lastF, c.s(), 50, 0.42, 1.1);
      }
    },
    setVisible(v) {
      for (const o of [glow, walls, thread, bead]) o.setVisible(v);
      if (!v) for (const m of motes) m.img.setVisible(false);
    },
    destroy() {
      thread.destroy();
    },
  };
};

// ════════════════════════════ Triple Crown ════════════════════════════

AURAS.triplecrown = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure9(sc);
  const look = legendLook('triplecrown');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.22);
  const rim = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0xff8a3a).setBlendMode(ADD).setAlpha(0.25);
  // smoke drifting up behind the pie, and three pairs of eyes in it
  const smoke: Mote[] = Array.from({ length: 6 }, () => mote(sc.add.image(0, 0, 'pk_smokepuff')));
  const eyes = [0, 1, 2].map((i) => sc.add.image(0, 0, `pk_embereyes${i}`).setBlendMode(ADD).setAlpha(0));
  const embers: Mote[] = Array.from({ length: 8 }, () => mote(sc.add.image(0, 0, 'pk_threadspark').setBlendMode(ADD).setTint(0xff7a2a)));
  c.under.add([glow, rim]);
  c.mid.add([...smoke.map((m) => m.img), ...eyes, ...embers.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let sm = 0;
  const open = [0, 0, 0];
  const blink = [crand() * 3, 1 + crand() * 3, 2 + crand() * 3];
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const fk = calm ? 0 : 0.05 * Math.sin(t * 7) * Math.sin(t * 2.3);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.2 + fk + 0.35 * flare));
      rim.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.22 + fk + 0.3 * flare));
      // the smoke behind the pie
      sm += dt * (calm ? 0.3 : 1.1 + 3 * flare) * q;
      while (sm >= 1) {
        sm -= 1;
        const m = free(smoke);
        if (!m) break;
        rise(m, f, s, 18, 0.5, 2.6);
        m.a = 0.55;
        m.s1 = m.s0 * 1.6;
      }
      stepMotes(smoke, dt, q);
      // three pairs of eyes in it, each opening and closing in its own time (all open on a flare)
      eyes.forEach((e, i) => {
        blink[i] -= dt;
        if (blink[i] <= 0) blink[i] = 2.5 + crand() * 3;
        const want = calm ? 0.6 : Math.max(blink[i] > 0.8 ? 1 : 0, flare);
        open[i] += (want - open[i]) * Math.min(1, dt * 8);
        const x = (i - 1) * f.prx * 0.55;
        const y = -f.pry * (i === 1 ? 1.15 : 0.95) - f.ry * 0.9;
        e.setPosition(x, y).setScale(0.36 * s, 0.36 * s * Math.max(0.08, open[i])).setAlpha(q * open[i] * (0.75 + fk * 2));
      });
      acc += dt * (calm ? 0.4 : 2 + 6 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(embers);
        if (!m) break;
        rise(m, f, s, 34, 0.26, 1.2);
        m.img.setTint(crand() < 0.7 ? 0xff7a2a : HEAD_COL[Math.floor(crand() * 3)]);
      }
      stepMotes(embers, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (!lastF || lastF.calm) return;
      for (let i = 0; i < Math.round(4 * k); i++) {
        const m = free(embers);
        if (!m) break;
        rise(m, lastF, c.s(), 80, 0.32, 0.8);
      }
    },
    setVisible(v) {
      for (const o of [glow, rim, ...eyes]) o.setVisible(v);
      if (!v) for (const m of [...smoke, ...embers]) m.img.setVisible(false);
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

SIGNATURES.gorgonlastlook = {
  stomp(c) {
    pulse(c, legendLook('gorgonlastlook').col, c.light ? 0.6 : 1);
    // the serpents hiss
    audio.sfx('sfx_medusa_hiss', { volume: c.light ? 0.15 : 0.26, rate: 1.1, throttle: 500 });
  },
  fire(c) {
    pulse(c, 0xe6ffd0, 0.7);
  },
};

SIGNATURES.ariadnethread = {
  stomp(c) {
    // a ripple of gold, then a fainter one, like a plucked thread
    const n = c.calm ? 1 : 2;
    for (let i = 0; i < n; i++) clockOf(c.scene).after(i * 90, () => pulse(c, i ? 0xfff0b8 : legendLook('ariadnethread').col, (c.light ? 0.5 : 0.85) * (1 - i * 0.3)));
    audio.sfx('sfx_sirensong', { volume: c.light ? 0.1 : 0.18, rate: 1.5, throttle: 600 });
  },
  fire(c) {
    pulse(c, 0xfff0b8, 0.7);
  },
};

SIGNATURES.triplecrown = {
  stomp(c) {
    pulse(c, legendLook('triplecrown').col, c.light ? 0.6 : 1);
    // a low growl from the smoke
    audio.sfx('sfx_cerberus_growl', { volume: c.light ? 0.14 : 0.24, rate: 1.1, throttle: 600 });
  },
  fire(c) {
    pulse(c, 0xffc070, 0.8);
  },
};
