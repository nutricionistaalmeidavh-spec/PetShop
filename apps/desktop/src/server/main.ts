import { homedir,networkInterfaces } from 'node:os';
import { readFileSync } from 'node:fs';
import { X509Certificate } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { join } from 'node:path';
import { abrirBanco } from './db.ts';
import { criarApp } from './app.ts';
import { backupDiario,aplicarRestauracaoPendente } from './backup.ts';

export async function iniciarServidor(opts: { dataDir?: string; host?: string; port?: number; rendererDir?: string } = {}) {
  const dataDir = opts.dataDir || process.env.PETSHOP_DATA_DIR || join(homedir(), 'PetShopArtiSys');
  const host = opts.host || process.env.PETSHOP_HOST || '127.0.0.1';
  if (!['127.0.0.1','localhost','::1'].includes(host)) throw new Error('A exposição na LAN exige pareamento e HTTPS; ainda não está habilitada.');
  const port = opts.port ?? Number(process.env.PETSHOP_PORT || 4780);
  const ip=process.env.PETSHOP_LAN_IP,certPath=process.env.PETSHOP_LAN_CERT,keyPath=process.env.PETSHOP_LAN_KEY;
  let lanUrl:string|undefined,tls:{cert:Buffer;key:Buffer}|undefined;
  let lanPort=4781,lanErro:string|undefined;
  try{if(ip||certPath||keyPath){
    if(!ip||!certPath||!keyPath)throw new Error('Configure IP, certificado e chave HTTPS para LAN.');
    const privateIp=/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
    const local=Object.values(networkInterfaces()).flat().some(n=>n?.family==='IPv4'&&!n.internal&&n.address===ip);
    if(!privateIp||!local)throw new Error('Use o IPv4 privado de uma interface deste computador.');
    lanPort=Number(process.env.PETSHOP_LAN_PORT||4781);
    if(!Number.isInteger(lanPort)||lanPort<1024||lanPort>65535||lanPort===port)throw new Error('Porta LAN inválida.');
    tls={cert:readFileSync(certPath),key:readFileSync(keyPath)};
    const cert=new X509Certificate(tls.cert);
    if(!cert.checkIP(ip)||Date.parse(cert.validFrom)>Date.now()||Date.parse(cert.validTo)<=Date.now())throw new Error('Certificado HTTPS inválido para o IP informado.');
    lanUrl='https://'+ip+':'+lanPort;
  }}catch(e){lanErro=e instanceof Error?e.message:'Configuração LAN inválida.';tls=undefined;lanUrl=undefined;}
  await aplicarRestauracaoPendente(dataDir);
  const db = abrirBanco(join(dataDir, 'petshop.sqlite'));
  let lan:FastifyInstance|undefined;
  if(tls&&ip){try{lan=await criarApp({db,dataDir,rendererDir:opts.rendererDir,modoLan:true,tls,logger:false});await lan.listen({host:ip,port:lanPort});}catch(e){await lan?.close();lan=undefined;lanUrl=undefined;lanErro=e instanceof Error?e.message:'Não foi possível iniciar a LAN.';}}
  const app=await criarApp({db,dataDir,rendererDir:opts.rendererDir,logger:true,lanUrl,lanErro});
  const tentarBackup=()=>{try{backupDiario(db,dataDir);}catch(e){app.log.error(e,'Falha no backup automático');}};
  let timer:ReturnType<typeof setInterval>|undefined;
  app.addHook('onClose',async()=>{if(timer)clearInterval(timer);await lan?.close();db.close();});
  try{await app.listen({host,port});}catch(e){await app.close();throw e;}
  tentarBackup();
  timer=setInterval(tentarBackup,60*60*1000);timer.unref();
  const address=app.server.address();
  const actualPort=typeof address==='object'&&address?address.port:port;
  return {app,db,url:'http://'+(host==='::1'?'[::1]':host)+':'+actualPort,lanUrl};
}
