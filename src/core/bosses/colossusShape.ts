// The Colossus's shape where his fight and his art must agree (plain numbers: the core and the style both read them).

/** The furnace slit across his toe cap, in his art's design space (src/content/style/bosses.ts draws it here, the
 *  fight puts the open slit's target over it: src/core/bosses/act1b.ts): its centre's height, its half width and the
 *  half height of its open mouth. */
export const COLOSSUS_SLIT = { y: 222, hw: 56, hh: 13 };

/** His armour, in plates: six while his shell is whole, two to each of its three lames (the style's live parts
 *  lame0…lame2: src/content/styleLive/bosses.ts folds them; the toe's go first). */
export const COLOSSUS_PLATES = 6;
