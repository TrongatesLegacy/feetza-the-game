// Dev-only trailer director. Steps the real game frame-by-frame on a virtual clock, uploads every
// frame as a JPEG, and logs every sound effect with its frame time so the soundtrack can be mixed
// in post (ffmpeg). Nothing plays through the speakers. Never included in production builds.
//
// The trailer is a list of shots. A shot that starts a scene (a wave in one of the places, or a boss fight) restarts
// the game scene off camera: the game is stepped until the scene is up and the fight has settled (its pre-roll), and
// none of those frames or sounds are kept; then the shot's frames are recorded on the trailer's clock. Titles live in
// their own overlay scene, so they carry over the cuts.
/* eslint-disable @typescript-eslint/no-explicit-any */
import Phaser from 'phaser';
import { BACKDROPS, type BackdropId } from './art/backdrops';
import type { TitanBeat } from './core/bosses/titanking';
import { FOOT_BY_ID } from './data/feet';
import { audio } from './systems/audio';
import { save, updateSettings } from './systems/save';

const W = 1920;
const TRAILER_SEED = 7;
const H = 1080;
const FPS = 60;

function logoCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1300;
  c.height = 420;
  const ctx = c.getContext('2d')!;
  const x = c.width / 2;
  const y = 300;
  ctx.font = '280px "Lilita One"';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.translate(0, 24);
  ctx.lineWidth = 44;
  ctx.strokeStyle = '#2a1810';
  ctx.strokeText('FEETZA', x, y);
  ctx.fillStyle = '#2a1810';
  ctx.fillText('FEETZA', x, y);
  ctx.restore();
  ctx.lineWidth = 32;
  ctx.strokeStyle = '#2a1810';
  ctx.strokeText('FEETZA', x, y);
  const g = ctx.createLinearGradient(0, y - 220, 0, y);
  g.addColorStop(0, '#fff6b8');
  g.addColorStop(0.38, '#ffd23f');
  g.addColorStop(0.72, '#ff9f1c');
  g.addColorStop(1, '#e5402a');
  ctx.fillStyle = g;
  ctx.fillText('FEETZA', x, y);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeText('FEETZA', x - 3, y - 6);
  return c;
}

// ——— the edit ———
// Every number here is the trailer's own clock (seconds). The facts in the titles are the game's (src/data/stages.ts,
// the feet, the pizzas and the peels): 100 waves, 10 acts, 22 places, 49 bosses, 134 feet, 180 pizzas (30 Legendary).
const T = {
  smack: 3.2, // SMACK THE FEET (the Labyrinth)
  places: 5.5, // 22 PLACES: six places, a cut each
  placeCut: 0.62,
  legend: 9.25, // 30 LEGENDARY PIZZAS: the Black Olive Hole, then Hammer Feast's lightning
  peels: 12.55, // HERO PEELS: the Kratos Peel's Spartan Rage
  bosses: 15.55, // 49 BOSSES: four quick fights
  bossCut: 1.3,
  kronos: 20.75, // KRONOS: his Titan head rises out of the lava and inhales a pizza
  kronosPull: 2.6, // the head's pull, first breath to CHOMP (the fight's is 4.3 s on Inferno: quicker here)
  end: 27.3, // the end card, over the world frozen on the chewing head (before it sinks)
  out: 32.7, // the last frame
};
const PLACES: { wave: number; feet: string[] }[] = [
  { wave: 62, feet: ['henchman', 'jetpack', 'spidersocks', 'sneaker', 'clown'] }, // Metropizza Rooftops
  { wave: 72, feet: ['frostgiant', 'troll', 'wolfpup', 'berserker', 'shieldmaiden'] }, // Jötunheim
  { wave: 27, feet: ['moe', 'xeno', 'gravity', 'alienal', 'robosock', 'comet'] }, // space
  { wave: 42, feet: ['flipper', 'pete', 'gymbro', 'crabby', 'lifeguard', 'surfsully'] }, // the Pier
  { wave: 57, feet: ['ghost', 'zombie', 'mummy', 'wally', 'mime', 'neon'] }, // the cellar
  { wave: 97, feet: ['echoclown', 'echodino', 'cowboy', 'dino', 'lava'] }, // the First Pizzeria
];
const BOSSES: { id: string; hp: number; name: string }[] = [
  { id: 'cerberus', hp: 0.5, name: 'CERBERUS' },
  { id: 'medusa', hp: 0.5, name: 'MEDUSA' },
  { id: 'zeus', hp: 0.5, name: 'ZEUS' },
  { id: 'thanfoot', hp: 0.5, name: 'THANFOOT' },
];
const LEGENDS = ['blackolivehole', 'hammerfeast', 'bifrostrainbow'];

// ——— 9:16 portrait cut ———
// The game renders 16:9 as usual; each frame is composited into 1080×1920: a blurred fill, the
// play area (all three pizzas) as a sticker panel, titles above it and a call to action below.
// Text sits inside the TikTok/Reels/Shorts safe zone (clear of the top tabs and bottom captions).
interface VCap {
  lines: string[];
  color: string;
  t: number;
  hold: number;
}
const VCAPS: Record<string, { lines: string[]; hold?: number }> = {
  'SMACK THE FEET!': { lines: ['SMACK', 'THE FEET!'] },
  '100 WAVES. 22 PLACES.': { lines: ['100 WAVES.', '22 PLACES.'] },
  '30 LEGENDARY PIZZAS': { lines: ['30 LEGENDARY', 'PIZZAS'] },
  'HERO & GOD PEELS': { lines: ['HERO & GOD', 'PEELS'] },
  '49 BOSSES': { lines: ['49 BOSSES'] },
  'KRONOS DEVOURS!': { lines: ['KRONOS', 'DEVOURS!'] },
};
// Portrait edit: the table panel by default, with hard cuts to a full-screen close-up of one spot (a game x, a pizza's
// index, or 'follow' to track the peel).
interface VShot {
  t: number;
  full?: number | 'follow' | 'head';
}
const VSHOTS: VShot[] = [
  { t: 0 },
  { t: T.smack, full: 'follow' },
  { t: T.places },
  { t: T.peels }, // the rage's roar (its title is the game's, across the table)
  { t: T.peels + 1.7, full: 'follow' }, // then the burning peel up close
  { t: T.bosses }, // the bosses are too big for a 9:16 crop: they play on the table
  { t: T.kronos + 0.9, full: 'head' }, // the head up close as it inhales
  { t: T.end },
];
interface VView {
  full: boolean;
  cx: number; // close-up centre (game x)
  since: number; // when this shot started
}
const SS = 2; // the portrait cut renders the game at 2× so close-ups stay sharp
const CROP_W = (H * 9) / 16; // 607.5 game px
const CLOSE_ZOOM = 1.15;
const VW = 1080;
const VH = 1920;
const SRC = { x: 240, y: 0, w: 1440, h: 1080 }; // 4:3 play area: three pizzas and the feet above them
const PANEL = { x: 24, y: 640, w: 1032, h: 774 };
const INK = '#2a1810';
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const backOut = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const backIn = (t: number) => 2.70158 * t ** 3 - 1.70158 * t ** 2;

