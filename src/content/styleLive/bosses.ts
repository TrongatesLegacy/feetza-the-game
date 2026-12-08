// How the bosses and mini-bosses of batch C move in play (src/game/liveKit.ts). Their art is in
// src/content/style/bosses*.ts. Every one of them overheats in its later phases: the heat layer glows from the sole
// up (automatic for bosses) and steam pours off it (overheat() below).

import { CX } from '../../art/feetCommon';
import { type LiveFoot, type WorldEmitter, registerLive } from '../../game/liveKit';
import { crand } from '../../systems/cosmeticRandom';
import { type DoughLive, doughLive } from './dough';
import { BIG_LOCKS, CO_DOOR_PIVOT, CO_LAMES, CO_LIP_PIVOT } from '../style/bosses';
import { drawFly } from '../style/pilot-bare';
import { JELLY_TENTS, OOZE_RUNS } from '../style/bosses-4';
import { DOUGH_CONTACT, DOUGH_STRAND, PENNANT, TICKET, saucerWithBeam } from '../style/bosses-3';
import { CROC_HOLES_LIVE, CROC_NOZZLES, KELP, RINK_WHEELS, YETI_TUFTS } from '../style/bosses-2';

const R = () => crand();
const pm = () => crand() - 0.5;

/** Steam off an overheated boss: from random points of `area` (design x, y, w, h), more and bigger as it heats. */
export function overheat(k: LiveFoot, steam: WorldEmitter, dt: number, area: [number, number, number, number], tint = 0xeef2f6, rate = 16): void {
  const h = k.heat;
  if (h < 0.05) return;
  const s = k.f.type.scale;
  steam.rate('overheat', rate * h, dt, () => {
    steam.emit(area[0] + R() * area[2], area[1] + R() * area[3], { vx: pm() * 50, vy: -70 - R() * 70 - h * 40, life: 1 + R() * 0.8, r0: 6 * s, r1: (24 + h * 18) * s, a: 0.3 + h * 0.15, tint, fade: 0.1 });
  });
}

/** A ring of dust thrown out along the sole on landing. */
export function landDust(k: LiveFoot, em: WorldEmitter, n: number, tints: number[], y = 262, spread = 100, power = 1): void {
  if (!k.landed) return;
  const s = k.f.type.scale;
  for (let i = 0, m = k.burst(n); i < m; i++) {
    const side = R() < 0.5 ? -1 : 1;
    em.emit(CX + side * R() * spread, y, { vx: side * (80 + R() * 260) * power, vy: -20 - R() * 80 * power, life: 0.7 + R() * 0.6, r0: 8 * s, r1: 30 * s, a: 0.45, tint: tints[Math.floor(R() * tints.length)], fade: 0.06 });
  }
}

const steamEm = (k: LiveFoot) => k.emitter({ frame: 'soft', curl: 60, drag: 1.1, max: 160 });

// BIGFOOT: the big side locks sway and trail; loose hairs and dust drift off the coat, every stomp throws a ring of
// dust and clods of dirt, and the toes wiggle while it hovers.
registerLive('bigfoot', {
  wiggle: true,
  rig: { swing: 0.8, squash: 1.1, breath: 1.4 },
  sway: Object.fromEntries(BIG_LOCKS.map((_, i) => [`lock${i}`, { k: 44 + i * 4, c: 4.2, gain: i < 2 ? 1.6 : -1.6, idle: 0.08, flop: i < 2 ? 1 : -1 }])),
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    dust: k.emitter({ frame: 'puff', curl: 30, drag: 1.6, below: true, max: 120 }),
    bits: k.emitter({ frame: 'flake', drag: 0.9, max: 80 }),
  }),
  tick(k, dt, { steam, dust, bits }) {
    const s = k.f.type.scale;
    bits.rate('hair', 3, dt, () => {
      bits.emit(CX - 100 + R() * 200, 40 + R() * 170, { vx: pm() * 30, vy: 10 + R() * 20, life: 1.6 + R(), r0: 3 * s, r1: 2.4 * s, a: 0.85, tint: R() < 0.5 ? 0x5a3a22 : 0x8a6038, grav: 30, spin: 3, fade: 0.08 });
    });
    landDust(k, dust, 18, [0x8a7458, 0x6a5440, 0xa89070], 262, 110, 1.2);
    if (k.landed)
      for (let i = 0, n = k.burst(10); i < n; i++) bits.emit(CX + pm() * 200, 258, { vx: pm() * 360, vy: -160 - R() * 220, life: 0.8, r0: 5 * s, r1: 4 * s, a: 1, tint: 0x4a3420, grav: 900, spin: 8, fade: 0.02 });
    overheat(k, steam, dt, [CX - 100, 0, 200, 200]);
  },
});

// KING HONK: rubbery (big squash and stretch), the bow bobs on its spring, every stomp pops a burst of confetti and
// glints sparkle over the patent leather.
const CONFETTI = [0xff3d7f, 0x39ff88, 0xffd23f, 0x3aa0ff, 0xb46bff, 0xffffff];
registerLive('clownking', {
  rig: { squash: 1.7, swing: 1.1 },
  sway: { bow: { k: 60, c: 4, gain: 1.3, idle: 0.1, flop: 1.4 } },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    confetti: k.emitter({ frame: 'flake', drag: 1.3, max: 180 }),
    glints: k.emitter({ frame: 'spark', add: true, drag: 0, max: 20 }),
  }),
  tick(k, dt, { steam, confetti, glints }) {
    const s = k.f.type.scale;
    if (k.landed)
      for (let i = 0, n = k.burst(40); i < n; i++)
        confetti.emit(CX + pm() * 260, 230 + R() * 30, { vx: pm() * 520, vy: -200 - R() * 380, life: 1.2 + R() * 0.8, r0: 5 * s, r1: 4 * s, a: 1, tint: CONFETTI[Math.floor(R() * CONFETTI.length)], grav: 520, spin: 10, fade: 0.02 });
    glints.rate('glint', 1.6, dt, () => {
      glints.emit(CX - 110 + R() * 120, 170 + R() * 50, { life: 0.35, r0: 10 * s, r1: 1 * s, a: 0.9, tint: 0xffffff, spin: 2, fade: 0.3 });
    });
    overheat(k, steam, dt, [CX - 120, 0, 240, 200]);
  },
});

