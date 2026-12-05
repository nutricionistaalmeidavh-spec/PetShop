import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { agora, type Db } from './db.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';
type Horario = { dia: number; inicio: number; fim: number };
const FUSO = 'America/Sao_Paulo',
  DIA = 86400000;
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});
function partes(t: number) {
  const p = Object.fromEntries(formatter.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return {
    dia: p.year + '-' + p.month + '-' + p.day,
    min: Number(p.hour) * 60 + Number(p.minute) + Number(p.second) / 60
  };
}
function dataLocal(dia: string, min: number) {
  const pretendido = Date.parse(dia + 'T00:00:00Z') + min * 60000;
  let real = pretendido;
  for (let i = 0; i < 3; i++) {
    const p = partes(real),
      representado = Date.parse(p.dia + 'T00:00:00Z') + p.min * 60000;
    real += pretendido - representado;
  }
  return real;
}
function horarios(db: Db, id: number) {
  return db
    .prepare('SELECT dia,inicio,fim FROM profissional_horario WHERE profissional_id=? ORDER BY dia,inicio')
    .all(id) as Horario[];
}
export function validarDisponibilidade(db: Db, id: number | null | undefined, inicio: string, fim: string) {
  if (!id || !db.prepare('SELECT 1 FROM profissional_escala WHERE profissional_id=?').get(id)) return;
  const a = Date.parse(inicio),
    b = Date.parse(fim),
    dia = partes(a).dia,
    dow = new Date(dia + 'T00:00:00Z').getUTCDay();
  if (
    !horarios(db, id).some(
      (h) => h.dia === dow && a >= dataLocal(dia, h.inicio) && b <= dataLocal(dia, h.fim)
    )
  )
    throw new ErroHttp(409, 'Atendimento fora da escala configurada do profissional.');
}
export type Excecao = {
  id: number;
  profissionalId: number | null;
  profissional: string | null;
  motivo: string;
  inicio: string;
  fim: string;
};

/**
 * Impede agendar dentro de uma exceção de calendário: feriado ou bloqueio da unidade
 * (profissional_id nulo) ou bloqueio pontual de um profissional.
 */
export function validarExcecoes(
  db: Db,
  profissionalId: number | null | undefined,
  inicio: string,
  fim: string
) {
  const choque = db
    .prepare(
      `SELECT motivo, profissional_id AS profissionalId
         FROM calendario_excecao
        WHERE inicio < ? AND fim > ?
          AND (profissional_id IS NULL OR profissional_id = ?)
        ORDER BY profissional_id IS NULL DESC, inicio
        LIMIT 1`
    )
    .get(fim, inicio, profissionalId ?? null) as
    | { motivo: string; profissionalId: number | null }
    | undefined;
  if (choque)
    throw new ErroHttp(
      409,
      (choque.profissionalId === null ? 'Data bloqueada no calendário' : 'Profissional bloqueado') +
        ': ' +
        choque.motivo +
        '.'
    );
}

export function excecoes(db: Db, de: string, ate: string): Excecao[] {
  return db
    .prepare(
      `SELECT e.id, e.profissional_id AS profissionalId, u.nome AS profissional, e.motivo, e.inicio, e.fim
         FROM calendario_excecao e
         LEFT JOIN usuario u ON u.id = e.profissional_id
        WHERE e.inicio < ? AND e.fim > ?
        ORDER BY e.inicio, e.id`
    )
    .all(ate, de) as Excecao[];
}

export function ocupacao(db: Db, de: string, ate: string) {
  const a = Date.parse(de),
    b = Date.parse(ate);
  if (b - a > 367 * DIA) throw new ErroHttp(400, 'Indicadores de ocupação aceitam até 367 dias.');
  const profissionais = db
    .prepare(
      'SELECT u.id,u.nome FROM usuario u JOIN profissional_escala e ON e.profissional_id=u.id WHERE u.ativo=1 ORDER BY u.nome'
    )
    .all() as { id: number; nome: string }[];
  const inicioDia = Date.parse(partes(a).dia + 'T00:00:00Z'),
    fimDia = Date.parse(partes(b - 1).dia + 'T00:00:00Z');
  return profissionais.map((p) => {
    const janelas: { a: number; b: number }[] = [];
    for (let day = inicioDia; day <= fimDia; day += DIA) {
      const dt = new Date(day),
        dia = dt.toISOString().slice(0, 10),
        dow = dt.getUTCDay();
      for (const h of horarios(db, p.id).filter((h) => h.dia === dow)) {
        const x = Math.max(a, dataLocal(dia, h.inicio)),
          y = Math.min(b, dataLocal(dia, h.fim));
        if (x < y) janelas.push({ a: x, b: y });
      }
    }
    const ag = db
      .prepare(
        "SELECT inicio,fim FROM agendamento WHERE profissional_id=? AND status NOT IN ('cancelado','faltou') AND inicio<? AND fim>?"
      )
      .all(p.id, ate, de) as { inicio: string; fim: string }[];
    let disponivel = 0,
      ocupado = 0;
    for (const j of janelas) {
      disponivel += j.b - j.a;
      const segs = ag
        .map((x) => ({ a: Math.max(j.a, Date.parse(x.inicio)), b: Math.min(j.b, Date.parse(x.fim)) }))
        .filter((x) => x.a < x.b)
        .sort((x, y) => x.a - y.a);
      let limite = j.a;
      for (const x of segs) {
        ocupado += Math.max(0, x.b - Math.max(limite, x.a));
        limite = Math.max(limite, x.b);
      }
    }
    return {
      profissional: p.nome,
      minutosDisponiveis: Math.round(disponivel / 60000),
      minutosOcupados: Math.round(ocupado / 60000),
      percentual: disponivel ? Math.round((1000 * ocupado) / disponivel) / 10 : null
    };
  });
}
export function rotasEscala(app: FastifyInstance, db: Db) {
  app.get('/api/gestao/escalas', async (req) => {
    exigir(db, req, 'gestao.ler');
    return db
      .prepare(
        "SELECT u.id,u.nome,EXISTS(SELECT 1 FROM profissional_escala e WHERE e.profissional_id=u.id) AS configurada FROM usuario u WHERE u.ativo=1 AND u.perfil IN ('admin','banhista') ORDER BY u.nome"
      )
      .all()
      .map((x) => ({ ...x, horarios: horarios(db, Number(x.id)) }));
  });
  app.post('/api/gestao/escalas', async (req) => {
    const u = exigir(db, req, 'erp.gerenciar');
    const d = validar(
      z.object({
        commandId: z.string().uuid(),
        profissionalId: z.number().int().positive(),
        configurada: z.boolean(),
        horarios: z
          .array(
            z.object({
              dia: z.number().int().min(0).max(6),
              inicio: z.number().int().min(0).max(1439),
              fim: z.number().int().min(1).max(1440)
            })
          )
          .max(28)
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'gestao.escala',
      () => {
        if (
          !db
            .prepare("SELECT 1 FROM usuario WHERE id=? AND ativo=1 AND perfil IN ('admin','banhista')")
            .get(d.profissionalId)
        )
          throw naoEncontrado('Profissional');
        const rows = [...d.horarios].sort((a, b) => a.dia - b.dia || a.inicio - b.inicio);
        if (
          rows.some((h, i) => {
            const anterior = rows[i - 1];
            return (
              h.inicio >= h.fim ||
              (anterior !== undefined && anterior.dia === h.dia && anterior.fim > h.inicio)
            );
          })
        )
          throw new ErroHttp(400, 'Horários sobrepostos ou inválidos.');
        if (!d.configurada && rows.length)
          throw new ErroHttp(400, 'Remova horários para desativar a escala.');
        db.prepare('DELETE FROM profissional_horario WHERE profissional_id=?').run(d.profissionalId);
        db.prepare('DELETE FROM profissional_escala WHERE profissional_id=?').run(d.profissionalId);
        if (d.configurada) {
          db.prepare('INSERT INTO profissional_escala(profissional_id) VALUES(?)').run(d.profissionalId);
          for (const h of rows)
            db.prepare(
              'INSERT INTO profissional_horario(profissional_id,dia,inicio,fim) VALUES(?,?,?,?)'
            ).run(d.profissionalId, h.dia, h.inicio, h.fim);
        }
        auditar(db, u.id, 'configurar_escala', 'usuario', d.profissionalId, { configurada: d.configurada });
        return { ok: true };
      },
      { autor: u.id, dados: d }
    );
  });
  app.get('/api/agenda/excecoes', async (req) => {
    exigir(db, req, 'agenda.ler');
    const d = validar(
      z.object({
        de: z.string().datetime({ offset: true }),
        ate: z.string().datetime({ offset: true })
      }),
      req.query
    );
    if (Date.parse(d.ate) - Date.parse(d.de) > 367 * DIA)
      throw new ErroHttp(400, 'Consulta de exceções aceita até 367 dias.');
    return excecoes(db, d.de, d.ate);
  });
  app.post('/api/gestao/excecoes', async (req) => {
    const u = exigir(db, req, 'erp.gerenciar');
    const d = validar(
      z.object({
        commandId: z.string().uuid(),
        profissionalId: z.number().int().positive().nullable().optional(),
        motivo: z.string().trim().min(2).max(120),
        inicio: z.string().datetime({ offset: true }),
        fim: z.string().datetime({ offset: true })
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'gestao.excecao',
      () => {
        const inicio = new Date(d.inicio).toISOString(),
          fim = new Date(d.fim).toISOString();
        if (Date.parse(fim) <= Date.parse(inicio))
          throw new ErroHttp(400, 'O fim do bloqueio deve ser depois do início.');
        if (Date.parse(fim) - Date.parse(inicio) > 367 * DIA)
          throw new ErroHttp(400, 'Um bloqueio aceita até 367 dias.');
        if (
          d.profissionalId &&
          !db
            .prepare("SELECT 1 FROM usuario WHERE id=? AND ativo=1 AND perfil IN ('admin','banhista')")
            .get(d.profissionalId)
        )
          throw naoEncontrado('Profissional');
        const agendados = db
          .prepare(
            `SELECT COUNT(*) AS n
               FROM agendamento
              WHERE status NOT IN ('cancelado','faltou','entregue')
                AND inicio < ? AND fim > ?
                AND (? IS NULL OR profissional_id = ?)`
          )
          .get(fim, inicio, d.profissionalId ?? null, d.profissionalId ?? null) as { n: number };
        const r = db
          .prepare(
            `INSERT INTO calendario_excecao (profissional_id, motivo, inicio, fim, criado_por, criado_em)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(d.profissionalId ?? null, d.motivo, inicio, fim, u.id, agora());
        const id = Number(r.lastInsertRowid);
        auditar(db, u.id, 'criar_excecao_calendario', 'calendario_excecao', id, {
          motivo: d.motivo,
          inicio,
          fim,
          profissionalId: d.profissionalId ?? null
        });
        return { id, agendamentosExistentes: agendados.n };
      },
      { autor: u.id, dados: d }
    );
  });
  app.post('/api/gestao/excecoes/:id/remover', async (req) => {
    const u = exigir(db, req, 'erp.gerenciar');
    const { id } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    const d = validar(z.object({ commandId: z.string().uuid() }), req.body);
    return idempotente(
      db,
      d.commandId,
      'gestao.excecao.remover',
      () => {
        if (!db.prepare('SELECT 1 FROM calendario_excecao WHERE id=?').get(id))
          throw naoEncontrado('Exceção de calendário');
        db.prepare('DELETE FROM calendario_excecao WHERE id=?').run(id);
        auditar(db, u.id, 'remover_excecao_calendario', 'calendario_excecao', id, {});
        return { ok: true };
      },
      { autor: u.id, dados: { id } }
    );
  });
}
