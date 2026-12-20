// A run's scene (src/scenes/GameScene.ts) and everything only a run uses (the bosses' and the acts' views, the
// heroes' and gods' moves, the Legendary moments, the ending…) are a chunk of their own, not in the code boot waits
// for. Boot starts it as the splash shows; the menu's ways into a run wait for it (loadGameScene), and the dev tools
// are installed once it's in.

import type Phaser from 'phaser';

let job: Promise<void> | null = null;

/** Load the run's scene and add it to the game as 'Game' (once). A chunk that doesn't come is asked for twice more,
 *  a second and then two apart (Chrome fetches it again; Safari and Firefox may keep the failure, and the menu then
 *  reloads the page); after that the promise fails (and the next call starts again). */
export function loadGameScene(game: Phaser.Game): Promise<void> {
  job ??= (async () => {
    for (let i = 0; ; i++) {
      try {
        const { GameScene } = await import('./GameScene');
        if (!game.scene.keys.Game) game.scene.add('Game', GameScene, false);
        return;
      } catch (e) {
        if (i >= 2) {
          job = null;
          throw e;
        }
        await new Promise<void>((r) =>
          setTimeout(
            // real-time: a wait before asking for the run's code again (a network retry, not gameplay)
            () => r(),
            1000 * (i + 1),
          ),
        );
      }
    }
  })();
  return job;
}
