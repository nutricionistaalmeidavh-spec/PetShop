import { app, BrowserWindow, shell, dialog } from 'electron';
import { descobrirCanalComercial } from './canal-atualizacao.ts';
import { chaveComercial } from '../server/licenca-comercial.ts';
declare const __PETSHOP_COMMERCIAL_JWK__: string;
const commercialJwk = typeof __PETSHOP_COMMERCIAL_JWK__ === 'string' ? __PETSHOP_COMMERCIAL_JWK__ : '';
import { join } from 'node:path';
import { iniciarServidor } from '../server/main.ts';
import { criarBackup } from '../server/backup.ts';
import type { Db } from '../server/db.ts';

// Uma única instância: o banco SQLite tem um único escritor.
if (!app.requestSingleInstanceLock()) app.quit();

let janela: BrowserWindow | null = null;

async function iniciar() {
  const dataDir = process.env.PETSHOP_DATA_DIR || join(app.getPath('userData'), 'dados');
  const { url, db } = await iniciarServidor({
    dataDir,
    rendererDir: join(__dirname, '../renderer'),
    commercialKey: commercialJwk ? chaveComercial(commercialJwk) : undefined
  });

  janela = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'PetShop ArtiSys',
    backgroundColor: '#f6f8fb',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  janela.removeMenu();
  const wc = janela.webContents,
    origin = new URL(url).origin;
  wc.session.setPermissionCheckHandler(
    (contents, permission, requestingOrigin) =>
      permission === 'serial' && contents === wc && requestingOrigin === origin
  );
  wc.session.on('select-serial-port', (event, ports, contents, callback) => {
    event.preventDefault();
    if (contents !== wc || new URL(contents.getURL()).origin !== origin || !ports.length) {
      callback('');
      return;
    }
    const proprietaria = janela;
    if (!proprietaria || proprietaria.isDestroyed()) {
      callback('');
      return;
    }
    const opcoes = ports.slice(0, 12),
      buttons = [...opcoes.map((p) => p.portName || p.portId), 'Cancelar'];
    void dialog
      .showMessageBox(proprietaria, {
        type: 'question',
        title: 'Selecionar balança',
        message: 'Escolha a porta serial da balança',
        buttons,
        defaultId: buttons.length - 1,
        cancelId: buttons.length - 1
      })
      .then(
        (r) => callback(opcoes[r.response]?.portId ?? ''),
        () => callback('')
      );
  });

  // Links externos (WhatsApp) abrem no navegador padrão; a janela só navega no servidor local.
  janela.webContents.setWindowOpenHandler(({ url: destino }) => {
    if (destino.startsWith('https://')) void shell.openExternal(destino);
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', (e, destino) => {
    try {
      if (new URL(destino).origin !== new URL(url).origin) e.preventDefault();
    } catch {
      e.preventDefault();
    }
  });

  await janela.loadURL(url);
  if (app.isPackaged && process.platform === 'win32') void verificarAtualizacao(db, dataDir);
}

app.on('second-instance', () => {
  if (janela?.isMinimized()) janela.restore();
  janela?.focus();
});
app.whenReady().then(iniciar);
app.on('window-all-closed', () => app.quit());

type Atualizador = {
  setFeedURL: (opcoes: { provider: 'generic'; url: string }) => void;
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  checkForUpdates: () => Promise<{ updateInfo: { version: string }; isUpdateAvailable?: boolean } | null>;
  downloadUpdate: () => Promise<unknown>;
  quitAndInstall: () => void;
  on: (event: string, fn: (...args: unknown[]) => void) => unknown;
};
async function verificarAtualizacao(db: Db, dataDir: string) {
  try {
    // Dependência instalada apenas no pacote Windows distribuível.
    const pacote = 'electron-updater';
    const { default: modulo } = (await import(pacote)) as { default: { autoUpdater: Atualizador } };
    const { autoUpdater } = modulo;
    if (commercialJwk) {
      const url = await descobrirCanalComercial(app.getVersion());
      if (!url) return;
      autoUpdater.setFeedURL({ provider: 'generic', url });
    }
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    let disponivel: string | null = null;
    autoUpdater.on('error', (e) => console.error('Atualização:', e));
    autoUpdater.on('update-available', (info) => {
      disponivel = (info as { version: string }).version;
    });
    await autoUpdater.checkForUpdates();
    if (!disponivel) return;
    const baixar = await dialog.showMessageBox({
      type: 'info',
      title: 'Atualização disponível',
      message: 'Versão ' + disponivel + ' disponível. Deseja baixar agora?',
      buttons: ['Baixar atualização', 'Agora não'],
      defaultId: 1,
      cancelId: 1
    });
    if (baixar.response !== 0) return;
    await autoUpdater.downloadUpdate();
    const instalar = await dialog.showMessageBox({
      type: 'question',
      title: 'Instalar atualização',
      message: 'Instalar agora? Uma cópia de segurança será criada antes de fechar o PetShop.',
      buttons: ['Instalar e reiniciar', 'Agora não'],
      defaultId: 1,
      cancelId: 1
    });
    if (instalar.response !== 0) return;
    criarBackup(db, dataDir);
    autoUpdater.quitAndInstall();
  } catch (e) {
    console.error('Verificação de atualização não concluída:', e);
  }
}
