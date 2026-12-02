import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { X509Certificate, createPrivateKey } from 'node:crypto';
import { createSecureContext } from 'node:tls';
export interface ConfigLan {
  habilitado: boolean;
  ip: string;
  porta: number;
  cert: string;
  key: string;
}
const arquivo = (dir: string) => join(dir, 'lan-config.json');
export function interfacesLan(): string[] {
  return Object.values(networkInterfaces())
    .flatMap((n) => n ?? [])
    .filter(
      (n) =>
        n.family === 'IPv4' && !n.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)
    )
    .map((n) => n.address);
}
export function validarLan(config: ConfigLan, portaLocal: number) {
  if (!interfacesLan().includes(config.ip)) throw new Error('Escolha um IPv4 privado deste computador.');
  if (
    !Number.isInteger(config.porta) ||
    config.porta < 1024 ||
    config.porta > 65535 ||
    config.porta === portaLocal
  )
    throw new Error('Porta LAN inválida.');
  const cert = new X509Certificate(config.cert);
  if (
    !cert.checkIP(config.ip) ||
    Date.parse(cert.validFrom) > Date.now() ||
    Date.parse(cert.validTo) <= Date.now()
  )
    throw new Error('Certificado inválido para o IP ou fora da validade.');
  if (!cert.checkPrivateKey(createPrivateKey(config.key)))
    throw new Error('A chave não corresponde ao certificado.');
  createSecureContext({ cert: config.cert, key: config.key, minVersion: 'TLSv1.2' });
}
export function lerConfigLan(dir: string): ConfigLan | null {
  if (!existsSync(arquivo(dir))) return null;
  const c = JSON.parse(readFileSync(arquivo(dir), 'utf8')) as ConfigLan;
  if (
    typeof c.habilitado !== 'boolean' ||
    typeof c.ip !== 'string' ||
    typeof c.porta !== 'number' ||
    typeof c.cert !== 'string' ||
    typeof c.key !== 'string'
  )
    throw new Error('Configuração LAN inválida.');
  return c;
}
export function salvarConfigLan(dir: string, config: ConfigLan, portaLocal: number) {
  if (config.habilitado) validarLan(config, portaLocal);
  mkdirSync(dir, { recursive: true });
  const tmp = arquivo(dir) + '.tmp';
  writeFileSync(tmp, JSON.stringify(config), { mode: 0o600 });
  renameSync(tmp, arquivo(dir));
}
