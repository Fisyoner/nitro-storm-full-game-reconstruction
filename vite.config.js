import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2022', assetsDir: 'build', chunkSizeWarningLimit: 1500 }, server: { proxy: { '/ws': { target: 'ws://localhost:8080', ws: true } } } });
