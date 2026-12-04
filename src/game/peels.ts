// Peel skins and the achievements that unlock them.
//
// - Feet: defeat N of a foot type (N scales with how common it is).
// - Bosses and mini-bosses: defeat it once.
// - Places: clear 10 waves in a location's stage.
// - Events: deal with N of a wave event.
// - Golden Crusts: bought in the locker (including the jewellery set).
// - Shiny feet: a rare shiny foot unlocks the shiny version of that foot's peel.
// - Event shinies: rare drops from wave events, with a few extremely rare jewels.
// - Acts: complete the act (beat its last boss), on any heat.
// - Zombified feet: defeat one zombified foot of that type (the Zombie Loafer's, or one a zombie peel made). Only
//   feet that can be zombified have one (zombifiableType: no bosses, boss fight pieces or undead).

import type Phaser from 'phaser';
import { BACKDROPS, type LocationId } from '../art/backdrops';
import { ankleOf, drawPeelSkin, handleFrom, headFrom, primeAnkle, PEEL_H, PEEL_W, type CraftKind, type FootAnkle, type PeelLook, type PeelPattern, type PeelShape } from '../art/peelArt';
import { paintCraftHead } from '../art/peelCraftArt';
import { hasPlaceWindow, placeBaseAsync } from '../art/peelPlace';
import { actPrepAsync, medalHooks } from '../art/peelMedal';
import { EVENT_SCENES } from '../art/peelEventDefs';
import { hashStr, makeCanvas, mix, shade } from '../art/util';
import { FOOT_FRAME, styledCanvas } from '../art/feetArt';
import { REST, pose } from '../art/style/kit';
import { legacyArt, styleFor } from '../art/style/registry';
import { liveDefOf } from './liveKit';
import { FEET, FOOT_BY_ID, zombifiableType, type FootType } from '../data/feet';
import { peelZombifier, readCanvas } from './zombieArt';
import { ACTS, STAGES, WAVES_PER_ACT } from '../data/stages';
import { persist, save } from '../systems/save';
import { addCanvas, ensureFootArt, eventCanvases, footArtAsync, footArtReady, footMeta, pizzaTops } from './assets';
import { bitmapCanvas, cachedArt, readArt, readArtBlobs, writeArt } from './artCache';
import PEEL_VERSION from 'virtual:peel-version';
import { PIZZAS, PIZZA_BY_ID } from '../content/pizzaData';
import { UPGRADE_BY_ID } from '../content/toppingData';
import { PEEL_PIE } from '../art/peelPizza';
import type { PizzaType } from '../data/pizzaDefs';
import type { EventId } from './events';
import { HERO_PEELS, type HeroSub } from '../content/heroPeels';
import { godSpecOf } from '../art/peelGod';
import { heroSpecOf } from '../art/peelHero';
import { goalProgress, heatHow } from './heroGoals';
import { godPeelLook } from '../art/godHeads';
import { NEMESES, nemesisOf, nemesisWaves } from './nemesis';
import { Shape } from '../data/pizzaNames';
import { GOD_PEEL } from '../data/moveNames';

export type PeelGroup = 'classic' | 'golden' | 'jewel' | 'foot' | 'boss' | 'place' | 'event' | 'pizza' | 'shinyFoot' | 'zombieFoot' | 'shinyEvent' | 'master' | 'act' | 'hero' | 'god';

export interface PeelDef {
  id: string;
  name: string;
  group: PeelGroup;
  /** How it's unlocked, for the locker. */
  how: string;
  /** Extra detail on hover (a list too long for the unlock line). */
  tip?: string;
  /** Achievement progress, for peels that unlock themselves. */
  progress?: () => [number, number];
  /** Golden Crust price, for peels bought in the locker. */
  cost?: number;
  /** Event drop: which event and the chance per event dealt with. */
  drop?: { event: EventId; chance: number };
  /** Foot, boss, shiny and zombified foot peels: which foot. */
  foot?: string;
  /** A zombified foot peel: its art is the foot's, rotted (src/game/zombieArt.ts). */
  zombie?: boolean;
  shiny?: boolean;
  /** Extremely rare. */
  ultra?: boolean;
  /** Hero peels: their section in the HEROES tab. */
  sub?: HeroSub;
  /** God peels: their pantheon. */
  pantheon?: 'greek' | 'norse';
  look: () => PeelLook;
}

/** Cleared waves a pizza must sit on the table for its peel. */
export const PIZZA_WAVES = 20;
/** Wave to reach with a Crust peel equipped to master it. */
export const MASTER_WAVE = 60;

const EVENT_LABEL: Record<EventId, [string, string]> = {
  balloon: ['Tip Balloon', 'Pop'],
  drone: ['Delivery Drone', 'Catch'],
  moth: ['Pepper Moth', 'Swat'],
  seagull: ['Golden Seagull', 'Smack'],
  chest: ['Pizza Box Chest', 'Open'],
  mimic: ['Mimic', 'Beat'],
  sighting: ['Hero Sighting', 'Catch'],
  // Act 9 · Greek myths
  charybdis: ['Charybdis', 'Close'],
};
const EVENT_NEED: Record<EventId, number> = { balloon: 10, drone: 5, moth: 5, seagull: 2, chest: 5, mimic: 3, sighting: 3,
  // Act 9 · Greek myths
  charybdis: 3 };
const EVENT_KEY: Record<EventId, string> = { balloon: 'ev_balloon', drone: 'ev_drone', moth: 'ev_moth', seagull: 'ev_seagull', chest: 'ev_chest', mimic: 'ev_mimic', sighting: 'ev_sighting',
  // Act 9 · Greek myths
  charybdis: 'ev_charybdis' };

/** Kills needed for a regular foot's peel: common feet need more, rare ones fewer. */
export function killsNeeded(f: FootType): number {
  const w = f.weight;
  if (w <= 0) return 3; // golden, crusty, mimic: special appearances
  if (w >= 6) return 50;
  if (w >= 5) return 35;
  if (w >= 4) return 25;
  if (w >= 3) return 15;
  return 10;
}

const PLURAL_EXCEPTIONS: Record<string, string> = {};
function plural(name: string, n: number): string {
  if (n === 1) return name;
  return PLURAL_EXCEPTIONS[name] ?? (/s$/i.test(name) ? name : `${name}s`);
}

const SHAPES: PeelShape[] = ['round', 'oval', 'square', 'paddle'];
/** Feet that are really objects (or carry lettering): their peel heads stay upright. */
const UPRIGHT = new Set(['jukebox', 'riot', 'ketchup', 'chimney', 'rover', 'milkshake',
  // Act 9 · Greek myths (the hoplite's shield has a lambda on it)
  'hoplite',
  // Dough Boy's face only reads the right way up (and his lumpy sole would make a ragged top)
  'doughboy',
  // the Head Waiter's monogrammed salver, and the covered dish a delivery waiter carries
  'headwaiter', 'deliverywaiter']);
const FOOT_PATTERNS: PeelPattern[] = ['spots', 'stripes', 'waves', 'checker', 'stars', 'bubbles', 'bolts', 'grain'];
const BOSS_PATTERNS: PeelPattern[] = ['flames', 'bolts', 'scales', 'marble', 'stars'];

