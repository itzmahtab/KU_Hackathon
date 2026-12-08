/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The kinds of tile the level loader understands. */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
  /** The level's code word. Data Rings carry its letters; see docs/LEVEL_FORMAT.md. */
  code?: string;
  /** Fallback hints for the adaptive hint system (used when the AI is offline). */
  hints?: string[];
  /** Upgrade id this level grants when completed (see src/systems/Upgrades.ts). */
  upgrade?: string;
  /** Target time in seconds for an S rank. Defaults to 90. */
  par?: number;
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'lcd' | 'amber' | 'alert';

/** Theme colours + which tile textures to draw. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
  /**
   * Retro themes draw pixel-block tiles tinted with these colours and a
   * stepped, binary-rain backdrop instead of the soft meadow art.
   */
  retro?: {
    /** Tint for solid tiles. */
    tile: number;
    /** Tint for one-way platforms. */
    oneway: number;
    /** Colour of the floating binary digits. */
    digits: number;
  };
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'lives:changed': { lives: number };
  'score:changed': { score: number };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  toast: { text: string };
  'tuning:changed': { key: string; value: number };
  'sound:muted': { muted: boolean };
  'ring:collected': {
    index: number;
    letter: string;
    collected: number;
    total: number;
    word: string;
  };
  'gate:opened': Record<string, never>;
  'checkpoint:reached': { x: number; y: number };
  'player:died': { levelId: string; x: number; y: number; deaths: number };
  'player:size': { size: BallSize };
  'gem:found': { levelId: string; total: number };
  'powerup:started': { kind: PowerKind; ms: number };
  'powerup:ended': { kind: PowerKind };
  'boss:hp': { hp: number; max: number; phase: number };
  'boss:defeated': Record<string, never>;
  'oracle:status': { status: OracleStatus };
  'assist:on': { levelId: string };
}

export type BallSize = 'small' | 'normal' | 'big';
export type PowerKind = 'shield' | 'overclock' | 'magnet' | 'titan';
export type OracleStatus = 'checking' | 'online' | 'offline' | 'cached';

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  /** Coins collected in this level (not the whole run). */
  coins: number;
  /** Coins collected over the whole run. */
  totalCoins: number;
  score: number;
  lives: number;
  /** Deaths in this level. */
  deaths: number;
  /** Time spent in the level, ms (all attempts). */
  timeMs: number;
  /** Rank letter for a completed level. */
  rank?: string;
  /** Upgrade unlocked by this clear, if it is new. */
  newUpgrade?: string;
  /** Finished with the assist cheat on (no rank). */
  assisted?: boolean;
  /** Failed tries on this level so far (for the cheat-code hint). */
  failures?: number;
}
