import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import { BIT_FRAME_SIZE, TEX } from '@/core/textures';
import { Player } from '@/entities/Player';
import { input } from '@/systems/InputManager';
import { sfx } from '@/systems/Sfx';
import type { UpgradeId } from '@/systems/Upgrades';
import { approach } from '@/utils/math';
import { glow } from '@/ui/Fx';
import type { PlayerSpec } from '@/content/player';
import type { GameScene } from '@/scenes/GameScene';
import type { BallSize, PowerKind } from '@/types';

/** Sprite scale for each size. The body is 56 px of the 64 px frame. */
export const SIZE_SCALE: Record<BallSize, number> = { small: 0.4, normal: 0.6, big: 0.95 };
const BODY = 56;
const BODY_OFFSET = (BIT_FRAME_SIZE - BODY) / 2;

/** How long each timed power-up lasts, ms. */
export const POWER_MS: Record<PowerKind, number> = {
  shield: 0,
  overclock: 8000,
  magnet: 10000,
  titan: 9000,
};

/**
 * Bit: the data ball. A `Player` subclass, so the starter's controller (coyote
 * time, jump buffer, variable jump, tuning panel) still drives it.
 *
 * What Bit adds:
 *  - rolling with momentum, a landing rebound and squash-and-stretch
 *  - three sizes (small fits 1-tile gaps, big floats in data streams)
 *  - abilities unlocked level by level: charged bounce, shift size, double
 *    bounce, ground slam, dash (see src/systems/Upgrades.ts)
 *  - temporary power-ups: shield, overclock, magnet
 *
 * The physics sprite is invisible; `skin` draws the rolling ball so visual
 * squash never changes the collision box.
 */
export class Ball extends Player {
  size: BallSize = 'normal';
  readonly upgrades: Set<UpgradeId>;
  /** All 7 Root Gems found: Bit turns gold. */
  golden = false;

  shield = false;
  overclockUntil = 0;
  /** TITAN (boss arena only): giant, unhurtable, huge jumps, massive boss damage. */
  titanUntil = 0;
  private titanOn = false;
  magnetUntil = 0;

  private skin: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Graphics;
  private trail: Phaser.GameObjects.Particles.ParticleEmitter;
  private roll = 0;
  private wasOnGround = false;
  private lastVy = 0;
  private airJumps = 0;
  private charge = 0;
  private chargeKeptUntil = 0;
  private slamming = false;
  private dashUntil = 0;
  private dashReadyAt = 0;
  private dashDir = 1;
  private streamUntil = 0;
  private squashUntil = 0;
  private hurtUntil = 0;
  /** Size asked for by a pad during the physics step; applied in update(). */
  private pendingSize?: BallSize;

