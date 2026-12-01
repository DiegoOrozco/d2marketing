import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { d2ApiPlugin } from './vite-api-plugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), d2ApiPlugin()],
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    host: true,
    allowedHosts: true,
  },
});
