// Experiment (roadmap items 4 and 5): the prebuild page's unit painting in Node, on the shim's canvas
// (scripts/prebuild-node/shim.mjs). The painting itself is the page's own, shared: src/game/prebuildUnit.ts
// paintUnit, the same function src/devPrebuild.ts calls in Chrome. What differs is the host: here a Phaser game with no
// renderer (HEADLESS) gives the scene (the page's is WebGL; the painters only add, look up and read back canvases, and
// a backdrop's live layer runs BackdropView's game objects through its waves).
//
// The page's modules load as Chrome's page loads them (stage B): src/main.ts's own imports in its order, its installs
// (the cosmetic text keys and camera shake: they keep Phaser's own Math.random draws out of the art's), then what its
// prebuild branch loads (src/devPrebuild.ts, the cards, src/scenes/GameScene.ts, every scene's chunk), read from
// src/main.ts itself so the two can't drift. So the painters run in the page's load-time state (hooks the UI
// registers, tables its modules build), and the deps' coverage of the load (scripts/prebuild/deps.mjs: a function
// that ran at load makes an import of it count) is the page's. The UI's elements are the shim's inert DOM
// (scripts/prebuild-node/dom.mjs). PREBUILD_NODE_HOST=0: only the painters' modules, as rounds 1–3 had it.

import Phaser from 'phaser';
import { readFileSync } from 'node:fs';
import type { Unit } from '../../src/game/prebuildUnit';

const SRC = new URL('../../src/', import.meta.url);
const MAIN = new URL('main.ts', SRC);
const HOST = process.env.PREBUILD_NODE_HOST !== '0';

/** What src/main.ts loads on the prebuild page: its static imports in order, and its prebuild branch's dynamic ones
 *  (and whether that branch calls loadAllScenes). Throws if the branch isn't where it was: entry.ts must follow it. */
export function pageModules(code = readFileSync(MAIN, 'utf8')): { statics: string[]; dynamics: string[]; scenes: boolean } {
  const statics = [...code.matchAll(/^import\s+(?:(?!type\b)[^'";]*?\s+from\s+)?['"]([^'"]+)['"];?\s*$/gm)].map((m) => m[1]);
  const at = code.indexOf("has('prebuild')");
  const end = code.indexOf('startGame()', at);
  if (at < 0 || end < 0) throw new Error("src/main.ts: the prebuild branch (has('prebuild') … startGame()) moved: scripts/prebuild-node/entry.ts must load what it loads");
  const branch = code.slice(at, end);
  const dynamics = [...branch.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  if (!dynamics.includes('./devPrebuild')) throw new Error("src/main.ts: the prebuild branch doesn't import ./devPrebuild any more: scripts/prebuild-node/entry.ts must follow it");
  return { statics, dynamics, scenes: /\bloadAllScenes\(\)/.test(branch) };
}

const load = (spec: string) => import(spec.startsWith('.') ? new URL(spec, MAIN).href : spec);

type Mods = {
  setGame: typeof import('../../src/game/assets').setGame;
  countRandom: typeof import('../../src/game/packs').countRandom;
  rng: typeof import('../../src/core/rng').rng;
  paint: typeof import('../../src/game/prebuildUnit').paintUnit;
};
let mods: Mods | null = null;

/** A Phaser game with no renderer: its scene for the painters. (A texture's GPU upload, which HEADLESS has no
 *  renderer for, is skipped: CanvasTexture.refresh reaches it when a live layer redraws a canvas texture.) */
function headless(): void {
  const TS = Phaser.Textures.TextureSource.prototype as unknown as { update: () => void; renderer: unknown };
  const up = TS.update;
  TS.update = function (this: { renderer: unknown }) {
    if (this.renderer) up.call(this);
  };
}
async function headlessScene(): Promise<Phaser.Scene> {
  headless();
  const game = await new Promise<Phaser.Game>((res, rej) => {
    const g = new Phaser.Game({ type: Phaser.HEADLESS, width: 1920, height: 1080, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false, gamepad: false }, scene: [], banner: false });
    g.events.once(Phaser.Core.Events.READY, () => res(g));
    setTimeout(() => rej(new Error('Phaser never became ready')), 10000);
  });
  mods!.setGame(game);
  class Harvest extends Phaser.Scene {}
  game.scene.add('Harvest', Harvest, true);
  await new Promise((r) => setTimeout(r, 50));
  return game.scene.getScene('Harvest')!;
}

let scene: Phaser.Scene | null = null;

/** The modules the page loads (above), and its installs. */
async function loadPage(): Promise<void> {
  const { installCosmeticKeys, installCosmeticShake } = await import('../../src/systems/cosmeticText');
  const { loadAllScenes } = await import('../../src/game/sceneLoad');
  if (HOST) {
    const page = pageModules();
    // (one by one, in order: each import's graph runs before the next's, as the module's own imports do)
    for (const s of page.statics) await load(s);
    installCosmeticKeys();
    installCosmeticShake();
    await Promise.all([...page.dynamics.map(load), page.scenes ? loadAllScenes() : null]);
  } else {
    installCosmeticKeys();
    installCosmeticShake();
    await Promise.all([import('../../src/content/cards'), loadAllScenes()]);
  }
}

/** The page's own run of its other modes (?prebuild=plan, ?prebuild=check: the shim's location says which), as
 *  src/main.ts starts it once its modules are in: src/devPrebuild.ts runPrebuild, whose state (window.__prebuild) is
 *  returned. Its game is a Phaser game with no renderer, as the unit's (the page asks for WebGL). */
export async function runPage(): Promise<Record<string, unknown>> {
  await loadPage();
  headless();
  const P = Phaser as unknown as { Game: typeof Phaser.Game };
  const G = P.Game;
  P.Game = class extends G {
    constructor(c: Phaser.Types.Core.GameConfig) {
      super({ ...c, type: Phaser.HEADLESS, parent: undefined, input: { keyboard: false, mouse: false, touch: false, gamepad: false } });
    }
  } as typeof Phaser.Game;
  const { runPrebuild } = await import('../../src/devPrebuild');
  await runPrebuild();
  return (globalThis as unknown as { __prebuild: Record<string, unknown> }).__prebuild;
}

/** What the page does before it says 'ready': the modules it loads (above), the game. */
export async function boot(): Promise<number> {
  const t0 = performance.now();
  await loadPage();
  const [{ setGame }, { countRandom }, { rng }, { paintUnit }] = await Promise.all([import('../../src/game/assets'), import('../../src/game/packs'), import('../../src/core/rng'), import('../../src/game/prebuildUnit')]);
  mods = { setGame, countRandom, rng, paint: paintUnit };
  // (as the page's unit mode, before its game boots: art painted with any randomness is left out of the packs)
  const rnd = Math.random;
  Math.random = () => (countRandom(), rnd());
  const [play, look] = [rng.play, rng.look];
  rng.play = () => (countRandom(), play());
  rng.look = () => (countRandom(), look());
  scene = await headlessScene();
  return Math.round(performance.now() - t0);
}

export async function paintUnit(u: Unit): Promise<Record<string, unknown>> {
  const failed: string[] = [];
  const say = (s: string) => {
    if (/fail/i.test(s)) failed.push(s);
  };
  const frame = () => new Promise<void>((r) => setTimeout(r, 0));
  const r = await mods!.paint(u, scene!, { say, frame });
  return { ...r, skipped: [], failed };
}
