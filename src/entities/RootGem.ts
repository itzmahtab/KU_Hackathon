import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import { campaignLevels } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/systems/Sfx';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';
import { glow } from '@/ui/Fx';

/**
 * A hidden Root Gem: one per level, saved the moment you grab it.
 * 3 gems: +1 heart in the boss fight. 5: an ORACLE boss tip. 7: golden Bit
 * and the true ending. A gem you already own shows as a faint outline.
 */
export class RootGem extends Phaser.Physics.Arcade.Image implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  private owned: boolean;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.gem);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.setDepth(DEPTH.items);
    this.owned = save.hasGem(gameState.currentLevelId);
    if (this.owned) this.setAlpha(0.3);
    else glow(this, 0x7ef2ff, 4);

    scene.tweens.add({
      targets: this,
      y: y - 6,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({ targets: this, scaleX: 0.6, duration: 700, yoyo: true, repeat: -1 });
  }

  onPlayer(_player: Ball, _time: number): void {
    if (this.owned) return;
    this.owned = true;
    this.body.enable = false;
    const levelId = gameState.currentLevelId;
    save.markGem(levelId);
    const total = save.gemCount(campaignLevels().map((level) => level.id));
    sfx.play('gem');
    const scene = this.scene as GameScene;
    scene.burstAt(this.x, this.y, 0x7ef2ff, 16);
    scene.cameras.main.flash(120, 126, 242, 255);
    gameState.addScore(500);
    bus.emit('gem:found', { levelId, total });
    bus.emit('toast', { text: `◆ ROOT GEM FOUND  (${total}/7)` });
    scene.tweens.killTweensOf(this);
    scene.tweens.add({
      targets: this,
      y: this.y - 40,
      alpha: 0,
      scale: 2,
      duration: 500,
      onComplete: () => this.destroy(),
    });
  }
}
