import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  base: '/',
  appType: 'mpa',
  build: { rollupOptions: { input: {
    home: file('./index.html'),
    downloads: file('./downloads/index.html'),
    privacy: file('./privacy/index.html'),
    terms: file('./terms/index.html'),
  } } },
});
