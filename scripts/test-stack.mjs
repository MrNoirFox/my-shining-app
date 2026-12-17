import { createServer } from 'vite';
import { launchLocal } from './local.mjs';
export async function testStack() {
  const app = await launchLocal({ test: true });
  const web = await createServer({
    define: { 'import.meta.env.VITE_DATA_MODE': JSON.stringify('live') },
    cacheDir: '.local/vite-test',
    logLevel: 'error',
    server: {
      host: '127.0.0.1',
      port: 15173,
      strictPort: true,
      hmr: false,
      proxy: { '/api': { target: app.base, changeOrigin: false } },
    },
  });
  try {
    await web.listen();
  } catch (error) {
    await app.close();
    throw error;
  }
  return {
    url: 'http://127.0.0.1:15173',
    async close() {
      await web.close();
      await app.close();
    },
  };
}
