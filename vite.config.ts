import { defineConfig } from 'vite';

export default defineConfig({
  base: '/living-comic-page/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
