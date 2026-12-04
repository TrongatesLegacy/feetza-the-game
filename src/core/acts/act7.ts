// Act 7 · Comics (waves 61–70): the villain feet's rules, with the `Game` as their arena. Their looks (the gang's
// badges and calls, the jetpack's exhaust, the goon's bomb, the speech bubbles and impact words) are
// src/game/view/acts/act7.ts, told through the 'act7feet' beats, beside the act's comic print layer there.
//
// Feet: Henchman Spats arrive in numbered gangs of four and dive in order; Jetpack Jackboots fly in from the
// side; Goon Galoshes light a bomb and drop it on their pizza (smack it mid-air). Doomstomp's last life is
// spared from every blow except a signature move (see src/core/bosses/act7.ts).
//
// As they always were: the bomb's landing spot is drawn on the page's Math.random (rng.page: not the gameplay
// stream), and the bomb starts where its picture hangs on the goon's toe (`goonBomb`, the view's hand-off).

import { HOVER_Y, W } from '../../config';
import { rng } from '../rng';
import { FOOT_BY_ID } from '../../data/feet';
import { heatScale } from '../bosses/brain';
import { doomSpare } from '../bosses/act7';
import type { FightGame } from '../bosses/beats';
import type { CoreFootFx } from '../content';
import type { FootState } from '../foot';

/** A goon's bomb in the air: where it is (the smack's target), and where it lands. */
export interface Bomb {
  at: { x: number; y: number };
  tx: number;
  ty: number;
  done: boolean;
}

export type Act7FeetBeat<F = FootState> =
  /** A foot with lines may say one as it arrives (`chance`, by the view's own draw). */
  | { beat: 'arrives'; f: F; chance: number }
  | { beat: 'gang'; f: F; no: number }
  | { beat: 'gangCalls'; f: F }
  | { beat: 'henchman'; f: F }
  | { beat: 'jetIn' }
  | { beat: 'jet'; f: F; dt: number }
  | { beat: 'goon'; f: F }
  | { beat: 'goonTick'; f: F }
  | { beat: 'fuseLit'; f: F }
  | { beat: 'fizz'; f: F; dt: number }
  /** The bomb leaves the goon's toe (`aimed`: it has a pizza to fall on; else it just fades). */
  | { beat: 'bombOff'; f: F; b: Bomb; aimed: boolean }
  | { beat: 'bombAt'; b: Bomb }
  | { beat: 'bombLanded'; b: Bomb; hit: boolean }
  | { beat: 'defused'; b: Bomb }
  | { beat: 'dud'; f: F }
  | { beat: 'zap'; f: F };

const beat = (g: FightGame, e: Act7FeetBeat) => g.look.boss('act7feet', e);

const bossOnField = (g: FightGame) => g.feet.some((o) => o.alive && o.isBossLike);

const henchman: CoreFootFx = {
  spawn(g, f) {
    const no = Number(f.brain.gangNo ?? 1);
    beat(g, { beat: 'gang', f, no });
    // dive in numbered order: each member hovers a beat longer than the one before
    f.hoverTime += (no - 1) * 0.75;
    if (no !== 1 || bossOnField(g)) return;
    // the leader brings the rest of the gang (none during a boss fight, where they come one at a time)
    const type = FOOT_BY_ID.henchman;
    for (let i = 2; i <= 4; i++) {
      const m = g.waves.spawnFoot(type, g.lanes.pickTarget(null));
      m.brain.gangNo = i;
      m.y -= (i - 1) * 70;
    }
    beat(g, { beat: 'gangCalls', f });
  },
  tick(g, f) {
    beat(g, { beat: 'henchman', f });
  },
};

const jetpack: CoreFootFx = {
  spawn(g, f) {
    beat(g, { beat: 'arrives', f, chance: 0.25 });
  },
  tick(g, f, dt) {
    // fly in from the side the moment it has a lane (not straight down from the top)
    if (!f.brain.jetIn && !f.held && f.state === 'enter' && f.laneX !== null) {
      f.brain.jetIn = true;
      const left = f.laneX < W / 2;
      f.x = left ? -220 : W + 220;
      f.y = (f.hoverY ?? HOVER_Y) - 20;
      f.brain.jetDir = left ? 1 : -1;
      beat(g, { beat: 'jetIn' });
    }
    // exhaust: a vapour trail while cruising in, little flames while hovering, a sputter before the dive
    beat(g, { beat: 'jet', f, dt });
  },
};

