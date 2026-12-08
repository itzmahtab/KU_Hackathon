import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { createEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import { Spring } from '@/entities/Spring';
import { Spikes } from '@/entities/Spikes';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { Goal } from '@/entities/Goal';
import { resolveTheme } from '@/config/theme';
import type { LevelDef, SpawnSpec, TileKind } from '@/types';

/** Decides whether an object is spawned (checkpoints skip collected ones). */
export type SpawnFilter = (spec: SpawnSpec) => boolean;

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw tiles
 *  - build *merged* static bodies for solid and one-way runs
 *  - place objects through the entity registry
 *  - answer `isSolidAt()` for enemies and other systems
 *
 * It knows nothing about the player, HUD, or scoring.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;

  goal?: Goal;

  private solidGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
    private filter: SpawnFilter = () => true,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  /** Is the tile under this world position solid? Used for ledge detection. */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  /** Tile kind under a world position (null for empty). */
  kindAtWorld(px: number, py: number): TileKind | null {
    return this.kindAt(Math.floor(px / this.tileSize), Math.floor(py / this.tileSize));
  }

  /** Top edge (px) of the first solid or one-way tile at or below `py` in column `px`. */
  floorBelow(px: number, py: number): number {
    const col = Math.floor(px / this.tileSize);
    for (let row = Math.max(0, Math.floor(py / this.tileSize)); row < this.heightTiles; row++) {
      const kind = this.kindAt(col, row);
      if (kind === 'solid' || kind === 'oneway') return row * this.tileSize;
    }
    return this.heightPx;
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    // Retro themes use tinted pixel blocks instead of grass and dirt.
    const retro = resolveTheme(this.def.theme).retro;
    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            const exposedTop = this.kindAt(x, y - 1) !== 'solid';
            if (retro) {
              this.scene.add
                .image(px, py, exposedTop ? TEX.blockRetroTop : TEX.blockRetro)
                .setTint(retro.tile)
                .setDepth(DEPTH.tiles);
              if (exposedTop) {
                // A thin lit edge on walkable tops.
                this.scene.add
                  .rectangle(px, py - this.tileSize / 2 + 1, this.tileSize, 2, retro.oneway, 0.85)
                  .setDepth(DEPTH.tiles + 1);
              }
            } else {
              this.scene.add
                .image(px, py, exposedTop ? TEX.tileGrass : TEX.tileDirt)
                .setDepth(DEPTH.tiles);
            }
            break;
          }
          case 'oneway':
            if (retro) {
              this.scene.add
                .image(px, py, TEX.onewayRetro)
                .setTint(retro.oneway)
                .setDepth(DEPTH.oneway);
            } else {
              this.scene.add.image(px, py, TEX.tileOneway).setDepth(DEPTH.oneway);
            }
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
        }
      }
    }
  }

  /**
   * One body per contiguous run of tiles, not one per tile. Fewer bodies means
   * fewer collision checks and no "catching" on seams between tiles.
   */
  private buildBodies(): void {
    this.buildSolidRects();
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'oneway', true);
    }
  }

  /**
   * Solid tiles become rectangles: each row is split into runs, and runs with
   * the same start and end on consecutive rows are merged into one tall body.
   * A wall is then one body instead of a stack of 1-tile rows, so Bit can no
   * longer catch on the seams between rows while sliding or bouncing along it.
   */
  private buildSolidRects(): void {
    const open = new Map<string, { x1: number; x2: number; y1: number }>();
    const close = (rect: { x1: number; x2: number; y1: number }, yEnd: number) => {
      const size = this.tileSize;
      const width = (rect.x2 - rect.x1 + 1) * size;
      const height = (yEnd - rect.y1 + 1) * size;
      const body = this.scene.add.rectangle(
        rect.x1 * size + width / 2,
        rect.y1 * size + height / 2,
        width,
        height,
        0x000000,
        0,
      );
      this.scene.physics.add.existing(body, true);
      this.solids.add(body);
    };

    for (let y = 0; y <= this.heightTiles; y++) {
      const runs = new Set<string>();
      if (y < this.heightTiles) {
        let start = -1;
        for (let x = 0; x <= this.widthTiles; x++) {
          const solid = x < this.widthTiles && this.kindAt(x, y) === 'solid';
          if (solid && start < 0) start = x;
          if (!solid && start >= 0) {
            runs.add(`${start},${x - 1}`);
            start = -1;
          }
        }
      }
      // Close rectangles whose run does not continue on this row.
      for (const [key, rect] of open) {
        if (!runs.has(key)) {
          close(rect, y - 1);
          open.delete(key);
        }
      }
      for (const key of runs) {
        if (open.has(key)) continue;
        const [x1, x2] = key.split(',').map(Number);
        open.set(key, { x1, x2, y1: y });
      }
    }
  }

  private buildRunsInRow(y: number, kind: TileKind, oneWay: boolean): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;
      const cy = y * this.tileSize + this.tileSize / 2;

      const rect = this.scene.add.rectangle(cx, cy, width, this.tileSize, 0x000000, 0);
      this.scene.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        // Only the top face collides: jump up through it, stand on top.
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        this.solids.add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    for (const spec of this.def.objects ?? []) {
      if (!this.filter(spec)) continue;
      const world = {
        ...spec,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) continue;
      // Tile position, so checkpoints can remember which coins were taken.
      object.setData('spawnKey', `${spec.x},${spec.y}`);
      this.spawned.push(object);

      if (spec.type === 'goal') this.goal = object as Goal;
    }
  }
}
