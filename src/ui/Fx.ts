import Phaser from 'phaser';

/**
 * WebGL-only lighting effects (glow, vignette). Every helper is a safe no-op
 * on the Canvas renderer or if FX are unavailable, so the game never depends
 * on them.
 */

type FxTarget = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;

export function webgl(scene: Phaser.Scene): boolean {
  return scene.game.renderer.type === Phaser.WEBGL;
}

/** A soft outer glow around a sprite. */
export function glow(target: FxTarget, color: number, strength = 4): void {
  if (!webgl(target.scene)) return;
  try {
    target.preFX?.setPadding(Math.ceil(strength * 3));
    target.preFX?.addGlow(color, strength, 0, false, 0.1, 12);
  } catch {
    // Effects are decoration only.
  }
}

/** A dark vignette on the camera, so the middle of the screen pops. */
export function vignette(scene: Phaser.Scene, strength = 0.3): void {
  if (!webgl(scene)) return;
  try {
    scene.cameras.main.postFX.addVignette(0.5, 0.5, 0.9, strength);
  } catch {
    // Effects are decoration only.
  }
}
