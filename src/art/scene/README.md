# The location kit

Every location and arena is painted with this kit: in screen space (1920×1080, the table's back edge at `TY`), lit by
the feet's one light (`src/art/style`) and built as a stack of named layers so the moving parts can be baked apart
for the live layer. Trattoria (`src/content/art/scene-trattoria.ts`), Beach (`scene-beach.ts`) and Tartarus
(`scene-tartarus.ts`) are the reference scenes: read one before starting a new place.

## The modules

| Module | What's in it |
| --- | --- |
| `kit.ts` | Light and air: `LIGHT`, `FALL` (the direction shadows fall), `Air`/`airMix`/`lineAt`/`inkAt` (depth), `solid()` (a prop's one silhouette: material, light, air, one outline), `within`, `rim`, `bounce`, `castShadow` (soft penumbra plus a tighter core), `groundShadow`, `crevice`/`creviceV` (occlusion where surfaces meet), `lightPool`, `beam`, `glowAt` (and `glowFast`, the same glow from a gradient painted once per colour, for live code drawing many a frame), `haze`, `airWash`, the finishing passes `gradeAll` (with the warm/cool `Split`), `calmLanes`, `vignetteAll`, and helpers (`polyPath`, `rectPath`, `rrPath`, `ellPath`, `boxOf`, `vfill`; `jitter` for colour variation). |
| `paint.ts` | Painterly surfaces: `surface()` (the base for any big surface: colour drift at two scales, painter's strokes, grain), `drift()`/`noiseMask()`/`lay()` (small cached noise fields drawn stretched), `softly()` (paint something big and soft at a small size and draw it up: cheaper than `ctx.filter` blur), wear: `grime()` (patchy dirt along edges and in corners), `streaks()` (stains run down from ledges), `crack()` (hairline cracks with a lit lip), `chips()`. |
| `light.ts` | The shapes real light makes: `lampOnWall()` (a shaded lamp's scalloped pool, the wall above it in shade), `lightPatch()` (a window's light on a surface, cut by its glazing bars), `shaft()` (a beam through dusty air, with streaks and motes), `motes()`, `bounceBand()`, `aoHalo()` (occlusion round a thing against a wall), `groundCast()` (a long shadow laid on the ground by a low light), `dapple()`. |
| `sky.ts` | `skyFill()` (a dithered gradient), `horizonGlow()`, `sun()` (bloom, halo, a disc with a soft limb), `rays()`, `cloud()` (cumulus, stratus or a smoke bank: lit faces turned to the light, shaded underside, a rim where the light is behind, wisps), `cirrus()`, `stars()`, `farLand()`, `aurora()` (the northern lights: curtains folding across the sky, rays rising from a bright hem with a pink fringe, fading violet as they go up; light that adds). |
| `space.ts` | `planet()`, `nebula()`, `starburst()`, `crater()`; the sky's great events: `eclipse()` (the moon's disc, the corona's streamers, the diamond ring; its corona or its disc alone), `blackHole()` (the shadow, the accretion disc lensed over it, the photon ring; `front` dims the near disc where it crosses the shadow, `glow: false` leaves its glow to `blackHoleGlow()` in a layer of its own), `vortex()` (a whirl drawn in to a point: ink, a galaxy), `nova()` (a star blowing apart), `fireTail()` (a fireball's tail). |
| `materials.ts` | Scene materials: `plaster()` (patina, thin spots, damp blooms, edge grime), `bricks()`/`brickPatch()` (recessed mortar in shadow, clinkers, spalls), `woodGrain()`, `board()`, `panel()` (raised and fielded, four lit bevels), `varnish()` (lights reflected along the grain), `marbleVeins()` (polished marble's veins on any surface in its perspective: meandering seams that fork and bleed into the stone, accent threads, a hairline net), `checkerCloth()`/`clothDrape()`, `planksPlane()` (grain, knots, butt joints and nails in perspective), `tableSeam()`/`tableFalloff()`, `water()` (sky reflected at the horizon, depth colour, swells, ripples, a glitter path), `shallows()` (caustics over sand), `foamLace()`, `sand()` (drift, ripples lit on the windward side, glints). |
| `props.ts` | `bottle()` (tinted glass: transmission, thick edges, streak and window glint, a printed label, a caustic on the surface), `drape()` (hanging cloth: folds, gathers, pattern bending with the folds, light through it), `glassPane()`, `innerEdgeDark()`, `flameShape()`, `candle()`, `pendantLamp()`, `herbPot()`, `hang()` (rope, chain), `wallShadow()`. |
| `sculpt.ts` | Carved figures (statues, a toppled head): `sculpt()` models a figure as one height field from tapered limbs, masses, cloth laid over them (folds fanning from a pin or a belt, a rising and falling hem), hollows and curls, melted together with smooth unions, then lights it pixel by pixel (direction and point lamps wrapped round the form, occlusion where forms meet) and weathers it (rain streaks, moss, lichen); `sculptFrame()` maps the figure's own frame (metres) to the screen. Medusa's heroes (`src/content/art/medusaStatues.ts`) are the reference. For a figure lit its own way, `carve()` gives the unlit field (height, inside distance, material, its point of the figure per pixel) and `coverage()` its edge and occlusion: the Titans' Prison's Titans (`src/content/art/titanFigures.ts`, lit and cracked in `scene-titanking.ts`, their cuffs in the `'metal'` material). Carve once and keep the canvas. |
| `layers.ts` | The scene model: `SceneSpec`, `SceneLayer`, `paintStill`, `planLive`, baking. |
| `card.ts` | A topping card's art as a scene in its own small frame (a 720×200 window, or a 560×600 full Legendary card): `CardSceneSpec`, `CARD_SAFE` (what every card shape shows), `focus`/`focusCrop` (chips), `kitCrop` (a corner of a location as an out-of-focus backdrop; `only` some of its layers, `clear` round them), `cardGrade`, `cardVignette`, the live plan by depth (`planCard`). Registry and live code: `src/game/cardArt.ts`; scenes: `src/content/art/card-*.ts` (a world's shared set beside them: `cardShop.ts`, the Trattoria after closing, for the shop's and the tips' cards; `cardKitchen.ts`, its kitchen and tables, for the pizzas' own cards: a wooden peel, a china plate, a toque, bunting, party hats, a cake stand, a pizza with slices gone, a single slice; `cardSky.ts`, the Rooftop's terrace by night, for the sky's and the gods' cards: a night sky, the skyline with its windows lit, the blue gingham table, a storm bank, rain; `cardParlour.ts`, the Devil's parlour, for the trade-offs' cards, each composed for the whole card: a damask wall, a varnished floor in perspective (`parquet`), candles in brass sticks, a contract with its quill and wax seal, dice, and anything turned to dark glass (`obsidian`) or gold (`gilded`), smoke in `wisps`, a helper drawn bigger (`scaledAt`); `cardBits.ts`, feet (`footIn`, with a `rim` light on the edge towards a light and a `glow` aura), pizzas, salt and sweat); the sheet: `?dev&cards`. |
| `fx.ts` | Effects painted into a scene, in the in-play colours: `bolt()` (lightning with forks), `strike()`, `sparks()`, `sting()`, `blast()` (smoke, lobed fireball, tongues, shock ring), `puff()`, `steam()` (wisps curling off something hot), `fireMouth()` (an oven's or a furnace's fire: coals, licking flames, a white-hot heart), `shockRing()` (a wave lying on a surface), `splat()` (a wet burst: a tomato, sauce), `iceBlock()` (clear ice grown round something, what it holds showing through) and `frost()` (rime and feathery crystals over a surface), `flameJet()` (a roaring jet of fire), `fireSheet()` (a sheet of fire along a line, periodic in its phase: wavering tongues with travelling kinks, hotter where they cross, tips breaking off; a still paints phase 0, a live layer burns it), `dizzy()` (stars circling over something stunned). |
| `texture.ts` | Image textures (real surface detail, CC0: `public/art/textures/`, credited in `public/art/CREDITS.md`, made by `node scripts/textures/run.mjs fetch` then `build`; listed in `textureLib.ts`): `skin`, `neoprene` (wet rubber, sharkskin), `leather`, `velvet`, `wool`, `paper`, `wood`, `stone`, `brushed`, `worn` (metal), `lava`, `caustics`, `smoke`. Each has a detail map (`'d'`: grey grain on mid grey), most a height map (`'h'`), paper, wood and lava a colour map (`'c'`). `texture(ctx, name, mask, box, o)` lays one into a shape over what's painted (`overlay` by default: mid grey changes nothing, so the painting's colour and light stay): `scale` (the tile's size in your units), `rot`, `offset` (from the layer's stream to vary it), `form: 'cyl' \| 'sphere'` (wrapped round the form inside `box`, `axis` turning a cylinder), `blend`, `alpha`, `tint`. `bump(ctx, name, mask, box, o)` lights the height map's bumps from the scene's light (`LIGHT.dir`, or `light` for a fire below) and lays the light and shade over the shape. The mask is a `Path2D`, a function painting the mask (its alpha is the strength: soft masks fade it), or `'alpha'` (what the layer has painted so far: a sprite's own pixels; not in a flat piece, whose canvas holds the layers under it too). **Load before painting**: a card scene lists its `textures` (`CardSceneSpec.textures`) and the card painter awaits `loadTextures()` first, in the prebuild's Chrome and in the live fallback (the prebuild holds them while a card paints and paints it with only those: one it uses but doesn't list draws nothing, with a page error naming it); any other painter calls `loadTextures()` itself. A texture not loaded draws nothing and returns false, so the painter's own look stands. With the packs present nothing is painted and nothing is downloaded; the maps are let go a few seconds after the last paint. |
| `treasure.ts` | Gold and tips: `GOLD` (polished gold as a material for `solid()`), `goldSolid()` and `polish()` (the room reflected in bands across the metal), `coin()` (the game's tip coin at any angle; `stamp: false` for plain money with no slice on its face), `coinPile()`, `gild()` (a foot turned to gold, all of it or from a line across it: footIn's `over`), `goldStar()` (a faceted gold star: a medal's, a rating's), `twinkle()` (the four-point glint). |
| `divine.ts` | Heavenly things: `halo()` (a ring of light seen at an angle), `wing()` (a feathered wing spread from its shoulder), `feather()`, `seeingEye()` (the all-seeing eye opened in the air, its rays and glow). A wing takes its own colours; `fireWing()` is a firebird's, burning from the shoulder out. |
| `keyLight.ts` | The lighting pass (Rare pilot): `keyLight(source)` builds a card round one strong light, the way the Epics that pass are lit. Name the light (where it is, its colour, its reach, the surround's dark and the shade's fill) and it gives `surround` (the world falls away into the dark from it, multiplied), `bloom` (its haze, bloom and white-hot heart), `pool`, `lit` (a form painted, then relit: its shade in the fill, the light's colour falling off across it, a rim on the edges facing it; `also` adds a second light such as the moon's cool rim), `contact` and `cast` (firm shadows thrown away from it), `foot` (a roster foot's `FootLight` for where it stands), and the card's `grade` (warm towards the light, cool and richer away) and `shade` (a vignette centred on the light). See "The lighting pass" below. |
| `cardCache.ts` | A card's module caches (feet painted once, a clam's valves, a surface strip): `cardCache(id)` gives a card module its `map()` (a keyed cache) and `slot()` (one value, `.v`), held under the card's id so they're let go (`releaseCardCache`) after the card is painted, when its art is thinned or dropped past the decode cap, and when no element shows it moving (the shop closed, a card scrolled away), and counted in its memory budget (`cardCacheBytes`: the measure runs its live code round its loop and adds what its caches hold). Never keep a canvas in a plain module `let` or `new Map()` in a card. Cards' shared pieces (`cardBits`, `cardSky`, the figures of `../style/figure.ts`) are under `'shared'`. |
| `pixels.ts` | Painting a surface pixel by pixel (written in Common batch 1, shipped in batch 2 with Critical Crust and Heavy Hand): `hash`, `vnoise` and `fbm` (value noise), colour maths on `RGB` triples (`hex`, `mul3`, `add3`, `lerp3`, `sat`, `smooth`, `put`), `pixels(ctx, box, px, ss)` (paint a box in the context's own resolution, `ss` × `ss` samples a pixel; a scale and a move in the context's transform are honoured, so a shape painted in its own units can be drawn scaled), `catmull`/`lengths`/`nearest` (smooth paths; the nearest point on one: along, across and its tangent), `homography` (a flat surface in perspective: the mould of Heavy Hand). Paint once into a still; never per frame. |
| `march.ts` | Solids traced pixel by pixel into a card (written in Common batch 8, shipped in batch 9 with Better Grip): vector maths on `V3` (`dot`, `sub`, `addV`, `scaleV`, `cross`, `norm`, `reflect`), `camera()` (eye, `proj` and `ray` for a camera looking along +y, z up), `march()` (sphere-trace a signed distance), `normalAt()` (its normal from four samples) and `traceSolid(ctx, box, ss, sample, inkW, ink, tol)`: one sample a pixel's centre, `ss` × `ss` more only where a pixel meets another part's id (or, with `tol`, a neighbour's colour differs by more than it), the edges between ids inked at the widths `inkW` names, filtered down and toned with `put`. A hero described as parts (a distance each), shaded per hit: the recipe Combo Chef's pan and Rolling Pin's pin wrote by hand (they keep their own copies); Better Grip and Tip Cup use it. Keep a march cheap: bound each group of parts and return the bound's distance when far from it, hoist fixed points out of the distance function, march no finer than a pixel's footprint. Paint once into a still; never per frame. |
| `values.ts` | A Common's values, measured (the Commons technique study, 2026-12-20; dev only): `cardValues(still, hero)` gives the hero's crown and shade (its brightest and darkest quarter's L*), how far its hue turns into the shade, its pale near-white share, its hard marks at the shop crop, the surround's lit share, the brightest 3%'s share inside the shop crop and (the second study) its `ramp`, the share of the hero's turning tone that turns smoothly rather than in bands; `valueLines()` checks them against `VALUE_TARGETS` (what separated the Commons that shipped from those that stalled). The card loop prints the line for every Common (`--hero cx,cy,rx,ry;…` names the hero, else the focus circle's middle) and `sheet:values` measures several cards at once. Necessary, not sufficient: a card that meets them can still stall on finish. |
| `form.ts` | Smooth form shading (the Commons technique study 2, 2026-12-20): `formTone(n, {key, at, edge, shadeTop, drop, crown, ease, bounce}, nv)` gives a lit solid's tone 0…1 from its normal, a broad eased ramp over the lit side, one crisp step at the terminator and a smooth shade side lifted at the limb; `rampOf(stops)` a smooth colour ramp through hue-turning stops (monotone cubic, baked to 256 entries, so no kinks read as bands); `sheen(rv, dir)` a crisp core and a soft bloom; `dither(x, y)`. Shade a glossy hero (glaze, china, an egg, a coin) as `rampOf(…)(formTone(…))`, then lay its hard marks and glints over it: the shipped Bs turn their tone smoothly and keep hard steps to the terminator and the marks; `Math.round(heat * 6) / 6` bands read as posterised (Sugar High: ramp 2 → 48, shipped). |
| `cardLive.ts` | Small live effects for a card's (or any live layer's) `top` drawing, in scene units: `twinkles()` round something that glints, `motesLive()` (dust lit in a beam), `embersLive()` (sparks rising off a fire), `fallingLive()` (coins, confetti, petals falling and turning), `spiralLive()` (motes drawn in to a point: a whirl's pull), `sparkBursts()` (sparks thrown on demand: a strike, a smack), `fireLive()` (a fireSheet burning live, drawn small and stretched up so its edges stay soft), `liveAll()`. |
| `world.ts` | Worlds that fill a picture, on one ground plane in perspective (`Ground`: a horizon, a vanishing point, depth z from 1 at the frame's foot; `groundX`/`groundY`/`groundZ`, `airDepth` for the air): `wideSky()` (a sky with depth: `'storm'`, `'dusk'`, `'smoke'`, `'starry'`, `'burning'`, `'noon'` (a summer midday, fair-weather cumulus), `'clear'` (not a cloud in it), `'totality'` (a total eclipse: night overhead, a sunset all round the horizon); its clouds on a ceiling in perspective, smaller and hazier towards the horizon, lit towards its light; `skyLight()` gives the kind's haze, light and `Air` for the rest of the picture), `farRidges()` (ranges along the horizon, each nearer one darker and taller, crests lit), `land()` (`'scorched'`, `'plains'`, `'sea'`), `groundShade()` (paint the ground pixel by pixel in its own coordinates with a shader: true foreshortening, octaves fading with distance, a glow layer bloomed over it; `scorchedShader()`: charred plates with glowing seams, hot fissures, ash, and `quiet` (nearer than a depth, under a card's text, the crust settles into soot and ash); `plainsShader()`; `iceShader()`: a frozen lake or fjord, clear black ice with its depth, a net of white cracks and long fractures, snow blown over it in drifts, calm under a card's text), `massif()` (a mountain painted pixel by pixel from a height field: rock and snow by how each point faces, one light wrapped round its forms with the sky in the shade, occlusion in the hollows, ridges and gullies down its faces, the air thick at its foot; carve a brow, a hollow or a face into the height and it reads as part of the rock: Frost Giant's), `crag()` (a mass of rock in an outline: faceted planes lit by their facing, cracks with a lit lip, the stone's grain and bumps, wet glints, `strata` (layered rock: broken ledges), `edgeX` (turned two ways: its far faces in shadow), a rim towards the light), `scorchedLitter()` (rocks and burnt stumps), `spires()` (rock pinnacles lit on one side, their feet in haze), `farFires()`/`scatterFires()` (fires across the land with smoke columns: periodic, so a live layer loops), `heatHaze()`. |
| `flyers.ts` | Creatures in flight, near or far: `flyer()` (a dragon, or a bird: its wing a jointed membrane on a plane flapping round the body, seen a little from below so the membrane always shows; neck and tail sway a beat behind; modelled, not a silhouette: its body a tube shaded round band by band (the sky's rim along its back, the light below up its belly, belly plates, spines), a dragon's head (skull, brow, snout, a jaw that drops as it breathes, horns, teeth, an ember of an eye), legs tucked; its near wing's membrane in panels between the finger bones, dark at the bones and lit through towards its thin trailing edge, billowing, veined, the bones tapered and caught on their lower edge; its far wing's top in the air, the sky along its leading edge; detail drops off with size and depth; a dragon can breathe fire, or open its jaw for a breath its caller draws (`jaw`); its `neck` turns its head (rearing back, turning down) and its breath always leaves the jaws along the head, a far dragon breathing turns its head down onto the plain by itself), `flyerMouth()` (where its breath comes from), `breathDir()` (the way its breath goes), `aimNeck()` (the neck turn that points its jaws at a target), `glideAt()` (a path round a loop: an `'orbit'` that comes near and goes far, or a `'pass'` across the frame and off it; the flyer faces the way it travels all round it, edge-on through the turns, its nose pitched along its climb or dive), `breathAt()` (when it breathes), `flyersLive()` (several on their paths as a live layer: whole wingbeats a loop, so it's seamless). |
| `burn.ts` | Fire's work on any baked image, each step a function of a progress (seamless loops, any moment for a still): `charOf()` (the thing charred: its form kept in near-black, an alligator net of cracks with embers in it, `embers` apart to pulse live, ash on its lit edges), `burnSweep()` (a front of heat crossing it: red-hot ahead, a gold seam at it, char behind with its embers), `crumbler()` (cut once into ragged flakes; `draw(ctx, box, k)` cracks them apart, tears them off on the wind turning and shrinking, dust streaming off them, a few glowing; gone at 1), `rimLit()` (a copy of any image with light along the edges facing each of its lights: a dark charred thing standing off a dark ground at a small size). |
| `bones.ts` | `footBones()`: the skeleton of any roster foot drawn front-on, laid inside its own silhouette (shin, ankle, heel, tarsals, metatarsals fanning to the toes' phalanges, each bone shaded round with a lit edge): a foot burned to the bone (Dragon's Breath) or lit up by a shock so its bones show (Thunder Peel's X-ray); `snap` breaks the shin off ragged. |
| `mirror.ts` | Still water as a mirror and what breaks it: `reflect()` (anything painted above the water laid back in it upside down about its own waterline, darkened, in rows each slid by a ripple field's `wobble`; the rows are laid at full strength on a scratch canvas and that laid in once, so they don't stripe), `rippleField()` (rings spreading from sources at their times: `wobble(y)` for the reflection's rows and `rings(ctx)` drawing each ring's lit near crest and shaded far side; nothing before a source starts or after it ends, so a loop that ends calm is seamless). Bolt from the Blue's lake. |
| `shell.ts` | `shellValve()`: one valve of a ribbed bivalve (a giant clam, a cockle, a scallop) painted pixel by pixel between its lip (zigzag where the ribs lock with the other valve's) and its far edge, seen from the front: a dome turning away to the far edge and the sides, ribs fanning from the far edge to the lip with frilled growth ledges standing up on their crests and fine growth lines between, lit by one light with the water's or the sky's colour in the shade, occlusion in the grooves, a wet glint, the lip's edge catching the light (and `lipGlow`, a light inside spilling over it); its colour in growth bands, crusted with coralline and weedy towards the far edge. Michelin Star's clam. |
| `vinyl.ts` | Glossy surfaces painted pixel by pixel: `vinyl()` (an inflated or lacquered surface from a field over the picture, a pixel at a time: its coverage, colour, height out of the picture, the way it faces before the height bends it, its occlusion; lit by a key wrapped round its forms, an ambient colour in the shade, the environment reflected in it by where a mirror would look (`env`, stronger at grazing angles), the key's sharp highlight and a rim light catching its edges), `skyEnv()` (an environment from a sky's zenith, horizon, ground and a glow), `tubeH()` (a rounded tube's section: a pillar, a bolster, a neck). Pizza Party's bouncy castle and balloons, Endless Feast's hydra. |
| `warp.ts` | A picture bent along a curve: `ribbon()` (the picture cut into slices across its length, each laid along its stretch of a path, turned to it and as wide as `width(s)` says, faded by `alpha(s)`: a foot spaghettified, a scarf streaming, taffy; split into strands by `src`, each strand takes its own path; `bleed` closes the gaps a tight curve opens between slices), `spiralAt()`/`spiralPath()` (a spiral falling in to a centre on a tilted disc: a whirlpool, an accretion disc, a drain). |
| `wind.ts` | Wind you can see: `gust()` (a gust across a box at its progress k: its front sweeping in from upwind as it builds and its tail following it out as it passes; streaks of wind (thin curving lines of dust, longer and brighter at its peak), sheets of dusty air, dust kicked up off the ground, specks of ash, dark flakes tumbling, a few sparks, all driven its way at its speed), `gustEnv()` (its strength: a slow build, a peak, a quicker fall), `gustTravel()` (how far it has carried things: drive anything else on it with this, as Dragon's Breath drives its crumblers, so pieces tear off as it builds and fly at its peak). Seamless: everything is a function of k. |
| `crowd.ts` | A distant crowd of feet on a `Ground`: `crowdRows()` (roster feet front-on in rows, each kind drawn once and scaled, their legs fading up, contact shadows, each row in the air at its depth, `backlit` into silhouette, lit on one side), `footCrowd()` (a still), `crowdLive()` (rows hopping on their own beats). Reads at about 30 px a foot and up: smaller, a foot loses its toes and reads as a post. |
| `litFoot.ts` | A roster foot lit by a card's own light: `litFoot()` / `litFootSteps()` (a stage a step, for a card's `prepare`) paint the game's styled foot exactly as the game draws it (`footFigure`: its toes, nails, shape, colours and accessories) at a pose and any size, with the card's light laid over it: the key's colour on the side towards it and the shade's colour away (multiplied, so its own painting shows), a `wash` over all of it, a `bounce` from below, `rims` along the edges facing lights behind it, its leg fading out upwards (`fade`); `flip` mirrors it (a left foot beside a right) with the light staying put. `drawLitFoot()` draws it at a stance as `drawFigure()` does. Every card foot is the game's own (Tron 2026-12-11): pose it, scale it, light it, char or freeze it, never redraw it. Godspeed's pair, Midas' Curse's, Overclock's bumpers and Phoenix Pact's walkers. The feet sheet (`npm run cardloop -- sheet:feet`, `src/devFeetSheet.ts`) puts every card's biggest foot beside the game's at the same width. `terminator(d, cw, ch, {at, depth, shade, far?, soft?, lift?, bend?})` (and `terminatorOn(canvas, …)`) finishes a big foot drawn on its own canvas with a hard terminator: in each row its far side, away from the light, turns to a flat cool shade over a few texels, a two-tone split that follows the outline (`bend` curves it with the form, `lift` lets the bounce back in at the very edge). A gradient there reads as airbrushed at shop size; the split reads as volume (Rare batch 16; in the kit since batch 17: Mark of the Peel, Do Not Disturb, Bubble Wrap, Thin Crust). |
| `heroFoot.ts` | Kept for reference, used by no card (retired from the cards 2026-12-11: its toes didn't match the game's style). A roster foot as one sculpted form: its leg, calf and shin, ankle bones, the tendons over the ankle fanning over the instep, its toes from its style, lit pixel by pixel in a `HeroLight`. Its tendon ridges are the reference for an idea for the game's feet (`.claude/plans/ideas.md`, "Tendons on the game feet"). On the kit sheet (`hero`). |
| `../style/figure.ts` | A roster foot with its leg at a card stance (`STANCES`: rest, stomp, flinch, struck, thrown, awe, sneak, poised (about to stomp): the rig's `Pose` plus a lean, squash and lift): `drawFigure()`. |
| `src/game/sceneLive.ts` | `registerKitScene(spec, live)`, `KitLive` (`sprite`, `slot`, `pivot`, `img`, `glow`, `wash`, `emitter`, `tex`), motions (`wander`, `flicker`, `sway`), `waveK`, `lerp`, `calm`. |

Use the kit's functions rather than raw fills. If a scene needs something the kit lacks (a new material, a new kind
of light), add it to the kit, generically, so the next place gets it too.

## Layers and the live layer

A `SceneSpec` is a list of layers painted far to near. Each layer has its own seeded random stream (`layerRng`),
so it paints the same alone as in the still.

- **Still layer** (no `motion`): painted into the base. Give it a tight `box` that holds everything it paints,
  shadows and glows too: with the live layer running it may be baked into an overlay cut to that box.
- **`motion: 'sprite'`**: baked to its own texture for the live code to move (`k.sprite(id)`; `k.pivot()` sets a
  hinge for `sway`). A soft one (sky, haze) can take `res: 0.5`.
- **`motion: 'slot'`**: not painted; the live code adds objects at that point in the stack (`k.slot(id)`). Keep its
  box tight: every still layer after it that overlaps the box becomes an overlay.
- **`motion: 'top'`**: the live code's objects go over everything (flames, sparkles, birds); its container comes
  from `k.slot(id)` too (Trattoria's `fx`, Beach's `fx`). Free: prefer it.
- **`liveOnly`**: painted only when live, as a sprite starting at alpha 0 (a night sky, a sunset sea, string-light
  glows). The live code fades it in.
- **`stillOnly`**: painted only in the still (painted flames the live code replaces with moving ones).

Card rules for memory and going live (Legendary cards, `src/game/cardArt.ts`, `src/ui/cardArt.ts`):

- A sprite only the still needs (the moment a moving card holds when it's a still: a list row, reduced motion) is
  `stillOnly`: the live stack never draws it and its pixels are let go once the still is made.
- What the live code paints for itself (feet at their stances, a surface strip, a pizza in relief) goes in its hooks'
  `prepare` (a generator: a slice a step, each well under 50 ms), not in its constructor or a first frame: the page
  runs one slice an idle moment and the card shows its still until it's done, so a shop of six Legendaries never paints
  in one long task. A painter that's slow in one go gets a `…Steps` generator (`reliefTopSteps`, Michelin's
  `clamPartsSteps`, Godspeed's `surfaceSteps`).
- Paint what the live code draws at a texel a unit at most (a card at full size shows no more): a cache at twice that
  is four times the memory for nothing.

Rules that keep memory down:

- Anything still that overlaps an earlier sprite, slot or live-only box is baked into an overlay. Order layers and
  size boxes so overlaps don't cascade: end a live sky at the horizon, end a live sea above the sand, put a glow
  that only adds over the table *after* the table.
- Light that adds (`'lighter'`, `'screen'`: pools, beams, glows, glass sheen) belongs in still layers that stay in
  the base: in a sprite or an overlay it's baked over a transparent canvas and reads as fog. Put it in a
  live-only layer the live code sets to `ADD` (Beach's `lightsGlow` holds the bulbs' pools on the bar) or paint it with plain
  alpha (`glassPane`).
- Shadows (`castShadow`, `aoHalo`) scale with the transform, so they bake correctly at `res < 1`.
- `grade` (colour, pixel-local: `gradeAll` with a `Split`) runs over every baked piece too, by screen position, so
  baked pieces match the still. `shade` (vignette, `calmLanes`, HUD calm) must be plain alpha darkening: it's laid
  over the live stack as one small stretched texture.

Cosmetic randomness: painting uses the layer's `r`; live code uses `crand()`. Never `Math.random`.

## Wave by wave

A location covers waves 1–4 of its stage; wave 5 is the boss's arena. `waveK(wave)` gives 0 on the first wave and
1 on the last. Ease towards it (`shown += (kw - shown) * Math.min(1, dt * 0.6)`) so a wave change is a slow
shift, not a cut. Progression is done live with layers, never by repainting:

- `liveOnly` sprites crossfading over the base (Beach: `sunset` sky and `seaEve` from wave 2, `dusk` sky at wave 3, darkened to night with live stars and moon at wave 4;
  Trattoria: `streetNight` in the window).
- `k.wash(colour, alpha, MULTIPLY)` over the stack for the light's colour (Beach's warm sunset, violet dusk and blue night),
  `ADD` washes and glows for fire (Tartarus's pit).
- `setTint` on moving sprites so they follow the light (Beach's surf: cooler after sunset).
- Lights coming on (Beach's string lights flickering on one by one at sunset and its torch at dusk, Trattoria's candle brighter at night) and events
  getting stronger (Tartarus's eruptions from the third wave).

With Animated stages off nothing here runs: the still is wave 1 and must look complete on its own.

## Arenas and locations

Every stage is a location (waves 1–4, the mini-boss arrives in wave 3) and an arena with the boss's id (wave 5).
Arenas use this same kit and the same rules. An arena is its own place, not a reskin of the location; while it
waits for its art, `PLACEHOLDER` in `src/art/backdrops.ts` lends it another place's. Boss fights drive their
arenas through their own files (`src/core/bosses/*`, heard through their beats): don't edit those. If a fight uses the backdrop (it calls
`quake` or hides parts), keep the ids and layout constants it relies on where the old art had them.

To redraw a place: write `src/content/art/scene-<id>.ts` with a `SceneSpec` and `registerKitScene`. Keep the old art
for the before/after page: built-in art in `backdrops.ts` goes in `REDRAWN`; a painted content module registers its
old scene with `registerLegacyScene` (see `scenes-act9.ts`). Every new place also needs its peel: see `CLAUDE.md`.

## Quality checklist

The bar is the redrawn feet (`?dev&style`). Before calling a place done:

- **No flat fills.** Walls, floors, skies, water and sand start from `surface()`/`plaster()`/`skyFill()`/`water()`/
  `sand()` and carry colour drift (warm lights, cool darks), not just a grey noise overlay.
- **One light.** Key from the top left, warm; shadows fall down-right (`FALL`); a cool rim on far edges; the warm/
  cool `Split` in the grade. Every local light (lamp, window, fire, sun) has its consequences painted: a pool on
  the surfaces it reaches (`lampOnWall`, `lightPatch`, `lightPool`), a bounce on the surface beside it, the side of
  each prop that faces it lit.
- **Contact.** Every prop casts a soft shadow (`castShadow`, `groundShadow`, `groundCast` for a low sun) and sits
  in occlusion (`crevice` where surfaces meet, `aoHalo` against walls). Nothing floats.
- **Materials read.** Plaster has patina with cracks only where stress gathers (corners of openings, under beams);
  wood has grain and varnish where it's polished; brick has mortar in shadow; glass reflects and transmits; cloth
  folds; water has depth, swells and glints; sand has ripples and shadow.
- **Wear tells a story.** Grime in corners and along the floor, soot over fires and lamps, stains under ledges,
  chips on edges people knock. Brick showing through plaster only where something wore it away (a peel rubbing
  the wall, heat round a flue), never as random patches.
- **Props have form:** `solid()` with a material, light and one outline (thinner with depth); detail painted
  inside the form.
- **Depth and air.** Far layers through the `Air` (`airMix`, `depth`); haze where the air is thick; shafts and
  motes where light crosses dusty or smoky air. Motes only against dark air, never scattered over lit surfaces
  (they read as dirt).
- **Calm play area.** The middle of the wall (where feet hover) and the table under the pizzas stay low in
  contrast and detail; `calmLanes` in the shade; nothing bright or busy behind the HUD. `F.contrast()` must
  stay clean.
- **Its own place.** Its own backdrop, music, ambience and effects (see `CLAUDE.md`'s quality bar).
- **Progression.** Wave 1 to wave 4 changes light or weather visibly and smoothly, and the still is complete.

## Performance budgets

Each place is painted while the shop is open (the still, or the live base and its pieces). Measured warm in
desktop Chrome:

- Paint: the still and the live bake each under about 200 ms (references: Trattoria ~180 ms still / ~220 ms bake with its frame-loop pass,
  Beach ~115 / ~170 with its frame-loop pass, Tartarus ~75 cold; about a third of a bake is `gradeAll`).
- Texture memory: the live base is always 7.9 MB (1920×1080); keep the base plus every piece under about 16 MB,
  24 MB at most for a place with a lot moving (Trattoria 16.4 MB with its frame sheets, Tartarus 16.1 MB, Beach 21.1 MB with its frame sheets, two
  skies and a sunset sea).
- Cheap: `lay()` of cached noise fields, gradients, paths. Costly: big `ctx.filter` blurs (use `softly()`, or blur a
  small offscreen canvas as `cloud()` and `lampOnWall()` do), thousands of strokes with their own gradients, and
  pixel loops (`gradeAll` runs once per piece: keep pieces few and tight).
- `res` below 1 for soft sprites and live-only layers (skies 0.5, a sunset sea 0.75, glows 0.33).

To measure, run the planner and bakers from the console on the dev server:

```js
const L = await import('/src/art/scene/layers.ts');
const { BEACH: spec } = await import('/src/content/art/scene-beach.ts');
const plan = L.planLive(spec);
let bytes = 1920 * 1080 * 4;
for (const p of plan.pieces) if (p.kind !== 'slot') { const c = L.bakePiece(spec, p); bytes += c.width * c.height * 4; }
console.log((bytes / 1048576).toFixed(1), 'MB', plan.pieces.map((p) => p.kind + ':' + (p.kind === 'overlay' ? p.layers.map((l) => l.id).join('+') : p.layer.id)));
```

The list of pieces shows which layers became overlays: if one is a surprise, an earlier box overlaps it.

## The card loop: painting a card fast

`npm run cardloop -- <card id>` (leave it running, in the background or its own terminal) starts one Vite and one
headless Chrome of its own for the session and paints that one card fresh on a page with nothing else of the game (no
packs, no art cache): on every save under `src/` or `public/art/` it writes a numbered set to `.cache/cardloop/`: the
still at full size (the clear band dashed, the focus circled), a strip of live frames across the loop with the two
either side of the loop point, and the small sizes (Your Toppings' strips and banner, the full-art rows, a chip); and
prints the band audit, the paint time a piece, the memory against the budget and the loop check. A save to pictures
takes about a second. `npm run cardloop -- --next` waits for the pictures of the save you just made (and repaints if
file events don't reach the loop, as in a sandbox); `--next --at 4.2` adds that moment at full size; `--next --span 1.8,2.6` spreads the strip's frames across that stretch of the loop (a moment up close); `--stop` ends it.
`sheet:kit` in place of a card id paints the kit's test sheet (`src/devKitSheet.ts`; `--only flyer,burn` some panels).
The prebuild and `measure.mjs` run once at the end of a card, not every pass.

## How to check a place

- **`?dev&stages`** (or the floating "🏞 Stages" dev button): every place old next to new, live, with pizzas and
  feet, cycling through the stage's waves. `&only=beach,trattoria` picks cards, `&wave=3` holds a wave, `&still`
  starts in Still.
- **Still toggle** on that page: what Settings → Graphics → Animated stages off shows (`backdropsAnimated()` in
  `src/systems/graphics.ts`). The still must look complete and match wave 1 of the live version.
- **Real play** on each wave of the stage, at desktop and phone size, animated and still:
  `F.startGame({ wave: 11, intros: false })` in `?dev`.
- **`F.contrast()`** (HUD text and buttons over the backdrop) and **`F.layout()`** must come back empty.
- Check the console on the stages page and in play: a layer id the live code asks for that isn't a sprite or slot
  (`k.sprite`, `k.slot`) throws, and the live layer is lost. Then `npx tsc --noEmit`.
- Screenshots at 1920×1080 and phone size for the review passes in `CLAUDE.md`; an independent visual review
  against the feet's bar.

## The lighting pass (every Rare and Common)

Rare run 3's eleven cards all failed against the Epics for the same reasons: evenly lit, one brown value, soft
contact shadows, objects that didn't separate. What Hydra Peel and Pizza Drone do in code, and what `keyLight`
(`keyLight.ts`) now does for any card:

- **One named light.** `keyLight({ x, y, col, reach, dark, fill })`: where it is (the chest's gold, the globe's heart,
  the sun behind the snail), a saturated colour, how far it carries, a coloured dark for the surround (navy, plum,
  bottle green: never plain black or brown) and a cooler fill for the shade.
- **A dark surround.** Paint the backdrop at its true colours, then `L.surround(ctx)`: everything falls away from the
  light into `dark`, through `fill`. The Epics' walls and skies sit near black in the light's own family.
- **The glow.** `L.bloom(ctx)` (a wide haze, a bloom, a white-hot heart) and `L.pool()` where it lands. Big glows add
  (`'lighter'`) over whatever is behind them: keep them in still layers, not sprites. A sprite's own small highlights
  (a specular, a glint, a rim stroke over its own body) are fine in it.
- **Every form lit and rimmed.** Paint each prop inside `L.lit(ctx, box, (c) => …)`: its own painting is dimmed to the
  fill, lit by the key's colour falling off across it (`reach` sets how fast: smaller for a strong near/far side), and
  rimmed on the edges facing the light. Call it per form, not over a whole group, so each gets its own rim. A second
  light (`also`: the moon, a fire's bounce) rims the far side in the complementary colour.
- **Firm contact.** `L.contact()` under everything that touches the ground (a dark core and a penumbra thrown away from
  the light) and `L.cast()` for a shape's shadow on the surface behind.
- **The subject brightest.** The hero sits nearest the light, or gets `a` over 1 in `lit` and a hot specular on top.
- **Feet.** `L.foot([x, y])` is the `light` for `litFoot`: the key from the light's side, the shade in the fill, a rim.
  A big foot finished on its own canvas takes `terminator` (in `litFoot.ts`) for a hard split down its far side.
- **Grade and shade.** `grade: L.grade({ w, h })`, `shade: L.shade({ w, h }, 0.5)` in the spec: warm near the light,
  cool and a little richer away, the vignette centred on the light in the surround's colour.

It all runs at paint time (the prebuild), so it costs a Rare's live layer nothing. Skeleton Key
(`src/content/art/card-skeletonkey.ts`) is the reference.
