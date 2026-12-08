import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Trim spaces, quotes and stray BOM/CR characters that Windows editors add. */
function cleanKey(value: string | undefined): string {
  return (value ?? '')
    .replace(/^﻿/, '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

/** Show only the start of a key in logs, never the whole secret. */
function maskKey(key: string): string {
  return key ? `${key.slice(0, 13)}… (${key.length} chars)` : '(none)';
}

/**
 * Dev-only self-test: when `npm run dev` starts, ask FreeLLMAPI for its model
 * list with the configured key and print a plain answer in the terminal, so a
 * wrong key or a stopped gateway is obvious without opening DevTools.
 */
function freellmapiCheck(target: string, key: string): Plugin {
  return {
    name: 'decodify-freellmapi-check',
    apply: 'serve',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        const log = (msg: string) => server.config.logger.info(`  [ORACLE / FreeLLMAPI] ${msg}`);
        if (!key) {
          log('no key set: ORACLE runs offline. Add FREELLMAPI_KEY=freellmapi-... to .env.local');
          return;
        }
        fetch(`${target.replace(/\/+$/, '')}/v1/models`, {
          headers: { Authorization: `Bearer ${key}` },
        })
          .then(async (res) => {
            if (res.ok) {
              log(`connected to ${target} with key ${maskKey(key)}. ORACLE is online.`);
            } else {
              const body = (await res.text()).slice(0, 160);
              log(`${target} answered ${res.status} for key ${maskKey(key)}: ${body}`);
              if (res.status === 401) {
                log(
                  'the key was rejected: copy the unified key again from the FreeLLMAPI Keys page.',
                );
              }
            }
          })
          .catch(() => log(`cannot reach ${target}. Is FreeLLMAPI running? ORACLE stays offline.`));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = cleanKey(env.FREELLMAPI_URL) || 'http://localhost:3001';
  // Preferred: FREELLMAPI_KEY (no VITE_ prefix), which stays on the dev
  // server and never reaches the browser. VITE_AI_API_KEY still works.
  const key = cleanKey(env.FREELLMAPI_KEY) || cleanKey(env.VITE_AI_API_KEY);

  return {
    // Relative base keeps the build portable: Vercel, Netlify, GitHub Pages,
    // or even opening `dist/index.html` from disk all work.
    base: './',
    plugins: [freellmapiCheck(target, key)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      open: false,
      proxy: {
        // Optional AI track: lets the browser reach a local OpenAI-compatible
        // gateway (FreeLLMAPI) without CORS. The base game never calls it.
        // Set FREELLMAPI_URL in `.env.local` to point at your gateway.
        '/llm': {
          target,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/llm/, ''),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              // The dev server adds the key itself, so it never has to be in
              // the browser, and strips browser-only headers the gateway may
              // treat as a dashboard (cookie/origin) request.
              if (key) proxyReq.setHeader('Authorization', `Bearer ${key}`);
              proxyReq.removeHeader('origin');
              proxyReq.removeHeader('referer');
              proxyReq.removeHeader('cookie');
            });
          },
        },
      },
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  };
});
