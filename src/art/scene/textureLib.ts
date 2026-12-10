// Written by scripts/textures/run.mjs build: don't edit. The painters' textures in public/art/textures/ (credits:
// public/art/CREDITS.md): each one's maps (d: detail, h: height, c: colour) and a hash of their bytes (a changed
// texture changes this file, which the prebuild's card units depend on, so they're repainted).

export const TEXTURE_LIB = {
  skin: { maps: ["d","h"], v: '81ee924953' },
  neoprene: { maps: ["d","h"], v: '02b46936c7' },
  leather: { maps: ["d","h"], v: 'ea47f7a403' },
  velvet: { maps: ["d","h"], v: 'f23c7b335b' },
  wool: { maps: ["d","h"], v: 'a24781b087' },
  paper: { maps: ["d","h","c"], v: 'cbd7bac682' },
  wood: { maps: ["d","h","c"], v: '00ad85d178' },
  stone: { maps: ["d","h"], v: '80c22413f0' },
  brushed: { maps: ["d","h"], v: '2741143ee5' },
  worn: { maps: ["d","h"], v: 'aec6bc276f' },
  lava: { maps: ["d","h","c"], v: 'f6ae71a917' },
  caustics: { maps: ["d"], v: '6ca1e9ddc7' },
  smoke: { maps: ["d"], v: '86a0fff21a' },
} as const;

export type TextureName = keyof typeof TEXTURE_LIB;
