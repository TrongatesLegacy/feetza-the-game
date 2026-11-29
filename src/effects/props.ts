// What a peel or a topping can throw (Action.Throw), and how it flies (docs/effects-plan.md, "Procs and peel
// abilities"). The prop and its flight are gameplay (where the hits land, and when), so they're the action's own;
// what it looks like is the item's look and the prop's art (t_<prop>, src/content/props/throws.ts).
//
//   Action.Throw(Prop.Tomato, Flight.Bounce(Unit.Mult(1.5), Unit.Mult(1)), Unit.Mult(2), Target.Random(1))
//   Action.Throw(Prop.Cannonball, Flight.Explode(Unit.Px(160), Unit.Mult(2)), Unit.Mult(6), Target.Toughest(1)).Knock(Unit.Amount(1000))

import type { NoHit } from './hits';
import type { Mult, Px, Seconds } from './units';

/** Every prop that can be thrown: [one, many] for the descriptions. */
export const THROW_PROPS = {
  tomato: ['tomato slice', 'tomato slices'],
  toenail: ['toenail clipping', 'toenail clippings'],
  polish: ['blob of nail polish', 'blobs of nail polish'],
  coin: ['stolen coin', 'stolen coins'],
  crust: ['crust chunk', 'crust chunks'],
  plate: ['plate', 'plates'],
  duck: ['rubber duck', 'rubber ducks'],
  ring: ['life ring', 'life rings'],
  pineapple: ['pineapple ring', 'pineapple rings'],
  spinach: ['can of spinach', 'cans of spinach'],
  grenade: ['pepper grenade', 'pepper grenades'],
  square: ['square slice', 'square slices'],
  dumbbell: ['dumbbell', 'dumbbells'],
  dough: ['sticky dough ball', 'sticky dough balls'],
  rattle: ['rattle', 'rattles'],
  football: ['football', 'footballs'],
  bowling: ['bowling ball', 'bowling balls'],
  cannon: ['cannonball', 'cannonballs'],
  flatbread: ['flatbread', 'flatbreads'],
  pie: ['cream pie', 'cream pies'],
  olive: ['olive', 'olives'],
  clutter: ['piece of clutter', 'pieces of clutter'],
  coconut: ['coconut', 'coconuts'],
  lasso: ['lasso', 'lassos'],
  skateboard: ['skateboard', 'skateboards'],
  // topping throws (src/content/props/toppings3.ts)
  anchovy: ['anchovy', 'anchovies'],
  meatball: ['meatball', 'meatballs'],
  pizzacutter: ['pizza cutter', 'pizza cutters'],
  calzone: ['calzone', 'calzones'],
  napkin: ['napkin', 'napkins'],
  cloche: ['covered dish', 'covered dishes'],
  wheelcutter: ['rolling cutter', 'rolling cutters'],
  // hero props (src/content/props/heroes.ts)
  wingrang: ['wing-boomerang', 'wing-boomerangs'],
  shield: ['star shield', 'star shields'],
  arrow: ['trick arrow', 'trick arrows'],
  card: ['playing card', 'playing cards'],
  bolt: ['blaster bolt', 'blaster bolts'],
  rocket: ['rocket', 'rockets'],
  crescent: ['crescent dart', 'crescent darts'],
  // god props (src/content/props/gods.ts)
  hammer: ['thunder hammer', 'thunder hammers'],
  // King Leonidas (src/content/props/leonidas.ts)
  spear: ['Spartan spear', 'Spartan spears'],
} as const;
export type ThrowProp = keyof typeof THROW_PROPS;

/** Typed names for the props (the keys their art and saves use). */
export const Prop = {
  Tomato: 'tomato',
  Toenail: 'toenail',
  Polish: 'polish',
  Coin: 'coin',
  Crust: 'crust',
  Plate: 'plate',
  Duck: 'duck',
  Ring: 'ring',
  Pineapple: 'pineapple',
  Spinach: 'spinach',
  Grenade: 'grenade',
  Square: 'square',
  Dumbbell: 'dumbbell',
  Dough: 'dough',
  Rattle: 'rattle',
  Football: 'football',
  Bowling: 'bowling',
  Cannonball: 'cannon',
  Flatbread: 'flatbread',
  CreamPie: 'pie',
  Olive: 'olive',
  Clutter: 'clutter',
  Coconut: 'coconut',
  Lasso: 'lasso',
  Skateboard: 'skateboard',
  Anchovy: 'anchovy',
  Meatball: 'meatball',
  PizzaCutter: 'pizzacutter',
  Calzone: 'calzone',
  Napkin: 'napkin',
  Cloche: 'cloche',
  WheelCutter: 'wheelcutter',
  Wingrang: 'wingrang',
  StarShield: 'shield',
  Arrow: 'arrow',
  Card: 'card',
  Bolt: 'bolt',
  Rocket: 'rocket',
  Crescent: 'crescent',
  Hammer: 'hammer',
  Spear: 'spear',
} as const satisfies Record<string, ThrowProp>;

/** How a thrown prop flies (src/game/projectiles.ts). */
export type FlightId = 'lob' | 'straight' | 'bounce' | 'pierce' | 'ricochet' | 'boomerang' | 'explode' | 'stick' | 'split' | 'roll' | 'beam';
/** A flight and its own numbers: the later hits of a bounce, a ricochet's or a boomerang's way back, a blast's radius
 *  and splash, a roll's lane, how long a prop sticks. */
export interface FlightData {
  how: FlightId;
  o: { more?: number[]; r?: number; splash?: number; stick?: number };
}

const later = (hits: readonly (Mult | NoHit)[]) => ({ more: [...hits] as number[] });

export const Flight = {
  /** Lobbed in an arc at its foot. */
  Lob: { how: 'lob', o: {} } as FlightData,
  /** Straight at its foot. */
  Straight: { how: 'straight', o: {} } as FlightData,
  /** Through every foot in its path. */
  Pierce: { how: 'pierce', o: {} } as FlightData,
  /** Splits into 3 pieces, each finding a foot. */
  Split: { how: 'split', o: {} } as FlightData,
  /** A beam through every foot in a line. */
  Beam: { how: 'beam', o: {} } as FlightData,
  /** Bounces on to more feet: each later hit, in smacks. */
  Bounce: (...hits: [Mult | NoHit, ...(Mult | NoHit)[]]): FlightData => ({ how: 'bounce', o: later(hits) }),
  /** Ricochets off the edge into more feet: each later hit. */
  Ricochet: (...hits: [Mult, ...Mult[]]): FlightData => ({ how: 'ricochet', o: later(hits) }),
  /** Out to a foot and back to another: the hit on the way back. */
  Boomerang: (...hits: [Mult, ...Mult[]]): FlightData => ({ how: 'boomerang', o: later(hits) }),
  /** Explodes where it lands: the blast's radius, and the smacks it deals the other feet in it. */
  Explode: (r: Px, splash?: Mult): FlightData => ({ how: 'explode', o: splash === undefined ? { r } : { r, splash } }),
  /** Rolls through a lane of feet: half the lane's height. */
  Roll: (r: Px): FlightData => ({ how: 'roll', o: { r } }),
  /** Sticks to its foot for a time. */
  Stick: (sec: Seconds): FlightData => ({ how: 'stick', o: { stick: sec } }),
} as const;