function portraitCompositor(src: HTMLCanvasElement, logo: HTMLCanvasElement, credit: HTMLCanvasElement) {
  const c = document.createElement('canvas');
  c.width = VW;
  c.height = VH;
  const ctx = c.getContext('2d')!;
  const bg = document.createElement('canvas');
  bg.width = 180;
  bg.height = 320;
  const bctx = bg.getContext('2d')!;

  const text = (lines: string[], x: number, y: number, o: { size: number; color: string; font?: string; weight?: number; stroke: number; maxW?: number; shadow?: number }) => {
    const font = o.font ?? '"Lilita One"';
    const w8 = o.weight ? `${o.weight} ` : '';
    ctx.font = `${w8}${o.size}px ${font}`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width)) + o.stroke;
    const size = Math.min(o.size, (o.size * (o.maxW ?? 1000)) / widest);
    const stroke = (o.stroke * size) / o.size;
    ctx.font = `${w8}${size}px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const lh = size * 0.98;
    const y0 = y - ((lines.length - 1) * lh) / 2;
    const pass = (dy: number, fill: string, strokeIt: boolean) =>
      lines.forEach((l, i) => {
        if (strokeIt) {
          ctx.lineWidth = stroke;
          ctx.strokeStyle = INK;
          ctx.strokeText(l, x, y0 + i * lh + dy);
        }
        ctx.fillStyle = fill;
        ctx.fillText(l, x, y0 + i * lh + dy);
      });
    if (o.shadow) pass(o.shadow, INK, true);
    pass(0, o.color, true);
  };
  const withT = (x: number, y: number, scale: number, alpha: number, angle: number, fn: () => void) => {
    if (alpha <= 0.002) return;
    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.scale(scale, scale);
    fn();
    ctx.restore();
  };
  // logo canvas: glyph centre sits at (650, 200) of 1300×420
  const drawLogo = (cx: number, cy: number, width: number) => {
    const s = width / logo.width;
    ctx.drawImage(logo, cx - 650 * s, cy - 200 * s, logo.width * s, logo.height * s);
  };
  const rrect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };

  return (t: number, caps: VCap[], pills: { name: string; t: number; until: number }[], view: VView): HTMLCanvasElement => {
    if (view.full) {
      // full-screen close-up with a small punch-in on the cut
      // zoomed past the full-height crop and anchored to the bottom: foot and pizza fill the frame
      const z = CLOSE_ZOOM * (1 + 0.07 * (1 - clamp01((t - view.since) / 0.3)) ** 2);
      const w = CROP_W / z;
      const h = H / z;
      const sx = Math.max(0, Math.min(W - w, view.cx - w / 2));
      ctx.drawImage(src, sx * SS, (H - h - 8) * SS, w * SS, h * SS, 0, 0, VW, VH);
      const top = ctx.createLinearGradient(0, 0, 0, 760);
      top.addColorStop(0, 'rgba(18,10,6,0.55)');
      top.addColorStop(1, 'rgba(18,10,6,0)');
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, VW, 760);
    } else {
      drawTable(1 - clamp01((t - T.end) / 0.5)); // the panel frame fades out under the end card
    }
    overlays(t, caps, pills, view);
    return c;
  };

  function drawTable(frame: number): void {
    // blurred, darkened fill from the middle of the frame
    bctx.filter = 'blur(5px) brightness(0.5) saturate(1.35)';
    bctx.drawImage(src, (960 - 304) * SS, 0, 608 * SS, 1080 * SS, -10, -10, bg.width + 20, bg.height + 20);
    bctx.filter = 'none';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bg, 0, 0, VW, VH);
    const grad = ctx.createLinearGradient(0, 0, 0, VH);
    grad.addColorStop(0, 'rgba(18,10,6,0.55)');
    grad.addColorStop(0.3, 'rgba(18,10,6,0.1)');
    grad.addColorStop(0.7, 'rgba(18,10,6,0.1)');
    grad.addColorStop(1, 'rgba(18,10,6,0.6)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VW, VH);

    // play-area sticker panel
    const P = PANEL;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#120a06';
    rrect(P.x, P.y + 16, P.w, P.h, 36);
    ctx.fill();
    ctx.restore();
    ctx.save();
    rrect(P.x, P.y, P.w, P.h, 36);
    ctx.clip();
    ctx.drawImage(src, SRC.x * SS, SRC.y * SS, SRC.w * SS, SRC.h * SS, P.x, P.y, P.w, P.h);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = frame;
    rrect(P.x, P.y, P.w, P.h, 36);
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fff6e6';
    ctx.stroke();
    rrect(P.x - 6, P.y - 6, P.w + 12, P.h + 12, 42);
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  function overlays(t: number, caps: VCap[], pills: { name: string; t: number; until: number }[], view: VView): void {
    // intro: logo + tagline are up from frame 0 (the thumbnail), punch on the stomp, fly out
    if (t < T.smack) {
      const out = clamp01((t - (T.smack - 0.45)) / 0.42);
      const dy = -420 * backIn(out);
      const a = 1 - backIn(out);
      const k = clamp01((t - 0.62) / 0.4);
      const punch = t >= 0.62 ? 1 + 0.14 * Math.sin(Math.PI * k) * (1 - k) : 1;
      withT(VW / 2, 372 + dy, punch, a, -2, () => drawLogo(0, 0, 980));
      withT(VW / 2, 562 + dy, 1, a, 0, () => text(['Stop the feet. Save the pizza.'], 0, 0, { size: 62, color: '#ffffff', font: '"Fredoka"', weight: 600, stroke: 16, maxW: 980 }));
    }

    // captions (same motion as the landscape cut)
    for (const cap of caps) {
      const e = t - cap.t;
      if (e < 0 || e > cap.hold / 1000 + 0.27) continue;
      const i = backOut(clamp01(e / 0.26));
      const o = clamp01((e - cap.hold / 1000) / 0.26) ** 2;
      const scale = (2.2 + (1 - 2.2) * i) * (1 - 0.1 * o);
      const cy = 330 - 40 * o;
      withT(VW / 2, cy, scale, Math.min(1, i) * (1 - o), -4 + 2 * i, () =>
        text(cap.lines, 0, 0, { size: 150, color: cap.color, stroke: 24, maxW: 1000, shadow: 10 }),
      );
    }

    // name pill (a place or a boss) under the caption
    const pill = [...pills].reverse().find((l) => l.t <= t);
    if (pill && t < pill.until + 0.2) {
      const e = t - pill.t;
      const s = 1.35 + (1 - 1.35) * backOut(clamp01(e / 0.22));
      withT(VW / 2, 562, s, clamp01(e / 0.12) * (1 - clamp01((t - pill.until) / 0.2)), 2, () => {
        ctx.font = '72px "Lilita One"';
        const w = Math.min(1000, ctx.measureText(pill.name).width + 90);
        rrect(-w / 2, -58, w, 116, 58);
        ctx.fillStyle = '#e5402a';
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = INK;
        ctx.stroke();
        text([pill.name], 0, 4, { size: 72, color: '#ffffff', stroke: 12, maxW: w - 60 });
      });
    }

    // persistent call to action under the panel
    const band = view.full ? 0 : clamp01((t - (T.smack - 0.1)) / 0.3) * (1 - clamp01((t - T.end) / 0.4));
    withT(VW / 2, 0, 1, band, 0, () => {
      drawLogo(0, 1518, 440);
      text(['PLAY FREE IN YOUR BROWSER'], 0, 1626, { size: 56, color: '#ffd23f', stroke: 13, maxW: 900 });
    });

    // end card
    if (t >= T.end) {
      const e = t - T.end;
      ctx.fillStyle = `rgba(18,10,6,${0.84 * clamp01(e / 0.6)})`;
      ctx.fillRect(0, 0, VW, VH);
      const l = clamp01((e - 0.25) / 0.42);
      withT(VW / 2, 520, 2.6 + (1 - 2.6) * backOut(l), Math.min(1, l * 1.5), -2, () => drawLogo(0, 0, 1000));
      const c0 = clamp01((e - 0.75) / 0.4);
      withT(VW / 2, 760 - 14 * c0, 1, c0, 0, () => text(['100 WAVES · 49 BOSSES', '180 PIZZAS'], 0, 0, { size: 64, color: '#ffffff', stroke: 14, maxW: 960 }));
      const c1 = clamp01((e - 0.9) / 0.4);
      withT(VW / 2, 960 - 14 * c1, 1, c1, 0, () => text(['PLAY FREE', 'IN YOUR BROWSER'], 0, 0, { size: 112, color: '#ffd23f', stroke: 22, maxW: 960, shadow: 8 }));
      const c2 = clamp01((e - 1.15) / 0.4);
      withT(VW / 2, 1190 - 14 * c2, 1, c2, 0, () =>
        text(['trongateslegacy.github.io', '/feetza-the-game'], 0, 0, { size: 60, color: '#ffffff', font: '"Fredoka"', weight: 600, stroke: 13, maxW: 900 }),
      );
      const c3 = clamp01((e - 1.45) / 0.42);
      const cs = Math.min(1, 960 / credit.width);
      withT(VW / 2, 1420 - 12 * c3, cs * (0.9 + 0.1 * backOut(c3)), c3, 0, () => ctx.drawImage(credit, -credit.width / 2, -credit.height / 2));
    }
  }
}

/** End-card credit: "Made by TrongatesLegacy" over a Kick pill. Shared by both cuts. */
function creditCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const m = c.getContext('2d')!;
  const madeFont = '600 54px "Fredoka"';
  const urlFont = '58px "Lilita One"';
  const tagFont = '40px "Lilita One"';
  m.font = madeFont;
  const madeW = m.measureText('Made by TrongatesLegacy').width;
  m.font = urlFont;
  const urlW = m.measureText('kick.com/trongateslegacy').width;
  m.font = tagFont;
  const tagW = m.measureText('LIVE ON KICK').width;
  const pillH = 104;
  const pillW = 28 + tagW + 44 + 22 + urlW + 40;
  c.width = Math.ceil(Math.max(madeW + 40, pillW + 20));
  c.height = 250;
  const ctx = c.getContext('2d')!;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const cx = c.width / 2;
  // "Made by TrongatesLegacy"
  ctx.font = madeFont;
  ctx.textAlign = 'left';
  const x0 = cx - madeW / 2;
  const madeByW = ctx.measureText('Made by ').width;
  ctx.lineWidth = 13;
  ctx.strokeStyle = INK;
  ctx.strokeText('Made by TrongatesLegacy', x0, 46);
  ctx.fillStyle = '#fff6e2';
  ctx.fillText('Made by ', x0, 46);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('TrongatesLegacy', x0 + madeByW, 46);
  // Kick pill: dark "LIVE ON KICK" chip + the channel URL on Kick green
  const px = cx - pillW / 2;
  const py = 120;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(px, py + 10, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#53fc18';
  ctx.beginPath();
  ctx.roundRect(px, py, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const chipW = tagW + 44 + 28;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(px + 12, py + 12, chipW, pillH - 24, (pillH - 24) / 2);
  ctx.fill();
  ctx.fillStyle = '#53fc18';
  ctx.beginPath();
  ctx.arc(px + 12 + 30, py + pillH / 2, 9, 0, Math.PI * 2); // live dot
  ctx.fill();
  ctx.font = tagFont;
  ctx.fillText('LIVE ON KICK', px + 12 + 48, py + pillH / 2 + 2);
  ctx.font = urlFont;
  ctx.fillStyle = INK;
  ctx.fillText('kick.com/trongateslegacy', px + 12 + chipW + 22, py + pillH / 2 + 3);
  return c;
}

export interface TrailerResult {
  frames: number;
  sfx: number;
  ms: number;
}

export interface TrailerOpts {
  prefix: string;
  vertical?: boolean;
  /** dev's F.startGame: starts (or restarts) the game scene from a scenario. */
  start: (o: Record<string, unknown>) => void;
  /** Preview: record only [from, to) seconds (the shots before `from` are skipped, not played). */
  from?: number;
  to?: number;
  /** Preview: upload every nth frame only. */
  every?: number;
  /** The random seed the render starts from (TRAILER_SEED without it): the same seed renders the same trailer. */
  seed?: number;
}

/** One shot: a scene it starts (or none: it carries on from the last), how long to let it settle off camera, and
 *  what to do once it's ready. */
interface Shot {
  t: number;
  start?: Record<string, unknown>;
  /** The run's ability peel for the scene it starts. */
  peel?: string;
  /** Seconds of game stepped off camera once the scene is up. */
  preroll?: number;
  /** Stop the pre-roll early once this holds (after at least `minPre` seconds). */
  ready?: () => boolean;
  minPre?: number;
  /** Runs as the shot's first frame is drawn. */
  enter?: () => void;
  music?: string;
}

export async function recordTrailer(game: Phaser.Game, opts: TrailerOpts): Promise<TrailerResult> {
  const started = performance.now();
  // (the opener's start seeds Math.random: put back at the end)
  const random = Math.random;
  await Promise.all([document.fonts.load('110px "Lilita One"'), document.fonts.load('600 60px "Fredoka"')]);
  updateSettings({ screenShake: true, flashes: true, damageNumbers: true });
  // every peel unlocked for the run's ability peels (the save is put back at the end)
  const savedPeel = save.peel;
  const savedPeels = [...save.peels];
  const { PEELS } = await import('./game/peels');
  save.peels = PEELS.map((p) => p.id);
  // a hit's flash fills the whole foot (white, a crit's yellow) for 4–12 frames: with the auto-player smacking every
  // 150 ms a foot spent much of a shot as a flat silhouette, which read as a plain old foot. One frame still lands the
  // hit. (Put back at the end.)
  // (on the foot's picture: the fights and Legendaries flash it directly too)
  const { FootView } = await import('./game/view/FootView');
  type FootViewT = InstanceType<typeof FootView>;
  const footFlash = Object.getOwnPropertyDescriptor(FootView.prototype, 'flash')!.value as FootViewT['flash'];
  FootView.prototype.flash = function (this: FootViewT, color?: number, ms = 70) {
    footFlash.call(this, color, Math.min(ms, 1000 / FPS));
  };
  // speakers off: nothing should play out loud while rendering
  const sm = game.sound as Phaser.Sound.WebAudioSoundManager;
  try {
    sm.masterVolumeNode.disconnect(sm.context.destination);
  } catch {
    /* already disconnected */
  }
  sm.stopAll();

  // virtual clock + sound log: sounds are kept only while recording (not in a shot's pre-roll)
  let vt = 0;
  let gt = 0; // the game's own clock (pre-rolls included), for the sounds' throttles
  let recording = false;
  const sfxLog: { key: string; t: number; vol: number; rate: number }[] = [];
  const loops: { key: string; t0: number; env: [number, number][] }[] = [];
  const music: { key: string; t: number }[] = [];
  const lastByKey = new Map<string, number>();
  const log = (key: string, vol: number, rate: number, throttleMs: number) => {
    if (!game.cache.audio.exists(key)) return;
    if (gt - (lastByKey.get(key) ?? -1e9) < throttleMs) return;
    lastByKey.set(key, gt);
    if (recording) sfxLog.push({ key, t: +vt.toFixed(4), vol: +(vol * audio.sfxGain(key)).toFixed(4), rate: +rate.toFixed(3) });
  };
  const A = audio as any;
  const orig = { sfx: A.sfx, play: A.play, loopSfx: A.loopSfx, sting: A.sting };
  A.sfx = (key: string, o: { volume?: number; rate?: number; throttle?: number; jitter?: number } = {}) => {
    const jitter = o.jitter ?? 0.06;
    log(key, o.volume ?? 1, (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * jitter), o.throttle ?? 35);
  };
  // the smacks' path (slaps, crits and the peels' own smack sounds)
  A.play = (key: string, volume: number, rate: number, throttle: number, jitter: number) => log(key, volume, rate * (1 + (Math.random() * 2 - 1) * jitter), throttle);
  A.sting = (key: string, volume = 1) => log(key, volume, 1, 0);
  // looping sounds (Kronos's inhale): their volume is sampled every frame into an envelope
  const liveLoops = new Set<{ key: string; volume: number; rec: (typeof loops)[number] | null; done: boolean }>();
  A.loopSfx = (key: string, volume = 1) => {
    if (!game.cache.audio.exists(key)) return null;
    const rec = recording ? { key, t0: +vt.toFixed(4), env: [] as [number, number][] } : null;
    if (rec) loops.push(rec);
    const s = {
      key,
      volume: volume * audio.sfxGain(key),
      rec,
      done: false,
      play: () => true,
      pause: () => true,
      resume: () => true,
      stop: () => ((s.done = true), true),
      destroy: () => {
        s.done = true;
      },
    };
    liveLoops.add(s);
    return s;
  };

  // fresh game scene under director control (up before the overlay: starting it from the menu stops every scene)
  document.querySelectorAll('.screen').forEach((e) => e.remove());
  const { ui } = await import('./ui/ui');
  const g = () => game.scene.getScene('Game') as any;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  if (!g()?.sys.isActive()) {
    opts.start({ intros: false, lineup: LEGENDS });
    for (let i = 0; i < 100 && !g()?.sys.isActive(); i++) await sleep(50);
  }

  // titles live in their own scene so camera zoom/shake in the game never clips them
  if (game.scene.getScene('TrailerOverlay')) game.scene.remove('TrailerOverlay');
  game.scene.add('TrailerOverlay', class extends Phaser.Scene {}, true);
  const o = game.scene.getScene('TrailerOverlay') as any;
  if (o.textures.exists('trailerLogo')) o.textures.remove('trailerLogo');
  o.textures.addCanvas('trailerLogo', logoCanvas());
  if (o.textures.exists('trailerCredit')) o.textures.remove('trailerCredit');
  o.textures.addCanvas('trailerCredit', creditCanvas());
  const supersample = (k: number) => {
    // renderer.resize only resets the GL viewport, so grow the canvas backing store first
    game.canvas.width = W * k;
    game.canvas.height = H * k;
    game.renderer.resize(W * k, H * k);
    for (const sc of [g(), o]) sc?.cameras.main.setViewport(0, 0, W * k, H * k).setZoom(k).centerOn(W / 2, H / 2);
  };
  const top = o.add.container(0, 0);
  const shade = o.add.rectangle(W / 2, H / 2, W, H, 0x120a06).setAlpha(0);
  top.add(shade);
  // 9:16 mode: the overlay still runs (same timeline) but the portrait compositor draws its own titles
  if (opts.vertical) top.setVisible(false);
  const vcaps: VCap[] = [];
  const vpills: { name: string; t: number; until: number }[] = [];
  const vcap = (text: string, color: string, hold: number) => vcaps.push({ lines: VCAPS[text]?.lines ?? [text], color, t: vt, hold: VCAPS[text]?.hold ?? hold });
  const caption = (text: string, color = '#ffd23f', hold = 1500, size = 120, y = 190) => {
    const t = o.add
      .text(W / 2, y, text, { fontFamily: '"Lilita One"', fontSize: `${size}px`, color, stroke: INK, strokeThickness: 22, align: 'center' })
      .setOrigin(0.5)
      .setShadow(0, 10, INK, 0, true, true)
      .setScale(2.2)
      .setAlpha(0)
      .setAngle(-4);
    top.add(t);
    vcap(text, color, hold);
    o.tweens.add({ targets: t, scale: 1, alpha: 1, angle: -2, duration: 260, ease: 'Back.Out' });
    o.tweens.add({ targets: t, alpha: 0, y: y - 40, scale: 0.9, delay: hold, duration: 260, ease: 'Quad.In', onComplete: () => t.destroy() });
    audio.sfx('sfx_whoosh', { volume: 0.9, rate: 0.9 });
  };
  // a name pill (a place or a boss) under the caption, until `until`
  let pillObj: any = null;
  const pill = (name: string, until: number, color = 0xe5402a) => {
    pillObj?.destroy();
    const c = o.add.container(W / 2, 330).setAngle(2).setScale(1.35).setAlpha(0);
    const label = o.add.text(0, 3, name, { fontFamily: '"Lilita One"', fontSize: '62px', color: '#ffffff', stroke: INK, strokeThickness: 11 }).setOrigin(0.5);
    const w = label.width + 80;
    const gfx = o.add.graphics();
    gfx.fillStyle(0x120a06, 0.55).fillRoundedRect(-w / 2, -50 + 10, w, 100, 50);
    gfx.fillStyle(color, 1).fillRoundedRect(-w / 2, -50, w, 100, 50);
    gfx.lineStyle(7, 0x2a1810, 1).strokeRoundedRect(-w / 2, -50, w, 100, 50);
    c.add([gfx, label]);
    top.add(c);
    pillObj = c;
    o.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
    o.tweens.add({ targets: c, alpha: 0, delay: Math.max(0, (until - vt) * 1000 - 200), duration: 200, onComplete: () => c.destroy() });
    vpills.push({ name, t: vt, until });
  };

  // auto-player: the peel glides to the lowest foot and smacks it
  const bot = { on: false, gap: 170, cd: 0, minY: 560, bosses: true };
  const spawner = { on: false, every: 420, next: 0, pool: [] as string[], max: 6 };
  const tick = (dms: number) => {
    const sc = g();
    if (!sc?.core?.plan) return;
    if (bot.on) {
      const tgt = sc.core.feet
        .filter((f: any) => f.alive && f.hittable && (bot.bosses || !f.isBossLike) && f.y > (f.isBossLike ? 640 : bot.minY))
        .sort((a: any, b: any) => b.y - a.y)[0];
      if (tgt) {
        const k = Math.min(1, dms / 60);
        const ptr = sc.core.peel.pointer;
        ptr.x += (tgt.cx - ptr.x) * k;
        ptr.y += (tgt.cy - ptr.y) * k;
        bot.cd -= dms;
        if (bot.cd <= 0 && Math.hypot(tgt.cx - ptr.x, tgt.cy - ptr.y) < 60) {
          sc.smack(ptr.x, ptr.y);
          bot.cd = bot.gap;
        }
      }
    }
    if (spawner.on && gt >= spawner.next) {
      spawner.next = gt + spawner.every;
      if (sc.core.feet.filter((f: any) => f.alive && !f.isBossLike).length < spawner.max) {
        const t = sc.core.lanes.pickTarget(null);
        if (t) sc.core.waves.spawnFoot(FOOT_BY_ID[Phaser.Utils.Array.GetRandom(spawner.pool)], t, false);
      }
    }
  };

  // ——— the game's clock: every step goes through here, recorded or not ———
  game.loop.stop();
  const dtMs = 1000 / FPS;
  const base = game.loop.time + 1000;
  let steps = 0;
  // Phaser's tweens time themselves by Date.now (the wall clock), not by the step: on the trailer's clock it
  // reads the game's own time, so every tween (titles, quips, the peel's swing) runs at the speed it plays at
  const realNow = Date.now;
  const epoch = realNow();
  Date.now = () => epoch + gt;
  const step = () => {
    tick(dtMs);
    gt += dtMs;
    game.step(base + steps++ * dtMs, dtMs);
    for (const s of liveLoops) {
      if (s.rec) s.rec.env.push([+vt.toFixed(4), s.done ? 0 : +s.volume.toFixed(4)]);
      if (s.done) liveLoops.delete(s);
    }
  };
  const tidy = () => {
    const sc = g();
    document.querySelectorAll('.screen').forEach((e) => e.remove());
    ui.showHud(false);
    ui.closeAll();
    ui.hud.tutorial(false);
    sc.core.tutorial = false;
    sc.slamHinted = true;
    // perk captions under the pizzas are noise in a trailer
    sc.core.pizzas.forEach((p: any) => p.hideLabel());
  };
  /** Start a scene off camera and step it until it has settled. */
  const startScene = async (s: Shot) => {
    recording = false;
    bot.on = false;
    spawner.on = false;
    // (the titles hold still off camera: they are timed on the trailer's clock)
    o.tweens.paused = true;
    save.peel = s.peel ?? 'classic';
    opts.start({ intros: false, lineup: LEGENDS, ...s.start });
    for (const l of liveLoops) l.done = true;
    // the scene restarts on the next step (its create runs inside game.step)
    for (let i = 0; i < 400; i++) {
      step();
      if (i % 4 === 0) await sleep(0);
      const sc = g();
      if (i > 2 && sc?.sys.isActive() && sc.core?.plan && sc.core.waveActive) break;
    }
    if (opts.vertical) supersample(SS);
    tidy();
    const pre = Math.round((s.preroll ?? 2) * FPS);
    const min = Math.round((s.minPre ?? 0) * FPS);
    for (let i = 0; i < pre; i++) {
      step();
      if (i % 3 === 0) {
        tidy();
        await sleep(0);
      }
      if (i >= min && s.ready?.()) break;
    }
    tidy();
    game.scene.bringToTop('TrailerOverlay');
    o.tweens.paused = false;
    recording = true;
  };
  const boss = () => g().core.feet.find((f: any) => f.alive && f.isBossLike);
  const brain = (f: any) => g().core.director.brainOf(f);
  const calmTable = () => {
    const sc = g();
    Object.assign(sc.core.plan, { queue: [], golden: false, maxAlive: 99, eliteChance: 0 });
    sc.core.bossPending = !sc.core.feet.some((f: any) => f.isBossLike);
  };

  // ——— shots ———
  const shots: Shot[] = [];
  const timeline: [number, () => void][] = [];
  const at = (t: number, fn: () => void) => timeline.push([t, fn]);
  let logo: any;
  let tag: any;

  // 1 · the hook: frame 0 is the thumbnail, Surtr's burning foot over the Burning Bridge with the logo already up
  shots.push({
    t: 0,
    // (seeded: every render plays the same, and frame 0, the thumbnail, has Surtr behind the logo among his fire giants)
    start: { boss: { id: 'surtr', hp: 0.5 }, lineup: ['bifrostrainbow', 'hammerfeast', 'valhallafeast'], seed: opts.seed ?? TRAILER_SEED },
    preroll: 7.5,
    music: 'music_boss',
    enter: () => {
      bot.on = true;
      bot.gap = 160;
    },
  });
  at(0, () => {
    logo = o.add.image(W / 2, 330, 'trailerLogo').setScale(1);
    tag = o.add
      .text(W / 2, 500, 'Stop the feet. Save the pizza.', { fontFamily: '"Fredoka"', fontStyle: '600', fontSize: '64px', color: '#ffffff', stroke: INK, strokeThickness: 16 })
      .setOrigin(0.5);
    top.add([logo, tag]);
  });
  at(0.62, () => {
    audio.sfx('sfx_stomp');
    audio.sfx('sfx_crit');
    g().cameras.main.shake(380, 0.012);
    g().fx.party(W / 2, 360, 60);
    o.tweens.add({ targets: logo, scale: 1.14, duration: 110, yoyo: true, ease: 'Quad.Out' });
  });
  at(T.smack - 0.45, () => o.tweens.add({ targets: [logo, tag], y: '-=420', alpha: 0, duration: 420, ease: 'Back.In' }));

  // 2 · smack the feet: the Labyrinth, packed
  shots.push({
    t: T.smack,
    start: { wave: 82, lineup: ['gorgonlastlook', 'ariadnethread', 'triplecrown'] },
    preroll: 3.2,
    enter: () => {
      calmTable();
      Object.assign(g().core.run.stats, { critChance: 0.3, knockback: 170 });
      Object.assign(spawner, { on: true, every: 300, next: 0, max: 7, pool: ['satyr', 'cyclops', 'harpy', 'elephant', 'archer', 'cavalry', 'satrap'] });
      Object.assign(bot, { on: true, gap: 150, minY: 520 });
      caption('SMACK THE FEET!', '#ffffff', 1650);
    },
  });

  // 3 · the places: a cut on each, its own feet already coming down
  PLACES.forEach((pl, i) => {
    const t = T.places + i * T.placeCut;
    shots.push({
      t,
      start: { wave: pl.wave },
      preroll: 2.6,
      enter: () => {
        calmTable();
        Object.assign(spawner, { on: true, every: 260, next: 0, max: 6, pool: pl.feet });
        Object.assign(bot, { on: true, gap: 140, minY: 520 });
        for (let k = 0; k < 3; k++) {
          const tg = g().core.lanes.pickTarget(null);
          if (tg) g().core.waves.spawnFoot(FOOT_BY_ID[pl.feet[k % pl.feet.length]], tg, false);
        }
        if (i === 0) caption('100 WAVES. 22 PLACES.', '#ffffff', PLACES.length * T.placeCut * 1000 - 300, 110);
        pill((BACKDROPS[g().core.backdrop as BackdropId]?.name ?? '').toUpperCase(), t + T.placeCut - 0.05);
      },
    });
  });

  // 4 · the Legendaries: the Black Olive Hole opens, then Hammer Feast's lightning chains through the feet
  shots.push({
    t: T.legend,
    start: { wave: 77, lineup: ['bifrostrainbow', 'blackolivehole', 'hammerfeast'] },
    preroll: 4,
    enter: () => {
      calmTable();
      Object.assign(spawner, { on: true, every: 240, next: 0, max: 8, pool: ['draugr', 'valkyrie', 'raven', 'skald', 'dwarfboot', 'muspel'] });
      Object.assign(bot, { on: true, gap: 170, minY: 600 });
      // (high: the Legendaries' own names pop up under it)
      caption('30 LEGENDARY PIZZAS', '#ffd23f', 3000, 100, 118);
    },
  });
  at(T.legend + 0.35, () => g().core.perkKit.legends.act3.openHole());
  at(T.legend + 2.0, () => {
    const sc = g();
    const f = sc.core.feet.filter((x: any) => x.alive && x.hittable && !x.isBossLike).sort((a: any, b: any) => b.y - a.y)[0];
    if (f) sc.core.perkKit.legends.act8.bolt(f, 'hammerBolt');
  });

  // 5 · the peels: the Kratos Peel's Spartan Rage in the Labyrinth
  shots.push({
    t: T.peels,
    start: { wave: 84, lineup: ['gorgonlastlook', 'ariadnethread', 'triplecrown'] },
    peel: 'hero:kratos',
    preroll: 3.4,
    enter: () => {
      calmTable();
      Object.assign(spawner, { on: true, every: 230, next: 0, max: 8, pool: ['satyr', 'cyclops', 'harpy', 'archer', 'cavalry', 'elephant'] });
      Object.assign(bot, { on: false, gap: 120, minY: 480 });
      caption('HERO & GOD PEELS', '#ff9f1c', 2700, 112);
      const sc = g();
      sc.core.run.super = 1;
      sc.core.peel.pointer.x = W / 2;
      sc.core.peel.pointer.y = 560;
      sc.core.peel.slam();
    },
  });
  at(T.peels + 0.55, () => (bot.on = true));

  // 6 · the bosses: four fights, a quick cut each
  BOSSES.forEach((b, i) => {
    const t = T.bosses + i * T.bossCut;
    shots.push({
      t,
      start: { boss: { id: b.id, hp: b.hp } },
      preroll: 7.5,
      enter: () => {
        Object.assign(bot, { on: true, gap: 150, minY: 560 });
        if (i === 0) {
          caption('49 BOSSES', '#ff5a3d', BOSSES.length * T.bossCut * 1000 - 300, 140);
          audio.sfx('sfx_warning');
        }
        pill(b.name, t + T.bossCut - 0.05);
      },
    });
  });

  // 7 · Kronos: his Titan head rises out of the lava behind a pizza and inhales it into its mouth
  let headCX: number | null = null;
  let kronosSeen = 0;
  shots.push({
    t: T.kronos,
    // (on Inferno his head breathes in fastest: the whole devour fits the shot)
    start: { boss: { id: 'titanking', hp: 0.6 }, heat: 'inferno' },
    // (landed and settled, but before his first move: the head is the first thing he does on camera)
    preroll: 6,
    ready: () => {
      const k = boss();
      // his own moves are held (the hourglass would flip before the head comes up): the trailer calls the head
      if (k && !kronosSeen) brain(k).update = () => {};
      kronosSeen = k ? kronosSeen + 1 : 0;
      return kronosSeen > 1.5 * FPS;
    },
    music: 'music_boss_titanking',
    enter: () => {
      const sc = g();
      const k = boss();
      // only the head: his Hoplites stay away, the peel waits at the side
      for (const f of sc.core.feet) if (f.alive && !f.isBossLike) f.die();
      sc.core.peel.pointer.x = 1740;
      sc.core.peel.pointer.y = 600;
      sc.core.peel.pos.x = 1740;
      sc.core.peel.pos.y = 600;
      // (the fight tells its arena where the head comes up: the portrait cut frames it)
      const off = sc.bossViews.on('titanking', 'devour', (e: Extract<TitanBeat, { beat: 'devour' }>) => {
        headCX = e.x;
        off();
      });
      if (k) brain(k).dev.devour(k, sc.core, T.kronosPull);
      audio.sfx('sfx_warning', { volume: 0.7 });
      pill('KRONOS THE TITAN KING', T.kronos + 2.4, 0xb8461e);
    },
  });
  at(T.kronos + 2.3, () => caption('KRONOS DEVOURS!', '#ff8a3d', 2600, 120));
  // a few whacks on the head (not enough to make it choke on Inferno): the hit counter and stone chips
  [3.0, 3.35, 3.7].forEach((d) =>
    at(T.kronos + d, () => {
      const sc = g();
      if (headCX === null) return;
      const ptr = sc.core.peel.pointer;
      ptr.x = headCX + 120;
      ptr.y = 380;
      sc.core.peel.pos.x = ptr.x;
      sc.core.peel.pos.y = ptr.y;
      sc.smack(ptr.x, ptr.y);
    }),
  );
  at(T.kronos + 4.0, () => {
    const ptr = g().core.peel.pointer;
    ptr.x = 1740;
    ptr.y = 600;
  });
  at(T.kronos + 0.1, () => {
    // a slow push in on the head as it rises and breathes in
    const sc = g();
    const cam = sc.cameras.main;
    const z = opts.vertical ? SS : 1;
    cam.pan(W / 2, H / 2 - 20, 6500, 'Sine.easeInOut', true);
    sc.tweens.add({ targets: cam, zoom: z * 1.05, duration: 6500, ease: 'Sine.InOut' });
  });

  // 8 · the end card
  at(T.end, () => {
    bot.on = false;
    // the world freezes under the card (a paused scene still draws): nothing stomps or rises behind it
    game.scene.pause('Game');
    for (const l of liveLoops) l.done = true;
    o.tweens.add({ targets: shade, alpha: 0.74, duration: 600 });
    const endLogo = o.add.image(W / 2, 300, 'trailerLogo').setScale(2.6).setAlpha(0);
    top.add(endLogo);
    o.tweens.add({ targets: endLogo, scale: 1.05, alpha: 1, duration: 420, delay: 250, ease: 'Back.Out' });
  });
  at(T.end + 0.7, () => {
    const facts = o.add
      .text(W / 2, 512, '100 WAVES  ·  49 BOSSES  ·  180 PIZZAS', { fontFamily: '"Lilita One"', fontSize: '50px', color: '#ffffff', stroke: INK, strokeThickness: 12 })
      .setOrigin(0.5)
      .setAlpha(0);
    const cta = o.add
      .text(W / 2, 610, 'PLAY FREE IN YOUR BROWSER', { fontFamily: '"Lilita One"', fontSize: '80px', color: '#ffd23f', stroke: INK, strokeThickness: 16 })
      .setOrigin(0.5)
      .setAlpha(0);
    const url = o.add
      .text(W / 2, 705, 'trongateslegacy.github.io/feetza-the-game', { fontFamily: '"Fredoka"', fontStyle: '600', fontSize: '46px', color: '#ffffff', stroke: INK, strokeThickness: 10 })
      .setOrigin(0.5)
      .setAlpha(0);
    top.add([facts, cta, url]);
    o.tweens.add({ targets: facts, alpha: 1, y: 502, duration: 400 });
    o.tweens.add({ targets: cta, alpha: 1, y: 600, duration: 400, delay: 200 });
    o.tweens.add({ targets: url, alpha: 1, y: 695, duration: 400, delay: 450 });
    const credit = o.add.image(W / 2, 900, 'trailerCredit').setAlpha(0).setScale(0.9);
    top.add(credit);
    o.tweens.add({ targets: credit, alpha: 1, scale: 1, y: 888, duration: 420, delay: 750, ease: 'Back.Out' });
  });
  at(T.end + 1.2, () => audio.sfx('sfx_levelup', { volume: 0.8 }));
  timeline.sort((a, b) => a[0] - b[0]);
  shots.sort((a, b) => a.t - b.t);

  // ——— render loop: step the game on the virtual clock and upload each frame ———
  const canvas = game.canvas;
  const comp = opts.vertical ? portraitCompositor(canvas, logoCanvas(), creditCanvas()) : null;
  const from = opts.from ?? 0;
  const to = Math.min(opts.to ?? T.out, T.out);
  const every = opts.every ?? 1;
  // a preview starts at the shot holding `from`
  const first = [...shots].reverse().find((s) => s.t <= from + 1e-6) ?? shots[0];
  const f0 = Math.round(first.t * FPS);
  const total = Math.round(to * FPS);
  const inflight = new Set<Promise<unknown>>();
  let ti = timeline.findIndex((e) => e[0] >= first.t - 1e-6);
  if (ti < 0) ti = timeline.length;
  let shi = shots.indexOf(first);
  let vsi = 0;
  const view: VView = { full: false, cx: W / 2, since: 0 };
  const nearestTo = (x: number): number => g().core.pizzas.map((p: any) => p.x).sort((a: number, b: number) => Math.abs(a - x) - Math.abs(b - x))[0] ?? x;
  const nearestPizzaX = () => g().core.pizzas.map((p: any) => p.x).sort((a: number, b: number) => Math.abs(a - g().core.peel.pointer.x) - Math.abs(b - g().core.peel.pointer.x))[0] ?? W / 2;
  // the logo and tagline on frame 0 come from the timeline; a preview from later starts without them
  for (let frame = f0; frame < total; frame++) {
    vt = frame / FPS;
    while (shi < shots.length && shots[shi].t <= vt + 1e-6) {
      const s = shots[shi++];
      if (s.start) await startScene(s);
      if (s.music) music.push({ key: s.music, t: +vt.toFixed(4) });
      s.enter?.();
    }
    while (ti < timeline.length && timeline[ti][0] <= vt + 1e-6) timeline[ti++][1]();
    step();
    let out: HTMLCanvasElement = canvas;
    if (comp) {
      while (vsi + 1 < VSHOTS.length && VSHOTS[vsi + 1].t <= vt + 1e-6) {
        vsi++;
        const sh = VSHOTS[vsi];
        view.full = sh.full !== undefined;
        view.since = vt;
        if (sh.full === 'follow') view.cx = nearestPizzaX();
      }
      const sh = VSHOTS[vsi];
      // 'follow' frames whichever pizza the peel is defending, gliding between them; 'head' frames the Titan head
      if (sh.full === 'follow') view.cx += (nearestPizzaX() - view.cx) * (1 - Math.exp(-dtMs / 260));
      // (between the head and the pizza it eats: the head stands no nearer the edge than 560 px, its pizza may)
      else if (sh.full === 'head' && headCX !== null) view.cx = (headCX + nearestTo(headCX)) / 2;
      else if (typeof sh.full === 'number') view.cx = g().core.pizzas[sh.full]?.x ?? W / 2;
      out = comp(vt, vcaps, vpills, view);
    }
    if ((frame - f0) % every !== 0) continue;
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.92));
    if (blob) {
      const p = fetch(`/__file?name=${opts.prefix}${String(frame).padStart(5, '0')}.jpg`, { method: 'POST', body: blob });
      inflight.add(p);
      void p.finally(() => inflight.delete(p));
      if (inflight.size > 12) await Promise.race(inflight);
    }
  }
  await Promise.all(inflight);
  recording = false;
  await fetch(`/__file?name=${opts.prefix}audio.json`, { method: 'POST', body: JSON.stringify({ fps: FPS, duration: T.out, from: first.t, sfx: sfxLog, loops, music }) });
  // back to the real (prototype) methods, the player's peels and the normal loop
  for (const k of Object.keys(orig)) delete A[k];
  FootView.prototype.flash = footFlash;
  Math.random = random;
  Date.now = realNow;
  save.peel = savedPeel;
  save.peels = savedPeels;
  if (opts.vertical) supersample(1);
  if (game.scene.isPaused('Game')) game.scene.resume('Game');
  game.scene.remove('TrailerOverlay');
  game.loop.start(game.loop.callback);
  return { frames: total - f0, sfx: sfxLog.length, ms: Math.round(performance.now() - started) };
}
