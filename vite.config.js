import { defineConfig } from 'vite';
// Relative paths, so the build runs from any folder on any static host.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1500 } });