// T-REX TOES: heavy: the claws flex out before it strikes (the curl), the ground shakes up dust and grit when it lands.
registerLive('trex', {
  wiggle: true,
  rig: { swing: 0.6, squash: 0.8, breath: 1.3 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    dust: k.emitter({ frame: 'puff', curl: 30, drag: 1.5, below: true, max: 140 }),
    grit: k.emitter({ frame: 'flake', drag: 0.4, max: 80 }),
  }),
  tick(k, dt, { steam, dust, grit }) {
    const s = k.f.type.scale;
    landDust(k, dust, 22, [0x9a8a6a, 0x7a6a50, 0xb8a888], 280, 110, 1.4);
    if (k.landed)
      for (let i = 0, n = k.burst(14); i < n; i++) grit.emit(CX + pm() * 180, 280, { vx: pm() * 420, vy: -200 - R() * 260, life: 0.9, r0: 4 * s, r1: 3 * s, a: 1, tint: R() < 0.5 ? 0x6a5a44 : 0x8a7a5a, grav: 1000, spin: 9, fade: 0.02 });
    overheat(k, steam, dt, [CX - 90, 0, 180, 200]);
  },
});

// THE COLOSSUS: heavy (a slow, deep squash as he lands). His front is a smooth shell of three lapped lames, the toe's
// with the furnace door set in it, each lame hinged on its top edge and hung from the one above (src/content/style/
// bosses.ts). When his slit opens (f.brain.open: src/core/bosses/act1b.ts) the whole front, door and toe included,
// folds up in one piece under his collar, its rolled lower lip throwing a shadow into the furnace, and folds back down
// when it shuts. The shell is his armour (f.brain.plates, six while whole), two plates to a lame, shed from the toe up:
// one gone springs the toe lame (and its door) loose, lifted a little and askew; two fold it away up under the instep,
// and so on up the boot. Bare iron (f.brain.bare, his last phases) each blacksmith's plate is a whole lame folding
// back down from the collar forge-hot, throwing sparks, and cooling (the shaft's first, the toe and its door last).
// They rattle on their hinges as he lands. Embers rise from the slit, and from the furnace as the shell folds away.
// Overheated, the iron glows from the sole up and steam vents from the seams.
const CO_PLATE_N = 6;
/** The front's hinge as one piece: the top of the shaft lame, under the collar. */
const CO_HINGE = CO_LAMES[0].pivot[1];
/** How far a shed lame folds (its height left: a thin strip tucked up under the one above), how far the whole front
 *  folds when the slit opens (a band of solid iron under the collar), and how far a lame sprung loose (one plate of
 *  its two gone) lifts. */
const CO_FOLDED = 0.1;
const CO_OPEN = 0.3;
const CO_SPRUNG = 0.3;
/** How far a sprung lame hangs askew (radians). */
const CO_ASKEW = 0.05;
/** The boot's half width down its height (design y, half width), and the design y where each lame is widest: a
 *  folding lame narrows to fit the boot where it has ridden up to, so it never sticks out past the silhouette. */
const CO_HALF_W: [number, number][] = [[14, 62], [60, 64], [90, 68], [116, 80], [146, 100], [170, 114], [196, 115], [230, 108], [254, 60]];
const CO_WIDEST = [98, 165, 196];
const coHalfW = (y: number): number => {
  const w = CO_HALF_W;
  if (y <= w[0][0]) return w[0][1];
  for (let i = 1; i < w.length; i++) if (y <= w[i][0]) return w[i - 1][1] + ((w[i][1] - w[i - 1][1]) * (y - w[i - 1][0])) / (w[i][0] - w[i - 1][0]);
  return w[w.length - 1][1];
};

/** Where lame t (0 the shaft … 2 the toe) sits with this many plates on: 0 down, CO_SPRUNG sprung loose, 1 folded up. */
function coLameTo(t: number, plates: number, bare: boolean): number {
  // bare iron: a blacksmith's plate is a whole lame, hung back on from the collar down
  if (bare) return t < plates ? 0 : 1;
  const on = Math.max(0, Math.min(2, plates - 2 * t));
  return on === 2 ? 0 : on === 1 ? CO_SPRUNG : 1;
}
const smooth = (x: number) => x * x * (3 - 2 * x);
const CO_LAME_NAMES = CO_LAMES.map((_, i) => `lame${i}`);
/** Every folding part (all sway parts, so each image hangs from its pivot; the tick places them). */
const CO_PART_NAMES = ['lip', 'door', ...CO_LAME_NAMES, ...CO_LAMES.map((_, i) => `lameHot${i}`)];

