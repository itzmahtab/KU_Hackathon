import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';
  /** Deaths in the current level (reset when a new level starts). */
  deaths = 0;

  /**
   * Coins and score when the current attempt began. A death or a restart
   * rolls back to this, so coins that respawn cannot be farmed by dying
   * (starter bug B1).
   */
  private attemptStart = { coins: 0, score: 0 };

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.deaths = 0;
    this.attemptStart = { coins: this.coins, score: this.score };
  }

  /**
   * Start another attempt at the same level (after a death or a restart).
   * Lives are kept; coins and score from the failed attempt are rolled back.
   */
  retryLevel(): void {
    this.coins = this.attemptStart.coins;
    this.score = this.attemptStart.score;
    this.levelCoins = 0;
    bus.emit('coins:changed', { coins: this.coins });
    bus.emit('score:changed', { score: this.score });
  }

  /** Count a death in the current level. */
  addDeath(): void {
    this.deaths += 1;
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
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

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.deaths = 0;
    this.currentLevelId = '';
    this.attemptStart = { coins: 0, score: 0 };
  }
}

export const gameState = new GameState();
