import { registerEntity } from '@/core/Registry';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { Walker } from '@/entities/enemies/Walker';
import { GAME } from '@/config/game';
import { Checkpoint } from '@/entities/Checkpoint';
import { CrackedBlock } from '@/entities/CrackedBlock';
import { GlitchBlock } from '@/entities/GlitchBlock';
import { Oracle } from '@/entities/Oracle';
import { isPowerKind, PowerCapsule } from '@/entities/PowerCapsule';
import { Ring } from '@/entities/Ring';
import { RootGem } from '@/entities/RootGem';
import { isBallSize, SizePad } from '@/entities/SizePad';
import { Stream } from '@/entities/Stream';
import { Corruptor } from '@/entities/boss/Corruptor';
import { Drone } from '@/entities/enemies/Drone';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */
/*  Decodify: Corrupted Signal. Every type below is documented in          */
/*  docs/LEVEL_FORMAT.md and checked by `npm run validate`.                */

registerEntity('ring', (scene, spec) => {
  return new Ring(scene, spec.x, spec.y, Number(spec.index ?? 0), String(spec.letter ?? '?'));
});

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity('pad.size', (scene, spec) => {
  return new SizePad(scene, spec.x, spec.y, isBallSize(spec.to) ? spec.to : 'normal');
});

registerEntity('zone.stream', (scene, spec) => {
  // Placed by the top-left tile; the loader gave us that tile's centre.
  const half = GAME.TILE_SIZE / 2;
  return new Stream(scene, spec.x - half, spec.y - half, Number(spec.w ?? 2), Number(spec.h ?? 4));
});

registerEntity('block.cracked', (scene, spec) => new CrackedBlock(scene, spec.x, spec.y));

registerEntity('block.glitch', (scene, spec) => {
  return new GlitchBlock(scene, spec.x, spec.y, spec.always === true, Number(spec.offset ?? 0));
});

registerEntity('enemy.drone', (scene, spec) => {
  return new Drone(
    scene,
    spec.x,
    spec.y,
    Number(spec.dx ?? 0),
    Number(spec.dy ?? 0),
    Number(spec.speed ?? 70),
  );
});

registerEntity('gem.root', (scene, spec) => new RootGem(scene, spec.x, spec.y));

registerEntity('powerup', (scene, spec) => {
  return new PowerCapsule(scene, spec.x, spec.y, isPowerKind(spec.kind) ? spec.kind : 'shield');
});

registerEntity('npc.oracle', (scene, spec) => {
  return new Oracle(
    scene,
    spec.x,
    spec.y,
    String(spec.name ?? 'ORACLE'),
    Array.isArray(spec.lines) ? spec.lines.map(String) : ['...signal weak...'],
  );
});

registerEntity('boss.corruptor', (scene, spec) => {
  return new Corruptor(scene, spec.x, spec.y, Math.max(3, Number(spec.hp ?? 9)));
});
