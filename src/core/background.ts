import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme } from '@/types';

/**
 * Cheap parallax backdrop: three layers of shapes at different scroll factors.
 * No textures, no assets. Swap in tile sprites if you want a richer look.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);
  if (theme.retro) {
    createRetroBackground(scene, theme, widthPx);
    return;
  }

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(GAME.WIDTH - 150, 110, 52);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}

/**
 * Retro backdrop for the Corrupted Signal themes: stepped pixel hills and
 * drifting columns of binary digits. Still no assets: rectangles and text.
 */
function createRetroBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const retro = theme.retro!;

  // Faint scan grid pinned to the camera.
  const grid = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 2);
  grid.lineStyle(1, theme.cloud, 0.07);
  for (let x = 0; x <= GAME.WIDTH; x += 32) grid.lineBetween(x, 0, x, GAME.HEIGHT);
  for (let y = 0; y <= GAME.HEIGHT; y += 32) grid.lineBetween(0, y, GAME.WIDTH, y);

  // Two layers of stepped "pixel" hills.
  const layers: Array<{ factor: number; color: number; base: number; step: number }> = [
    { factor: 0.2, color: theme.hillFar, base: 150, step: 48 },
    { factor: 0.4, color: theme.hillNear, base: 90, step: 32 },
  ];
  layers.forEach((layer, index) => {
    const width = widthPx * layer.factor + GAME.WIDTH + 200;
    const g = scene.add
      .graphics()
      .setScrollFactor(layer.factor)
      .setDepth(DEPTH.hills + index);
    g.fillStyle(layer.color, 1);
    let seed = 5 + index * 13;
    for (let x = -64; x < width; x += layer.step) {
      seed = (seed * 9 + 7) % 17;
      const h = layer.base + (seed / 17) * 90;
      g.fillRect(x, GAME.HEIGHT - h, layer.step, h);
    }
  });

  // Circuit traces with glowing pulses running along them.
  const traceFactor = 0.3;
  const traceWidth = widthPx * traceFactor + GAME.WIDTH + 200;
  const traces = scene.add
    .graphics()
    .setScrollFactor(traceFactor)
    .setDepth(DEPTH.hills - 1);
  traces.lineStyle(2, theme.cloud, 0.16);
  let tSeed = 7;
  const pulseColor = theme.accent;
  for (let x = 40; x < traceWidth; x += 170) {
    tSeed = (tSeed * 11 + 3) % 29;
    const y1 = 60 + (tSeed / 29) * 200;
    const y2 = y1 + (tSeed % 2 === 0 ? 46 : -38);
    const points = [
      { x, y: y1 },
      { x: x + 60, y: y1 },
      { x: x + 90, y: y2 },
      { x: x + 150, y: y2 },
    ];
    traces.beginPath();
    traces.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) traces.lineTo(p.x, p.y);
    traces.strokePath();
    traces.fillStyle(theme.cloud, 0.28);
    traces.fillCircle(points[0].x, points[0].y, 4);
    traces.fillRect(points[3].x - 4, points[3].y - 4, 8, 8);

    // A light pulse travelling along the trace.
    const pulse = scene.add
      .rectangle(points[0].x, points[0].y, 6, 6, pulseColor, 0.9)
      .setScrollFactor(traceFactor)
      .setDepth(DEPTH.hills - 1);
    scene.tweens.chain({
      targets: pulse,
      loop: -1,
      delay: (tSeed % 7) * 300,
      tweens: points.slice(1).map((p) => ({ x: p.x, y: p.y, duration: 500 })),
    });
  }

  // Floating data motes drifting up across the screen.
  const motes = scene.add.particles(0, 0, 'particle', {
    x: { min: 0, max: GAME.WIDTH },
    y: GAME.HEIGHT + 10,
    lifespan: 7000,
    speedY: { min: -40, max: -18 },
    speedX: { min: -8, max: 8 },
    scale: { start: 0.45, end: 0.1 },
    alpha: { start: 0.45, end: 0 },
    tint: [theme.accent, theme.cloud],
    frequency: 260,
  });
  motes.setScrollFactor(0).setDepth(DEPTH.clouds + 1);
  motes.fastForward(6000);

  // Drifting binary rain, very subtle.
  const color = `#${retro.digits.toString(16).padStart(6, '0')}`;
  const cols = Math.ceil((widthPx * 0.15 + GAME.WIDTH) / 72);
  let seed = 11;
  for (let i = 0; i < cols; i++) {
    seed = (seed * 13 + 5) % 23;
    const digits = Array.from({ length: 6 }, (_, k) => ((seed + k * 7) % 3 === 0 ? '1' : '0'));
    const text = scene.add
      .text(i * 72 + (seed % 5) * 6, 40 + (seed / 23) * 180, digits.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color,
      })
      .setScrollFactor(0.15)
      .setDepth(DEPTH.clouds)
      .setAlpha(0.35);
    scene.tweens.add({
      targets: text,
      y: text.y + 26,
      alpha: 0.12,
      duration: 2200 + (seed % 7) * 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
