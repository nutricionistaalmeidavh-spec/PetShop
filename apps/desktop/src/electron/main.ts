import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import { iniciarServidor } from '../server/main.ts';

// Uma única instância: o banco SQLite tem um único escritor.
if (!app.requestSingleInstanceLock()) app.quit();

let janela: BrowserWindow | null = null;

async function iniciar() {
  const { url } = await iniciarServidor({
    dataDir: process.env.PETSHOP_DATA_DIR || join(app.getPath('userData'), 'dados'),
    rendererDir: join(__dirname, '../renderer')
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

  // Links externos (WhatsApp) abrem no navegador padrão; a janela só navega no servidor local.
  janela.webContents.setWindowOpenHandler(({ url: destino }) => {
    if (destino.startsWith('https://')) void shell.openExternal(destino);
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', (e, destino) => {
    if (!destino.startsWith(url)) e.preventDefault();
  });

  await janela.loadURL(url);
}

app.on('second-instance', () => {
  if (janela?.isMinimized()) janela.restore();
  janela?.focus();
});
app.whenReady().then(iniciar);
app.on('window-all-closed', () => app.quit());
