import { readFileSync } from 'node:fs';
import { createPublicKey, createHash, type KeyObject } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { agora, type Db } from './db.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';
import { ErroHttp } from './erros.ts';
import { verifyLicense } from './vendor/licensing.mjs';
function chave(): KeyObject | null {
  try {
    const path = process.env.PETSHOP_LICENSE_PUBLIC_KEY;
    if (!path) return null;
    const key = createPublicKey(readFileSync(path));
    return key.asymmetricKeyType === 'ed25519' ? key : null;
  } catch {
    return null;
  }
}
function empresa(db: Db) {
  return (db.prepare('SELECT id FROM identidade_empresa').get() as { id: string }).id;
}
export function verificarPetShop(token: string, key: KeyObject, empresaId: string, now = Date.now()) {
  const r = verifyLicense(token, key, { product: 'petshop', deviceId: empresaId, now });
  if (!r.valid || !r.payload) return { valida: false, motivo: r.reason, payload: null };
  if (
    !Array.isArray(r.payload.deviceIds) ||
    !r.payload.deviceIds.includes(empresaId) ||
    Date.parse(r.payload.issuedAt) > now + 300000
  )
    return { valida: false, motivo: 'installation-mismatch', payload: null };
  return { valida: true, motivo: 'ok', payload: r.payload };
}
export function rotasLicenca(app: FastifyInstance, db: Db, modoLan: boolean) {
  app.get('/api/licenca', async (req) => {
    exigir(db, req, 'usuarios.gerenciar');
    if (modoLan) throw new ErroHttp(403, 'Gerencie a licença no computador principal.');
    const key = chave(),
      empresaId = empresa(db),
      row = db.prepare('SELECT token FROM licenca_local WHERE id=1').get() as { token: string } | undefined;
    const r = key && row ? verificarPetShop(row.token, key, empresaId) : null;
    return {
      empresaId,
      configurada: !!key,
      edicao: r?.valida ? 'comercial' : 'livre',
      valida: !!r?.valida,
      motivo: r?.motivo ?? null,
      expiraEm: r?.payload?.expiresAt ?? null,
      features: r?.payload?.features ?? []
    };
  });
  app.post('/api/licenca', async (req) => {
    const u = exigir(db, req, 'usuarios.gerenciar');
    if (modoLan) throw new ErroHttp(403, 'Gerencie a licença no computador principal.');
    const d = validar(
      z.object({ commandId: z.string().uuid(), token: z.string().trim().min(10).max(16000) }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'licenca.ativar',
      () => {
        const key = chave();
        if (!key)
          throw new ErroHttp(
            409,
            'Chave pública do emissor não configurada. O núcleo livre continua disponível.'
          );
        const r = verificarPetShop(d.token, key, empresa(db));
        if (!r.valida) throw new ErroHttp(400, 'Licença inválida para esta instalação.');
        db.prepare(
          'INSERT INTO licenca_local(id,token,em,usuario_id) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET token=excluded.token,em=excluded.em,usuario_id=excluded.usuario_id'
        ).run(d.token, agora(), u.id);
        auditar(db, u.id, 'licenca_ativada', 'sistema', null, { licenseId: r.payload?.licenseId });
        return { ok: true };
      },
      { autor: u.id, dados: { hash: createHash('sha256').update(d.token).digest('hex') } }
    );
  });
}
