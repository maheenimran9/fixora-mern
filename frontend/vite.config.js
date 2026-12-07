import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = String(env.VITE_API_URL || env.VITE_API_BASE_URL || 'http://localhost:5000')
    .trim()
    .replace(/\/+$/, '');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy: {
        '/api': {
          target: apiTarget || 'http://localhost:5000',
          changeOrigin: true
        }
      }
    }
  };
});
