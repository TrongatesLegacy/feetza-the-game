// Loads every content art module (foot kinds, toppings, scenes) so they register themselves.
// Add new files under src/content/art/; nothing else needs editing. The topping cards' scenes (card-*.ts) are the
// exception: they're a chunk of their own, loaded behind the splash (src/content/cards.ts, src/game/cardScenes.ts).
import.meta.glob(['./art/*.ts', '!./art/card-*.ts'], { eager: true });
