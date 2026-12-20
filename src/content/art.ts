// Loads every content art module (foot kinds, toppings…) but the topping cards' and the backdrops' so they register
// themselves. Add new files under src/content/art/; nothing else needs editing.
// - The topping cards' scenes (card-*.ts) and the helpers only they use (cardBits.ts, cardSky.ts…: every card*.ts)
//   are a chunk of their own, loaded behind the splash (src/content/cards.ts, src/game/cardScenes.ts): a new file
//   whose name starts with "card" goes there too.
// - The backdrops' scenes (scene-*.ts; the old art of redrawn ones, scene-*-v1.ts and scenes-*.ts) load an act at a
//   time (src/content/scenes.ts, src/game/sceneLoad.ts), and so do the helpers only they use: every scene*.ts and
//   liveBits.ts, medusaStatues.ts, titanFigures.ts (a new one goes in this list, or it loads at boot for nothing).
import.meta.glob(['./art/*.ts', '!./art/card*.ts', '!./art/scene*.ts', '!./art/liveBits.ts', '!./art/medusaStatues.ts', '!./art/titanFigures.ts'], { eager: true });
import './scenes';