registerLive('colossus', {
  glow: { rate: 0.5, depth: 0.45, base: 0.5 },
  heat: {},
  rig: { swing: 0.45, squash: 0.8, breath: 0.6 },
  // (only the lames rattle on springs of their own; the door, the lip and the hot copies follow their lame)
  sway: Object.fromEntries(CO_PART_NAMES.map((name, i) => [name, name.startsWith('lame') && !name.startsWith('lameHot') ? { k: 150, c: 7, gain: 0.12, idle: 0.006, flop: i % 2 ? -0.7 : 0.7 } : { gain: 0, idle: 0 }])),
  setup: (k) => ({
    steam: steamEm(k),
    embers: k.emitter({ frame: 'ember', add: true, drag: 0.6, max: 70 }),
    dust: k.emitter({ frame: 'puff', curl: 30, drag: 1.5, below: true, max: 80 }),
    grit: k.emitter({ frame: 'flake', drag: 0.4, max: 50 }),
    /** The front's fold drive (0 shut … 1 open); each lame's own fold, where it's headed and how hot it is. */
    front: 0,
    shed: CO_LAMES.map(() => 0),
    to: CO_LAMES.map(() => 0),
    hot: CO_LAMES.map(() => 0),
    /** Each part image's own scale as placed (src/game/liveKit.ts), before the fold changes them. */
    base: {} as Record<string, { k: number }>,
  }),
  tick(k, dt, st) {
    const { steam, embers, dust, grit } = st;
    const s = k.f.type.scale;
    const brain = (k.f as { brain?: Record<string, number | boolean> }).brain;
    // his plates and his slit, as the fight has them (a peel or the style sheet: all on, shut)
    const plates = Math.max(0, Math.min(CO_PLATE_N, Number(brain?.plates ?? CO_PLATE_N)));
    const bare = !!brain?.bare;
    const open = !!brain?.open;
    // the front folds up (or back down) in one piece over about two thirds of a second
    st.front += Math.sign((open ? 1 : 0) - st.front) * Math.min(Math.abs((open ? 1 : 0) - st.front), dt * 1.6);
    const so = 1 - (1 - CO_OPEN) * smooth(st.front);
    // (design y to the image's place: liveKit places parts this way)
    const ly = (y: number) => (y - k.f.meta.footHeight) * s;
    const part = (name: string) => {
      const img = k.swayImg(name);
      if (img) st.base[name] ??= { k: img.scaleX };
      return img;
    };
    // each lame hangs from the one above, at its place on it (a folded lame carries the ones below it up with it)
    let top = CO_HINGE;
    let gap = 0;
    let toe = { top, sy: 1, fx: 1, rot: 0, x: 0, y: 0 };
    for (let t = 0; t < CO_LAMES.length; t++) {
      const hinge = CO_LAMES[t].pivot[1];
      if (t) top += (hinge - CO_LAMES[t - 1].pivot[1]) * toe.sy;
      const to = coLameTo(t, plates, bare);
      // a blacksmith's fresh lame folds down forge-hot
      if (bare && to < st.to[t]) st.hot[t] = 1;
      st.to[t] = to;
      st.shed[t] += Math.sign(to - st.shed[t]) * Math.min(Math.abs(to - st.shed[t]), dt * 2.5);
      const e = smooth(st.shed[t]);
      gap += e;
      const sy = so * (1 - (1 - CO_FOLDED) * e);
      // narrowed to fit the boot where its widest part has ridden up to
      const fx = Math.min(1, coHalfW(top + (CO_WIDEST[t] - hinge) * sy) / coHalfW(CO_WIDEST[t]));
      const img = part(CO_LAME_NAMES[t]);
      toe = { top, sy, fx, rot: 0, x: 0, y: ly(top) };
      if (!img) continue;
      const b = st.base[CO_LAME_NAMES[t]];
      img.y = ly(top);
      img.scaleX = b.k * fx;
      img.scaleY = b.k * sy;
      // a lame sprung loose hangs askew on its hinge
      img.rotation += CO_ASKEW * Math.max(0, 1 - Math.abs(st.shed[t] - CO_SPRUNG) / CO_SPRUNG) * (t % 2 ? -1 : 1);
      toe.rot = img.rotation;
      toe.x = img.x;
      // folding away from the light it darkens
      const d = Math.round(255 * (1 - 0.3 * Math.max(e, 1 - so)));
      img.setTint((d << 16) | (d << 8) | d);
      // a fresh lame glows forge-hot (a hot copy laid over it, fading out) and cools
      st.hot[t] = Math.max(0, st.hot[t] - dt / 2.2);
      const h = st.hot[t];
      const heat = part(`lameHot${t}`);
      if (heat) {
        heat.y = img.y;
        heat.scaleX = img.scaleX;
        heat.scaleY = img.scaleY;
        heat.rotation = img.rotation;
        heat.setAlpha(h);
      }
      // and throws sparks off its lower edge as it's hammered home
      if (h > 0.4)
        embers.rate(`hot${t}`, 40 * h, dt, () => {
          embers.emit(CX + pm() * 100, top + (t === 2 ? 90 : 70) * sy, { vx: pm() * 160, vy: -90 - R() * 140, life: 0.5 + R() * 0.4, r0: 3.5 * s, r1: 1 * s, a: 1, tint: R() < 0.5 ? 0xffe08a : 0xff8a2a, grav: 500, fade: 0.1 });
        });
    }
    // the furnace door is set in the toe lame and the rolled lip is its lower edge: they move with it as one piece
    const toeHinge = CO_LAMES[2].pivot[1];
    for (const [name, at] of [['door', CO_DOOR_PIVOT[1]], ['lip', CO_LIP_PIVOT[1]]] as const) {
      const img = part(name);
      if (!img) continue;
      const b = st.base[name];
      const dd = (at - toeHinge) * toe.sy * s;
      img.x = toe.x - Math.sin(toe.rot) * dd;
      img.y = toe.y + Math.cos(toe.rot) * dd;
      img.rotation = toe.rot;
      img.scaleX = b.k * toe.fx;
      img.scaleY = b.k * toe.sy;
      if (name === 'door') {
        const d = Math.round(255 * (1 - 0.3 * Math.max(smooth(st.shed[2]), 1 - so)));
        img.setTint((d << 16) | (d << 8) | d);
      } else img.setAlpha(smooth(Math.min(1, st.front * 3)));
    }
    // embers rise from the slit, and from the furnace as the shell folds away
    const bareness = Math.max(gap / CO_LAMES.length, st.front);
    embers.rate('slit', 2.5 + bareness * 9, dt, () => {
      const g = bareness > 0 && R() < bareness;
      embers.emit(g ? CX + pm() * 120 : CX + pm() * 100, g ? 150 + R() * 90 : 222, { vx: pm() * 40, vy: -70 - R() * 100, life: 0.9 + R() * 0.8, r0: 4.5 * s, r1: 1.5 * s, a: 0.95, tint: R() < 0.5 ? 0xffb347 : 0xff6a1a, fade: 0.1 });
    });
    landDust(k, dust, 18, [0x8a8070, 0x6a6258, 0xa89a88], 266, 110, 1.3);
    if (k.landed)
      for (let i = 0, n = k.burst(10); i < n; i++) grit.emit(CX + pm() * 200, 262, { vx: pm() * 380, vy: -160 - R() * 220, life: 0.9, r0: 4 * s, r1: 3 * s, a: 1, tint: R() < 0.5 ? 0x4a4e58 : 0x6a5a44, grav: 1000, spin: 9, fade: 0.02 });
    overheat(k, steam, dt, [CX - 100, 30, 200, 200]);
  },
});

