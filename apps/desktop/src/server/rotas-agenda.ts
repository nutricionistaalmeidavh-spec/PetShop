import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { agendamentoSchema, statusSchema } from '@petshop/contracts';
import {
  precoParaPorte,
  proximosStatus,
  validarTransicao,
  TransicaoInvalidaError,
  type Porte,
  type StatusAgendamento,
  type TabelaPorPorte
} from '@petshop/domain';
import { agora, type Db } from './db.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';

const periodoSchema = z.object({
  de: z.string().datetime({ offset: true }),
  ate: z.string().datetime({ offset: true })
});

const SELECT_AGENDAMENTO = `
  SELECT a.id, a.inicio, a.fim, a.status, a.revision, a.preco_centavos AS precoCentavos, a.observacoes,
         p.id AS petId, p.nome AS pet, p.porte, p.especie, p.alergias, p.temperamento,
         t.id AS tutorId, t.nome AS tutor, t.telefone, (t.consentimento_whatsapp_em IS NOT NULL) AS aceitaWhatsapp,
         s.nome AS servico
  FROM agendamento a
  JOIN pet p ON p.id = a.pet_id
  JOIN tutor t ON t.id = p.tutor_id
  JOIN servico s ON s.id = a.servico_id`;

type Linha = { status: StatusAgendamento; aceitaWhatsapp: number } & Record<string, unknown>;
const comProximos = (r: Linha) => ({ ...r, aceitaWhatsapp: !!r.aceitaWhatsapp, proximos: proximosStatus(r.status) });

export function rotasAgenda(app: FastifyInstance, db: Db) {
  app.get('/api/agenda', async (req) => {
    exigir(db, req, 'agenda.ler');
    const { de, ate } = validar(periodoSchema, req.query);
    const rows = db
      .prepare(`${SELECT_AGENDAMENTO} WHERE a.inicio >= ? AND a.inicio < ? ORDER BY a.inicio, a.id`)
      .all(new Date(de).toISOString(), new Date(ate).toISOString()) as Linha[];
    return rows.map(comProximos);
  });

  app.post('/api/agenda', async (req) => {
    const u = exigir(db, req, 'agenda.escrever');
    const d = validar(agendamentoSchema, req.body);
    return idempotente(db, d.commandId, 'agenda.criar', () => {
      const pet = db.prepare('SELECT porte FROM pet WHERE id = ? AND arquivado_em IS NULL').get(d.petId) as
        | { porte: Porte }
        | undefined;
      if (!pet) throw naoEncontrado('Pet');
      const servico = db.prepare('SELECT tabela FROM servico WHERE id = ? AND ativo = 1').get(d.servicoId) as
        | { tabela: string }
        | undefined;
      if (!servico) throw naoEncontrado('Serviço');
      const { precoCentavos, duracaoMin } = precoParaPorte(JSON.parse(servico.tabela) as TabelaPorPorte, pet.porte);
      const inicio = new Date(d.inicio);
      const fim = new Date(inicio.getTime() + duracaoMin * 60_000);
      const r = db
        .prepare(
          `INSERT INTO agendamento (pet_id, servico_id, inicio, fim, preco_centavos, status, observacoes, criado_por, criado_em)
           VALUES (?, ?, ?, ?, ?, 'agendado', ?, ?, ?)`
        )
        .run(d.petId, d.servicoId, inicio.toISOString(), fim.toISOString(), precoCentavos, d.observacoes, u.id, agora());
      const id = Number(r.lastInsertRowid);
      db.prepare(
        "INSERT INTO agendamento_status (agendamento_id, de, para, usuario_id, em) VALUES (?, NULL, 'agendado', ?, ?)"
      ).run(id, u.id, agora());
      auditar(db, u.id, 'criar', 'agendamento', id);
      return { id, precoCentavos, fim: fim.toISOString() };
    });
  });

  app.post('/api/agenda/:id/status', async (req) => {
    const u = exigir(db, req, 'agenda.status');
    const { id } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    const d = validar(statusSchema, req.body);
    return idempotente(db, d.commandId, `agenda.status.${id}`, () => {
      const atual = db.prepare('SELECT status, revision FROM agendamento WHERE id = ?').get(id) as
        | { status: StatusAgendamento; revision: number }
        | undefined;
      if (!atual) throw naoEncontrado('Agendamento');
      if (atual.revision !== d.revision) {
        throw new ErroHttp(409, 'Este agendamento foi alterado em outro aparelho. A agenda foi atualizada.');
      }
      try {
        validarTransicao({ de: atual.status, para: d.para, motivo: d.motivo });
      } catch (e) {
        throw new ErroHttp(e instanceof TransicaoInvalidaError ? 409 : 400, (e as Error).message);
      }
      db.prepare('UPDATE agendamento SET status = ?, revision = revision + 1 WHERE id = ?').run(d.para, id);
      db.prepare(
        'INSERT INTO agendamento_status (agendamento_id, de, para, motivo, usuario_id, em) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, atual.status, d.para, d.motivo, u.id, agora());
      auditar(db, u.id, 'status', 'agendamento', id, { de: atual.status, para: d.para });
      const linha = db.prepare(`${SELECT_AGENDAMENTO} WHERE a.id = ?`).get(id) as Linha;
      return comProximos(linha);
    });
  });
}