/** A foot's texture cut to its visible pixels, and where the cut starts (texels from the play texture's left and top
 * edges; negative past them): the animated peels place their layers by it (src/art/peelLive.ts). */
export interface FootCrop {
  art: HTMLCanvasElement;
  x: number;
  y: number;
}
const trimCache = new Map<string, FootCrop>();
/** Room (design units) either side a redrawn foot's peel art is drawn with. */
const WIDEN = 60;

/** A foot's crop in the art cache (versioned by the peels' source too: the crop is made here). */
const cropKey = (id: string) => `crop:${PEEL_VERSION}:${id}`;
/** What a crop's cache entry keeps besides its image. */
interface CropData {
  x: number;
  y: number;
  ankle: FootAnkle;
}

/** The foot texture cropped to its visible pixels, so the emblem fills its disc. Made the first time it's asked for
 * (a redraw of the foot and a read of its pixels: 25–100 ms) and saved to the art cache; footCropAsync gets it from
 * there instead, decoded off the main thread. */
export function footCrop(id: string): FootCrop | null {
  let out = trimCache.get(id);
  if (out) return out;
  const meta = ensureFootArt(null, id);
  if (!meta?.textures.foot) return null;
  // a redrawn foot is drawn again with room either side: parts that reach past the play texture's frame (a bunny
  // slipper's ears) would be cut square there
  const type = FOOT_BY_ID[id];
  const styled = !!type && !!styleFor(id);
  const widen = styled ? WIDEN * type.scale * meta.textures.res : 0;
  const src = styled ? styledStill(type, meta.textures.res) : meta.textures.foot;
  const ctx = src.getContext('2d')!;
  const { width: w, height: h } = src;
  const data = ctx.getImageData(0, 0, w, h).data;
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (data[(y * w + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 <= x0 || y1 <= y0) out = { art: src, x: -widen, y: 0 };
  else {
    // (a canvas whose pixels stay on the CPU: the ankle is measured from them next, at no readback)
    const [c, cctx] = readCanvas(x1 - x0 + 4, y1 - y0 + 4);
    cctx.drawImage(src, x0 - 2, y0 - 2, c.width, c.height, 0, 0, c.width, c.height);
    out = { art: c, x: x0 - 2 - widen, y: y0 - 2 };
    if (!legacyArt()) {
      const d: CropData = { x: out.x, y: out.y, ankle: ankleOf(c) };
      writeArt(cropKey(id), [c], d, true);
    }
  }
  trimCache.set(id, out);
  return out;
}

const cropLoads = new Map<string, Promise<void>>();

/** Is this foot's crop made (footCrop is then free)? */
export function footCropReady(id: string): boolean {
  return trimCache.has(id);
}

/** footCrop for pages that can wait a moment (the Peel Locker): from the art cache when it has it (decoded off the
 * main thread, with its ankle measured), otherwise made once the foot's art is in (itself from the cache where it
 * can be). */
export function footCropAsync(id: string): Promise<void> {
  if (trimCache.has(id) || !FOOT_BY_ID[id]) return Promise.resolve();
  let p = cropLoads.get(id);
  if (!p) {
    p = (async () => {
      const key = cropKey(id);
      if (!legacyArt() && cachedArt(key)) {
        const r = await readArt(key, 1500);
        const d = r?.data as CropData | null | undefined;
        if (trimCache.has(id)) r?.bitmaps.forEach((b) => b.close());
        else if (r && d && typeof d.x === 'number' && typeof d.y === 'number' && d.ankle && r.bitmaps.length === 1) {
          const art = bitmapCanvas(r.bitmaps[0]);
          primeAnkle(art, d.ankle);
          trimCache.set(id, { art, x: d.x, y: d.y });
          // (its foot's metrics are read beside it: in from the cache too, not drawn on the spot)
          await footArtAsync(id);
          return;
        } else r?.bitmaps.forEach((b) => b.close());
      }
      await footArtAsync(id);
      footCrop(id);
    })().finally(() => cropLoads.delete(id));
    cropLoads.set(id, p);
  }
  return p;
}

/** Hand-tuned: feet whose swinging parts grow from behind the body on a peel (a bunny slipper's ears: drawn over
 * it, their flat roots show), in the still and the living peel alike. */
export const PARTS_BEHIND = new Set(['bunny']);

/** A redrawn foot's still for its peel, drawn with room either side (parts that reach past the play texture's frame
 * would be cut square there). PARTS_BEHIND feet hang their swinging parts behind the body, as their living peel does. */
function styledStill(type: FootType, res: number): HTMLCanvasElement {
  const s = type.scale * res;
  if (!PARTS_BEHIND.has(type.id)) return styledCanvas(type, REST, { live: false }, undefined, s, WIDEN);
  const body = styledCanvas(type, REST, { live: true }, undefined, s, WIDEN);
  const [c, ctx] = makeCanvas(body.width, body.height);
  const parts = Object.values(styleFor(type.id)?.parts ?? {});
  const at = () => ctx.setTransform(s, 0, 0, s, (FOOT_FRAME.padX + WIDEN) * s, FOOT_FRAME.padY * s);
  for (const part of parts.filter((q) => q.pivot)) {
    at();
    part.draw(ctx, type.art, 0);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(body, 0, 0);
  for (const part of parts.filter((q) => !q.pivot)) {
    at();
    part.draw(ctx, type.art, 0);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}

function footEmblem(id: string): CanvasImageSource | null {
  return footCrop(id)?.art ?? null;
}

/** The rot for a zombified foot peel's art (planned from the foot's peel art), or null before its art is drawn. */
export function zombifierOf(f: FootType): ReturnType<typeof peelZombifier> | null {
  const crop = footCrop(f.id);
  const meta = footMeta[f.id];
  if (!crop || !meta) return null;
  return peelZombifier(f.id, f.art, crop, f.scale * meta.textures.res, FOOT_FRAME.padX, FOOT_FRAME.padY);
}

const zombieCache = new Map<string, HTMLCanvasElement>();

/** A zombified foot peel's emblem: the foot's peel art rotted (made the first time it's shown, then kept). */
function zombieEmblem(f: FootType): HTMLCanvasElement | null {
  const hit = zombieCache.get(f.id);
  if (hit) return hit;
  const crop = footCrop(f.id);
  const z = zombifierOf(f);
  if (!crop || !z) return null;
  const [c, ctx] = readCanvas(crop.art.width, crop.art.height);
  ctx.drawImage(crop.art, 0, 0);
  const sTex = f.scale * footMeta[f.id].textures.res;
  z(c, (crop.x / sTex) - FOOT_FRAME.padX, (crop.y / sTex) - FOOT_FRAME.padY, sTex);
  zombieCache.set(f.id, c);
  if (!legacyArt()) writeArt(zombieKey(f.id), [c], { ankle: ankleOf(c) }, true);
  return c;
}

/** A zombified foot's emblem in the art cache (the rot is 20–60 ms a foot). */
const zombieKey = (id: string) => `zemb:${PEEL_VERSION}:${id}`;
const zombieLoads = new Map<string, Promise<void>>();

/** zombieEmblem for pages that can wait (the Peel Locker): from the art cache when it has it, with its ankle
 * measured; otherwise its foot's crop first (from the cache too), and the rot made then. */
export function zombieEmblemAsync(id: string): Promise<void> {
  const f = FOOT_BY_ID[id];
  if (!f || zombieCache.has(id)) return Promise.resolve();
  let p = zombieLoads.get(id);
  if (!p) {
    p = (async () => {
      await footCropAsync(id);
      const key = zombieKey(id);
      if (zombieCache.has(id) || legacyArt() || !cachedArt(key)) return;
      const r = await readArt(key, 1500);
      const d = r?.data as { ankle?: FootAnkle } | null | undefined;
      if (r && !zombieCache.has(id) && d?.ankle && r.bitmaps.length === 1) {
        const art = bitmapCanvas(r.bitmaps[0]);
        primeAnkle(art, d.ankle);
        zombieCache.set(id, art);
      } else r?.bitmaps.forEach((b) => b.close());
    })().finally(() => zombieLoads.delete(id));
    zombieLoads.set(id, p);
  }
  return p;
}

/** Everything a foot-based peel's look needs (its foot's crop; a zombified one's rot), loaded ahead where it can
 * be: drawing it is then quick. */
export function footPeelReady(peelId: string): Promise<void> {
  const fid = peelFootId(peelId);
  if (!fid) return Promise.resolve();
  return PEEL_BY_ID[peelId]?.zombie ? zombieEmblemAsync(fid) : footCropAsync(fid);
}

/** Is everything footPeelReady loads in? */
export function footPeelIsReady(peelId: string): boolean {
  const fid = peelFootId(peelId);
  if (!fid) return true;
  return PEEL_BY_ID[peelId]?.zombie ? zombieCache.has(fid) : footCropReady(fid);
}

const glowCache = new Map<string, { art: HTMLCanvasElement; a: number } | null>();

/** Feet drawn dark under an emissive layer (neon, magma, Hyperion): that layer, cut as the foot's peel art is, and
 * how strongly a still foot shows it (the same steady glow a still foot keeps in play: src/game/liveKit.ts). */
function footGlow(f: FootType): { art: HTMLCanvasElement; a: number } | null {
  if (glowCache.has(f.id)) return glowCache.get(f.id)!;
  const def = liveDefOf(f.id);
  const crop = footCrop(f.id);
  let out: { art: HTMLCanvasElement; a: number } | null = null;
  if (def?.glow && crop && styleFor(f.id)) {
    const s = f.scale * footMeta[f.id].textures.res;
    const em = styledCanvas(f, pose({ heat: 0 }), { live: false, emissive: true }, undefined, s, WIDEN);
    const [c, cx] = makeCanvas(crop.art.width, crop.art.height);
    cx.drawImage(em, -(crop.x + WIDEN * s), -crop.y);
    out = { art: c, a: Math.min(1, (def.glow.base ?? 0.55) + (def.glow.depth ?? 0.4) * 0.5) };
  }
  // (not before the foot's textures are made: asked too early, it would stay dark all session)
  if (crop || !def?.glow) glowCache.set(f.id, out);
  return out;
}

/** Little words that stay lower-case inside a name ('Queen of the Rink'). */
const SMALL_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to']);
/** Words that stay in capitals. */
const ACRONYMS = new Set(['UFO']);

/** 'THE HEAD WAITER' → 'Head Waiter', 'GHOST OF FEET PAST' → 'Ghost of Feet Past', 'UFO TOE' → 'UFO Toe'
 *  (boss names are stored in capitals). */
export function titleCase(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .replace(/^THE /, '')
    .split(' ')
    .map((w, i) => {
      if (ACRONYMS.has(w)) return w;
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.replace(/(^|-)([a-z\u00e0-\u00fe])/g, (_, a: string, b: string) => a + b.toUpperCase());
    })
    .join(' ');
}

/** 'Iron Heel' → 'Iron Heel Peel', but 'Mirror Peel' stays as it is. */
/** Boss peels whose plain name would clash with another peel's (Zeus the boss vs the Zeus god peel). */
const BOSS_PEEL_NAME: Record<string, string> = { zeus: 'Storm Throne Zeus Peel' };

const peelName = (name: string) => (/\bPeel$/.test(name) ? name : `${name} Peel`);

/** A zombified foot peel: the foot's own look, its art rotted, a sickly head and drips, no glow (it's dead). */
function zombieFootLook(f: FootType): PeelLook {
  const l = footLook(f, false);
  return {
    ...l,
    head: headFrom(mix(l.head[1], '#7f9a5a', 0.55)),
    pattern: 'drips',
    patternColor: '#4f6a2a',
    footArt: zombieEmblem(f),
    footGlow: null,
    trail: '#8adf4a',
    seed: `zombie:${f.id}`,
  };
}

/** Hand-tuned: places on a foot's peel its pattern keeps off, as design-space ellipses [x, y, rx, ry] (the Immortal
 * Brute's great eye and its lids: stars over it read as dirt). */
const PATTERN_HOLES: Record<string, [number, number, number, number][]> = {
  immortalbrute: [[110, 106, 64, 50]],
};

/** A foot's pattern holes in its peel art's pixels. */
function patternHoles(f: FootType): [number, number, number, number][] | undefined {
  const holes = PATTERN_HOLES[f.id];
  const crop = holes && footCrop(f.id);
  if (!holes || !crop) return undefined;
  const s = f.scale * footMeta[f.id].textures.res;
  const widen = styleFor(f.id) ? WIDEN : 0;
  return holes.map(([x, y, rx, ry]) => [(x + FOOT_FRAME.padX + widen) * s - (crop.x + widen * s), (y + FOOT_FRAME.padY) * s - crop.y, rx * s, ry * s]);
}

function footLook(f: FootType, shiny: boolean): PeelLook {
  const a = f.art;
  const h = hashStr(f.id);
  const base = a.primary ?? a.skin;
  const accent = a.secondary ?? a.nails ?? a.legColor ?? shade(base, -0.45);
  let pattern: PeelPattern = FOOT_PATTERNS[h % FOOT_PATTERNS.length];
  if (a.leg === 'fur' || a.hair) pattern = 'fur';
  if (a.leg === 'scales') pattern = 'scales';
  if (a.ghost) pattern = 'bubbles';
  if (a.lava) pattern = 'flames';
  if (a.zombie) pattern = 'drips';
  const boss = !!(f.boss || f.mini);
  if (boss) pattern = BOSS_PATTERNS[h % BOSS_PATTERNS.length];
  return {
    shape: boss ? 'spade' : SHAPES[(h >>> 4) % SHAPES.length],
    head: headFrom(base),
    handle: handleFrom(a.legColor ?? '#8a5a2b'),
    pattern,
    patternColor: accent,
    footArt: footEmblem(f.id) as HTMLCanvasElement | null,
    footGlow: footGlow(f),
    footUpright: UPRIGHT.has(f.id),
    patternHoles: patternHoles(f),
    studs: f.boss ? '#ffd23f' : f.mini ? '#d7dde6' : undefined,
    metal: !!a.gold || a.leg === 'armor',
    shiny,
    trail: accent,
    seed: f.id,
  };
}

interface Plain {
  shape: PeelShape;
  base: string;
  pattern: PeelPattern;
  pc: string;
  handle?: string;
  metal?: boolean;
  studs?: string;
  gem?: string;
  trail?: string;
}

function plain(id: string, p: Plain, shiny = false, emblem: CanvasImageSource | null = null): () => PeelLook {
  return () => ({
    shape: p.shape,
    head: headFrom(p.base),
    handle: handleFrom(p.handle ?? '#8a5a2b'),
    pattern: p.pattern,
    patternColor: p.pc,
    emblem,
    studs: p.studs,
    metal: p.metal,
    gem: p.gem,
    shiny,
    trail: p.trail ?? p.pc,
    seed: id,
  });
}

const PLACE_LOOK: Record<LocationId, Plain> = {
  trattoria: { shape: 'round', base: '#c8553d', pattern: 'checker', pc: '#fff2e0' },
  rooftop: { shape: 'paddle', base: '#e9824a', pattern: 'spots', pc: '#ffe28a' },
  beach: { shape: 'oval', base: '#f2d38a', pattern: 'waves', pc: '#3fb6c9' },
  diner: { shape: 'square', base: '#ff4fa3', pattern: 'stripes', pc: '#3ae8ff', handle: '#c7ccd4' },
  lodge: { shape: 'round', base: '#7a4a2b', pattern: 'snow', pc: '#ffffff' },
  space: { shape: 'spade', base: '#2a2160', pattern: 'stars', pc: '#fff06a', handle: '#5a5a7a' },
  kitchen: { shape: 'square', base: '#e8e2d6', pattern: 'checker', pc: '#9fb7c9', handle: '#c7ccd4', metal: true },
  oldtown: { shape: 'spade', base: '#9a8f86', pattern: 'scales', pc: '#4b4856' },
  pier: { shape: 'paddle', base: '#5a7a8a', pattern: 'waves', pc: '#d8f3ff' },
  rink: { shape: 'oval', base: '#ff9ad5', pattern: 'stripes', pc: '#ffffff' },
  slopes: { shape: 'round', base: '#cfe9fb', pattern: 'snow', pc: '#5a9ad0' },
  cellar: { shape: 'spade', base: '#3b2a3a', pattern: 'drips', pc: '#a8304f' },
  // ——— Act 7 · Comics ———
  metropizza: { shape: 'square', base: '#f2c230', pattern: 'spots', pc: '#d8322e', handle: '#2a2d3a' },
  doomlab: { shape: 'spade', base: '#3a424c', pattern: 'circuit', pc: '#3dff7a', handle: '#5a626c', metal: true },
  // ——— Act 8 · Norse ———
  jotunheim: { shape: 'spade', base: '#9fc6e0', pattern: 'snow', pc: '#ffffff', handle: '#5a4632' },
  bifrost: { shape: 'paddle', base: '#2a2350', pattern: 'stripes', pc: '#ff9a3d', handle: '#c7a24a', metal: true },
  // ——— Act 9 · Greek myths ———
  labyrinth: { shape: 'square', base: '#d8cbb0', pattern: 'marble', pc: '#8a6a3a', handle: '#c9873a', studs: '#c9873a' },
  tartarus: { shape: 'spade', base: '#1e1a2a', pattern: 'flames', pc: '#4fb8ff', handle: '#3a2a20', metal: true },
  // ——— Act 10 · Finale ———
  oven: { shape: 'round', base: '#1a0a3a', pattern: 'stars', pc: '#ff9a3a', handle: '#8a4a2a', studs: '#ffd23f' },
  firstpizzeria: { shape: 'paddle', base: '#8a7a6a', pattern: 'marble', pc: '#ffb347', handle: '#5a3a22' },
  // ——— Nemesis stages (src/game/nemesis.ts) ———
  gotham: { shape: 'spade', base: '#2a2f45', pattern: 'drips', pc: '#ffd23f', handle: '#1a1c28', studs: '#c9cfd8' },
  hotgates: { shape: 'round', base: '#c9873a', pattern: 'marble', pc: '#8a0a14', handle: '#5a2a1a', studs: '#ffe0a0' },
};

const EVENT_LOOK: Record<EventId, Plain> = {
  balloon: { shape: 'oval', base: '#ff6b6b', pattern: 'spots', pc: '#ffd6d6' },
  drone: { shape: 'square', base: '#9aa7b8', pattern: 'circuit', pc: '#3ae8ff', metal: true },
  moth: { shape: 'round', base: '#d9c27a', pattern: 'fur', pc: '#7a5a2a' },
  seagull: { shape: 'paddle', base: '#ffd23f', pattern: 'waves', pc: '#ffffff', metal: true },
  chest: { shape: 'square', base: '#d9a066', pattern: 'grain', pc: '#7a4a22' },
  mimic: { shape: 'spade', base: '#a8703a', pattern: 'drips', pc: '#ff3d5a' },
  sighting: { shape: 'spade', base: '#1f3a8a', pattern: 'stars', pc: '#ffd23f', studs: '#ffd23f' },
  // Act 9 · Greek myths
  charybdis: { shape: 'round', base: '#1f5a7a', pattern: 'waves', pc: '#8fe8ff' },
};

/** Crafted peels: painted as their material, and alive as it (src/art/peelCraftArt.ts, src/art/peelCraft.ts). */
export const CRAFT: Record<string, CraftKind> = { classic: 'wood', marble: 'marble', copper: 'copper', neon: 'neon', obsidian: 'obsidian' };
// the place peels with a window onto their location (src/art/peelPlace.ts)
for (const loc of Object.keys(PLACE_LOOK) as LocationId[]) if (hasPlaceWindow(loc)) CRAFT[`place:${loc}`] = 'place';

// the pizza peels: the pie on its board, alive (src/art/peelPizza.ts)
for (const pz of PIZZAS) CRAFT[`pizza:${pz.id}`] = 'pizza';
// and the Legendary toppings' peels: a pie wearing the topping (PEEL_PIE)
for (const id of Object.keys(PEEL_PIE)) CRAFT[id] = 'pizza';

// the event peels (and their shinies): the event in miniature in a medallion; the act peels: a trophy medallion with
// the act's places, boss and number (src/art/peelMedal.ts)
for (const ev of Object.keys(EVENT_LOOK) as EventId[])
  if (EVENT_SCENES[ev]) {
    CRAFT[`event:${ev}`] = 'event';
    CRAFT[`shinyev:${ev}`] = 'event';
  }
ACTS.forEach((_a, i) => (CRAFT[`act:${i + 1}`] = 'act'));
medalHooks({
  placeShape: (loc) => PLACE_LOOK[loc]?.shape ?? 'round',
  boss: (id) => (FOOT_BY_ID[id] && footArtReady(id) ? footCrop(id)?.art ?? null : null),
  bossReady: (id) => !FOOT_BY_ID[id] || footArtReady(id),
  bossAsync: (id) => footArtAsync(id),
});

/** An event peel's look (its shiny's too): its medallion where it has a scene, the stamped disc where not. */
function eventLook(ev: EventId, shiny: boolean): PeelLook {
  const id = `${shiny ? 'shinyev' : 'event'}:${ev}`;
  const base = plain(id, EVENT_LOOK[ev], shiny, eventCanvases[EVENT_KEY[ev]] ?? null)();
  return EVENT_SCENES[ev] ? crafted({ ...base, emblem: null, craft: 'event', event: ev }) : base;
}

/** An act peel's look: a trophy medallion. */
function actLook(n: number): PeelLook {
  const base = plain(`act:${n}`, ACT_LOOK[n - 1] ?? ACT_LOOK[0], false, null)();
  return crafted({ ...base, craft: 'act', act: n });
}

/** A pizza peel's look: its pie on the Classic's wood. `art`: with the pizza's top, which the still paints (the
 *  living rig paints the pizza's own layers, so it asks for none). */
/** A pizza peel's look (`legend`: a Legendary topping's peel, its pie wearing it: PEEL_PIE in src/art/peelPizza.ts). */
export function pizzaPeelLook(pz: PizzaType, art = true, legend?: string): PeelLook {
  const base = plain(`pizza:${pz.id}`, { shape: 'round', base: '#d9a066', pattern: 'plain', pc: '#7a4a22', handle: '#8a5a2b', trail: '#ffb347' })();
  return crafted({ ...base, pizzaArt: art ? pizzaTops[pz.id] ?? null : null, pizzaRound: pz.shape === Shape.Round || pz.shape === Shape.Deep, pizzaFlip: pz.shape === Shape.Calzone, craft: 'pizza', pizza: pz.id, ...(legend ? { legend } : {}) });
}

/** A place peel's look: its window onto the place where it has one. */
function placeLook(loc: LocationId): () => PeelLook {
  const base = plain(`place:${loc}`, PLACE_LOOK[loc]);
  return () => crafted(hasPlaceWindow(loc) ? { ...base(), craft: 'place', place: loc } : base());
}

/** A look painted as its material, if it has one (its `custom` paints it, so a mastered peel's foil and studs come
 *  along). */
function crafted(l: PeelLook): PeelLook {
  return l.craft ? { ...l, custom: (ctx) => paintCraftHead(ctx, l) } : l;
}

/** Golden Crust peels (not shiny). */
const GOLDEN: [string, string, number, Plain][] = [
  ['marble', 'Marble Slab', 400, { shape: 'square', base: '#efe9e2', pattern: 'marble', pc: '#7a7a8a', handle: '#c7ccd4' }],
  ['copper', 'Copper Pan', 600, { shape: 'round', base: '#c8743a', pattern: 'plain', pc: '#ffd2a8', metal: true, handle: '#3a2a20' }],
  ['neon', 'Neon Night', 900, { shape: 'paddle', base: '#1a1030', pattern: 'circuit', pc: '#3ae8ff', handle: '#ff4fa3' }],
  ['obsidian', 'Obsidian', 1200, { shape: 'oval', base: '#1d1a24', pattern: 'marble', pc: '#8a7ad8', metal: true, handle: '#2a2430' }],
];

/** The jewellery set: shiny, bought with Golden Crusts. */
const JEWELS: [string, string, number, Plain][] = [
  ['silver', 'Sterling Silver', 800, { shape: 'round', base: '#c9cfd8', pattern: 'facets', pc: '#7a8494', metal: true, handle: '#e8edf2', studs: '#ffffff' }],
  ['gold', 'Solid Gold', 1500, { shape: 'spade', base: '#ffc93a', pattern: 'facets', pc: '#b07a10', metal: true, handle: '#ffd23f', studs: '#fff4b0' }],
  ['ruby', 'Ruby Crown', 2000, { shape: 'spade', base: '#c8102e', pattern: 'gems', pc: '#ffd23f', gem: '#ff4d6d', metal: true, handle: '#ffd23f', studs: '#ffd23f' }],
  ['sapphire', 'Sapphire Tide', 2000, { shape: 'oval', base: '#1f4fbf', pattern: 'gems', pc: '#e8edf2', gem: '#5fa8ff', metal: true, handle: '#c9cfd8', studs: '#e8edf2' }],
  ['emerald', 'Emerald Isle', 2000, { shape: 'square', base: '#128a4a', pattern: 'gems', pc: '#ffd23f', gem: '#5fe89a', metal: true, handle: '#ffd23f', studs: '#ffd23f' }],
  ['amethyst', 'Amethyst Dream', 2500, { shape: 'round', base: '#7a3ac8', pattern: 'facets', pc: '#e0c8ff', metal: true, handle: '#c9cfd8', studs: '#e0c8ff' }],
  ['pearl', 'Pearl Diver', 3000, { shape: 'oval', base: '#f4efe8', pattern: 'bubbles', pc: '#c8b8d8', metal: true, handle: '#e8e2d6', studs: '#ffffff' }],
  ['diamond', 'Chef’s Diamond', 5000, { shape: 'spade', base: '#d8f6ff', pattern: 'facets', pc: '#7ad0ff', metal: true, handle: '#e8edf2', studs: '#ffffff' }],
];

/** Event shinies: a common-ish shiny per event, plus extremely rare jewels. */
const EVENT_SHINY_CHANCE = 1 / 40;
const ULTRA: [string, string, EventId, number, Plain][] = [
  ['rosegold', 'Rose Gold', 'balloon', 1 / 300, { shape: 'oval', base: '#e8a090', pattern: 'facets', pc: '#a85a50', metal: true, handle: '#f2c0b0', studs: '#ffe0d8' }],
  ['platinum', 'Platinum Prop', 'drone', 1 / 300, { shape: 'square', base: '#e4e8ee', pattern: 'circuit', pc: '#9aa7b8', metal: true, handle: '#ffffff', studs: '#ffffff' }],
  ['opal', 'Fire Opal', 'moth', 1 / 300, { shape: 'round', base: '#ff9a5a', pattern: 'marble', pc: '#5fd8ff', metal: true, handle: '#ffd2a8', studs: '#fff4e0' }],
  ['goldfeather', 'Golden Feather', 'seagull', 1 / 150, { shape: 'paddle', base: '#ffd23f', pattern: 'fur', pc: '#b07a10', metal: true, handle: '#ffd23f', studs: '#fff4b0' }],
  ['prism', 'Prismatic', 'seagull', 1 / 250, { shape: 'spade', base: '#ffffff', pattern: 'facets', pc: '#a77dff', metal: true, handle: '#e8edf2', studs: '#ffffff' }],
  ['blackdiamond', 'Black Diamond', 'mimic', 1 / 200, { shape: 'spade', base: '#24202c', pattern: 'facets', pc: '#9a8ad8', metal: true, handle: '#3a3444', studs: '#d8d0ff' }],
  ['crownjewel', 'Crown Jewel', 'chest', 1 / 400, { shape: 'spade', base: '#5a1a8a', pattern: 'gems', pc: '#ffd23f', gem: '#ff3d6e', metal: true, handle: '#ffd23f', studs: '#ffd23f' }],
  ['cosmic', 'Cosmic Crust', 'chest', 1 / 400, { shape: 'oval', base: '#120a3a', pattern: 'stars', pc: '#ffffff', handle: '#3a2a6a', studs: '#a77dff' }],
];

// the jewellery box and the ultra-rares: cut stone, polished metal, pearl, opal, a galaxy under glass (src/art/peelGem.ts)
for (const [id] of JEWELS) CRAFT[id] = 'gem';
for (const [id] of ULTRA) CRAFT[`ultra:${id}`] = 'gem';
// the hero peels: the hero alive, from its costume's parts (src/art/peelHero.ts)
for (const hp of HERO_PEELS) if (heroSpecOf(hp.id)) CRAFT[hp.id] = 'hero';
// the god peels and the God Peel: the god's symbol alive, from its own parts (src/art/peelGod.ts; Zeus keeps his own
// living blade, src/art/animatedLooks.ts)
for (const hp of HERO_PEELS) if (godSpecOf(hp.id)) CRAFT[hp.id] = 'god';
CRAFT['god:pizzagods'] = 'god';
/** A jewel's look: painted as its stone or metal. */
const jewelLook = (id: string, jewel: string, p: Plain) => () => crafted({ ...plain(id, p, true)(), craft: 'gem', jewel });

/** Act peels: a look for each act (the trophy studs, and the act's number stamped on the head). */
const ACT_LOOK: Plain[] = [
  { shape: 'round', base: '#c8553d', pattern: 'checker', pc: '#fff2e0', studs: '#ffd23f' }, // Opening Night
  { shape: 'oval', base: '#ffb347', pattern: 'waves', pc: '#ff5fa0', studs: '#ffd23f' }, // Summer Rush
  { shape: 'spade', base: '#2a2160', pattern: 'stars', pc: '#7be0ff', handle: '#5a5a7a', studs: '#ffd23f' }, // Out of This World
  { shape: 'square', base: '#f2dfb0', pattern: 'checker', pc: '#c8553d', studs: '#ffd23f' }, // Home Cooking
  { shape: 'paddle', base: '#3f8fc9', pattern: 'waves', pc: '#ff9ad5', studs: '#ffd23f' }, // Sea and Skates
  { shape: 'spade', base: '#24304a', pattern: 'snow', pc: '#a8304f', studs: '#ffd23f' }, // Cold and Dark
  { shape: 'square', base: '#ffd23f', pattern: 'spots', pc: '#e83a3a', studs: '#2a6bd8' }, // Comics
  { shape: 'round', base: '#5a7fa0', pattern: 'bolts', pc: '#e8f6ff', handle: '#6a4a2b', metal: true, studs: '#ffd23f' }, // Norse
  { shape: 'oval', base: '#efe9e2', pattern: 'marble', pc: '#c9a23a', handle: '#c7ccd4', studs: '#ffd23f' }, // Greek Myths
  { shape: 'spade', base: '#120a3a', pattern: 'stars', pc: '#ffd23f', handle: '#3a2a6a', metal: true, studs: '#fff4b0' }, // Finale
];

/** Every peel, built from the content: a new foot, boss, pizza, place or event gets its peel here without being listed.
 *  What it still needs by hand:
 *  - its ability in ABILITIES (src/game/abilities.ts): npm run check fails without one (src/devContentAudit.ts);
 *  - a place its PLACE_LOOK, an event its EVENT_LABEL, EVENT_NEED and EVENT_LOOK (Records: they won't compile
 *    without); a new peel group its own ability, unlock and look in the game's style;
 *  - a sensible unlock goal and a thumbnail centred on the handle with nothing cut off: check both in the Peel Locker
 *    (?dev, 🔓 Peels).
 *  Peel looks: the head is the thing itself (the foot, the hero, the god's symbol, the event, the place's object or a
 *  shaped scene), with no frame; only the act trophies keep a medallion. Motion is gated by Settings → Graphics
 *  "animated peels" and draws from crand(). A zombifiable foot gets its `zombie:` peel here automatically. */
function buildDefs(): PeelDef[] {
  const defs: PeelDef[] = [];
  defs.push({
    id: 'classic',
    name: 'Classic Peel',
    group: 'classic',
    how: 'The one you started with.',
    look: () => crafted({ ...plain('classic', { shape: 'round', base: '#d9a066', pattern: 'grain', pc: '#7a4a22', trail: '#f6cf94' })(), craft: CRAFT.classic }),
  });
  for (const [id, name, cost, p] of GOLDEN) defs.push({ id, name, group: 'golden', how: `Buy for ${cost.toLocaleString()} Golden Crusts.`, cost, look: () => crafted({ ...plain(id, p)(), craft: CRAFT[id] }) });
  for (const [id, name, cost, p] of JEWELS) defs.push({ id, name, group: 'jewel', how: `Buy for ${cost.toLocaleString()} Golden Crusts.`, cost, shiny: true, look: jewelLook(id, id, p) });
  const feet = FEET.filter((f) => !f.boss && !f.mini);
  for (const f of feet) {
    const need = killsNeeded(f);
    defs.push({
      id: `foot:${f.id}`,
      name: peelName(f.name),
      group: 'foot',
      how: `Defeat ${need} ${plural(f.name, need)}.`,
      progress: () => [Math.min(need, save.kills[f.id] ?? 0), need],
      foot: f.id,
      look: () => footLook(f, false),
    });
  }
  for (const f of FEET.filter((x) => x.boss || x.mini)) {
    // a nemesis boss only turns up with its hero's peel equipped (src/game/nemesis.ts)
    const nm = nemesisOf(f.id);
    const nmAt = nm ? ` It only turns up at wave ${f.mini ? nemesisWaves(nm).mini : nemesisWaves(nm).boss} with ${nm.hero} equipped.` : '';
    defs.push({
      id: `boss:${f.id}`,
      name: BOSS_PEEL_NAME[f.id] ?? peelName(titleCase(f.name)),
      group: 'boss',
      // Act 1's bosses count on any heat; every later boss's peel needs the win on Hot or hotter
      how: `Defeat ${f.mini ? 'the mini-boss' : 'the boss'} ${titleCase(f.name)}${ACT1_BOSSES.has(f.id) ? '' : ' on Hot or hotter'}.${nmAt}`,
      progress: () => [(ACT1_BOSSES.has(f.id) ? save.bossesBeaten : save.bossesBeatenHot ?? []).includes(f.id) ? 1 : 0, 1],
      foot: f.id,
      look: () => footLook(f, false),
    });
  }
  STAGES.forEach((st, i) => {
    if (st.dev) return;
    const name = BACKDROPS[st.location].name;
    defs.push({
      id: `place:${st.location}`,
      name: `${name} Peel`,
      group: 'place',
      how: `Clear 10 waves at ${name} (stage ${i + 1}, boss wave included).`,
      progress: () => [Math.min(10, save.stageWaves[st.location] ?? 0), 10],
      look: placeLook(st.location),
    });
  });
  // nemesis places: they take over a stage only while their hero's peel is equipped
  for (const nm of NEMESES) {
    if (!nm.location) continue;
    const loc = nm.location;
    const name = BACKDROPS[loc].name;
    const w = nemesisWaves(nm);
    defs.push({
      id: `place:${loc}`,
      name: `${name} Peel`,
      group: 'place',
      how: `Clear 10 waves at ${name} (boss wave included). It only appears with ${nm.hero} equipped, in place of stage ${nm.stage + 1} (waves ${w.first}–${w.boss}).`,
      progress: () => [Math.min(10, save.stageWaves[loc] ?? 0), 10],
      look: placeLook(loc),
    });
  }
  for (const ev of Object.keys(EVENT_LABEL) as EventId[]) {
    const [label, verb] = EVENT_LABEL[ev];
    const need = EVENT_NEED[ev];
    defs.push({
      id: `event:${ev}`,
      name: `${label} Peel`,
      group: 'event',
      how: `${verb} ${need} ${plural(label, need)}${ev === 'mimic' ? ' before they open' : ''}.`,
      progress: () => [Math.min(need, save.eventsDone[ev] ?? 0), need],
      look: () => eventLook(ev, false),
    });
  }
  // one for completing each act, on any heat (acts 7–10 are named ahead of their stages)
  ACTS.forEach((a, i) => {
    const n = i + 1;
    defs.push({
      id: `act:${n}`,
      name: `${a.name} Peel`,
      group: 'act',
      how: `Complete Act ${n}, ${a.name}: beat the boss of wave ${n * WAVES_PER_ACT}, on any heat.`,
      progress: () => [save.actsCleared.includes(n) ? 1 : 0, 1],
      look: () => actLook(n),
    });
  });
  // prestige: reach wave 60 with a Classic, Golden Crust or jewellery peel to master it
  for (const base of defs.filter((d) => d.group === 'classic' || d.group === 'golden' || d.group === 'jewel')) {
    const baseLook = base.look;
    defs.push({
      id: `master:${base.id}`,
      name: `Mastered ${base.name.replace(/ Peel$/, '')}`,
      group: 'master',
      how: `Reach wave ${MASTER_WAVE} with ${base.name} equipped.`,
      progress: () => [Math.min(MASTER_WAVE, save.peelBest[base.id] ?? 0), MASTER_WAVE],
      shiny: true,
      look: () => crafted({ ...baseLook(), shiny: true, studs: '#ffd23f', seed: `master:${base.id}` }),
    });
  }
  for (const pz of PIZZAS) {
    defs.push({
      id: `pizza:${pz.id}`,
      name: `${pz.name} Peel`,
      group: 'pizza',
      how: `Clear ${PIZZA_WAVES} waves with ${pz.name} on the table.`,
      progress: () => [Math.min(PIZZA_WAVES, save.pizzaWaves[pz.id] ?? 0), PIZZA_WAVES],
      look: () => pizzaPeelLook(pz),
    });
  }
  // a Legendary topping's peel (batch 11's Saffron Crown): with the pizza peels, its pie wearing the topping; won by
  // clearing waves with a pizza crowned (save.pizzaWaves under the topping's id, counted by src/core/waves.ts)
  for (const [id, pp] of Object.entries(PEEL_PIE)) {
    const u = UPGRADE_BY_ID[id.slice(id.indexOf(':') + 1)];
    const pz = PIZZA_BY_ID[pp.pizza];
    if (!u || !pz) continue;
    defs.push({
      id,
      name: `${u.name} Peel`,
      group: 'pizza',
      how: `Clear ${PIZZA_WAVES} waves with a pizza wearing the ${u.name} (a Legendary topping).`,
      progress: () => [Math.min(PIZZA_WAVES, save.pizzaWaves[u.id] ?? 0), PIZZA_WAVES],
      look: () => pizzaPeelLook(pz, true, pp.legend),
    });
  }
  for (const f of feet) {
    defs.push({
      id: `shiny:${f.id}`,
      name: `Shiny ${f.name} Peel`,
      group: 'shinyFoot',
      how: `Defeat a shiny ${f.name} on Hot or hotter. Any foot has a rare chance to turn up shiny.`,
      foot: f.id,
      shiny: true,
      look: () => footLook(f, true),
    });
  }
  // zombified feet: one for every foot that can be zombified, for defeating one zombified foot of its kind
  for (const f of feet.filter(zombifiableType)) {
    defs.push({
      id: `zombie:${f.id}`,
      name: `Zombie ${f.name} Peel`,
      group: 'zombieFoot',
      how: `Defeat a zombified ${f.name}: one the Zombie Loafer bit, or one you turned with a zombie peel (when it bursts, that counts).`,
      progress: () => [Math.min(1, save.zombieKills?.[f.id] ?? 0), 1],
      foot: f.id,
      zombie: true,
      look: () => zombieFootLook(f),
    });
  }
  for (const ev of Object.keys(EVENT_LABEL) as EventId[]) {
    const [label, verb] = EVENT_LABEL[ev];
    defs.push({
      id: `shinyev:${ev}`,
      name: `Shiny ${label} Peel`,
      group: 'shinyEvent',
      how: `A rare drop on Hot or hotter: ${verb.toLowerCase()} a ${label} (about 1 in 40).`,
      drop: { event: ev, chance: EVENT_SHINY_CHANCE },
      shiny: true,
      look: () => eventLook(ev, true),
    });
  }
  for (const [id, name, ev, chance, p] of ULTRA) {
    const [label, verb] = EVENT_LABEL[ev];
    defs.push({
      id: `ultra:${id}`,
      name,
      group: 'shinyEvent',
      how: `Extremely rare, on Hot or hotter: ${verb.toLowerCase()} a ${label} (about 1 in ${Math.round(1 / chance)}).`,
      drop: { event: ev, chance },
      shiny: true,
      ultra: true,
      look: jewelLook(`ultra:${id}`, id, p),
    });
  }
  // heroes and gods (src/content/peels/): a goal each, or a crust price
  for (const hp of HERO_PEELS) {
    const g = hp.goal;
    defs.push({
      id: hp.id,
      name: hp.name,
      group: 'hero',
      sub: hp.sub,
      pantheon: hp.pantheon,
      how: heatHow(hp.how, g),
      tip: hp.tip,
      cost: g.kind === 'crusts' ? g.cost : undefined,
      progress: g.kind === 'crusts' ? undefined : () => goalProgress(g),
      look: hp.look,
    });
  }
  // the God Peel: the final trophy, for owning every other peel (shinies and the ultra-rare jewels included).
  // No crust price, and Peel Roulette never deals it.
  defs.push({
    id: GOD_PEEL,
    name: 'Peel of the Pizza Gods',
    group: 'god',
    how: 'The final trophy: own every other peel, the shinies and the ultra-rare jewels included.',
    progress: () => {
      const others = PEELS.filter((d) => d.id !== GOD_PEEL);
      return [others.filter((d) => hasPeel(d.id)).length, others.length];
    },
    shiny: true,
    look: godPeelLook,
  });
  return defs;
}


/** Act 1's bosses and mini-bosses: their peels count on any heat (the rest need Hot or hotter). */
const ACT1_BOSSES = new Set(STAGES.filter((_st, i) => i * 5 < WAVES_PER_ACT).flatMap((st) => [st.boss as string, st.mini as string]));

export const PEELS: PeelDef[] = buildDefs();
export const PEEL_BY_ID: Record<string, PeelDef> = Object.fromEntries(PEELS.map((p) => [p.id, p]));

export function hasPeel(id: string): boolean {
  return id === 'classic' || save.peels.includes(id);
}

export function equippedPeel(): PeelDef {
  return PEEL_BY_ID[save.peel] && hasPeel(save.peel) ? PEEL_BY_ID[save.peel] : PEEL_BY_ID.classic;
}

function grant(id: string): PeelDef | null {
  if (hasPeel(id) || !PEEL_BY_ID[id]) return null;
  save.peels.push(id);
  if (!save.peelsNew.includes(id)) save.peelsNew.push(id);
  // the God Peel equips itself, and its reveal plays at the next calm moment (1: due, 2: seen)
  if (id === GOD_PEEL) {
    save.peel = id;
    save.skin = '';
    if (!save.goals.godReveal) save.goals.godReveal = 1;
  }
  return PEEL_BY_ID[id];
}

/** Unlock every achievement peel whose goal is met; returns the new ones. */
export function checkPeelAchievements(): PeelDef[] {
  const out: PeelDef[] = [];
  for (const d of PEELS) {
    if (!d.progress || hasPeel(d.id)) continue;
    const [have, need] = d.progress();
    if (have >= need) {
      const g = grant(d.id);
      if (g) out.push(g);
    }
  }
  if (out.length) persist();
  return out;
}

/** A shiny foot went down: unlock its shiny peel. */
export function grantShinyFoot(footId: string): PeelDef | null {
  const g = grant(`shiny:${footId}`);
  if (g) persist();
  return g;
}

/** An event was dealt with: roll its drops (one at most, rarest first). */
export function rollEventDrop(ev: EventId, roll: () => number = Math.random): PeelDef | null {
  const drops = PEELS.filter((d) => d.drop?.event === ev).sort((a, b) => a.drop!.chance - b.drop!.chance);
  for (const d of drops) {
    if (roll() < d.drop!.chance) {
      if (hasPeel(d.id)) continue;
      const g = grant(d.id);
      if (g) persist();
      return g;
    }
  }
  return null;
}

export function buyPeel(id: string): boolean {
  const d = PEEL_BY_ID[id];
  if (!d?.cost || hasPeel(id) || save.crusts < d.cost) return false;
  save.crusts -= d.cost;
  save.peels.push(id);
  save.peel = id;
  persist();
  return true;
}

export function equipPeel(id: string): void {
  if (!hasPeel(id)) return;
  save.peel = id;
  persist();
}

/** The peel worn as a look only, or null when the look matches the equipped peel. */
export function wornSkin(): PeelDef | null {
  return save.skin && PEEL_BY_ID[save.skin] && hasPeel(save.skin) ? PEEL_BY_ID[save.skin] : null;
}

/** Wear a peel's look over the equipped one (null goes back to the equipped peel's own look). */
export function wearSkin(id: string | null): void {
  if (id && !hasPeel(id)) return;
  save.skin = id ?? '';
  persist();
}

/** What the cursor peel looks like: the worn look, or the equipped peel's own. */
export function lookPeel(equipped: PeelDef = equippedPeel()): PeelDef {
  return wornSkin() ?? equipped;
}

// ——— images ———

const thumbCache = new Map<string, string>();

/** Full-size canvas for a peel (not cached: they're big). */
export function peelCanvas(id: string): HTMLCanvasElement {
  return drawPeelSkin((PEEL_BY_ID[id] ?? PEEL_BY_ID.classic).look());
}

/** A thumbnail's key in the art cache: versioned by the peels' own source hash (the cache's own version only
 * follows the feet's art), so editing how any peel is drawn draws its thumbnails again. */
const thumbKey = (id: string, h: number) => `thumb:${PEEL_VERSION}:${id}@${h}`;

/** A small data URL for menus, cached (and saved to the art cache, so the next visit only decodes it). */
export function peelThumbURL(id: string, h = 180): string {
  const k = `${id}@${h}`;
  let url = thumbCache.get(k);
  if (!url) {
    const big = peelCanvas(id);
    const w = Math.round((PEEL_W * h) / PEEL_H);
    const [c, ctx] = makeCanvas(w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(big, 0, 0, w, h);
    url = c.toDataURL('image/png');
    thumbCache.set(k, url);
    writeArt(thumbKey(id, h), [c], null, true);
  }
  return url;
}

/** Is this thumbnail made already, or in the art cache (so getting it is a decode, not a draw)? */
export function peelThumbReady(id: string, h = 180): boolean {
  return thumbCache.has(`${id}@${h}`) || cachedArt(thumbKey(id, h));
}

/** peelThumbURL for pages that can wait a moment (the Peel Locker): from the art cache when it has it (decoded off
 * the main thread), otherwise drawn once its foot's art is in (itself from the cache where it can be). */
export async function peelThumbAsync(id: string, h = 180): Promise<string> {
  const k = `${id}@${h}`;
  const have = thumbCache.get(k);
  if (have) return have;
  const key = thumbKey(id, h);
  if (cachedArt(key)) {
    // the saved PNG itself, as a blob URL (kept for the session, as the data URLs are)
    const b = await readArtBlobs(key);
    const got = thumbCache.get(k);
    if (got) return got;
    if (b?.[0]?.size) {
      const url = URL.createObjectURL(b[0]);
      thumbCache.set(k, url);
      return url;
    }
  }
  const fid = peelFootId(id);
  if (fid) await footPeelReady(id);
  await placePeelReady(id);
  return peelThumbURL(id, h);
}

/** A place peel's window, painted (in idle time) or decoded from the art cache, so drawing the peel is quick. */
export function placePeelReady(id: string): Promise<void> {
  const d = PEEL_BY_ID[id];
  // an act peel's medallion shows its first place's window, and its number in the game's font
  if (d?.group === 'act') return actPrepAsync(Number(id.slice(4)));
  if (!d || d.group !== 'place') return Promise.resolve();
  const loc = id.slice(6) as LocationId;
  return hasPlaceWindow(loc) ? placeBaseAsync(loc, PLACE_LOOK[loc].shape) : Promise.resolve();
}

let appliedPeel = 'classic';

/** The equipped peel (or a resumed run's), for its ability. */
export function abilityPeel(id?: string): PeelDef {
  return id && PEEL_BY_ID[id] && hasPeel(id) ? PEEL_BY_ID[id] : equippedPeel();
}

/** Swap the 'peel' texture for the peel's look (cheap when nothing changed). */
export function applyPeelLook(scene: Phaser.Scene, d: PeelDef): PeelDef {
  if (d.id !== appliedPeel || !scene.textures.exists('peel')) {
    addCanvas(scene, 'peel', peelCanvas(d.id));
    appliedPeel = d.id;
  }
  return d;
}

export function peelTrail(d: PeelDef): number | null {
  if (d.id === 'classic') return null;
  return parseInt(d.look().trail.replace('#', ''), 16);
}

/** The foot a peel's art is drawn from (foot, boss and shiny foot peels), if any. */
export function peelFootId(peelId: string): string | null {
  const d = PEEL_BY_ID[peelId];
  if (!d || !(d.group === 'foot' || d.group === 'boss' || d.group === 'shinyFoot' || d.group === 'zombieFoot')) return null;
  const fid = d.foot ?? peelId.slice(peelId.indexOf(':') + 1);
  return FOOT_BY_ID[fid] ? fid : null;
}

export function footOf(d: PeelDef): FootType | null {
  return d.foot ? FOOT_BY_ID[d.foot] : null;
}

/** A peel is a Greek god when it's in the 'hero' group with `pantheon: 'greek'` (Act 9's home ground: src/core/acts/act9.ts,
 * which asks the host for the peel's pantheon). */
export function isGreekGod(d: PeelDef | undefined): boolean {
  return !!d && d.group === 'hero' && d.pantheon === 'greek';
}
