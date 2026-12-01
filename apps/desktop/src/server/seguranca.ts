import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

const N = 16384;

export function hashSenha(senha: string): string {
  const sal = randomBytes(16);
  const hash = scryptSync(senha, sal, 64, { N });
  return ['scrypt', N, sal.toString('base64'), hash.toString('base64')].join('$');
}

export function conferirSenha(senha: string, guardado: string): boolean {
  const [alg, n, sal, hash] = guardado.split('$');
  if (alg !== 'scrypt' || !n || !sal || !hash) return false;
  const esperado = Buffer.from(hash, 'base64');
  const calculado = scryptSync(senha, Buffer.from(sal, 'base64'), esperado.length, { N: Number(n) });
  return timingSafeEqual(esperado, calculado);
}

export const novoToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export function ehLocalhost(ip: string): boolean {
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}
