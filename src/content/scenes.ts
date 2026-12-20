// The backdrops' scenes (src/content/art/scene-*.ts) and the place peels' windows (src/content/places/*.ts). Boot
// loads only the Trattoria's (the title's room) with its window; every other scene is a chunk of its own, loaded an
// act at a time ahead of need by src/game/sceneLoad.ts, and its place's window with it. A new scene file
// (scene-<name>.ts, with its row in src/art/backdropNames.ts) or place file (places/<location>.ts) needs nothing else.
//
// The old art of redrawn scenes (scene-*-v1.ts, scenes-*.ts and their live layers in src/content/live/) is only for
// the before/after page (?dev&stages): dev builds only, loaded by loadLegacyScenes.

import './art/scene-trattoria';
import './places/trattoria';

/** Every other backdrop's scene file, to load on demand (keyed by path: './art/scene-<file>.ts'). */
export const SCENE_FILES = import.meta.glob(['./art/scene-*.ts', '!./art/scene-trattoria.ts', '!./art/scene-*-v1.ts']);

/** Every other place peel's window, to load on demand ('./places/<location>.ts'). */
export const PLACE_FILES = import.meta.glob(['./places/*.ts', '!./places/trattoria.ts', '!./places/_*.ts']);

/** The before/after page's old art (dev only). */
export const LEGACY_FILES: Record<string, () => Promise<unknown>> = import.meta.env.DEV ? import.meta.glob(['./art/scene-*-v1.ts', './art/scenes-*.ts', './live/*.ts']) : {};
