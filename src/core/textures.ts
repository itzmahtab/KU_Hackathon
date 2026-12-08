import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  // Decodify: Corrupted Signal
  bit: 'bit',
  blockRetro: 'block-retro',
  blockRetroTop: 'block-retro-top',
  onewayRetro: 'oneway-retro',
  ring: 'ring',
  lock: 'lock',
  checkpoint: 'checkpoint',
  padSmall: 'pad-small',
  padNormal: 'pad-normal',
  padBig: 'pad-big',
  cracked: 'cracked',
  glitch: 'glitch',
  drone: 'drone',
  gem: 'gem',
  capsule: 'capsule',
  oracle: 'oracle',
  boss: 'boss',
  bossCore: 'boss-core',
  bomb: 'bomb',
  shockwave: 'shockwave',
} as const;

/** Bit, the hero, is a 3-frame strip of 64×64: normal, charging, hurt. */
export const BIT_FRAME_SIZE = 64;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawGoal(ctx: Ctx): void {
  // The Cipher Gate: a frame with a glowing data field.
  ctx.clearRect(0, 0, 32, 96);
  const field = ctx.createLinearGradient(0, 8, 0, 96);
  field.addColorStop(0, 'rgba(126, 242, 208, 0.15)');
  field.addColorStop(1, 'rgba(126, 242, 208, 0.75)');
  ctx.fillStyle = field;
  ctx.fillRect(6, 10, 20, 86);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let y = 16; y < 92; y += 10) ctx.fillRect(8 + ((y / 10) % 3) * 4, y, 6, 2);
  ctx.fillStyle = '#2b3442';
  ctx.fillRect(0, 4, 6, 92);
  ctx.fillRect(26, 4, 6, 92);
  ctx.fillRect(0, 0, 32, 8);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(2, 2, 28, 3);
  ctx.fillStyle = '#4a5568';
  ctx.fillRect(1, 8, 2, 88);
  ctx.fillRect(29, 8, 2, 88);
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawHero(ctx: Ctx): void {
  const ink = '#241a12';
  const body = '#f7a83c';
  const bodyDark = '#d9842a';
  const scarf = '#ef476f';
  const shoe = '#2c2f3a';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      // jump: feet tucked
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      // fall: feet spread
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    // shoes
    ctx.fillStyle = shoe;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // body
    ctx.fillStyle = body;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.fill();
    ctx.fillStyle = bodyDark;
    rounded(ctx, ox + 8, 21 + bob, 16, 6, 5);
    ctx.fill();

    // scarf
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 8, 16 + bob, 16, 4, 2);
    ctx.fill();
    ctx.fillRect(ox + 21, 18 + bob, 5, 3);

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 13, 12.5 + bob, 2.9);
    ctx.fill();
    circle(ctx, ox + 20, 12.5 + bob, 2.9);
    ctx.fill();

    if (hurt) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      [13, 20].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.6, 11 + bob);
        ctx.lineTo(ox + x + 1.6, 14.2 + bob);
        ctx.moveTo(ox + x + 1.6, 11 + bob);
        ctx.lineTo(ox + x - 1.6, 14.2 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = ink;
      circle(ctx, ox + 14, 13.2 + bob, 1.3);
      ctx.fill();
      circle(ctx, ox + 21, 13.2 + bob, 1.3);
      ctx.fill();
    }

    // arms
    ctx.fillStyle = body;
    if (index === 5) {
      rounded(ctx, ox + 5, 10 + bob, 4, 8, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 4, 7, 2);
      ctx.fill();
    }

    // outline
    ctx.strokeStyle = 'rgba(36, 26, 18, 0.55)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------- Corrupted Signal art */