/** Where the bomb hangs on the goon's toe, as drawn now (the view's hand-off: its picture on the foot's rig). With no
 *  view (Node), from the foot's place and scale. */
export const goonBomb = {
  at(f: FootState): { x: number; y: number } {
    return { x: f.x + 8 * f.scale, y: f.y - 18 * f.type.scale * f.scale };
  },
};

/** A goon's bomb: drops from the goon onto its pizza. Smack it mid-air to defuse it; if it lands, the pizza loses a slice. */
function dropBomb(g: FightGame, f: FootState): void {
  const p = f.target && !f.target.dead ? f.target : g.lanes.pickTarget(f);
  // (where it is: state the smack reads; the picture follows it. It starts where the bomb hung on the goon's toe, as
  // drawn: core-split debt)
  const { x: x0, y: y0 } = goonBomb.at(f);
  const b: Bomb = { at: { x: x0, y: y0 }, tx: x0, ty: y0, done: false };
  if (!p) {
    beat(g, { beat: 'bombOff', f, b, aimed: false });
    return;
  }
  const h = heatScale(g.run.heat);
  const fall = h.windup(1.25);
  b.tx = p.x + (rng.page() - 0.5) * 60;
  b.ty = p.surfaceY - 30;
  beat(g, { beat: 'bombOff', f, b, aimed: true });
  const st = { k: 0 };
  const tw = g.clock.tween({
    targets: st,
    k: 1,
    duration: fall * 1000,
    ease: 'Quad.In',
    onUpdate: () => {
      b.at.x = x0 + (b.tx - x0) * st.k;
      b.at.y = y0 + (b.ty - y0) * st.k;
      beat(g, { beat: 'bombAt', b });
    },
    onComplete: () => {
      if (b.done) return;
      b.done = true;
      const hit = g.inWave() && !p.dead;
      beat(g, { beat: 'bombLanded', b, hit });
      if (hit) g.combat.hitPizza(p, 1, 'BOMBED!', '#ff8a3a');
    },
  });
  g.addClickable({
    get x() {
      return b.at.x;
    },
    get y() {
      return b.at.y;
    },
    r: 95,
    priority: 2,
    alive: () => !b.done,
    hit: () => {
      if (b.done) return;
      b.done = true;
      tw.remove();
      beat(g, { beat: 'defused', b });
    },
  });
}

const goon: CoreFootFx = {
  spawn(g, f) {
    // the bomb hangs from the clamp on the toe
    f.brain.bomb = 1;
    beat(g, { beat: 'goon', f });
  },
  tick(g, f, dt) {
    if (!f.brain.bomb) return;
    beat(g, { beat: 'goonTick', f });
    if (f.brain.fuse === undefined) {
      // light the fuse a moment into its hover (or as soon as it starts its dive)
      if ((f.state === 'hover' && f.stateT > Math.min(0.5, f.hoverTime * 0.4)) || f.state === 'descend') {
        f.brain.fuse = heatScale(g.run.heat).windup(0.75);
        beat(g, { beat: 'fuseLit', f });
      }
      return;
    }
    // the fizzing spark is the tell
    beat(g, { beat: 'fizz', f, dt });
    f.brain.fuse = Number(f.brain.fuse) - dt;
    if (Number(f.brain.fuse) <= 0) {
      f.brain.bomb = 0;
      dropBomb(g, f);
    }
  },
  kill(g, f) {
    // smacked down before it let go: the bomb falls off as a dud
    if (!f.brain.bomb) return;
    f.brain.bomb = 0;
    beat(g, { beat: 'dud', f });
  },
};

const ultodrone: CoreFootFx = {
  kill: (g, f) => beat(g, { beat: 'zap', f }),
};

export const footFx: Record<string, CoreFootFx> = {
  henchman,
  jetpack,
  goon,
  ultodrone,
  doomstomp: { spare: (g, f, source) => doomSpare(g, f, source) },
};
