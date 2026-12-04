// What the Persian army does (data in src/content/feet/persians.ts): the rules, with the `Game` as their arena. Their
// looks (the bows, arrows, wheels, the chariot's marks, the Satrap's crests and lines, the feet's live art) are
// src/game/view/acts/persians.ts, told through the 'persians' beats.
//
// - Immortal Sandals: when one falls, another steps out of black smoke to take its place, once. A burning
//   Immortal stays down. Its smoke body, and the Immortal Brute's watching eye, are live art (src/game/footLive.ts).
// - Archer Slippers: hover high and loose arrows at the peel (two a hover, one on Mild). An arrow that lands where
//   the peel is pins it (a short peel stun). Smack an arrow to bat it back: the peel fires it at the archer
//   through the thrown props (src/core/throws.ts).
// - Cavalry Hooves: rear, gallop sideways along the top to another pizza's lane, then charge straight down.
//   Any hit mid-gallop trips it (stunned, no charge). In a war band they ride in from the flanks.
// - Chariot Wheel: every so often it rides to one end of the table, revs, then rolls the whole row, chipping a
//   slice off each pizza it passes. The gold hub is a prop: smack it while it revs or rolls and the wheel breaks.
// - Satrap's Slipper: every other Persian foot within AURA_R of a living Satrap has +1 armour (it doesn't stack),
//   shown by a gold pip on the foot and a faint gold line back to the Satrap.
//
// War bands (planWave in src/game/Run.ts) tag their feet with brain.band: elephants and the Satrap take the
// middle lanes, cavalry the outer ones.
//
// As it always was: a war band's centre lanes and the cavalry's other pizza are drawn on the page's Math.random
// (rng.page: not the gameplay stream), and the chariot's hub is where its picture draws it (`chariotHub`, the view's
// hand-off: the redrawn wheel rides the foot's rig).

import { HOVER_Y, W } from '../../config';
import { rng } from '../rng';
import { Action, Flight, Prop, Target, Unit } from '../../effects';
import { styleFor } from '../../art/style/registry';
import { WHEEL_AT } from '../../content/art/persianFeet';
import { CHARIOT_HUB, WHEEL_R } from '../../content/style/chariot-wheel';
import { heatScale } from '../bosses/brain';
import type { FightGame } from '../bosses/beats';
import type { CoreFootFx } from '../content';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';

/** An arrow in the air: where it's from and going, and where it is (the smack's target). */
export interface Arrow<F = FootState> {
  f: F;
  from: { x: number; y: number };
  to: { x: number; y: number };
  at: { x: number; y: number };
  k: number;
  done: boolean;
}

export type PersiansBeat<F = FootState> =
  | { beat: 'immortal'; f: F; dt: number }
  | { beat: 'noReturn'; f: F }
  | { beat: 'flamesTake'; f: F }
  | { beat: 'immortalsReturn'; n: F }
  | { beat: 'brute'; f: F; dt: number }
  /** The archer's bow, drawn as the step begins; it starts to draw; the tell's glint. */
  | { beat: 'bow'; f: F }
  | { beat: 'bowDraw' }
  | { beat: 'bowTell'; f: F; dt: number }
  | { beat: 'loosed'; ar: Arrow<F> }
  | { beat: 'arrowAt'; ar: Arrow<F> }
  | { beat: 'arrowLanded'; ar: Arrow<F>; pinned: boolean }
  | { beat: 'arrowBatted'; ar: Arrow<F> }
  | { beat: 'chargeLanded'; f: F }
  | { beat: 'rear'; f: F }
  | { beat: 'unhorsed'; f: F }
  | { beat: 'gallop' }
  | { beat: 'galloping'; f: F; dx: number; dt: number }
  /** The chariot: its wheel turns (`moved` px this step), its hub's mark and the red line, the rev, the roll. */
  | { beat: 'wheel'; f: F; moved: number; dt: number; rolling: boolean }
  | { beat: 'held'; f: F }
  | { beat: 'hitTheHub'; f: F }
  | { beat: 'rev'; f: F; dt: number; dir: number }
  | { beat: 'line'; f: F; y: number; left: number }
  | { beat: 'hubMark'; f: F; t: number; revving: boolean }
  | { beat: 'rolling'; f: F }
  | { beat: 'rollDust'; f: F; dir: number; dt: number }
  | { beat: 'chipped' }
  | { beat: 'rollStart'; f: F }
  | { beat: 'rollEnd'; f: F }
  | { beat: 'chariotGone'; f: F }
  | { beat: 'hubBroken'; at: { x: number; y: number } }
  | { beat: 'crest'; f: F; on: boolean }
  | { beat: 'links'; f: F; now: number }
  | { beat: 'linksGone'; f: F }
  | { beat: 'satrapFalls'; f: F };

