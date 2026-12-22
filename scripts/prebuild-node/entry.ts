// Experiment (roadmap item 4): the prebuild page's unit painting (src/devPrebuild.ts unitPage) in Node, on the shim's
// canvas (scripts/prebuild-node/shim.mjs). The same painters and the same packing (packItems, drawnBox and isOpaque
// are copied from src/devPrebuild.ts, unchanged but for the types); the page's Phaser scene is a stand-in with a
// texture map (the painters only add, look up and read back canvases). What a unit needs a real Phaser scene for
// (a backdrop's live layer: BackdropView's game objects run through its waves) is left out and reported.

import { type BackdropId } from '../../src/art/backdrops';
import { FOOT_BY_ID } from '../../src/data/feet';
import { setArtRecorder } from '../../src/game/artCache';
import { ensureBackdrop, ensureFootArt, ensurePizzaArt, generateAll, loadTitleRoom } from '../../src/game/assets';
import { prewarmLive } from '../../src/game/liveKit';
import { type Frame, type PackEntry, countRandom, packKey, setPackRecorder } from '../../src/game/packs';
import { beginTrace, endTrace } from '../../src/game/packTrace';
import { peelThumbAsync } from '../../src/game/peels';
import { prebuildCard } from '../../src/game/cardArt';
import { overrideBackdropAnim } from '../../src/systems/graphics';
import { loadAllScenes } from '../../src/game/sceneLoad';
import '../../src/content/cards';
import Phaser from 'phaser';
import { BackdropView } from '../../src/game/BackdropView';
import { releaseLive } from '../../src/game/liveBackdrop';
import { setGame } from '../../src/game/assets';

const BIG = 4096;
const SMALL = 1024;

export interface Unit {
  id: string;
  kind: 'bg' | 'sprites' | 'feet' | 'live' | 'pizzas' | 'thumbs' | 'cards';
  pack: string;
  members: string[];
}
interface Item {
  key: string;
  canvases: HTMLCanvasElement[];
  data?: unknown;
  b?: string;
  m?: 's' | 'l';
}
interface UnitAtlas {
  ref: string;
  w: number;
  h: number;
  lossy?: boolean;
}

const frame = () => new Promise<void>((r) => setTimeout(r, 0));

// ——— the scene stand-in: Phaser's texture manager as the painters use it ———

class FakeTexture {
  frames: Record<string, unknown> = {};
  constructor(
    public key: string,
    public source: HTMLCanvasElement,
  ) {}
  add(name: string | number, _src: number, x: number, y: number, w: number, h: number) {
    this.frames[String(name)] = { x, y, w, h };
    return this.frames[String(name)];
  }
  get frameTotal() {
    // (Phaser counts its __BASE frame too)
    return Object.keys(this.frames).length + 1;
  }
  getSourceImage() {
    return this.source;
  }
}
class FakeTextures {
  map = new Map<string, FakeTexture>();
  exists(k: string) {
    return this.map.has(k);
  }
  get(k: string) {
    return this.map.get(k)!;
  }
  addImage(k: string, c: HTMLCanvasElement) {
    const t = new FakeTexture(k, c);
    this.map.set(k, t);
    return t;
  }
  addCanvas(k: string, c: HTMLCanvasElement) {
    return this.addImage(k, c);
  }
  remove(k: string) {
    this.map.delete(k);
  }
  getTextureKeys() {
    return [...this.map.keys()];
  }
}
function fakeScene(): unknown {
  const textures = new FakeTextures();
  const game = { textures, events: { on() {}, once() {}, off() {} } };
  return { textures, sys: { game, textures }, game, events: { on() {}, once() {}, off() {} } };
}

/** A real Phaser game with no renderer (HEADLESS), for the backdrops' live layer: BackdropView's game objects. */
async function headlessScene(): Promise<Phaser.Scene | null> {
  try {
    const game = await new Promise<Phaser.Game>((res, rej) => {
      const g = new Phaser.Game({ type: Phaser.HEADLESS, width: 1920, height: 1080, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false, gamepad: false }, scene: [], banner: false });
      g.events.once(Phaser.Core.Events.READY, () => res(g));
      setTimeout(() => rej(new Error('Phaser never became ready')), 10000);
    });
    setGame(game);
    class Harvest extends Phaser.Scene {}
    game.scene.add('Harvest', Harvest, true);
    await new Promise((r) => setTimeout(r, 50));
    return game.scene.getScene('Harvest');
  } catch (e) {
    console.error('[node] headless Phaser:', e);
    return null;
  }
}

