// Dev-only: the art prebuild's page (?dev&prebuild=…, driven by scripts/prebuild/run.mjs). It runs the game's own
// painters, exactly as the game does, records what they make (src/game/packs.ts: packedCanvas; src/game/artCache.ts:
// writeArt) and packs it into atlases, which it posts to the runner's endpoint as PNGs (the runner encodes them as
// WebP). How the prebuild and the packs work: scripts/prebuild/run.mjs.
//
// The art is split into units, each painted on a fresh page of its own (so what one unit paints can't hide what
// another depends on) and versioned on its own:
// - every backdrop: its still (Animated stages off), then its live layer run through every wave of its stage with a
//   few stomps (its live base, baked pieces, shade and frame sheets);
// - the sprites (the title's and a run's props, in atlases apart); each act's feet (the everyday feet in four
//   buckets), each foot in atlases of its own; the live textures of the feet that move in play (src/game/liveKit.ts:
//   their body, toe band and parts' frames, glow and heat), in the same groups as the feet, a unit of their own; the
//   pizzas in eight buckets, each pizza in atlases of its own; the Peel Locker's thumbnails, by Locker group, in
//   chunks; the topping cards' art (src/game/cardArt.ts: each card's live pieces and shade) in sixteen buckets, each card in
//   atlases of its own, a pack of its own.
//
// - ?prebuild=plan: lists the units, and who registers what (src/game/packTrace.ts);
// - ?prebuild=unit: boots, says 'ready', and paints the unit the runner then hands it (window.__prebuildGo);
// - ?prebuild=check: compares packed art with the painters' (scripts/prebuild/run.mjs --check).

import Phaser from 'phaser';
import PACK_VERSIONS from 'virtual:pack-versions';
import { BACKDROPS, type BackdropId } from './art/backdrops';
import { FEET, FOOT_BY_ID, type FootType } from './data/feet';
import { PIZZAS } from './content/pizzaData';
import { BOSS_MINION, STAGES } from './data/stages';
import { setArtRecorder } from './game/artCache';
import { ensureBackdrop, ensureFootArt, ensurePizzaArt, ensurePropSprites, generateAll, loadTitleRoom, setGame } from './game/assets';
import { releaseLive } from './game/liveBackdrop';
import { liveDefOf, packedLiveImages, paintedLiveImages, prewarmLive } from './game/liveKit';
import { styleFor } from './art/style/registry';
import { type PackEntry, type PackManifest, countRandom, crop, packKey, setPackRecorder } from './game/packs';
import { rng } from './core/rng';
import { registrants } from './game/packTrace';
import { PEELS, peelThumbAsync } from './game/peels';
import { cardArtIds, prebuildCard } from './game/cardArt';
import { overrideBackdropAnim } from './systems/graphics';
import { type Unit, paintUnit, runLive } from './game/prebuildUnit';

export type { Unit };

/** Atlas sizes: a backdrop's (its full-screen layers, 2 × 3 of them) and everything else's (small: the art cache's
 * pieces are read a few at a time, and each read decodes its whole atlas). */
/** Buckets for the everyday feet and the pizzas (by a hash of the id: a new one only changes its own bucket), and
 * the Locker's thumbnails per chunk (in Locker order, within a group). */
const FEET_BUCKETS = 4;
const PIZZA_BUCKETS = 8;
const THUMB_CHUNK = 32;
/** The topping cards' buckets (by a hash of the id, as the pizzas): sixteen, so a card's art changed stales (and the
 * quick deploy leaves to the game to paint) about fifteen other cards, not sixty. */
const CARD_BUCKETS = 16;


const state = { state: 'starting', step: '', error: '' } as Record<string, unknown>;
const say = (s: string) => {
  state.step = s;
  console.log(`[prebuild] ${s}`);
};
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

// ——— which pack ———

const actOfStage = (i: number) => `act${Math.floor(i / 2) + 1}`;
function backdropPack(id: string): string {
  const i = STAGES.findIndex((s) => s.location === id || s.boss === id);
  return i < 0 ? 'extra' : actOfStage(i);
}
function footPack(f: FootType): string {
  if (f.boss || f.mini) {
    const i = STAGES.findIndex((s) => s.boss === f.id || s.mini === f.id);
    if (i >= 0) return actOfStage(i);
  }
  // a boss's minion goes with its boss
  const boss = Object.entries(BOSS_MINION).find(([, m]) => m === f.id)?.[0];
  if (boss) {
    const i = STAGES.findIndex((s) => s.boss === boss);
    if (i >= 0) return actOfStage(i);
  }
  if (f.home) {
    const i = STAGES.findIndex((s) => s.location === f.home);
    if (i >= 0) return actOfStage(i);
  }
  return 'shared';
}