/** Bit: a glowing data ball with a visor. Frames: 0 normal, 1 charging, 2 hurt. */
function drawBit(ctx: Ctx): void {
  const frame = (index: number) => {
    const ox = index * BIT_FRAME_SIZE;
    const cx = ox + 32;
    const cy = 32;
    const glow = ctx.createRadialGradient(cx - 9, cy - 11, 4, cx, cy, 30);
    if (index === 2) {
      glow.addColorStop(0, '#ffd0d6');
      glow.addColorStop(1, '#d6405c');
    } else if (index === 1) {
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(1, '#3fd9ff');
    } else {
      glow.addColorStop(0, '#c9fbff');
      glow.addColorStop(1, '#1597c9');
    }
    circle(ctx, cx, cy, 29);
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(6, 34, 52, 0.85)';
    ctx.stroke();

    // binary band around the middle
    ctx.fillStyle = 'rgba(6, 34, 52, 0.25)';
    ctx.fillRect(cx - 27, cy + 9, 54, 7);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 6; i++) {
      const w = i % 2 === 0 ? 2 : 5;
      ctx.fillRect(cx - 21 + i * 8, cy + 11, w, 3);
    }

    // visor
    rounded(ctx, cx - 18, cy - 14, 36, 16, 7);
    ctx.fillStyle = '#062234';
    ctx.fill();
    ctx.fillStyle = index === 2 ? '#ff8a8a' : '#7ef2d0';
    if (index === 2) {
      // X eyes
      for (const ex of [cx - 8, cx + 8]) {
        ctx.fillRect(ex - 4, cy - 7, 2, 2);
        ctx.fillRect(ex - 2, cy - 5, 4, 2);
        ctx.fillRect(ex + 2, cy - 7, 2, 2);
        ctx.fillRect(ex - 4, cy - 3, 2, 2);
        ctx.fillRect(ex + 2, cy - 3, 2, 2);
      }
    } else if (index === 1) {
      ctx.fillRect(cx - 12, cy - 6, 8, 2);
      ctx.fillRect(cx + 4, cy - 6, 8, 2);
    } else {
      ctx.fillRect(cx - 11, cy - 10, 6, 8);
      ctx.fillRect(cx + 5, cy - 10, 6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 10, cy - 9, 2, 2);
      ctx.fillRect(cx + 6, cy - 9, 2, 2);
    }

    // specular highlight
    circle(ctx, cx - 14, cy - 18, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fill();
  };
  for (let i = 0; i < 3; i++) frame(i);
}

/** Light grey bevelled block; retro themes tint it. */
function drawBlockRetro(ctx: Ctx, top: boolean): void {
  ctx.fillStyle = '#d9d9d9';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 32, 2);
  ctx.fillRect(0, 0, 2, 32);
  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(0, 30, 32, 2);
  ctx.fillRect(30, 0, 2, 32);
  ctx.fillStyle = '#bdbdbd';
  for (let y = 6; y < 30; y += 8) {
    for (let x = 6 + ((y / 8) % 2) * 4; x < 30; x += 8) ctx.fillRect(x, y, 2, 2);
  }
  // Etched circuit trace with a solder pad.
  ctx.fillStyle = '#a8a8a8';
  ctx.fillRect(4, 18, 14, 2);
  ctx.fillRect(16, 18, 2, 9);
  ctx.fillRect(16, 25, 12, 2);
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(3, 17, 4, 4);
  ctx.fillRect(26, 24, 4, 4);
  if (top) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 32, 5);
    ctx.fillStyle = '#f0f0f0';
    for (let x = 2; x < 32; x += 6) ctx.fillRect(x, 5, 3, 2);
  }
}

function drawOnewayRetro(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 4, 32, 4);
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 8, 32, 5);
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 13, 32, 2);
  ctx.fillRect(4, 15, 3, 4);
  ctx.fillRect(25, 15, 3, 4);
}

function drawRing(ctx: Ctx): void {
  ctx.clearRect(0, 0, 40, 40);
  circle(ctx, 20, 20, 17);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  circle(ctx, 20, 20, 13);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.stroke();
}

