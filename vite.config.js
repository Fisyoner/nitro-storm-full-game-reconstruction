import { defineConfig } from 'vite';
// Relative paths, so the build runs from any folder on any static host.
export default defineConfig({ base: './', build: { target: ['chrome105', 'safari16', 'firefox121'], chunkSizeWarningLimit: 1500 } });
