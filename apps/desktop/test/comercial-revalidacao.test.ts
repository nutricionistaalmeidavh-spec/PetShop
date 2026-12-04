import { describe, expect, it, vi } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco } from '../src/server/db.ts';
import { criarApp } from '../src/server/app.ts';
import { iniciarRevalidacaoComercial, LicencaComercial } from '../src/server/licenca-comercial.ts';

async function preparar() {
  const dir = mkdtempSync(join(tmpdir(), 'petshop-revalidar-'));
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const email = 'comprador@example.com';
  let responder = (): Response => Response.json({ active: true, product: 'PETSHOP', expiresAt: null });
  const licenca: LicencaComercial = new LicencaComercial(dir, publicKey, async (url) => {
    if (url.endsWith('/v1/activation/verify')) {
      const payload = {
        licenseId: 'license-test',
        email,
        installationId: licenca.installationId,
        product: 'PETSHOP',
        kind: 'COMMERCIAL',
        issuedAt: new Date().toISOString(),
        expiresAt: null
      };
      return Response.json({
        entitlement: {
          payload,
          signature: sign('sha256', Buffer.from(JSON.stringify(payload)), {
            key: privateKey,
            dsaEncoding: 'ieee-p1363'
          }).toString('base64url')
        }
      });
    }
    expect(new URL(url).pathname).toBe('/v1/license/status');
    expect(new URL(url).searchParams.get('product')).toBe('PETSHOP');
    expect(new URL(url).searchParams.get('installationId')).toBe(licenca.installationId);
    return responder();
  });
  await licenca.ativar({ email, code: '123456' });
  return {
    licenca,
    dir,
    responderCom: (fn: () => Response) => {
      responder = fn;
    },
    reiniciar: () =>
      new LicencaComercial(dir, publicKey, async () => {
        throw Error('offline');
      }),
    limpar: () => rmSync(dir, { recursive: true, force: true })
  };
}

describe('revalidação comercial', () => {
  it('consulta na abertura, repete após 24 horas e encerra o agendamento', async () => {
    const f = await preparar();
    vi.useFakeTimers();
    let consultas = 0;
    f.responderCom(() => {
      consultas++;
      return Response.json({ active: true, product: 'PETSHOP', expiresAt: null });
    });
    const parar = iniciarRevalidacaoComercial(f.licenca);
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(consultas).toBe(1);
      await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
      expect(consultas).toBe(2);
      parar();
      await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
      expect(consultas).toBe(2);
    } finally {
      parar();
      vi.useRealTimers();
      f.limpar();
    }
  });

  it('tenta novamente após 15 minutos se a Central falhar', async () => {
    const f = await preparar();
    vi.useFakeTimers();
    let consultas = 0;
    f.responderCom(() => {
      consultas++;
      return new Response('', { status: 503 });
    });
    const parar = iniciarRevalidacaoComercial(f.licenca);
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(consultas).toBe(1);
      expect(f.licenca.estado().ativa).toBe(true);
      await vi.advanceTimersByTimeAsync(15 * 60 * 1000);
      expect(consultas).toBe(2);
      expect(f.licenca.estado().ativa).toBe(true);
    } finally {
      parar();
      vi.useRealTimers();
      f.limpar();
    }
  });

  it('mantém a licença ativa diante de falhas de conexão, HTTP ou respostas inválidas', async () => {
    const f = await preparar();
    try {
      for (const resposta of [
        () => {
          throw Error('offline');
        },
        () => new Response('', { status: 503 }),
        () => new Response('', { status: 404 }),
        () => Response.json({ active: false, product: 'PDV', expiresAt: null }),
        () => Response.json({ active: false }),
        () => new Response('invalid json')
      ]) {
        f.responderCom(resposta);
        await f.licenca.revalidar();
        expect(f.licenca.estado().ativa).toBe(true);
      }
      expect(f.reiniciar().estado().ativa).toBe(true);
    } finally {
      f.limpar();
    }
  });

  it('bloqueia as rotas operacionais e preserva o acesso ao estado da licença', async () => {
    const f = await preparar();
    const db = abrirBanco(join(f.dir, 'petshop.sqlite'));
    const app = await criarApp({ db, dataDir: f.dir, licencaComercial: f.licenca });
    try {
      expect((await app.inject({ url: '/api/tutores' })).statusCode).toBe(401);
      f.responderCom(() => Response.json({ active: false, product: 'PETSHOP', expiresAt: null }));
      await f.licenca.revalidar();
      expect((await app.inject({ url: '/api/tutores' })).statusCode).toBe(423);
      expect((await app.inject({ url: '/api/estado' })).json().licencaComercial.revogada).toBe(true);
    } finally {
      await app.close();
      db.close();
      f.limpar();
    }
  });

  it('bloqueia após confirmação da Central, inclusive após reiniciar sem internet', async () => {
    const f = await preparar();
    try {
      await f.licenca.revalidar();
      expect(f.licenca.estado().ativa).toBe(true);
      f.responderCom(() => Response.json({ active: false, product: 'PETSHOP', expiresAt: null }));
      await f.licenca.revalidar();
      expect(f.licenca.estado().ativa).toBe(false);
      expect(f.licenca.estado().revogada).toBe(true);
      expect(f.reiniciar().estado().ativa).toBe(false);
      expect(f.reiniciar().estado().revogada).toBe(true);
      await f.licenca.ativar({ email: 'comprador@example.com', code: '123456' });
      expect(f.licenca.estado().ativa).toBe(true);
      expect(f.reiniciar().estado().ativa).toBe(true);
    } finally {
      f.limpar();
    }
  });
});
