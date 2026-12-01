import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { agora, type Db } from './db.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';
import { caixaAberto, movimentoFinanceiro } from './erp.ts';
const commandId = z.string().uuid(),
  id = z.string().min(1).max(80),
  valor = z.number().int().positive().max(100000000),
  motivo = z.string().trim().min(3).max(160);
const forma = z.enum(['dinheiro', 'pix', 'cartao']);
type Forma = z.infer<typeof forma>;
type Pagamento = { forma: Forma; valorCentavos: number };
type Item = { id: string; produto_id: string | null; quantidade: number; total: number };
function totalAnterior(db: Db, col: 'venda_id' | 'atendimento_id', id: string) {
  return (
    db.prepare('SELECT COALESCE(SUM(total),0) AS n FROM devolucao WHERE ' + col + '=?').get(id) as {
      n: number;
    }
  ).n;
}
function validarPagamentos(
  db: Db,
  origem: string,
  col: 'venda_id' | 'atendimento_id',
  referencia: string,
  pgs: Pagamento[],
  total: number
) {
  const agrupado = new Map<Forma, number>();
  for (const p of pgs) agrupado.set(p.forma, (agrupado.get(p.forma) ?? 0) + p.valorCentavos);
  if ([...agrupado.values()].reduce((a, b) => a + b, 0) !== total)
    throw new ErroHttp(400, 'O reembolso deve coincidir com o valor calculado.');
  for (const [forma, n] of agrupado) {
    const recebido = (
      db
        .prepare(
          'SELECT COALESCE(SUM(valor),0) AS n FROM financeiro_mov WHERE origem=? AND forma=? AND valor>0'
        )
        .get(origem, forma) as { n: number }
    ).n;
    const devolvido = (
      db
        .prepare(
          "SELECT COALESCE(SUM(-m.valor),0) AS n FROM financeiro_mov m JOIN devolucao d ON m.origem='devolucao:'||d.id WHERE d." +
            col +
            '=? AND m.forma=? AND m.valor<0'
        )
        .get(referencia, forma) as { n: number }
    ).n;
    if (n > recebido - devolvido) throw new ErroHttp(409, 'Reembolso excede o recebido nesta forma.');
    if (forma === 'dinheiro') {
      const c = caixaAberto(db);
      if (!c) throw new ErroHttp(409, 'Abra o caixa.');
      const saldo = (
        db
          .prepare(
            "SELECT COALESCE(SUM(valor),0) AS n FROM financeiro_mov WHERE caixa_id=? AND forma='dinheiro'"
          )
          .get(c.id) as { n: number }
      ).n;
      if (n > c.abertura + saldo) throw new ErroHttp(409, 'Dinheiro insuficiente para devolver.');
    }
  }
  return agrupado;
}
export function pontosEstorno(
  db: Db,
  origem: string,
  novoTotal: number,
  valorOriginal: number,
  novoId: string,
  u: number
) {
  const row = db.prepare('SELECT tutor_id,pontos FROM fidelidade_mov WHERE origem=?').get(origem) as
    | { tutor_id: number; pontos: number }
    | undefined;
  if (!row) return;
  const ja = (
    db
      .prepare('SELECT COALESCE(SUM(-pontos),0) AS n FROM fidelidade_mov WHERE origem LIKE ?')
      .get('reembolso:' + origem + ':%') as { n: number }
  ).n;
  const retirar = Math.max(0, row.pontos - Math.floor(Math.max(0, valorOriginal - novoTotal) / 100) - ja);
  if (retirar)
    db.prepare(
      'INSERT INTO fidelidade_mov(id,tutor_id,origem,pontos,motivo,em,usuario_id) VALUES(?,?,?,?,?,?,?)'
    ).run(
      randomUUID(),
      row.tutor_id,
      'reembolso:' + origem + ':' + novoId,
      -retirar,
      'Reembolso',
      agora(),
      u
    );
}
function voltarLotes(
  db: Db,
  vendaId: string,
  produtoId: string,
  quantidade: number,
  devolucaoId: string,
  u: number,
  motivo: string
) {
  const lotes = db
    .prepare(
      `SELECT m.id,m.lote_id,-m.quantidade AS vendido,COALESCE(m.custo_centavos,0) AS custo,COALESCE((SELECT SUM(d.quantidade) FROM devolucao_lote d WHERE d.movimento_id=m.id),0) AS devolvido,COALESCE((SELECT SUM(d.custo_centavos) FROM devolucao_lote d WHERE d.movimento_id=m.id),0) AS custoDevolvido FROM estoque_mov m JOIN lote l ON l.id=m.lote_id WHERE m.origem=? AND m.tipo='venda' AND l.produto_id=? ORDER BY m.em DESC,m.id DESC`
    )
    .all(vendaId, produtoId) as {
    id: string;
    lote_id: string;
    vendido: number;
    custo: number;
    devolvido: number;
    custoDevolvido: number;
  }[];
  if (lotes.reduce((a, l) => a + l.vendido - l.devolvido, 0) < quantidade)
    throw new ErroHttp(409, 'Quantidade já devolvida ou lote não localizado.');
  let falta = quantidade,
    custoTotal = 0;
  for (const l of lotes) {
    const n = Math.min(falta, l.vendido - l.devolvido);
    if (!n) continue;
    const custo = Math.round((l.custo * (l.devolvido + n)) / l.vendido) - l.custoDevolvido;
    db.prepare(
      'INSERT INTO devolucao_lote(id,devolucao_id,movimento_id,quantidade,custo_centavos) VALUES(?,?,?,?,?)'
    ).run(randomUUID(), devolucaoId, l.id, n, custo);
    db.prepare(
      'INSERT INTO estoque_mov(id,lote_id,quantidade,tipo,origem,motivo,usuario_id,em,custo_centavos) VALUES(?,?,?,?,?,?,?,?,?)'
    ).run(randomUUID(), l.lote_id, n, 'estorno', 'devolucao:' + devolucaoId, motivo, u, agora(), -custo);
    falta -= n;
    custoTotal += custo;
    if (!falta) break;
  }
  return custoTotal;
}
type ContaFiado = { id: string; valor: number; tutor_id: number | null; saldo: number };
export function contaFiado(db: Db, origem: string): ContaFiado | undefined {
  return db
    .prepare(
      `SELECT c.id,c.valor,c.tutor_id,MAX(0,c.valor-COALESCE((SELECT SUM(m.valor) FROM financeiro_mov m WHERE m.conta_id=c.id AND m.tipo='baixa'),0)-COALESCE((SELECT SUM(a.valor) FROM conta_abatimento a WHERE a.conta_id=c.id),0)) AS saldo FROM conta c WHERE c.origem=? AND c.tipo='receber' AND c.cancelado_em IS NULL`
    )
    .get(origem) as ContaFiado | undefined;
}
export function conferirDinheiro(db: Db, n: number) {
  if (n <= 0) return;
  const c = caixaAberto(db);
  if (!c) throw new ErroHttp(409, 'Abra o caixa.');
  const saldo = (
    db
      .prepare("SELECT COALESCE(SUM(valor),0) AS n FROM financeiro_mov WHERE caixa_id=? AND forma='dinheiro'")
      .get(c.id) as { n: number }
  ).n;
  if (n > c.abertura + saldo) throw new ErroHttp(409, 'Dinheiro insuficiente para devolver.');
}
function regularizarFiado(
  db: Db,
  conta: ContaFiado,
  origem: string,
  origemPontos: string,
  novo: string,
  total: number,
  pgs: Pagamento[],
  u: number
) {
  const abatimento = Math.min(conta.saldo, total),
    reembolso = total - abatimento;
  if (pgs.reduce((n, p) => n + p.valorCentavos, 0) !== reembolso)
    throw new ErroHttp(
      400,
      'Abatimento obrigatório de ' +
        abatimento +
        ' centavos; informe somente ' +
        reembolso +
        ' centavos de reembolso efetivo.'
    );
  const movs = db
    .prepare(
      `SELECT m.id,m.forma,m.valor,m.conta_id,COALESCE((SELECT SUM(d.valor) FROM devolucao_pagamento d WHERE d.movimento_id=m.id),0) AS devolvido FROM financeiro_mov m WHERE m.valor>0 AND ((m.origem=? AND m.tipo IN ('venda','servico')) OR (m.conta_id=? AND m.tipo='baixa')) ORDER BY m.conta_id IS NOT NULL,m.em,m.id`
    )
    .all(origem, conta.id) as {
    id: string;
    forma: Forma;
    valor: number;
    conta_id: string | null;
    devolvido: number;
  }[];
  const diretos = movs.filter((m) => !m.conta_id),
    valorDireto = diretos.reduce((n, m) => n + m.valor, 0);
  if (abatimento)
    db.prepare('INSERT INTO conta_abatimento(id,conta_id,devolucao_id,valor) VALUES(?,?,?,?)').run(
      randomUUID(),
      conta.id,
      novo,
      abatimento
    );
  conferirDinheiro(
    db,
    pgs.filter((p) => p.forma === 'dinheiro').reduce((n, p) => n + p.valorCentavos, 0)
  );
  for (const pg of pgs) {
    let falta = pg.valorCentavos;
    for (const m of movs.filter((m) => m.forma === pg.forma)) {
      const n = Math.min(falta, m.valor - m.devolvido);
      if (n <= 0) continue;
      db.prepare('INSERT INTO devolucao_pagamento(id,devolucao_id,movimento_id,valor) VALUES(?,?,?,?)').run(
        randomUUID(),
        novo,
        m.id,
        n
      );
      if (m.conta_id && conta.tutor_id) {
        const retirar =
          Math.floor((m.valor - m.devolvido) / 100) - Math.floor((m.valor - m.devolvido - n) / 100);
        if (retirar)
          db.prepare(
            'INSERT INTO fidelidade_mov(id,tutor_id,origem,pontos,motivo,em,usuario_id) VALUES(?,?,?,?,?,?,?)'
          ).run(
            randomUUID(),
            conta.tutor_id,
            'reembolso-baixa:' + m.id + ':' + novo + ':' + m.devolvido,
            -retirar,
            'Reembolso de baixa',
            agora(),
            u
          );
      }
      m.devolvido += n;
      falta -= n;
      if (!falta) break;
    }
    if (falta) throw new ErroHttp(409, 'Reembolso excede o recebido nesta forma.');
    movimentoFinanceiro(db, u, 'devolucao:' + novo, 'estorno', pg.forma, -pg.valorCentavos);
  }
  pontosEstorno(
    db,
    origemPontos,
    diretos.reduce((n, m) => n + m.devolvido, 0),
    valorDireto,
    novo,
    u
  );
  return { abatimentoCentavos: abatimento, reembolsoCentavos: reembolso };
}
export function rotasDevolucoes(app: FastifyInstance, db: Db) {
  app.post('/api/erp/vendas/:id/devolver', async (req) => {
    const u = exigir(db, req, 'erp.gerenciar'),
      { id: vendaId } = validar(z.object({ id }), req.params);
    const d = validar(
      z.object({
        commandId,
        motivo,
        itens: z
          .array(
            z.object({
              itemId: id,
              quantidade: z.number().int().positive().max(10000000).optional(),
              valorCentavos: valor.optional()
            })
          )
          .min(1)
          .max(100),
        pagamentos: z.array(z.object({ forma, valorCentavos: valor })).max(10)
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'erp.devolucao.' + vendaId,
      () => {
        const v = db.prepare('SELECT total,estornado_em FROM venda WHERE id=?').get(vendaId) as
          | { total: number; estornado_em: string | null }
          | undefined;
        if (!v) throw naoEncontrado('Venda');
        if (v.estornado_em) throw new ErroHttp(409, 'Venda já estornada.');
        const conta = contaFiado(db, vendaId);
        if (new Set(d.itens.map((i) => i.itemId)).size !== d.itens.length)
          throw new ErroHttp(400, 'Não repita itens.');
        const itens = d.itens.map((i) => {
          const item = db
            .prepare('SELECT id,produto_id,quantidade,total FROM venda_item WHERE id=? AND venda_id=?')
            .get(i.itemId, vendaId) as Item | undefined;
          if (!item) throw naoEncontrado('Item');
          const anterior = db
            .prepare(
              'SELECT COALESCE(SUM(quantidade),0) AS quantidade,COALESCE(SUM(valor_centavos),0) AS valor FROM devolucao_item WHERE venda_item_id=?'
            )
            .get(item.id) as { quantidade: number; valor: number };
          if (item.produto_id) {
            const q = i.quantidade ?? 0;
            if (!q || i.valorCentavos !== undefined || q > item.quantidade - anterior.quantidade)
              throw new ErroHttp(409, 'Quantidade de devolução inválida.');
            return {
              item,
              q,
              valor: Math.round((item.total * (anterior.quantidade + q)) / item.quantidade) - anterior.valor
            };
          }
          const valor = i.valorCentavos ?? 0;
          if (!valor || i.quantidade !== undefined || valor > item.total - anterior.valor)
            throw new ErroHttp(409, 'Valor de reembolso do serviço inválido.');
          return { item, q: 0, valor };
        });
        const total = itens.reduce((n, i) => n + i.valor, 0),
          anterior = totalAnterior(db, 'venda_id', vendaId);
        if (total <= 0 || anterior + total > v.total) throw new ErroHttp(409, 'Total de devolução inválido.');
        const pgs = conta ? null : validarPagamentos(db, vendaId, 'venda_id', vendaId, d.pagamentos, total);
        const novo = randomUUID();
        db.prepare(
          'INSERT INTO devolucao(id,venda_id,atendimento_id,em,usuario_id,motivo,total) VALUES(?,?,NULL,?,?,?,?)'
        ).run(novo, vendaId, agora(), u.id, d.motivo, total);
        for (const i of itens) {
          const custo = i.item.produto_id
            ? voltarLotes(db, vendaId, i.item.produto_id, i.q, novo, u.id, d.motivo)
            : 0;
          db.prepare(
            'INSERT INTO devolucao_item(id,devolucao_id,venda_item_id,quantidade,valor_centavos,custo_centavos) VALUES(?,?,?,?,?,?)'
          ).run(randomUUID(), novo, i.item.id, i.q, i.valor, custo);
        }
        const ajuste = conta
          ? regularizarFiado(db, conta, vendaId, 'venda:' + vendaId, novo, total, d.pagamentos, u.id)
          : { abatimentoCentavos: 0, reembolsoCentavos: total };
        if (pgs) {
          for (const [forma, n] of pgs)
            movimentoFinanceiro(db, u.id, 'devolucao:' + novo, 'estorno', forma, -n);
          pontosEstorno(db, 'venda:' + vendaId, anterior + total, v.total, novo, u.id);
        }
        auditar(db, u.id, 'devolucao', 'venda', null, { id: novo, vendaId, total, motivo: d.motivo });
        return { id: novo, totalCentavos: total, ...ajuste };
      },
      { autor: u.id, dados: d }
    );
  });
  app.post('/api/agenda/:id/reembolso', async (req) => {
    const u = exigir(db, req, 'erp.gerenciar'),
      { id: agendamentoId } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    const d = validar(
      z.object({
        commandId,
        valorCentavos: valor,
        motivo,
        pagamentos: z
          .array(z.object({ forma, valorCentavos: valor }))
          .max(10)
          .optional()
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'agenda.reembolso.' + agendamentoId,
      () => {
        const at = db
          .prepare(
            "SELECT at.id,ac.tipo,ac.valor_centavos FROM atendimento at JOIN agendamento a ON a.id=at.agendamento_id JOIN atendimento_acerto ac ON ac.atendimento_id=at.id WHERE a.id=? AND a.status='entregue'"
          )
          .get(agendamentoId) as { id: string; tipo: string; valor_centavos: number } | undefined;
        if (!at || !['pix', 'dinheiro', 'cartao', 'conta_tutor'].includes(at.tipo))
          throw new ErroHttp(
            409,
            'Reembolso direto disponível apenas para atendimento avulso pago; venda PDV é reembolsada no comprovante.'
          );
        const anterior = totalAnterior(db, 'atendimento_id', at.id);
        if (anterior + d.valorCentavos > at.valor_centavos)
          throw new ErroHttp(409, 'Reembolso excede o pagamento.');
        const origem = 'atendimento:' + at.id;
        const conta = at.tipo === 'conta_tutor' ? contaFiado(db, origem) : undefined;
        if (at.tipo === 'conta_tutor' && !conta) throw new ErroHttp(409, 'Conta de origem não localizada.');
        const pgs = conta
          ? null
          : validarPagamentos(
              db,
              origem,
              'atendimento_id',
              at.id,
              [{ forma: at.tipo as Forma, valorCentavos: d.valorCentavos }],
              d.valorCentavos
            );
        const novo = randomUUID();
        db.prepare(
          'INSERT INTO devolucao(id,venda_id,atendimento_id,em,usuario_id,motivo,total) VALUES(?,NULL,?,?,?,?,?)'
        ).run(novo, at.id, agora(), u.id, d.motivo, d.valorCentavos);
        const ajuste = conta
          ? regularizarFiado(db, conta, origem, origem, novo, d.valorCentavos, d.pagamentos ?? [], u.id)
          : { abatimentoCentavos: 0, reembolsoCentavos: d.valorCentavos };
        if (pgs) {
          for (const [forma, n] of pgs)
            movimentoFinanceiro(db, u.id, 'devolucao:' + novo, 'estorno', forma, -n);
          pontosEstorno(db, origem, anterior + d.valorCentavos, at.valor_centavos, novo, u.id);
        }
        auditar(db, u.id, 'reembolso', 'agendamento', agendamentoId, {
          id: novo,
          valor: d.valorCentavos,
          motivo: d.motivo
        });
        return { id: novo, totalCentavos: d.valorCentavos, ...ajuste };
      },
      { autor: u.id, dados: d }
    );
  });
}
