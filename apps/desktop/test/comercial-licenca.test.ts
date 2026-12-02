import { describe, expect, it } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco } from '../src/server/db.ts';
import { criarApp } from '../src/server/app.ts';
import { LicencaComercial } from '../src/server/licenca-comercial.ts';

describe('edição comercial', () => {
  it('bloqueia o backend antes da ativação, aceita assinatura válida e funciona offline após reiniciar', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'petshop-commercial-'));
    const db = abrirBanco(join(dir, 'petshop.sqlite'));
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const assinar = (installationId: string, product = 'PETSHOP') => {
      const payload = {
        licenseId: 'lic-test',
        email: 'comprador@example.com',
        installationId,
        product,
        kind: 'COMMERCIAL',
        issuedAt: new Date().toISOString(),
        expiresAt: null
      };
      return {
        payload,
        signature: sign('sha256', Buffer.from(JSON.stringify(payload)), {
          key: privateKey,
          dsaEncoding: 'ieee-p1363'
        }).toString('base64url')
      };
    };
    const fake = async (): Promise<Response> =>
      new Response(JSON.stringify({ entitlement: assinar(licenca.installationId) }));
    const licenca: LicencaComercial = new LicencaComercial(dir, publicKey, fake);
    const app = await criarApp({ db, dataDir: dir, licencaComercial: licenca });
    try {
      expect((await app.inject({ url: '/api/estado' })).json().licencaComercial.ativa).toBe(false);
      expect((await app.inject({ url: '/api/tutores' })).statusCode).toBe(423);
      expect((await app.inject({ method: 'POST', url: '/api/setup', payload: {} })).statusCode).toBe(423);
      expect(licenca.validar(assinar('outra-instalacao'))).toBe(false);
      expect(licenca.validar(assinar(licenca.installationId, 'PDV_NEXUS_2'))).toBe(false);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/comercial/ativar',
            payload: { email: 'comprador@example.com', code: '123456' }
          })
        ).statusCode
      ).toBe(200);
      expect((await app.inject({ url: '/api/estado' })).json().licencaComercial.ativa).toBe(true);
      expect((await app.inject({ url: '/api/tutores' })).statusCode).toBe(401);
      const offline = new LicencaComercial(dir, publicKey, async () => {
        throw Error('offline');
      });
      expect(offline.estado().ativa).toBe(true);
    } finally {
      await app.close();
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
