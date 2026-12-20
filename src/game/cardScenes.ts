// The topping cards' scenes (src/content/cards.ts: every card*.ts) are a chunk of their own, not in the code boot
// waits for: the title and the menu show no card. Boot starts them as the splash shows (loadCardScenes), and what
// shows a card waits for them: the menu's ways into a run (loadCardScenes), the Pizzeria's toppings tab
// (cardScenesReady), the dev tools. Until they're in, hasCardArt() is false for every topping (a card shows its
// icon), so nothing may show a card before.

let job: Promise<boolean> | null = null;
let isIn = false;

/** Load the cards' scenes (once; again after a failed load: Chrome fetches the chunk again, Safari and Firefox may
 *  keep the failure until the page loads again). True when they're in. */
export function loadCardScenes(): Promise<boolean> {
  if (isIn) return Promise.resolve(true);
  job ??= import('../content/cards').then(
    () => {
      isIn = true;
      performance.mark?.('feetza:cards');
      return true;
    },
    (e: unknown) => {
      // (a chunk that didn't come, e.g. the line dropped: the next call tries again; the cards show their icons)
      job = null;
      console.warn('[cards] the card scenes failed to load', e);
      return false;
    },
  );
  return job;
}

/** The cards' scenes in, for a screen that shows cards: waits for loadCardScenes, at most `ms` (then the cards show
 *  their icons until they come). */
export function cardScenesReady(ms = 20_000): Promise<boolean> {
  if (isIn) return Promise.resolve(true);
  let timer = 0;
  return Promise.race([
    loadCardScenes(),
    new Promise<boolean>((r) => {
      timer = window.setTimeout(
        // real-time: how long a screen waits for the cards' code before showing their icons (a UI timeout, not gameplay)
        () => r(false),
        ms,
      );
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Are the cards' scenes in? */
export const cardScenesIn = (): boolean => isIn;
