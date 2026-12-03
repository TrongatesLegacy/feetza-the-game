// The names the pizzas' declarations share: the kit's one-offs
// (Custom), its looks (Look), per-hit factors (Factor) and flags (Flag), the conditions several pizzas use, and the
// Legendaries' numbers (ACT4…ACT10), declared once for their pizzas, the kits and their STATS tiles. A leaf beside
// the effect vocabulary (it imports only src/effects), so the pizza files can import it.

import { Cond, Enh, LookStyle, Unit } from '../effects';

/** The one-offs a perk does that aren't shared actions (yet): each is PizzaPerkKit's own (src/game/pizzaPerks.ts). */
export const Custom = {
  Meteor: 'meteor',
  SteamVents: 'steamVents',
  Comet: 'comet',
  SirenSong: 'sirenSong',
  PieSplat: 'pieSplat',
  Embers: 'embers',
  Fleece: 'fleece',
  SpreadFire: 'spreadFire',
  SagaVerse: 'sagaVerse',
  KillRush: 'killRush',
  Meatball: 'meatball',
  InkSpray: 'inkSpray',
  Snowball: 'snowball',
  Whirlpool: 'whirlpool',
  TripleBite: 'tripleBite',
  Quake: 'quake',
  Lose: 'lose',
  FrostFire: 'frostFire',
  ForgeStrike: 'forgeStrike',
  LossTipsQuip: 'lossTipsQuip',
  Chest: 'chest',
  // ——— step 3: the stomp defences ———
  Slip: 'slip',
  ShellShut: 'shellShut',
  Ladle: 'ladle',
  Stone: 'stone',
  GhostGuard: 'ghostGuard',
  SandWall: 'sandWall',
  CitadelWall: 'citadelWall',
  HalfStomp: 'halfStomp',
  // ——— step 3: the per-foot auras ———
  TimeStopArrive: 'timeStopArrive',
  PestoSlow: 'pestoSlow',
  PestoLetGo: 'pestoLetGo',
  ChorizoFlare: 'chorizoFlare',
  TimeStopHold: 'timeStopHold',
  PhaseHeal: 'phaseHeal',
  // ——— step 3: a wave opening, and the walls going up ———
  GhostsBack: 'ghostsBack',
  BossShield: 'bossShield',
  RainbowShift: 'rainbowShift',
  MysteryReveal: 'mysteryReveal',
  SinkWave: 'sinkWave',
  SandUp: 'sandUp',
  BridgeUp: 'bridgeUp',
  HarpyReset: 'harpyReset',
  TimeStopSet: 'timeStopSet',
  // ——— step 3: placed, enhanced, destroyed ———
  CenturyStart: 'centuryStart',
  BorrowFirst: 'borrowFirst',
  MysteryFirst: 'mysteryFirst',
  SinkFirst: 'sinkFirst',
  CenturyGrow: 'centuryGrow',
  CitadelPennant: 'citadelPennant',
  Erupt: 'erupt',
  Olympian: 'olympian',
  FenrirHowl: 'fenrirHowl',
  Untouchable: 'untouchable',
  // ——— step 3: the ticking props ———
  HarpyTick: 'harpyTick',
  HarpyBlown: 'harpyBlown',
  BridgeTick: 'bridgeTick',
  CoilTick: 'coilTick',
  CoilHold: 'coilHold',
  GorgonTick: 'gorgonTick',
  GorgonStone: 'gorgonStone',
  MazeTick: 'mazeTick',
  EmberTick: 'emberTick',
  WhirlTick: 'whirlTick',
  InkTick: 'inkTick',
  SootTick: 'sootTick',
  SootCloud: 'sootCloud',
  GhostTick: 'ghostTick',
  RingsTick: 'ringsTick',
  NonnaSecret: 'nonnaSecret',
  // ——— step 3: the wave closing, and Kitchen Sink's next pick ———
  RingsDown: 'ringsDown',
  EpicsAway: 'epicsAway',
  SinkNext: 'sinkNext',
  // ——— step 3: the Legendaries (src/game/pizzaLegends*.ts) ———
  BridgeSparks: 'bridgeSparks',
  FrostSparks: 'frostSparks',
  RoarSparks: 'roarSparks',
  Portal: 'portal',
  RoarEnd: 'roarEnd',
  HoleEnd: 'holeEnd',
  CitadelDown: 'citadelDown',
  TideOff: 'tideOff',
  BakeFreshen: 'bakeFreshen',
  LadleReady: 'ladleReady',
  CitadelUp: 'citadelUp',
  TideReady: 'tideReady',
  FirstBake: 'firstBake',
  Act3Timers: 'act3Timers',
  HoleStep: 'holeStep',
  RippleStep: 'rippleStep',
  TideTick: 'tideTick',
  Cannon: 'cannon',
  Tray: 'tray',
  // ——— the pizza plan's step 5, batch 4: Act 4's Legendaries (src/core/legends4.ts) ———
  PigeonCatch: 'pigeonCatch',
  DoughTick: 'doughTick',
  DoughDown: 'doughDown',
  CathedralStone: 'cathedralStone',
  CathedralUp: 'cathedralUp',
  CathedralTick: 'cathedralTick',
  CathedralDown: 'cathedralDown',
  // ——— the pizza plan's step 5, batch 5: Act 5's Legendaries (src/core/legends5.ts) ———
  QueenGlide: 'queenGlide',
  FreezeReady: 'freezeReady',
  FreezeWatch: 'freezeWatch',
  HoardGrow: 'hoardGrow',
  HoardLost: 'hoardLost',
  // ——— the pizza plan's step 5, batch 6: Act 6's Legendaries (src/core/legends6.ts) ———
  HammyCharge: 'hammyCharge',
  HammyDown: 'hammyDown',
  RewindReady: 'rewindReady',
  Rewind: 'rewind',
  IglooUp: 'iglooUp',
  IglooWall: 'iglooWall',
  IglooTick: 'iglooTick',
  IglooDown: 'iglooDown',
  // ——— the pizza plan's step 5, batch 7: Act 7's Legendaries (src/core/legends7.ts) ———
  DoomShock: 'doomShock',
  ShieldThrow: 'shieldThrow',
  NightFall: 'nightFall',
  // ——— the pizza plan's step 5, batch 8: Act 8's Legendaries (src/core/legends8.ts) ———
  BifrostUp: 'bifrostUp',
  BifrostSplit: 'bifrostSplit',
  BifrostTick: 'bifrostTick',
  BifrostDown: 'bifrostDown',
  HammerBolt: 'hammerBolt',
  ValhallaFeast: 'valhallaFeast',
  ValhallaMark: 'valhallaMark',
  // ——— the pizza plan's step 5, batch 9: Act 9's Legendaries (src/core/legends9.ts) ———
  LastLook: 'lastLook',
  LastLookTick: 'lastLookTick',
  ThreadWatch: 'threadWatch',
  TripleBark: 'tripleBark',
  // ——— the pizza plan's step 5, batch 10: Act 10's Legendaries (src/core/legends10.ts) ———
  DeedStamp: 'deedStamp',
  OvenShift: 'ovenShift',
  OvenFirst: 'ovenFirst',
  FirstLight: 'firstLight',
  FirstSliceClear: 'firstSliceClear',
  FirstSliceArm: 'firstSliceArm',
  FirstSliceMark: 'firstSliceMark',
  // ——— batch 11: The Séance (src/core/legends11.ts) ———
  SeanceCall: 'seanceCall',
} as const;
export type CustomId = (typeof Custom)[keyof typeof Custom];

