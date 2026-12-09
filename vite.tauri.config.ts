import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'tauri',
  publicDir: '../public',
  plugins: [tailwindcss(), svelte({ configFile: path.resolve(__dirname, 'svelte.config.js') })],
  optimizeDeps: {
    // INVARIANT: root='tauri' has no package.json, so vite-plugin-svelte cannot auto-exclude Svelte packages
    exclude: ['@lucide/svelte', 'bits-ui'],
  },
  server: {
    port: 1420,
    strictPort: true,
  },
  build: {
    outDir: '../dist-tauri',
    emptyOutDir: true,
  },
});
