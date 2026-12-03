// Empacota o processo principal do Electron (que inclui o servidor local) em CommonJS.
import { build } from 'esbuild';
import { cpSync } from 'node:fs';

await build({
  entryPoints: ['src/electron/main.ts'],
  outfile: 'dist/electron/main.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron', 'fastify', '@fastify/*', 'zod', 'electron-updater', 'exceljs'],
  define: { __PETSHOP_COMMERCIAL_JWK__: JSON.stringify(process.env.PETSHOP_COMMERCIAL_PUBLIC_JWK || '') },
  sourcemap: true
});
cpSync('src/server/vendor/fonts', 'dist/electron/fonts', { recursive: true });
console.log('Electron main empacotado em dist/electron/main.cjs');
