/**
 * Vercel serverless AI proxy: makes ORACLE work on the hosted build.
 *
 * In `npm run dev`, Vite proxies `/llm/v1/*` to a local gateway (FreeLLMAPI).
 * On Vercel, `vercel.json` rewrites the same `/llm/v1/*` paths here, so the
 * game code is identical in both places. The key lives only in Vercel's
 * server-side environment variables, never in the browser bundle:
 *
 *   AI_BASE_URL  OpenAI-compatible base URL, e.g. https://openrouter.ai/api/v1
 *   AI_API_KEY   the provider key (set in the Vercel dashboard, not in git)
 *   AI_MODEL     model id to force (optional; defaults to "auto")
 *
 * Without AI_BASE_URL + AI_API_KEY, `/llm/v1/status` reports disabled and the
 * game stays in its offline mode, so a deploy without keys behaves exactly
 * like before. This is a narrow proxy, not an open relay: only two routes,
 * the model is forced, request size and reply length are capped, foreign
 * origins are refused and each instance rate-limits per IP.
 */

const MAX_MESSAGES = 6;
const MAX_CHARS = 8_000;
const MAX_TOKENS = 500;
const UPSTREAM_TIMEOUT_MS = 20_000;
const RATE_LIMIT = 30; // requests per IP per minute, per warm instance
const hits = new Map<string, { count: number; reset: number }>();

interface ProxyEnv {
  baseUrl?: string;
  apiKey?: string;
  model: string;
}

function readEnv(): ProxyEnv {
  const env = process.env;
  return {
    baseUrl: env.AI_BASE_URL?.trim() || undefined,
    apiKey: env.AI_API_KEY?.trim() || undefined,
    model: env.AI_MODEL?.trim() || 'auto',
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

/** `/llm/v1/chat/completions` arrives as `?path=chat/completions`. */
function route(request: Request): string {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get('path');
  const raw = fromQuery ?? url.pathname.replace(/^\/(api\/llm|llm\/v1)\/?/, '');
  return raw.replace(/^\/+|\/+$/g, '');
}

/** Browsers send Origin on cross-site requests: only our own site may call. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const hosts = [
      request.headers.get('x-forwarded-host'),
      request.headers.get('host'),
      new URL(request.url).host,
    ];
    return hosts.some((host) => host === originHost);
  } catch {
    return false;
  }
}

function rateLimited(request: Request, now = Date.now()): boolean {
  const ip = (request.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const entry = hits.get(ip);
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

interface IncomingMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** Keep only what the game sends: a few short chat messages and a temperature. */
export function cleanBody(
  raw: unknown,
): { messages: IncomingMessage[]; temperature: number } | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const body = raw as { messages?: unknown; temperature?: unknown };
  if (!Array.isArray(body.messages) || body.messages.length === 0) return null;
  if (body.messages.length > MAX_MESSAGES) return null;
  let total = 0;
  const messages: IncomingMessage[] = [];
  for (const entry of body.messages) {
    const m = entry as { role?: unknown; content?: unknown };
    if (m.role !== 'system' && m.role !== 'user' && m.role !== 'assistant') return null;
    if (typeof m.content !== 'string') return null;
    total += m.content.length;
    messages.push({ role: m.role, content: m.content });
  }
  if (total > MAX_CHARS) return null;
  const t = typeof body.temperature === 'number' ? body.temperature : 0.7;
  return { messages, temperature: Math.min(1.2, Math.max(0, t)) };
}

export async function GET(request: Request): Promise<Response> {
  const env = readEnv();
  const enabled = Boolean(env.baseUrl && env.apiKey);
  const path = route(request);
  if (path === 'status') return json({ enabled });
  if (path === 'models') {
    return enabled
      ? json({ object: 'list', data: [{ id: env.model, object: 'model' }] })
      : json({ error: 'AI is not configured' }, 503);
  }
  return json({ error: 'not found' }, 404);
}

export async function POST(request: Request): Promise<Response> {
  const env = readEnv();
  if (route(request) !== 'chat/completions') return json({ error: 'not found' }, 404);
  if (!env.baseUrl || !env.apiKey) return json({ error: 'AI is not configured' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  if (rateLimited(request)) return json({ error: 'slow down' }, 429);

  let body: ReturnType<typeof cleanBody>;
  try {
    body = cleanBody(await request.json());
  } catch {
    body = null;
  }
  if (!body) return json({ error: 'bad request' }, 400);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstream = await fetch(`${env.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.apiKey}` },
      body: JSON.stringify({
        model: env.model,
        messages: body.messages,
        temperature: body.temperature,
        max_tokens: MAX_TOKENS,
      }),
      signal: controller.signal,
    });
    if (!upstream.ok) return json({ error: `upstream ${upstream.status}` }, 502);
    const data = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    // Pass back only the reply text: never upstream headers or account data.
    return json({
      choices: [
        { message: { role: 'assistant', content: typeof content === 'string' ? content : '' } },
      ],
    });
  } catch {
    return json({ error: 'upstream unavailable' }, 504);
  } finally {
    clearTimeout(timer);
  }
}
