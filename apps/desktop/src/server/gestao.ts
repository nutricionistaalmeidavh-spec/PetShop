import { paginaLista, listaSchema, likeLiteral } from './paginacao.ts';
import { randomUUID } from 'node:crypto';
import { xlsx, MIME_XLSX } from './xlsx.ts';
import { ocupacao } from './escala.ts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { agora, type Db } from './db.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';
import { consumirEstoque, movimentoFinanceiro, caixaAberto } from './erp.ts';
const id = z.string().min(1).max(80),
  commandId = z.string().uuid(),
  num = z.number().int().positive();
const date = z.string().datetime({ offset: true });
export function pontos(
  db: Db,
  tutorId: number | null,
  origem: string,
  valorCentavos: number,
  usuarioId: number
) {
  if (!tutorId) return;
  const n = Math.floor(valorCentavos / 100);
  if (n <= 0) return;
  db.prepare(
    'INSERT INTO fidelidade_mov(id,tutor_id,origem,pontos,motivo,em,usuario_id) VALUES(?,?,?,?,?,?,?)'
  ).run(randomUUID(), tutorId, origem, n, 'Compra ou recebimento', agora(), usuarioId);
}
export function reverterPontos(db: Db, origem: string, usuarioId: number) {
  const row = db.prepare('SELECT tutor_id,pontos FROM fidelidade_mov WHERE origem=?').get(origem) as
    | { tutor_id: number; pontos: number }
    | undefined;
  if (row)
    db.prepare(
      'INSERT INTO fidelidade_mov(id,tutor_id,origem,pontos,motivo,em,usuario_id) VALUES(?,?,?,?,?,?,?)'
    ).run(
      randomUUID(),
      row.tutor_id,
      'estorno:' + origem,
      -row.pontos,
      'Estorno da venda',
      agora(),
      usuarioId
    );
}
export function finalizarGestao(
  db: Db,
  atendimentoId: string,
  agendamentoId: number,
  usuarioId: number,
  tipo: string,
  valor: number
) {
  const a = db.prepare('SELECT profissional_id FROM agendamento WHERE id=?').get(agendamentoId) as {
    profissional_id: number | null;
  };
  const insumos = db
    .prepare(
      'SELECT i.produto_id,SUM(i.quantidade) AS quantidade FROM agendamento_servico s JOIN servico_insumo i ON i.servico_id=s.servico_id WHERE s.agendamento_id=? GROUP BY i.produto_id'
    )
    .all(agendamentoId) as { produto_id: string; quantidade: number }[];
  let custo = 0;
  for (const i of insumos)
    custo += consumirEstoque(
      db,
      i.produto_id,
      i.quantidade,
      'consumo',
      'atendimento:' + atendimentoId,
      usuarioId,
      'Insumo configurado no serviço'
    );
  db.prepare('INSERT INTO atendimento_custo(atendimento_id,insumos_centavos) VALUES(?,?)').run(
    atendimentoId,
    custo
  );
  if (tipo === 'pacote') {
    const p = db
      .prepare(
        "SELECT p.preco_centavos,(SELECT SUM(quantidade) FROM pacote_movimento WHERE pacote_id=p.id AND tipo='credito') AS sessoes FROM pacote_movimento m JOIN pacote p ON p.id=m.pacote_id WHERE m.atendimento_id=? AND m.tipo='uso'"
      )
      .get(atendimentoId) as { preco_centavos: number; sessoes: number } | undefined;
    valor = p ? Math.round(p.preco_centavos / p.sessoes) : 0;
  }
  if (tipo === 'isento') valor = 0;
  if (a.profissional_id) {
    const regra = db
      .prepare('SELECT bps FROM comissao_regra WHERE profissional_id=?')
      .get(a.profissional_id) as { bps: number } | undefined;
    if (regra && regra.bps > 0)
      db.prepare(
        'INSERT INTO comissao(id,atendimento_id,profissional_id,base_centavos,bps,valor_centavos,em,pago_em,pago_por) VALUES(?,?,?,?,?,?,?,NULL,NULL)'
      ).run(
        randomUUID(),
        atendimentoId,
        a.profissional_id,
        valor,
        regra.bps,
        Math.round((valor * regra.bps) / 10000),
        agora()
      );
  }
}
function esc(v: unknown) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && typeof v === 'string') s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function csv(rows: Record<string, unknown>[], colunas?: string[]) {
  const keys = colunas ?? Object.keys(rows[0] ?? {});
  return (
    '\uFEFF' +
    [keys.map(esc).join(';'), ...rows.map((r) => keys.map((k) => esc(r[k])).join(';'))].join('\r\n')
  );
}
export function rotasGestao(app: FastifyInstance, db: Db) {
  const write = <S extends z.ZodTypeAny>(
    req: FastifyRequest,
    s: S,
    rota: string,
    fn: (d: z.infer<S>, u: number) => unknown,
    admin = true
  ) => {
    const u = exigir(db, req, admin ? 'erp.gerenciar' : 'erp.vender');
    const d = validar(s, req.body);
    return idempotente(db, d.commandId, rota, () => fn(d, u.id), { autor: u.id, dados: d });
  };
  app.get('/api/gestao/comissoes/config', async (req) => {
    exigir(db, req, 'gestao.ler');
    return db
      .prepare(
        "SELECT u.id,u.nome,COALESCE(r.bps,0) AS bps FROM usuario u LEFT JOIN comissao_regra r ON r.profissional_id=u.id WHERE u.ativo=1 AND u.perfil IN ('admin','banhista') ORDER BY u.nome"
      )
      .all();
  });
  app.post('/api/gestao/comissoes/config', async (req) =>
    write(
      req,
      z.object({ commandId, profissionalId: num, bps: z.number().int().min(0).max(10000) }),
      'gestao.comissao.config',
      (d, u) => {
        if (
          !db
            .prepare("SELECT 1 FROM usuario WHERE id=? AND ativo=1 AND perfil IN ('admin','banhista')")
            .get(d.profissionalId)
        )
          throw naoEncontrado('Profissional');
        db.prepare(
          'INSERT INTO comissao_regra(profissional_id,bps) VALUES(?,?) ON CONFLICT(profissional_id) DO UPDATE SET bps=excluded.bps'
        ).run(d.profissionalId, d.bps);
        auditar(db, u, 'comissao_regra', 'usuario', d.profissionalId);
        return { ok: true };
      }
    )
  );
  app.get('/api/gestao/comissoes', async (req, rep) => {
    exigir(db, req, 'gestao.ler');
    return paginaLista(
      db,
      req,
      rep,
      'SELECT c.id,u.nome AS profissional,p.nome AS pet,c.base_centavos AS baseCentavos,c.bps,c.valor_centavos AS valorCentavos,c.em,c.pago_em AS pagoEm FROM comissao c JOIN usuario u ON u.id=c.profissional_id JOIN atendimento at ON at.id=c.atendimento_id JOIN agendamento a ON a.id=at.agendamento_id JOIN pet p ON p.id=a.pet_id ORDER BY c.em DESC,c.id DESC',
      []
    );
  });
  app.post('/api/gestao/comissoes/:id/pagar', async (req) => {
    const { id: cid } = validar(z.object({ id }), req.params);
    return write(
      req,
      z.object({ commandId, forma: z.enum(['pix', 'dinheiro', 'cartao']) }),
      'gestao.comissao.pagar.' + cid,
      (d, u) => {
        const c = db.prepare('SELECT valor_centavos,pago_em FROM comissao WHERE id=?').get(cid) as
          | { valor_centavos: number; pago_em: string | null }
          | undefined;
        if (!c || c.pago_em) throw new ErroHttp(409, 'Comissão inexistente ou já paga.');
        if (d.forma === 'dinheiro') {
          const cx = caixaAberto(db);
          if (!cx) throw new ErroHttp(409, 'Abra o caixa.');
          const n = (
            db
              .prepare(
                "SELECT COALESCE(SUM(valor),0) AS n FROM financeiro_mov WHERE caixa_id=? AND forma='dinheiro'"
              )
              .get(cx.id) as { n: number }
          ).n;
          if (cx.abertura + n < c.valor_centavos) throw new ErroHttp(409, 'Dinheiro insuficiente.');
        }
        movimentoFinanceiro(db, u, 'comissao:' + cid, 'comissao', d.forma, -c.valor_centavos);
        db.prepare('UPDATE comissao SET pago_em=?,pago_por=? WHERE id=?').run(agora(), u, cid);
        return { ok: true };
      }
    );
  });
  app.get('/api/gestao/insumos', async (req, rep) => {
    exigir(db, req, 'gestao.ler');
    return paginaLista(
      db,
      req,
      rep,
      'SELECT i.servico_id AS servicoId,s.nome AS servico,i.produto_id AS produtoId,p.nome AS produto,p.unidade,i.quantidade FROM servico_insumo i JOIN servico s ON s.id=i.servico_id JOIN produto p ON p.id=i.produto_id ORDER BY s.nome,p.nome,i.servico_id,i.produto_id',
      []
    );
  });
  app.post('/api/gestao/insumos', async (req) =>
    write(
      req,
      z.object({
        commandId,
        servicoId: num,
        produtoId: id,
        quantidade: z.number().int().min(0).max(1000000)
      }),
      'gestao.insumo',
      (d, u) => {
        if (
          !db.prepare('SELECT 1 FROM servico WHERE id=? AND ativo=1').get(d.servicoId) ||
          !db.prepare('SELECT 1 FROM produto WHERE id=? AND ativo=1').get(d.produtoId)
        )
          throw naoEncontrado('Serviço/produto');
        if (d.quantidade === 0)
          db.prepare('DELETE FROM servico_insumo WHERE servico_id=? AND produto_id=?').run(
            d.servicoId,
            d.produtoId
          );
        else
          db.prepare(
            'INSERT INTO servico_insumo(servico_id,produto_id,quantidade) VALUES(?,?,?) ON CONFLICT(servico_id,produto_id) DO UPDATE SET quantidade=excluded.quantidade'
          ).run(d.servicoId, d.produtoId, d.quantidade);
        auditar(db, u, 'insumo_servico', 'servico', d.servicoId, {
          produtoId: d.produtoId,
          quantidade: d.quantidade
        });
        return { ok: true };
      }
    )
  );
  app.get('/api/gestao/crm', async (req, rep) => {
    exigir(db, req, 'gestao.ler');
    const { busca } = validar(listaSchema, req.query);
    const { segmento } = validar(
      z.object({ segmento: z.enum(['todos', 'inativos', 'novos', 'fidelidade']).default('todos') }),
      req.query
    );
    return paginaLista(
      db,
      req,
      rep,
      `SELECT * FROM (SELECT t.id,t.nome,t.telefone,t.consentimento_whatsapp_em AS consentimento,
 (SELECT MAX(at.check_out) FROM pet p JOIN agendamento a ON a.pet_id=p.id JOIN atendimento at ON at.agendamento_id=a.id WHERE p.tutor_id=t.id) AS ultimoAtendimento,
 (SELECT MAX(v.em) FROM venda v WHERE v.tutor_id=t.id AND v.estornado_em IS NULL) AS ultimaCompra,
 COALESCE((SELECT SUM(f.pontos) FROM fidelidade_mov f WHERE f.tutor_id=t.id),0) AS pontos,
 COALESCE((SELECT SUM(v.total) FROM venda v WHERE v.tutor_id=t.id AND v.estornado_em IS NULL),0) AS comprasCentavos,
 (SELECT COUNT(*) FROM pet p WHERE p.tutor_id=t.id AND p.arquivado_em IS NULL) AS pets FROM tutor t WHERE t.arquivado_em IS NULL AND (?='' OR t.nome LIKE ? ESCAPE '\\')) c WHERE (?='todos' OR (?='inativos' AND MAX(COALESCE(ultimoAtendimento,''),COALESCE(ultimaCompra,''))<>'' AND MAX(COALESCE(ultimoAtendimento,''),COALESCE(ultimaCompra,''))<?) OR (?='novos' AND ultimoAtendimento IS NULL AND ultimaCompra IS NULL) OR (?='fidelidade' AND pontos>0)) ORDER BY nome COLLATE NOCASE,id`,
      [
        busca,
        likeLiteral(busca),
        segmento,
        segmento,
        new Date(Date.now() - 60 * 86400000).toISOString(),
        segmento,
        segmento
      ]
    );
  });
  app.get('/api/gestao/fidelidade/:id', async (req, rep) => {
    exigir(db, req, 'gestao.ler');
    const { id: tid } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    return paginaLista(
      db,
      req,
      rep,
      'SELECT pontos,motivo,em FROM fidelidade_mov WHERE tutor_id=? ORDER BY em DESC,id DESC',
      [tid]
    );
  });
  app.post('/api/gestao/fidelidade/resgatar', async (req) =>
    write(
      req,
      z.object({
        commandId,
        tutorId: num,
        pontos: num.max(1000000),
        motivo: z.string().trim().min(3).max(160)
      }),
      'gestao.fidelidade.resgatar',
      (d, u) => {
        const saldo = (
          db
            .prepare('SELECT COALESCE(SUM(pontos),0) AS n FROM fidelidade_mov WHERE tutor_id=?')
            .get(d.tutorId) as { n: number }
        ).n;
        if (saldo < d.pontos) throw new ErroHttp(409, 'Saldo de pontos insuficiente.');
        const id = randomUUID();
        db.prepare(
          'INSERT INTO fidelidade_mov(id,tutor_id,origem,pontos,motivo,em,usuario_id) VALUES(?,?,?,?,?,?,?)'
        ).run(id, d.tutorId, 'resgate:' + id, -d.pontos, d.motivo, agora(), u);
        return { saldo: saldo - d.pontos };
      }
    )
  );
  app.get('/api/gestao/recompra', async (req, rep) => {
    exigir(db, req, 'gestao.ler');
    return paginaLista(
      db,
      req,
      rep,
      `WITH dias AS (SELECT DISTINCT v.tutor_id,i.produto_id,date(v.em,'-3 hours') AS dia FROM venda v JOIN venda_item i ON i.venda_id=v.id JOIN produto p ON p.id=i.produto_id WHERE v.estornado_em IS NULL AND v.tutor_id IS NOT NULL AND (lower(p.categoria) LIKE '%raç%' OR lower(p.categoria) LIKE '%rac%')),
 intervalos AS (SELECT *,julianday(dia)-julianday(LAG(dia) OVER(PARTITION BY tutor_id,produto_id ORDER BY dia)) AS intervalo FROM dias),
 medias AS (SELECT tutor_id,produto_id,MAX(dia) AS ultimaCompra,ROUND(AVG(intervalo)) AS intervaloDias,COUNT(intervalo) AS intervalos FROM intervalos GROUP BY tutor_id,produto_id HAVING COUNT(intervalo)>=2)
 SELECT t.id AS tutorId,t.nome AS tutor,p.nome AS produto,m.ultimaCompra,m.intervaloDias,m.intervalos,date(m.ultimaCompra,'+'||CAST(m.intervaloDias AS INTEGER)||' days') AS previsao FROM medias m JOIN tutor t ON t.id=m.tutor_id JOIN produto p ON p.id=m.produto_id WHERE t.arquivado_em IS NULL ORDER BY previsao,t.id,m.produto_id`,
      []
    );
  });
  app.get('/api/gestao/transporte', async (req, rep) => {
    exigir(db, req, 'erp.vender');
    const { de, ate } = validar(z.object({ de: date.optional(), ate: date.optional() }), req.query);
    return paginaLista(
      db,
      req,
      rep,
      'SELECT tr.*,p.nome AS pet,t.nome AS tutor,t.telefone FROM transporte tr JOIN agendamento a ON a.id=tr.agendamento_id JOIN pet p ON p.id=a.pet_id JOIN tutor t ON t.id=p.tutor_id WHERE (? IS NULL OR tr.horario>=?) AND (? IS NULL OR tr.horario<?) ORDER BY tr.horario,tr.id',
      [de ?? null, de ?? null, ate ?? null, ate ?? null]
    );
  });
  app.post('/api/gestao/transporte', async (req) =>
    write(
      req,
      z.object({
        commandId,
        agendamentoId: num,
        tipo: z.enum(['busca', 'entrega']),
        endereco: z.string().trim().min(5).max(300),
        horario: date,
        motorista: z.string().max(120).default(''),
        observacoes: z.string().max(300).default('')
      }),
      'gestao.transporte',
      (d, u) => {
        if (
          !db
            .prepare("SELECT 1 FROM agendamento WHERE id=? AND status NOT IN ('cancelado','faltou')")
            .get(d.agendamentoId)
        )
          throw naoEncontrado('Agendamento');
        if (
          db
            .prepare('SELECT 1 FROM transporte WHERE agendamento_id=? AND tipo=?')
            .get(d.agendamentoId, d.tipo)
        )
          throw new ErroHttp(409, 'Transporte deste tipo já registrado.');
        const id = randomUUID();
        db.prepare(
          'INSERT INTO transporte(id,agendamento_id,tipo,endereco,horario,motorista,observacoes) VALUES(?,?,?,?,?,?,?)'
        ).run(
          id,
          d.agendamentoId,
          d.tipo,
          d.endereco,
          new Date(d.horario).toISOString(),
          d.motorista,
          d.observacoes
        );
        auditar(db, u, 'transporte', 'agendamento', d.agendamentoId, { id });
        return { id };
      },
      false
    )
  );
  app.post('/api/gestao/transporte/:id/status', async (req) => {
    const { id: tid } = validar(z.object({ id }), req.params);
    return write(
      req,
      z.object({ commandId, revision: num, status: z.enum(['em_rota', 'concluido', 'cancelado']) }),
      'gestao.transporte.status.' + tid,
      (d, u) => {
        const a = db.prepare('SELECT status,revision FROM transporte WHERE id=?').get(tid) as
          | { status: string; revision: number }
          | undefined;
        if (
          !a ||
          a.revision !== d.revision ||
          !(
            (a.status === 'pendente' && ['em_rota', 'cancelado'].includes(d.status)) ||
            (a.status === 'em_rota' && ['concluido', 'cancelado'].includes(d.status))
          )
        )
          throw new ErroHttp(409, 'Transporte alterado ou transição inválida.');
        db.prepare('UPDATE transporte SET status=?,revision=revision+1 WHERE id=?').run(d.status, tid);
        auditar(db, u, 'transporte_' + d.status, 'sistema', null, { id: tid });
        return { ok: true };
      },
      false
    );
  });
  app.get('/api/gestao/dashboard', async (req) => {
    exigir(db, req, 'gestao.ler');
    const d = validar(z.object({ de: date, ate: date }), req.query),
      de = new Date(d.de).toISOString(),
      ate = new Date(d.ate).toISOString();
    if (de >= ate) throw new ErroHttp(400, 'Período inválido.');
    const financeiro = db
      .prepare(
        "SELECT COALESCE(SUM(CASE WHEN valor>0 THEN valor ELSE 0 END),0) AS entradas,COALESCE(SUM(CASE WHEN valor<0 THEN -valor ELSE 0 END),0) AS saidas FROM financeiro_mov WHERE em>=? AND em<? AND tipo NOT IN ('sangria','suprimento')"
      )
      .get(de, ate);
    const agenda = db
      .prepare(
        'SELECT status,COUNT(*) AS quantidade,ROUND(SUM((julianday(fim)-julianday(inicio))*1440)) AS minutos FROM agendamento WHERE inicio>=? AND inicio<? GROUP BY status'
      )
      .all(de, ate);
    const produtos = db
      .prepare(
        `SELECT p.nome,p.unidade,SUM(i.quantidade-COALESCE((SELECT SUM(di.quantidade) FROM devolucao_item di WHERE di.venda_item_id=i.id),0)) AS quantidade,SUM(i.total-COALESCE((SELECT SUM(di.valor_centavos) FROM devolucao_item di WHERE di.venda_item_id=i.id),0)) AS receita,COALESCE((SELECT SUM(m.custo_centavos) FROM estoque_mov m JOIN lote l ON l.id=m.lote_id JOIN venda v ON v.id=m.origem WHERE l.produto_id=p.id AND m.tipo='venda' AND v.estornado_em IS NULL AND v.em>=? AND v.em<?),0)-COALESCE(SUM((SELECT SUM(di.custo_centavos) FROM devolucao_item di WHERE di.venda_item_id=i.id)),0) AS custo FROM venda_item i JOIN venda v ON v.id=i.venda_id JOIN produto p ON p.id=i.produto_id WHERE v.estornado_em IS NULL AND v.em>=? AND v.em<? GROUP BY p.id ORDER BY receita DESC,p.id LIMIT 101`
      )
      .all(de, ate, de, ate);
    const equipe = db
      .prepare(
        `SELECT u.nome,COUNT(*) AS atendimentos,SUM(a.preco_centavos) AS valorNominal,COALESCE(SUM(c.valor_centavos),0) AS comissao,COALESCE(SUM(ac.insumos_centavos),0) AS insumos FROM atendimento at JOIN agendamento a ON a.id=at.agendamento_id JOIN usuario u ON u.id=a.profissional_id LEFT JOIN comissao c ON c.atendimento_id=at.id LEFT JOIN atendimento_custo ac ON ac.atendimento_id=at.id WHERE at.check_out>=? AND at.check_out<? GROUP BY u.id ORDER BY atendimentos DESC`
      )
      .all(de, ate);
    const estoque = db
      .prepare(
        `SELECT p.id,p.nome,p.minimo,COALESCE((SELECT SUM(m.quantidade) FROM lote l JOIN estoque_mov m ON m.lote_id=l.id WHERE l.produto_id=p.id AND (l.validade IS NULL OR l.validade>=date('now','-3 hours'))),0) AS saldo FROM produto p WHERE p.ativo=1 AND saldo<=p.minimo ORDER BY p.nome,p.id LIMIT 101`
      )
      .all();
    const pets = db
      .prepare(
        "SELECT COUNT(DISTINCT a.pet_id) AS atendidos, COUNT(DISTINCT p.tutor_id) AS tutores FROM agendamento a JOIN pet p ON p.id=a.pet_id WHERE a.status='entregue' AND a.inicio>=? AND a.inicio<?"
      )
      .get(de, ate);
    const especies = db
      .prepare(
        "SELECT p.especie, COUNT(DISTINCT p.id) AS quantidade FROM agendamento a JOIN pet p ON p.id=a.pet_id WHERE a.status='entregue' AND a.inicio>=? AND a.inicio<? GROUP BY p.especie"
      )
      .all(de, ate);
    const servicos = db
      .prepare(
        "SELECT s.nome, COUNT(*) AS quantidade FROM agendamento_servico asi JOIN agendamento a ON a.id=asi.agendamento_id JOIN servico s ON s.id=asi.servico_id WHERE a.status='entregue' AND a.inicio>=? AND a.inicio<? GROUP BY s.id ORDER BY quantidade DESC,s.id LIMIT 10"
      )
      .all(de, ate);
    const recorrentes = db
      .prepare(
        "SELECT COUNT(*) AS quantidade FROM (SELECT p.tutor_id FROM agendamento a JOIN pet p ON p.id=a.pet_id WHERE a.status='entregue' AND a.inicio>=? AND a.inicio<? GROUP BY p.tutor_id HAVING COUNT(*)>1)"
      )
      .get(de, ate);
    return {
      pets,
      especies,
      servicos,
      recorrentes,
      financeiro,
      agenda,
      produtos: produtos.slice(0, 100),
      equipe,
      estoque: estoque.slice(0, 100),
      produtosParcial: produtos.length > 100,
      estoqueParcial: estoque.length > 100,
      ocupacao: ocupacao(db, de, ate)
    };
  });
  app.get('/api/gestao/exportar/:tipo', async (req, rep) => {
    exigir(db, req, 'gestao.ler');
    const { tipo } = validar(
      z.object({
        tipo: z.enum([
          'produtos',
          'tutores',
          'pets',
          'financeiro',
          'vendas',
          'comissoes',
          'vacinas',
          'estacoes'
        ])
      }),
      req.params
    );
    const sql = {
      produtos: 'SELECT nome,codigo,unidade,preco_centavos,minimo,categoria,marca,ativo FROM produto',
      tutores: 'SELECT nome,telefone,email,observacoes,cpf FROM tutor WHERE arquivado_em IS NULL',
      vacinas:
        'SELECT p.nome AS pet,t.nome AS tutor,v.nome AS vacina,v.aplicacao,v.proxima,v.observacoes,v.arquivada_em FROM pet_vacina v JOIN pet p ON p.id=v.pet_id JOIN tutor t ON t.id=p.tutor_id ORDER BY p.id,v.aplicacao',
      estacoes: 'SELECT nome,tipo,ativa FROM estacao ORDER BY nome',
      pets: 'SELECT p.nome,p.especie,p.raca,p.porte,p.nascimento,p.peso_gramas,t.telefone AS tutor_telefone,p.temperamento,p.alergias,p.observacoes FROM pet p JOIN tutor t ON t.id=p.tutor_id WHERE p.arquivado_em IS NULL',
      financeiro: 'SELECT em,tipo,forma,valor,descricao FROM financeiro_mov',
      vendas: 'SELECT id,em,total,estornado_em FROM venda',
      comissoes:
        'SELECT u.nome,c.base_centavos,c.bps,c.valor_centavos,c.em,c.pago_em FROM comissao c JOIN usuario u ON u.id=c.profissional_id'
    }[tipo];
    const rows = db.prepare(sql).all() as Record<string, unknown>[];
    const { formato } = validar(z.object({ formato: z.enum(['csv', 'xlsx']).default('csv') }), req.query);
    const colunas = db
      .prepare(sql)
      .columns()
      .map((c) => c.name);
    return formato === 'xlsx'
      ? rep
          .type(MIME_XLSX)
          .header('Content-Disposition', 'attachment; filename="' + tipo + '.xlsx"')
          .send(await xlsx(rows, colunas))
      : rep
          .type('text/csv; charset=utf-8')
          .header('Content-Disposition', 'attachment; filename="' + tipo + '.csv"')
          .send(csv(rows, colunas));
  });
}
