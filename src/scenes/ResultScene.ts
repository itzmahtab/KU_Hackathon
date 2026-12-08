import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { isSectorId } from '@/ai/sector';
import { currentMaxLives } from '@/systems/Abilities';
import { CHEAT_CODE, CHEAT_AFTER, gameState } from '@/systems/GameState';
import { formatTime } from '@/systems/Progress';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/systems/Sfx';
import { isUpgradeId, UPGRADES } from '@/systems/Upgrades';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

const RANK_COLOR: Record<string, string> = {
  S: '#ffd166',
  A: '#7ef2d0',
  B: '#9ad0ff',
  C: '#c9d6e8',
};

/** End-of-level / game-over screen, with the rank and any new upgrade. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);
    // Generated sectors are side rooms: they never lead to the ending.
    const finalLevel = complete && !next && !isSectorId(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x10251c : 0x26141a, 0.94)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(GAME.WIDTH / 2, 64, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 110, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (!complete) sfx.play('gameover');

    // Coins are per level; the run total is shown separately (starter bug B2).
    const lines = [
      `Time              ${formatTime(data.timeMs)}`,
      `Coins this level  ${data.coins}`,
      `Score             ${data.score}`,
      `Deaths            ${data.deaths}`,
      ...(complete ? [`Lives remaining   ${data.lives}`] : []),
    ];
    const statsX = complete && (data.rank || data.assisted) ? GAME.WIDTH / 2 - 70 : GAME.WIDTH / 2;
    this.add
      .text(statsX, 140, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: '#dbe7ff',
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && data.assisted) {
      this.add
        .text(GAME.WIDTH / 2 + 170, 190, 'ASSISTED', {
          fontFamily: GAME.FONT,
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#7ef2ff',
          stroke: '#0b1220',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    // Game over after many tries: tell the player about the cheat code.
    if (!complete) {
      const tries = data.failures ?? 0;
      const text =
        tries >= CHEAT_AFTER
          ? `ORACLE: ${tries} tries. In the level, type  ${CHEAT_CODE}  for ASSIST MODE.`
          : `ORACLE: fail ${CHEAT_AFTER - tries} more time${CHEAT_AFTER - tries === 1 ? '' : 's'} here and I will share a cheat code.`;
      this.add
        .text(GAME.WIDTH / 2, 300, text, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: tries >= CHEAT_AFTER ? '#ffd166' : '#9fb4cc',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && data.rank) {
      const rank = this.add
        .text(GAME.WIDTH / 2 + 170, 182, data.rank, {
          fontFamily: GAME.FONT,
          fontSize: '72px',
          fontStyle: 'bold',
          color: RANK_COLOR[data.rank] ?? '#ffffff',
          stroke: '#0b1220',
          strokeThickness: 8,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay)
        .setScale(2)
        .setAlpha(0);
      this.add
        .text(GAME.WIDTH / 2 + 170, 232, 'RANK', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#9fb4cc',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
      this.tweens.add({
        targets: rank,
        scale: 1,
        alpha: 1,
        duration: 380,
        delay: 250,
        ease: 'Back.easeOut',
      });
    }

    if (complete && best) {
      const bestTime = best.timeMs !== undefined ? `${formatTime(best.timeMs)}  ·  ` : '';
      this.add
        .text(
          GAME.WIDTH / 2,
          262,
          `best  ${bestTime}${best.rank ?? '-'} rank  ·  ${best.score} pts${best.gem ? '  ·  ◆ gem' : ''}`,
          { fontFamily: GAME.MONO, fontSize: '12px', color: '#9fb4cc' },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && isUpgradeId(data.newUpgrade)) this.showUpgrade(data.newUpgrade);

    const primaryY = 392;
    const secondaryY = 446;
    if (finalLevel) {
      new Button(this, GAME.WIDTH / 2, primaryY, 'Continue', {
        primary: true,
        onClick: () => this.toEnding(),
      });
      new Button(this, GAME.WIDTH / 2, secondaryY, 'Level select', {
        onClick: () => this.toSelect(),
      });
    } else if (complete && next) {
      new Button(this, GAME.WIDTH / 2, primaryY, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, secondaryY, 'Retry this level', {
        onClick: () => this.retry(),
      });
    } else {
      new Button(this, GAME.WIDTH / 2, primaryY, complete ? 'Play again' : 'Try again', {
        primary: true,
        onClick: () => this.retry(),
      });
      new Button(this, GAME.WIDTH / 2, secondaryY, 'Level select', {
        onClick: () => this.toSelect(),
      });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 26,
        finalLevel
          ? 'ENTER  continue      ESC  level select'
          : complete && next
            ? 'ENTER  next      R  retry      ESC  level select'
            : `ENTER / R  ${complete ? 'play again' : 'try again'}      ESC  level select`,
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (finalLevel) this.toEnding();
      else if (complete && next) this.startNext(next.id);
      else this.retry();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => {
      if (!finalLevel) this.retry();
    });
  }

  /** The "UPGRADE UNLOCKED" card: Bit just got stronger. */
  private showUpgrade(id: keyof typeof UPGRADES): void {
    const upgrade = UPGRADES[id];
    const card = this.add
      .container(GAME.WIDTH / 2, 318)
      .setDepth(DEPTH.overlay)
      .setAlpha(0);
    const box = this.add.rectangle(0, 0, 520, 66, 0x062234, 0.95).setStrokeStyle(2, 0x7ef2ff, 0.9);
    const title = this.add
      .text(0, -14, `UPGRADE UNLOCKED: ${upgrade.name.toUpperCase()}`, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#7ef2ff',
      })
      .setOrigin(0.5);
    const how = this.add
      .text(0, 14, upgrade.how, { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' })
      .setOrigin(0.5);
    card.add([box, title, how]);
    this.tweens.add({ targets: card, alpha: 1, y: 312, duration: 400, delay: 500 });
    this.time.delayedCall(500, () => sfx.play('powerup'));
  }

  private startNext(levelId: string): void {
    sfx.play('confirm');
    gameState.startLevel(levelId);
    // New upgrades (like Armour) can raise max hearts between levels.
    gameState.maxLives = currentMaxLives();
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    sfx.play('confirm');
    gameState.startRun(this.result.levelId, currentMaxLives());
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toEnding(): void {
    sfx.play('confirm');
    this.scene.start(SCENES.ENDING, {
      score: this.result.score,
      coins: this.result.totalCoins,
    });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