// GHOST OF FEET PAST: the spectral glow breathes; ectoplasm streams off its edges and trails behind it, cold mist
// pours off its toes, will-o'-wisps circle it and the broken chain swings. Overheated, it burns with a cold blue
// flame and throws off icy vapour.
registerLive('phantomking', {
  wiggle: true,
  glow: { rate: 0.3, depth: 0.5, base: 0.4 },
  heat: {},
  sway: { chain: { k: 34, c: 4.2, gain: 1.3, idle: 0.12, flop: 0.9 } },
  setup(k) {
    const key = k.sheet('lk_wisp', 48, 48, 1, (ctx) => {
      const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 22);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(190,235,255,0.9)');
      g.addColorStop(0.6, 'rgba(90,170,255,0.3)');
      g.addColorStop(1, 'rgba(60,120,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 48, 48);
    });
    return {
      wisps: k.swarm({ key, frames: 1, count: 3, at: [CX, 120], rx: 170, ry: 160, speed: 0.9, jitter: 30, scale: 0.9 }),
      ecto: k.emitter({ frame: 'soft', add: true, curl: 50, drag: 0.8, max: 200 }),
      mist: k.emitter({ frame: 'puff', curl: 20, drag: 0.9, below: true, max: 120 }),
      steam: steamEm(k),
    };
  },
  tick(k, dt, { ecto, mist, steam }) {
    const s = k.f.type.scale;
    ecto.rate('ecto', 9, dt, () => {
      const side = R() < 0.5 ? -1 : 1;
      ecto.emit(CX + side * (60 + R() * 40), 20 + R() * 200, { vx: side * (10 + R() * 30), vy: -30 - R() * 40, life: 1.6 + R(), r0: 8 * s, r1: 30 * s, a: 0.28, tint: R() < 0.5 ? 0x9fdcff : 0xd8f4ff, fade: 0.25 });
    });
    mist.rate('mist', 7, dt, () => {
      mist.emit(30 + R() * 160, 240 + R() * 20, { vx: pm() * 40, vy: 6 + R() * 16, life: 2.2 + R(), r0: 14 * s, r1: 50 * s, a: 0.3, tint: 0xcfe9ff, fade: 0.25 });
    });
    if (k.heat > 0.05)
      ecto.rate('flame', 22 * k.heat, dt, () => {
        ecto.emit(30 + R() * 160, 60 + R() * 200, { vx: pm() * 30, vy: -80 - R() * 90, life: 0.7 + R() * 0.5, r0: 10 * s, r1: 3 * s, a: 0.6, tint: R() < 0.5 ? 0x7fd8ff : 0xe8fbff, grav: -60, fade: 0.1 });
      });
    overheat(k, steam, dt, [CX - 90, 0, 180, 220], 0xdff4ff);
  },
});

// COSMIC CROC: its heel boosters burn all the time and flare before it rockets down; stars twinkle off it and the
// holes glow. Overheated, the boosters roar.
registerLive('cosmiccroc', {
  glow: { rate: 0.8, depth: 0.35, base: 0.55 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    fire: k.emitter({ frame: 'ember', add: true, curl: 30, drag: 1.2, max: 220 }),
    smoke: k.emitter({ frame: 'puff', curl: 40, drag: 1.2, below: true, max: 100 }),
    stars: k.emitter({ frame: 'spark', add: true, drag: 0.2, max: 40 }),
  }),
  tick(k, dt, { steam, fire, smoke, stars }) {
    const s = k.f.type.scale;
    const flare = k.windingUp || k.f.state === 'descend' ? 1 : 0;
    const pow = 0.5 + flare * 0.9 + k.heat * 0.6;
    for (const [x, y] of CROC_NOZZLES) {
      fire.rate('jet' + x, 40 * pow, dt, () => {
        fire.emit(x + pm() * 10, y, { vx: pm() * 30, vy: -260 * pow - R() * 160, life: 0.35 + R() * 0.25, r0: 20 * s, r1: 4 * s, a: 0.95, tint: R() < 0.4 ? 0xfff0a0 : R() < 0.7 ? 0xffa030 : 0xff5a20, fade: 0.05 });
      });
      smoke.rate('sm' + x, 5 * pow, dt, () => {
        smoke.emit(x + pm() * 10, y - 30, { vx: pm() * 30, vy: -60 - R() * 40, life: 1.2 + R() * 0.6, r0: 8 * s, r1: 30 * s, a: 0.25, tint: 0xc8ccd8, fade: 0.2 });
      });
    }
    stars.rate('tw', 3, dt, () => {
      const [x, y] = CROC_HOLES_LIVE[Math.floor(R() * CROC_HOLES_LIVE.length)];
      stars.emit(x + pm() * 60, y - 60 + pm() * 80, { life: 0.5, r0: 9 * s, r1: 1 * s, a: 1, tint: R() < 0.5 ? 0xffffff : 0x7df9ff, spin: 3, fade: 0.3 });
    });
    overheat(k, steam, dt, [CX - 110, 40, 220, 200]);
  },
});

// NONNA'S SLIPPER: the wooden spoon wags in its cuff (her tell), flour puffs off her when she lands, and stray
// fibres drift off the wool. Enraged or overheated she steams.
registerLive('nonna', {
  sway: { spoon: { k: 40, c: 4.5, gain: 1.3, idle: 0.22, flop: 0.9 } },
  rig: { squash: 1.2, swing: 1.2 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    flour: k.emitter({ frame: 'puff', curl: 40, drag: 1.4, max: 120 }),
    fluff: k.emitter({ frame: 'mote', drag: 0.8, max: 40 }),
  }),
  tick(k, dt, { steam, flour, fluff }) {
    const s = k.f.type.scale;
    landDust(k, flour, 16, [0xfff8ee, 0xf4ead8], 270, 100);
    fluff.rate('fib', 2, dt, () => {
      fluff.emit(CX - 100 + R() * 200, 40 + R() * 200, { vx: pm() * 20, vy: -10 - R() * 20, life: 2, r0: 2 * s, r1: 1.5 * s, a: 0.8, tint: R() < 0.5 ? 0xf2c14e : 0xffffff, fade: 0.2 });
    });
    overheat(k, steam, dt, [CX - 100, 0, 200, 220]);
  },
});

