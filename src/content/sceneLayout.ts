// Layout the backdrops share with code outside their own chunks. The scenes (src/content/art/scene-*.ts) load an act
// at a time (src/game/sceneLoad.ts), so what the run's views, the finale, the ending and the Node core read of a
// place's layout lives here, not in its scene file: the scene files import it from here (and re-export it), so the
// two never part.

import { VX } from '../art/backdrops';
import { rng } from '../art/util';

type Pt = [number, number];

/** The Doom Lab (scene-doomlab.ts); the act's still-mode bubbles, arcs and beacons use it too
 * (src/game/view/acts/act7.ts). */
export const DL = {
  /** The ceiling's underside, the wall's foot on the deck, the console lip's top, the bench's front edge. */
  ceil: 92,
  floor: 612,
  lip: 694,
  front: 1040,
  vault: { x: 960, y: 318, r: 192, hous: 232 },
  /** The vault's electrode horns (the coils' arcs strike them). */
  horns: [
    { x: 706, y: 402 },
    { x: 1214, y: 402 },
  ],
  /** The coils: the toroid's centre, its radii; the drum's foot on the deck. */
  coils: [
    { x: 506, y: 404 },
    { x: 1414, y: 404 },
  ],
  toroid: { rx: 64, ry: 22 },
  coilFoot: 652,
  /** The vats: centre x; the glass from top to bottom; the plinth's foot. */
  vats: [
    { x: 262, col: '#48f08c', deep: '#0c5a3a', name: 'green' },
    { x: 1658, col: '#f04ad2', deep: '#5a0c58', name: 'magenta' },
  ],
  vat: { rx: 80, top: 262, bottom: 584, cap: 222, foot: 664 },
  beacons: [
    { x: 118, y: 200 },
    { x: 1802, y: 200 },
  ],
  monitors: [
    { x: 676, y: 214 },
    { x: 1244, y: 214 },
  ],
  pilasters: [404, 1516],
  ladder: { x: 410, foot: 656, top: 440 },
  knife: { x: 1516, y: 470 },
  table: { rack: { x: 168, y: 812 }, plan: { x: 1736, y: 816 } },
};

/** Titan's Throne (scene-thanfoot.ts); the act's still-mode nebula and falling stars use it too. */
export const TF = {
  /** The throne-rock's far edge (space below it is hidden), the table's front edge. */
  horizon: 604,
  front: 1040,
  /** The halved world: centre, radius, and the cut face's width as a share of the radius. */
  world: { x: 1560, y: 236, r: 190, fx: 0.42 },
  /** The nebula's heart (the act's still-mode glow sits on it). */
  nebula: { x: 470, y: 300 },
  /** Where falling stars run in the clear sky (the act's still mode, and this scene's own comets). */
  starLane: { x0: 300, x1: 640, y0: 30, y1: 90, dx: 300, dy: 170 },
  throne: { x: 960 },
  braziers: [
    { x: 560, foot: 714, bowl: 516 },
    { x: 1360, foot: 714, bowl: 516 },
  ],
  obelisk: { x: 214, foot: 702 },
  pillar: { x: 1722, foot: 700, top: 440 },
  table: { casket: { x: 150, y: 812 }, box: { x: 1790, y: 812 } },
};

/** The Symbiote Lab (Venomnom's arena, scene-venomnom.ts); the fight places its emitters on it
 * (src/core/bosses/comics.ts, the Node core too). */
export const VL = {
  emitters: [{ x: 250, y: 300 }, { x: 1670, y: 300 }],
  tank: { x: 960, y: 420 },
  front: 1040,
};

/** Layout shared with the runtime layers (src/game/finale.ts). */
export const FIN = {
  /** The oven mouth in the Oven Between Worlds: the portal the memories pour out of. */
  portal: { x: VX, y: 420, rx: 330, ry: 300 },
  /** The First Pizzeria's back wall, where the player's peels hang (pegs in rows). */
  wall: { x0: 230, x1: 1400, y0: 450, y1: 740 },
  /** The beehive oven at the First Pizzeria (its mouth glows), in front of the wall's right end. */
  hive: { x: 1665, y: 570, r: 210 },
  /** Where the sun comes up over the First Pizzeria's horizon (its dawn glow is shaped round it). */
  sun: { x: 640, y: 318 },
  front: 1036,
};