/** src/devPrebuild.ts runLive, as it is. */
async function runLive(sc: Phaser.Scene, id: BackdropId): Promise<void> {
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

// ——— atlases (src/devPrebuild.ts, as it is) ———

async function post(path: string, body: Blob | string): Promise<{ ref: string }> {
  const r = await fetch(path, { method: 'POST', body });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.json();
}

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

async function packItems(out: { atlases: UnitAtlas[]; entries: Record<string, PackEntry> }, name: string, items: Item[], max: number, lossy = false): Promise<void> {
  if (!items.length) return;
  const imgs = items.flatMap((it, ii) =>
    it.canvases.map((c, ci) => {
      const box = lossy ? null : drawnBox(c);
      const [sx, sy, w, h] = box ?? [0, 0, c.width, c.height];
      return { ii, ci, c, sx, sy, w, h, trimmed: w !== c.width || h !== c.height, blank: !lossy && !box };
    }),
  );
  for (const [ii, it] of items.entries())
    if (it.key.startsWith('card:') && imgs.every((im) => im.ii !== ii || im.blank)) throw new Error(`${it.key}: painted blank (every image transparent)`);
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

function isOpaque(c: HTMLCanvasElement): boolean {
  if (c.width * c.height < 512 * 512) return false;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return false;
  return true;
}

// ——— a unit, as unitPage paints it ———

/** Load what the page loads before it paints (src/main.ts: the cards' scenes, every backdrop's scene). */
export async function boot(): Promise<number> {
  const t0 = performance.now();
  await loadAllScenes();
  return Math.round(performance.now() - t0);
}

export async function paintUnit(u: Unit): Promise<Record<string, unknown>> {
  // (a backdrop with PREBUILD_NODE_PHASER=1: a headless Phaser scene, to try its live layer too)
  const real = u.kind === 'bg' && process.env.PREBUILD_NODE_PHASER === '1' ? await headlessScene() : null;
  const rnd = Math.random;
  Math.random = () => (countRandom(), rnd());
  const sc = (real ?? fakeScene()) as Parameters<typeof ensureBackdrop>[0];
  const skipped: string[] = [];
  const t0 = performance.now();
  beginTrace();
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
  const out = { atlases: [] as UnitAtlas[], entries: {} as Record<string, PackEntry> };
  const name = (s: string) => `${u.pack}-${s}`;
  const failed: string[] = [];

  if (u.kind === 'bg') {
    const id = u.members[0] as BackdropId;
    if (id === 'trattoria') {
      overrideBackdropAnim(true);
      scope = { b: id, m: 'l' };
      await generateAll(sc, () => {}, [], []);
      await loadTitleRoom(sc);
    }
    scope = { b: id, m: 's' };
    overrideBackdropAnim(false);
    ensureBackdrop(sc, id);
    // (the live layer, runLive: BackdropView's Phaser game objects through every wave; only on a headless Phaser)
    if (real) {
      scope = { b: id, m: 'l' };
      overrideBackdropAnim(true);
      try {
        await runLive(real, id);
      } catch (e) {
        failed.push(`${id}: live layer failed (${String((e as Error)?.stack ?? e)})`);
      }
    } else skipped.push(`${id}: live layer (BackdropView needs a Phaser scene: PREBUILD_NODE_PHASER=1)`);
    scope = null;
    overrideBackdropAnim(null);
    const live = items.filter((it) => it.m === 'l');
    const opaque = live.filter((it) => isOpaque(it.canvases[0]));
    await packItems(out, name(`${id}-still`), items.filter((it) => it.m === 's'), BIG, true);
    await packItems(out, name(`${id}-live`), opaque, BIG, true);
    await packItems(out, name(`${id}-parts`), live.filter((it) => !opaque.includes(it)), BIG);
    if (real) releaseLive(real, id);
  } else {
    let keep: (key: string) => string | null;
    if (u.kind === 'feet') {
      for (const id of u.members) {
        try {
          ensureFootArt(null, id);
        } catch (e) {
          failed.push(`foot ${id}: ${String(e)}`);
        }
      }
      const want = new Set(u.members.map((id) => `foot:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else if (u.kind === 'live') {
      for (const id of u.members) {
        try {
          prewarmLive(sc, FOOT_BY_ID[id]);
        } catch (e) {
          failed.push(`live ${id}: ${String((e as Error)?.stack ?? e)}`);
        }
      }
      const want = new Set(u.members.map((id) => `live:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else if (u.kind === 'cards') {
      for (const id of u.members) {
        try {
          await prebuildCard(id);
        } catch (e) {
          failed.push(`card ${id}: ${String((e as Error)?.stack ?? e)}`);
        }
        await frame();
      }
      const want = new Set(u.members.map((id) => `card:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else if (u.kind === 'pizzas') {
      for (const id of u.members) ensurePizzaArt(id);
      const want = new Set(u.members.map((id) => `pizza:${id}`));
      keep = (k) => (want.has(k) ? k : null);
    } else if (u.kind === 'thumbs') {
      for (const id of u.members) {
        try {
          await peelThumbAsync(id);
        } catch (e) {
          failed.push(`peel ${id}: ${String((e as Error)?.stack ?? e)}`);
        }
      }
      const want = new Set(u.members.map((id) => `thumb:${id}@180`));
      keep = (k) => (k.startsWith('thumb:') && want.has(packKey(k)) ? packKey(k) : null);
    } else throw new Error(`${u.kind}: not tried in Node`);
    const list: Item[] = [];
    for (const it of cached.values()) {
      const k = keep(it.key);
      if (k) list.push({ ...it, key: k });
    }
    const base = name(`${u.kind === 'live' ? 'live-' : ''}${u.id.replace(/^[a-z]+:/, '').replace(/[^a-z0-9]+/gi, '-') || u.kind}`);
    if (u.kind === 'pizzas' || u.kind === 'feet' || u.kind === 'cards') for (const it of list) await packItems(out, `${base}-${it.key.replace(/[^a-z0-9]+/gi, '-')}`, [it], SMALL);
    else await packItems(out, base, list, SMALL);
  }
  const trace = endTrace();
  return { ...out, keys: [...seen], random, regs: trace.regs, ms: Math.round(performance.now() - t0), skipped, failed };
}