/** Looks (src/effects/looks.ts): the style makers an item's look is themed with (Look.Burst(Colour.Red)), Look.For
 *  and Look.All, and the perk kit's named looks (a quip, a sound, the pizza's moment: PizzaPerkKit's LOOKS), which a
 *  pizza gives its actions with Look.For(Action.Slow, Look.Sticky). */
export const NamedLook = {
  Pinata: 'pinata',
  FreeReroll: 'freeReroll',
  Feast: 'feast',
  GarlicMeter: 'garlicMeter',
  Sticky: 'sticky',
  Fondue: 'fondue',
  Slipped: 'slipped',
  HotHoney: 'hotHoney',
  ColdSmoked: 'coldSmoked',
  OldTown: 'oldTown',
  MoonCheese: 'moonCheese',
  VictoryLap: 'victoryLap',
  Tuna: 'tuna',
  PerfectPie: 'perfectPie',
  GoldenCrust: 'goldenCrust',
  /** The pizza's own moment, with its usual quip. */
  Fired: 'fired',
  GhostPass: 'ghostPass',
  // ——— step 4: the looks of what's now shared actions ———
  /** Dragon Fruit Flambé's column of fire up the lane (the hits and burns are Action.Area). */
  FireLane: 'fireLane',
  /** Disco Diner Pie's ball and beams (the slow on every foot is Action.Area). */
  DanceBreak: 'danceBreak',
  /** The dance break on one foot: its notes and its ring of light. */
  DanceNote: 'danceNote',
  // ——— step 5, batch 7 ———
  /** Midnight Slice's mark on a foot: the searchlight's reticle finds it (once a foot; the view keeps it on it). */
  NightMark: 'nightMark',
} as const;
export type LookId = (typeof NamedLook)[keyof typeof NamedLook];
export const Look = { ...LookStyle, ...NamedLook } as const;

