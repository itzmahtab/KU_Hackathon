/**
 * Generated Sectors: schema-validated procedural rooms (AI bonus track).
 *
 * The model never draws tiles. It writes a small **Sector Plan** (name, code
 * word, theme, a list of segment kinds from a fixed vocabulary, ORACLE's
 * briefing). The plan is checked against a strict schema; then the game
 * assembles it from hand-made, known-good segments, so every generated level
 * is reachable with basic jumps only. The result still goes through
 * `validateLevel` before it is registered.
 *
 *   model decides:  name, code word, theme, pacing (segment order), dialogue
 *   game guarantees: a valid, beatable level, with or without the model
 *
 * Offline-first: with no AI (or a bad reply, after one retry with the errors
 * in the prompt) a seeded generator writes the plan instead. The same seed
 * always gives the same level, and the last good AI plan for a seed is cached
 * in localStorage so a judge can replay it instantly.
 */
import { askJson } from '@/ai/client';
import { aiConfigured, sanitizeLines } from '@/ai/oracle';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, SpawnSpec, ThemeName } from '@/types';

export const SEGMENT_KINDS = [
  'flat',
  'gap',
  'spikes',
  'step',
  'ledge',
  'spring',
  'walker',
  'drone',
  'mover',
  'capsule',
] as const;
export type SegmentKind = (typeof SEGMENT_KINDS)[number];

export const SECTOR_THEMES = ['lcd', 'amber', 'alert'] as const;
type SectorTheme = (typeof SECTOR_THEMES)[number];

export interface SectorPlan {
  name: string;
  code: string;
  theme: SectorTheme;
  segments: SegmentKind[];
  oracle: string[];
}

export interface GeneratedSector {
  level: LevelDef;
  plan: SectorPlan;
  seed: number;
  /** Where the plan came from. */
  source: 'ai' | 'cached' | 'offline';
}

export const MIN_SEGMENTS = 6;
export const MAX_SEGMENTS = 10;
const CACHE_KEY = 'decodify.sectors.v1';
/** Generation is player-initiated, so it may take longer than a hint. */
const GENERATE_TIMEOUT_MS = 12_000;

/* --------------------------------------------------------------- schema */

/** Every reason `value` is not a usable Sector Plan. Empty means valid. */
export function planErrors(value: unknown): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return ['reply must be one JSON object'];
  }
  const plan = value as Record<string, unknown>;
  const errors: string[] = [];
  if (typeof plan.name !== 'string' || !/^[A-Za-z0-9 '\-]{3,24}$/.test(plan.name.trim())) {
    errors.push('"name" must be 3-24 letters, digits or spaces');
  }
  if (typeof plan.code !== 'string' || !/^[A-Z]{3,6}$/.test(plan.code)) {
    errors.push('"code" must be ONE uppercase English word of 3-6 letters (A-Z only)');
  }
  if (!SECTOR_THEMES.includes(plan.theme as SectorTheme)) {
    errors.push(`"theme" must be one of ${SECTOR_THEMES.join(', ')}`);
  }
  const segments = plan.segments;
  if (!Array.isArray(segments)) {
    errors.push('"segments" must be an array');
  } else {
    if (segments.length < MIN_SEGMENTS || segments.length > MAX_SEGMENTS) {
      errors.push(`"segments" must have ${MIN_SEGMENTS}-${MAX_SEGMENTS} entries`);
    }
    const bad = segments.filter((s) => !SEGMENT_KINDS.includes(s as SegmentKind));
    if (bad.length > 0) errors.push(`unknown segments: ${bad.map(String).join(', ')}`);
  }
  if (
    !Array.isArray(plan.oracle) ||
    plan.oracle.length < 1 ||
    plan.oracle.length > 3 ||
    plan.oracle.some((line) => typeof line !== 'string')
  ) {
    errors.push('"oracle" must be 1-3 short strings');
  }
  return errors;
}

export function isSectorPlan(value: unknown): value is SectorPlan {
  return planErrors(value).length === 0;
}

/* ------------------------------------------------------ seeded fallback */

