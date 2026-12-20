import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './style.css';
import Phaser from 'phaser';
import { H, W } from './config';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { loadGameScene } from './scenes/gameSceneLoad';
import { setGame } from './game/assets';
import { pad } from './systems/gamepad';
import { applyA11y } from './ui/a11y';
import { previewCard, ui } from './ui/ui';
import { installTips, setTipCards } from './ui/tips';
import { installCosmeticKeys, installCosmeticShake } from './systems/cosmeticText';
import { loadCardScenes } from './game/cardScenes';
import { loadAllScenes } from './game/sceneLoad';

/** The balance sim (?sim) always draws with Phaser's canvas renderer. With AUTO a sim page got WebGL only while the
 *  browser would give it a context: with two worker tabs and a fresh page every run, contexts ran out part way
 *  through a table, and later pages fell back to the canvas renderer. Some looks are made only under WebGL (the
 *  zombie wipe's bands of light: each tile sprite made draws cosmetic numbers for its key), and cosmetic numbers can
 *  reach play, so a seeded run depended on how many pages the browser had opened before it. The sim shows nothing
 *  anyway: the canvas renderer is always there, and uses no GPU. */
const SIM = import.meta.env.DEV && new URLSearchParams(location.search).has('sim');

// visual text and tile sprites never take numbers from the game's seeded sequence (src/systems/cosmeticText.ts)
installCosmeticKeys();
// …and nor does the camera shake (its offsets come from the cosmetic generator)
installCosmeticShake();

// Dev-only: the art prebuild's page (scripts/prebuild/run.mjs) runs the painters on a game of its own (the topping
// cards' scenes, the run's scene and every backdrop's scene, chunks of their own, loaded first: everything a page of
// the game loads)
if (import.meta.env.DEV && new URLSearchParams(location.search).has('prebuild'))
  void Promise.all([import('./devPrebuild'), import('./content/cards'), import('./scenes/GameScene'), loadAllScenes()])
    .then(([m]) => m.runPrebuild())
    // (a module that throws as it loads: the runner fails at once instead of waiting for the page)
    .catch((e: unknown) => Object.assign(window, { __prebuild: { state: 'error', step: 'loading', error: String((e as Error)?.stack ?? e) } }));
else startGame();

function startGame(): void {
  ui.init();
  installTips();
  setTipCards(previewCard);
  applyA11y();
  pad.init();

  const game = new Phaser.Game({
    type: SIM ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'game',
    width: W,
    height: H,
    backgroundColor: '#120a06',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: true,
      roundPixels: false,
      powerPreference: 'high-performance',
    },
    audio: { disableWebAudio: false },
    input: { activePointers: 3 },
    fps: { target: 60, smoothStep: true },
    // (the run's scene, 'Game', is a chunk of its own: src/scenes/gameSceneLoad.ts adds it)
    scene: [BootScene, MenuScene],
  });

  setGame(game);

  // Development-only helpers for debugging and automated visual review (once the topping cards' scenes, the run's
  // scene and every backdrop's scene are in: dev pages show cards, start runs and jump to any stage straight away; a
  // build loads them behind the splash and an act at a time, src/scenes/BootScene.ts, src/game/sceneLoad.ts).
  // ?lazyScenes leaves the backdrops' scenes to load as a build's do (F.* still there; F.contentProblems needs them all)
  if (import.meta.env.DEV) {
    const scenes = new URLSearchParams(location.search).has('lazyScenes') ? Promise.resolve(true) : loadAllScenes();
    void Promise.all([import('./dev'), loadCardScenes(), loadGameScene(game), scenes]).then(([m]) => m.installDevTools(game));
  }
}