const beat = (g: FightGame, e: PersiansBeat) => g.look.boss('persians', e);

const persian = (f: FootState) => !!f.type.persian;
export const footH = (f: FootState) => f.shape.footHeight * f.type.scale;
const free = (g: FightGame, f: FootState) => f.alive && !f.held && !f.pinned && !g.retreating && g.inWave();
/** King Leonidas's wall stands over the pizzas (Hold the Line). */
const heroWallUp = (g: FightGame) => Number(g.heroes.k.wv.lineUntil ?? 0) > g.clock.now;
/** A pick on the page's Math.random (rng.page), as Phaser's GetRandom draws it. */
const anyOf = <T>(a: readonly T[]): T | null => {
  const v = a[Math.floor(rng.page() * a.length)];
  return v === undefined ? null : v;
};

/** Move a foot to a lane over pizza p (if one is free there). True if its pizza changed. */
function relaneTo(g: FightGame, f: FootState, p: PizzaState): boolean {
  const before = f.target;
  if (!g.lanes.assignLane(f, p)) return false;
  f.laneKey = g.lanes.key;
  return f.target !== before;
}

/** Alive pizzas, left to right. */
const row = (g: FightGame) => g.alivePizzas().sort((p, q) => p.x - q.x);

/** A war band's elephants and Satrap take the middle of the line: the lane of a pizza nearest the centre. */
export function takeCentre(g: FightGame, f: FootState): void {
  if (!f.brain.band || f.held) return;
  const ps = g.alivePizzas().sort((p, q) => Math.abs(p.x - W / 2) - Math.abs(q.x - W / 2));
  if (ps.length >= 3) relaneTo(g, f, ps[rng.page() < 0.6 ? 0 : 1]);
}

// ——— Immortal Sandals ———

const immortal: CoreFootFx = {
  tick: (g, f, dt) => {
    beat(g, { beat: 'immortal', f, dt });
    // burning: tell the player the return is off
    if (f.burnT > 0 && !f.brain.returned && !f.brain.burnTold) {
      f.brain.burnTold = 1;
      beat(g, { beat: 'noReturn', f });
    }
    if (f.burnT <= 0) f.brain.burnTold = 0;
  },
  kill: (g, f) => {
    if (f.brain.returned) return;
    if (f.burnT > 0) {
      beat(g, { beat: 'flamesTake', f });
      return;
    }
    // another steps into its place: spawned now, so a wave can't end in the gap
    const t = f.target && !f.target.dead ? f.target : null;
    const n = g.waves.spawn('immortal', t, f.x);
    if (!n) return;
    n.brain.returned = 1;
    n.y = Math.min(f.y, HOVER_Y) - 40;
    n.brain.smokeIn = 1;
    beat(g, { beat: 'immortalsReturn', n });
  },
};

/** The Immortal Brute (its fight is in src/core/bosses/leonidas.ts): only its live art here (the eye, the gnashing
 * cuts, the smoke and drool, the toes and the rig, src/game/footLive.ts). */
const immortalbrute: CoreFootFx = {
  tick: (g, f, dt) => beat(g, { beat: 'brute', f, dt }),
};

// ——— Archer Slippers ———

