import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` writes one self-contained file, view/index.html (copied from dist/),
// that opens with a double-click (no server needed) and works on GitHub Pages.
export default defineConfig(({ command, mode }) => {
  // DEMO (Hassan, AI Quality Supervisor): local proxy to Google Gemini, only in `npm run dev`.
  // GEMINI_API_KEY comes from the git-ignored .env.local. It has no VITE_ prefix, so it is never
  // sent to the browser: the dev server adds it to the request on its way to Google.
  const geminiKey = command === 'serve' ? loadEnv(mode, process.cwd(), '').GEMINI_API_KEY || '' : '';

  return {
    base: './',
    plugins: [react(), viteSingleFile()],
    build: { outDir: 'dist', emptyOutDir: true },
    // Tells the page whether the proxy has a key (true/false only, never the key itself).
    define: { __GEMINI_PROXY__: JSON.stringify(Boolean(geminiKey)) },
    server: geminiKey
      ? {
        proxy: {
          '/api/gemini': {
            target: 'https://generativelanguage.googleapis.com',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/gemini/, '/v1beta'),
            headers: { 'x-goog-api-key': geminiKey },
          },
        },
      }
      : {},
  };
});
