import { beforeEach, describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';

describe('GameState attempts (bug B1: no coin farming)', () => {
  beforeEach(() => gameState.startRun('1-1'));

  it('rolls coins and score back when the level is retried', () => {
    gameState.addCoin();
    gameState.addCoin();
    gameState.addScore(100);
    expect(gameState.coins).toBe(2);

    gameState.retryLevel();
    expect(gameState.coins).toBe(0);
    expect(gameState.score).toBe(0);
    expect(gameState.levelCoins).toBe(0);
  });

  it('keeps what was earned in earlier levels', () => {
    gameState.addCoin();
    gameState.startLevel('1-2');
    gameState.addCoin();
    gameState.addScore(100);

    gameState.retryLevel();
    expect(gameState.coins).toBe(1);
    expect(gameState.score).toBe(10);
  });

  it('keeps lives lost across a retry', () => {
    gameState.loseLife();
    gameState.retryLevel();
    expect(gameState.lives).toBe(2);
  });

  it('counts deaths per level', () => {
    gameState.addDeath();
    gameState.addDeath();
    expect(gameState.deaths).toBe(2);
    gameState.startLevel('1-2');
    expect(gameState.deaths).toBe(0);
  });
});