const archer: CoreFootFx = {
  spawn: (_g, f) => {
    // hangs back near the top
    f.hoverY = HOVER_Y - 60;
    f.brain.shots = 0;
    f.brain.drawT = 0.8;
  },
  tick: (g, f, dt) => {
    const h = heatScale(g.run.heat);
    beat(g, { beat: 'bow', f });
    const draw = Number(f.brain.drawK ?? 0);
    if (f.state === 'lift') f.brain.shots = 0;
    const per = h.rank === 0 ? 1 : 2;
    if (f.state !== 'hover' || !free(g, f) || f.stunT > 0 || f.y < 120) {
      f.brain.drawK = Math.max(0, draw - dt * 4);
      f.brain.drawing = 0;
      return;
    }
    // it stays up until it has loosed its arrows
    if (Number(f.brain.shots) < per) f.stateT = Math.min(f.stateT, f.hoverTime - 0.05);
    else return;
    const t = (f.brain.drawT = Number(f.brain.drawT ?? 0.8) - dt);
    const wind = h.windup(0.7);
    // the tell: the bow bends back and glints
    if (t < wind) {
      if (!f.brain.drawing) {
        f.brain.drawing = 1;
        beat(g, { beat: 'bowDraw' });
      }
      f.brain.drawK = Math.min(1, 1 - t / wind);
      beat(g, { beat: 'bowTell', f, dt });
    }
    if (t <= 0) {
      f.brain.drawing = 0;
      f.brain.drawK = 0;
      f.brain.shots = Number(f.brain.shots) + 1;
      f.brain.drawT = h.cooldown(1.4);
      loose(g, f);
    }
  },
};

/** An arrow at where the peel is now. It lands after a moment: if the peel is still there, it's pinned. */
function loose(g: FightGame, f: FootState): void {
  const h = heatScale(g.run.heat);
  const from = { x: f.x + f.shape.legWidth * f.type.scale * 0.7, y: f.cy - footH(f) * 0.2 };
  const to = { ...g.peel.pos };
  // (where it is: state the smack reads; the picture follows it)
  const ar: Arrow = { f, from, to, at: { x: from.x, y: from.y }, k: 0, done: false };
  beat(g, { beat: 'loosed', ar });
  const st = { k: 0 };
  const arc = 70;
  const tw = g.clock.tween({
    targets: st,
    k: 1,
    duration: h.windup(0.9) * 1000,
    ease: 'Linear',
    onUpdate: () => {
      ar.k = st.k;
      ar.at.x = from.x + (to.x - from.x) * st.k;
      ar.at.y = from.y + (to.y - from.y) * st.k - Math.sin(st.k * Math.PI) * arc;
      beat(g, { beat: 'arrowAt', ar });
    },
    onComplete: () => {
      if (ar.done) return;
      ar.done = true;
      const pp = g.peel.pos;
      const pinned = g.inWave() && Math.hypot(pp.x - to.x, pp.y - to.y) < 190;
      if (pinned) g.peel.stun(h.stun(0.6), 'PINNED!');
      beat(g, { beat: 'arrowLanded', ar, pinned });
    },
  });
  g.addClickable({
    get x() {
      return ar.at.x;
    },
    get y() {
      return ar.at.y;
    },
    r: 72,
    priority: 2,
    alive: () => !ar.done,
    hit: () => {
      if (ar.done) return;
      ar.done = true;
      tw.remove();
      beat(g, { beat: 'arrowBatted', ar });
      // the peel sends it home: an arrow through the projectile system, at the archer if it can be hit
      const dmg = g.run.stats.damage;
      g.throws.launch(Action.Throw(Prop.Arrow, Flight.Straight, Unit.Mult(2), Target.Struck), f.alive ? [f] : [], 0xe8402f, (ft, smacks) => {
        if (ft.alive) g.combat.damageFoot(ft, smacks * dmg, ft === f ? 'RETURN TO SENDER!' : undefined);
      });
    },
  });
}

// ——— Cavalry Hooves ———

let flankSide = 1;
/** Speed multiplier for the dive at the end of a gallop. */
const CHARGE = 2.2;

function endGallop(f: FootState): void {
  f.brain.gallop = 0;
  f.puppet = false;
}

