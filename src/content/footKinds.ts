// The content art modules that register foot kinds (registerKind: how a kind is drawn, and its contact y and half
// width, which a foot's hit shape is made from: src/art/feetArt.ts footShape). Plain drawing code with no Phaser, so the
// core in Node (src/core/node.ts) loads them for its feet's shapes without the rest of the art (./art.ts loads them all
// in the game). A new file under src/content/art/ that calls registerKind is listed here too: the core's Node test
// (scripts/core-node/test.mjs) fails on one that isn't.
import './art/act1b';
import './art/act2b';
import './art/act7';
import './art/act8';
import './art/act9';
import './art/act10';
import './art/comics';
import './art/godFeet';
import './art/gotham';
import './art/heroFeet';
import './art/immortals';
import './art/kinds-bosses';
import './art/kinds-roster';
import './art/kratos';
import './art/leonidas';
import './art/persianFeet';
