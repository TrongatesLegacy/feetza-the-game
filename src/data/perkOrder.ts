// The order the pizzas' triggers run in on each moment. Each
// pizza declares its triggers itself (its `effects`, src/content/pizzas/); this says only
// which goes first when several share a moment, because the order is part of the game: the seeded random draws
// come in it, the first stomp defence to answer wins, and the per-hit numbers fold in it (to the last bit).
//
// Each entry is a pizza's next trigger of that kind, in the order the pizza lists them (so two of one kind on a pizza,
// Kraken's Hoard's two stomps, run in its own order). Every trigger has its line: a new pizza's go where they belong
// on their moments (a stomp defence before the walls; a wave's start before The First Bake, which is last). One
// without a line still runs, after the listed ones, but `npm run golden` fails on it, and on a line that names no
// trigger (pizzaOrderProblems, src/game/perkEffects.ts).
//
// The comments are the moments' old sections (the hooks they ran in before the effect system).

import { TriggerKind, type TriggerKindId } from '../effects/tags';
import { PizzaPerk } from './pizzaNames';

export const TRIGGER_ORDER: readonly (readonly [PizzaPerk, TriggerKindId])[] = [
  // ——— timers (the old update(): Meteorite Margherita, Disco Diner Pie, Steam Bun Pie, Comet Calzone, Siren's Song) ———
  [PizzaPerk.Meteor, TriggerKind.Every],
  // (Disco Diner Pie: every foot standing slows 30% for 2 s, never strengthening a stronger slow already on it)
  [PizzaPerk.DanceBeat, TriggerKind.Every],
  [PizzaPerk.SteamVent, TriggerKind.Every],
  [PizzaPerk.Comet, TriggerKind.Every],
  [PizzaPerk.SirenSong, TriggerKind.Every],

  // ——— on a kill (the old killed()) ———
  // Cream Pie Supreme leaves a splat where it fell; Phantom Waltz may raise a friendly ghost (15%, up to 60%)
  [PizzaPerk.PieSplat, TriggerKind.OnKill],
  [PizzaPerk.GhostAlly, TriggerKind.OnKill],
  // Ember Shade, Golden Fleece, Surtr's Ember Crust, Skald's Saga: never for a boss's Ghost echo or its twins
  [PizzaPerk.EmberTrail, TriggerKind.OnKill],
  [PizzaPerk.GoldenFleece, TriggerKind.OnKill],
  [PizzaPerk.SurtrSpread, TriggerKind.OnKill],
  // (a boss beaten is on the run's list once its banner is up)
  [PizzaPerk.SkaldSaga, TriggerKind.OnKill],
  [PizzaPerk.KillRush, TriggerKind.OnKill],
  // the pizza the foot was over: Calzone's tip, Bolognese's meatball, Rubber Duck's reroll, Piñata
  [PizzaPerk.TipsAbove, TriggerKind.OnKill],
  [PizzaPerk.Meatball, TriggerKind.OnKill],
  [PizzaPerk.KillReroll, TriggerKind.OnKill],
  [PizzaPerk.Pinata, TriggerKind.OnKill],
  // Thousand-Foot Feast: every 100th kill while it's out (enhanced 70th), a slice for every pizza
  [PizzaPerk.KillSlices, TriggerKind.OnKill],

  // ——— on a smack (the old smacked(), swung() and crit()) ———
  // Dragon Fruit Flambé: 10% a pie that the smack breathes fire up the lane
  [PizzaPerk.FireLane, TriggerKind.OnSmack],
  [PizzaPerk.InkSpray, TriggerKind.OnSmack],
  // Snowball Pie: every 8th smack (enhanced 5th) throws a snowball (the count waits when there's no one to hit)
  [PizzaPerk.Snowball, TriggerKind.OnSmack],
  // Charybdis Swirl: 10% of smacks (enhanced 15%), up to 40%
  [PizzaPerk.Whirlpool, TriggerKind.OnSmack],
  // Three-Headed Hound: every 3rd swing (enhanced 2nd) bites three times
  [PizzaPerk.TripleBite, TriggerKind.OnSwing],
  // T-Rex Ribs: a crit shakes the table
  [PizzaPerk.CritQuake, TriggerKind.OnCrit],

  // ——— on a stomp landing (the old afterStomp(); the stomper must still be standing) ———
  [PizzaPerk.StompMeter, TriggerKind.OnStomp],
  [PizzaPerk.StickyStomp, TriggerKind.OnStomp],
  [PizzaPerk.MazeLost, TriggerKind.OnStomp],
  [PizzaPerk.FondueStick, TriggerKind.OnStomp],
  [PizzaPerk.SlipStomp, TriggerKind.OnStomp],
  [PizzaPerk.HoneyStomp, TriggerKind.OnStomp],
  [PizzaPerk.FirstFreeze, TriggerKind.OnStomp],
  [PizzaPerk.FrostFire, TriggerKind.OnStomp],

  // ——— a wave opens (step 3; the old waveStart()'s table loop): Phantom Waltz's ghosts come back out (one whose pizza
  // left the table goes with it), then pizza by pizza Bufala's shields for a boss, Arcobaleno's new colour, Mystery
  // Meat's reveal on its first wave, then Kitchen Sink's pick. The kit works the stats out again after, if a colour or
  // a pick changed ———
  [PizzaPerk.GhostAlly, TriggerKind.WaveOpen],
  [PizzaPerk.BossShield, TriggerKind.WaveOpen],
  [PizzaPerk.Rainbow, TriggerKind.WaveOpen],
  [PizzaPerk.Mystery, TriggerKind.WaveOpen],
  [PizzaPerk.KitchenSink, TriggerKind.WaveOpen],

  // ——— a wave begins: the walls and the lanes first (Sandcastle Sundae's wall after Arcobaleno's new colour, which
  // may be it; the Bifröst; the harpies' gusts start over; Tikka's clock waits for the first feet) ———
  [PizzaPerk.SandWall, TriggerKind.WaveStart],
  [PizzaPerk.BridgeLane, TriggerKind.WaveStart],
  [PizzaPerk.HarpyGust, TriggerKind.WaveStart],
  [PizzaPerk.TimeStop, TriggerKind.WaveStart],

  // ——— a wave begins (the old waveStart(), after the table loop and the walls) ———
  // Colossus Forge: the waves it has hammered in so far
  [PizzaPerk.ForgeWaves, TriggerKind.WaveStart],
  [PizzaPerk.WaveTips, TriggerKind.WaveStart],
  // Seaside Fritto: a slice went last wave, so this one pays more (its quip, once the banner's gone)
  [PizzaPerk.LossTips, TriggerKind.WaveStart],
  [PizzaPerk.PostBoss, TriggerKind.WaveStart],
  [PizzaPerk.ActStart, TriggerKind.WaveStart],
  // Pirate's Treasure: a chest on the 4th wave of every stage
  [PizzaPerk.Treasure, TriggerKind.WaveStart],

  // ——— the wave is clear (the old waveClear(), after the Forge) ———
  // Kitchen Sink picks the next wave's bonus now, so the shop shows the one you'll get (a random draw, pizza by pizza)
  [PizzaPerk.KitchenSink, TriggerKind.WaveClear],
  [PizzaPerk.Wave5Tips, TriggerKind.WaveClear],
  [PizzaPerk.PerfectTips, TriggerKind.WaveClear],
  // (one pass over the table, the Ghost's pizza too: Supreme's neighbours, then Caviar's crust, pizza by pizza)
  [PizzaPerk.NeighbourRegrow, TriggerKind.WaveClear],
  [PizzaPerk.CrustWaves, TriggerKind.WaveClear],

  // ——— a stomp's defences (step 3; the old preStomp, ladleStomp, stoneStomp, guardStomp, stompDmg) ———
  // Early, before anything else, piercing stomps too: the cream pie's slip (a piercing foot goes through it), Pizza
  // Fantasma's ghost pass (25% a pie), Oyster Rockefeller's shell (shut for 2 s after a stomp, enhanced 3), Nonna's ladle
  [PizzaPerk.PieSplat, TriggerKind.Defend],
  [PizzaPerk.GhostPass, TriggerKind.Defend],
  [PizzaPerk.StompCooldown, TriggerKind.Defend],
  [PizzaPerk.NonnaLadle, TriggerKind.Defend],
  // Cathedral Crust (step 5, batch 4): each pizza's first stomp a wave turns to stone, after Nonna's ladle and before
  // the walls (so a piercing stomp is stoned too; never the Ghost's pizza)
  [PizzaPerk.StoneFirst, TriggerKind.Defend],
  // At the walls (a piercing stomp never gets here): Granite Crust once a wave, then (never on the Ghost's pizza)
  // Phantom Waltz's ghost, Sandcastle Sundae's wall, Sandcastle Citadel's
  [PizzaPerk.StoneStomp, TriggerKind.Defend],
  [PizzaPerk.GhostAlly, TriggerKind.Defend],
  [PizzaPerk.SandWall, TriggerKind.Defend],
  [PizzaPerk.CitadelWall, TriggerKind.Defend],
  // ——— the per-foot auras (step 3; the old update()'s loop over the feet), every frame for each foot standing ———
  // Tikka Time Machine: the clock stops once the wave's first feet are on the table (before the feet are looked at)
  [PizzaPerk.TimeStop, TriggerKind.FrameStart],
  // over the pizza a foot hovers above or comes down on: Chicken Pesto's slow grows the longer it waits (and lets go
  // when it's not over one), Chorizo & Pepper's flare after a long hover, Inferno Calzone's smoulder
  [PizzaPerk.SlowWait, TriggerKind.Aura],
  [PizzaPerk.HoverFire, TriggerKind.Aura],
  [PizzaPerk.BurnAbove, TriggerKind.Aura],
  // across the field: Tikka's freeze holds every foot but a boss while its clock runs; Burrata & Heirloom heals when
  // a boss changes phase (the phases are followed whatever's on the table)
  [PizzaPerk.TimeStop, TriggerKind.Aura],
  [PizzaPerk.PhaseHeal, TriggerKind.Aura],

  // ——— the ticking props (step 3; the old update()'s ticks), every frame after the timers, in this order. Each prop
  // outlives the moment that made it and tidies itself up when its pizza goes, so it runs whatever's on the table ———
  // Harpy Feather Pie's gusts
  [PizzaPerk.HarpyGust, TriggerKind.EachFrame],
  [PizzaPerk.HarpyGust, TriggerKind.EachFrame],
  // the Bifröst shimmers, and goes when its pizza stops bridging
  [PizzaPerk.BridgeLane, TriggerKind.EachFrame],
  // Serpent's Coil holds
  [PizzaPerk.SerpentCoil, TriggerKind.EachFrame],
  [PizzaPerk.SerpentCoil, TriggerKind.EachFrame],
  // Gorgon's Gaze turns feet to stone
  [PizzaPerk.GorgonGaze, TriggerKind.EachFrame],
  [PizzaPerk.GorgonGaze, TriggerKind.EachFrame],
  // Labyrinth Lasagne's lost feet find their way back
  [PizzaPerk.MazeLost, TriggerKind.EachFrame],
  // Ember Shade's embers wait for the next foot
  [PizzaPerk.EmberTrail, TriggerKind.EachFrame],
  // Charybdis Swirl's whirlpools
  [PizzaPerk.Whirlpool, TriggerKind.EachFrame],
  // Squid Ink Nero's ink
  [PizzaPerk.InkSpray, TriggerKind.EachFrame],
  // Chimney Soot Pie's soot
  [PizzaPerk.SootAbove, TriggerKind.EachFrame],
  [PizzaPerk.SootAbove, TriggerKind.EachFrame],
  // Phantom Waltz's ghosts drift by their pizzas
  [PizzaPerk.GhostAlly, TriggerKind.EachFrame],
  // Haunted Hawaiian's rings orbit
  [PizzaPerk.OrbitRing, TriggerKind.EachFrame],
  // Nonna's Secret, once an act
  [PizzaPerk.Nonna, TriggerKind.EachFrame],

  // ——— a pizza placed, enhanced, destroyed (step 3; the old placed(), enhanced(), destroyed()) ———
  // placed: Century Crust's 2 extra slices (bought now, not a saved run coming back); the borrowers' first picks
  // (Arcobaleno's colour, Mystery Meat's hidden perk, Kitchen Sink's bonus), each a random draw, in this order
  [PizzaPerk.BigStart, TriggerKind.OnPlaced],
  [PizzaPerk.BigStart, TriggerKind.OnEnhanced],
  [PizzaPerk.Rainbow, TriggerKind.OnPlaced],
  [PizzaPerk.Mystery, TriggerKind.OnPlaced],
  [PizzaPerk.KitchenSink, TriggerKind.OnPlaced],
  // enhanced: Sandcastle Citadel's keep flies its fourth pennant at once
  [PizzaPerk.CitadelWall, TriggerKind.OnEnhanced],
  // destroyed with its perk on (not stale, and not the Ghost's): Volcano Calzone erupts; Olympian Feast keeps it once
  [PizzaPerk.Erupt, TriggerKind.OnDestroyed],
  [PizzaPerk.SurviveOnce, TriggerKind.OnDestroyed],
  // lost: Fenrir's wolf howls for it (its own loss too, a last howl); Untouchable brings the run's first loss back
  [PizzaPerk.FenrirHowl, TriggerKind.OnLost],
  [PizzaPerk.FirstBack, TriggerKind.OnLost],

  // ——— the per-hit numbers (step 3; the old damageMult, waveDmgMult, tipMult, scoreMult, knockMult, extraDouble and the
  // event, shiny and Golden Menu multipliers). Each folds in the order listed here: the order the old code multiplied
  // and added them in, so every number is the same to the last bit ———
  // a hit's damage: Ham & Mushroom near it (smacks), Jerk Chicken on fast feet, Saffron Lobster on bosses while it's
  // whole, Slayer on bosses, Thermidor on mini-bosses, Cellar Mushroom Medley on the undead, T-Rex Ribs while the table
  // shakes, the Gorgon's stone, the Bifröst, Frostbite on cold feet, Roar Roast's roar (then the wave's own, below)
  [PizzaPerk.NearDmg, TriggerKind.PerHit],
  [PizzaPerk.FastDmg, TriggerKind.PerHit],
  [PizzaPerk.FullBoss, TriggerKind.PerHit],
  [PizzaPerk.Slayer, TriggerKind.PerHit],
  [PizzaPerk.MiniDmg, TriggerKind.PerHit],
  [PizzaPerk.UndeadDmg, TriggerKind.PerHit],
  [PizzaPerk.CritQuake, TriggerKind.PerHit],
  [PizzaPerk.GorgonGaze, TriggerKind.PerHit],
  [PizzaPerk.BridgeLane, TriggerKind.PerHit],
  [PizzaPerk.Frostbite, TriggerKind.PerHit],
  [PizzaPerk.HearthRoar, TriggerKind.PerHit],
  // every hit in a wave, whatever the foot: Victory Lap on an act's first wave, Night Shift at night, Moon Cheese
  // doubles the wave after a boss
  [PizzaPerk.ActStart, TriggerKind.PerHit],
  [PizzaPerk.NightDmg, TriggerKind.PerHit],
  [PizzaPerk.PostBoss, TriggerKind.PerHit],
  // a kill's tips: Mediterranean while it's fully fresh, Champagne in boss waves, Victory Lap, Seaside Fritto after a
  // lost slice, Golden Margherita on golden kills, Golden Fleece on bosses
  [PizzaPerk.FreshTips, TriggerKind.PerHit],
  [PizzaPerk.BossTips, TriggerKind.PerHit],
  [PizzaPerk.ActStart, TriggerKind.PerHit],
  [PizzaPerk.LossTips, TriggerKind.PerHit],
  [PizzaPerk.GoldenDouble, TriggerKind.PerHit],
  [PizzaPerk.GoldenFleece, TriggerKind.PerHit],
  // the pizza a foot was over: Wagyu's score, Marrow's and Rooftop Rosemary's knockback
  [PizzaPerk.ScoreAbove, TriggerKind.PerHit],
  [PizzaPerk.KnockAbove, TriggerKind.PerHit],
  [PizzaPerk.RoofKnock, TriggerKind.PerHit],
  // follow-up smacks: Pizza Romana while it's whole, Rinkside Pretzel Pie's rush
  [PizzaPerk.FullSpeed, TriggerKind.PerHit],
  [PizzaPerk.KillRush, TriggerKind.PerHit],
  // the table's: Porcini's shiny feet, Four-Leaf Clover's events, Fig & Rose's drops, Royal Wedding's Golden Menu
  [PizzaPerk.ShinyDouble, TriggerKind.PerHit],
  [PizzaPerk.EventChance, TriggerKind.PerHit],
  [PizzaPerk.EventDrops, TriggerKind.PerHit],
  [PizzaPerk.GoldenDiscount, TriggerKind.PerHit],

  // Raclette Run: its first stomp each wave (enhanced two) takes half a slice
  [PizzaPerk.HalfStomp, TriggerKind.Soften],

  // ——— the wave closes (step 3; before anything is paid): the rings off the table (they'd hang frozen over the
  // shop), the splats, the soot, the ink and the sand wall go (the ghosts wait out the shop unseen), then the
  // Legendaries': Roar Roast's boost ends, an open hole closes, the Citadel's pennants fly again, no tide still to
  // come, The First Bake tops every pizza up ———
  [PizzaPerk.OrbitRing, TriggerKind.WaveClose],
  [PizzaPerk.PieSplat, TriggerKind.WaveClose],
  [PizzaPerk.HearthRoar, TriggerKind.WaveClose],
  [PizzaPerk.BlackHole, TriggerKind.WaveClose],
  [PizzaPerk.CitadelWall, TriggerKind.WaveClose],
  [PizzaPerk.TidalWash, TriggerKind.WaveClose],
  [PizzaPerk.FirstBake, TriggerKind.WaveClose],

  // ——— the Legendaries L1–L9 (step 3; src/game/pizzaLegends*.ts runs each one-off). Keep their lessons:
  // never move a friendly zombie, a puppet or a free foot; a boss's own slow is never made
  // worse; a hit is Action.Damage with Hit.Legend (legendDmg, scaled with the heat) ———
  // a smack: the Bifröst's and Frostbite's sparks on the smacks they strengthen (their looks, in their old place),
  // Roar Roast's embers, then Cosmic Crouton Supreme's portal (1% a pie, enhanced 1.5%, at most 5%; never a friendly
  // zombie, a puppet, a free foot or one already through)
  [PizzaPerk.BridgeLane, TriggerKind.OnSmack],
  [PizzaPerk.Frostbite, TriggerKind.OnSmack],
  [PizzaPerk.HearthRoar, TriggerKind.OnSmack],
  [PizzaPerk.CroutonPortal, TriggerKind.OnSmack],
  // a wave starts (after every other perk's): Nonna's swats come back, the Citadel goes up, the tide is due every
  // 4th wave (enhanced 3rd), The First Bake freshens the table and bakes a slice over the top
  [PizzaPerk.NonnaLadle, TriggerKind.WaveStart],
  [PizzaPerk.CitadelWall, TriggerKind.WaveStart],
  [PizzaPerk.TidalWash, TriggerKind.WaveStart],
  [PizzaPerk.FirstBake, TriggerKind.WaveStart],
  // every frame (after the props): Roar Roast's and Black Olive Hole's clocks, the hole's pull, the roar's ripple, the
  // tide rolling in, then Big Top Pie's cannon every 20 s of feet on the table (at the toughest) and Silver Service's
  // tray every 15 s once a foot is diving
  [PizzaPerk.HearthRoar, TriggerKind.EachFrame],
  [PizzaPerk.BlackHole, TriggerKind.EachFrame],
  [PizzaPerk.HearthRoar, TriggerKind.EachFrame],
  [PizzaPerk.TidalWash, TriggerKind.EachFrame],
  [PizzaPerk.BigTopCannon, TriggerKind.Every],
  [PizzaPerk.SilverTray, TriggerKind.Every],

  // ——— Act 4's Legendaries L10–L12 (step 5, batch 4; src/core/legends4.ts runs each one-off, its looks in
  // src/game/legendView4.ts) ———
  // Pigeon King's Catch: every 10 s of feet on the table, the Pigeon King's pigeon carries off the front diving foot
  // (an ordinary one; a kill)
  [PizzaPerk.PigeonCatch, TriggerKind.Every],
  // Second Rise: a beaten foot rises again as dough for 6 s, biting the nearest foot every second (its bites on the
  // game clock, every frame); the risen sink as the wave closes
  [PizzaPerk.DoughRise, TriggerKind.OnKill],
  [PizzaPerk.DoughRise, TriggerKind.EachFrame],
  [PizzaPerk.DoughRise, TriggerKind.WaveClose],
  // Cathedral Crust: as a wave starts every pizza is set in stone for its first stomp (its stomp defence is above);
  // the stone shows under each pie, and comes off as the wave closes
  [PizzaPerk.StoneFirst, TriggerKind.WaveStart],
  [PizzaPerk.StoneFirst, TriggerKind.EachFrame],
  [PizzaPerk.StoneFirst, TriggerKind.WaveClose],

  // ——— Act 5's Legendaries L13–L15 (step 5, batch 5; src/core/legends5.ts runs each one-off, its looks in
  // src/game/legendView5.ts) ———
  // Queen's Glide: every smack that lands glides on to the next foot in its lane (once a smack, at the table's
  // strength; the glide is a Legendary hit, so it never crits, chains or sets off what a smack does)
  [PizzaPerk.QueenGlide, TriggerKind.OnSmack],
  // Brain Freeze: a wave's freezes are set as it starts (one for each pizza granting it); each frame it watches the
  // table for a pizza dropping to 3 slices, whatever took them
  [PizzaPerk.BrainFreeze, TriggerKind.WaveStart],
  [PizzaPerk.BrainFreeze, TriggerKind.EachFrame],
  // Kraken's Hoard: a wave cleared without a stomp on it adds to its hoard (its damage: PizzaPerkKit.modifiers, a
  // Grows value); a stomp on it scatters the hoard, whatever its state (a copy's own hoard too: Echo Slice)
  [PizzaPerk.KrakenHoard, TriggerKind.WaveClear],
  [PizzaPerk.KrakenHoard, TriggerKind.OnStomp],
  [PizzaPerk.KrakenHoard, TriggerKind.OnStomp],

  // ——— Act 6's Legendaries L27, L26, L22 (step 5, batch 6; src/core/legends6.ts runs each one-off, its looks
  // in src/game/legendView6.ts) ———
  // Hammy Ha: every 20 s of feet on the table it charges, then fires the HA! beam up its lane; a charge still building
  // as the wave closes fizzles out
  [PizzaPerk.HammyBeam, TriggerKind.Every],
  [PizzaPerk.HammyBeam, TriggerKind.WaveClose],
  // The Witching Hour: a wave's rewinds are set as it starts (one for each copy, an enhanced one two); a stomp that
  // got through every defence and took slices is rewound (never on the Ghost's pizza; the stomper may be down)
  [PizzaPerk.StompRewind, TriggerKind.WaveStart],
  [PizzaPerk.StompRewind, TriggerKind.OnStomp],
  // Yeti's Igloo: on a boss wave every pizza is packed into an igloo as it starts (its stomp wall: after the other
  // walls, so a piercing stomp goes through it as through stomp shields); it melts away as the wave closes
  [PizzaPerk.BossIgloo, TriggerKind.WaveStart],
  [PizzaPerk.BossIgloo, TriggerKind.Defend],
  [PizzaPerk.BossIgloo, TriggerKind.EachFrame],
  [PizzaPerk.BossIgloo, TriggerKind.WaveClose],

  // ——— Act 7's Legendaries L16–L18 (step 5, batch 7; src/core/legends7.ts runs each one-off, its looks in
  // src/game/legendView7.ts) ———
  // Doom Gauntlet: whenever the peel's meter fires (the pizzas' Slam moment, after the peel's own ability) its
  // shockwave goes out through every foot
  [PizzaPerk.DoomShockwave, TriggerKind.Charged],
  // Star-Spangled Crust: every 10 s of feet on the table the peel throws the shield, ricocheting between 5 feet
  [PizzaPerk.ShieldRicochet, TriggerKind.Every],
  // Midnight Slice: night falls as a night stage's wave starts (its showpiece); every frame of it every foot is marked
  [PizzaPerk.NightMark, TriggerKind.WaveStart],
  [PizzaPerk.NightMark, TriggerKind.Aura],

  // ——— Act 8's Legendaries L19–L21 (step 5, batch 8; src/core/legends8.ts runs each one-off, its looks in
  // src/game/legendView8.ts) ———
  // Bifröst Rainbow: as a wave starts its bridge links the weakest pie and the strongest; a stomp that got through every
  // defence (Raclette's half first) is split across them; a bridge whose pie stops granting, or that's down to one pie,
  // comes down; they all come down as the wave closes
  [PizzaPerk.BifrostSplit, TriggerKind.WaveStart],
  [PizzaPerk.BifrostSplit, TriggerKind.Soften],
  [PizzaPerk.BifrostSplit, TriggerKind.EachFrame],
  [PizzaPerk.BifrostSplit, TriggerKind.WaveClose],
  // Hammer Feast: every 12th smack on each pie (enhanced 8th) calls the lightning
  [PizzaPerk.HammerBolt, TriggerKind.OnSmack],
  // Valhalla Feast: a pizza lost (after Fenrir's howl and Untouchable): once a run, if it stays lost, the rest regrow
  [PizzaPerk.ValhallaRegrow, TriggerKind.OnLost],
  // (placed after its feast was held: its aura shows it spent)
  [PizzaPerk.ValhallaRegrow, TriggerKind.OnPlaced],

  // ——— Act 9's Legendaries L23–L25 (step 5, batch 9; src/core/legends9.ts runs each one-off, its looks in
  // src/game/legendView9.ts) ———
  // Gorgon's Last Look: a stomp that landed on it (after every defence: a blocked one never meets her look) turns an
  // ordinary foot to stone and curses every foot ×3; the looks wear off; what a foot under one takes
  [PizzaPerk.LastLook, TriggerKind.OnStomp],
  [PizzaPerk.LastLook, TriggerKind.EachFrame],
  [PizzaPerk.LastLook, TriggerKind.PerHit],
  // Ariadne's Thread: each dive on it is rolled once; a foot that loses its way wanders off the table
  [PizzaPerk.ThreadWander, TriggerKind.EachFrame],
  // Triple Crown: every 9 s three heads bark at three feet
  [PizzaPerk.TripleBark, TriggerKind.Every],

  // ——— Act 10's Legendaries L28–L30 (step 5, batch 10; src/core/legends10.ts runs each one-off, its looks in
  // src/game/legendView10.ts) ———
  // The Proprietor's Deed: what a kill pays (after every other tip number); its deed stamped as a wave clears
  [PizzaPerk.DeedTips, TriggerKind.PerHit],
  [PizzaPerk.DeedTips, TriggerKind.WaveClear],
  // Oven Between Worlds: a new Legendary's power as the wave opens (with Arcobaleno's colour: before every wave-start
  // trigger, so the power it borrows sets up its wave), its first as it's placed
  [PizzaPerk.OvenWorlds, TriggerKind.WaveOpen],
  [PizzaPerk.OvenWorlds, TriggerKind.OnPlaced],
  // The Very First Slice: its dawn light as the wave starts; destroyed, its last stand cleared then armed (with its
  // perk on as it went)
  [PizzaPerk.FirstSlice, TriggerKind.WaveStart],
  [PizzaPerk.FirstSlice, TriggerKind.OnDestroyed],
  [PizzaPerk.FirstSlice, TriggerKind.OnDestroyed],
  // (placed after its last stand was spent: its aura shows it)
  [PizzaPerk.FirstSlice, TriggerKind.OnPlaced],

  // ——— batch 11: The Séance (L31, Act 6; src/core/legends11.ts, its looks src/game/legendView11.ts) ———
  // its séance as the wave starts: the spirit of the pizza it channels called up (a look: what it channels is the
  // rule's, kept up to date on every recompute)
  [PizzaPerk.Seance, TriggerKind.WaveStart],

  // ——— the rules the scene's own code reads (step 4: Effect.Rule, src/game/perkRules.ts), by the rule, never the
  // perk: a stomp's walls, slices and freshness, the feet over a pizza, the table's ———
  // a stomp's walls: Quattro Formaggi's shields, Bufala's light up when they block; Grandma Square's guard; Sicilian
  // Square's thick crust (an enhanced Stromboli's too); Stromboli holds; Pizza Bianca's immunity; Inferno's fireproof
  // slices and freshness: Meat Feast's 4 more (2 more enhanced), Lahmacun's 2 fewer (at least 4, 2 more enhanced, all
  // back after a boss), Garden Veggie's regrowth, Pumpkin Spice never stale (and the table freshened after a boss),
  // Pickle Pie's neighbours, Pizza Fritta's last act, Carbonara rises, Pizza al Taglio's refund, Quattro Stagioni turns
  // the feet over a pizza: Pesto's slow, Marinara's garlic, Tarte Flambée's heat (half as much again enhanced),
  // Diavola's fire (and its curse while possessed), Tandoori's mark, Greek's disarm, Mallow Mountain's bounce,
  // Okonomiyaki on stunned feet
  // the table's: Spinach & Feta's and the Calzone's heals light them up, Birthday Cake's free card, Hawaiian's tenth
  // smack, Cajun Shrimp's slam, the Fig's crusts, Napoletana's boost
  // the borrowers: Echo Slice's copy, Arcobaleno's borrowing, Mystery Meat's big hidden perk, Kitchen Sink's picks,
  // The Séance's channel
];
