import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { aiProxy } from './server/aiProxy.js';

// `npm run build` writes one self-contained file, view/index.html (copied from dist/),
// that opens with a double-click (no server needed) and works on GitHub Pages.
// `npm run dev` also starts the local AI proxy at /api/ai (server/aiProxy.js); the
// built file has no proxy and falls back to a simple local sentiment estimate.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile(), aiProxy()],
  build: { outDir: 'dist', emptyOutDir: true },
});
