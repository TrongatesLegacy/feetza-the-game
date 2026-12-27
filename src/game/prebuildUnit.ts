// The prebuild's unit painting, shared by its page (src/devPrebuild.ts, in Chrome, the fallback painter) and by the
// Node painter CI uses, with no browser (scripts/prebuild-node/entry.ts): what a unit paints, how it's
// recorded and how it's packed into atlases, which are posted to /__prebuild/atlas as PNGs. The page hands it its
// Phaser scene and its frame and log; Node a headless Phaser scene and its own. Nothing here knows which it's on.

import Phaser from 'phaser';
import { type BackdropId } from '../art/backdrops';
import { FOOT_BY_ID } from '../data/feet';
import { BackdropView } from './BackdropView';
import { setArtRecorder } from './artCache';
import { PROPS_KEY, ensureBackdrop, ensureFootArt, ensurePizzaArt, ensurePropSprites, generateAll, loadTitleRoom, setGame } from './assets';
import { releaseLive } from './liveBackdrop';
import { prewarmLive } from './liveKit';
import { type Frame, type PackEntry, countRandom, packKey, randomCount, setPackRecorder } from './packs';
import { beginTrace, endTrace } from './packTrace';
import { peelThumbAsync } from './peels';
import { prebuildCard } from './cardArt';
import { overrideBackdropAnim } from '../systems/graphics';
import { rng } from '../core/rng';

/** Atlas sizes: a backdrop's (its full-screen layers, 2 × 3 of them) and everything else's (small: the art cache's
 * pieces are read a few at a time, and each read decodes its whole atlas). */
const BIG = 4096;
const SMALL = 1024;

export interface Unit {
  id: string;
  kind: 'bg' | 'sprites' | 'feet' | 'live' | 'pizzas' | 'thumbs' | 'cards';
  pack: string;
  members: string[];
}

export interface Item {
  key: string;
  canvases: HTMLCanvasElement[];
  data?: unknown;
  b?: string;
  m?: 's' | 'l';
}

export interface UnitAtlas {
  ref: string;
  w: number;
  h: number;
  lossy?: boolean;
}

/** What a unit's painting reports: its atlases and entries, the keys it saw (and those painted with randomness, left
 *  out), who registered what it looked up, the data files it read, and its paint time. */
export interface UnitResult {
  atlases: UnitAtlas[];
  entries: Record<string, PackEntry>;
  keys: string[];
  random: string[];
  regs: Record<string, string[]>;
  data: string[];
  ms: number;
}

/** The host's: `say` logs a step (and a failure), `frame` lets a frame go by. */
export interface UnitHost {
  say: (s: string) => void;
  frame: () => Promise<void>;
}

// ——— atlases ———

async function post(path: string, body: Blob | string): Promise<{ ref: string }> {
  const r = await fetch(path, { method: 'POST', body });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.json();
}