/** Every unit, in a stable order. */
function plan(): Unit[] {
  const units: Unit[] = [];
  const ids = (Object.keys(BACKDROPS) as BackdropId[]).sort();
  for (const id of ids) units.push({ id: `bg:${id}`, kind: 'bg', pack: backdropPack(id), members: [id] });
  units.push({ id: 'sprites', kind: 'sprites', pack: 'shared', members: ['sprites'] });
  const feet = new Map<string, string[]>();
  for (const f of FEET) {
    const p = footPack(f);
    const u = p === 'shared' ? `feet:shared${hash(f.id) % FEET_BUCKETS}` : `feet:${p}`;
    if (!feet.has(u)) feet.set(u, []);
    feet.get(u)!.push(f.id);
  }
  for (const [u, m] of [...feet].sort()) units.push({ id: u, kind: 'feet', pack: u.startsWith('feet:shared') ? 'shared' : u.slice(5), members: m });
  const live = new Map<string, string[]>();
  for (const f of FEET) {
    if (!liveDefOf(f.id) || !styleFor(f.id)) continue;
    const p = footPack(f);
    const u = p === 'shared' ? `live:shared${hash(f.id) % FEET_BUCKETS}` : `live:${p}`;
    if (!live.has(u)) live.set(u, []);
    live.get(u)!.push(f.id);
  }
  for (const [u, m] of [...live].sort()) units.push({ id: u, kind: 'live', pack: u.startsWith('live:shared') ? 'shared' : u.slice(5), members: m });
  const pz = new Map<string, string[]>();
  for (const p of PIZZAS) {
    const u = `pizzas:${hash(p.id) % PIZZA_BUCKETS}`;
    if (!pz.has(u)) pz.set(u, []);
    pz.get(u)!.push(p.id);
  }
  for (const [u, m] of [...pz].sort()) units.push({ id: u, kind: 'pizzas', pack: 'shared', members: m });
  const groups = new Map<string, string[]>();
  for (const d of PEELS) {
    if (!groups.has(d.group)) groups.set(d.group, []);
    groups.get(d.group)!.push(d.id);
  }
  for (const [g, m] of groups) for (let i = 0; i < m.length; i += THUMB_CHUNK) units.push({ id: `thumbs:${g}:${i / THUMB_CHUNK}`, kind: 'thumbs', pack: 'peels', members: m.slice(i, i + THUMB_CHUNK) });
  const cards = new Map<string, string[]>();
  for (const id of cardArtIds()) {
    const u = `cards:${hash(id) % CARD_BUCKETS}`;
    if (!cards.has(u)) cards.set(u, []);
    cards.get(u)!.push(id);
  }
  for (const [u, m] of [...cards].sort()) units.push({ id: u, kind: 'cards', pack: 'cards', members: m });
  return units;
}


// ——— the page ———

class Harvest extends Phaser.Scene {
  constructor() {
    super('Harvest');
  }
}

export async function runPrebuild(): Promise<void> {
  (window as unknown as { __prebuild: typeof state }).__prebuild = state;
  try {
    const mode = new URLSearchParams(location.search).get('prebuild');
    if (mode === 'check') await check();
    else if (mode === 'plan') {
      state.units = plan();
      state.registrants = Object.fromEntries([...registrants].map(([k, v]) => [k, [...v].sort()]));
    } else await unitPage();
    state.state = 'done';
  } catch (e) {
    state.error = String((e as Error)?.stack ?? e);
    state.state = 'error';
    console.error('[prebuild]', e);
  }
}

async function boot(): Promise<Phaser.Scene> {
  await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('400 20px "Fredoka"'), document.fonts.load('600 20px "Fredoka"'), document.fonts.load('700 20px "Fredoka"')]);
  const game = await new Promise<Phaser.Game>((res) => {
    const g = new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', width: 1920, height: 1080, backgroundColor: '#000', audio: { noAudio: true }, scene: [], banner: false });
    g.events.once(Phaser.Core.Events.READY, () => res(g));
  });
  setGame(game);
  game.scene.add('Harvest', Harvest, true);
  await frame();
  return game.scene.getScene('Harvest')!;
}


