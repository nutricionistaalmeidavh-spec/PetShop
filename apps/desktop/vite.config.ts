import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'src/renderer',
  plugins: [
    react(),
    {
      name: 'petshop-nunito-license',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'licenses/Nunito-OFL.txt',
          source: readFileSync(
            new URL('./node_modules/@fontsource-variable/nunito/LICENSE', import.meta.url),
            'utf8'
          )
        });
      }
    }
  ],
  build: { outDir: '../../dist/renderer', emptyOutDir: true },
  server: { port: 5173, proxy: { '^/api/': 'http://127.0.0.1:4780' } }
});
