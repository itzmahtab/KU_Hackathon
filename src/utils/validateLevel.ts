import { EMPTY_CHARS, TILE_KINDS, kindForChar } from '../data/legend';
import type { LevelDef, SpawnSpec, TileKind } from '../types';
import { isUpgradeId } from '../systems/Upgrades';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const MAX_SIZE = 400;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Structural validation for a level, shared by the CLI (`npm run validate`)
 * and the unit tests.
 *
 * The goal is to catch the mistakes that actually happen when authoring maps:
 * ragged rows, an unknown legend character, a spawn inside a wall, or a level
 * with no goal.
 */
export function validateLevel(raw: unknown, source = '<level>'): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fail = (message: string) => errors.push(`${source}: ${message}`);
  const warn = (message: string) => warnings.push(`${source}: ${message}`);

  if (!isRecord(raw)) {
    fail('level must be an object');
    return { errors, warnings };
  }

  const level = raw as Partial<LevelDef>;

  if (typeof level.id !== 'string' || level.id.trim() === '') {
    fail('`id` must be a non-empty string');
  }
  if (typeof level.name !== 'string' || level.name.trim() === '') {
    fail('`name` must be a non-empty string');
  }
  if (!isFiniteNumber(level.world)) {
    fail('`world` must be a number');
  }
  if (level.tileSize !== undefined && (!isFiniteNumber(level.tileSize) || level.tileSize <= 0)) {
    fail('`tileSize` must be a positive number when provided');
  }

  // ---- map -------------------------------------------------------------
  if (!Array.isArray(level.map) || level.map.length === 0) {
    fail('`map` must be a non-empty array of strings');
    return { errors, warnings };
  }

  const rows = level.map;
  if (rows.some((row) => typeof row !== 'string')) {
    fail('every entry in `map` must be a string');
    return { errors, warnings };
  }

  const width = rows[0].length;
  const height = rows.length;
  if (width === 0) fail('`map` rows must not be empty');
  if (width > MAX_SIZE || height > MAX_SIZE) fail(`\`map\` is too large (max ${MAX_SIZE})`);
  rows.forEach((row, y) => {
    if (row.length !== width) {
      fail(`map row ${y} is ${row.length} chars, expected ${width} (all rows must match)`);
    }
  });

  // ---- legend ----------------------------------------------------------
  if (!isRecord(level.legend)) {
    fail('`legend` must be an object mapping characters to tile kinds');
  } else {
    for (const [char, kind] of Object.entries(level.legend)) {
      if (char.length !== 1) fail(`legend key "${char}" must be a single character`);
      if (!TILE_KINDS.includes(kind as TileKind)) {
        fail(`legend "${char}" has unknown tile kind "${String(kind)}"`);
      }
    }
  }

  if (!isRecord(level.legend) || !isRecord(level.playerStart)) {
    return { errors, warnings };
  }

  // ---- unknown characters in the map -----------------------------------
  const allowed = new Set([...EMPTY_CHARS, ...Object.keys(level.legend)]);
  const unknown = new Set<string>();
  for (const row of rows) {
    for (const char of row) {
      if (!allowed.has(char)) unknown.add(char);
    }
  }
  unknown.forEach((char) => fail(`map uses "${char}" but the legend does not define it`));

  // ---- spawn -----------------------------------------------------------
  const start = level.playerStart as { x: number; y: number };
  if (!isFiniteNumber(start.x) || !isFiniteNumber(start.y)) {
    fail('`playerStart.x/y` must be numbers');
  } else if (start.x < 0 || start.y < 0 || start.x >= width || start.y >= height) {
    fail('`playerStart` is outside the map');
  } else {
    const startChar = rows[Math.floor(start.y)]?.[Math.floor(start.x)] ?? '.';
    if (kindForChar(level as LevelDef, startChar) === 'solid') {
      fail('`playerStart` is inside a solid tile');
    }
  }

  // ---- objects ---------------------------------------------------------
  const objects = level.objects ?? [];
  if (!Array.isArray(objects)) {
    fail('`objects` must be an array when provided');
  } else {
    const goals: SpawnSpec[] = [];
    objects.forEach((object, index) => {
      if (!isRecord(object)) {
        fail(`objects[${index}] must be an object`);
        return;
      }
      if (typeof object.type !== 'string' || object.type.trim() === '') {
        fail(`objects[${index}] needs a string \`type\``);
        return;
      }
      if (!isFiniteNumber(object.x) || !isFiniteNumber(object.y)) {
        fail(`objects[${index}] (${object.type}) needs numeric \`x\` and \`y\``);
        return;
      }
      if (object.x < 0 || object.y < 0 || object.x >= width || object.y >= height) {
        warn(`objects[${index}] (${object.type}) is outside the map`);
      }
      if (object.type === 'goal') goals.push(object as SpawnSpec);
    });

    if (goals.length === 0) {
      fail('level has no `goal` object — it can never be completed');
    } else if (goals.length > 1) {
      warn(`level has ${goals.length} goals; only the first one matters`);
    }

    validateDecodify(level, objects.filter(isRecord) as SpawnSpec[], goals, fail, warn);
  }

  return { errors, warnings };
}