// THE GARGOYLE: its stone wings flex on springs (spreading as it moves), grit and pebbles crumble off it, landings
// throw a cloud of stone dust. Overheated, its cracks glow molten and it steams.
registerLive('gargoyle', {
  rig: { swing: 0.5, squash: 0.7 },
  sway: {
    wingL: { k: 38, c: 3.6, gain: 1.4, idle: 0.1, below: true, flop: 1.3 },
    wingR: { k: 38, c: 3.6, gain: -1.4, idle: 0.1, below: true, flop: -1.3 },
  },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    dust: k.emitter({ frame: 'puff', curl: 30, drag: 1.5, below: true, max: 120 }),
    grit: k.emitter({ frame: 'flake', drag: 0.3, max: 80 }),
  }),
  tick(k, dt, { steam, dust, grit }) {
    const s = k.f.type.scale;
    grit.rate('crumble', 2.5 + k.heat * 4, dt, () => {
      grit.emit(CX - 90 + R() * 180, 40 + R() * 180, { vx: pm() * 30, vy: 20, life: 1.2, r0: 3.5 * s, r1: 3 * s, a: 1, tint: R() < 0.5 ? 0x6a6a74 : 0x8b8a90, grav: 700, spin: 6, fade: 0.02 });
    });
    landDust(k, dust, 18, [0x9a98a0, 0x7a7880, 0xb8b6be], 286, 110, 1.2);
    overheat(k, steam, dt, [CX - 90, 20, 180, 200]);
  },
});

// KRAKEN TOES: the tentacles writhe (the toe band's wiggle) and curl up before it slams; kelp sways, water drips
// off the tentacle tips and bubbles rise round it. Overheated, it boils.
registerLive('kraken', {
  wiggle: true,
  sway: {
    kelp0: { k: 30, c: 5.5, gain: 0.9, idle: 0.14, flop: 0.6 },
    kelp1: { k: 34, c: 5.5, gain: 0.9, idle: 0.14, flop: 0.6 },
  },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    drips: k.emitter({ frame: 'drop', drag: 0.2, max: 60 }),
    bubbles: k.emitter({ frame: 'bubble', curl: 40, drag: 0.8, max: 60 }),
  }),
  tick(k, dt, { steam, drips, bubbles }) {
    const s = k.f.type.scale;
    drips.rate('drip', 2.2, dt, () => {
      const x = [CX - 150, CX - 70, CX + 4, CX + 74, CX + 150][Math.floor(R() * 5)];
      drips.emit(x + pm() * 20, 280, { vy: 30, life: 0.8, r0: 4.5 * s, r1: 3.5 * s, a: 0.85, tint: 0x9adcff, grav: 900, fade: 0.02 });
    });
    bubbles.rate('bub', 3 + k.heat * 10, dt, () => {
      bubbles.emit(CX - 120 + R() * 240, 60 + R() * 220, { vx: pm() * 20, vy: -40 - R() * 50, life: 1.4 + R(), r0: (3 + R() * 4) * s, r1: (5 + R() * 4) * s, a: 0.7, tint: 0xcfefff, fade: 0.1 });
    });
    void KELP;
    overheat(k, steam, dt, [CX - 120, 40, 240, 220]);
  },
});

// QUEEN OF THE RINK: her neon wheels pulse (fast, like a disco), glitter trails off her as she weaves and sparkles
// pop round her crown.
registerLive('rinkqueen', {
  glow: { rate: 1.6, depth: 0.5, base: 0.45 },
  rig: { swing: 1.3, squash: 1.1 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    glitter: k.emitter({ frame: 'spark', add: true, drag: 1.2, max: 160 }),
  }),
  tick(k, dt, { steam, glitter }) {
    const s = k.f.type.scale;
    const speed = Math.min(1, Math.abs(k.vx) / 500);
    glitter.rate('trail', 6 + speed * 30, dt, () => {
      const [x, y] = RINK_WHEELS[Math.floor(R() * 2)];
      glitter.emit(x + pm() * 40, y + pm() * 20, { vx: pm() * 40, vy: 10 + R() * 40, life: 0.6 + R() * 0.5, r0: 8 * s, r1: 1 * s, a: 0.9, tint: [0xff3fa4, 0xffd23f, 0x39f3ff, 0xffffff][Math.floor(R() * 4)], spin: 4, fade: 0.1 });
    });
    glitter.rate('crown', 3, dt, () => {
      glitter.emit(CX + pm() * 150, 20 + pm() * 30, { life: 0.45, r0: 11 * s, r1: 1 * s, a: 1, tint: 0xfff2a0, spin: 3, fade: 0.3 });
    });
    overheat(k, steam, dt, [CX - 100, 20, 200, 220]);
  },
});

// THE YETI SKI BOOT: snow sifts off it all the time, the fur tufts sway, and every stomp throws up a burst of powder.
// Overheated, the snow melts to steam and drips.
registerLive('yeti', {
  rig: { swing: 0.5, squash: 0.7 },
  sway: Object.fromEntries(YETI_TUFTS.map((_, i) => [`tuft${i}`, { k: 50, c: 4, gain: i ? -1.3 : 1.3, idle: 0.1, flop: i ? -1 : 1 }])),
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    snow: k.emitter({ frame: 'mote', curl: 30, drag: 0.8, max: 140 }),
    powder: k.emitter({ frame: 'puff', curl: 30, drag: 1.5, max: 140 }),
    drips: k.emitter({ frame: 'drop', drag: 0.2, max: 40 }),
  }),
  tick(k, dt, { steam, snow, powder, drips }) {
    const s = k.f.type.scale;
    snow.rate('sift', 10 * (1 - k.heat * 0.7), dt, () => {
      snow.emit(CX - 110 + R() * 220, R() * 260, { vx: pm() * 30, vy: 20 + R() * 30, life: 1.6 + R(), r0: 3 * s, r1: 2 * s, a: 0.95, tint: 0xffffff, fade: 0.1 });
    });
    landDust(k, powder, 22, [0xffffff, 0xe8f2ff, 0xd8e6f8], 292, 140, 1.3);
    if (k.heat > 0.05)
      drips.rate('melt', 4 * k.heat, dt, () => {
        drips.emit(CX - 100 + R() * 200, 260, { vy: 30, life: 0.7, r0: 4 * s, r1: 3 * s, a: 0.8, tint: 0xbfe6ff, grav: 900, fade: 0.02 });
      });
    overheat(k, steam, dt, [CX - 100, 0, 200, 260]);
  },
});

