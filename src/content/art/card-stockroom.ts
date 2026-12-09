// Stockroom Key's card (Legendary: full art, layered, tilting). Down in the Trattoria's cellar: the stockroom's oak
// door in its stone arch, already ajar, gold light pouring through the crack and the keyhole, and before it, floating,
// the great gold key that opens it every shop. Thief Theo tiptoes in through the spill of light with his sack. Far to near: the cellar (depth 1),
// the door and the light, Theo, the floor's spill, the key (depth 0.12). The key bobs and turns, the light breathes,
// dust drifts through the spill.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive, twinkles } from '../../art/scene/cardLive';
import { type R, SPLIT, castShadow, crevice, glowAt, rim, solid, within } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { GOLD, GOLD_COL, goldSolid } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { H, W, room, warmSide } from './cardShop';

/** The floor line (the door's sill), the arch, the key, Theo. */
const FLOOR = 196;
const DOOR = { x: 312, w: 172, top: 26 };
const KEY = { x: 272, y: 112 };
const THEO = { x: 402, y: 238, w: 106 };
const LIGHT = '#ffd47a';

/** The arch's opening: straight jambs up to a round head. */
const archPath = (c: Ctx, inset = 0) => {
  const x0 = DOOR.x - DOOR.w / 2 + inset;
  const x1 = DOOR.x + DOOR.w / 2 - inset;
  const rr = (x1 - x0) / 2;
  c.beginPath();
  c.moveTo(x0, FLOOR);
  c.lineTo(x0, DOOR.top + rr + inset);
  c.arc(DOOR.x, DOOR.top + rr + inset, rr, Math.PI, 0);
  c.lineTo(x1, FLOOR);
  c.closePath();
};

/** The stone arch round the door: voussoirs and jamb blocks, lit from the top left. */
function arch(ctx: Ctx, r: R): void {
  const x0 = DOOR.x - DOOR.w / 2;
  const rr = DOOR.w / 2;
  const cy = DOOR.top + rr;
  const t = 20;
  for (let i = 0; i < 9; i++) {
    const a0 = Math.PI + (i / 9) * Math.PI;
    const a1 = Math.PI + ((i + 1) / 9) * Math.PI;
    const p = (c: Ctx) => {
      c.beginPath();
      c.arc(DOOR.x, cy, rr + t, a0 + 0.01, a1 - 0.01);
      c.arc(DOOR.x, cy, rr, a1 - 0.01, a0 + 0.01, true);
      c.closePath();
    };
    solid(ctx, p, { x: x0 - t, y: DOOR.top - t, w: DOOR.w + t * 2, h: rr + t }, 'stone', shade('#9a8a7a', (r() - 0.5) * 0.16), { line: CARD_LINE * 0.8, depth: 0 });
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const bx = side < 0 ? x0 - t : x0 + DOOR.w;
      const by = cy + j * ((FLOOR - cy) / 4);
      const p = (c: Ctx) => {
        c.beginPath();
        c.rect(bx, by + 1, t, (FLOOR - cy) / 4 - 2);
      };
      solid(ctx, p, { x: bx, y: by, w: t, h: (FLOOR - cy) / 4 }, 'stone', shade('#8e7e6e', (r() - 0.5) * 0.16 - (side > 0 ? 0.08 : 0)), { line: CARD_LINE * 0.8, depth: 0 });
    }
  }
}

/** The oak door, standing a hand's width open on its right: planks, iron straps, a brass lock plate, light at the
 *  crack and through the keyhole. */