function drawLock(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(12, 10, 5, Math.PI, 0);
  ctx.stroke();
  rounded(ctx, 4, 10, 16, 12, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.fillStyle = '#2b3442';
  ctx.fillRect(11, 14, 2, 5);
}

/** Checkpoint antenna, 2 frames of 32×48: off, on. */
function drawCheckpoint(ctx: Ctx): void {
  for (let i = 0; i < 2; i++) {
    const ox = i * 32;
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(ox + 14, 12, 4, 34);
    ctx.fillRect(ox + 8, 44, 16, 4);
    circle(ctx, ox + 16, 10, 6);
    ctx.fillStyle = i === 1 ? '#7ef2d0' : '#718096';
    ctx.fill();
    if (i === 1) {
      ctx.strokeStyle = 'rgba(126, 242, 208, 0.7)';
      ctx.lineWidth = 2;
      for (const r of [10, 14]) {
        ctx.beginPath();
        ctx.arc(ox + 16, 10, r, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      }
    }
  }
}

function drawPad(ctx: Ctx, kind: 'small' | 'normal' | 'big'): void {
  ctx.clearRect(0, 0, 32, 16);
  rounded(ctx, 1, 6, 30, 10, 3);
  ctx.fillStyle = '#e8e8e8';
  ctx.fill();
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(3, 13, 26, 2);
  ctx.fillStyle = '#333333';
  if (kind === 'small') {
    ctx.fillRect(6, 9, 6, 2);
    ctx.fillRect(20, 9, 6, 2);
    ctx.fillRect(10, 7, 2, 6);
    ctx.fillRect(20, 7, 2, 6);
  } else if (kind === 'big') {
    ctx.fillRect(4, 7, 2, 6);
    ctx.fillRect(26, 7, 2, 6);
    ctx.fillRect(4, 9, 6, 2);
    ctx.fillRect(22, 9, 6, 2);
  } else {
    circle(ctx, 16, 10, 3);
    ctx.fill();
  }
}

function drawCracked(ctx: Ctx): void {
  drawBlockRetro(ctx, false);
  ctx.strokeStyle = '#4a4a4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, 3);
  ctx.lineTo(12, 13);
  ctx.lineTo(9, 20);
  ctx.lineTo(17, 29);
  ctx.moveTo(12, 13);
  ctx.lineTo(24, 10);
  ctx.lineTo(29, 18);
  ctx.moveTo(17, 29);
  ctx.lineTo(25, 22);
  ctx.stroke();
}

function drawGlitch(ctx: Ctx): void {
  ctx.fillStyle = '#d9d9d9';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < 32; y += 4) ctx.fillRect(0, y, 32, 1);
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(3, 6, 10, 3);
  ctx.fillRect(18, 15, 11, 3);
  ctx.fillRect(6, 24, 14, 3);
}

/** Drone: 2 frames of 32×32. */
function drawDrone(ctx: Ctx): void {
  for (let i = 0; i < 2; i++) {
    const ox = i * 32;
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(ox + 4, 4, i === 0 ? 24 : 12, 3);
    ctx.fillRect(ox + 15, 6, 2, 5);
    circle(ctx, ox + 16, 19, 10);
    ctx.fillStyle = '#d946ef';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    circle(ctx, ox + 16, 19, 4);
    ctx.fillStyle = '#fff1a8';
    ctx.fill();
    ctx.fillStyle = '#ff3a5c';
    ctx.fillRect(ox + 15, 18, 2, 2);
  }
}

function drawGem(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.beginPath();
  ctx.moveTo(12, 1);
  ctx.lineTo(22, 9);
  ctx.lineTo(12, 23);
  ctx.lineTo(2, 9);
  ctx.closePath();
  ctx.fillStyle = '#7ef2ff';
  ctx.fill();
  ctx.strokeStyle = '#0b3a52';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#e6ffff';
  ctx.beginPath();
  ctx.moveTo(12, 3);
  ctx.lineTo(17, 9);
  ctx.lineTo(12, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(11, 58, 82, 0.35)';
  ctx.fillRect(3, 9, 18, 1);
}

function drawCapsule(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 28);
  rounded(ctx, 2, 2, 24, 24, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#2b3442';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(4, 16, 20, 8);
}

/** ORACLE: an old terminal, 32×40. */
function drawOracle(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 40);
  rounded(ctx, 1, 1, 30, 26, 4);
  ctx.fillStyle = '#c9c2a7';
  ctx.fill();
  ctx.fillStyle = '#10261a';
  ctx.fillRect(5, 5, 22, 17);
  ctx.fillStyle = '#7ef29a';
  ctx.fillRect(8, 9, 4, 4);
  ctx.fillRect(20, 9, 4, 4);
  ctx.fillRect(10, 16, 12, 2);
  ctx.fillStyle = '#a39c82';
  ctx.fillRect(11, 27, 10, 5);
  ctx.fillRect(4, 32, 24, 6);
  ctx.fillStyle = '#7a7460';
  for (let x = 7; x < 26; x += 4) ctx.fillRect(x, 34, 2, 2);
}

/**
 * The Corruptor: a 128×104 horned virus with a jagged maw and glowing cracks.
 * Its pupils (which track Bit) and its core are drawn separately.
 */
function drawBoss(ctx: Ctx): void {
  ctx.clearRect(0, 0, 128, 104);
  const cx = 64;
  const cy = 56;
  // Horns.
  ctx.fillStyle = '#2a0610';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 18, cy - 30);
    ctx.quadraticCurveTo(cx + dir * 40, cy - 46, cx + dir * 34, cy - 56);
    ctx.lineTo(cx + dir * 30, cy - 34);
    ctx.closePath();
    ctx.fill();
  }
  // Spikes all around.
  ctx.fillStyle = '#4a0a1a';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const r1 = 38;
    const r2 = i % 2 === 0 ? 58 : 50;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - 0.16) * r1, cy + Math.sin(a - 0.16) * r1 * 0.85);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * 0.85);
    ctx.lineTo(cx + Math.cos(a + 0.16) * r1, cy + Math.sin(a + 0.16) * r1 * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  ctx.beginPath();
  ctx.ellipse(cx, cy, 44, 38, 0, 0, Math.PI * 2);
  const body = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, 46);
  body.addColorStop(0, '#b3203f');
  body.addColorStop(0.6, '#5c0b22');
  body.addColorStop(1, '#1c0309');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0d0205';
  ctx.stroke();
  // Glowing cracks.
  ctx.strokeStyle = '#ff3af2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy - 4);
  ctx.lineTo(cx - 24, cy + 2);
  ctx.lineTo(cx - 28, cy + 14);
  ctx.moveTo(cx + 30, cy - 18);
  ctx.lineTo(cx + 22, cy - 8);
  ctx.lineTo(cx + 34, cy + 6);
  ctx.moveTo(cx - 6, cy - 34);
  ctx.lineTo(cx + 2, cy - 24);
  ctx.stroke();
  // Angry brows and eye sockets.
  ctx.fillStyle = '#0d0205';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 8, cy - 8);
    ctx.lineTo(cx + dir * 32, cy - 18);
    ctx.lineTo(cx + dir * 30, cy - 4);
    ctx.lineTo(cx + dir * 10, cy);
    ctx.closePath();
    ctx.fill();
  }
  // Maw with teeth.
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy + 12);
  ctx.quadraticCurveTo(cx, cy + 38, cx + 26, cy + 12);
  ctx.quadraticCurveTo(cx, cy + 22, cx - 26, cy + 12);
  ctx.closePath();
  ctx.fillStyle = '#0d0205';
  ctx.fill();
  ctx.fillStyle = '#ffe9d6';
  for (let i = 0; i < 6; i++) {
    const tx = cx - 20 + i * 8;
    ctx.beginPath();
    ctx.moveTo(tx, cy + 15);
    ctx.lineTo(tx + 3, cy + 23);
    ctx.lineTo(tx + 6, cy + 15);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const tx = cx - 16 + i * 8;
    ctx.beginPath();
    ctx.moveTo(tx, cy + 29);
    ctx.lineTo(tx + 3, cy + 22);
    ctx.lineTo(tx + 6, cy + 29);
    ctx.closePath();
    ctx.fill();
  }
  // Corrupted pixel blocks dripping off the body.
  ctx.fillStyle = '#ff3a5c';
  ctx.fillRect(cx - 40, cy + 22, 6, 6);
  ctx.fillRect(cx + 36, cy + 16, 5, 5);
  ctx.fillRect(cx + 26, cy + 34, 4, 4);
}