/** mulberry32: a tiny, deterministic PRNG. */
export function rng(seed: number): () => number {
  // Scramble the seed first so neighbouring seeds look nothing alike.
  let a = Math.imul((seed ^ 0x9e3779b9) >>> 0, 0x85ebca6b) >>> 0;
  a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = ['BYTE', 'NODE', 'PING', 'LOOP', 'HEX', 'BOOT', 'CACHE', 'PIXEL', 'SYNC', 'ROUTE'];
const PLACES = ['Relay', 'Buffer', 'Junction', 'Cache', 'Uplink', 'Kernel', 'Socket', 'Array'];
const MOODS = ['Static', 'Silent', 'Broken', 'Hidden', 'Looping', 'Frozen', 'Lost', 'Echo'];

/** A plan written by the game itself: what you get with no AI. */
export function fallbackPlan(seed: number): SectorPlan {
  const rand = rng(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const count = MIN_SEGMENTS + Math.floor(rand() * (MAX_SEGMENTS - MIN_SEGMENTS + 1));
  // Start gentle, then let anything in.
  const gentle: SegmentKind[] = ['flat', 'gap', 'step', 'ledge'];
  const segments: SegmentKind[] = [pick(gentle)];
  while (segments.length < 2) {
    const next = pick(gentle);
    if (next !== segments[0]) segments.push(next);
  }
  while (segments.length < count) {
    const next = pick(SEGMENT_KINDS);
    if (next !== segments[segments.length - 1]) segments.push(next);
  }
  const code = pick(WORDS);
  return {
    name: `${pick(MOODS)} ${pick(PLACES)}`,
    code,
    theme: pick(SECTOR_THEMES),
    segments,
    oracle: [
      `Sector ${seed} compiled locally. No model, no problem.`,
      `The word here has ${code.length} letters. Go get them.`,
    ],
  };
}

/* ------------------------------------------------------------ assembler */

const HEIGHT = 17;
/** The row Bit and ground objects stand on (ground is rows 15-16). */
const STAND = 14;

interface Segment {
  width: number;
  /** Paint this segment starting at column `x`. */
  paint(grid: string[][], objects: SpawnSpec[], x: number): void;
  /** Where a ring can sit, relative to the segment. */
  ring: { dx: number; y: number };
}

function fill(grid: string[][], x0: number, y0: number, w: number, h: number, ch: string): void {
  for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) grid[y][x] = ch;
}

function coins(objects: SpawnSpec[], x0: number, y: number, n: number): void {
  for (let i = 0; i < n; i += 1) objects.push({ type: 'coin', x: x0 + i, y });
}

/** Known-good building blocks. Each is beatable with a plain jump. */
const SEGMENTS: Record<SegmentKind, Segment> = {
  flat: {
    width: 5,
    paint: (_g, o, x) => coins(o, x + 1, STAND - 1, 3),
    ring: { dx: 2, y: STAND - 3 },
  },
  gap: {
    width: 6,
    paint: (g, o, x) => {
      fill(g, x + 2, STAND + 1, 3, 2, '.');
      coins(o, x + 2, STAND - 3, 3);
    },
    ring: { dx: 3, y: STAND - 2 },
  },
  spikes: {
    width: 6,
    paint: (g, o, x) => {
      fill(g, x + 2, STAND, 2, 1, '^');
      coins(o, x + 2, STAND - 3, 2);
    },
    ring: { dx: 3, y: STAND - 3 },
  },
  step: {
    width: 7,
    paint: (g, o, x) => {
      fill(g, x + 2, STAND - 1, 3, 2, '#');
      coins(o, x + 2, STAND - 2, 3);
    },
    ring: { dx: 3, y: STAND - 4 },
  },
  ledge: {
    width: 7,
    paint: (g, o, x) => {
      fill(g, x + 1, STAND - 2, 5, 1, '=');
      coins(o, x + 1, STAND - 3, 5);
    },
    ring: { dx: 3, y: STAND - 5 },
  },
  spring: {
    width: 7,
    paint: (g, o, x) => {
      g[STAND][x + 1] = 'S';
      fill(g, x + 3, STAND - 7, 3, 1, '=');
      coins(o, x + 3, STAND - 8, 3);
    },
    ring: { dx: 4, y: STAND - 3 },
  },
  walker: {
    width: 7,
    paint: (_g, o, x) => {
      o.push({ type: 'enemy.walker', x: x + 4, y: STAND });
      coins(o, x + 1, STAND - 1, 2);
    },
    ring: { dx: 2, y: STAND - 3 },
  },
  drone: {
    width: 7,
    paint: (_g, o, x) => {
      o.push({ type: 'enemy.drone', x: x + 1, y: STAND - 4, dx: 3, dy: 0, speed: 55 });
      coins(o, x + 1, STAND - 1, 4);
    },
    ring: { dx: 6, y: STAND - 3 },
  },
  mover: {
    width: 8,
    paint: (g, o, x) => {
      fill(g, x + 2, STAND + 1, 4, 2, '.');
      o.push({ type: 'platform.moving', x: x + 3, y: STAND - 1, dx: 2, dy: 0, speed: 60 });
    },
    ring: { dx: 4, y: STAND - 3 },
  },
  capsule: {
    width: 5,
    paint: (_g, o, x) => o.push({ type: 'powerup', x: x + 2, y: STAND - 2, kind: 'shield' }),
    ring: { dx: 3, y: STAND - 3 },
  },
};

const START_W = 7;
const END_W = 7;

/** Turn a (validated) plan into a level. Pure and deterministic. */
export function buildSector(plan: SectorPlan, seed: number): LevelDef {
  const width =
    START_W + END_W + plan.segments.reduce((sum, kind) => sum + SEGMENTS[kind].width, 0);
  const grid = Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: width }, () => (y > STAND ? '#' : '.')),
  );
  fill(grid, 0, 0, 1, HEIGHT, '#');
  fill(grid, width - 1, 0, 1, HEIGHT, '#');

  const objects: SpawnSpec[] = [
    {
      type: 'npc.oracle',
      x: 4,
      y: STAND,
      name: 'ORACLE',
      lines: plan.oracle,
    },
  ];

  // Rings go into evenly spread segments, in order, so the word decodes
  // left to right.
  const code = plan.code.toUpperCase();
  const ringAt = new Map<number, number>();
  for (let i = 0; i < code.length; i += 1) {
    const slot = Math.floor(((i + 0.5) * plan.segments.length) / code.length);
    ringAt.set(slot, i);
  }

  let x = START_W;
  const middle = Math.floor(plan.segments.length / 2);
  plan.segments.forEach((kind, index) => {
    const segment = SEGMENTS[kind];
    segment.paint(grid, objects, x);
    const letter = ringAt.get(index);
    if (letter !== undefined) {
      objects.push({
        type: 'ring',
        x: x + segment.ring.dx,
        y: segment.ring.y,
        index: letter,
        letter: code[letter],
      });
    }
    if (index === middle) objects.push({ type: 'checkpoint', x, y: STAND });
    x += segment.width;
  });
  objects.push({ type: 'goal', x: x + 3, y: STAND, locked: true });

  return {
    id: sectorId(seed),
    world: 9,
    name: plan.name.trim(),
    theme: plan.theme as ThemeName,
    code,
    playerStart: { x: 2, y: STAND },
    par: 20 + plan.segments.length * 5,
    hint: `Generated sector #${seed}. Decode ${code.length} letters to open the gate.`,
    hints: [
      'Every ring floats over a segment: jump up through it.',
      'Missed a letter? The gate stays shut. Roll back and look up.',
    ],
    legend: { '#': 'solid', '=': 'oneway', '^': 'spike', S: 'spring' },
    map: grid.map((row) => row.join('')),
    objects,
  };
}

