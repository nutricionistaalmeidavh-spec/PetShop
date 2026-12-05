import {
  validarEstacao,
  validarReservas,
  gravarReservas,
  reservasDo,
  validarOcupacaoAtual
} from './recursos-pet.ts';
import { paginaLista } from './paginacao.ts';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { registrarAcerto } from './erp.ts';
import { validarDisponibilidade, validarExcecoes } from './escala.ts';
import { consumirPacote } from './rotas-operacao.ts';
import { agendamentoSchema, statusSchema, reservaEstacaoSchema } from '@petshop/contracts';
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
         p.id AS petId, p.nome AS pet, p.porte, p.especie, p.raca, (p.foto IS NOT NULL) AS temFoto, p.alergias, p.temperamento,
         t.id AS tutorId, t.nome AS tutor, t.telefone, (t.consentimento_whatsapp_em IS NOT NULL) AS aceitaWhatsapp,
         COALESCE((SELECT GROUP_CONCAT(s2.nome,' + ') FROM agendamento_servico asi JOIN servico s2 ON s2.id=asi.servico_id WHERE asi.agendamento_id=a.id),s.nome) AS servico,
         a.profissional_id AS profissionalId,u.nome AS profissional,a.estacao_id AS estacaoId,(SELECT nome FROM estacao WHERE id=a.estacao_id) AS estacao,a.global_id AS globalId,a.serie_id AS serieId,
         EXISTS(SELECT 1 FROM agendamento_status ast WHERE ast.agendamento_id=a.id AND ast.para='em_secagem') AS secagemRealizada,
         (SELECT json_group_array(json_object('etapa',r.etapa,'estacaoId',r.estacao_id,'estacao',e.nome,'inicioMin',r.inicio_min,'duracaoMin',r.duracao_min,'inicio',r.inicio,'fim',r.fim)) FROM reserva_estacao r JOIN estacao e ON e.id=r.estacao_id WHERE r.agendamento_id=a.id) AS reservasJson,
         (SELECT GROUP_CONCAT(asi.categoria,',') FROM agendamento_servico asi WHERE asi.agendamento_id=a.id) AS categorias,
         (SELECT ac.tipo FROM atendimento_acerto ac JOIN atendimento at ON at.id=ac.atendimento_id WHERE at.agendamento_id=a.id) AS acerto,
         COALESCE((SELECT SUM(d.total) FROM devolucao d JOIN atendimento at ON at.id=d.atendimento_id WHERE at.agendamento_id=a.id),0) AS reembolsadoCentavos,
         COALESCE((SELECT MAX(0,c.valor-COALESCE((SELECT SUM(m.valor) FROM financeiro_mov m WHERE m.conta_id=c.id),0)-COALESCE((SELECT SUM(x.valor) FROM conta_abatimento x WHERE x.conta_id=c.id),0)) FROM conta c JOIN atendimento at ON c.origem='atendimento:'||at.id WHERE at.agendamento_id=a.id AND c.cancelado_em IS NULL),0) AS saldoFiado
  FROM agendamento a
  JOIN pet p ON p.id = a.pet_id
  JOIN tutor t ON t.id = p.tutor_id
  JOIN servico s ON s.id = a.servico_id LEFT JOIN usuario u ON u.id=a.profissional_id`;

type Linha = { status: StatusAgendamento; aceitaWhatsapp: number } & Record<string, unknown>;
function proximosPorServico(status: StatusAgendamento, categorias: string, secagemReservada = false) {
  const cat = categorias.split(',');
  const banho = cat.some((c) => ['banho', 'banho_tosa', 'hidratacao'].includes(c));
  const tosa = cat.some((c) => ['tosa', 'banho_tosa'].includes(c));
  return proximosStatus(status).filter((p) => {
    if (status === 'check_in' && (banho || tosa))
      return p === 'cancelado' || (banho ? p === 'em_banho' : p === 'em_tosa');
    if (status === 'em_banho')
      return p === 'em_secagem' || (!secagemReservada && (tosa ? p === 'em_tosa' : p === 'pronto'));
    if (status === 'em_secagem') return tosa ? p === 'em_tosa' : p === 'pronto';
    return true;
  });
}
const comProximos = (r: Linha) => {
  const { reservasJson, ...dados } = r;
  const reservas = JSON.parse(String(reservasJson ?? '[]')) as { etapa: string }[];
  return {
    ...dados,
    reservas,
    aceitaWhatsapp: !!r.aceitaWhatsapp,
    proximos: proximosPorServico(
      r.status,
      String(r.categorias ?? ''),
      reservas.some((x) => x.etapa === 'em_secagem')
    )
  };
};

export function rotasAgenda(app: FastifyInstance, db: Db) {
  const idSchema = z.object({ id: z.coerce.number().int().positive() });
  app.get('/api/profissionais', async (req) => {
    exigir(db, req, 'agenda.escrever');
    return db
      .prepare("SELECT id,nome FROM usuario WHERE ativo=1 AND perfil IN ('admin','banhista') ORDER BY nome")
      .all();
  });
  app.get('/api/agenda/:id/atendimento', async (req) => {
    const u = exigir(db, req, 'agenda.ler');
    const { id } = validar(idSchema, req.params);
    const row = db
      .prepare(
        "SELECT t.id,t.agendamento_id AS agendamentoId,t.check_in AS checkIn,t.check_out AS checkOut,t.checklist_entrada AS checklistEntrada,t.checklist_saida AS checklistSaida,t.observacoes,t.revision FROM atendimento t JOIN agendamento a ON a.id=t.agendamento_id WHERE a.id=? AND (?!='banhista' OR a.profissional_id=?)"
      )
      .get(id, u.perfil, u.id);
    if (!row) throw naoEncontrado('Atendimento');
    return row;
  });
  app.get('/api/pets/:id/historico', async (req, rep) => {
    exigir(db, req, 'agenda.escrever');
    const { id } = validar(idSchema, req.params);
    const rows = paginaLista(
      db,
      req,
      rep,
      SELECT_AGENDAMENTO + ' WHERE a.pet_id=? ORDER BY a.inicio DESC,a.id DESC',
      [id]
    );
    if (!rows.length) return rows;
    const ids = rows.map((r) => Number(r.id));
    const fotos = db
      .prepare(
        `SELECT a.agendamento_id AS agendamentoId, f.id, f.tipo, f.em FROM atendimento_anexo f JOIN atendimento a ON a.id=f.atendimento_id WHERE a.agendamento_id IN (${ids.map(() => '?').join(',')}) AND f.tipo IN ('antes','depois') ORDER BY f.em,f.id`
      )
      .all(...ids);
    const porAgendamento = new Map<number, typeof fotos>();
    for (const foto of fotos) {
      const key = Number(foto.agendamentoId);
      const lista = porAgendamento.get(key) ?? [];
      lista.push(foto);
      porAgendamento.set(key, lista);
    }
    return rows.map((r) => ({ ...r, fotos: porAgendamento.get(Number(r.id)) ?? [] }));
  });
  app.post('/api/agenda/:id/checklist', async (req) => {
    const u = exigir(db, req, 'agenda.status');
    const { id } = validar(idSchema, req.params);
    const d = validar(
      z.object({
        commandId: z.string().uuid(),
        revision: z.number().int().positive(),
        entrada: z.string().max(2000).nullable(),
        saida: z.string().max(2000).nullable(),
        observacoes: z.string().max(2000).nullable()
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'agenda.checklist.' + id,
      () => {
        const at = db
          .prepare(
            'SELECT t.revision,a.profissional_id,a.status FROM atendimento t JOIN agendamento a ON a.id=t.agendamento_id WHERE a.id=?'
          )
          .get(id) as { revision: number; profissional_id: number | null; status: string } | undefined;
        if (!at) throw naoEncontrado('Atendimento');
        if (u.perfil === 'banhista' && at.profissional_id !== u.id)
          throw new ErroHttp(403, 'Atendimento não atribuído.');
        if (['entregue', 'cancelado'].includes(at.status) || at.revision !== d.revision)
          throw new ErroHttp(409, 'Atendimento encerrado ou alterado.');
        db.prepare(
          'UPDATE atendimento SET checklist_entrada=?,checklist_saida=?,observacoes=?,revision=revision+1 WHERE agendamento_id=?'
        ).run(d.entrada, d.saida, d.observacoes, id);
        auditar(db, u.id, 'checklist', 'agendamento', id);
        return { revision: at.revision + 1 };
      },
      { autor: u.id, dados: d }
    );
  });
  app.get('/api/agenda', async (req) => {
    const u = exigir(db, req, 'agenda.ler');
    const { de, ate } = validar(periodoSchema, req.query);
    const rows = db
      .prepare(
        `${SELECT_AGENDAMENTO} WHERE a.fim > ? AND a.inicio < ? AND (?!='banhista' OR a.profissional_id=?) ORDER BY a.inicio, a.id`
      )
      .all(new Date(de).toISOString(), new Date(ate).toISOString(), u.perfil, u.id) as Linha[];
    return rows.map(comProximos);
  });

  app.post('/api/agenda', async (req) => {
    const u = exigir(db, req, 'agenda.escrever');
    const d = validar(agendamentoSchema, req.body);
    return idempotente(
      db,
      d.commandId,
      'agenda.criar',
      () => {
        const pet = db
          .prepare(
            'SELECT porte FROM pet WHERE id = ? AND arquivado_em IS NULL AND EXISTS (SELECT 1 FROM tutor t WHERE t.id=pet.tutor_id AND t.arquivado_em IS NULL)'
          )
          .get(d.petId) as { porte: Porte } | undefined;
        if (!pet) throw naoEncontrado('Pet');
        const linhas = [...new Set([d.servicoId, ...d.servicosAdicionais])].map((id) => {
          const s = db.prepare('SELECT tabela,categoria FROM servico WHERE id=? AND ativo=1').get(id) as
            | { tabela: string; categoria: string }
            | undefined;
          if (!s) throw naoEncontrado('Serviço');
          return {
            id,
            categoria: s.categoria,
            ...precoParaPorte(JSON.parse(s.tabela) as TabelaPorPorte, pet.porte)
          };
        });
        const precoCentavos = linhas.reduce((n, l) => n + l.precoCentavos, 0);
        const duracaoMin = linhas.reduce((n, l) => n + l.duracaoMin, 0);
        if (
          d.profissionalId &&
          !db
            .prepare("SELECT 1 FROM usuario WHERE id=? AND ativo=1 AND perfil IN ('admin','banhista')")
            .get(d.profissionalId)
        )
          throw naoEncontrado('Profissional');
        if (d.estacaoId && d.reservas?.length)
          throw new ErroHttp(400, 'Escolha reserva integral ou por etapa.');
        const serieId = d.recorrencia ? randomUUID() : null;
        const criados: { id: number; fim: string }[] = [];
        for (let i = 0; i < (d.recorrencia?.quantidade ?? 1); i++) {
          const inicio = new Date(
            new Date(d.inicio).getTime() + i * (d.recorrencia?.intervaloDias ?? 0) * 86400000
          );
          const fim = new Date(inicio.getTime() + duracaoMin * 60_000);
          validarDisponibilidade(db, d.profissionalId, inicio.toISOString(), fim.toISOString());
          validarExcecoes(db, d.profissionalId, inicio.toISOString(), fim.toISOString());
          validarEstacao(db, d.estacaoId, inicio.toISOString(), fim.toISOString());
          const reservas = validarReservas(
            db,
            d.reservas ?? [],
            linhas.map((l) => l.categoria).join(','),
            inicio.toISOString(),
            duracaoMin
          );
          if (
            db
              .prepare(
                "SELECT 1 FROM agendamento WHERE status NOT IN ('cancelado','faltou','entregue') AND inicio < ? AND fim > ? AND (pet_id=? OR profissional_id=?)"
              )
              .get(fim.toISOString(), inicio.toISOString(), d.petId, d.profissionalId ?? null)
          )
            throw new ErroHttp(409, 'Horário ocupado para o pet ou profissional.');
          const r = db
            .prepare(
              `INSERT INTO agendamento (pet_id, servico_id, inicio, fim, preco_centavos, status, observacoes, criado_por, criado_em, profissional_id,serie_id,estacao_id)
           VALUES (?, ?, ?, ?, ?, 'agendado', ?, ?, ?, ?, ?,?)`
            )
            .run(
              d.petId,
              d.servicoId,
              inicio.toISOString(),
              fim.toISOString(),
              precoCentavos,
              d.observacoes,
              u.id,
              agora(),
              d.profissionalId ?? null,
              serieId,
              d.estacaoId ?? null
            );
          const id = Number(r.lastInsertRowid);
          gravarReservas(db, id, reservas);
          for (const l of linhas)
            db.prepare(
              'INSERT INTO agendamento_servico(agendamento_id,servico_id,preco_centavos,duracao_min,categoria) VALUES (?,?,?,?,?)'
            ).run(id, l.id, l.precoCentavos, l.duracaoMin, l.categoria);
          db.prepare(
            "INSERT INTO agendamento_status (agendamento_id, de, para, usuario_id, em) VALUES (?, NULL, 'agendado', ?, ?)"
          ).run(id, u.id, agora());
          auditar(db, u.id, 'criar', 'agendamento', id);
          criados.push({ id, fim: fim.toISOString() });
        }
        const [primeiro] = criados;
        if (!primeiro) throw new Error('Nenhum agendamento criado.');
        return { ...primeiro, precoCentavos, ids: criados.map((c) => c.id), serieId };
      },
      { autor: u.id, dados: d }
    );
  });

  app.post('/api/agenda/:id/reagendar', async (req) => {
    const u = exigir(db, req, 'agenda.escrever');
    const { id } = validar(idSchema, req.params);
    const d = validar(
      z.object({
        commandId: z.string().uuid(),
        revision: z.number().int().positive(),
        inicio: z.string().datetime({ offset: true }),
        profissionalId: z.number().int().positive().nullable(),
        estacaoId: z.number().int().positive().nullable().optional(),
        reservas: z.array(reservaEstacaoSchema).max(3).optional()
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'agenda.reagendar.' + id,
      () => {
        const a = db
          .prepare('SELECT pet_id,inicio,fim,status,revision,estacao_id FROM agendamento WHERE id=?')
          .get(id) as
          | {
              pet_id: number;
              inicio: string;
              fim: string;
              status: string;
              revision: number;
              estacao_id: number | null;
            }
          | undefined;
        if (!a) throw naoEncontrado('Agendamento');
        if (!['agendado', 'confirmado'].includes(a.status) || a.revision !== d.revision)
          throw new ErroHttp(409, 'Agendamento iniciado ou alterado.');
        if (
          d.profissionalId &&
          !db
            .prepare("SELECT 1 FROM usuario WHERE id=? AND ativo=1 AND perfil IN ('admin','banhista')")
            .get(d.profissionalId)
        )
          throw naoEncontrado('Profissional');
        const inicio = new Date(d.inicio).toISOString();
        const fim = new Date(
          new Date(inicio).getTime() + new Date(a.fim).getTime() - new Date(a.inicio).getTime()
        ).toISOString();
        if (
          db
            .prepare(
              "SELECT 1 FROM agendamento WHERE id<>? AND status NOT IN ('cancelado','faltou','entregue') AND inicio<? AND fim>? AND (pet_id=? OR profissional_id=?)"
            )
            .get(id, fim, inicio, a.pet_id, d.profissionalId)
        )
          throw new ErroHttp(409, 'Horário ocupado.');
        validarDisponibilidade(db, d.profissionalId, inicio, fim);
        validarExcecoes(db, d.profissionalId, inicio, fim);
        const estacao = d.estacaoId === undefined ? a.estacao_id : d.estacaoId;
        const plano = d.reservas ?? reservasDo(db, id);
        if (estacao && plano.length) throw new ErroHttp(400, 'Escolha reserva integral ou por etapa.');
        const cat = db
          .prepare(
            "SELECT GROUP_CONCAT(categoria,',') AS cat FROM agendamento_servico WHERE agendamento_id=?"
          )
          .get(id) as { cat: string | null };
        const reservas = validarReservas(
          db,
          plano,
          cat.cat ?? '',
          inicio,
          (Date.parse(fim) - Date.parse(inicio)) / 60000,
          id
        );
        validarEstacao(db, estacao, inicio, fim, id);
        db.prepare(
          'UPDATE agendamento SET inicio=?,fim=?,profissional_id=?,estacao_id=?,revision=revision+1 WHERE id=?'
        ).run(inicio, fim, d.profissionalId, estacao, id);
        gravarReservas(db, id, reservas);
        auditar(db, u.id, 'reagendar', 'agendamento', id, { anterior: a.inicio, novo: inicio });
        return comProximos(db.prepare(SELECT_AGENDAMENTO + ' WHERE a.id=?').get(id) as Linha);
      },
      { autor: u.id, dados: d }
    );
  });
  app.post('/api/agenda/:id/status', async (req) => {
    const u = exigir(db, req, 'agenda.status');
    const { id } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    const d = validar(statusSchema, req.body);
    if (
      req.headers['x-petshop-operador'] ||
      req.headers['x-petshop-empresa'] ||
      req.headers['x-petshop-unidade']
    ) {
      const esc = db
        .prepare(
          'SELECT u.global_id AS operador,e.id AS empresa,un.id AS unidade FROM usuario u CROSS JOIN identidade_empresa e JOIN unidade un ON un.empresa_id=e.id WHERE u.id=?'
        )
        .get(u.id) as { operador: string; empresa: string; unidade: string };
      if (
        req.headers['x-petshop-operador'] !== esc.operador ||
        req.headers['x-petshop-empresa'] !== esc.empresa ||
        req.headers['x-petshop-unidade'] !== esc.unidade
      )
        throw new ErroHttp(403, 'Fila pertence a outro operador ou instalação.');
    }
    return idempotente(
      db,
      d.commandId,
      `agenda.status.${id}`,
      () => {
        const atual = db
          .prepare('SELECT status,revision,profissional_id,preco_centavos FROM agendamento WHERE id = ?')
          .get(id) as
          | {
              status: StatusAgendamento;
              revision: number;
              profissional_id: number | null;
              preco_centavos: number;
            }
          | undefined;
        if (!atual) throw naoEncontrado('Agendamento');
        if (u.perfil === 'banhista' && atual.profissional_id !== u.id)
          throw new ErroHttp(403, 'Atendimento não atribuído a você.');
        if (atual.revision !== d.revision) {
          throw new ErroHttp(
            409,
            'Este agendamento foi alterado em outro aparelho. A agenda foi atualizada.'
          );
        }
        const cat = db
          .prepare(
            "SELECT GROUP_CONCAT(categoria,',') AS cat FROM agendamento_servico WHERE agendamento_id=?"
          )
          .get(id) as { cat: string | null };
        if (
          !proximosPorServico(
            atual.status,
            cat.cat ?? '',
            reservasDo(db, id).some((r) => r.etapa === 'em_secagem')
          ).includes(d.para)
        )
          throw new ErroHttp(409, 'Etapa incompatível com os serviços contratados.');
        try {
          validarTransicao({ de: atual.status, para: d.para, motivo: d.motivo });
        } catch (e) {
          throw new ErroHttp(e instanceof TransicaoInvalidaError ? 409 : 400, (e as Error).message);
        }
        validarOcupacaoAtual(db, id, d.para);
        if (d.para === 'check_in')
          db.prepare('INSERT INTO atendimento(agendamento_id,check_in) VALUES (?,?)').run(id, agora());
        if (d.para === 'entregue') {
          if (u.perfil === 'banhista') throw new ErroHttp(403, 'A recepção deve registrar a entrega.');
          if (!d.acerto || (d.acerto === 'isento' && atual.preco_centavos !== 0))
            throw new ErroHttp(409, 'Informe o acerto financeiro antes da entrega.');
          const at = db.prepare('SELECT id FROM atendimento WHERE agendamento_id=?').get(id) as
            | { id: string }
            | undefined;
          if (!at) throw new ErroHttp(409, 'Atendimento não iniciado.');
          if (d.acerto === 'pacote') consumirPacote(db, d.pacoteId, id, at.id, u.id);
          db.prepare(
            'INSERT INTO atendimento_acerto(atendimento_id,tipo,valor_centavos,usuario_id,em) VALUES (?,?,?,?,?)'
          ).run(at.id, d.acerto, d.acerto === 'pacote' ? 0 : atual.preco_centavos, u.id, agora());
          registrarAcerto(db, u.id, at.id, id, d.acerto, atual.preco_centavos);
          db.prepare('UPDATE atendimento SET check_out=?,revision=revision+1 WHERE id=?').run(agora(), at.id);
        }
        db.prepare('UPDATE agendamento SET status = ?, revision = revision + 1 WHERE id = ?').run(d.para, id);
        db.prepare(
          'INSERT INTO agendamento_status (agendamento_id, de, para, motivo, usuario_id, em) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(id, atual.status, d.para, d.motivo, u.id, agora());
        auditar(db, u.id, 'status', 'agendamento', id, { de: atual.status, para: d.para });
        const linha = db.prepare(`${SELECT_AGENDAMENTO} WHERE a.id = ?`).get(id) as Linha;
        return comProximos(linha);
      },
      { autor: u.id, dados: d }
    );
  });
}
