import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
const root = resolve(import.meta.dirname, '../../..'),
  desktop = join(root, 'apps', 'desktop'),
  stage = join(root, '.stage', 'desktop');
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(join(desktop, 'dist'), join(stage, 'dist'), { recursive: true });
const versao = JSON.parse(readFileSync(join(desktop, 'package.json'), 'utf8')).version;
const dep = (nome) =>
  JSON.parse(readFileSync(join(desktop, 'node_modules', nome, 'package.json'), 'utf8')).version;
const comercial = Boolean(process.env.PETSHOP_COMMERCIAL_PUBLIC_JWK);
const pkg = {
  name: 'petshop-artisys',
  productName: comercial ? 'PetShop ArtiSys Comercial' : 'PetShop ArtiSys',
  version: versao,
  description: 'PetShop ArtiSys — gestão local',
  author: 'ArtiSys',
  private: true,
  main: 'dist/electron/main.cjs',
  dependencies: {
    fastify: dep('fastify'),
    '@fastify/cookie': dep('@fastify/cookie'),
    '@fastify/static': dep('@fastify/static'),
    zod: dep('zod'),
    exceljs: dep('exceljs'),
    'electron-updater': '6.6.2'
  },
  build: {
    appId: comercial ? 'dev.artisys.petshop.comercial' : 'dev.artisys.petshop',
    electronVersion: dep('electron'),
    directories: { output: join(root, 'artifacts') },
    files: ['dist/**/*', 'package.json', 'node_modules/**/*'],
    win: {
      target: 'nsis',
      artifactName: comercial
        ? 'PetShop-ArtiSys-Comercial-Setup-${arch}.${ext}'
        : 'PetShop-ArtiSys-${version}-Setup-${arch}.${ext}'
    },
    nsis: {
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
      deleteAppDataOnUninstall: false
    },
    publish: [{ provider: 'github', owner: 'nutricionistaalmeidavh-spec', repo: 'PetShop' }]
  }
};
writeFileSync(join(stage, 'package.json'), JSON.stringify(pkg, null, 2));
execFileSync(
  process.platform === 'win32' ? 'npm.cmd' : 'npm',
  ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'],
  { cwd: stage, stdio: 'inherit', shell: process.platform === 'win32' }
);