export function sectorId(seed: number): string {
  return `sector-${seed}`;
}

export function isSectorId(id: string): boolean {
  return id.startsWith('sector-');
}

/* ------------------------------------------------------------- AI + cache */

const SYSTEM = [
  'You plan bonus rooms for Decodify, a retro platformer. Bit is a ball of data;',
  'The Corruptor is the virus. Reply with ONE JSON object and nothing else:',
  '{ "name": string (3-24 chars, a moody network place name),',
  '  "code": string (ONE uppercase English computing word, 3-6 letters, A-Z only),',
  `  "theme": one of ${SECTOR_THEMES.map((t) => `"${t}"`).join(', ')},`,
  `  "segments": array of ${MIN_SEGMENTS}-${MAX_SEGMENTS} items from`,
  `     [${SEGMENT_KINDS.map((s) => `"${s}"`).join(', ')}],`,
  '  "oracle": 1-3 short lines (under 70 chars) ORACLE says at the entrance }',
  'Pace it: start with gentle segments (flat, gap, step, ledge), build up, avoid repeats.',
  'Example: {"name":"Dead Relay","code":"PING","theme":"amber",',
  '"segments":["flat","gap","ledge","walker","spikes","mover","drone"],',
  '"oracle":["This relay died mid-sentence.","Finish its word for it."]}',
].join('\n');