/** The one-offs' own per-hit factors (Grow.By): PizzaPerkKit's FACTORS. */
export const Factor = {
  /** Gorgon's Gaze: a foot turned to stone takes double. */
  Stone: 'stone',
  /** Rainbow Bridge: a foot in a bridged lane (the best bridge it's under). */
  Bridge: 'bridge',
  /** The Legendaries' boost now (Roar Roast's +30% for 4 s after its roar). */
  LegendRoar: 'legendRoar',
  /** Gorgon's Last Look: a foot that met Medusa's last look takes ×3 while it lasts. */
  LastLook: 'lastLook',
} as const;
export type FactorId = (typeof Factor)[keyof typeof Factor];

/** What the kit keeps that a condition can ask about (Cond.Flag): PizzaPerkKit's FLAGS. */
export const Flag = {
  /** T-Rex Ribs: the table is shaking after a crit. */
  Quaking: 'quaking',
  /** Rinkside Pretzel Pie: the rush after a kill. */
  Rushing: 'rushing',
  /** Seaside Fritto: a slice was lost last wave. */
  LostLastWave: 'lostLastWave',
} as const;
export type FlagId = (typeof Flag)[keyof typeof Flag];


/** A foot that's on the table, not still coming in. */
export const InPlay = Cond.All(Cond.Hittable, Cond.Down(Unit.Px(120)));
export const Standing = Cond.All(Cond.Alive, Cond.Hittable);
/** Some foot is out on the table (Siren's Song only counts its time then). */
export const FeetOn = Cond.AnyFoot(Cond.All(Cond.Alive, Cond.Hittable, Cond.Down(Unit.Px(60))));

/** A foot standing on the table (past the top). */
export const FeetUp = Cond.All(Cond.Alive, Cond.Hittable, Cond.Down(Unit.Px(60)));
/** A foot a Legendary may move: not a friendly zombie, a puppet or a free foot. */
export const Movable = Cond.All(Cond.Not(Cond.Friendly), Cond.Not(Cond.Puppet), Cond.Not(Cond.Free));
/** A foot Silver Service's tray bats: diving or stomping, and movable. */
export const Batable = Cond.All(Cond.Alive, Cond.Hittable, Movable, Cond.Any(Cond.Diving, Cond.Stomping));
/** A foot Cosmic Crouton Supreme's portal can open on. */
export const PortalReady = Cond.All(Cond.Alive, Cond.Hittable, Movable, Cond.Not(Cond.InPortal));

/** Act 4's Legendaries' numbers, declared once: their triggers below, the kit
 *  (src/core/legends4.ts) and their STATS tiles read them from here. */
export const ACT4 = {
  /** Pigeon King's Catch: a diving foot carried off every 10 s (÷ the table's strength). */
  catchEvery: Unit.Seconds(10),
  /** Second Rise: a risen dough foot bites ×0.5 (a Legendary hit, × the strength it rose at) every second for 6 s;
   *  at most 3 up at once. */
  bite: Unit.Mult(0.5),
  biteEvery: Unit.Seconds(1),
  riseFor: Unit.Seconds(6),
  risenMax: Unit.Count(3),
  /** Cathedral Crust: each pizza's first stomp a wave (enhanced two; copies add) is blocked, the foot stone for 1.5 s. */
  stones: Enh(Unit.Count(1), Unit.Count(2)),
  stoned: Unit.Seconds(1.5),
} as const;
/** A foot the Pigeon King's pigeon can carry off: an ordinary foot diving or stomping on the table, one a Legendary
 *  may move, not pinned by a set-piece and not already being taken (a portal, another pigeon). */