/** Where an image has anything drawn (alpha above 0): [x, y, w, h], or null when it's all transparent. */
function drawnBox(c: HTMLCanvasElement): [number, number, number, number] | null {
  const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
  for (let y = 0; y < c.height; y++) {
    const row = y * c.width * 4;
    for (let x = 0; x < c.width; x++) {
      if (!d[row + x * 4 + 3]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

/** Shelf-pack items into atlases of at most max × max (an image wider or taller gets one of its own), draw and post
 * them, and enter their frames (atlas indices within the unit). Images are packed without their transparent margins
 * (the reader puts them back: packs.ts crop), except the opaque layers (`lossy`). */
async function packItems(out: { atlases: UnitAtlas[]; entries: Record<string, PackEntry> }, name: string, items: Item[], max: number, lossy = false): Promise<void> {
  if (!items.length) return;
  const imgs = items.flatMap((it, ii) =>
    it.canvases.map((c, ci) => {
      const box = lossy ? null : drawnBox(c);
      const [sx, sy, w, h] = box ?? [0, 0, c.width, c.height];
      return { ii, ci, c, sx, sy, w, h, trimmed: w !== c.width || h !== c.height, blank: !lossy && !box };
    }),
  );
  // a canvas lost under the painter's feet (the GPU dropped it) or a topping card painted wholly transparent is a
  // failed paint, never art: packed, it ships blank (Hydra Peel's card in Rare batch 33's packs: no world, no shade,
  // so its Your Toppings row was empty and its cards showed only their live drawing). Fail the run: the old packs stay
  for (const im of imgs) if ((im.c.getContext('2d') as (CanvasRenderingContext2D & { isContextLost?: () => boolean }) | null)?.isContextLost?.()) throw new Error(`${items[im.ii].key}: its canvas was lost while painting`);
  for (const [ii, it] of items.entries())
    if (it.key.startsWith('card:') && imgs.every((im) => im.ii !== ii || im.blank)) throw new Error(`${it.key}: painted blank (every image transparent)`);
  // (tallest first; equal heights keep their order: the Locker's thumbnails stay in the Locker's order)
  imgs.sort((a, b) => b.h - a.h);
  interface Sheet { w: number; h: number; place: { img: (typeof imgs)[number]; x: number; y: number }[] }
  const sheets: Sheet[] = [];
  let cur: Sheet | null = null;
  let x = 0;
  let y = 0;
  let row = 0;
  for (const img of imgs) {
    if (img.w > max || img.h > max) {
      sheets.push({ w: img.w, h: img.h, place: [{ img, x: 0, y: 0 }] });
      continue;
    }
    if (!cur || x + img.w > max) {
      // a new row (or a new sheet when it won't fit below)
      if (cur && y + row + img.h <= max) {
        y += row;
        x = 0;
        row = 0;
      } else {
        cur = { w: 0, h: 0, place: [] };
        sheets.push(cur);
        x = 0;
        y = 0;
        row = 0;
      }
    }
    cur.place.push({ img, x, y });
    x += img.w;
    row = Math.max(row, img.h);
    cur.w = Math.max(cur.w, x);
    cur.h = Math.max(cur.h, y + row);
  }
  const frames = new Map<string, Frame>();
  for (const [si, s] of sheets.entries()) {
    const index = out.atlases.length;
    const c = document.createElement('canvas');
    c.width = s.w;
    c.height = s.h;
    const ctx = c.getContext('2d')!;
    for (const { img, x, y } of s.place) {
      ctx.drawImage(img.c, img.sx, img.sy, img.w, img.h, x, y, img.w, img.h);
      frames.set(`${img.ii}/${img.ci}`, img.trimmed ? [index, x, y, img.w, img.h, img.sx, img.sy, img.c.width, img.c.height] : [index, x, y, img.w, img.h]);
    }
    // the pixels as getImageData reads them, encoded from a copy (as the art cache does: a GPU canvas's own toBlob
    // rounds faint edges its own way)
    const copy = new OffscreenCanvas(s.w, s.h);
    copy.getContext('2d')!.putImageData(ctx.getImageData(0, 0, s.w, s.h), 0, 0);
    c.width = c.height = 1;
    const png = await copy.convertToBlob({ type: 'image/png' });
    const got = await post(`/__prebuild/atlas?name=${encodeURIComponent(`${name}-${si}`)}`, png);
    out.atlases.push({ ref: got.ref, w: s.w, h: s.h, ...(lossy ? { lossy: true } : {}) });
  }
  items.forEach((it, ii) => {
    const e: PackEntry = { f: it.canvases.map((_, ci) => frames.get(`${ii}/${ci}`)!) };
    if (it.data !== undefined && it.data !== null) e.d = it.data;
    if (it.b) {
      e.b = it.b;
      e.m = it.m;
    }
    out.entries[it.key] = e;
  });
}

/** Is every pixel of a canvas opaque? (a large one: the full-screen layers) */
export function isOpaque(c: HTMLCanvasElement): boolean {
  if (c.width * c.height < 512 * 512) return false;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return false;
  return true;
}

/** Run a backdrop's live layer through every wave of its stage, with a stomp in each. */
export async function runLive(sc: Phaser.Scene, id: BackdropId, frame: () => Promise<void>): Promise<void> {
  const bg = sc.add.container(0, 0);
  const amb = sc.add.container(0, 0);
  const view = new BackdropView(sc, bg, amb);
  try {
    view.show(id, 0, 1);
    for (let w = 1; w <= 5; w++) {
      view.setWave(w);
      for (let i = 0; i < 12; i++) {
        view.update(1 / 20);
        if (i === 4) view.impact(960, 760, 1);
      }
      await frame();
    }
  } finally {
    view.destroy();
    bg.destroy();
    amb.destroy();
  }
}

/** Paint a unit on a booted scene and pack it (the page's unit mode, after it said 'ready' and got its unit). */
/**
 * The unit page's randomness count, before its game boots (both hosts): art painted with any unseeded randomness is
 * left out of the packs (it's meant to vary; or it's a still that should be seeded from something stable, as the peel
 * gems' are: the run names every key it leaves out). Counted: the cosmetic generator (crand, cpick, cosmetic(): seeded
 * from the clock; it counts its own draws), Math.random (and Phaser's helpers, which draw from it) and the core's
 * streams (rng.play and rng.look: a fresh seed when no run has started). A stream of the painters' own seeded by a
 * fixed value (src/art/util.ts rng(seed)) isn't counted.
 */
export function countUnseededRandom(): void {
  const rnd = Math.random;
  Math.random = () => (countRandom(), rnd());
  const [play, look] = [rng.play, rng.look];
  rng.play = () => (countRandom(), play());
  rng.look = () => (countRandom(), look());
}

class Harvest extends Phaser.Scene {
  constructor() {
    super('Harvest');
  }
}

/** The page's game (both hosts; `config` says whose: the page's WebGL, Node's HEADLESS), handed to the art as the
 *  game's is, and the empty scene the painters draw into, once `settle` has let it start. */
export async function harvestScene(config: Phaser.Types.Core.GameConfig, settle: () => Promise<void>): Promise<Phaser.Scene> {
  const game = await new Promise<Phaser.Game>((res) => {
    const g = new Phaser.Game({ width: 1920, height: 1080, audio: { noAudio: true }, scene: [], banner: false, ...config });
    g.events.once(Phaser.Core.Events.READY, () => res(g));
  });
  setGame(game);
  game.scene.add('Harvest', Harvest, true);
  await settle();
  return game.scene.getScene('Harvest')!;
}

export async function paintUnit(u: Unit, sc: Phaser.Scene, { say, frame }: UnitHost): Promise<UnitResult> {
  // real-time: the unit's paint time, a measure of the prebuild
  const t0 = performance.now();
  beginTrace();

  /** Backdrop textures recorded (bg units), with the keys painted with randomness (any unit) and every key seen. */
  let scope: { b: BackdropId; m: 's' | 'l' } | null = null;
  const items: Item[] = [];
  const seen = new Set<string>();
  const random: string[] = [];
  setPackRecorder((key, c, isRandom) => {
    if (seen.has(key) || !scope) return;
    seen.add(key);
    if (isRandom) return void random.push(key);
    if (c.width < 1 || c.height < 1) return;
    items.push({ key, canvases: [c], b: scope.b, m: scope.m });
  });
  const cached = new Map<string, Item>();
  setArtRecorder((key, canvases, data) => {
    if (cached.has(key) || canvases.some((c) => c.width < 1 || c.height < 1)) return;
    cached.set(key, { key, canvases: [...canvases], data: data === undefined ? null : JSON.parse(JSON.stringify(data)) });
  });
  /** The art cache's keys (any unit but a backdrop's) whose painting drew randomness: left out, named in `random`.
   * Measured around each member's paint (a member painted whole, its dependencies too, before the next starts), so a
   * foot first drawn for a thumbnail counts for that thumbnail (a later one reusing it doesn't: the foot's own unit
   * names it). Nothing else on the page draws meanwhile (the page's own draws while idle are measured first, and fail
   * the unit when there are any: the members' counts would be wrong). */
  const drewRandom = new Set<string>();
  const measured = async (keys: string[], paint: () => unknown): Promise<void> => {
    const n0 = randomCount();
    try {
      await paint();
    } finally {
      if (randomCount() !== n0) for (const k of keys) drewRandom.add(k);
    }
  };
  if (u.kind !== 'bg') {
    const n0 = randomCount();
    for (let i = 0; i < 10; i++) await frame();
    // visual-only: the prebuild page idles 100 ms (as the page's own sleep did), no gameplay
    await new Promise<void>((res) => setTimeout(() => res(), 100));
    if (randomCount() !== n0) throw new Error(`the page drew randomness while idle (${randomCount() - n0} draws in ten frames): the members' paints can't be told apart from it`);
  }
  const out = { atlases: [] as UnitAtlas[], entries: {} as Record<string, PackEntry> };
  const name = (s: string) => `${u.pack}-${s}`;

  if (u.kind === 'bg') {
    const id = u.members[0] as BackdropId;
    // the title's backdrop is first made by boot and the splash, as the game does
    if (id === 'trattoria') {
      overrideBackdropAnim(true);
      scope = { b: id, m: 'l' };
      await generateAll(sc, () => {}, [], []);
      await loadTitleRoom(sc);
    }
    scope = { b: id, m: 's' };
    overrideBackdropAnim(false);
    ensureBackdrop(sc, id);
    scope = { b: id, m: 'l' };
    overrideBackdropAnim(true);
    try {
      await runLive(sc, id, frame);
    } catch (e) {
      say(`${id}: live layer failed (${String(e)})`);
    }
    scope = null;
    overrideBackdropAnim(null);
    // the still and the live layer's textures in atlases of their own (only one of them is ever shown); the opaque
    // full-screen layers as lossy WebP (a seventh of the size, within a level or two of the painted pixels), the
    // rest lossless
    const live = items.filter((it) => it.m === 'l');
    const opaque = live.filter((it) => isOpaque(it.canvases[0]));
    await packItems(out, name(`${id}-still`), items.filter((it) => it.m === 's'), BIG, true);
    await packItems(out, name(`${id}-live`), opaque, BIG, true);
    await packItems(out, name(`${id}-parts`), live.filter((it) => !opaque.includes(it)), BIG);
    releaseLive(sc, id);
  } else {
    // real-time: a frame let go by every 40 ms of painting (the page stays alive), not gameplay
    let tf = performance.now();
    const breathe = async () => {
      // real-time: (the same budget)
      if (performance.now() - tf > 40) {
        await frame();
        // real-time: (the same budget)
        tf = performance.now();
      }
    };
    let keep: (key: string) => string | null;
    if (u.kind === 'sprites') {
      overrideBackdropAnim(true);
      // (the title's sprites are the only art generateAll paints here: the trattoria is shown live, which it leaves
      // to loadTitleRoom, and it's handed no feet or pizzas)
      await measured(['sprites'], () => generateAll(sc, () => {}, [], []));
      overrideBackdropAnim(null);
      await measured([PROPS_KEY], () => ensurePropSprites());
      keep = (k) => (k === 'sprites' || k === PROPS_KEY ? k : null);
    } else if (u.kind === 'feet') {
      for (const id of u.members) {
        try {
          await measured([`foot:${id}`], () => ensureFootArt(null, id));
        } catch (e) {
          say(`foot ${id} failed: ${String(e)}`);
        }
        await breathe();
      }
      const want = new Set(u.members.map((id) => `foot:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else if (u.kind === 'live') {
      for (const id of u.members) {
        try {
          // (liveKit doesn't record a foot's live textures painted with randomness: named here)
          await measured([`live:${id}`], () => prewarmLive(sc, FOOT_BY_ID[id]));
        } catch (e) {
          say(`live ${id} failed: ${String(e)}`);
        }
        await breathe();
      }
      const want = new Set(u.members.map((id) => `live:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else if (u.kind === 'cards') {
      for (const id of u.members) {
        try {
          await measured([`card:${id}`], () => prebuildCard(id));
        } catch (e) {
          say(`card ${id} failed: ${String(e)}`);
        }
        await breathe();
      }
      const want = new Set(u.members.map((id) => `card:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else if (u.kind === 'pizzas') {
      for (const id of u.members) {
        await measured([`pizza:${id}`], () => ensurePizzaArt(id));
        await breathe();
      }
      const want = new Set(u.members.map((id) => `pizza:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else {
      // the Locker's thumbnails (and the crops, rotted feet, windows and boards they're drawn from, which aren't
      // packed: they're made from the packed feet and places when a peel's full-size art is wanted)
      for (const id of u.members) {
        try {
          await measured([`thumb:${id}@180`], () => peelThumbAsync(id));
        } catch (e) {
          say(`peel ${id} failed: ${String(e)}`);
        }
      }
      const want = new Set(u.members.map((id) => `thumb:${id}@180`));
      keep = (k) => (k.startsWith('thumb:') && want.has(packKey(k)) ? packKey(k) : null);
    }
    const list: Item[] = [];
    for (const it of cached.values()) {
      const k = keep(it.key);
      if (k && drewRandom.has(k)) random.push(k);
      else if (k) list.push({ ...it, key: k });
    }
    // (a member painted with randomness that recorded nothing: a foot's live textures, which liveKit doesn't record
    // then)
    for (const k of drewRandom) if (!random.includes(k)) random.push(k);
    const base = name(`${u.kind === 'live' ? 'live-' : ''}${u.id.replace(/^[a-z]+:/, '').replace(/[^a-z0-9]+/gi, '-') || u.kind}`);
    // each pizza, each foot and each topping card in atlases of its own, and the title's sprites apart from the
    // props: one read fetches only what it asked for (boot's three menu pizzas were six 1024² bucket atlases, ~2 MB;
    // the title's sprites a seventh of them; the demo foot two atlases shared with nine other feet, 0.55 MB; a Common
    // card's scene and its shade two shared atlases, ~0.87 MB, where its own is ~0.1 MB)
    if (u.kind === 'pizzas' || u.kind === 'sprites' || u.kind === 'feet' || u.kind === 'cards') for (const it of list) await packItems(out, `${base}-${it.key.replace(/[^a-z0-9]+/gi, '-')}`, [it], SMALL);
    // (the Locker's order, as the peels were painted)
    else await packItems(out, base, list, SMALL);
  }
  const trace = endTrace();
  // real-time: the unit's paint time
  return { ...out, keys: [...seen], random, regs: trace.regs, data: trace.data, ms: Math.round(performance.now() - t0) };
}
