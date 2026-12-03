import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Sem Noção: WebSocket do servidor local (npm run dev:server)
    proxy: { '/ws': { target: 'ws://localhost:3001', ws: true } },
  },
});
