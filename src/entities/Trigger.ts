import type { Ball } from '@/entities/Ball';

/**
 * Anything that reacts when Bit touches it: rings, checkpoints, pads,
 * streams, gems, power-ups, boss attacks.
 *
 * Trigger objects join `scene.groups.triggers`; GameScene overlaps that one
 * group with the player and calls `onPlayer`. A new kind of trigger needs no
 * change to GameScene.
 */
export interface Trigger {
  onPlayer(player: Ball, time: number): void;
}

/** Add a body-carrying object to the triggers group with sane defaults. */
export function joinTriggers(
  object: Phaser.GameObjects.GameObject & { body: Phaser.Physics.Arcade.Body | null },
  group: Phaser.Physics.Arcade.Group,
): void {
  // Join the group *before* configuring the body: a group applies its own
  // defaults when a body is added.
  group.add(object);
  const body = object.body;
  if (!body) return;
  body.setAllowGravity(false);
  body.setImmovable(true);
}