// THE HEAD WAITER: light glints off the patent leather (his salver is a guard shield piece: src/game/guardShield.ts).
registerLive('headwaiter', {
  rig: { swing: 0.8, squash: 0.8 },
  heat: {},
  setup: (k) => ({ steam: steamEm(k), glints: k.emitter({ frame: 'spark', add: true, drag: 0, max: 16 }) }),
  tick(k, dt, { steam, glints }) {
    const s = k.f.type.scale;
    glints.rate('g', 1.4, dt, () => {
      glints.emit(CX - 70 + R() * 90, 170 + R() * 60, { life: 0.4, r0: 10 * s, r1: 1 * s, a: 1, tint: 0xffffff, spin: 2, fade: 0.3 });
    });
    overheat(k, steam, dt, [CX - 90, 0, 180, 220]);
  },
});

// SANDCASTLE SAM: the pennant flutters, sand trickles off the castle walls, landings throw up a spray of sand.
registerLive('sandcastle', {
  wiggle: true,
  sway: { pennant: { k: 60, c: 3.5, gain: 1.4, idle: 0.2, flop: 1 } },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    sand: k.emitter({ frame: 'mote', drag: 0.4, max: 120 }),
    spray: k.emitter({ frame: 'puff', curl: 30, drag: 1.5, below: true, max: 100 }),
  }),
  tick(k, dt, { steam, sand, spray }) {
    const s = k.f.type.scale;
    sand.rate('trickle', 8, dt, () => {
      sand.emit(CX - 100 + R() * 200, 40 + R() * 130, { vx: pm() * 10, vy: 20, life: 1, r0: 2.2 * s, r1: 1.8 * s, a: 1, tint: R() < 0.5 ? 0xf0cf8e : 0xc8a060, grav: 500, fade: 0.05 });
    });
    landDust(k, spray, 18, [0xf0d8a0, 0xe0c080], 258, 100);
    overheat(k, steam, dt, [CX - 90, 20, 180, 200]);
    void PENNANT;
  },
});

// SHORT-ORDER SHOE: the order ticket flaps, the grease on it sizzles off in thin smoke and spits, and it steams
// harder when it overheats.
registerLive('shortorder', {
  sway: { ticket: { k: 70, c: 4, gain: 1.6, idle: 0.14, flop: 1.2 } },
  rig: { squash: 1.1, swing: 1.1 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    smoke: k.emitter({ frame: 'puff', curl: 50, drag: 1, max: 80 }),
    spit: k.emitter({ frame: 'ember', add: true, drag: 0.4, max: 40 }),
  }),
  tick(k, dt, { steam, smoke, spit }) {
    const s = k.f.type.scale;
    smoke.rate('sizzle', 5, dt, () => {
      smoke.emit(CX - 80 + R() * 160, 60 + R() * 160, { vx: pm() * 16, vy: -40 - R() * 30, life: 1.2 + R() * 0.6, r0: 4 * s, r1: 18 * s, a: 0.22, tint: 0xe8e4e0, fade: 0.2 });
    });
    spit.rate('spit', 2.5, dt, () => {
      spit.emit(CX - 80 + R() * 160, 100 + R() * 120, { vx: pm() * 160, vy: -120 - R() * 100, life: 0.4, r0: 3 * s, r1: 1 * s, a: 1, tint: 0xffd070, grav: 600, fade: 0.02 });
    });
    overheat(k, steam, dt, [CX - 90, 20, 180, 220]);
    void TICKET;
  },
});

// ICE SKATE IVY: the blade glints and gleams (the glow), frost mist rolls off it, and landings throw ice shavings.
registerLive('iceskate', {
  glow: { rate: 0.9, depth: 0.6, base: 0.35 },
  rig: { swing: 1.3 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    mist: k.emitter({ frame: 'puff', curl: 20, drag: 1, below: true, max: 80 }),
    ice: k.emitter({ frame: 'flake', add: true, drag: 0.6, max: 80 }),
    glints: k.emitter({ frame: 'spark', add: true, drag: 0, max: 12 }),
  }),
  tick(k, dt, { steam, mist, ice, glints }) {
    const s = k.f.type.scale;
    mist.rate('mist', 4, dt, () => {
      mist.emit(CX - 90 + R() * 180, 296, { vx: pm() * 40, vy: 10 + R() * 10, life: 1.6 + R(), r0: 8 * s, r1: 30 * s, a: 0.3, tint: 0xe8f4ff, fade: 0.25 });
    });
    glints.rate('g', 1.2, dt, () => {
      glints.emit(CX - 80 + R() * 170, 288 + pm() * 8, { life: 0.4, r0: 12 * s, r1: 1 * s, a: 1, tint: 0xeaf6ff, spin: 2, fade: 0.3 });
    });
    if (k.landed)
      for (let i = 0, n = k.burst(22); i < n; i++) ice.emit(CX + pm() * 180, 300, { vx: pm() * 380, vy: -100 - R() * 200, life: 0.7, r0: 3 * s, r1: 2 * s, a: 0.9, tint: 0xdff2ff, grav: 700, spin: 8, fade: 0.02 });
    overheat(k, steam, dt, [CX - 80, 20, 160, 240]);
  },
});

