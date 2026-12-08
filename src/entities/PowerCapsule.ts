import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';
import { glow } from '@/ui/Fx';
import type { PowerKind } from '@/types';

export const POWER_LOOK: Record<PowerKind, { tint: number; letter: string; name: string }> = {
  shield: { tint: 0x7ef2ff, letter: 'S', name: 'SHIELD' },
  titan: { tint: 0xff3a3a, letter: 'T', name: 'TITAN' },
  overclock: { tint: 0xffb347, letter: 'O', name: 'OVERCLOCK' },
  magnet: { tint: 0xd946ef, letter: 'M', name: 'MAGNET' },
};

export function isPowerKind(value: unknown): value is PowerKind {
  return value === 'shield' || value === 'overclock' || value === 'magnet' || value === 'titan';
}

/** A Power Capsule: shield (blocks one hit), overclock (8 s), magnet (10 s). */
export class PowerCapsule extends Phaser.Physics.Arcade.Image implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  readonly kind: PowerKind;
  private label: Phaser.GameObjects.Text;
  private taken = false;

  constructor(scene: GameScene, x: number, y: number, kind: PowerKind) {
    super(scene, x, y, TEX.capsule);
    this.kind = kind;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.setTint(POWER_LOOK[kind].tint).setDepth(DEPTH.items);
    glow(this, POWER_LOOK[kind].tint, kind === 'titan' ? 6 : 3);
    this.label = scene.add
      .text(x, y - 1, POWER_LOOK[kind].letter, {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#0b1220',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.items + 1);
    scene.tweens.add({
      targets: [this, this.label],
      y: y - 5,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.once('destroy', () => this.label.destroy());
  }

  onPlayer(_player: Ball, _time: number): void {
    if (this.taken) return;
    this.taken = true;
    this.body.enable = false;
    (this.scene as GameScene).givePower(this.kind, this.x, this.y);
    this.destroy();
  }
}
