// Loads every content art module (foot kinds, toppings, scenes) but the topping cards' so they register themselves.
// Add new files under src/content/art/; nothing else needs editing. The topping cards' scenes (card-*.ts) and the
// helpers only they use (cardBits.ts, cardSky.ts…: every card*.ts) are a chunk of their own, loaded behind the splash
// (src/content/cards.ts, src/game/cardScenes.ts): a new file whose name starts with "card" goes there too.
import.meta.glob(['./art/*.ts', '!./art/card*.ts'], { eager: true });
