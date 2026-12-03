import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { agora, type Db } from './db.ts';
import { exigir, validar, idempotente, auditar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';

const idSchema = z.object({ id: z.coerce.number().int().positive() });
const comando = z.object({ commandId: z.string().uuid() });
export function validarEstacao(
  db: Db,
  id: number | null | undefined,
  inicio: string,
  fim: string,
  exc?: number
) {
  if (!id) return;
  if (!db.prepare('SELECT 1 FROM estacao WHERE id=? AND ativa=1').get(id))
    throw new ErroHttp(409, 'Estação inativa ou inexistente.');
  if (
    db
      .prepare(
        "SELECT 1 FROM agendamento WHERE estacao_id=? AND id<>? AND status NOT IN ('cancelado','faltou','entregue') AND inicio<? AND fim>?"
      )
      .get(id, exc ?? 0, fim, inicio)
  )
    throw new ErroHttp(409, 'Estação ocupada neste horário.');
}
function petAtivo(db: Db, id: number) {
  if (
    !db
      .prepare(
        'SELECT 1 FROM pet p JOIN tutor t ON t.id=p.tutor_id WHERE p.id=? AND p.arquivado_em IS NULL AND t.arquivado_em IS NULL'
      )
      .get(id)
  )
    throw naoEncontrado('Pet');
}
export function rotasRecursosPet(app: FastifyInstance, db: Db) {
  app.get('/api/estacoes', async (req) => {
    exigir(db, req, 'agenda.escrever');
    return db.prepare('SELECT id,nome,tipo,ativa FROM estacao ORDER BY nome').all();
  });
  app.post('/api/estacoes', async (req) => {
    const u = exigir(db, req, 'servicos.gerenciar');
    const d = validar(
      comando.extend({
        id: z.number().int().positive().optional(),
        nome: z.string().trim().min(1).max(80),
        tipo: z.enum(['banheira', 'mesa', 'secador', 'outro']),
        ativa: z.boolean().default(true)
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'estacao.salvar',
      () => {
        if (db.prepare('SELECT 1 FROM estacao WHERE nome=? COLLATE NOCASE AND id<>?').get(d.nome, d.id ?? 0))
          throw new ErroHttp(409, 'Nome de estação já cadastrado.');
        if (
          d.id &&
          !d.ativa &&
          db
            .prepare(
              "SELECT 1 FROM agendamento WHERE estacao_id=? AND status NOT IN ('cancelado','faltou','entregue')"
            )
            .get(d.id)
        )
          throw new ErroHttp(409, 'Remova as reservas ativas antes de desativar.');
        let id = d.id;
        if (id) {
          if (
            !db
              .prepare('UPDATE estacao SET nome=?,tipo=?,ativa=? WHERE id=?')
              .run(d.nome, d.tipo, Number(d.ativa), id).changes
          )
            throw naoEncontrado('Estação');
        } else
          id = Number(
            db
              .prepare('INSERT INTO estacao(nome,tipo,ativa) VALUES(?,?,?)')
              .run(d.nome, d.tipo, Number(d.ativa)).lastInsertRowid
          );
        auditar(db, u.id, 'salvar', 'estacao', id);
        return { id };
      },
      { autor: u.id, dados: d }
    );
  });
  app.get('/api/pets/:id/vacinas', async (req) => {
    exigir(db, req, 'tutores.ler');
    const { id } = validar(idSchema, req.params);
    petAtivo(db, id);
    return db
      .prepare(
        'SELECT id,nome,aplicacao,proxima,observacoes FROM pet_vacina WHERE pet_id=? AND arquivada_em IS NULL ORDER BY aplicacao DESC,id DESC'
      )
      .all(id);
  });
  app.post('/api/pets/:id/vacinas', async (req) => {
    const u = exigir(db, req, 'tutores.escrever');
    const { id } = validar(idSchema, req.params);
    const d = validar(
      comando
        .extend({
          vacinaId: z.number().int().positive().optional(),
          nome: z.string().trim().min(1).max(100),
          aplicacao: z.string().date(),
          proxima: z.string().date().nullable(),
          observacoes: z.string().trim().max(1000).default('')
        })
        .refine((v) => !v.proxima || v.proxima >= v.aplicacao, 'Próxima dose anterior à aplicação.'),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'vacina.salvar.' + id,
      () => {
        petAtivo(db, id);
        let vacinaId = d.vacinaId;
        if (vacinaId) {
          if (
            !db
              .prepare(
                'UPDATE pet_vacina SET nome=?,aplicacao=?,proxima=?,observacoes=? WHERE id=? AND pet_id=? AND arquivada_em IS NULL'
              )
              .run(d.nome, d.aplicacao, d.proxima, d.observacoes, vacinaId, id).changes
          )
            throw naoEncontrado('Vacina');
        } else
          vacinaId = Number(
            db
              .prepare(
                'INSERT INTO pet_vacina(pet_id,nome,aplicacao,proxima,observacoes,criado_por,criado_em) VALUES(?,?,?,?,?,?,?)'
              )
              .run(id, d.nome, d.aplicacao, d.proxima, d.observacoes, u.id, agora()).lastInsertRowid
          );
        auditar(db, u.id, 'salvar', 'vacina', vacinaId, { petId: id });
        return { id: vacinaId };
      },
      { autor: u.id, dados: d }
    );
  });
  app.post('/api/pets/:id/vacinas/arquivar', async (req) => {
    const u = exigir(db, req, 'tutores.escrever');
    const { id } = validar(idSchema, req.params);
    const d = validar(comando.extend({ vacinaId: z.number().int().positive() }), req.body);
    return idempotente(
      db,
      d.commandId,
      'vacina.arquivar.' + id,
      () => {
        petAtivo(db, id);
        if (
          !db
            .prepare('UPDATE pet_vacina SET arquivada_em=? WHERE id=? AND pet_id=? AND arquivada_em IS NULL')
            .run(agora(), d.vacinaId, id).changes
        )
          throw naoEncontrado('Vacina');
        auditar(db, u.id, 'arquivar', 'vacina', d.vacinaId);
        return { ok: true };
      },
      { autor: u.id, dados: d }
    );
  });
  app.get('/api/lembretes/config', async (req) => {
    exigir(db, req, 'tutores.ler');
    return db
      .prepare('SELECT dias_banho AS diasBanho,dias_vacina AS diasVacina FROM lembrete_config WHERE id=1')
      .get();
  });
  app.post('/api/lembretes/config', async (req) => {
    const u = exigir(db, req, 'servicos.gerenciar');
    const d = validar(
      comando.extend({
        diasBanho: z.number().int().min(1).max(365),
        diasVacina: z.number().int().min(0).max(90)
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'lembrete.config',
      () => {
        db.prepare('UPDATE lembrete_config SET dias_banho=?,dias_vacina=? WHERE id=1').run(
          d.diasBanho,
          d.diasVacina
        );
        auditar(db, u.id, 'editar', 'lembrete', 1);
        return { ok: true };
      },
      { autor: u.id, dados: d }
    );
  });
}
