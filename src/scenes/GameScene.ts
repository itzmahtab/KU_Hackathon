import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { oracleHint } from '@/ai/oracle';
import { createPlayer } from '@/content/player';
import { POWER_MS, type Ball } from '@/entities/Ball';
import { POWER_LOOK, PowerCapsule } from '@/entities/PowerCapsule';
import { Ring } from '@/entities/Ring';
import type { Coin } from '@/entities/Coin';
import type { CrackedBlock } from '@/entities/CrackedBlock';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Spring } from '@/entities/Spring';
import type { Trigger } from '@/entities/Trigger';
import type { Bomb } from '@/entities/boss/Bomb';
import type { Corruptor } from '@/entities/boss/Corruptor';
import { Drone } from '@/entities/enemies/Drone';
import { getLevel, nextLevel } from '@/levels/worlds';
import { allLevelIds, currentUpgrades, upgradeNames } from '@/systems/Abilities';
import { CHEAT_CODE, gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { chainBonus, decodeWord, deathsNear, rankFor } from '@/systems/Progress';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/systems/Sfx';
import { music, type TrackName } from '@/systems/Music';
import { isUpgradeId, UPGRADES, type UpgradeId } from '@/systems/Upgrades';
import { TuningPanel } from '@/ui/TuningPanel';
import { vignette } from '@/ui/Fx';
import type { LevelDef, PowerKind, RunResult, SpawnSpec } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  /** Rings, checkpoints, pads, streams, gems, power-ups, boss attacks. */
  triggers: Phaser.Physics.Arcade.Group;
  /** Boss bombs (they fall). */
  projectiles: Phaser.Physics.Arcade.Group;
  /** Cracked blocks: solid until slammed. */
  breakables: Phaser.Physics.Arcade.StaticGroup;
  /** Glitch blocks: solid, but blink out in the boss fight. */
  glitches: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
  /**
   * True when this is another attempt at the same level (death, R, or
   * Restart in the pause menu). Coins and score roll back to the start of
   * the attempt (or the last checkpoint) instead of carrying over.
   */
  retry?: boolean;
}