const cavalry: CoreFootFx = {
  spawn: (g, f) => {
    // a war band's cavalry rides in from the flanks, to the outer pizzas
    if (!f.brain.band || f.held) return;
    const ps = row(g);
    if (!ps.length) return;
    flankSide = -flankSide;
    const p = flankSide < 0 ? ps[0] : ps[ps.length - 1];
    relaneTo(g, f, p);
    f.x = flankSide < 0 ? -90 : W + 90;
    f.y = HOVER_Y;
    f.brain.flank = 1;
  },
  tick: (g, f, dt) => {
    const h = heatScale(g.run.heat);
    if (f.state === 'lift') f.brain.galloped = 0;
    // a charge ends at the stomp
    if (f.brain.charging && f.state !== 'descend') {
      f.brain.charging = 0;
      f.speedMul /= CHARGE;
      if (f.state === 'stomp') beat(g, { beat: 'chargeLanded', f });
    }
    const gal = Number(f.brain.gallop ?? 0);
    if (!gal) {
      const ready = (f.state === 'hover' || (f.state === 'enter' && f.brain.flank)) && !f.brain.galloped && f.stunT <= 0 && free(g, f);
      if (!ready) return;
      f.brain.galloped = 1;
      if (!f.brain.flank) {
        // pick another pizza and gallop over to its lane
        const others = g.alivePizzas().filter((p) => p !== f.target);
        const p = others.length ? anyOf(others) : null;
        if (p) relaneTo(g, f, p);
      }
      f.brain.flank = 0;
      const dest = f.laneX ?? f.target?.x ?? f.x;
      if (Math.abs(dest - f.x) < 140) return;
      f.brain.destX = dest;
      f.brain.gHp = f.hp;
      f.brain.gallop = 1;
      f.brain.gT = h.windup(0.45);
      f.puppet = true;
      // the tell: it rears (a crouch and spring) and whinnies
      beat(g, { beat: 'rear', f });
      return;
    }
    // a hit (or a stun) mid-gallop trips it
    if (f.hp < Number(f.brain.gHp) - 0.01 || f.stunT > 0 || !f.alive) {
      endGallop(f);
      if (!f.alive) return;
      f.setState('hover');
      f.stateT = 0;
      f.stun(h.stun(1.4));
      beat(g, { beat: 'unhorsed', f });
      return;
    }
    if (!g.inWave() || g.retreating || f.pinned) {
      endGallop(f);
      return;
    }
    if (gal === 1) {
      f.brain.gT = Number(f.brain.gT) - dt;
      if (Number(f.brain.gT) <= 0) {
        f.brain.gallop = 2;
        f.brain.gAge = 0;
        beat(g, { beat: 'gallop' });
      }
      return;
    }
    // galloping: a steady run with a bounce in it, kicking up dust
    const dest = Number(f.brain.destX);
    const sp = (h.rank === 0 ? 600 : 760) * dt;
    const age = (f.brain.gAge = Number(f.brain.gAge) + dt);
    const dx = dest - f.x;
    f.x += Math.sign(dx) * Math.min(Math.abs(dx), sp);
    const base = f.hoverY ?? HOVER_Y;
    f.y += (base - Math.abs(Math.sin(age * 15)) * 26 - f.y) * Math.min(1, dt * 12);
    beat(g, { beat: 'galloping', f, dx, dt });
    if (Math.abs(dest - f.x) < 2) {
      // the charge: straight down, no hover
      endGallop(f);
      f.setState('descend');
      f.vy = 900;
      f.brain.charging = 1;
      f.speedMul *= CHARGE;
    }
  },
};

// ——— Chariot Wheel ———

/** Where the wheel sits in the foot's root (its sole at y 0), its display size and its rim radius. Redrawn, the wheel
 * is the foot's own live art (CHARIOT_HUB in src/content/style/chariot-wheel.ts, spun by its live def); with the old
 * art it's the pa_wheel prop over the wheel the art paints (WHEEL_AT in src/content/art/persianFeet.ts: centre
 * (176, 190) in design space, the boot's centre x 110, its sole at y 254). */
export function wheelSpot(f: FootState): { x: number; y: number; size: number; r: number } {
  const k = f.type.scale;
  if (styleFor(f.type.id)) return { x: (CHARIOT_HUB[0] - 110) * k, y: (CHARIOT_HUB[1] - 254) * k, size: WHEEL_R * 2 * k, r: WHEEL_R * k };
  return { x: (WHEEL_AT.x + 80 - 110) * k, y: (WHEEL_AT.y + 80 - 254) * k, size: 160 * k, r: 62 * k };
}