// UFO TOE: its pet saucer circles it (passing in front and behind, its lights chasing), the antennae bob, the spots
// and nail glow, and a faint tractor shimmer hangs under it.
registerLive('ufotoe', {
  glow: { rate: 0.7, depth: 0.45, base: 0.4 },
  sway: {
    ant0: { k: 40, c: 3.5, gain: 1.4, idle: 0.14, flop: 1 },
    ant1: { k: 44, c: 3.5, gain: 1.4, idle: 0.14, flop: 1 },
  },
  rig: { squash: 1.3 },
  heat: {},
  setup(k) {
    const key = k.sheet('lk_saucer2', 110, 130, 4, (ctx, i) => {
      ctx.translate(55, 30);
      saucerWithBeam(ctx, 2.1, i / 3);
    });
    return {
      saucer: k.swarm({ key, frames: 4, count: 1, at: [CX, 214], rx: 132, ry: 30, speed: 1.2, jitter: 6, scale: 1, upright: 0.08 }),
      steam: steamEm(k),
      motes: k.emitter({ frame: 'mote', add: true, drag: 0.5, max: 50 }),
    };
  },
  tick(k, dt, { saucer, steam, motes }) {
    const s = k.f.type.scale;
    saucer.pace += ((k.windingUp ? 2.4 : 1) - saucer.pace) * Math.min(1, dt * 3);
    motes.rate('beam', 6, dt, () => {
      motes.emit(CX - 50 + R() * 100, 290, { vx: pm() * 10, vy: -30 - R() * 30, life: 1.2, r0: 3 * s, r1: 1 * s, a: 0.7, tint: 0xd4ff5a, fade: 0.2 });
    });
    overheat(k, steam, dt, [CX - 80, 40, 160, 220]);
  },
});

// DOUGH BOY: a blob of dough on soft, under-damped springs of his own (src/content/styleLive/dough.ts): he jiggles
// and oozes, sags then gathers before a dive, splats wide on landing and wobbles back, and a strand of dough stretches
// from his sole as he lifts off and snaps; flour drifts off his top and puffs out when he lands. His eyes blink and
// follow your peel. Overheated, he bakes: a golden crust glow and steam.
const doughBoy = doughLive({ contact: DOUGH_CONTACT, strand: DOUGH_STRAND, strandW: [24, 28], reach: 130, flourArea: [CX - 80, 10, 170, 90], puff: [22, 124] });
registerLive<DoughLive & { steam: WorldEmitter }>('doughboy', {
  ...doughBoy,
  blink: { eyes: { every: 3, look: 2 } },
  heat: {},
  setup: (k) => ({ ...doughBoy.setup!(k), steam: steamEm(k) }),
  tick(k, dt, st) {
    doughBoy.tick!(k, dt, st);
    overheat(k, st.steam, dt, [CX - 90, 20, 180, 220]);
  },
});

// THE PIGEON KING: struts (a bobbing swing), feathers drift off its ruff, it puffs up before it swoops (the wind-up
// stretch) and a landing throws a flurry of feathers; light glints off its crown.
registerLive('pigeonking', {
  wiggle: true,
  rig: { swing: 1.4, squash: 1.2, breath: 1.6 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    feathers: k.emitter({ frame: 'flake', drag: 1.6, max: 80 }),
    glints: k.emitter({ frame: 'spark', add: true, drag: 0, max: 10 }),
  }),
  tick(k, dt, { steam, feathers, glints }) {
    const s = k.f.type.scale;
    const tint = () => (R() < 0.6 ? 0x8f93ad : R() < 0.5 ? 0x6a6e88 : 0xc8cce0);
    feathers.rate('drift', 1.5 + (k.windingUp ? 6 : 0), dt, () => {
      feathers.emit(CX - 90 + R() * 180, 60 + R() * 90, { vx: pm() * 40, vy: 10 + R() * 20, life: 2 + R(), r0: 6 * s, r1: 5 * s, a: 0.95, tint: tint(), grav: 40, spin: 2.5, fade: 0.1 });
    });
    if (k.landed)
      for (let i = 0, n = k.burst(14); i < n; i++) feathers.emit(CX + pm() * 160, 140, { vx: pm() * 300, vy: -100 - R() * 160, life: 1.8, r0: 7 * s, r1: 6 * s, a: 1, tint: tint(), grav: 120, spin: 5, fade: 0.05 });
    glints.rate('crown', 0.9, dt, () => glints.emit(CX - 20 + R() * 40, 170 + R() * 20, { life: 0.4, r0: 10 * s, r1: 1 * s, a: 1, tint: 0xfff2a0, spin: 2, fade: 0.3 }));
    overheat(k, steam, dt, [CX - 80, 20, 160, 160]);
  },
});

// JELLYFISH FLIP-FLOP: the jelly glows and pulses (brighter as it drops: its tell), the tentacles under the sole
// sway and trail, it drips and bubbles rise off it.
registerLive('jellyfish', {
  wiggle: true,
  glow: { rate: 0.5, depth: 0.5, base: 0.4 },
  sway: Object.fromEntries(JELLY_TENTS.map((_, i) => [`tent${i}`, { k: 26 + i * 3, c: 3.2, gain: 1.4, idle: 0.16, flop: 1.2, below: true }])),
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    drips: k.emitter({ frame: 'drop', add: true, drag: 0.2, max: 50 }),
    bubbles: k.emitter({ frame: 'bubble', curl: 40, drag: 0.8, max: 50 }),
    sparks: k.emitter({ frame: 'mote', add: true, drag: 0.6, max: 60 }),
  }),
  tick(k, dt, { steam, drips, bubbles, sparks }) {
    const s = k.f.type.scale;
    drips.rate('drip', 1.6, dt, () => {
      drips.emit(CX - 100 + R() * 200, 300 + R() * 20, { vy: 30, life: 0.7, r0: 4 * s, r1: 3 * s, a: 0.9, tint: 0xff9ad8, grav: 900, fade: 0.02 });
    });
    bubbles.rate('bub', 2.5, dt, () => {
      bubbles.emit(CX - 110 + R() * 220, 180 + R() * 80, { vx: pm() * 20, vy: -40 - R() * 40, life: 1.4, r0: 3 * s, r1: 5 * s, a: 0.7, tint: 0xffd0f0, fade: 0.1 });
    });
    sparks.rate('bio', k.windingUp || k.f.state === 'descend' ? 24 : 5, dt, () => {
      sparks.emit(CX - 90 + R() * 180, 270 + R() * 60, { vx: pm() * 20, vy: -10 - R() * 20, life: 0.8, r0: 4 * s, r1: 1 * s, a: 0.9, tint: R() < 0.5 ? 0xff7ac8 : 0xc8a4ff, fade: 0.2 });
    });
    overheat(k, steam, dt, [CX - 90, 20, 180, 220]);
  },
});

