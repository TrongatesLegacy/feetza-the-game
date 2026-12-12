// A card's module caches (feet painted once, a clam's valves, a gradient's canvas): what its painting and its live code
// keep between calls, held under the card's id so they can be let go and counted.
//
// - cardCache(id): a card module's caches. `map()` for keyed ones (a Map, emptied when let go), `slot()` for a single
//   value (`.v`, null again when let go: made again on next use).
// - releaseCardCache(id): let every cache of a card go, and the shared entries only it used (asCard: which card's code
//   is running, so the shared caches know their users). src/game/cardArt.ts calls it after a card is painted (the
//   prebuild, the fallback paint without packs), when its art is thinned or dropped past the decode cap, and
//   src/ui/cardArt.ts when no element shows it moving any more (the shop closed, a card scrolled away).
// - cardCacheBytes(id): what its caches hold now (canvases, image data and bitmaps, as texels × 4), counted in its
//   memory budget (CardSceneSpec.budget: cardArtMemory, the card loop's memory line).
//
// Never keep a canvas in a plain module `let` or `new Map()` in a card: it would never be let go or counted.

export interface CardCache {
  /** A keyed cache: a Map emptied when the card's caches are let go. */
  map<K, V>(): Map<K, V>;
  /** A single value: `.v`, null until set and again once let go. */
  slot<V>(): { v: V | null };
}

interface Held {
  maps: Map<unknown, unknown>[];
  slots: { v: unknown }[];
}

const byCard = new Map<string, Held>();

/** The card whose code is running now (src/ui/cardArt.ts and src/game/cardArt.ts set it round a card's live code and
 *  painting: `asCard`), so the shared caches know which cards use each entry. */
let user: string | null = null;

/** Run a card's code (its live hooks, a slice of its painting) with the shared caches recording it as a user. */
export function asCard<T>(id: string, fn: () => T): T {
  const was = user;
  user = id;
  try {
    return fn();
  } finally {
    user = was;
  }
}

/**
 * A shared cache (cardBits, cardSky, the figures): a Map that remembers which cards asked for each entry, so when a
 * card's caches are let go the entries only it used go with them. Without it one card moving (a shop card under Your
 * Toppings) kept everything every other card had put there (4.6 MB after Your Toppings closed, Epic run 2). An entry
 * made outside any card's code is let go only with the whole shared cache.
 */
class SharedMap<K, V> extends Map<K, V> {
  private users = new Map<K, Set<string>>();
  private use(k: K): void {
    if (!user) return;
    let u = this.users.get(k);
    if (!u) this.users.set(k, (u = new Set()));
    u.add(user);
  }
  override get(k: K): V | undefined {
    const v = super.get(k);
    if (v !== undefined) this.use(k);
    return v;
  }
  override set(k: K, v: V): this {
    super.set(k, v);
    // (Map's constructor calls set before the field exists)
    if (this.users) this.use(k);
    return this;
  }
  override delete(k: K): boolean {
    this.users.delete(k);
    return super.delete(k);
  }
  override clear(): void {
    this.users.clear();
    super.clear();
  }
  /** A card's caches let go: it no longer uses any entry; an entry no card uses any more goes. */
  drop(id: string): void {
    for (const [k, u] of this.users) {
      if (!u.delete(id) || u.size) continue;
      this.users.delete(k);
      super.delete(k);
    }
  }
}

const held = (id: string): Held => {
  let h = byCard.get(id);
  if (!h) byCard.set(id, (h = { maps: [], slots: [] }));
  return h;
};

/** A card module's caches, under its card's id. */
export function cardCache(id: string): CardCache {
  const h = held(id);
  return {
    map<K, V>() {
      const m = id === 'shared' ? new SharedMap<K, V>() : new Map<K, V>();
      h.maps.push(m as Map<unknown, unknown>);
      return m;
    },
    slot<V>() {
      const s: { v: V | null } = { v: null };
      h.slots.push(s);
      return s;
    },
  };
}

/** Whether a card (or, for 'shared', any card) is moving or going live now: src/ui/cardArt.ts tells. Its caches stay
 *  while it is. */
let inUse = (_id: string): boolean => false;
export function whenInUse(fn: (id: string) => boolean): void {
  inUse = fn;
}

/** Let a card's caches go (or 'shared': cardBits, cardSky, the figures) unless an element is moving it. */
export function releaseIdle(id: string): void {
  if (!inUse(id)) releaseCardCache(id);
}

/** Let every cache of a card go (made again when next wanted). */
export function releaseCardCache(id: string): void {
  // (the shared entries only this card used go with it)
  if (id !== 'shared') for (const m of byCard.get('shared')?.maps ?? []) if (m instanceof SharedMap) m.drop(id);
  const h = byCard.get(id);
  if (!h) return;
  for (const m of h.maps) m.clear();
  for (const s of h.slots) s.v = null;
}

/** The texels (bytes, at 4 a texel) a value holds: canvases, bitmaps and image data, in arrays, tuples and plain
 *  objects a level or two down (`{ img, ox, oy }`, `[canvas, ctx]`). */
function bytesOf(v: unknown, depth = 0, seen = new Set<unknown>()): number {
  if (!v || typeof v !== 'object' || seen.has(v)) return 0;
  seen.add(v);
  if (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) return v.width * v.height * 4;
  if (typeof OffscreenCanvas !== 'undefined' && v instanceof OffscreenCanvas) return v.width * v.height * 4;
  if (typeof ImageBitmap !== 'undefined' && v instanceof ImageBitmap) return v.width * v.height * 4;
  if (typeof ImageData !== 'undefined' && v instanceof ImageData) return v.data.byteLength;
  if (ArrayBuffer.isView(v)) return v.byteLength;
  if (depth > 3) return 0;
  // (a context's canvas is counted where the canvas itself is)
  if (typeof CanvasRenderingContext2D !== 'undefined' && v instanceof CanvasRenderingContext2D) return 0;
  if (v instanceof Map) {
    let n = 0;
    for (const [k, x] of v) n += bytesOf(k, depth + 1, seen) + bytesOf(x, depth + 1, seen);
    return n;
  }
  const vals = Array.isArray(v) ? v : Object.values(v as Record<string, unknown>);
  return vals.reduce<number>((n, x) => n + bytesOf(x, depth + 1, seen), 0);
}

/** What a card's caches hold now (bytes). `own`: images counted elsewhere (its art's pieces, when its live code keeps
 *  them in a cache to draw), left out. */
export function cardCacheBytes(id: string, own: Iterable<unknown> = []): number {
  const h = byCard.get(id);
  if (!h) return 0;
  const seen = new Set<unknown>(own);
  let n = 0;
  for (const m of h.maps) n += bytesOf(m, 0, seen);
  for (const s of h.slots) n += bytesOf(s.v, 0, seen);
  return n;
}

/** Every card that has caches, with what they hold now (dev: the memory measure). */
export function cardCacheReport(): { id: string; bytes: number }[] {
  return [...byCard.keys()].map((id) => ({ id, bytes: cardCacheBytes(id) })).filter((x) => x.bytes > 0);
}
