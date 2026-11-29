// A registry's order (src/content/toppingData.ts, src/content/pizzaData.ts): the items in the order its list gives.
// The order is the game's: the shop deals, the seeded runs and the golden builds walk the registries in it, so it
// never follows the files the items are declared in. A list that misses an item, names one twice or names one no file
// declares fails as the game loads (and so npm run golden fails).

/** `items` in `order`'s order, checked: every item listed once, nothing listed that isn't there. */
export function inOrder<T extends { id: string }>(what: string, order: readonly string[], items: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const it of items) {
    if (byId.has(it.id)) throw new Error(`[${what}s] ${it.id} is declared twice`);
    byId.set(it.id, it);
  }
  const seen = new Set<string>();
  const out: T[] = [];
  for (const id of order) {
    const it = byId.get(id);
    if (!it) throw new Error(`[${what}s] the order lists ${id}, which no ${what} file declares`);
    if (seen.has(id)) throw new Error(`[${what}s] the order lists ${id} twice`);
    seen.add(id);
    out.push(it);
  }
  const missing = items.filter((it) => !seen.has(it.id)).map((it) => it.id);
  if (missing.length) throw new Error(`[${what}s] not in the order list: ${missing.join(', ')} (add each at the end)`);
  return out;
}
