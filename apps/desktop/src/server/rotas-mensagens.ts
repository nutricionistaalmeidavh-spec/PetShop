import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from './db.ts';
import { exigir, validar, idempotente, auditar } from './contexto.ts';
export function rotasMensagens(app: FastifyInstance, db: Db) {
  app.get('/api/mensagens/modelos', async (req) => {
    exigir(db, req, 'agenda.ler');
    return db.prepare('SELECT tipo,texto FROM mensagem_modelo ORDER BY tipo').all();
  });
  app.post('/api/mensagens/modelos', async (req) => {
    const u = exigir(db, req, 'usuarios.gerenciar');
    const d = validar(
      z.object({
        commandId: z.string().uuid(),
        tipo: z.enum(['pronto', 'lembrete', 'retorno']),
        texto: z.string().trim().min(1).max(1000)
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'mensagem.modelo.' + d.tipo,
      () => {
        db.prepare('UPDATE mensagem_modelo SET texto=? WHERE tipo=?').run(d.texto, d.tipo);
        auditar(db, u.id, 'editar_modelo', 'mensagem', null, { tipo: d.tipo });
        return { ok: true };
      },
      { autor: u.id, dados: d }
    );
  });
}
