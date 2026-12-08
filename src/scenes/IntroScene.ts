import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { TEX } from '@/core/textures';
import { sfx } from '@/systems/Sfx';

const SEEN_KEY = 'decodify.intro.v1';

/** The story, as ORACLE's transmission. One line at a time, typed out. */
export const INTRO_LINES = [
  '> INCOMING TRANSMISSION . . . source: ORACLE',
  'Bit? Good. You still compile.',
  'A virus called THE CORRUPTOR has scrambled the whole network.',
  'Every sector now hides a code word, split into Data Rings.',
  'Fly through the rings, decode the word, and the Cipher Gate opens.',
  'Each sector you restore makes you stronger. You will need it.',
  'Find the Root Gems. Reach the Core. Decode the signal.',
  '> END OF TRANSMISSION',
];

export function introSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

/**
 * The story intro, shown the first time you play (or from Help). A typed
 * terminal transmission from ORACLE. Enter / Space / click: next line, Esc: skip.
 */
export class IntroScene extends Phaser.Scene {
  private line = 0;
  private typing?: Phaser.Time.TimerEvent;
  private shown: Phaser.GameObjects.Text[] = [];
  private next = SCENES.LEVEL_SELECT as string;

  constructor() {
    super(SCENES.INTRO);
  }

  create(data: { next?: string }): void {
    this.next = data.next ?? SCENES.LEVEL_SELECT;
    this.line = 0;
    this.shown = [];
    createBackground(this, resolveTheme('amber'), GAME.WIDTH);
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.75).setOrigin(0);
    this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 10, 820, 400, 0x10261a, 0.95)
      .setStrokeStyle(3, 0x7ef29a, 0.8);
    const oracle = this.add.image(140, 130, TEX.oracle).setScale(2);
    this.tweens.add({
      targets: oracle,
      y: 124,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    const bit = this.add.image(GAME.WIDTH - 110, 440, TEX.bit, 0).setScale(0.7);
    this.tweens.add({
      targets: bit,
      y: 424,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeOut',
    });

    this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 26, 'ENTER / SPACE  next      ESC  skip', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5);

    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Private mode: the intro may show again next time.
    }

    this.typeLine();
    const kb = this.input.keyboard;
    kb?.on('keydown-ENTER', () => this.advance());
    kb?.on('keydown-SPACE', () => this.advance());
    kb?.on('keydown-ESC', () => this.finish());
    this.input.on('pointerdown', () => this.advance());
  }

  /** Finish typing the current line, or start the next one. */
  private advance(): void {
    if (this.typing) {
      this.typing.remove(false);
      this.typing = undefined;
      this.shown[this.shown.length - 1]?.setText(INTRO_LINES[this.line - 1]);
      return;
    }
    if (this.line >= INTRO_LINES.length) {
      this.finish();
      return;
    }
    this.typeLine();
  }

  private typeLine(): void {
    const text = INTRO_LINES[this.line];
    const y = 82 + this.line * 40;
    const isSystem = text.startsWith('>');
    const label = this.add.text(230, y, '', {
      fontFamily: GAME.MONO,
      fontSize: '16px',
      color: isSystem ? '#ffd166' : '#7ef29a',
      wordWrap: { width: 640 },
    });
    this.shown.push(label);
    this.line += 1;
    let i = 0;
    this.typing = this.time.addEvent({
      delay: 22,
      repeat: text.length - 1,
      callback: () => {
        i += 1;
        label.setText(text.slice(0, i) + (i < text.length ? '█' : ''));
        if (i % 4 === 0) sfx.play('select');
        if (i >= text.length) this.typing = undefined;
      },
    });
  }

  private finish(): void {
    sfx.play('confirm');
    this.scene.start(this.next);
  }
}