/** The hub in the world, where it's drawn now: the view's (redrawn, it rides the foot's rig: its swing and squash). With
 *  no view (Node), from the foot's place and scale. */
export const chariotHub = {
  at(f: FootState): { x: number; y: number; r: number } {
    const w = wheelSpot(f);
    const s = f.scale || 1;
    return { x: f.x + w.x * s, y: f.y + w.y * s, r: w.r * s };
  },
};

/** The pizzas this roll has already chipped. */
const chipped = new WeakMap<FootState, Set<PizzaState>>();

const chariot: CoreFootFx = {
  spawn: (_g, f) => {
    f.brain.rollCd = 0.6;
  },
  tick: (g, f, dt) => {
    const h = heatScale(g.run.heat);
    const lastX = Number(f.brain.lastX ?? f.x);
    f.brain.lastX = f.x;
    beat(g, { beat: 'wheel', f, moved: f.x - lastX, dt, rolling: !!f.brain.roll });
    const phase = Number(f.brain.roll ?? 0);
    if (!phase) {
      f.brain.rollCd = Number(f.brain.rollCd ?? 0) - dt;
      // (never under a hero's shield wall: the wall holds the table, so it waits until it's gone)
      if (f.state !== 'hover' || Number(f.brain.rollCd) > 0 || f.stunT > 0 || !free(g, f) || g.alivePizzas().length < 2 || heroWallUp(g)) return;
      startRoll(g, f);
      return;
    }
    if (!g.inWave() || g.retreating || f.pinned) {
      endRoll(g, f, false);
      return;
    }
    // a hero's shield wall comes down while it's on the table: it's held, thrown back up
    if (phase >= 2 && heroWallUp(g)) {
      beat(g, { beat: 'held', f });
      endRoll(g, f, false);
      return;
    }
    // stunned or frozen: the wheel stops where it is
    if (f.stunT > 0) return;
    const ps = row(g);
    const y = ps.length ? ps.reduce((n, p) => n + p.surfaceY, 0) / ps.length + 12 : 760;
    const fromX = Number(f.brain.fromX);
    const toX = Number(f.brain.toX);
    if (phase === 1) {
      // ride to the end of the row, at hover height
      f.x += (fromX - f.x) * Math.min(1, dt * 5);
      f.y += ((f.hoverY ?? HOVER_Y) - f.y) * Math.min(1, dt * 5);
      if (Math.abs(fromX - f.x) < 6) {
        f.brain.roll = 2;
        f.brain.rT = h.windup(1.2);
        beat(g, { beat: 'hitTheHub', f });
      }
    } else if (phase === 2) {
      // drop to the table and rev: dust, a rumble and a red line along the row
      f.y += (y - f.y) * Math.min(1, dt * 8);
      beat(g, { beat: 'rev', f, dt, dir: Math.sign(toX - fromX) });
      f.brain.rT = Number(f.brain.rT) - dt;
      beat(g, { beat: 'line', f, y, left: Number(f.brain.rT) });
      beat(g, { beat: 'hubMark', f, t: Number(f.brain.rT), revving: true });
      if (Number(f.brain.rT) <= 0) {
        f.brain.roll = 3;
        beat(g, { beat: 'rolling', f });
      }
    } else {
      // roll the row, chipping each pizza once
      beat(g, { beat: 'hubMark', f, t: f.age, revving: false });
      const sp = [300, 380, 380, 420, 460][h.rank] * dt;
      const dir = Math.sign(toX - fromX);
      f.x += dir * sp;
      f.y = y + Math.abs(Math.sin(f.x / 40)) * -4;
      beat(g, { beat: 'rollDust', f, dir, dt });
      const hit = chipped.get(f) ?? new Set<PizzaState>();
      chipped.set(f, hit);
      for (const p of ps) {
        if (hit.has(p) || Math.abs(p.x - chariotHub.at(f).x) > 24) continue;
        hit.add(p);
        g.combat.hitPizza(p, 1, 'CHIPPED!', '#ffb070', { shield: true });
        beat(g, { beat: 'chipped' });
      }
      if ((dir > 0 && f.x >= toX) || (dir < 0 && f.x <= toX)) endRoll(g, f, true);
    }
  },
  kill: (g, f) => {
    beat(g, { beat: 'chariotGone', f });
    f.brain.roll = 0;
    f.puppet = false;
  },
};

