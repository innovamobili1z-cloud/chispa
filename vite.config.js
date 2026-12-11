import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import healthHandler from './api/health.js';
import roomHandler from './api/room.js';

function attachApiMiddleware(middlewares) {
  middlewares.use(async (req, res, next) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/api/health') {
      return healthHandler(req, res);
    }
    if (pathname === '/api/room') {
      return roomHandler(req, res);
    }
    return next();
  });
}

function chispaApiPlugin() {
  return {
    name: 'chispa-api-middleware',
    configureServer(server) {
      attachApiMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), chispaApiPlugin()],
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
});