function door(ctx: Ctx, r: R): void {
  const x0 = DOOR.x - DOOR.w / 2;
  const x1 = DOOR.x + DOOR.w / 2;
  // what's behind the crack: the lit stockroom, too bright to see into
  within(ctx, (c) => archPath(c), () => {
    ctx.fillStyle = mix(LIGHT, '#ffffff', 0.4);
    ctx.fillRect(x0, DOOR.top, DOOR.w, FLOOR - DOOR.top);
  });
  // the door leaf: the opening less the crack, swung a little in (its right edge narrower)
  const gap = 10;
  const leaf = (c: Ctx) => {
    c.save();
    archPath(c);
    c.restore();
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, 0, DOOR.w - gap, FLOOR + 2);
  ctx.clip();
  solid(ctx, leaf, { x: x0, y: DOOR.top, w: DOOR.w, h: FLOOR - DOOR.top }, 'wood', '#6a3e20', { line: CARD_LINE, depth: 0 });
  within(ctx, leaf, () => {
    // the planks
    for (let i = 0; i < 6; i++) {
      const px = x0 + (i * DOOR.w) / 6;
      ctx.fillStyle = rgba(i % 2 ? '#2a1408' : '#fff0d0', 0.06);
      ctx.fillRect(px, DOOR.top, DOOR.w / 6, FLOOR);
      ctx.strokeStyle = rgba('#1a0804', 0.6);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, DOOR.top);
      ctx.lineTo(px, FLOOR);
      ctx.stroke();
    }
    texture(ctx, 'wood', { x: x0, y: DOOR.top, w: DOOR.w, h: FLOOR - DOOR.top }, 0.4, 1.4);
    // the iron straps across it, with their rivets
    for (const sy of [DOOR.top + 70, FLOOR - 36]) {
      const strap = (c: Ctx) => {
        c.beginPath();
        c.rect(x0, sy, DOOR.w, 11);
      };
      solid(ctx, strap, { x: x0, y: sy, w: DOOR.w, h: 11 }, 'iron', '#3a3a42', { line: 1.4, depth: 0, formSize: 5 });
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = '#7a7a86';
        ctx.beginPath();
        ctx.arc(x0 + 12 + i * 25, sy + 5.5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // the light on its face: the crack's glow down its open edge, the room's dark at its hinge side
    const g = ctx.createLinearGradient(x0, 0, x1 - gap, 0);
    g.addColorStop(0, rgba('#0a0404', 0.5));
    g.addColorStop(0.7, rgba('#0a0404', 0));
    g.addColorStop(1, rgba(LIGHT, 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(x0, DOOR.top, DOOR.w, FLOOR - DOOR.top);
  });
  ctx.restore();
  // its edge, catching the light
  ctx.strokeStyle = rgba(LIGHT, 0.9);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1 - gap, FLOOR);
  ctx.lineTo(x1 - gap, DOOR.top + DOOR.w / 2 + 14);
  ctx.stroke();
  // the lock plate and its keyhole, light through it
  const lx = x1 - gap - 26;
  const ly = 118;
  const plate = (c: Ctx) => {
    c.beginPath();
    c.roundRect(lx - 11, ly - 18, 22, 36, 4);
  };
  goldSolid(ctx, plate, { x: lx - 11, y: ly - 18, w: 22, h: 36 }, { base: '#b8862e', line: 1.4, polish: 0.4 });
  ctx.fillStyle = mix(LIGHT, '#ffffff', 0.5);
  ctx.beginPath();
  ctx.arc(lx, ly - 4, 3.6, 0, Math.PI * 2);
  ctx.moveTo(lx - 2, ly - 2);
  ctx.lineTo(lx + 2, ly - 2);
  ctx.lineTo(lx + 3, ly + 8);
  ctx.lineTo(lx - 3, ly + 8);
  ctx.fill();
  glowAt(ctx, lx, ly, 18, LIGHT, 0.5);
  // the light pouring out of the crack: a soft blaze along it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cg = ctx.createLinearGradient(x1 - gap - 20, 0, x1 + 40, 0);
  cg.addColorStop(0, rgba(LIGHT, 0));
  cg.addColorStop(0.4, rgba(LIGHT, 0.5));
  cg.addColorStop(1, rgba(LIGHT, 0));
  ctx.fillStyle = cg;
  ctx.fillRect(x1 - gap - 20, DOOR.top + 40, 60, FLOOR - DOOR.top - 40);
  ctx.restore();
  void r;
}

/** The cellar's flagstone floor from the sill forward: worn slabs in perspective, damp, dark at the front. */
function floor(ctx: Ctx, r: R): void {
  const box = { x: -10, y: FLOOR, w: W + 20, h: H - FLOOR + 10 };
  surface(ctx, r, box, '#4a3e38', { vary: 0.25, cells: 6, mottle: 0.12, strokes: 0, grain: 0.3, grainKind: 'stone' });
  // the joints, running back to a vanishing point over the door
  const vx = DOOR.x;
  const vy = FLOOR - 240;
  ctx.strokeStyle = rgba('#1a1010', 0.55);
  ctx.lineWidth = 1.6;
  for (let i = -8; i <= 8; i++) {
    const X = vx + i * 90;
    ctx.beginPath();
    ctx.moveTo(vx + ((X - vx) * (FLOOR - vy)) / (H - vy), FLOOR);
    ctx.lineTo(X, H);
    ctx.stroke();
  }
  for (let y = FLOOR + 14, s = 16; y < H; s *= 1.35, y += s) {
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.lineTo(W + 10, y);
    ctx.stroke();
  }
  crevice(ctx, -10, W + 10, FLOOR, 20, 0.5);
  // the spill of light out of the door across the floor, a wedge widening towards us
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sx = DOOR.x + DOOR.w / 2 - 6;
  const g = ctx.createLinearGradient(0, FLOOR, 0, FLOOR + 220);
  g.addColorStop(0, rgba(LIGHT, 0.55));
  g.addColorStop(1, rgba(LIGHT, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(sx - 6, FLOOR);
  ctx.lineTo(sx + 6, FLOOR);
  ctx.lineTo(sx + 140, FLOOR + 220);
  ctx.lineTo(sx + 20, FLOOR + 220);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const fall = ctx.createLinearGradient(0, FLOOR, 0, H);
  fall.addColorStop(0, rgba('#0a0404', 0));
  fall.addColorStop(1, rgba('#0a0404', 0.6));
  ctx.fillStyle = fall;
  ctx.fillRect(box.x, box.y, box.w, box.h);
}

/** The great key: an ornate bow (a ring with a trefoil of cut-outs and a crown), a long shaft with collars, a toothed
 *  bit. Lying along +x from its bow at (0, 0), `L` long. */
export function grandKey(ctx: Ctx, L: number): void {
  const br = L * 0.2;
  const bow = (c: Ctx) => {
    c.beginPath();
    c.arc(0, 0, br, 0, Math.PI * 2);
    // the trefoil cut-outs (even-odd)
    for (const a of [Math.PI, Math.PI * 1.66, Math.PI * 0.33]) {
      c.moveTo(Math.cos(a) * br * 0.42 + br * 0.24, Math.sin(a) * br * 0.42);
      c.arc(Math.cos(a) * br * 0.42, Math.sin(a) * br * 0.42, br * 0.24, 0, Math.PI * 2);
    }
  };
  const shaft = (c: Ctx) => {
    c.beginPath();
    c.roundRect(br * 0.8, -br * 0.16, L - br * 0.8, br * 0.32, br * 0.1);
  };
  const bit = (c: Ctx) => {
    c.beginPath();
    c.moveTo(L - br * 1.1, br * 0.1);
    c.lineTo(L - br * 1.1, br * 0.95);
    c.lineTo(L - br * 0.8, br * 0.95);
    c.lineTo(L - br * 0.8, br * 0.6);
    c.lineTo(L - br * 0.55, br * 0.6);
    c.lineTo(L - br * 0.55, br * 0.95);
    c.lineTo(L - br * 0.1, br * 0.95);
    c.lineTo(L - br * 0.1, br * 0.1);
    c.closePath();
  };
  castShadow(ctx, bow, 6, 8, 0.4);
  castShadow(ctx, shaft, 6, 8, 0.4);
  goldSolid(ctx, shaft, { x: br * 0.8, y: -br * 0.16, w: L - br * 0.8, h: br * 0.32 }, { line: CARD_LINE });
  goldSolid(ctx, bit, { x: L - br * 1.1, y: 0, w: br, h: br * 0.95 }, { line: CARD_LINE });
  // the collars on the shaft
  for (const cx of [br * 1.2, br * 1.6, L - br * 1.4]) {
    const col = (c: Ctx) => {
      c.beginPath();
      c.roundRect(cx - 3, -br * 0.26, 6, br * 0.52, 2);
    };
    goldSolid(ctx, col, { x: cx - 3, y: -br * 0.26, w: 6, h: br * 0.52 }, { line: 1.4, polish: 0.4 });
  }
  ctx.save();
  bow(ctx);
  ctx.clip('evenodd');
  solid(ctx, bow, { x: -br, y: -br, w: br * 2, h: br * 2 }, GOLD, GOLD_COL.body, { line: false, depth: 0 });
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = GOLD_COL.ink;
  ctx.lineWidth = CARD_LINE;
  bow(ctx);
  ctx.stroke();
  ctx.restore();
  // a ruby set in the bow's heart
  ctx.fillStyle = '#c81e3a';
  ctx.beginPath();
  ctx.arc(0, 0, br * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.8);
  ctx.beginPath();
  ctx.arc(-br * 0.05, -br * 0.06, br * 0.05, 0, Math.PI * 2);
  ctx.fill();
  rim(ctx, shaft, 0.6, 2);
}

export const STOCKROOM_CARD: CardSceneSpec = {
  id: 'stockroom',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 330, y: 136, r: 104 },
  budget: 4.75 * 1048576,
  layers: [
    {
      // the cellar: brick, casks and racks, deep in the dark
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'cellar', { x: 960, y: 180, w: 640, h: 690 }, '#4a3a44', 2.2);
      },
    },
    {
      // the arch and the door, the light at its crack
      id: 'door',
      depth: 0.6,
      box: { x: DOOR.x - DOOR.w / 2 - 24, y: DOOR.top - 24, w: DOOR.w + 90, h: FLOOR - DOOR.top + 28 },
      draw(ctx, r) {
        castShadow(ctx, (c) => archPath(c, -22), 10, 16, 0.4);
        arch(ctx, r);
        door(ctx, r);
      },
    },
    {
      // the floor, the light spilling across it
      id: 'floor',
      depth: 0.4,
      box: { x: 0, y: FLOOR - 4, w: W, h: H - FLOOR + 4 },
      draw(ctx, r) {
        floor(ctx, r);
      },
    },
    {
      // Thief Theo, tiptoeing in through the light with his sack
      id: 'theo',
      depth: 0.35,
      box: { x: THEO.x - 130, y: 0, w: 260, h: THEO.y + 20 },
      draw(ctx) {
        // standing in the spill from the crack: its light pooled round his toes and up his near side, his edge lit
        glowAt(ctx, THEO.x - 10, THEO.y - 2, 100, LIGHT, 0.35, 0.25);
        footIn(ctx, 'thief', { ...STANCES.sneak, tilt: -0.24 }, THEO.x, THEO.y, THEO.w, (c) => {
          warmSide(c, THEO.x - 44, THEO.y - 50, 80, 110, LIGHT, 0.5);
        }, { rim: { from: [-1, -0.3], col: '#ffe2a0', a: 0.85, w: 6 } });
      },
    },
    {
      // the key, floating before the lock (a sprite: it bobs and turns)
      id: 'key',
      depth: 0.12,
      motion: 'sprite',
      box: { x: KEY.x - 50, y: KEY.y - 74, w: 200, h: 148 },
      draw(ctx) {
        glowAt(ctx, KEY.x + 50, KEY.y, 70, '#ffd060', 0.4);
        ctx.translate(KEY.x - 22, KEY.y);
        ctx.rotate(-0.12);
        grandKey(ctx, 130);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#0a0406', 0.4),
};

registerCardScene(STOCKROOM_CARD, (k) => {
  const key = k.sprite('key');
  const door_ = DOOR.x + DOOR.w / 2;
  key.pivot = [KEY.x + 40, KEY.y];
  const fx = liveAll(
    twinkles({ x: KEY.x + 40, y: KEY.y, rx: 70, ry: 30, every: [0.25, 0.55], size: [3, 6], follow: () => [key.x, key.y] }),
    motesLive({ box: { x: door_ - 20, y: FLOOR - 120, w: 180, h: 260 }, n: 18, lit: (x, y) => (y < FLOOR ? Math.max(0, 1 - Math.abs(x - door_) / 40) : Math.max(0, 1 - Math.abs(x - door_ - (y - FLOOR) * 0.35) / 70)), col: '#fff0c0' }),
  );
  return {
    update(dt, t) {
      key.y = Math.sin(t * 1.5) * 5;
      key.rotation = Math.sin(t * 0.8) * 0.06;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
