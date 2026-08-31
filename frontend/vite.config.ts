import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number.parseInt(env.VITE_PORT ?? '5173', 10);
  const apiProxyTarget = env.VITE_API_PROXY_TARGET?.trim() || 'http://localhost:3000';

  return {
    resolve: {
      alias: [
        {
          find: '~/components',
          replacement: resolve(import.meta.dirname, 'src/components')
        },
        {
          find: '~/hooks',
          replacement: resolve(import.meta.dirname, 'src/hooks')
        },
        {
          find: '~/pages',
          replacement: resolve(import.meta.dirname, 'src/pages')
        },
        {
          find: '~/services',
          replacement: resolve(import.meta.dirname, 'src/services')
        },
        {
          find: '~/common',
          replacement: resolve(import.meta.dirname, 'src/common')
        }
      ]
    },
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port,
      proxy: {
        '/chat': {
          target: apiProxyTarget,
          changeOrigin: true
        },
        '/health': {
          target: apiProxyTarget,
          changeOrigin: true
        }
      }
    },
    preview: {
      host: '0.0.0.0',
      port
    }
  };
});
