import { homedir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco } from './db.ts';
import { criarApp } from './app.ts';
import { backupDiario } from './backup.ts';

export async function iniciarServidor(opts: { dataDir?: string; host?: string; port?: number; rendererDir?: string } = {}) {
  const dataDir = opts.dataDir || process.env.PETSHOP_DATA_DIR || join(homedir(), 'PetShopArtiSys');
  const host = opts.host || process.env.PETSHOP_HOST || '127.0.0.1';
  if (!['127.0.0.1','localhost','::1'].includes(host)) throw new Error('A exposição na LAN exige pareamento e HTTPS; ainda não está habilitada.');
  const port = opts.port ?? Number(process.env.PETSHOP_PORT || 4780);
  const db = abrirBanco(join(dataDir, 'petshop.sqlite'));
  const app = await criarApp({ db, dataDir, rendererDir: opts.rendererDir, logger: true });
  const tentarBackup=()=>{try{backupDiario(db,dataDir);}catch(e){app.log.error(e,'Falha no backup automático');}};
  let timer:ReturnType<typeof setInterval>|undefined;
  app.addHook('onClose',async()=>{if(timer)clearInterval(timer);db.close();});
  try{await app.listen({host,port});}catch(e){await app.close();throw e;}
  tentarBackup();
  timer=setInterval(tentarBackup,60*60*1000);timer.unref();
  return { app, db, url: `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}` };
}
