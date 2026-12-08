import { bus } from '@/core/EventBus';

/** Failed tries before ORACLE reveals the assist cheat code. */
export const CHEAT_AFTER = 5;
/** The cheat code. Only letters that are not game keys. */
export const CHEAT_CODE = 'BYTE';

/** What a checkpoint remembers, so a death sends you back to it. */
export interface CheckpointState {
  levelId: string;
  /** Respawn position, in pixels. */
  x: number;
  y: number;
  coins: number;
  score: number;
  /** Coins (by tile key "x,y") and rings (by index) already collected. */
  coinKeys: string[];
  rings: number[];
  /** Boss health when the checkpoint was reached (boss level only). */
  bossHp?: number;
}

/**
 * Run state that must survive a scene restart: lives, coins, score, the
 * current attempt and checkpoint.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  maxLives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  currentLevelId = '';
  /** Deaths in the current level (reset when a new level starts). */
  deaths = 0;
  /** Time spent in the current level across all attempts, ms. */
  levelTimeMs = 0;
  /** X positions of recent deaths in this level, for adaptive hints. */
  deathSpots: number[] = [];

  /** Ring indices collected in the current attempt. */
  rings = new Set<number>();
  /** Coins (tile key "x,y") collected in the current attempt. */
  coinKeys = new Set<string>();
  checkpoint?: CheckpointState;
  /**
   * Failed tries per level (deaths), kept across game overs for the whole
   * session. After CHEAT_AFTER failures ORACLE reveals the assist cheat code.
   */
  failures: Record<string, number> = {};
  /** Levels where the assist cheat is on. Cleared when the level is beaten. */
  assisted = new Set<string>();

  /** Coins and score when the level was entered. */
  private levelStart = { coins: 0, score: 0 };

  /** Coins collected in the current level (saved as the level best). */
  get levelCoins(): number {
    return this.coins - this.levelStart.coins;
  }

  startRun(levelId: string, maxLives = 3): void {
    this.maxLives = maxLives;
    this.lives = maxLives;
    this.coins = 0;
    this.score = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    this.currentLevelId = levelId;
    this.deaths = 0;
    this.levelTimeMs = 0;
    this.deathSpots = [];
    this.rings = new Set();
    this.coinKeys = new Set();
    this.checkpoint = undefined;
    this.levelStart = { coins: this.coins, score: this.score };
  }

  /**
   * Start another attempt at the same level (after a death or a restart).
   * Lives are kept. Coins, score and rings roll back to the last checkpoint,
   * or to the level start, so respawning coins cannot be farmed by dying
   * (starter bug B1).
   */
  retryLevel(): void {
    const from = this.checkpoint ?? this.levelStart;
    this.coins = from.coins;
    this.score = from.score;
    this.rings = new Set(this.checkpoint?.rings ?? []);
    this.coinKeys = new Set(this.checkpoint?.coinKeys ?? []);
    bus.emit('coins:changed', { coins: this.coins });
    bus.emit('score:changed', { score: this.score });
  }

  /** Remember a checkpoint: where to respawn and what was collected so far. */
  reachCheckpoint(x: number, y: number, bossHp?: number): void {
    this.checkpoint = {
      levelId: this.currentLevelId,
      x,
      y,
      coins: this.coins,
      score: this.score,
      coinKeys: [...this.coinKeys],
      rings: [...this.rings],
      bossHp,
    };
  }

  /** Forget the checkpoint (a full restart of the level). */
  clearCheckpoint(): void {
    this.checkpoint = undefined;
  }

  addCoin(key?: string): void {
    this.coins += 1;
    if (key) this.coinKeys.add(key);
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  /** Add a heart, up to `cap`. */
  gainLife(cap = this.maxLives + 1): void {
    this.lives = Math.min(cap, this.lives + 1);
    bus.emit('lives:changed', { lives: this.lives });
  }

  /** Has this level been failed often enough to reveal the cheat code? */
  cheatUnlocked(levelId = this.currentLevelId): boolean {
    return (this.failures[levelId] ?? 0) >= CHEAT_AFTER;
  }

  /** The level was beaten: forget its failures and assist. */
  levelBeaten(levelId: string): void {
    delete this.failures[levelId];
    this.assisted.delete(levelId);
  }

  /** Count a death in the current level, and where it happened. */
  addDeath(x?: number): void {
    this.deaths += 1;
    this.failures[this.currentLevelId] = (this.failures[this.currentLevelId] ?? 0) + 1;
    if (x !== undefined) this.deathSpots = [...this.deathSpots, x].slice(-8);
  }

  reset(): void {
    this.lives = 3;
    this.maxLives = 3;
    this.coins = 0;
    this.score = 0;
    this.startLevel('');
  }
}

export const gameState = new GameState();
