import { describe, expect, it } from 'vitest';
import { chainBonus, decodeWord, deathsNear, formatTime, rankFor } from '@/systems/Progress';
import { bossPhase } from '@/entities/boss/phase';

describe('Progress rules', () => {
  it('decodes the word one ring at a time', () => {
    expect(decodeWord('boot', [])).toBe('_ _ _ _');
    expect(decodeWord('BOOT', [0, 3])).toBe('B _ _ T');
    expect(decodeWord('BOOT', [0, 1, 2, 3])).toBe('B O O T');
  });

  it('formats time as m:ss.t', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(61_250)).toBe('1:01.2');
  });

  it('ranks by time and deaths', () => {
    expect(rankFor(50_000, 0, 60)).toBe('S');
    expect(rankFor(70_000, 0, 60)).toBe('A');
    expect(rankFor(80_000, 1, 60)).toBe('A');
    expect(rankFor(200_000, 2, 60)).toBe('B');
    expect(rankFor(10_000, 4, 60)).toBe('C');
  });

  it('rewards longer Bounce Chains more', () => {
    expect([1, 2, 3, 4].map(chainBonus)).toEqual([0, 100, 300, 600]);
  });

  it('counts deaths near a spot for adaptive hints', () => {
    expect(deathsNear([100, 150, 900, 200], 160)).toBe(3);
  });

  it('splits the boss fight into three phases', () => {
    expect([9, 7, 6, 4, 3, 1].map((hp) => bossPhase(hp, 9))).toEqual([1, 1, 2, 2, 3, 3]);
  });
});