// MILKSHAKE MAX: the cherry wobbles on top (its tell), condensation runs down the glass and drips off the foot, the
// cream oozes a little. Overheated, it melts and steams.
registerLive('milkshake', {
  sway: { cherry: { k: 50, c: 3, gain: 1.8, idle: 0.14, flop: 1.6 } },
  rig: { squash: 1.2 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    drips: k.emitter({ frame: 'drop', drag: 0.3, max: 60 }),
    cream: k.emitter({ frame: 'drop', drag: 1, max: 30 }),
  }),
  tick(k, dt, { steam, drips, cream }) {
    const s = k.f.type.scale;
    drips.rate('cond', 1.8, dt, () => {
      const side = R() < 0.5 ? -1 : 1;
      drips.emit(CX + side * (30 + R() * 50), 120 + R() * 100, { vx: -side * 6, vy: 30, life: 1.2, r0: 3 * s, r1: 2.5 * s, a: 0.7, tint: 0xeaf6ff, grav: 260, fade: 0.05 });
    });
    cream.rate('ooze', 0.6 + k.heat * 4, dt, () => {
      cream.emit(CX - 100 + R() * 200, 60, { vy: 12, life: 1.2, r0: 5 * s, r1: 4 * s, a: 1, tint: 0xfff8f4, grav: 120 + k.heat * 400, fade: 0.05 });
    });
    overheat(k, steam, dt, [CX - 100, 10, 200, 120]);
  },
});

// THE LUMBERJACK: the strapped axe swings with its moves, wood chips fly as it winds up a chop and on every chop,
// sawdust sifts off it.
registerLive('lumberjack', {
  sway: { axe: { k: 36, c: 4.5, gain: 1.2, idle: 0.06, below: true, flop: 0.8 } },
  rig: { swing: 0.7, squash: 0.9 },
  heat: {},
  setup: (k) => ({
    steam: steamEm(k),
    chips: k.emitter({ frame: 'flake', drag: 0.5, max: 80 }),
    dust: k.emitter({ frame: 'puff', curl: 30, drag: 1.5, below: true, max: 80 }),
  }),
  tick(k, dt, { steam, chips, dust }) {
    const s = k.f.type.scale;
    const chip = (x: number, y: number, p: number) =>
      chips.emit(x, y, { vx: pm() * 320 * p, vy: -120 - R() * 200 * p, life: 0.9, r0: 5 * s, r1: 4 * s, a: 1, tint: R() < 0.5 ? 0xd8a860 : 0xb07a3a, grav: 800, spin: 10, fade: 0.02 });
    if (k.windingUp) chips.rate('wind', 14, dt, () => chip(CX + pm() * 200, 40 + R() * 180, 0.7));
    if (k.landed) for (let i = 0, n = k.burst(16); i < n; i++) chip(CX + pm() * 200, 266, 1.2);
    chips.rate('saw', 1.5, dt, () => chips.emit(CX - 80 + R() * 160, 60 + R() * 150, { vx: pm() * 10, vy: 20, life: 1.2, r0: 2.5 * s, r1: 2 * s, a: 0.9, tint: 0xe8c890, grav: 200, spin: 4, fade: 0.05 }));
    landDust(k, dust, 12, [0xb8a080, 0x9a8460], 266, 100);
    overheat(k, steam, dt, [CX - 90, 20, 180, 220]);
  },
});

// THE ZOMBIE LOAFER: flies buzz round it, the eyeball swings on its thread, its tongue licks its lips (its tell),
// it drools green slime, a flap of rotted leather on its instep flops about, ooze wells up and creeps off its
// splits and a faint rot fog drifts off it.
registerLive('poltergeist', {
  rig: { swing: 1.1, squash: 1.1 },
  sway: { eye: { k: 30, c: 3.6, gain: 1.4, idle: 0.14, flop: 1 }, flap: { k: 44, c: 2.8, gain: 1.7, idle: 0.1, flop: 1.4 } },
  twitch: { tongue: { every: 1.6 } },
  heat: {},
  setup(k) {
    const key = k.sheet('lk_fly', 64, 56, 3, (ctx, i) => {
      ctx.translate(32, 30);
      drawFly(ctx, 1.9, [0, 0.55, 1][i]);
    });
    return {
      flies: k.swarm({ key, frames: 3, count: 5, at: [CX, 140], rx: 140, ry: 140, speed: 1.5, jitter: 24, scale: 0.55 }),
      steam: steamEm(k),
      drool: k.emitter({ frame: 'drop', drag: 0.3, max: 40 }),
      ooze: k.emitter({ frame: 'drop', drag: 2, max: 16 }),
      fog: k.emitter({ frame: 'puff', curl: 24, drag: 0.8, below: true, max: 80 }),
    };
  },
  tick(k, dt, { flies, steam, drool, ooze, fog }) {
    const s = k.f.type.scale;
    const diving = k.f.state === 'descend' || k.windingUp;
    flies.tight += ((diving ? 0.6 : 1) - flies.tight) * Math.min(1, dt * 3);
    drool.rate('drool', 1.4, dt, () => {
      drool.emit(CX - 50 + R() * 100, 250, { vy: 20, life: 1, r0: 4.5 * s, r1: 3 * s, a: 0.9, tint: 0xa8d84a, grav: 600, fade: 0.03 });
    });
    // ooze slowly wells at the end of a run on the upper, swells and creeps down off it
    ooze.rate('weep', 0.7, dt, () => {
      const [x, y, len, w, lean] = OOZE_RUNS[Math.floor(R() * OOZE_RUNS.length)];
      ooze.emit(x + lean, y + len + w * 0.4, { vy: 6, life: 2.4, r0: 1.2 * s, r1: 3.4 * s, a: 0.95, tint: 0xb8c83a, grav: 26, fade: 0.35 });
    });
    fog.rate('rot', 4, dt, () => {
      fog.emit(30 + R() * 160, 200 + R() * 60, { vx: pm() * 30, vy: -6 - R() * 10, life: 2.2, r0: 12 * s, r1: 44 * s, a: 0.28, tint: 0x8aa04a, fade: 0.25 });
    });
    overheat(k, steam, dt, [CX - 90, 10, 180, 200], 0xe0f0d0);
  },
});