function drawBossCore(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.beginPath();
  ctx.moveTo(16, 1);
  ctx.lineTo(31, 16);
  ctx.lineTo(16, 31);
  ctx.lineTo(1, 16);
  ctx.closePath();
  ctx.fillStyle = '#7ef2ff';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  circle(ctx, 16, 16, 5);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function drawBomb(ctx: Ctx): void {
  ctx.clearRect(0, 0, 18, 18);
  circle(ctx, 9, 10, 7);
  ctx.fillStyle = '#2a0610';
  ctx.fill();
  ctx.fillStyle = '#ff3a5c';
  ctx.fillRect(7, 8, 4, 4);
  ctx.fillStyle = '#fff1a8';
  ctx.fillRect(8, 0, 2, 4);
}

function drawShockwave(ctx: Ctx): void {
  ctx.clearRect(0, 0, 40, 28);
  const g = ctx.createLinearGradient(0, 28, 0, 0);
  g.addColorStop(0, 'rgba(255, 58, 92, 0.95)');
  g.addColorStop(1, 'rgba(255, 58, 92, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.quadraticCurveTo(20, -6, 40, 28);
  ctx.closePath();
  ctx.fill();
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);

  // Decodify: Corrupted Signal
  makeCanvas(scene, TEX.bit, BIT_FRAME_SIZE * 3, BIT_FRAME_SIZE, drawBit);
  addStripFrames(scene, TEX.bit, 3, BIT_FRAME_SIZE);
  makeCanvas(scene, TEX.blockRetro, 32, 32, (ctx) => drawBlockRetro(ctx, false));
  makeCanvas(scene, TEX.blockRetroTop, 32, 32, (ctx) => drawBlockRetro(ctx, true));
  makeCanvas(scene, TEX.onewayRetro, 32, 32, drawOnewayRetro);
  makeCanvas(scene, TEX.ring, 40, 40, drawRing);
  makeCanvas(scene, TEX.lock, 24, 24, drawLock);
  makeCanvas(scene, TEX.checkpoint, 64, 48, drawCheckpoint);
  addStripFrames(scene, TEX.checkpoint, 2, 32, 48);
  makeCanvas(scene, TEX.padSmall, 32, 16, (ctx) => drawPad(ctx, 'small'));
  makeCanvas(scene, TEX.padNormal, 32, 16, (ctx) => drawPad(ctx, 'normal'));
  makeCanvas(scene, TEX.padBig, 32, 16, (ctx) => drawPad(ctx, 'big'));
  makeCanvas(scene, TEX.cracked, 32, 32, drawCracked);
  makeCanvas(scene, TEX.glitch, 32, 32, drawGlitch);
  makeCanvas(scene, TEX.drone, 64, 32, drawDrone);
  addStripFrames(scene, TEX.drone, 2, 32);
  makeCanvas(scene, TEX.gem, 24, 24, drawGem);
  makeCanvas(scene, TEX.capsule, 28, 28, drawCapsule);
  makeCanvas(scene, TEX.oracle, 32, 40, drawOracle);
  makeCanvas(scene, TEX.boss, 128, 104, drawBoss);
  makeCanvas(scene, TEX.bossCore, 32, 32, drawBossCore);
  makeCanvas(scene, TEX.bomb, 18, 18, drawBomb);
  makeCanvas(scene, TEX.shockwave, 40, 28, drawShockwave);
}

function addStripFrames(
  scene: Phaser.Scene,
  key: string,
  count: number,
  size: number,
  height = size,
): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, height);
  }
}