export const Catchable = Cond.All(Cond.Alive, Cond.Hittable, Movable, Cond.Not(Cond.Boss), Cond.Not(Cond.Pinned), Cond.Not(Cond.InPortal), Cond.Not(Cond.InTalons), Cond.Any(Cond.Diving, Cond.Stomping), Cond.Down(Unit.Px(120)));
/** A beaten foot that rises again as Second Rise's dough: an ordinary one (never a boss or mini-boss, their Ghost
 *  echoes or twins), not a friendly zombie, not one carried off or taken through a portal. */
export const Risable = Cond.All(Cond.NotEcho, Cond.Not(Cond.Boss), Cond.Not(Cond.Friendly), Cond.Not(Cond.InPortal));

/** Act 5's Legendaries' numbers, declared once: their triggers below, the kit
 *  (src/core/legends5.ts), the table-shaped damage (PizzaPerkKit.modifiers) and their STATS tiles read them. */
export const ACT5 = {
  /** Queen's Glide: every smack glides on to the next foot in its lane (within 120 px across of the smacked foot) for
   *  ×0.5 (a Legendary hit, × the table's strength: enhanced ×0.75, two copies ×1). */
  glide: Unit.Mult(0.5),
  lane: Unit.Px(120),
  /** Brain Freeze: once a wave (one more for each copy), when a pizza drops to 3 slices or fewer, every foot is frozen
   *  4 s (enhanced 6 s: Action.Freeze, ordinary feet only); bosses, mini-bosses and feet a fight moves by hand only
   *  chill (30% for 2 s, SlowStack.Untouched: only when nothing is slowing them, so their own slows are never
   *  touched). */
  freezeAt: Unit.Count(3),
  frozen: Enh(Unit.Seconds(4), Unit.Seconds(6)),
  chillFor: Unit.Seconds(2),
  chill: Unit.Percent(30),
  /** Kraken's Hoard: +5% damage for every wave it goes unstomped (× its strength), up to 10 waves (+50%); a stomp on
   *  it scatters the hoard. */
  hoardPer: Unit.Percent(5),
  hoardMax: Unit.Count(10),
} as const;
/** Act 6's Legendaries' numbers, declared once: their triggers below, the kit
 *  (src/core/legends6.ts) and their STATS tiles read them. */
export const ACT6 = {
  /** Hammy Ha: every 20 s of feet on the table (÷ the table's strength: enhanced every 13.3 s, two copies every 10 s)
   *  it charges for 3 s ("OY… KAME… HAMMY…"), then "HA!": a beam up its lane (110 px either side of its middle) hits
   *  every foot in it for ×6 (a Legendary hit) and sends the ordinary ones back up to the top (bosses only take the
   *  hit). */
  beamEvery: Unit.Seconds(20),
  charge: Unit.Seconds(3),
  beam: Unit.Mult(6),
  beamHalf: Unit.Px(110),
  /** The Witching Hour: once a wave (enhanced twice; one more for each copy), a stomp that lands and takes slices is
   *  rewound 0.6 s later: the slices it took come back and the foot is sent back up to the top. */
  rewinds: Enh(Unit.Count(1), Unit.Count(2)),
  rewindAfter: Unit.Seconds(0.6),
  /** Yeti's Igloo: on boss waves every pizza gets an igloo that blocks 2 stomps (enhanced 3; copies add), at the walls
   *  (after the other walls, before Pizza Stone, traps and stomp shields). */
  igloo: Enh(Unit.Count(2), Unit.Count(3)),
  /** The Séance (batch 11): it channels the perk of the leftmost pizza on the table it can copy (Rule.Seance), its
   *  copy 25% stronger than the pizza it channels (× its own strength: enhanced, the copy enhanced too, ×1.5 × 1.25). */
  seance: Unit.Percent(25),
} as const;
/** A foot Hammy Ha's beam is due for: one on the table it could reach. */
export const Beamable = Cond.All(Cond.Alive, Cond.Hittable, Cond.Not(Cond.Friendly), Cond.Not(Cond.InPortal), Cond.Not(Cond.InTalons), Cond.Down(Unit.Px(60)));

/** Act 7's Legendaries' numbers, declared once: their triggers, the kit
 *  (src/core/legends7.ts) and their STATS tiles read them. */
