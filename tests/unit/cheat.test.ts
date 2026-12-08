import { beforeEach, describe, expect, it } from 'vitest';
import { CHEAT_AFTER, CHEAT_CODE, gameState } from '@/systems/GameState';

describe('assist cheat code', () => {
  beforeEach(() => {
    gameState.failures = {};
    gameState.assisted.clear();
    gameState.startRun('2-2');
  });

  it(`unlocks after ${CHEAT_AFTER} failed tries on the same level`, () => {
    for (let i = 0; i < CHEAT_AFTER - 1; i++) gameState.addDeath(100);
    expect(gameState.cheatUnlocked('2-2')).toBe(false);
    gameState.addDeath(100);
    expect(gameState.cheatUnlocked('2-2')).toBe(true);
  });

  it('counts tries across game overs (a new run of the same level)', () => {
    for (let i = 0; i < 3; i++) gameState.addDeath();
    gameState.startRun('2-2');
    for (let i = 0; i < 2; i++) gameState.addDeath();
    expect(gameState.cheatUnlocked('2-2')).toBe(true);
    expect(gameState.cheatUnlocked('2-3')).toBe(false);
  });

  it('forgets tries and assist once the level is beaten', () => {
    for (let i = 0; i < CHEAT_AFTER; i++) gameState.addDeath();
    gameState.assisted.add('2-2');
    gameState.levelBeaten('2-2');
    expect(gameState.cheatUnlocked('2-2')).toBe(false);
    expect(gameState.assisted.has('2-2')).toBe(false);
  });

  it('uses only letters that are not game keys', () => {
    const gameKeys = new Set([
      'W',
      'A',
      'S',
      'D',
      'Z',
      'X',
      'C',
      'R',
      'P',
      'Q',
      'M',
      'N',
      'L',
      'F',
      'U',
    ]);
    expect([...CHEAT_CODE].some((letter) => gameKeys.has(letter))).toBe(false);
  });
});
