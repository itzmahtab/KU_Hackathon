import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST, cleanBody } from '../../api/llm';

const SITE = 'https://decodify.example.app';

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${SITE}/api/llm?path=chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '1.2.3.4', ...headers },
    body: JSON.stringify(body),
  });
}

const CHAT = {
  messages: [{ role: 'user', content: 'Hello' }],
  temperature: 0.8,
  model: 'gpt-huge',
};

beforeEach(() => {
  vi.stubEnv('AI_BASE_URL', 'https://llm.example.com/v1');
  vi.stubEnv('AI_API_KEY', 'test-key');
  vi.stubEnv('AI_MODEL', 'cheap-model');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Vercel AI proxy (api/llm.ts)', () => {
  it('reports whether a key is configured, without revealing it', async () => {
    const on = await (await GET(new Request(`${SITE}/api/llm?path=status`))).json();
    expect(on).toEqual({ enabled: true });
    vi.stubEnv('AI_API_KEY', '');
    const off = await (await GET(new Request(`${SITE}/api/llm?path=status`))).json();
    expect(off).toEqual({ enabled: false });
  });

  it('forwards chat with the server key and forced model, returning only the text', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            id: 'x',
            usage: { total: 9 },
            choices: [{ message: { content: 'Hi Bit.' } }],
          }),
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const response = await POST(post(CHAT, { origin: SITE }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      choices: [{ message: { role: 'assistant', content: 'Hi Bit.' } }],
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://llm.example.com/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer test-key');
    const sent = JSON.parse(String(init.body));
    expect(sent.model).toBe('cheap-model');
    expect(sent.max_tokens).toBeLessThanOrEqual(500);
  });

  it('refuses foreign sites, oversized prompts, unknown routes and a missing key', async () => {
    vi.stubGlobal('fetch', vi.fn());
    expect((await POST(post(CHAT, { origin: 'https://evil.example' }))).status).toBe(403);
    const huge = { messages: [{ role: 'user', content: 'x'.repeat(9000) }] };
    expect((await POST(post(huge))).status).toBe(400);
    const other = new Request(`${SITE}/api/llm?path=embeddings`, { method: 'POST', body: '{}' });
    expect((await POST(other)).status).toBe(404);
    vi.stubEnv('AI_API_KEY', '');
    expect((await POST(post(CHAT))).status).toBe(503);
    expect(cleanBody({ messages: [{ role: 'tool', content: 'x' }] })).toBeNull();
  });

  it('maps an upstream outage to an error the game treats as offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('down');
      }),
    );
    expect((await POST(post(CHAT, { 'x-forwarded-for': '5.6.7.8' }))).status).toBe(504);
  });
});
