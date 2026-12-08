import { describe, expect, it } from 'vitest';
import { WORLDS, allLevels } from '@/levels/worlds';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';
import { maxLivesFor, upgradesFor, UPGRADES } from '@/systems/Upgrades';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const LEVELS = [{ id: 'a', upgrade: 'charge' }, { id: 'b', upgrade: 'size' }, { id: 'c' }];

describe('Upgrades', () => {
  it('starts with nothing', () => {
    expect(upgradesFor(LEVELS, ['a']).size).toBe(0);
  });

  it('grants a level’s upgrade once the next level is unlocked', () => {
    expect([...upgradesFor(LEVELS, ['a', 'b'])]).toEqual(['charge']);
    expect([...upgradesFor(LEVELS, ['a', 'b', 'c'])]).toEqual(['charge', 'size']);
  });

  it('ignores unknown upgrade ids', () => {
    expect(upgradesFor([{ id: 'x', upgrade: 'fly' }, { id: 'y' }], ['x', 'y']).size).toBe(0);
  });

  it('Armour adds a fourth heart', () => {
    expect(maxLivesFor(new Set())).toBe(3);
    expect(maxLivesFor(new Set(['armour']))).toBe(4);
  });

  it('the U judge shortcut (unlockAll) grants every upgrade in the real game', () => {
    const save = new SaveManager(memoryStorage());
    save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
    const owned = upgradesFor(allLevels(), save.unlockedIds());
    expect([...owned].sort()).toEqual(Object.keys(UPGRADES).sort());
  });

  it('every real level grants a different upgrade, in order', () => {
    const granted = allLevels()
      .map((level) => level.upgrade)
      .filter(Boolean);
    expect(granted).toEqual(['charge', 'size', 'double', 'slam', 'dash', 'armour']);
  });
});
