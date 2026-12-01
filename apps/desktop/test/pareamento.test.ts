import jsQR from 'jsqr';
import { matrizQr } from '../src/server/qr.ts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco, type Db } from '../src/server/db.ts';
import { criarApp } from '../src/server/app.ts';
import type { FastifyInstance } from 'fastify';

let db: Db, local: FastifyInstance, lan: FastifyInstance, dir: string, admin: string;
const cookie = (v: unknown) => String(Array.isArray(v) ? v[0] : v).split(';')[0]!;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'petshop-pair-'));
  db = abrirBanco(join(dir, 'db.sqlite'));
  local = await criarApp({ db, dataDir: dir, lanUrl: 'https://192.168.1.10:4781' });
  lan = await criarApp({ db, dataDir: dir, modoLan: true });
  const a = await local.inject({
    method: 'POST',
    url: '/api/setup',
    payload: { nome: 'Dona', login: 'admin', senha: 'banho e tosa 2026', nomeLoja: 'Pet Teste' }
  });
  admin = cookie(a.headers['set-cookie']);
});
afterEach(async () => {
  await local?.close();
  await lan?.close();
  db?.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
});
async function convite() {
  const r = await local.inject({
    method: 'POST',
    url: '/api/dispositivos/convite',
    headers: { cookie: admin }
  });
  expect(r.statusCode).toBe(200);
  return r.json();
}
describe('pareamento LAN', () => {
  it('exige pareamento antes de login, PIN correto, token de uso único e sessão independente', async () => {
    expect((await lan.inject({ method: 'GET', url: '/api/estado' })).statusCode).toBe(403);
    const c = await convite();
    expect(c.url).toBe('https://192.168.1.10:4781/#parear=' + c.token);
    expect(c.pin).toMatch(/^\d{6}$/);
    const tentar = (pin: string) =>
      lan.inject({ method: 'POST', url: '/api/parear', payload: { token: c.token, pin, nome: 'Tablet' } });
    expect((await tentar(c.pin === '000000' ? '000001' : '000000')).statusCode).toBe(403);
    const ok = await tentar(c.pin);
    expect(ok.statusCode).toBe(200);
    expect(String(ok.headers['set-cookie'])).toContain('Secure');
    const dispositivo = cookie(ok.headers['set-cookie']);
    expect((await tentar(c.pin)).statusCode).toBe(403);
    expect(
      (await lan.inject({ method: 'GET', url: '/api/estado', headers: { cookie: dispositivo } })).json()
        .usuario
    ).toBeNull();
    const lista = await local.inject({ method: 'GET', url: '/api/dispositivos', headers: { cookie: admin } });
    const id = lista.json()[0].id;
    expect(
      (
        await local.inject({
          method: 'POST',
          url: '/api/dispositivos/' + id + '/revogar',
          headers: { cookie: admin }
        })
      ).statusCode
    ).toBe(200);
    expect(
      (await lan.inject({ method: 'GET', url: '/api/estado', headers: { cookie: dispositivo } })).statusCode
    ).toBe(403);
  });
  it('bloqueia convite expirado e gerenciamento remoto', async () => {
    const c = await convite();
    db.prepare('UPDATE convite_dispositivo SET expira_em=?').run('2000-01-01T00:00:00.000Z');
    expect(
      (
        await lan.inject({
          method: 'POST',
          url: '/api/parear',
          payload: { token: c.token, pin: c.pin, nome: 'Tablet' }
        })
      ).statusCode
    ).toBe(403);
    expect(
      (await lan.inject({ method: 'POST', url: '/api/dispositivos/convite', headers: { cookie: admin } }))
        .statusCode
    ).toBe(403);
  });
});

function decodificar(texto: string) {
  const m = matrizQr(texto),
    scale = 5,
    size = (m.length + 8) * scale,
    pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < m.length; y++)
    for (let x = 0; x < m.length; x++)
      if (m[y]![x])
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const i = (((y + 4) * scale + dy) * size + (x + 4) * scale + dx) * 4;
            pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
          }
  return jsQR(pixels, size, size)?.data;
}
it('QR de pareamento é decodificado por biblioteca independente', () => {
  const url = 'https://192.168.1.10:4781/#parear=0123456789abcdef0123456789abcdef';
  expect(decodificar(url)).toBe(url);
});

it('aplicativo local não aceita host externo e preserva operação se LAN estiver inválida', async () => {
  expect(
    (await local.inject({ method: 'GET', url: '/api/estado', headers: { host: 'externo.example' } }))
      .statusCode
  ).toBe(403);
  const { iniciarServidor } = await import('../src/server/main.ts');
  const antigo = process.env.PETSHOP_LAN_IP;
  process.env.PETSHOP_LAN_IP = '203.0.113.1';
  const extra = mkdtempSync(join(tmpdir(), 'petshop-offline-'));
  try {
    const servidor = await iniciarServidor({ dataDir: extra, port: 0 });
    try {
      expect(servidor.lanUrl).toBeUndefined();
      expect((await servidor.app.inject({ method: 'GET', url: '/api/estado' })).statusCode).toBe(200);
    } finally {
      await servidor.app.close();
    }
  } finally {
    if (antigo === undefined) delete process.env.PETSHOP_LAN_IP;
    else process.env.PETSHOP_LAN_IP = antigo;
    rmSync(extra, { recursive: true, force: true });
  }
});

it('gera QR de URL longa sem o limite artificial de 106 bytes', () => {
  const texto = 'https://192.168.1.10:4781/#parear=' + 'a'.repeat(200);
  const m = matrizQr(texto);
  expect(m.length).toBeGreaterThan(37);
  expect(m.every((row) => row.length === m.length)).toBe(true);
  expect(decodificar(texto)).toBe(texto);
});
