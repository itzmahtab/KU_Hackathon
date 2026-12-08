/**
 * Bit gets stronger level by level.
 *
 * A level grants its upgrade (the `"upgrade"` field in its JSON) once the
 * level **after** it is unlocked, and the only way to unlock that level is to
 * clear this one. So upgrades need no save data of their own, and the judges'
 * `U` shortcut on Level Select (`SaveManager.unlockAll`) grants every upgrade
 * without any change to it.
 *
 * Pure functions only: no Phaser, so this is unit-tested in Node.
 */

export type UpgradeId = 'charge' | 'size' | 'double' | 'slam' | 'dash' | 'armour';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  /** How to use it, shown on the "UPGRADE UNLOCKED" card. */
  how: string;
}

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  charge: {
    id: 'charge',
    name: 'Charged Bounce',
    how: 'Hold ↓ on the ground, then jump: a much higher bounce',
  },
  size: { id: 'size', name: 'Shift Size', how: 'Press C to switch small ↔ normal' },
  double: { id: 'double', name: 'Double Bounce', how: 'Jump again in mid-air' },
  slam: { id: 'slam', name: 'Ground Slam', how: 'Press ↓ in mid-air: breaks cracked blocks' },
  dash: { id: 'dash', name: 'Dash', how: 'Press X or Shift for a quick burst' },
  armour: { id: 'armour', name: 'Armour', how: '+1 max heart (4 in total)' },
};

export function isUpgradeId(value: unknown): value is UpgradeId {
  return typeof value === 'string' && value in UPGRADES;
}

interface LevelLike {
  id: string;
  upgrade?: string;
}

/**
 * Upgrades earned, given the levels in play order and the unlocked ids.
 * A level's upgrade counts when the next level in order is unlocked.
 */
export function upgradesFor(levels: LevelLike[], unlocked: Iterable<string>): Set<UpgradeId> {
  const open = new Set(unlocked);
  const owned = new Set<UpgradeId>();
  levels.forEach((level, index) => {
    const next = levels[index + 1];
    if (next && open.has(next.id) && isUpgradeId(level.upgrade)) owned.add(level.upgrade);
  });
  return owned;
}

/** Max hearts: 3, or 4 with Armour. */
export function maxLivesFor(owned: Set<UpgradeId>): number {
  return owned.has('armour') ? 4 : 3;
}
