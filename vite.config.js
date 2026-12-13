import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` writes one self-contained file, view/index.html (copied from dist/),
// that opens with a double-click (no server needed) and works on GitHub Pages.
export default defineConfig(({ command, mode }) => {
  // Read on the dev server only (Node side). Without a VITE_ prefix nothing here reaches the browser.
  const env = loadEnv(mode, process.cwd(), '');
  const useGemini = command === 'serve' && Boolean(env.GEMINI_API_KEY);
  const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  return {
    base: './',
    plugins: [react(), viteSingleFile()],
    build: { outDir: 'dist', emptyOutDir: true },
    // Only a true/false flag goes to the page. It is false in `npm run build`, so view/index.html never calls Gemini.
    define: { __GEMINI_PROXY__: JSON.stringify(useGemini) },
    // Local proxy for AI ticket routing: the page calls /api/ai/route-ticket and the key is added here.
    server: useGemini ? {
      proxy: {
        '/api/ai/route-ticket': {
          target: 'https://generativelanguage.googleapis.com',
          changeOrigin: true,
          rewrite: () => `/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          configure: (proxy) => {
            proxy.on('proxyReq', (req) => {
              req.setHeader('x-goog-api-key', env.GEMINI_API_KEY);
              ['cookie', 'origin', 'referer'].forEach((h) => req.removeHeader(h));
            });
          },
        },
      },
    } : {},
  };
});
