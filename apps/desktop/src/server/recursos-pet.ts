import type { ReservaEstacaoInput } from '@petshop/contracts';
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
  if (
    db
      .prepare(
        "SELECT 1 FROM reserva_estacao r JOIN agendamento a ON a.id=r.agendamento_id WHERE r.estacao_id=? AND a.id<>? AND a.status NOT IN ('cancelado','faltou','entregue') AND r.inicio<? AND r.fim>?"
      )
      .get(id, exc ?? 0, fim, inicio)
  )
    throw new ErroHttp(409, 'Estação ocupada neste horário.');
}
const tipos = { em_banho: 'banheira', em_secagem: 'secador', em_tosa: 'mesa' } as const;
const ordem = ['em_banho', 'em_secagem', 'em_tosa'];
export function etapasPermitidas(categorias: string) {
  const cat = categorias.split(',');
  const banho = cat.some((c) => ['banho', 'banho_tosa', 'hidratacao'].includes(c)),
    tosa = cat.some((c) => ['tosa', 'banho_tosa'].includes(c));
  return [...(banho ? ['em_banho', 'em_secagem'] : []), ...(tosa ? ['em_tosa'] : [])];
}
export function reservasDo(db: Db, id: number): ReservaEstacaoInput[] {
  return db
    .prepare(
      'SELECT etapa,estacao_id AS estacaoId,inicio_min AS inicioMin,duracao_min AS duracaoMin FROM reserva_estacao WHERE agendamento_id=? ORDER BY inicio_min'
    )
    .all(id) as ReservaEstacaoInput[];
}
export function validarReservas(
  db: Db,
  reservas: ReservaEstacaoInput[],
  categorias: string,
  inicio: string,
  duracao: number,
  exc?: number
) {
  const permitidas = etapasPermitidas(categorias),
    lista = [...reservas].sort((a, b) => a.inicioMin - b.inicioMin);
  let fimAnterior = 0,
    etapaAnterior = -1;
  return lista.map((r) => {
    const indice = ordem.indexOf(r.etapa);
    if (
      !permitidas.includes(r.etapa) ||
      indice <= etapaAnterior ||
      r.inicioMin < fimAnterior ||
      r.inicioMin + r.duracaoMin > duracao
    )
      throw new ErroHttp(400, 'Etapas incompatíveis, sobrepostas, repetidas ou fora da duração do serviço.');
    etapaAnterior = indice;
    fimAnterior = r.inicioMin + r.duracaoMin;
    const e = db.prepare('SELECT tipo FROM estacao WHERE id=? AND ativa=1').get(r.estacaoId) as
      | { tipo: string }
      | undefined;
    if (!e) throw new ErroHttp(409, 'Estação inativa ou inexistente.');
    if (e.tipo !== tipos[r.etapa] && e.tipo !== 'outro')
      throw new ErroHttp(400, 'Tipo de estação incompatível com a etapa.');
    const de = new Date(Date.parse(inicio) + r.inicioMin * 60000).toISOString(),
      ate = new Date(Date.parse(inicio) + fimAnterior * 60000).toISOString();
    validarEstacao(db, r.estacaoId, de, ate, exc);
    return { ...r, inicio: de, fim: ate };
  });
}
export function gravarReservas(db: Db, id: number, reservas: ReturnType<typeof validarReservas>) {
  db.prepare('DELETE FROM reserva_estacao WHERE agendamento_id=?').run(id);
  const stmt = db.prepare(
    'INSERT INTO reserva_estacao(agendamento_id,etapa,estacao_id,inicio_min,duracao_min,inicio,fim) VALUES(?,?,?,?,?,?,?)'
  );
  for (const r of reservas) stmt.run(id, r.etapa, r.estacaoId, r.inicioMin, r.duracaoMin, r.inicio, r.fim);
}
export function validarOcupacaoAtual(db: Db, id: number, para: string) {
  const operacional = ['check_in', 'em_banho', 'em_secagem', 'em_tosa'];
  if (!operacional.includes(para)) return;
  const alvo = db
    .prepare(
      'SELECT COALESCE((SELECT estacao_id FROM reserva_estacao WHERE agendamento_id=a.id AND etapa=?),a.estacao_id) AS estacao FROM agendamento a WHERE id=?'
    )
    .get(para, id) as { estacao: number | null };
  if (!alvo.estacao) return;
  const outro = db
    .prepare(
      "SELECT 1 FROM agendamento a WHERE a.id<>? AND a.status IN ('check_in','em_banho','em_secagem','em_tosa') AND (a.estacao_id=? OR EXISTS(SELECT 1 FROM reserva_estacao r WHERE r.agendamento_id=a.id AND r.etapa=a.status AND r.estacao_id=?))"
    )
    .get(id, alvo.estacao, alvo.estacao);
  if (outro) throw new ErroHttp(409, 'Estação ainda em uso por outro pet. Finalize a etapa anterior.');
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
              "SELECT 1 FROM agendamento a WHERE a.status NOT IN ('cancelado','faltou','entregue') AND (a.estacao_id=? OR EXISTS(SELECT 1 FROM reserva_estacao r WHERE r.agendamento_id=a.id AND r.estacao_id=?))"
            )
            .get(d.id, d.id)
        )
          throw new ErroHttp(409, 'Remova as reservas ativas antes de desativar.');
        if (
          d.id &&
          db
            .prepare(
              "SELECT 1 FROM estacao e JOIN reserva_estacao r ON r.estacao_id=e.id JOIN agendamento a ON a.id=r.agendamento_id WHERE e.id=? AND e.tipo<>? AND a.status NOT IN ('cancelado','faltou','entregue')"
            )
            .get(d.id, d.tipo)
        )
          throw new ErroHttp(409, 'Não altere o tipo de uma estação com reservas ativas.');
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
