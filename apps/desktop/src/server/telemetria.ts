import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from './db.ts';
import { exigir, validar, idempotente, auditar } from './contexto.ts';
import { ErroHttp } from './erros.ts';
const allow: Record<string, string> = {
  '/api/erp/vendas': 'venda',
  '/api/agenda': 'agendamento',
  '/api/pacotes': 'pacote',
  '/api/gestao/importar': 'importacao'
};
export function rotasTelemetria(app: FastifyInstance, db: Db, modoLan: boolean) {
  const ativo = () =>
    !!(db.prepare('SELECT habilitada FROM telemetria_config WHERE id=1').get() as { habilitada: number })
      .habilitada;
  app.get('/api/telemetria', async (req) => {
    exigir(db, req, 'usuarios.gerenciar');
    if (modoLan) throw new ErroHttp(403, 'Configuração apenas no computador principal.');
    return {
      habilitada: ativo(),
      contagens: db
        .prepare('SELECT dia,evento,quantidade FROM telemetria_dia ORDER BY dia DESC,evento LIMIT 500')
        .all()
    };
  });
  app.post('/api/telemetria', async (req) => {
    const u = exigir(db, req, 'usuarios.gerenciar');
    if (modoLan) throw new ErroHttp(403, 'Configuração apenas no computador principal.');
    const d = validar(z.object({ commandId: z.string().uuid(), habilitada: z.boolean() }), req.body);
    return idempotente(
      db,
      d.commandId,
      'telemetria.config',
      () => {
        db.prepare('UPDATE telemetria_config SET habilitada=? WHERE id=1').run(d.habilitada ? 1 : 0);
        if (!d.habilitada) db.exec('DELETE FROM telemetria_dia');
        auditar(db, u.id, 'telemetria_optin', 'sistema', null, { habilitada: d.habilitada });
        return { ok: true };
      },
      { autor: u.id, dados: d }
    );
  });
  app.addHook('onResponse', async (req, rep) => {
    const evento = req.method === 'POST' ? allow[(req.url.split('?')[0] ?? '')] : undefined;
    if (!evento || rep.statusCode < 200 || rep.statusCode >= 300) return;
    try {
      if (ativo()) {
        const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
        db.prepare(
          'INSERT INTO telemetria_dia(dia,evento,quantidade) VALUES(?,?,1) ON CONFLICT(dia,evento) DO UPDATE SET quantidade=quantidade+1'
        ).run(dia, evento);
        db.prepare("DELETE FROM telemetria_dia WHERE dia<date('now','-90 days')").run();
      }
    } catch {
      /* telemetria jamais bloqueia o núcleo */
    }
  });
}