export const ACT7 = {
  /** Doom Gauntlet: whenever the peel's meter fires (the Peel Slam as it lands, a pressed meter ability, one that goes
   *  off by itself as its meter fills) Doomstomp's gauntlet sends a shockwave out from the peel through every foot on
   *  the field: ×20 each (a Legendary hit, × the table's strength), reaching the furthest 0.45 s later. Ordinary feet
   *  are knocked back; bosses only take the hit. */
  shock: Unit.Mult(20),
  shockFor: Unit.Seconds(0.45),
  shockKnock: Unit.Amount(700),
  /** Star-Spangled Crust: every 10 s of feet on the table (÷ the table's strength) the peel throws Captain Pizzeria's
   *  shield, which ricochets between 5 feet (each the nearest not yet hit), ×3 each (a Legendary hit); ordinary feet
   *  knocked back a little. */
  shieldEvery: Unit.Seconds(10),
  shieldHits: Unit.Count(5),
  shieldHit: Unit.Mult(3),
  shieldKnock: Unit.Amount(420),
  /** Midnight Slice: on night stages every foot on the field is marked, ×1.5 damage taken (its extra × the table's
   *  strength: enhanced ×1.75, two copies ×2), held while it holds (0.25 s past each frame). The strongest mark a foot
   *  has counts: marks never multiply each other. */
  nightMark: Unit.Mult(1.5),
  /** (what an enhanced one's card reads: its extra × 1.5) */
  nightMarkEnhanced: Unit.Mult(1.75),
  markHeld: Unit.Seconds(0.25),
} as const;
/** A foot Star-Spangled Crust's shield can be thrown at: on the table and hittable, not a friendly zombie, a puppet, a
 *  free foot or a foot being carried off. */
export const Ricochetable = Cond.All(Cond.Alive, Cond.Hittable, Movable, Cond.Not(Cond.InPortal), Cond.Not(Cond.InTalons), Cond.Down(Unit.Px(60)));
/** A foot Midnight Slice marks: any hittable one but a friendly zombie (bosses too: a mark is only the damage it takes). */
export const Markable = Cond.All(Cond.Alive, Cond.Hittable, Cond.Not(Cond.Friendly));

/** Act 8's Legendaries' numbers, declared once: their triggers, the kit
 *  (src/core/legends8.ts) and their STATS tiles read them. */
export const ACT8 = {
  /** Bifröst Rainbow: as each wave starts its rainbow bridge links 2 pizzas (enhanced 3; each copy its own bridge),
   *  the one with the fewest slices and the one with the most: a stomp that lands on one is split evenly across the
   *  linked pies (shares carry over as fractions), and a share that would finish a pie crosses to the linked pie with
   *  the most slices instead, while that one can take it (the bridge holds). */
  links: Enh(Unit.Count(2), Unit.Count(3)),
  /** Hammer Feast: every 12th smack (enhanced 8th; counted on each pie, for the run) calls lightning down on the
   *  smacked foot that chains on through 6 feet in all, each the nearest not yet struck at any distance: ×3 each (a
   *  Legendary hit: it never crits or chains further), and an ordinary foot is thunderstruck (stunned 0.5 s). */
  boltEvery: Enh(Unit.Count(12), Unit.Count(8)),
  boltHits: Unit.Count(6),
  bolt: Unit.Mult(3),
  boltStun: Unit.Seconds(0.5),
  boltHop: Unit.Seconds(0.07),
  /** Valhalla Feast: once a run, when a pizza is lost for good (nothing brings it back), every other pizza regrows to
   *  full and is freshened (enhanced: and a stomp shield each). */
  feastShield: Enh(Unit.Count(0), Unit.Count(1)),
  /** (how long after the loss the feast waits to see whether the pie comes back: Untouchable, the Pizza Angel,
   *  Carbonara and Second Oven all bring theirs back 1.1 s on) */
  feastWait: Unit.Seconds(1.2),
} as const;

/** Act 9's Legendaries' numbers, declared once: their triggers, the kit
 *  (src/core/legends9.ts) and their STATS tiles read them. */
