import { homedir } from 'node:os';
import type { KeyObject } from 'node:crypto';
import { iniciarRevalidacaoComercial, LicencaComercial } from './licenca-comercial.ts';
import { readFileSync } from 'node:fs';
import { lerConfigLan, validarLan, type ConfigLan } from './lan-config.ts';
import type { FastifyInstance } from 'fastify';
import { join } from 'node:path';
import { abrirBanco } from './db.ts';
import { criarApp } from './app.ts';
import { backupDiario, aplicarRestauracaoPendente } from './backup.ts';

export async function iniciarServidor(
  opts: {
    dataDir?: string;
    host?: string;
    port?: number;
    rendererDir?: string;
    commercialKey?: KeyObject;
  } = {}
) {
  const dataDir = opts.dataDir || process.env.PETSHOP_DATA_DIR || join(homedir(), 'PetShopArtiSys');
  const host = opts.host || process.env.PETSHOP_HOST || '127.0.0.1';
  if (!['127.0.0.1', 'localhost', '::1'].includes(host))
    throw new Error('A exposição na LAN exige pareamento e HTTPS; ainda não está habilitada.');
  const port = opts.port ?? Number(process.env.PETSHOP_PORT || 4780);
  let ip: string | undefined, lanUrl: string | undefined, tls: { cert: Buffer; key: Buffer } | undefined;
  let lanPort = 4781,
    lanErro: string | undefined;
  try {
    const ambiente =
      process.env.PETSHOP_LAN_IP || process.env.PETSHOP_LAN_CERT || process.env.PETSHOP_LAN_KEY;
    let c: ConfigLan | null;
    if (ambiente) {
      if (!process.env.PETSHOP_LAN_IP || !process.env.PETSHOP_LAN_CERT || !process.env.PETSHOP_LAN_KEY)
        throw new Error('Configure IP, certificado e chave HTTPS para LAN.');
      c = {
        habilitado: true,
        ip: process.env.PETSHOP_LAN_IP,
        porta: Number(process.env.PETSHOP_LAN_PORT || 4781),
        cert: readFileSync(process.env.PETSHOP_LAN_CERT, 'utf8'),
        key: readFileSync(process.env.PETSHOP_LAN_KEY, 'utf8')
      };
    } else c = lerConfigLan(dataDir);
    if (c?.habilitado) {
      validarLan(c, port);
      ip = c.ip;
      lanPort = c.porta;
      tls = { cert: Buffer.from(c.cert), key: Buffer.from(c.key) };
      lanUrl = 'https://' + ip + ':' + lanPort;
    }
  } catch (e) {
    lanErro = e instanceof Error ? e.message : 'Configuração LAN inválida.';
    tls = undefined;
    lanUrl = undefined;
  }
  await aplicarRestauracaoPendente(dataDir);
  const licencaComercial = opts.commercialKey ? new LicencaComercial(dataDir, opts.commercialKey) : undefined;
  const db = abrirBanco(join(dataDir, 'petshop.sqlite'));
  let lan: FastifyInstance | undefined;
  if (tls && ip) {
    try {
      lan = await criarApp({
        db,
        dataDir,
        rendererDir: opts.rendererDir,
        modoLan: true,
        tls,
        logger: false,
        licencaComercial
      });
      await lan.listen({ host: ip, port: lanPort });
    } catch (e) {
      await lan?.close();
      lan = undefined;
      lanUrl = undefined;
      lanErro = e instanceof Error ? e.message : 'Não foi possível iniciar a LAN.';
    }
  }
  const app = await criarApp({
    db,
    dataDir,
    rendererDir: opts.rendererDir,
    logger: true,
    lanUrl,
    lanErro,
    portaLocal: port,
    licencaComercial
  });
  const tentarBackup = () => {
    try {
      backupDiario(db, dataDir);
    } catch (e) {
      app.log.error(e, 'Falha no backup automático');
    }
  };
  const timer = setInterval(tentarBackup, 60 * 60 * 1000);
  timer.unref();
  let pararRevalidacao: (() => void) | undefined;
  app.addHook('onClose', async () => {
    pararRevalidacao?.();
    clearInterval(timer);
    await lan?.close();
    db.close();
  });
  try {
    await app.listen({ host, port });
  } catch (e) {
    await app.close();
    throw e;
  }
  if (licencaComercial) pararRevalidacao = iniciarRevalidacaoComercial(licencaComercial);
  tentarBackup();
  const address = app.server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  return { app, db, url: 'http://' + (host === '::1' ? '[::1]' : host) + ':' + actualPort, lanUrl };
}
