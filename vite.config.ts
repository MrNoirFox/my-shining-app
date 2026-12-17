import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { labHost } from './tests/host.mjs';
const proxy = {
  '/api': { target: process.env.SHINING_API_URL || 'http://127.0.0.1:8000', changeOrigin: false },
};
export default defineConfig({
  preview: { proxy },
  server: {
    proxy,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.local/**',
        '**/server/**',
        '**/test-results/**',
      ],
    },
    watch: { ignored: ['**/.local/**', '**/server/**', '**/test-results/**', '**/tests/baselines/**'] },
  },
  publicDir: 'static',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [labHost()],
  build: { outDir: 'build', rollupOptions: { input: ['index.html', 'showcase.html'] } },
});
