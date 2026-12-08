import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
  },

  /* ---- Decodify: Corrupted Signal ------------------------------------ */

  /** World 1: an old green handheld screen. */
  lcd: {
    sky: 0xc5d79a,
    hillFar: 0x9cb86a,
    hillNear: 0x6f9447,
    cloud: 0x4c6e2f,
    accent: 0x2e4a1e,
    retro: { tile: 0x4f7a34, oneway: 0x86a85a, digits: 0x6f9447 },
  },
  /** World 2: an amber terminal. */
  amber: {
    sky: 0x1d1208,
    hillFar: 0x3a240c,
    hillNear: 0x5c3a12,
    cloud: 0xffb347,
    accent: 0xffb000,
    retro: { tile: 0xc27a1c, oneway: 0xffc266, digits: 0x8a5a1a },
  },
  /** The boss arena: red alert. */
  alert: {
    sky: 0x14040a,
    hillFar: 0x2e0a14,
    hillNear: 0x4a0f1e,
    cloud: 0xff3a5c,
    accent: 0xff3a5c,
    retro: { tile: 0xa8243c, oneway: 0xff6b81, digits: 0x6a1426 },
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
