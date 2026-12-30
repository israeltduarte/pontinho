import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [svelte()],
  // Mesmo diretório que a Vercel já publicava.
  build: { outDir: 'dist/pontinho-app' },
});
