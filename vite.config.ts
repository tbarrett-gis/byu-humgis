import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative paths, so dist/ works at a domain's root or inside any folder,
  // such as birdseye.byu.edu/humgis/.
  base: './',
  build: {
    // Two pages that load the same app, so each address is a real file and the
    // server needs no special setup.
    rollupOptions: {
      input: {
        home: 'index.html',
        atlas: 'health-atlas/index.html',
      },
    },
  },
});
