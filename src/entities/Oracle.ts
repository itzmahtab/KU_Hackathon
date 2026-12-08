import { TEX } from '@/core/textures';
import { Npc } from '@/entities/Npc';
import { oracleLines } from '@/ai/oracle';
import { currentUpgrades, upgradeNames } from '@/systems/Abilities';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * ORACLE, the AI terminal. Starts with the hand-written `lines` from level
 * JSON (the offline fallback), and swaps in AI lines if they arrive while the
 * level is still running.
 */
export class Oracle extends Npc {
  constructor(scene: GameScene, x: number, y: number, name: string, lines: string[]) {
    super(scene, x, y - 4, { name, lines, texture: TEX.oracle });
    const def = scene.levelDef;
    void oracleLines(
      {
        levelId: def.id,
        levelName: def.name,
        deaths: gameState.deaths,
        seconds: Math.round(gameState.levelTimeMs / 1000),
        wordLength: def.code?.length ?? 0,
        upgrades: upgradeNames(currentUpgrades()),
      },
      lines,
    ).then((next) => {
      // The level may have ended while we waited.
      if (this.active && scene.scene.isActive()) this.setLines(next);
    });
  }
}
