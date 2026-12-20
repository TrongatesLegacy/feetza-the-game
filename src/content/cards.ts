// Loads every topping card's scene (src/content/art/card-*.ts) so they register themselves (src/game/cardArt.ts), and
// the helpers only they use (cardBits.ts, cardSky.ts, cardKitchen.ts, cardShop.ts, cardParlour.ts). A chunk of its own
// (about a third of the game's code): src/game/cardScenes.ts loads it behind the splash, and whatever shows a card
// waits for it. Add new cards under src/content/art/ as card-<id>.ts; nothing else needs editing.
import.meta.glob('./art/card*.ts', { eager: true });
