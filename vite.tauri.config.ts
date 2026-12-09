import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'tauri',
  publicDir: '../public',
  plugins: [tailwindcss(), svelte({ configFile: path.resolve(__dirname, 'svelte.config.js') })],
  server: {
    port: 1420,
    strictPort: true,
  },
  build: {
    outDir: '../dist-tauri',
    emptyOutDir: true,
  },
});