const KNOWN_THEMES = ['meadow', 'cave', 'dusk', 'lcd', 'amber', 'alert'];
const SIZES = ['small', 'normal', 'big'];
const POWERS = ['shield', 'overclock', 'magnet', 'titan'];

/**
 * Rules for the Decodify: Corrupted Signal objects. Most of them exist to
 * stop softlocks: a locked gate that can never open, a ring whose letter is
 * not in the word, a code word with no rings.
 */
function validateDecodify(
  level: Partial<LevelDef>,
  objects: SpawnSpec[],
  goals: SpawnSpec[],
  fail: (message: string) => void,
  warn: (message: string) => void,
): void {
  if (level.theme !== undefined && !KNOWN_THEMES.includes(String(level.theme))) {
    warn(`unknown theme "${String(level.theme)}" falls back to meadow`);
  }
  if (level.upgrade !== undefined && !isUpgradeId(level.upgrade)) {
    fail(`\`upgrade\` "${String(level.upgrade)}" is not a known upgrade`);
  }
  if (
    level.hints !== undefined &&
    (!Array.isArray(level.hints) || level.hints.some((h) => typeof h !== 'string'))
  ) {
    fail('`hints` must be an array of strings');
  }
  if (level.par !== undefined && (!isFiniteNumber(level.par) || level.par <= 0)) {
    fail('`par` must be a positive number of seconds');
  }

  const code = typeof level.code === 'string' ? level.code.toUpperCase() : undefined;
  if (level.code !== undefined && (!code || !/^[A-Z0-9]{1,12}$/.test(code))) {
    fail('`code` must be 1-12 letters or digits');
  }

  const rings = objects.filter((o) => o.type === 'ring');
  const seen = new Set<number>();
  rings.forEach((ring) => {
    const index = ring.index;
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
      fail(`ring at (${ring.x}, ${ring.y}) needs an integer \`index\``);
      return;
    }
    if (seen.has(index)) fail(`two rings share index ${index}`);
    seen.add(index);
    if (typeof ring.letter !== 'string' || ring.letter.length !== 1) {
      fail(`ring ${index} needs a one-character \`letter\``);
    } else if (code && code[index] !== ring.letter.toUpperCase()) {
      fail(
        `ring ${index} has letter "${ring.letter}" but code "${code}" has "${code[index] ?? '(nothing)'}" there`,
      );
    }
  });
  if (rings.length > 0 && !code) fail('level has rings but no `code` word');
  if (code && rings.length !== code.length) {
    fail(`code "${code}" has ${code.length} letters but the level has ${rings.length} rings`);
  }

  const bosses = objects.filter((o) => o.type === 'boss.corruptor');
  if (bosses.length > 1) fail('only one `boss.corruptor` per level');

  if (goals[0]?.locked === true && rings.length === 0 && bosses.length === 0) {
    fail('the goal is `locked` but there are no rings or boss to unlock it (softlock)');
  }

  for (const object of objects) {
    if (object.type === 'pad.size' && !SIZES.includes(String(object.to))) {
      fail(`pad.size at (${object.x}, ${object.y}) needs \`to\`: small, normal or big`);
    }
    if (object.type === 'powerup' && !POWERS.includes(String(object.kind))) {
      fail(`powerup at (${object.x}, ${object.y}) needs \`kind\`: shield, overclock or magnet`);
    }
    if (object.type === 'zone.stream' && !(Number(object.w) > 0 && Number(object.h) > 0)) {
      fail(`zone.stream at (${object.x}, ${object.y}) needs positive \`w\` and \`h\``);
    }
  }

  const gems = objects.filter((o) => o.type === 'gem.root');
  if (gems.length > 1) warn('more than one gem.root: only one gem per level is counted');
}

/** Throws if a level is invalid. Convenient at runtime and in tests. */
export function assertValidLevel(raw: unknown, source = '<level>'): void {
  const { errors } = validateLevel(raw, source);
  if (errors.length > 0) {
    throw new Error(`Invalid level:\n${errors.join('\n')}`);
  }
}
