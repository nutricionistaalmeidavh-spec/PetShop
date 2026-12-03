import { app, BrowserWindow, shell, dialog } from 'electron';
import { chaveComercial } from '../server/licenca-comercial.ts';
declare const __PETSHOP_COMMERCIAL_JWK__: string;
const commercialJwk = typeof __PETSHOP_COMMERCIAL_JWK__ === 'string' ? __PETSHOP_COMMERCIAL_JWK__ : '';
import { join } from 'node:path';
import { iniciarServidor } from '../server/main.ts';
import { criarBackup } from '../server/backup.ts';
import type { Db } from '../server/db.ts';
import { executarAtualizacao, selecionarRelease } from './atualizacao.ts';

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
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  setFeedURL: (config: { provider: 'generic'; url: string }) => void;
  checkForUpdates: () => Promise<{ updateInfo: { version: string }; isUpdateAvailable?: boolean } | null>;
  downloadUpdate: () => Promise<unknown>;
  quitAndInstall: (isSilent: boolean, isForceRunAfter: boolean) => void;
  on: (event: string, fn: (...args: unknown[]) => void) => unknown;
};

async function verificarAtualizacao(db: Db, dataDir: string) {
  const proprietaria = janela;
  if (!proprietaria || proprietaria.isDestroyed()) return;
  let autorizada = false;
  try {
    // As releases comerciais não são marcadas como latest: selecionar apenas o canal desta instalação.
    const repositorio = 'nutricionistaalmeidavh-spec/PetShop';
    const resposta = await fetch('https://api.github.com/repos/' + repositorio + '/releases?per_page=100', {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(10000)
    });
    if (!resposta.ok) throw new Error('Não foi possível consultar as releases: ' + resposta.status);
    const tag = selecionarRelease(await resposta.json(), Boolean(commercialJwk), app.getVersion());
    if (!tag || proprietaria.isDestroyed()) return;
    const pacote = 'electron-updater';
    const { default: modulo } = (await import(pacote)) as { default: { autoUpdater: Atualizador } };
    const { autoUpdater } = modulo;
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: 'https://github.com/' + repositorio + '/releases/download/' + tag
    });
    autoUpdater.on('error', (e) => console.error('Atualização:', e));
    let disponivel: string | null = null;
    autoUpdater.on('update-available', (info) => {
      disponivel = (info as { version: string }).version;
    });
    autoUpdater.on('download-progress', (info) => {
      if (!autorizada || proprietaria.isDestroyed()) return;
      const percentual = Math.max(0, Math.min(100, (info as { percent: number }).percent));
      proprietaria.setProgressBar(percentual / 100);
      proprietaria.setTitle('PetShop ArtiSys — baixando atualização ' + Math.round(percentual) + '%');
    });
    await autoUpdater.checkForUpdates();
    if (!disponivel || disponivel !== tag.split('v').at(-1) || proprietaria.isDestroyed()) return;
    await executarAtualizacao({
      autorizar: async () => {
        const escolha = await dialog.showMessageBox(proprietaria, {
          type: 'info',
          title: 'Atualização disponível',
          message: 'Versão ' + disponivel + ' disponível. Deseja baixar e instalar agora?',
          detail: 'Uma cópia de segurança será criada antes da instalação. O PetShop será reiniciado.',
          buttons: ['Baixar e instalar', 'Agora não'],
          defaultId: 1,
          cancelId: 1
        });
        autorizada = escolha.response === 0;
        return autorizada;
      },
      baixar: async () => {
        proprietaria.setProgressBar(2);
        proprietaria.setTitle('PetShop ArtiSys — baixando atualização');
        await autoUpdater.downloadUpdate();
      },
      backup: () => criarBackup(db, dataDir),
      instalar: () => autoUpdater.quitAndInstall(false, true)
    });
  } catch (e) {
    console.error('Verificação de atualização não concluída:', e);
    if (autorizada && !proprietaria.isDestroyed()) {
      await dialog.showMessageBox(proprietaria, {
        type: 'warning',
        title: 'Atualização não concluída',
        message: 'Não foi possível atualizar o PetShop.',
        detail: 'O sistema continuará disponível. Tente novamente ao abrir o aplicativo.',
        buttons: ['OK']
      });
    }
  } finally {
    if (!proprietaria.isDestroyed()) {
      proprietaria.setProgressBar(-1);
      proprietaria.setTitle('PetShop ArtiSys');
    }
  }
}