  constructor(scene: GameScene, x: number, y: number, spec: PlayerSpec, upgrades: Set<UpgradeId>) {
    super(scene, x, y, spec);
    this.upgrades = upgrades;
    this.anims.stop();
    this.setVisible(false);
    this.body.setSize(BODY, BODY);
    this.body.setOffset(BODY_OFFSET, BODY_OFFSET);
    this.setScale(SIZE_SCALE.normal);

    this.glow = scene.add.graphics().setDepth(DEPTH.player - 1);
    this.skin = scene.add.image(x, y, TEX.bit, 0).setDepth(DEPTH.player);
    glow(this.skin, 0x3fd9ff, 3);

    // A trail of data bits behind Bit when it moves fast.
    this.trail = scene.add.particles(0, 0, TEX.particle, {
      follow: this.skin,
      frequency: 28,
      lifespan: 320,
      speed: { min: 5, max: 30 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: [0x7ef2ff, 0x3fd9ff, 0xffffff],
      emitting: false,
    });
    this.trail.setDepth(DEPTH.player - 2);

    this.once('destroy', () => {
      this.skin.destroy();
      this.glow.destroy();
      this.trail.destroy();
    });
  }

  private get gameScene(): GameScene {
    return this.scene as GameScene;
  }

  has(id: UpgradeId): boolean {
    return this.upgrades.has(id);
  }

  isSlamming(): boolean {
    return this.slamming;
  }

  isDashing(time: number): boolean {
    return time < this.dashUntil;
  }

  /** Called every frame by a data stream the ball overlaps. */
  enterStream(time: number): void {
    this.streamUntil = time + 60;
    if (this.slamming) this.slamming = false;
  }

  /**
   * Ask for a size change from inside a physics callback (a pad). Changing
   * the body mid-step would push Bit into the floor, so it waits for update().
   */
  requestSize(size: BallSize): void {
    if (size !== this.size) this.pendingSize = size;
  }

  /**
   * Change size. Growing needs room above; returns false if there is none.
   * The bottom of the ball stays where it is.
   */
  applySize(size: BallSize): boolean {
    if (size === this.size) return true;
    const grow = BODY * (SIZE_SCALE[size] - SIZE_SCALE[this.size]);
    if (grow > 0 && !this.hasRoomToGrow(grow)) return false;
    this.setScale(SIZE_SCALE[size]);
    this.y -= grow / 2;
    this.size = size;
    sfx.play(grow > 0 ? 'grow' : 'shrink');
    bus.emit('player:size', { size });
    return true;
  }

  /** Start a power-up. Shield lasts until the next hit. */
  applyPower(kind: PowerKind, time: number): void {
    if (kind === 'shield') this.shield = true;
    if (kind === 'overclock') this.overclockUntil = time + POWER_MS.overclock;
    if (kind === 'magnet') this.magnetUntil = time + POWER_MS.magnet;
    if (kind === 'titan') {
      this.titanUntil = time + POWER_MS.titan;
      this.titanOn = true;
      this.requestSize('big');
    }
  }

  /** Spend the shield instead of taking a hit. */
  consumeShield(time: number): boolean {
    if (!this.shield) return false;
    this.shield = false;
    this.invulnUntil = time + 700;
    bus.emit('powerup:ended', { kind: 'shield' });
    return true;
  }

  isTitan(time: number): boolean {
    return time < this.titanUntil;
  }

  override isInvulnerable(time: number): boolean {
    if (this.isTitan(time)) return true;
    return super.isInvulnerable(time) || this.isDashing(time);
  }

  override hurt(fromX: number, time: number): boolean {
    const hit = super.hurt(fromX, time);
    if (hit) {
      this.hurtUntil = time + 350;
      this.slamming = false;
    }
    return hit;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const body = this.body;
    const dt = Math.min(delta, 40) / 1000;
    this.unstick();
    if (this.titanOn && !this.isTitan(time)) {
      // TITAN wore off: shrink back.
      this.titanOn = false;
      this.requestSize('normal');
    }
    if (this.pendingSize) {
      const next = this.pendingSize;
      this.pendingSize = undefined;
      if (this.applySize(next)) this.gameScene.burstAt(this.x, this.y, 0x7ef2d0, 8);
    }
    const onGround = body.blocked.down || body.touching.down;
    const dashing = this.isDashing(time);
    const inStream = time < this.streamUntil;
    const overclock = time < this.overclockUntil;
    const speedMul =
      (overclock ? 1.3 : 1) * (this.size === 'big' ? 0.85 : this.size === 'small' ? 1.1 : 1);
    // TITAN jumps huge despite its size, so it can reach the hovering boss.
    const jumpMul = this.isTitan(time)
      ? 1.5
      : (overclock ? 1.12 : 1) * (this.size === 'big' ? 0.88 : this.size === 'small' ? 1.04 : 1);

    // --- landing ------------------------------------------------------------
    if (onGround && !this.wasOnGround) this.onLand(this.lastVy, time, inStream);
    if (onGround) this.airJumps = this.has('double') ? 1 : 0;
    this.wasOnGround = onGround;

    // Only falling is capped by maxFall, so a charged bounce can rise faster.
    body.setMaxVelocity(dashing ? 900 : TUNING.maxRun * 2.2 * speedMul, 1500);
    if (!this.slamming && body.velocity.y > TUNING.maxFall) body.setVelocityY(TUNING.maxFall);

    // --- coyote time + jump buffer (same as the starter) --------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- ↓: drop through, charge, or slam ------------------------------------
    const downPressed = input.consumeDown();
    if (onGround && input.down) {
      if (this.onOneWay()) this.dropUntil = time + 220;
      else if (this.has('charge')) {
        if (this.charge === 0) sfx.play('charge');
        this.charge = Math.min(this.charge + delta, 700);
        this.chargeKeptUntil = time + 220;
      }
    } else if (time > this.chargeKeptUntil) {
      this.charge = 0;
    }
    if (!onGround && downPressed && this.has('slam') && !this.slamming && !dashing && !inStream) {
      this.startSlam();
    }

    // --- dash ------------------------------------------------------------------
    if (input.consumeDash() && this.has('dash') && time >= this.dashReadyAt) {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      this.dashDir = dir !== 0 ? dir : this.facing;
      this.dashUntil = time + 170;
      this.dashReadyAt = time + 750;
      this.slamming = false;
      sfx.play('dash');
      this.gameScene.dashTrail(this);
    }

    // --- shift size (C) --------------------------------------------------------
    if (input.consumeSize() && this.has('size')) {
      if (!this.applySize(this.size === 'normal' ? 'small' : 'normal')) sfx.play('hurt');
    }

    // --- gravity, dash and streams --------------------------------------------
    body.setAllowGravity(!this.isDashing(time) && !inStream);
    if (this.isDashing(time)) {
      body.setVelocity(this.dashDir * 680, 0);
    } else if (inStream) {
      const target = this.size === 'big' ? -280 : this.size === 'small' ? 380 : 60;
      body.setVelocityY(approach(body.velocity.y, target, 1600 * dt));
    }

    // --- rolling -----------------------------------------------------------------
    if (!this.isDashing(time)) {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const target = this.slamming ? 0 : dir * TUNING.maxRun * speedMul;
      // A ball keeps rolling: less ground friction than the starter hero.
      const accel = onGround
        ? dir !== 0
          ? TUNING.runAccel
          : TUNING.runDecel * 0.45
        : TUNING.airAccel;
      body.setVelocityX(approach(body.velocity.x, target, accel * dt));
      if (dir !== 0) this.facing = dir;
    }

    // --- jump ------------------------------------------------------------------
    if (this.buffer > 0 && !this.isDashing(time)) {
      if (this.coyote > 0) {
        const charged = this.charge >= 350;
        body.setVelocityY(-TUNING.jumpVelocity * jumpMul * (charged ? 1.6 : 1));
        sfx.play(charged ? 'spring' : 'jump');
        if (charged) this.gameScene.burstAt(this.x, this.y + 10, 0x7ef2ff, 10);
        this.buffer = 0;
        this.coyote = 0;
        this.charge = 0;
        this.jumpCutDone = charged;
        this.squashUntil = time + 90;
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Release early => shorter hop (not inside a stream).
    if (!input.jumpHeld && !this.jumpCutDone && body.velocity.y < 0 && !inStream) {
      body.setVelocityY(body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- look ---------------------------------------------------------------------
    this.roll += (body.velocity.x * dt) / (28 * SIZE_SCALE[this.size]);
    this.lastVy = body.velocity.y;
    this.setFrame(time < this.hurtUntil ? 2 : this.charge >= 350 ? 1 : 0);
    this.setAlpha(
      this.isInvulnerable(time) && !this.isDashing(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1,
    );
  }

  /**
   * Springs always launch at full power. The starter treated a spring like a
   * jump, so not holding jump cut it by more than half, and the 1-1 secret
   * spring could not reach its gem.
   */
  override springBounce(): void {
    super.springBounce();
    this.jumpCutDone = true;
    this.slamming = false;
    this.squashUntil = this.scene.time.now + 110;
  }

  /** One extra jump in mid-air once Double Bounce is unlocked. */
  protected override tryAirJump(): boolean {
    if (this.airJumps <= 0 || this.slamming) return false;
    this.airJumps -= 1;
    const overclock = this.scene.time.now < this.overclockUntil;
    this.body.setVelocityY(-TUNING.jumpVelocity * 0.92 * (overclock ? 1.12 : 1));
    sfx.play('bounce');
    this.gameScene.burstAt(this.x, this.y + 12, 0x7ef2d0, 6);
    this.gameScene.chainBump();
    return true;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.drawSkin(time);
  }

  private startSlam(): void {
    this.slamming = true;
    this.body.setVelocity(0, 1150);
    this.jumpCutDone = true;
    sfx.play('dash');
  }

  private onLand(vy: number, time: number, inStream: boolean): void {
    this.gameScene.endChain();
    this.squashUntil = time + 110;
    if (this.slamming) {
      this.slamming = false;
      this.gameScene.onSlam(this);
      return;
    }
    if (vy > 300) this.gameScene.dust(this.x, this.body.bottom);
    // A small rebound makes Bit feel like a ball.
    if (vy > 520 && !input.down && !inStream) {
      this.body.setVelocityY(-vy * 0.3);
      sfx.play('bounce');
    }
  }

  private onOneWay(): boolean {
    const level = this.gameScene.level;
    const below = this.body.bottom + 2;
    return (
      level.kindAtWorld(this.body.left + 2, below) === 'oneway' ||
      level.kindAtWorld(this.body.right - 2, below) === 'oneway'
    );
  }

  /**
   * Safety net: if Bit's centre ever ends up inside a solid tile (a block
   * reappearing, a size change against a wall…), lift it to the first free
   * spot above so it can never be stuck in a wall.
   */
  private unstick(): void {
    const level = this.gameScene.level;
    if (!level.isSolidAt(this.x, this.y)) return;
    for (let step = 1; step <= 4; step++) {
      const y = this.y - step * 32;
      if (!level.isSolidAt(this.x, y) && !level.isSolidAt(this.x, y - this.body.height / 2)) {
        this.body.reset(this.x, y);
        return;
      }
    }
  }

  private hasRoomToGrow(grow: number): boolean {
    const level = this.gameScene.level;
    const top = this.body.top - grow;
    const half = grow / 2;
    for (let x = this.body.left - half; x <= this.body.right + half; x += 12) {
      for (let y = top; y < this.body.top; y += 12) {
        if (level.isSolidAt(x, y)) return false;
      }
    }
    return true;
  }

  private drawSkin(time: number): void {
    const scale = SIZE_SCALE[this.size];
    let sx = 1;
    let sy = 1;
    if (time < this.squashUntil) {
      sx = 1.18;
      sy = 0.82;
    } else if (this.charge > 0) {
      const k = Math.min(1, this.charge / 350);
      sx = 1 + 0.12 * k;
      sy = 1 - 0.14 * k;
    }

    const radius = 28 * scale;
    this.skin
      .setPosition(this.x, this.y + (1 - sy) * radius)
      .setScale(scale * sx, scale * sy)
      .setRotation(this.roll)
      .setFrame(this.frame.name)
      .setAlpha(this.alpha);
    if (this.isTitan(time)) {
      // Pulsing red-hot glow, flickering faster as it runs out.
      const left = this.titanUntil - time;
      const rate = left < 2000 ? 60 : 160;
      this.skin.setTint(Math.floor(time / rate) % 2 === 0 ? 0xff5a3a : 0xffb347);
    } else if (this.isTinted) this.skin.setTint(this.tintTopLeft);
    else if (this.golden) this.skin.setTint(0xffd166);
    else this.skin.clearTint();

    const speed = Math.hypot(this.body.velocity.x, this.body.velocity.y);
    this.trail.emitting = !this.dead && speed > 230;
    if (this.isTitan(time)) this.trail.setParticleTint(0xff5a3a);

    const g = this.glow;
    g.clear();
    if (this.dead) return;

    if (this.isTitan(time)) {
      g.lineStyle(4, 0xff3a3a, 0.45 + 0.3 * Math.sin(time / 70));
      g.strokeCircle(this.x, this.y, radius + 10);
      g.lineStyle(2, 0xffd166, 0.6);
      g.strokeCircle(this.x, this.y, radius + 16 + 3 * Math.sin(time / 90));
    }
    // One orbiting notch per upgrade: Bit visibly grows stronger.
    const count = this.upgrades.size;
    const overclock = time < this.overclockUntil;
    const color = overclock ? 0xffb347 : this.golden ? 0xffd166 : 0x7ef2ff;
    for (let i = 0; i < count; i++) {
      const a = time / 500 + (i * Math.PI * 2) / count;
      g.fillStyle(color, 0.9);
      g.fillCircle(this.x + Math.cos(a) * (radius + 7), this.y + Math.sin(a) * (radius + 7), 2.5);
    }
    if (this.shield) {
      g.lineStyle(2, 0x7ef2ff, 0.55 + 0.25 * Math.sin(time / 120));
      g.strokeCircle(this.x, this.y, radius + 12);
    }
    if (time < this.magnetUntil) {
      g.lineStyle(1, 0xd946ef, 0.35);
      g.strokeCircle(this.x, this.y, 70 + 8 * Math.sin(time / 150));
    }
  }
}
