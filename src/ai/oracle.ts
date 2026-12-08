/**
 * ORACLE: the AI feature of Decodify (optional AI bonus track).
 *
 * Three uses, all through `askLines` in src/ai/client.ts:
 *   1. the ORACLE terminal NPC says lines that react to how you are playing
 *   2. adaptive hints after 3 deaths in the same area
 *   3. The Corruptor's taunts, one per boss phase
 *
 * Offline-first: every call returns usable text even with no AI at all.
 * Order of preference: a fresh AI reply → the last good AI reply cached in
 * localStorage → the hand-written fallback from level JSON or this file.
 * Nothing in the game ever waits on the model: callers get a Promise and
 * apply the result only if the scene is still running.
 */
import { bus } from '@/core/EventBus';
import { aiConfig, askLines } from '@/ai/client';
import type { OracleStatus } from '@/types';

const CACHE_KEY = 'decodify.oracle.v1';
const MAX_LINES = 3;
const MAX_CHARS = 90;
/** How long a hint or taunt may take before the fallback is shown, ms. */
export const SOFT_TIMEOUT_MS = 4000;

let status: OracleStatus = 'offline';
let inFlight = false;

export function oracleStatus(): OracleStatus {
  return status;
}

/** Change the status and tell the badges, only when it actually changes. */
function setStatus(next: OracleStatus): void {
  if (next === status) return;
  status = next;
  bus.emit('oracle:status', { status: next });
}

/** Offline, with or without AI lines saved from an earlier online session. */
function offlineStatus(): OracleStatus {
  return Object.keys(readCache()).length > 0 ? 'cached' : 'offline';
}

const PROBE_EVERY_MS = 15_000;
const PROBE_TIMEOUT_MS = 4000;
let probing = false;
let watching = false;

/**
 * Ask the AI endpoint whether it is reachable right now (GET /models, which
 * costs no tokens) and update the status. Never throws.
 */
export async function probeAi(): Promise<OracleStatus> {
  if (!aiConfigured()) {
    setStatus(offlineStatus());
    return status;
  }
  if (probing) return status;
  probing = true;
  const { baseUrl, apiKey } = aiConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      signal: controller.signal,
    });
    setStatus(response.ok ? 'online' : offlineStatus());
  } catch {
    setStatus(offlineStatus());
  } finally {
    clearTimeout(timeout);
    probing = false;
  }
  return status;
}

/**
 * Keep the status honest: check once at start-up, then every 15 s while the
 * tab is visible, so stopping or starting FreeLLMAPI shows up on its own.
 */
export function startStatusWatch(): void {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  status = aiConfigured() ? 'checking' : offlineStatus();
  void probeAi();
  setInterval(() => {
    if (document.visibilityState === 'visible') void probeAi();
  }, PROBE_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void probeAi();
  });
}

/**
 * Is an AI endpoint configured at all? Dev builds use the Vite proxy; an
 * explicit `VITE_AI_BASE_URL` counts too; and builds made on Vercel have the
 * `api/llm.ts` proxy behind the same `/llm/v1` path (`__AI_PROXY__`, set in
 * vite.config.ts). Anywhere else a production build stays offline and makes
 * no network request.
 */
export function aiConfigured(): boolean {
  const env = import.meta.env ?? {};
  if (typeof env.VITE_AI_BASE_URL === 'string' && env.VITE_AI_BASE_URL.length > 0) return true;
  if (typeof __AI_PROXY__ !== 'undefined' && __AI_PROXY__) return true;
  return env.DEV === true;
}

/** Treat model output as untrusted: short, plain, no links or keys. */
export function sanitizeLines(lines: string[] | null | undefined): string[] {
  if (!lines) return [];
  return lines
    .map((line) =>
      line
        .replace(/["*_`#>]/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((line) => line.length > 0)
    .filter((line) => !/(https?:|www\.|\bapi[-_ ]?key\b|sk-|token)/i.test(line))
    .map((line) => (line.length > MAX_CHARS ? `${line.slice(0, MAX_CHARS - 1)}…` : line))
    .slice(0, MAX_LINES);
}

function readCache(): Record<string, string[]> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CACHE_KEY) : null;
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function writeCache(key: string, lines: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cache = readCache();
    cache[key] = lines;
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Quota or private mode: the cache is a nice-to-have.
  }
}

const SYSTEM = [
  'You are ORACLE, an old, dry-witted terminal inside the retro platformer Decodify.',
  'The player is Bit, a ball of data restoring a network corrupted by a virus called The Corruptor.',
  'Reply with short lines only: at most 3 lines, each under 80 characters, no lists, no emojis.',
].join(' ');

/**
 * Ask the model, falling back to the cache, then to `fallback`.
 * Never throws, never runs two requests at once.
 */
async function lines(cacheKey: string, prompt: string, fallback: string[]): Promise<string[]> {
  const cached = readCache()[cacheKey];
  if (!aiConfigured() || inFlight) {
    // Busy with another request: answer from cache, but do not claim we are
    // offline (the status watcher knows better).
    if (!aiConfigured()) setStatus(offlineStatus());
    return cached?.length ? cached : fallback;
  }

  inFlight = true;
  try {
    const reply = sanitizeLines(await askLines(prompt, { system: SYSTEM, temperature: 0.8 }));
    if (reply.length > 0) {
      writeCache(cacheKey, reply);
      setStatus('online');
      return reply;
    }
  } catch {
    // ask() already returns null on failure; this is belt and braces.
  } finally {
    inFlight = false;
  }
  setStatus(offlineStatus());
  return cached?.length ? cached : fallback;
}

/** Resolve within `ms` with whatever is ready: the AI reply or the fallback. */
export function withSoftTimeout<T>(
  promise: Promise<T>,
  fallback: T,
  ms = SOFT_TIMEOUT_MS,
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export interface RunContext {
  levelId: string;
  levelName: string;
  deaths: number;
  seconds: number;
  wordLength: number;
  upgrades: string[];
}

/** Lines for the ORACLE terminal NPC. */
export function oracleLines(ctx: RunContext, fallback: string[]): Promise<string[]> {
  const prompt =
    `Level "${ctx.levelName}". The player has died ${ctx.deaths} times and spent ${ctx.seconds}s here. ` +
    `The hidden code word has ${ctx.wordLength} letters. Abilities: ${ctx.upgrades.join(', ') || 'none yet'}. ` +
    'Greet Bit and give one encouraging, slightly sarcastic remark about their progress.';
  return lines(`npc:${ctx.levelId}`, prompt, fallback);
}

/** One adaptive hint after repeated deaths in the same place. */
export async function oracleHint(
  ctx: RunContext,
  situation: string,
  fallback: string,
): Promise<string> {
  const prompt =
    `Bit keeps failing in "${ctx.levelName}" (${ctx.deaths} deaths). ${situation} ` +
    `Abilities: ${ctx.upgrades.join(', ') || 'none'}. Give ONE practical hint in under 80 characters.`;
  const reply = await withSoftTimeout(lines(`hint:${ctx.levelId}`, prompt, [fallback]), [fallback]);
  return reply[0] ?? fallback;
}

/** The Corruptor's taunt for a boss phase. */
export async function bossTaunt(phase: number, fallback: string): Promise<string> {
  const prompt =
    `You are now The Corruptor, a smug computer virus boss. It is phase ${phase} of 3 of the fight. ` +
    'Say ONE menacing, funny taunt to Bit in under 60 characters.';
  const reply = await withSoftTimeout(lines(`boss:${phase}`, prompt, [fallback]), [fallback], 3000);
  return reply[0] ?? fallback;
}
