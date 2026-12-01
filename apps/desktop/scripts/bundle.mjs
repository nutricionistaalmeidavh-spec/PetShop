// Empacota o processo principal do Electron (que inclui o servidor local) em CommonJS.
import { build } from 'esbuild';

await build({
  entryPoints: ['src/electron/main.ts'],
  outfile: 'dist/electron/main.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron', 'fastify', '@fastify/*', 'zod', 'electron-updater', 'exceljs'],
  sourcemap: true
});
console.log('Electron main empacotado em dist/electron/main.cjs');
