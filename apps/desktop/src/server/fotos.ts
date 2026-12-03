import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from './db.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';

const parametros = z.object({ tipo: z.enum(['pet', 'produto']), id: z.string().min(1).max(80) });
const corpo = z.object({
  commandId: z.string().uuid(),
  base64: z.string().max(800000).nullable()
});

export function rotasFotos(app: FastifyInstance, db: Db) {
  app.get('/api/fotos/:tipo/:id', async (req, rep) => {
    exigir(db, req);
    const { tipo, id } = validar(parametros, req.params);
    if (tipo === 'pet') {
      const u = exigir(db, req, 'agenda.ler');
      if (
        u.perfil === 'banhista' &&
        !db.prepare('SELECT 1 FROM agendamento WHERE pet_id=? AND profissional_id=?').get(id, u.id)
      ) {
        throw naoEncontrado('Foto');
      }
    } else {
      exigir(db, req, 'erp.vender');
    }
    const row =
      tipo === 'pet'
        ? db.prepare('SELECT foto FROM pet WHERE id=? AND arquivado_em IS NULL').get(id)
        : db.prepare('SELECT foto FROM produto WHERE id=?').get(id);
    if (!row?.foto) throw naoEncontrado('Foto');
    return rep
      .type('image/jpeg')
      .header('X-Content-Type-Options', 'nosniff')
      .send(Buffer.from(row.foto as Uint8Array));
  });
  app.post('/api/fotos/:tipo/:id', async (req) => {
    exigir(db, req);
    const { tipo, id } = validar(parametros, req.params);
    const u = exigir(db, req, tipo === 'pet' ? 'tutores.escrever' : 'erp.gerenciar');
    const d = validar(corpo, req.body);
    const dados = d.base64 === null ? null : Buffer.from(d.base64, 'base64');
    if (
      dados &&
      (dados.length < 4 ||
        dados.length > 600000 ||
        dados.toString('base64') !== d.base64 ||
        dados[0] !== 255 ||
        dados[1] !== 216 ||
        dados[dados.length - 2] !== 255 ||
        dados[dados.length - 1] !== 217)
    ) {
      throw new ErroHttp(400, 'Foto JPEG inválida ou grande demais.');
    }
    return idempotente(
      db,
      d.commandId,
      'foto.' + tipo + '.' + id,
      () => {
        const r =
          tipo === 'pet'
            ? db.prepare('UPDATE pet SET foto=? WHERE id=? AND arquivado_em IS NULL').run(dados, id)
            : db.prepare('UPDATE produto SET foto=? WHERE id=?').run(dados, id);
        if (!r.changes) throw naoEncontrado('Cadastro');
        auditar(db, u.id, dados ? 'salvar_foto' : 'remover_foto', tipo, tipo === 'pet' ? Number(id) : null, {
          id
        });
        return { ok: true };
      },
      { autor: u.id, dados: d }
    );
  });
}