/** Gems needed for the extra heart in the boss fight. */
const GEMS_FOR_BOSS_HEART = 3;
/** Gems needed for ORACLE's boss tip. */
const GEMS_FOR_ORACLE_TIP = 5;

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, decode, finish).
 *
 * Systems live in `src/systems` so this file stays about *rules*, not
 * plumbing. Most new objects are `Trigger`s and need no code here.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Ball;
  levelDef!: LevelDef;
  boss?: Corruptor;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  private upgrades: Set<UpgradeId> = new Set();
  private code = '';
  private ringTotal = 0;
  private lockedToastAt = 0;
  /** Last spot Bit stood on solid ground (assist mode returns it here from a pit). */
  private lastSafe = { x: 0, y: 0 };
  /** Letters typed so far, to catch the cheat code. */
  private typed = '';
  private assistedClear = false;
  /** Bounce Chain: actions in one airtime (stomps, rings, air jumps, springs). */
  private chain = 0;
  private askedAt = -10_000;
  private hintIndex = 0;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.boss = undefined;
    this.platformPrev.clear();
    this.physics.world.resume();
    this.upgrades = currentUpgrades();
    this.code = (def.code ?? '').toUpperCase();
    this.ringTotal = (def.objects ?? []).filter((o) => o.type === 'ring').length;

    const fresh = !(data.retry && gameState.currentLevelId === def.id);
    if (fresh) gameState.startLevel(def.id);
    else gameState.retryLevel();
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    const tracks: Record<string, TrackName> = { lcd: 'valley', amber: 'network', alert: 'boss' };
    music.play(tracks[def.theme ?? ''] ?? 'valley');
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      triggers: this.physics.add.group({ allowGravity: false }),
      projectiles: this.physics.add.group(),
      breakables: this.physics.add.staticGroup(),
      glitches: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def, (spec) => this.shouldSpawn(spec));
    // A Corruptor registers itself as `this.boss` while the level builds.
    this.level.build();

    const cp = gameState.checkpoint;
    const spawn =
      cp && cp.levelId === def.id
        ? { x: cp.x, y: cp.y }
        : this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y, this.upgrades);
    const ids = allLevelIds();
    this.player.golden = save.gemCount(ids) >= ids.length && ids.length > 0;

    // Root Gem rewards in the boss fight: 3 gems = +1 heart, 5 = an ORACLE tip.
    const gems = save.gemCount(ids);
    if (fresh && this.boss && gems >= GEMS_FOR_BOSS_HEART) {
      gameState.gainLife(gameState.maxLives + 1);
      this.time.delayedCall(1200, () =>
        bus.emit('toast', { text: '◆ Root Gem bonus: +1 heart for this fight' }),
      );
    }
    if (fresh && this.boss && gems >= GEMS_FOR_ORACLE_TIP) {
      this.time.delayedCall(6500, () =>
        bus.emit('toast', {
          text: 'ORACLE (◆5): its core only opens after a crash. Slam it for double damage.',
        }),
      );
    }

    this.refreshGate(true);
    this.setupCamera();
    this.setupCollisions();
    vignette(this, this.boss ? 0.42 : 0.28);
    if ((this.boss as Corruptor | undefined)?.alive) this.bossWarning();
    this.scheduleGlitch(theme.accent);

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: fresh ? def.hint : undefined,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.lastSafe = { x: spawn.x, y: spawn.y };
    // Back at a phase 2/3 checkpoint: the TITAN capsule drops again.
    // (`this.boss` is set by the boss itself during level.build.)
    const boss = this.boss as Corruptor | undefined;
    if (!fresh && boss?.alive && boss.phase >= 2) {
      this.time.delayedCall(2500, () => this.dropTitan());
    }
    this.bindKeys();
    if (!fresh) this.maybeHint();
    if (gameState.assisted.has(def.id)) this.applyAssist(false);
    else if (gameState.cheatUnlocked(def.id)) this.revealCheat();

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.levelTimeMs += delta;
    const body = this.player.body;
    if (body.blocked.down && !this.player.dead)
      this.lastSafe = { x: this.player.x, y: this.player.y - 4 };
    this.player.update(time, delta);
    this.carryRiders();
    this.pullWithMagnet(time, delta);

    if (this.player.y > this.level.heightPx + 120) {
      if (this.isAssisted()) this.rescueFromPit();
      else this.killPlayer();
    }
  }

  /* ------------------------------------------------------------- setup */

  /** Skip what a checkpoint already collected, and a boss already beaten. */
  private shouldSpawn(spec: SpawnSpec): boolean {
    const key = `${spec.x},${spec.y}`;
    if (spec.type === 'coin' && gameState.coinKeys.has(key)) return false;
    if (spec.type === 'ring' && gameState.rings.has(Number(spec.index))) return false;
    if (spec.type === 'boss.corruptor' && gameState.checkpoint?.bossHp === 0) return false;
    return true;
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    const player = this.player;
    const groups = this.groups;

    this.physics.add.collider(player, this.level.solids);
    // Holding ↓/S on a one-way platform drops through it (starter bug B13).
    this.physics.add.collider(
      player,
      this.level.oneways,
      undefined,
      () => !player.isDropping(this.time.now),
    );
    this.physics.add.collider(player, groups.platforms);
    this.physics.add.collider(player, groups.glitches);
    this.physics.add.collider(player, groups.breakables, undefined, (_p, block) =>
      this.processBreakable(block as CrackedBlock),
    );

    for (const solid of [this.level.solids, this.level.oneways, groups.platforms]) {
      this.physics.add.collider(groups.enemies, solid);
    }
    this.physics.add.collider(groups.enemies, groups.breakables);
    this.physics.add.collider(groups.enemies, groups.glitches);
    this.physics.add.collider(groups.enemies, groups.enemies);

    for (const surface of [
      this.level.solids,
      this.level.oneways,
      groups.breakables,
      groups.glitches,
    ]) {
      this.physics.add.collider(groups.projectiles, surface, (bomb) => (bomb as Bomb).pop());
    }

    this.physics.add.overlap(player, groups.coins, (_p, object) => this.handleCoin(object as Coin));
    this.physics.add.overlap(player, groups.enemies, (_p, object) =>
      this.handleEnemy(object as Enemy),
    );
    this.physics.add.overlap(player, groups.hazards, () => {
      // Assist mode: spikes just bounce you off.
      if (this.isAssisted()) player.body.setVelocityY(-520);
      else this.killPlayer();
    });
    this.physics.add.overlap(player, groups.springs, (_p, object) =>
      this.handleSpring(object as Spring),
    );
    this.physics.add.overlap(player, groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });
    this.physics.add.overlap(player, groups.triggers, (_p, object) => {
      if (!this.dying && !this.finished)
        (object as unknown as Trigger).onPlayer(player, this.time.now);
    });
    this.physics.add.overlap(player, groups.projectiles, (_p, object) => {
      if (!this.dying && !this.finished) (object as Bomb).onPlayer(player, this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(player, this.level.goal, () => this.tryComplete());
    }
  }

  /* ------------------------------------------------- assist cheat code */

  isAssisted(): boolean {
    return gameState.assisted.has(this.levelDef.id);
  }

  /** After 5 failed tries, ORACLE tells the player the code. */
  private revealCheat(): void {
    this.time.delayedCall(900, () =>
      bus.emit('toast', {
        text: `ORACLE: ${gameState.failures[this.levelDef.id]} tries... Type the cheat code  ${CHEAT_CODE.split('').join(' ')}  for ASSIST MODE.`,
      }),
    );
  }

  /** Watch typed letters for the cheat code (only once it is revealed). */
  private onTyped(event: KeyboardEvent): void {
    if (!/^Key[A-Z]$/.test(event.code)) return;
    this.typed = (this.typed + event.code.slice(3)).slice(-CHEAT_CODE.length);
    if (this.typed !== CHEAT_CODE) return;
    this.typed = '';
    if (this.isAssisted()) return;
    if (!gameState.cheatUnlocked(this.levelDef.id)) {
      bus.emit('toast', { text: 'ORACLE: that code is locked. Keep trying first.' });
      return;
    }
    gameState.assisted.add(this.levelDef.id);
    this.applyAssist(true);
  }

  /**
   * Assist mode: every ability, full hearts, invincible to hits and spikes,
   * and a pit returns you to solid ground. The level still has to be
   * decoded, and the result is marked ASSISTED instead of ranked.
   */
  private applyAssist(announce: boolean): void {
    for (const id of Object.keys(UPGRADES)) this.player.upgrades.add(id as UpgradeId);
    this.player.shield = true;
    gameState.maxLives = Math.max(gameState.maxLives, 4);
    while (gameState.lives < gameState.maxLives) gameState.gainLife(gameState.maxLives);
    bus.emit('assist:on', { levelId: this.levelDef.id });
    if (!announce) return;
    sfx.play('powerup');
    this.cameras.main.flash(250, 126, 242, 255);
    this.burstAt(this.player.x, this.player.y, 0x7ef2ff, 20);
    bus.emit('toast', {
      text: 'ASSIST MODE ON: invincible, every ability, pits send you back. Go decode it!',
    });
  }

  private rescueFromPit(): void {
    this.player.body.reset(this.lastSafe.x, this.lastSafe.y);
    this.cameras.main.flash(120, 126, 242, 255);
    sfx.play('checkpoint');
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.onTyped(event));
    this.input.keyboard?.on('keydown-O', () => this.askOracle());
    this.input.keyboard?.on('keydown-ESC', () => this.requestPause());
    this.input.keyboard?.on('keydown-P', () => this.requestPause());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished && !this.dying)
        this.scene.restart({ levelId: this.levelDef.id, retry: true });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin(coin.getData('spawnKey') as string | undefined);
    sfx.play('coin');
    this.burstAt(coin.x, coin.y, 0xffd166, 6);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.dying || this.finished) return;

    const player = this.player;
    const stomping =
      player.isSlamming() ||
      (player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18);

    if (stomping) {
      enemy.kill();
      if (!player.isSlamming()) player.bounce();
      this.chainBump();
      sfx.play('stomp');
      gameState.addScore(enemy.points);
      this.burstAt(enemy.x, enemy.y, 0x9a6cff, 8);
      this.hitstop(40);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    this.hurtPlayer(enemy.x);
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.chainBump();
    sfx.play('spring');
    this.burstAt(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /** Cracked blocks break under a slam (or big Bit landing hard). */
  private processBreakable(block: CrackedBlock): boolean {
    if (!block.body?.enable) return false;
    const player = this.player;
    const fromAbove = player.body.bottom <= block.body.top + 14;
    const heavy = player.isSlamming() || (player.size === 'big' && player.body.velocity.y > 420);
    if (fromAbove && heavy) {
      block.shatter();
      return false;
    }
    return true;
  }

  /**
   * Bit takes a hit from something (enemy, bomb, shockwave, boss).
   * A shield absorbs it; the last heart ends in a proper death (bug B6).
   */
  hurtPlayer(fromX: number): void {
    const player = this.player;
    const time = this.time.now;
    if (this.dying || this.finished || player.dead || player.isInvulnerable(time)) return;
    if (this.isAssisted()) {
      this.burstAt(player.x, player.y, 0x7ef2ff, 6);
      return;
    }
    if (player.consumeShield(time)) {
      sfx.play('powerup');
      this.burstAt(player.x, player.y, 0x7ef2ff, 12);
      bus.emit('toast', { text: 'Shield absorbed the hit' });
      return;
    }
    if (!player.hurt(fromX, time)) return;
    this.burstAt(player.x, player.y, 0xff6b6b, 5);
    if (gameState.loseLife()) {
      sfx.play('hurt');
      return;
    }
    this.killPlayer(false);
  }

  /** A Ground Slam landed: shake, and knock out enemies nearby. */
  onSlam(player: Ball): void {
    sfx.play('slam');
    this.cameras.main.shake(120, 0.008);
    this.dust(player.x, player.body.bottom);
    this.hitstop(50);
    for (const child of this.groups.enemies.getChildren()) {
      const enemy = child as Enemy;
      if (!enemy.alive) continue;
      if (Math.abs(enemy.x - player.x) < 100 && Math.abs(enemy.y - player.y) < 60) {
        enemy.kill();
        gameState.addScore(enemy.points);
        this.burstAt(enemy.x, enemy.y, 0x9a6cff, 8);
      }
    }
  }

  /* ------------------------------------------------- decoding + gate */

  collectRing(ring: Ring): void {
    if (!this.player.body.blocked.down) this.chainBump();
    gameState.rings.add(ring.index);
    gameState.addScore(50);
    sfx.play('ring');
    this.burstAt(ring.x, ring.y, 0x7ef2d0, 10);
    const word = decodeWord(this.code, gameState.rings);
    bus.emit('ring:collected', {
      index: ring.index,
      letter: ring.letter,
      collected: gameState.rings.size,
      total: this.ringTotal,
      word,
    });
    this.refreshGate(false);
  }

  /** Lock or unlock the Cipher Gate from the rings and the boss. */
  private refreshGate(initial: boolean): void {
    const goal = this.level.goal;
    if (!goal) return;
    const spec = (this.levelDef.objects ?? []).find((o) => o.type === 'goal');
    if (spec?.locked !== true) return;

    const bossAlive = this.boss?.alive === true;
    const ringsLeft = this.ringTotal > 0 && gameState.rings.size < this.ringTotal;
    if (bossAlive) {
      goal.lock('DEFEAT THE CORRUPTOR');
    } else if (ringsLeft) {
      goal.lock(`DECODE ${gameState.rings.size}/${this.ringTotal}`);
    } else if (goal.locked || initial) {
      const wasLocked = goal.locked;
      goal.unlock();
      if (wasLocked && !initial) {
        sfx.play('gate');
        this.cameras.main.flash(160, 126, 242, 208);
        bus.emit('gate:opened', {});
        bus.emit('toast', { text: `"${this.code}" DECODED. The Cipher Gate is open!` });
      }
    }
  }

  reachCheckpoint(x: number, y: number): void {
    gameState.reachCheckpoint(x, y, this.boss?.alive ? this.boss.hp : undefined);
    sfx.play('checkpoint');
    this.burstAt(x, y, 0x7ef2d0, 10);
    bus.emit('checkpoint:reached', { x, y });
    bus.emit('toast', { text: 'Checkpoint saved' });
  }

  givePower(kind: PowerKind, x: number, y: number): void {
    this.player.applyPower(kind, this.time.now);
    sfx.play('powerup');
    this.burstAt(x, y, POWER_LOOK[kind].tint, 12);
    bus.emit('powerup:started', { kind, ms: POWER_MS[kind] });
    if (kind === 'titan') {
      sfx.play('slam');
      this.cameras.main.shake(300, 0.012);
      this.cameras.main.flash(200, 255, 90, 58);
      bus.emit('toast', { text: 'TITAN! You are a giant now: smash The Corruptor from any side!' });
    } else {
      bus.emit('toast', { text: `${POWER_LOOK[kind].name}!` });
    }
    if (POWER_MS[kind] > 0) {
      this.time.delayedCall(POWER_MS[kind], () => bus.emit('powerup:ended', { kind }));
    }
  }

  /* -------------------------------------------------------------- boss */

  bossPhaseChanged(phase: number, hp: number): void {
    const start = this.level.tileToWorld(this.levelDef.playerStart.x, this.levelDef.playerStart.y);
    gameState.reachCheckpoint(start.x, start.y, hp);
    bus.emit('toast', { text: `PHASE ${phase}  ·  checkpoint saved  ·  a TITAN capsule dropped!` });
    this.dropTitan();
    if (phase === 2) {
      // Two drones join the fight.
      const w = this.level.widthPx;
      new Drone(this, w * 0.25, 200, 4, 0, 90);
      new Drone(this, w * 0.75, 200, -4, 0, 90);
    }
  }

  /**
   * TITAN capsule: falls into the middle of the boss arena at the start of
   * phases 2 and 3. Eat it to become a giant that crushes The Corruptor.
   */
  dropTitan(): void {
    if (this.finished || !this.boss?.alive) return;
    const x = this.level.widthPx / 2;
    const y = this.level.floorBelow(x, 200) - 28;
    new PowerCapsule(this, x, y, 'titan').setScale(1.4);
    // A beam of light shows where it landed.
    const beam = this.add.rectangle(x, y / 2, 26, y, 0xff5a3a, 0.45).setDepth(DEPTH.effects);
    this.tweens.add({
      targets: beam,
      alpha: 0,
      scaleX: 3,
      duration: 700,
      onComplete: () => beam.destroy(),
    });
    this.burstAt(x, y, 0xff5a3a, 16);
    sfx.play('powerup');
  }

  bossDefeated(): void {
    const start = this.level.tileToWorld(this.levelDef.playerStart.x, this.levelDef.playerStart.y);
    gameState.reachCheckpoint(start.x, start.y, 0);
    gameState.addScore(5000);
    this.groups.projectiles.clear(true, true);
    this.time.delayedCall(1700, () => {
      if (this.finished) return;
      this.refreshGate(false);
    });
  }

  /* ---------------------------------------------------------- ending */

  private tryComplete(): void {
    const goal = this.level.goal;
    if (goal?.locked) {
      if (this.time.now - this.lockedToastAt > 2500) {
        this.lockedToastAt = this.time.now;
        sfx.play('select');
        bus.emit('toast', {
          text: this.boss?.alive
            ? 'The gate is sealed while The Corruptor lives.'
            : `Locked: decode the word first (${gameState.rings.size}/${this.ringTotal} rings).`,
        });
      }
      return;
    }
    this.completeLevel();
  }

  /** Every attempt after the first checks whether a hint would help. */
  /* ------------------------------------------------------ Bounce Chain */

  /** One more action in this airtime. Shown as "×n" above Bit. */
  chainBump(): void {
    this.chain += 1;
    if (this.chain >= 2) this.popup(`×${this.chain}`, 0xffd166, 16);
  }

  /** Bit landed: cash in the chain. 2 = +100, 3 = +300, 4 = +600… */
  endChain(): void {
    const chain = this.chain;
    this.chain = 0;
    if (chain < 2 || this.dying || this.finished) return;
    const bonus = chainBonus(chain);
    gameState.addScore(bonus);
    sfx.play(chain >= 3 ? 'gem' : 'coin');
    this.popup(`BOUNCE CHAIN ×${chain}  +${bonus}`, 0x7ef2ff, 18);
  }

  /** Big floating text anywhere (boss hits). */
  popupAt(x: number, y: number, text: string): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: GAME.FONT,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ff5a3a',
        stroke: '#14040a',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 2);
    this.tweens.add({
      targets: label,
      y: y - 50,
      scale: 1.3,
      alpha: 0,
      duration: 1100,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  /** Floating text above Bit. */
  private popup(text: string, color: number, size: number): void {
    const label = this.add
      .text(this.player.x, this.player.y - 40, text, {
        fontFamily: GAME.MONO,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color: `#${color.toString(16).padStart(6, '0')}`,
        stroke: '#0b1220',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 1);
    this.tweens.add({
      targets: label,
      y: label.y - 36,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  /* -------------------------------------------------------- Ask ORACLE */

  /** O: ask ORACLE for a hint any time (AI if online, the level's hints if not). */
  private askOracle(): void {
    if (this.finished || this.dying) return;
    const now = this.time.now;
    if (now - this.askedAt < 5000) return;
    this.askedAt = now;
    const def = this.levelDef;
    const hints = def.hints?.length ? def.hints : ['Take it slow. Watch the pattern, then move.'];
    const fallback = hints[this.hintIndex % hints.length];
    this.hintIndex += 1;
    sfx.play('select');
    bus.emit('toast', { text: 'ORACLE is thinking...' });
    const ringsLeft = this.ringTotal - gameState.rings.size;
    void oracleHint(
      {
        levelId: def.id,
        levelName: def.name,
        deaths: gameState.deaths,
        seconds: Math.round(gameState.levelTimeMs / 1000),
        wordLength: this.code.length,
        upgrades: upgradeNames(this.player.upgrades),
      },
      `Bit asked for help at x=${Math.round(this.player.x / GAME.TILE_SIZE)} tiles with ${ringsLeft} rings left to find.`,
      fallback,
    ).then((text) => {
      if (this.scene.isActive() && this.levelDef === def)
        bus.emit('toast', { text: `ORACLE: ${text}` });
    });
  }

  private maybeHint(): void {
    const spots = gameState.deathSpots;
    const last = spots[spots.length - 1];
    if (last === undefined) return;
    const near = deathsNear(spots, last);
    if (near < 3 || near % 3 !== 0) return;

    const def = this.levelDef;
    const hints = def.hints?.length ? def.hints : ['Take it slow. Watch the pattern, then move.'];
    const fallback = hints[(Math.floor(near / 3) - 1) % hints.length];
    void oracleHint(
      {
        levelId: def.id,
        levelName: def.name,
        deaths: gameState.deaths,
        seconds: Math.round(gameState.levelTimeMs / 1000),
        wordLength: this.code.length,
        upgrades: upgradeNames(this.upgrades),
      },
      `They died ${near} times around x=${Math.round(last / GAME.TILE_SIZE)} tiles.`,
      fallback,
    ).then((text) => {
      if (this.scene.isActive() && this.levelDef === def) {
        bus.emit('toast', { text: `ORACLE: ${text}` });
      }
    });
  }

  /**
   * @param costLife false when the caller has already taken the life (an
   *   enemy hit on the last heart), so it is not taken twice.
   */
  private killPlayer(costLife = true): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    this.chain = 0;
    gameState.addDeath(this.player.x);
    const alive = costLife ? gameState.loseLife() : gameState.lives > 0;
    sfx.play('die');
    this.cameras.main.shake(140, 0.009);
    bus.emit('player:died', {
      levelId: this.levelDef.id,
      x: this.player.x,
      y: this.player.y,
      deaths: gameState.deaths,
    });

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id, retry: true });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    const def = this.levelDef;
    const next = nextLevel(def.id);
    const wasUnlocked = next ? save.isUnlocked(next.id) : true;
    const assisted = this.isAssisted();
    // An assisted clear counts as cleared, but earns no rank or best time.
    const rank = assisted ? undefined : rankFor(gameState.levelTimeMs, gameState.deaths, def.par);
    save.recordBest(def.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      ...(assisted ? {} : { timeMs: Math.round(gameState.levelTimeMs), rank }),
    });
    gameState.levelBeaten(def.id);
    this.assistedClear = assisted;
    if (next) save.unlock(next.id);
    const newUpgrade = !wasUnlocked && isUpgradeId(def.upgrade) ? def.upgrade : undefined;

    bus.emit('level:complete', {
      levelId: def.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    sfx.play('jingle');
    this.burstAt(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete', rank, newUpgrade));
  }

  private finishRun(outcome: RunResult['outcome'], rank?: string, newUpgrade?: string): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      totalCoins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      deaths: gameState.deaths,
      timeMs: Math.round(gameState.levelTimeMs),
      rank,
      newUpgrade,
      assisted: outcome === 'complete' ? this.assistedClear : undefined,
      failures: gameState.failures[this.levelDef.id] ?? 0,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  /**
   * Pause, unless the level is ending or the player is dying. The HUD's pause
   * button calls this too, so both paths share one guard (starter bug B7).
   */
  requestPause(): void {
    if (this.finished || this.dying || !this.scene.isActive()) return;
    sfx.play('pause');
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      // Bodies resting on another body report `touching`, not `blocked` (B12).
      if (!body.blocked.down && !body.touching.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /** Magnet power-up: pull nearby coins and rings toward Bit. */
  private pullWithMagnet(time: number, delta: number): void {
    const player = this.player;
    if (time >= player.magnetUntil) return;
    const step = (delta / 1000) * 460;
    const pull = (object: Phaser.GameObjects.GameObject & { x: number; y: number }) => {
      const dx = player.x - object.x;
      const dy = player.y - object.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 150 || distance < 1) return;
      this.tweens.killTweensOf(object);
      object.x += (dx / distance) * Math.min(step, distance);
      object.y += (dy / distance) * Math.min(step, distance);
    };
    for (const coin of this.groups.coins.getChildren()) pull(coin as Coin);
    for (const trigger of this.groups.triggers.getChildren()) {
      if (trigger instanceof Ring) pull(trigger);
    }
  }

  /* ------------------------------------------------------------ effects */

  burstAt(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }

  /** A puff of dust at Bit's feet. */
  dust(x: number, y: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 30, max: 110 },
      angle: { min: 180, max: 360 },
      lifespan: 300,
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.6, end: 0 },
      tint: 0xe6e6e6,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(8);
    this.time.delayedCall(500, () => emitter.destroy());
  }

  /** Afterimages when dashing. */
  dashTrail(player: Ball): void {
    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 35, () => {
        if (!player.active) return;
        const ghost = this.add
          .image(player.x, player.y, TEX.bit, 0)
          .setScale(player.scale)
          .setAlpha(0.45)
          .setTint(0x7ef2ff)
          .setDepth(DEPTH.player - 1);
        this.tweens.add({
          targets: ghost,
          alpha: 0,
          duration: 220,
          onComplete: () => ghost.destroy(),
        });
      });
    }
  }

  /**
   * Now and then the corrupted signal "tears" the screen: a few coloured
   * bars and a tiny camera jolt for a tenth of a second. Pure decoration.
   */
  private scheduleGlitch(color: number): void {
    this.time.delayedCall(Phaser.Math.Between(7000, 14000), () => {
      if (!this.scene.isActive()) return;
      if (!this.finished && !this.dying) this.glitchTear(color);
      this.scheduleGlitch(color);
    });
  }

  /** Flashing WARNING banner and alarm as the boss arrives. */
  private bossWarning(): void {
    const cy = GAME.HEIGHT / 2 - 20;
    const band = this.add
      .rectangle(GAME.WIDTH / 2, cy, GAME.WIDTH, 90, 0x14040a, 0.85)
      .setScrollFactor(0)
      .setDepth(DEPTH.effects + 6);
    const stripes = this.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(DEPTH.effects + 6);
    stripes.fillStyle(0xff1f4a, 0.9);
    for (let x = -40; x < GAME.WIDTH + 40; x += 40) {
      stripes.fillTriangle(x, cy - 45, x + 20, cy - 45, x, cy - 35);
      stripes.fillTriangle(x, cy + 45, x + 20, cy + 45, x + 20, cy + 35);
    }
    stripes.fillRect(0, cy - 45, GAME.WIDTH, 4);
    stripes.fillRect(0, cy + 41, GAME.WIDTH, 4);
    const title = this.add
      .text(GAME.WIDTH / 2, cy - 12, '⚠  WARNING  ⚠', {
        fontFamily: GAME.FONT,
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ff1f4a',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.effects + 7);
    const sub = this.add
      .text(GAME.WIDTH / 2, cy + 22, 'THE CORRUPTOR HAS ENTERED THE CORE', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd0d6',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.effects + 7);
    const parts = [band, stripes, title, sub];
    this.tweens.add({ targets: title, alpha: 0.25, duration: 160, yoyo: true, repeat: 6 });
    for (let i = 0; i < 3; i++) this.time.delayedCall(i * 500, () => sfx.play('hurt'));
    this.cameras.main.shake(900, 0.006);
    this.time.delayedCall(2300, () =>
      this.tweens.add({
        targets: parts,
        alpha: 0,
        duration: 300,
        onComplete: () => parts.forEach((p) => p.destroy()),
      }),
    );
  }

  /** One screen tear (also used for boss roars). */
  glitchTear(color: number, bars = 4): void {
    const cam = this.cameras.main;
    const parts: Phaser.GameObjects.Rectangle[] = [];
    for (let i = 0; i < bars; i++) {
      const h = Phaser.Math.Between(4, 18);
      const y = Phaser.Math.Between(60, GAME.HEIGHT - 20);
      const tint = i % 2 === 0 ? color : 0x3fd9ff;
      parts.push(
        this.add
          .rectangle(GAME.WIDTH / 2 + Phaser.Math.Between(-40, 40), y, GAME.WIDTH, h, tint, 0.28)
          .setScrollFactor(0)
          .setDepth(DEPTH.effects + 5)
          .setBlendMode(Phaser.BlendModes.ADD),
      );
    }
    cam.shake(90, 0.003);
    this.time.delayedCall(110, () => parts.forEach((p) => p.destroy()));
  }

  /** Freeze physics for a few ms: makes hits feel heavy. */
  hitstop(ms: number): void {
    this.physics.world.pause();
    this.time.delayedCall(ms, () => this.physics.world.resume());
  }
}
