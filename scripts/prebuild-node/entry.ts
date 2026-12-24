// Experiment (roadmap items 4 and 5): the prebuild page's unit painting in Node, on the shim's canvas
// (scripts/prebuild-node/shim.mjs). The painting itself is the page's own, shared: src/game/prebuildUnit.ts
// paintUnit, the same function src/devPrebuild.ts calls in Chrome. What differs is the host: here a Phaser game with no
// renderer (HEADLESS) gives the scene (the page's is WebGL; the painters only add, look up and read back canvases, and
// a backdrop's live layer runs BackdropView's game objects through its waves), and what src/main.ts installs before
// the page boots that a paint can reach (the cosmetic text keys and camera shake: they keep Phaser's own Math.random
// draws out of the art's) is installed here too.

import Phaser from 'phaser';
import { setGame } from '../../src/game/assets';
import { loadAllScenes } from '../../src/game/sceneLoad';
import { countRandom } from '../../src/game/packs';
import { rng } from '../../src/core/rng';
import { type Unit, paintUnit as paint } from '../../src/game/prebuildUnit';
import { installCosmeticKeys, installCosmeticShake } from '../../src/systems/cosmeticText';
import '../../src/content/cards';

/** A Phaser game with no renderer: its scene for the painters. (A texture's GPU upload, which HEADLESS has no
 *  renderer for, is skipped: CanvasTexture.refresh reaches it when a live layer redraws a canvas texture.) */
async function headlessScene(): Promise<Phaser.Scene> {
  const TS = Phaser.Textures.TextureSource.prototype as unknown as { update: () => void; renderer: unknown };
  const up = TS.update;
  TS.update = function (this: { renderer: unknown }) {
    if (this.renderer) up.call(this);
  };
  const game = await new Promise<Phaser.Game>((res, rej) => {
    const g = new Phaser.Game({ type: Phaser.HEADLESS, width: 1920, height: 1080, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false, gamepad: false }, scene: [], banner: false });
    g.events.once(Phaser.Core.Events.READY, () => res(g));
    setTimeout(() => rej(new Error('Phaser never became ready')), 10000);
  });
  setGame(game);
  class Harvest extends Phaser.Scene {}
  game.scene.add('Harvest', Harvest, true);
  await new Promise((r) => setTimeout(r, 50));
  return game.scene.getScene('Harvest')!;
}

let scene: Phaser.Scene | null = null;

/** What the page does before it says 'ready': src/main.ts's installs, the scenes' modules, the game. */
export async function boot(): Promise<number> {
  const t0 = performance.now();
  installCosmeticKeys();
  installCosmeticShake();
  // (src/main.ts's prebuild branch also loads the run's scene, src/scenes/GameScene.ts, with the page; not here: its UI
  // builds the page's DOM as it loads, which the shim hasn't. What its modules run at load counts in Chrome's deps)
  await loadAllScenes();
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
  const r = await paint(u, scene!, { say, frame });
  return { ...r, skipped: [], failed };
}
