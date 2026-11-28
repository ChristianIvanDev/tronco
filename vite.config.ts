/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Publicado en GitHub Pages bajo /tronco/
  base: process.env.GITHUB_PAGES ? '/tronco/' : '/',
  plugins: [react()],
  test: { environment: 'node' },
});
