import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Banco novo a cada execução: o teste começa pelo primeiro acesso.
const dataDir = process.env.PETSHOP_E2E_DATA || mkdtempSync(join(tmpdir(), 'petshop-e2e-'));
process.env.PETSHOP_E2E_DATA = dataDir;
const PORTA = 4790;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORTA}`, trace: 'off', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'pnpm --filter @petshop/desktop run servidor',
    url: `http://127.0.0.1:${PORTA}/api/estado`,
    env: { PETSHOP_DATA_DIR: dataDir, PETSHOP_PORT: String(PORTA), PETSHOP_HOST: '127.0.0.1' },
    reuseExistingServer: false,
    timeout: 60_000
  }
});