function startRoll(g: FightGame, f: FootState): void {
  // from the nearer end of the table to the far one
  // it drops onto the table past the end pizza (clear of it, so the rev reads before anything is chipped) and
  // rolls out past the far one
  const left = f.x < W / 2;
  const ps = row(g);
  const lo = ps.length ? ps[0].x - ps[0].radius - 95 : 170;
  const hi = ps.length ? ps[ps.length - 1].x + ps[ps.length - 1].radius + 95 : W - 170;
  f.brain.fromX = left ? Math.max(80, lo) : Math.min(W - 80, hi);
  f.brain.toX = left ? Math.min(W - 60, hi) : Math.max(60, lo);
  f.brain.roll = 1;
  chipped.delete(f);
  f.puppet = true;
  beat(g, { beat: 'rollStart', f });
  // the hub is the weak point: one smack breaks the wheel (a prop, so it beats a foot at the same spot)
  const ws = () => chariotHub.at(f);
  g.addClickable({
    get x() {
      return ws().x;
    },
    get y() {
      return ws().y;
    },
    label: 'chariot hub',
    r: 60,
    priority: 2,
    contains: (x, y) => {
      const w = ws();
      return Math.hypot(x - w.x, y - w.y) < Math.max(56, w.r * 0.6);
    },
    alive: () => f.alive && Number(f.brain.roll ?? 0) >= 1,
    hit: () => {
      if (!f.alive) return;
      const w = ws();
      beat(g, { beat: 'hubBroken', at: { x: w.x, y: w.y } });
      endRoll(g, f, false);
      g.combat.damageFoot(f, f.hp + f.maxHp + f.armor * 4);
    },
  });
}

function endRoll(g: FightGame, f: FootState, rolled: boolean): void {
  beat(g, { beat: 'rollEnd', f });
  if (!f.brain.roll) return;
  f.brain.roll = 0;
  f.brain.rollCd = heatScale(g.run.heat).cooldown(11);
  f.puppet = false;
  if (!f.alive) return;
  // up off the table, into the lane nearest where it stopped
  f.vy = -560;
  f.setState('lift');
  if (rolled) {
    const ps = row(g);
    if (ps.length) relaneTo(g, f, ps.reduce((b, p) => (Math.abs(p.x - f.x) < Math.abs(b.x - f.x) ? p : b)));
  }
}

// ——— Satrap's Slipper ———

/** How far a Satrap's command reaches (px). */
export const AURA_R = 460;

/** Give every Persian foot near a living Satrap its +1 armour, and take it back from the rest. */
function refreshAura(g: FightGame, gone?: FootState): void {
  const feet = g.feet;
  const sats = feet.filter((s) => s !== gone && s.alive && s.type.id === 'satrap' && s.y > 0);
  for (const f of feet) {
    if (!persian(f)) continue;
    const want = f.alive && persian(f) && sats.some((s) => s !== f && Math.hypot(s.x - f.x, s.cy - f.cy) < AURA_R);
    const has = !!f.brain.satrap;
    if (want === has) continue;
    f.brain.satrap = want ? 1 : 0;
    // (never below 0: a smack that strips armour may have taken it already)
    f.armor = want ? f.armor + 1 : Math.max(0, f.armor - 1);
    beat(g, { beat: 'crest', f, on: want });
  }
}

const satrap: CoreFootFx = {
  spawn: takeCentre,
  tick: (g, f) => {
    refreshAura(g);
    // faint gold lines to the feet it armours
    beat(g, { beat: 'links', f, now: g.clock.now });
  },
  kill: (g, f) => {
    beat(g, { beat: 'linksGone', f });
    refreshAura(g, f);
    beat(g, { beat: 'satrapFalls', f });
  },
};

export const footFx: Record<string, CoreFootFx> = { immortal, immortalbrute, archer, cavalry, chariot, satrap };