function readCache(): Record<string, SectorPlan> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CACHE_KEY) : null;
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SectorPlan>) : {};
  } catch {
    return {};
  }
}

function writeCache(seed: number, plan: SectorPlan): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cache = readCache();
    cache[String(seed)] = plan;
    // Keep the cache small: the 12 newest seeds.
    const keys = Object.keys(cache);
    for (const key of keys.slice(0, Math.max(0, keys.length - 12))) delete cache[key];
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Quota or private mode: the cache is a nice-to-have.
  }
}

/** Clean model text before it reaches the screen. */
function tidy(plan: SectorPlan): SectorPlan {
  const oracle = sanitizeLines(plan.oracle);
  return {
    ...plan,
    name: plan.name.trim(),
    oracle: oracle.length > 0 ? oracle : ['Sector online. Decode it.'],
  };
}

/** Ask the model for a plan: one retry with the schema errors, else null. */
async function askPlan(seed: number): Promise<SectorPlan | null> {
  let feedback = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let rejected: string[] = [];
    const prompt =
      `Plan bonus sector #${seed}. Difficulty ${1 + (seed % 3)} of 3.` +
      (feedback ? `\nYour last reply was rejected: ${feedback}. Fix exactly those problems.` : '');
    const plan = await askJson<SectorPlan>(
      prompt,
      (value): value is SectorPlan => {
        rejected = planErrors(value);
        return rejected.length === 0;
      },
      { system: SYSTEM, temperature: 0.9 },
    );
    if (plan) return tidy(plan);
    if (rejected.length === 0) return null; // network failure, not a bad plan
    feedback = rejected.join('; ');
  }
  return null;
}

function finish(plan: SectorPlan, seed: number, source: GeneratedSector['source']) {
  const level = buildSector(plan, seed);
  if (validateLevel(level, level.id).errors.length > 0) return null;
  return { level, plan, seed, source } satisfies GeneratedSector;
}

/**
 * Make the sector for `seed`. Never throws, never hangs: AI → cached AI plan
 * → seeded offline plan. `fresh` skips the cache and asks the model again.
 */
export async function generateSector(seed: number, fresh = false): Promise<GeneratedSector> {
  const cached = readCache()[String(seed)];
  if (!fresh && cached && isSectorPlan(cached)) {
    const hit = finish(cached, seed, 'cached');
    if (hit) return hit;
  }

  if (aiConfigured()) {
    const plan = await Promise.race([
      askPlan(seed).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), GENERATE_TIMEOUT_MS)),
    ]);
    const made = plan ? finish(plan, seed, 'ai') : null;
    if (made) {
      writeCache(seed, made.plan);
      return made;
    }
    if (cached && isSectorPlan(cached)) {
      const hit = finish(cached, seed, 'cached');
      if (hit) return hit;
    }
  }

  // The seeded plan always builds a valid level (see tests/unit/sector.test.ts).
  const offline = finish(fallbackPlan(seed), seed, 'offline');
  if (offline) return offline;
  throw new Error(`sector ${seed}: fallback plan failed validation`);
}
