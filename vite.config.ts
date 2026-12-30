import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [svelte()],
  // Mesmo diretório que o Firebase e a Vercel já publicavam.
  build: { outDir: 'dist/pontinho-app' },
});