/** Boot, wait for the runner to start its coverage and hand over a unit, paint it, pack it. */
async function unitPage(): Promise<void> {
  // art painted with any unseeded randomness is left out of the packs (it's meant to vary; or it's a still that should
  // be seeded from something stable, as the peel gems' are: the run names every key it leaves out). Counted: the
  // cosmetic generator (crand, cpick, cosmetic(): seeded from the clock; it counts its own draws), Math.random (and
  // Phaser's helpers, which draw from it) and the core's streams (rng.play and rng.look: a fresh seed when no run has
  // started). A stream of the painters' own seeded by a fixed value (src/art/util.ts rng(seed)) isn't counted.
  const rnd = Math.random;
  Math.random = () => (countRandom(), rnd());
  const [play, look] = [rng.play, rng.look];
  rng.play = () => (countRandom(), play());
  rng.look = () => (countRandom(), look());
  const sc = await boot();
  state.state = 'ready';
  const w = window as unknown as { __prebuildGo?: Unit };
  while (!w.__prebuildGo) await sleep(20);
  const u = w.__prebuildGo;
  state.state = 'running';
  state.result = await paintUnit(u, sc, { say, frame });
}

// ——— the check: packed art against the painters ———

/** Paint a sample of the packed keys again (no packs, no cache) and compare with the pack, pixel by pixel. */
async function check(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const n = Number(q.get('sample')) || 40;
  // (?keys=live:,foot:boss: only keys starting with one of these)
  const only = q.get('keys')?.split(',').filter(Boolean) ?? null;
  const sc = await boot();
  const m = (await (await fetch('packs/manifest.json', { cache: 'no-cache' })).json()) as PackManifest;
  // (only entries whose unit is current: a stale one is painted by the game, not served)
  const fresh = (e: PackEntry) => !!e.u && m.units[e.u] === (PACK_VERSIONS as Record<string, string>)[e.u];
  const all = Object.entries(m.packs).flatMap(([name, p]) => Object.entries(p.entries).filter(([key, e]) => fresh(e) && (!only || only.some((k) => key.startsWith(k)))).map(([key, e]) => ({ name, key, e })));
  if (!all.length) throw new Error('no current packs: run npm run prebuild first');
  // a spread: some of each kind, then at random (seeded: the same sample each time)
  let s = 12345;
  const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  const kinds = new Map<string, typeof all>();
  for (const x of all) {
    const k = x.e.b ? `bg-${x.e.m}` : x.key.split(':')[0];
    if (!kinds.has(k)) kinds.set(k, []);
    kinds.get(k)!.push(x);
  }
  const pick = new Set<(typeof all)[number]>();
  for (const l of kinds.values()) for (let i = 0; i < 3 && i < l.length; i++) pick.add(l[Math.floor(r() * l.length)]);
  while (pick.size < Math.min(n, all.length)) pick.add(all[Math.floor(r() * all.length)]);

  const atlasCache = new Map<string, ImageBitmap>();
  const atlas = async (name: string, i: number) => {
    const id = `${name}/${i}`;
    if (!atlasCache.has(id)) {
      const b = await (await fetch(`packs/${m.packs[name].atlases[i].file}`)).blob();
      atlasCache.set(id, await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    }
    return atlasCache.get(id)!;
  };
  const pixels = (src: CanvasImageSource, w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(src, 0, 0);
    return x.getImageData(0, 0, w, h).data;
  };
  // painted again: the cache-backed art through the art cache's own painters (recorded), the backdrop textures
  // through theirs
  const painted = new Map<string, HTMLCanvasElement[]>();
  setArtRecorder((key, cs) => painted.set(packKey(key), cs));
  setPackRecorder((key, c) => painted.set(key, [c]));
  const results: { key: string; ok: boolean; max: number; diff: number; px: number; note?: string }[] = [];
  overrideBackdropAnim(true);
  await generateAll(sc, () => {}, [], []);
  await loadTitleRoom(sc);
  ensurePropSprites();
  for (const x of pick) {
    const { key, e, name } = x;
    try {
      if (!painted.has(key)) {
        if (e.b) {
          overrideBackdropAnim(e.m === 'l');
          if (e.m === 's') ensureBackdrop(sc, e.b as BackdropId);
          else await runLive(sc, e.b as BackdropId, frame);
          releaseLive(sc, e.b as BackdropId);
          for (const k of sc.textures.getTextureKeys()) if (k === `bg_${e.b}` || k.startsWith(`bgk_${e.b}_`)) sc.textures.remove(k);
        } else if (key.startsWith('foot:')) ensureFootArt(null, key.slice(5));
        else if (key.startsWith('live:')) prewarmLive(sc, FOOT_BY_ID[key.slice(5)]);
        else if (key.startsWith('pizza:')) ensurePizzaArt(key.slice(6));
        else if (key.startsWith('thumb:')) await peelThumbAsync(key.slice(6).replace(/@\d+$/, ''));
        else if (key.startsWith('card:')) await prebuildCard(key.slice(5));
      }
      const got = painted.get(key);
      if (!got) {
        results.push({ key, ok: false, max: -1, diff: 0, px: 0, note: 'not painted again by the check' });
        continue;
      }
      let max = 0;
      let diff = 0;
      let px = 0;
      let se = 0;
      const lossy = e.f.some((f) => m.packs[name].atlases[f[0]].lossy);
      // (near-lossless at level L moves a colour and its alpha each by at most q = 2^(4 - floor(L / 20)), 4 in 255 at
      // 40: as shown, colour times alpha, the two add up to 2q; and a level of rounding on top, as for lossless)
      const nears = e.f.map((f) => m.packs[name].atlases[f[0]].near).filter((n): n is number => n !== undefined);
      const near = nears.length ? Math.min(...nears) : null;
      const bound = near === null ? 1 : 2 * 2 ** Math.max(0, 4 - Math.floor(near / 20)) + 1;
      // (cut as the game cuts it: a trimmed frame put back in its margins; a foot's live frames put together whole, as
      // the game does, and held to its textures as painted: its pose frames are packed as deltas from its rest pose)
      let packed: (ImageBitmap | HTMLCanvasElement)[] = await Promise.all(e.f.map(async (f) => crop(await atlas(name, f[0]), f)));
      let mine: HTMLCanvasElement[] = got;
      if (key.startsWith('live:')) {
        const whole = packedLiveImages(packed, e.d);
        for (const bm of packed) (bm as ImageBitmap).close();
        packed = whole;
        const p = paintedLiveImages(sc, key.slice(5));
        if (!p) throw new Error('its live textures weren\'t built on this page');
        mine = p;
      }
      let worst = 99;
      for (const [i, bm] of packed.entries()) {
        const [w, h] = [bm.width, bm.height];
        const c = mine[i];
        if (!c || c.width !== w || c.height !== h) {
          for (const x of packed) if (x instanceof ImageBitmap) x.close();
          throw new Error(`size ${c?.width}×${c?.height} ≠ ${w}×${h}`);
        }
        const a = pixels(bm, w, h);
        if (bm instanceof ImageBitmap) bm.close();
        const b = pixels(c, w, h);
        px += w * h;
        let fse = 0;
        for (let j = 0; j < a.length; j++) {
          // (colour compared as shown: premultiplied by its alpha. Where a pixel is nearly transparent, its straight
          // colour is only stored to a few levels, and a level of rounding there reads as a big jump)
          const al = j % 4 === 3 ? 255 : Math.max(a[j - (j % 4) + 3], b[j - (j % 4) + 3]);
          const d = Math.round((Math.abs(a[j] - b[j]) * al) / 255);
          if (d) {
            diff++;
            se += d * d;
            fse += d * d;
            if (d > max) max = d;
          }
        }
        if (fse) worst = Math.min(worst, 10 * Math.log10((255 * 255) / (fse / (w * h * 4))));
      }
      // lossless: within 1/255 everywhere (as shown); near-lossless: within its bound; lossy (opaque backdrop
      // layers): a PSNR of 38 dB or better
      const psnr = se ? 10 * Math.log10((255 * 255) / (se / (px * 4))) : 99;
      results.push({ key, ok: lossy ? psnr >= 38 : max <= bound, max, diff, px, note: `${lossy ? 'lossy' : near !== null ? `near-lossless ${near}` : 'lossless'}, PSNR ${psnr.toFixed(1)} dB${packed.length > 1 ? `, worst of ${packed.length} images ${worst.toFixed(1)} dB` : ''}` });
    } catch (err) {
      results.push({ key, ok: false, max: -1, diff: 0, px: 0, note: String(err) });
    }
    await frame();
  }
  state.results = results;
  say(`checked ${results.length}: ${results.filter((x) => x.ok).length} match`);
}