export const ACT9 = {
  /** Gorgon's Last Look: a foot whose stomp lands on it (after every defence) meets Medusa's last look: an ordinary
   *  foot is turned to stone for 5 s (Status.Stone), and every foot, bosses too, takes ×3 from everything for those
   *  5 s (its extra × the stomped pie's strength: enhanced ×4). Bosses, mini-bosses, puppets and free feet aren't
   *  stoned: their fights' moves stand. */
  lookFor: Unit.Seconds(5),
  look: Unit.Mult(3),
  /** (what an enhanced one's card reads: its extra × 1.5) */
  lookEnhanced: Unit.Mult(4),
  /** (how far an ordinary foot recoils up off the pie as it sets, so the statue never stands over the pie's face) */
  lookRecoil: Unit.Px(200),
  /** Ariadne's Thread: each dive on it (a foot starting down at it) has a 50% chance (× the pie's strength: enhanced
   *  75%) to lose its way: it turns from the dive and wanders off the table along her thread, 2.2 s on the game
   *  clock (its place in its state), and it's a kill as it leaves (paid and counted, as the pigeon's carry-off). */
  threadChance: Unit.Chance(50),
  /** (what an enhanced one's card reads: its chance × 1.5) */
  threadEnhanced: Unit.Chance(75),
  wanderFor: Unit.Seconds(2.2),
  /** (how far past the table's side it walks before it's gone) */
  wanderOff: Unit.Px(260),
  /** (its kill is paid this far in from the table's side, where the tips can be seen) */
  edgePay: Unit.Px(90),
  /** Triple Crown: every 9 s of feet on the table (÷ the table's strength: enhanced 6 s) Cerberus's three heads bark:
   *  three different feet, picked at random, are each hit ×4 (a Legendary hit) and an ordinary one stunned 2 s;
   *  bosses and mini-bosses take the hit and aren't stunned. */
  barkEvery: Unit.Seconds(9),
  /** (an enhanced one's: 9 s ÷ 1.5) */
  barkEnhanced: Unit.Seconds(6),
  barkHeads: Unit.Count(3),
  bark: Unit.Mult(4),
  barkStun: Unit.Seconds(2),
  /** (the heads rise, then the first lunges; each head after the one before) */
  barkWind: Unit.Seconds(0.25),
  barkGap: Unit.Seconds(0.14),
} as const;
/** A foot Triple Crown's heads can bark at: on the table and hittable, not a friendly zombie, a puppet, a free foot,
 *  one being carried off or one wandering off on Ariadne's thread. */
export const Barkable = Cond.All(Cond.Alive, Cond.Hittable, Movable, Cond.Not(Cond.InPortal), Cond.Not(Cond.InTalons), Cond.Down(Unit.Px(60)));

/** Act 10's Legendaries' numbers, declared once: their triggers, the kit
 *  (src/core/legends10.ts), the shop and their STATS tiles read them. */
export const ACT10 = {
  /** The Proprietor's Deed: every kill pays +50% tips (× the pie's strength: enhanced +75%; never a boss's Ghost echo
   *  or one of several of a boss while another stands, who pay a tenth), and every shop has one topping card free
   *  (Stat.FreeItem: one a shop whatever the copies; the shop picks it, src/core/legends10.ts deedPick). */
  deedTips: Unit.Percent(50),
  /** (what an enhanced one's card reads: its tips × 1.5) */
  deedTipsEnhanced: Unit.Percent(75),
  /** Oven Between Worlds: as each wave opens its oven borrows the power of a random other Legendary (a gameplay draw,
   *  Math.random, never the same one twice running): it grants that Legendary's perk for the wave, at its own strength
   *  (enhanced: the borrowed power enhanced). (the portal opens a moment after the wave's banner) */
  ovenOpen: Unit.Seconds(0.9),
  /** The Very First Slice: every other pizza's perk is 25% stronger (Rule.Boost, as Napoletana's: × its own strength,
   *  enhanced 38%; the numbers that grow with a perk's strength grow, its counts and once-a-run moments don't)… */
  firstBoost: Unit.Percent(25),
  /** (what an enhanced one's card reads: 25% × 1.5, rounded) */
  firstBoostEnhanced: Unit.Percent(38),
  /** …and once a run, when the table's last pizza is lost and nothing else brings one back (Untouchable, the Pizza
   *  Angel, Carbonara, Second Oven: all before it), every pizza on the table comes back on its very first slice
   *  (enhanced 2), fully fresh, and every foot on the table is thrown back to the top. */
  firstSlices: Enh(Unit.Count(1), Unit.Count(2)),
  firstKnock: Unit.Amount(1400),
} as const;

/** The Legendary toppings' numbers (batch 11), declared once: the shop, the kit and their STATS tiles read them. */
export const CROWN = {
  /** The Saffron Crown: the pizza you crown has its perk ×1.5 as strong (its strength, the one Napoletana's boost
   *  and enhancing raise: an enhanced pie's 1.5 becomes 2.25). One pizza at a time. */
  mult: Unit.Mult(1.5),
} as const;
