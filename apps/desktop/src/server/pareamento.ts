import { randomBytes, randomInt } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { agora, transacao, type Db } from './db.ts';
import { auditar, exigir, validar } from './contexto.ts';
import { ErroHttp } from './erros.ts';
import { hashToken } from './seguranca.ts';
import { qrDataUrl } from './qr.ts';
import { interfacesLan, lerConfigLan, salvarConfigLan } from './lan-config.ts';
export const COOKIE_DISPOSITIVO = 'petshop_dispositivo';
export function dispositivoDaRequisicao(db: Db, req: FastifyRequest): number | null {
  const token = req.cookies[COOKIE_DISPOSITIVO];
  if (!token) return null;
  const row = db
    .prepare('SELECT id FROM dispositivo WHERE token_hash=? AND revogado_em IS NULL')
    .get(hashToken(token)) as { id: number } | undefined;
  return row?.id ?? null;
}
export function rotasPareamento(
  app: FastifyInstance,
  db: Db,
  modoLan: boolean,
  lanUrl: string | undefined,
  lanErro: string | undefined,
  dataDir: string,
  portaLocal: number
) {
  const admin = (req: FastifyRequest) => {
    if (modoLan) throw new ErroHttp(403, 'Gerencie os aparelhos no computador principal.');
    return exigir(db, req, 'usuarios.gerenciar');
  };
  app.get('/api/dispositivos/config', async (req) => {
    admin(req);
    let salva: null | { habilitado: boolean; ip: string; porta: number } = null;
    try {
      const c = lerConfigLan(dataDir);
      if (c) salva = { habilitado: c.habilitado, ip: c.ip, porta: c.porta };
    } catch {}
    return {
      habilitado: !!lanUrl,
      url: lanUrl ?? null,
      erro: lanErro ?? null,
      interfaces: interfacesLan(),
      salva,
      ambiente: !!(process.env.PETSHOP_LAN_IP || process.env.PETSHOP_LAN_CERT || process.env.PETSHOP_LAN_KEY)
    };
  });
  app.post('/api/dispositivos/config', async (req) => {
    const u = admin(req);
    if (process.env.PETSHOP_LAN_IP || process.env.PETSHOP_LAN_CERT || process.env.PETSHOP_LAN_KEY)
      throw new ErroHttp(
        409,
        'A configuração por ambiente tem precedência. Remova-a antes de configurar pela interface.'
      );
    const d = validar(
      z.object({
        habilitado: z.boolean(),
        ip: z.string().max(45),
        porta: z.number().int(),
        cert: z.string().max(64000),
        key: z.string().max(64000)
      }),
      req.body
    );
    try {
      salvarConfigLan(dataDir, d, portaLocal);
    } catch {
      throw new ErroHttp(400, 'Confira IP, porta, certificado e chave privada correspondentes.');
    }
    auditar(db, u.id, 'configurar_lan', 'sistema', null, {
      habilitado: d.habilitado,
      ip: d.ip,
      porta: d.porta
    });
    return { ok: true, reiniciar: true };
  });
  app.get('/api/dispositivos', async (req) => {
    admin(req);
    return db
      .prepare(
        'SELECT id,nome,criado_em AS criadoEm,revogado_em AS revogadoEm FROM dispositivo ORDER BY id DESC'
      )
      .all();
  });
  app.post('/api/dispositivos/convite', async (req) => {
    const u = admin(req);
    if (!lanUrl) throw new ErroHttp(409, 'Ative HTTPS na rede local antes de parear.');
    const token = randomBytes(16).toString('hex'),
      pin = String(randomInt(1000000)).padStart(6, '0'),
      expiraEm = new Date(Date.now() + 5 * 60000).toISOString();
    const url = lanUrl + '/#parear=' + token;
    const qr = qrDataUrl(url);
    transacao(db, () => {
      db.prepare('DELETE FROM convite_dispositivo WHERE expira_em<=? OR usado_em IS NOT NULL').run(agora());
      db.prepare('DELETE FROM convite_dispositivo WHERE autor_id=?').run(u.id);
      db.prepare(
        'INSERT INTO convite_dispositivo(token_hash,pin_hash,autor_id,expira_em) VALUES(?,?,?,?)'
      ).run(hashToken(token), hashToken(token + ':' + pin), u.id, expiraEm);
      auditar(db, u.id, 'convite', 'dispositivo', null);
    });
    return { token, pin, url, qr, expiraEm };
  });
  app.post('/api/dispositivos/:id/revogar', async (req) => {
    const u = admin(req);
    const { id } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    transacao(db, () => {
      db.prepare('UPDATE dispositivo SET revogado_em=? WHERE id=? AND revogado_em IS NULL').run(agora(), id);
      db.prepare('DELETE FROM sessao WHERE dispositivo_id=?').run(id);
      auditar(db, u.id, 'revogar', 'dispositivo', id);
    });
    return { ok: true };
  });
  app.post('/api/parear', async (req, rep) => {
    if (!modoLan) throw new ErroHttp(403, 'Pareamento disponível somente por HTTPS na LAN.');
    const d = validar(
      z.object({
        token: z.string().regex(/^[a-f0-9]{32}$/),
        pin: z.string().regex(/^\d{6}$/),
        nome: z.string().trim().min(1).max(80)
      }),
      req.body
    );
    const token = hashToken(d.token);
    const deviceToken = randomBytes(32).toString('base64url');
    const ok = transacao(db, () => {
      const c = db
        .prepare(
          'SELECT pin_hash,autor_id,expira_em,tentativas,usado_em FROM convite_dispositivo WHERE token_hash=?'
        )
        .get(token) as
        | {
            pin_hash: string;
            autor_id: number;
            expira_em: string;
            tentativas: number;
            usado_em: string | null;
          }
        | undefined;
      if (!c || c.usado_em || c.expira_em <= agora() || c.tentativas >= 5) return false;
      if (c.pin_hash !== hashToken(d.token + ':' + d.pin)) {
        db.prepare('UPDATE convite_dispositivo SET tentativas=tentativas+1 WHERE token_hash=?').run(token);
        return false;
      }
      db.prepare('UPDATE convite_dispositivo SET usado_em=? WHERE token_hash=?').run(agora(), token);
      const result = db
        .prepare('INSERT INTO dispositivo(nome,token_hash,criado_em) VALUES(?,?,?)')
        .run(d.nome, hashToken(deviceToken), agora());
      auditar(db, c.autor_id, 'parear', 'dispositivo', Number(result.lastInsertRowid));
      return true;
    });
    if (!ok) throw new ErroHttp(403, 'Convite inválido, expirado ou bloqueado. Gere outro no computador.');
    rep.setCookie(COOKIE_DISPOSITIVO, deviceToken, {
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 365 * 86400
    });
    rep.clearCookie('petshop_sessao', { path: '/', secure: true });
    return { ok: true };
  });
}