/** A ridge line through control points, broken up with small-scale noise (seeded: the same every time). */
export function ridge(ctrl: Pt[], seed: number, amp: number, step = 8): Pt[] {
  const rr = rng(seed);
  const out: Pt[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const [ax, ay] = ctrl[i];
    const [bx, by] = ctrl[i + 1];
    const n = Math.max(1, Math.round(Math.abs(bx - ax) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const e = (1 - Math.cos(t * Math.PI)) / 2;
      out.push([ax + (bx - ax) * t, ay + (by - ay) * e + (rr() - 0.5) * amp + Math.sin((ax + (bx - ax) * t) * 0.05 + seed) * amp * 0.6]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

/** The First Pizzeria's layout the ending's dawn reads (src/game/ending.ts), from its scene (scene-firstpizzeria.ts:
 * the sun about to come up over the far horizon, the oven's platform and mouth, the far range's ridge). */
export const FP_LAYOUT = (() => {
  const SUN = FIN.sun;
  const HIVE = FIN.hive;
  const PLAT = 742;
  return {
    SUN,
    HOR: SUN.y,
    PLAT,
    MOUTH: { x: HIVE.x, half: 90, spring: 666, rise: 74 },
    FAR_RANGE: ridge([[560, 312], [640, 314], [720, 306], [800, 284], [880, 268], [950, 276], [1020, 252], [1090, 238], [1140, 254], [1200, 230], [1270, 214], [1330, 234], [1400, 222], [1470, 246], [1540, 226], [1620, 240], [1700, 224], [1780, 242], [1860, 232], [1960, 250]], 81, 5),
  };
})();

/** A few Elder Futhark runes as strokes in a 0..1 box (the Act 8 scenes: scene-jotunheim.ts, and the old art in scenes-act8.ts). */
export const RUNES: number[][][] = [
  [[0.3, 0, 0.3, 1], [0.3, 0.15, 0.8, 0], [0.3, 0.42, 0.8, 0.25]], // fehu
  [[0.2, 1, 0.2, 0], [0.2, 0, 0.8, 0.3], [0.8, 0.3, 0.8, 1]], // uruz
  [[0.3, 0, 0.3, 1], [0.3, 0.25, 0.75, 0.5], [0.75, 0.5, 0.3, 0.75]], // thurisaz
  [[0.3, 0, 0.3, 1], [0.3, 0, 0.75, 0.25], [0.75, 0.25, 0.3, 0.5], [0.3, 0.5, 0.75, 1]], // raido
  [[0.5, 0, 0.5, 1], [0.5, 0.42, 0.1, 0], [0.5, 0.42, 0.9, 0]], // algiz
  [[0.5, 0, 0.5, 1], [0.5, 0, 0.12, 0.35], [0.5, 0, 0.88, 0.35]], // tiwaz
  [[0.7, 0, 0.3, 0.4], [0.3, 0.4, 0.7, 0.6], [0.7, 0.6, 0.3, 1]], // sowilo
  [[0.1, 0, 0.1, 1], [0.9, 0, 0.9, 1], [0.1, 0, 0.9, 1], [0.9, 0, 0.1, 1]], // dagaz
  [[0.5, 0, 0.85, 0.38], [0.85, 0.38, 0.5, 0.72], [0.5, 0.72, 0.15, 0.38], [0.15, 0.38, 0.5, 0], [0.5, 0.72, 0.15, 1], [0.5, 0.72, 0.85, 1]], // othala
  [[0.25, 0, 0.25, 1], [0.75, 0, 0.75, 1], [0.25, 0.1, 0.75, 0.45], [0.75, 0.1, 0.25, 0.45]], // mannaz
];
