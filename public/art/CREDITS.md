# Art credits

The painters' image textures (`textures/`, used by `src/art/scene/texture.ts` while the cards are painted; the
prebuilt packs carry the painted result, so a player's browser doesn't download them). Every source is public domain
(CC0 1.0): no attribution is required, but each is credited here and in `credits.json`. They were downloaded through
each site's own API and download links (`node scripts/textures/run.mjs fetch`), reduced to 512 × 512 and made into
grey detail and height maps (and, where noted, a colour map) by `node scripts/textures/run.mjs build`.

- `skin.webp`, `skin-h.webp` — “Leather White” by Rob Tuytel, Poly Haven, CC0 1.0  
  Source: https://polyhaven.com/a/leather_white  
  Used for skin and pores: fine, soft grain (a foot, a face, a hand).
- `neoprene.webp`, `neoprene-h.webp` — “Scuba Suede” by colormass, Rico Cilliers, Poly Haven, CC0 1.0  
  Source: https://polyhaven.com/a/scuba_suede  
  Used for wet rubber and sharkskin: a tight, even pebble.
- `leather.webp`, `leather-h.webp` — “Leather 037” by Lennart Demes (ambientCG), ambientCG, CC0 1.0  
  Source: https://ambientcg.com/view?id=Leather037  
  Used for leather: creased, worn grain (a boot, a strap, a book).
- `velvet.webp`, `velvet-h.webp` — “Velour Velvet” by colormass, Rico Cilliers, Poly Haven, CC0 1.0  
  Source: https://polyhaven.com/a/velour_velvet  
  Used for velvet: soft pile with its sheen breaks (curtains, a cushion).
- `wool.webp`, `wool-h.webp` — “Caban” by colormass, Rico Cilliers, Poly Haven, CC0 1.0  
  Source: https://polyhaven.com/a/caban  
  Used for wool coat cloth: a woven twill (a coat, a jacket, a hat).
- `paper.webp`, `paper-h.webp`, `paper-c.webp` — “Paper 006” by Lennart Demes (ambientCG), ambientCG, CC0 1.0  
  Source: https://ambientcg.com/view?id=Paper006  
  Used for parchment and paper: fibre and mottling (a contract, a menu).
- `wood.webp`, `wood-h.webp`, `wood-c.webp` — “American Walnut Veneer” by Jenelle van Heerden, Poly Haven, CC0 1.0  
  Source: https://polyhaven.com/a/american_walnut_veneer  
  Used for wood grain: walnut veneer (a table, a frame, a peel).
- `stone.webp`, `stone-h.webp` — “Rock 030” by Lennart Demes (ambientCG), ambientCG, CC0 1.0  
  Source: https://ambientcg.com/view?id=Rock030  
  Used for stone: rough, cracked rock (an idol, a wall, a plinth).
- `brushed.webp`, `brushed-h.webp` — “Metal 009” by Lennart Demes (ambientCG), ambientCG, CC0 1.0  
  Source: https://ambientcg.com/view?id=Metal009  
  Used for brushed metal: fine scratches in one direction (steel, a tank frame).
- `worn.webp`, `worn-h.webp` — “Metal 053 C” by Lennart Demes (ambientCG), ambientCG, CC0 1.0  
  Source: https://ambientcg.com/view?id=Metal053C  
  Used for worn metal: pitted, scuffed iron (armour, brass, an old tool).
- `lava.webp`, `lava-h.webp`, `lava-c.webp` — “Lava 004” by Lennart Demes (ambientCG), ambientCG, CC0 1.0  
  Source: https://ambientcg.com/view?id=Lava004  
  Used for fire and embers: cracked crust over glowing veins (hellfire, coals).
- `caustics.webp` — Caustics (drawn for Feetza), CC0 1.0
  Used for water caustics: a bright web of light (add it over water and what is under it).
- `smoke.webp` — Smoke noise (drawn for Feetza), CC0 1.0
  Used for smoke and noise: soft warped fBm (smoke, mist, steam, clouds).
