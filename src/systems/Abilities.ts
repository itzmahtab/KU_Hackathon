import { campaignLevels } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { maxLivesFor, upgradesFor, UPGRADES, type UpgradeId } from '@/systems/Upgrades';

/** Upgrades Bit owns right now, from the save file. */
export function currentUpgrades(): Set<UpgradeId> {
  return upgradesFor(campaignLevels(), save.unlockedIds());
}

/** Max hearts right now (Armour adds one). */
export function currentMaxLives(): number {
  return maxLivesFor(currentUpgrades());
}

/** Names of owned upgrades, for the ORACLE prompt and the HUD. */
export function upgradeNames(owned: Set<UpgradeId>): string[] {
  return [...owned].map((id) => UPGRADES[id].name);
}

/** Every level id, in play order. */
export function allLevelIds(): string[] {
  return campaignLevels().map((level) => level.id);
}
