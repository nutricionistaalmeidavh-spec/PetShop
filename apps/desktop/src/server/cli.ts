// Servidor local sem Electron (desenvolvimento, testes E2E): `tsx src/server/cli.ts`
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iniciarServidor } from './main.ts';

const rendererDir = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../dist/renderer');
iniciarServidor({ rendererDir }).catch((e) => {
  console.error(e);
  process.exit(1);
});
