import { defineConfig } from 'vite';

// VITE_BASE sets the path the client is served from, e.g. /play/apex-riot/ behind the launcher.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  server: { port: 5173, host: true },
  resolve: { dedupe: ['three'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
