import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { WORLDS, type World } from '@/levels/worlds';
import { allLevelIds, currentMaxLives, currentUpgrades } from '@/systems/Abilities';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import { formatTime } from '@/systems/Progress';
import { sfx } from '@/systems/Sfx';
import { music } from '@/systems/Music';
import { UPGRADES } from '@/systems/Upgrades';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

const CARD_W = 196;
const CARD_H = 92;
const CARD_GAP = 14;
const ROW_H = 126;

/**
 * Level select. One row per world, so any number of worlds and levels fits
 * on screen (starter bug B4: the old single row ran off-screen past 3 levels).
 * Shows each level's best time, rank and Root Gem, plus Bit's abilities.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    music.play('menu');
    this.cards = [];
    const theme = resolveTheme('lcd');
    createBackground(this, theme, GAME.WIDTH);
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x0b1220, 0.35).setOrigin(0);

    this.add
      .text(GAME.WIDTH / 2, 38, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 7,
      })
      .setOrigin(0.5);

    const ids = allLevelIds();
    const owned = currentUpgrades();
    const abilities = owned.size
      ? [...owned].map((id) => UPGRADES[id].name).join(' · ')
      : 'none yet: clear levels to grow stronger';
    this.add
      .text(
        GAME.WIDTH / 2,
        74,
        `◆ Root Gems ${save.gemCount(ids)}/${ids.length}      Abilities: ${abilities}`,
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#e6f0ff',
          align: 'center',
          wordWrap: { width: 900 },
        },
      )
      .setOrigin(0.5);

    // Decoded Log: the words restored so far, in play order.
    const log = WORLDS.flatMap((world) => world.levels).map((level) => {
      const word = level.code ?? 'DECODED';
      return save.bestFor(level.id) ? word : '_'.repeat(word.length);
    });
    this.add
      .text(GAME.WIDTH / 2, 94, `DECODED LOG   ${log.join(' · ')}`, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7ef2d0',
      })
      .setOrigin(0.5);

    const top = 110;
    WORLDS.forEach((world, worldIndex) => {
      const rowY = top + worldIndex * ROW_H;
      this.add
        .text(GAME.WIDTH / 2, rowY + 8, world.name.toUpperCase(), {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#ffe9a8',
        })
        .setOrigin(0.5);
      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, rowY + 22 + CARD_H / 2);
      });
    });

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 22,
        '← →  select    ENTER  play    1-9  quick play    H  how to play    U  unlock all    ESC  back',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    // Arrows or A/D navigate; Enter or any jump key confirms, matching the
    // controls in the rulebook (starter bug B5).
    for (const key of ['LEFT', 'A']) this.input.keyboard?.on(`keydown-${key}`, () => this.move(-1));
    for (const key of ['RIGHT', 'D']) this.input.keyboard?.on(`keydown-${key}`, () => this.move(1));
    for (const key of ['ENTER', 'SPACE', 'Z', 'W', 'UP']) {
      this.input.keyboard?.on(`keydown-${key}`, () => this.startSelected());
    }
    // Judge shortcut (keep as is): unlocks every level, and with them every
    // upgrade, because upgrades come from unlocked levels.
    this.input.keyboard?.on('keydown-U', () => {
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown-H', () =>
      this.scene.start(SCENES.HELP, { back: SCENES.LEVEL_SELECT }),
    );
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const count = world.levels.length;
    const total = count * CARD_W + (count - 1) * CARD_GAP;
    const x = GAME.WIDTH / 2 - total / 2 + CARD_W / 2 + localIndex * (CARD_W + CARD_GAP);
    const best = save.bestFor(level.id);

    const frame = this.add.rectangle(0, 0, CARD_W, CARD_H, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const number = this.add
      .text(-CARD_W / 2 + 10, -CARD_H / 2 + 7, `${this.cards.length + 1}  ·  ${level.id}`, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
      })
      .setOrigin(0, 0);

    const gem = this.add
      .text(CARD_W / 2 - 10, -CARD_H / 2 + 5, best?.gem ? '◆' : '◇', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: best?.gem ? '#7ef2ff' : '#55657a',
      })
      .setOrigin(1, 0);

    const name = this.add
      .text(0, -6, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: CARD_W - 20 },
      })
      .setOrigin(0.5);

    const statsText = best
      ? `${best.timeMs !== undefined ? formatTime(best.timeMs) : 'cleared'}${best.rank ? `  ·  ${best.rank}` : ''}`
      : unlocked
        ? 'not played yet'
        : 'LOCKED';
    const stats = this.add
      .text(0, 26, statsText, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: unlocked ? '#b9c9dd' : '#c98a8a',
        align: 'center',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, number, gem, name, stats]);
    container.setSize(CARD_W, CARD_H);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    sfx.play('select');
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      sfx.play('hurt');
      this.cameras.main.shake(120, 0.004);
      return;
    }

    sfx.play('confirm');
    gameState.startRun(card.level.id, currentMaxLives());
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
