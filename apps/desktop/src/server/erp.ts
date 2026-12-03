import { paginaLista, listaSchema, likeLiteral } from './paginacao.ts';
import { randomUUID } from 'node:crypto';
import { contaFiado } from './devolucoes.ts';
import { finalizarGestao, pontos, reverterPontos } from './gestao.ts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { agora, type Db } from './db.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';
const uuid = () => randomUUID();
const dinheiro = z.number().int().min(0).max(100000000);
const positivo = dinheiro.min(1);
const qtd = z.number().int().min(1).max(10000000);
const forma = z.enum(['dinheiro', 'pix', 'cartao']);
const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(s + 'T00:00:00Z');
    return !isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === s;
  }, 'Data inválida');
const texto = z.string().trim().min(1).max(160);
const id = z.string().min(1).max(80);
const commandId = z.string().uuid();
const params = z.object({ id });
type Forma = z.infer<typeof forma>;
type Produto = {
  id: string;
  nome: string;
  codigo: string | null;
  unidade: 'un' | 'kg';
  preco_centavos: number;
  minimo: number;
  ativo: number;
};
type Caixa = { id: string; abertura: number; aberto_em: string };
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export function caixaAberto(db: Db) {
  return db.prepare('SELECT id,abertura,aberto_em FROM caixa WHERE fechado_em IS NULL').get() as
    | Caixa
    | undefined;
}
function exigirCaixa(db: Db) {
  const c = caixaAberto(db);
  if (!c) throw new ErroHttp(409, 'Abra o caixa antes de continuar.');
  return c;
}
function tutorAtivo(db: Db, id: number) {
  if (!db.prepare('SELECT 1 FROM tutor WHERE id=? AND arquivado_em IS NULL').get(id))
    throw naoEncontrado('Tutor');
}
function produto(db: Db, id: string) {
  const p = db.prepare('SELECT * FROM produto WHERE id=? AND ativo=1').get(id) as Produto | undefined;
  if (!p) throw naoEncontrado('Produto');
  return p;
}
export function movimentoFinanceiro(
  db: Db,
  autor: number,
  origem: string,
  tipo: string,
  forma: Forma,
  valor: number,
  contaId: string | null = null,
  caixaId: string | null = caixaAberto(db)?.id ?? null
) {
  if (valor === 0) return;
  db.prepare(
    'INSERT INTO financeiro_mov(id,caixa_id,conta_id,origem,tipo,forma,valor,usuario_id,em) VALUES(?,?,?,?,?,?,?,?,?)'
  ).run(uuid(), caixaId, contaId, origem, tipo, forma, valor, autor, agora());
}
function criarConta(
  db: Db,
  tipo: 'receber' | 'pagar',
  origem: string,
  descricao: string,
  valor: number,
  tutorId: number | null = null,
  fornecedorId: string | null = null,
  vencimento: string | null = null
) {
  if (valor <= 0) return null;
  const id = uuid();
  db.prepare(
    'INSERT INTO conta(id,tipo,origem,descricao,tutor_id,fornecedor_id,valor,vencimento,em,cancelado_em) VALUES(?,?,?,?,?,?,?,?,?,NULL)'
  ).run(id, tipo, origem, descricao, tutorId, fornecedorId, valor, vencimento, agora());
  return id;
}
export function registrarAcerto(
  db: Db,
  autor: number,
  atendimentoId: string,
  agendamentoId: number,
  tipo: string,
  valor: number
) {
  if (tipo === 'conta_tutor') {
    const p = db
      .prepare('SELECT p.tutor_id FROM agendamento a JOIN pet p ON p.id=a.pet_id WHERE a.id=?')
      .get(agendamentoId) as { tutor_id: number };
    criarConta(db, 'receber', 'atendimento:' + atendimentoId, 'Serviço a receber', valor, p.tutor_id);
  } else if (tipo === 'dinheiro' || tipo === 'pix' || tipo === 'cartao') {
    movimentoFinanceiro(db, autor, 'atendimento:' + atendimentoId, 'servico', tipo, valor);
    const p = db
      .prepare('SELECT p.tutor_id FROM agendamento a JOIN pet p ON p.id=a.pet_id WHERE a.id=?')
      .get(agendamentoId) as { tutor_id: number };
    pontos(db, p.tutor_id, 'atendimento:' + atendimentoId, valor, autor);
  }
  finalizarGestao(db, atendimentoId, agendamentoId, autor, tipo, valor);
}
function saldoCaixa(db: Db, c: Caixa) {
  const r = db
    .prepare("SELECT COALESCE(SUM(valor),0) AS n FROM financeiro_mov WHERE caixa_id=? AND forma='dinheiro'")
    .get(c.id) as { n: number };
  return c.abertura + r.n;
}
function estoqueMov(
  db: Db,
  loteId: string,
  quantidade: number,
  tipo: string,
  origem: string,
  autor: number,
  motivo: string | null = null,
  custo: number | null = null
) {
  db.prepare(
    'INSERT INTO estoque_mov(id,lote_id,quantidade,tipo,origem,motivo,usuario_id,em,custo_centavos) VALUES(?,?,?,?,?,?,?,?,?)'
  ).run(uuid(), loteId, quantidade, tipo, origem, motivo, autor, agora(), custo);
}
export function consumirEstoque(
  db: Db,
  produtoId: string,
  quantidade: number,
  tipo: string,
  origem: string,
  autor: number,
  motivo: string | null = null,
  permitirVencido = false
) {
  produto(db, produtoId);
  const lotes = db
    .prepare(
      `SELECT l.id,l.quantidade AS inicial,l.custo_centavos AS custo,COALESCE(SUM(m.quantidade),0) AS saldo FROM lote l JOIN estoque_mov m ON m.lote_id=l.id WHERE l.produto_id=? AND (? OR l.validade IS NULL OR l.validade>=?) GROUP BY l.id HAVING saldo>0 ORDER BY l.validade IS NULL,l.validade,l.em,l.id`
    )
    .all(produtoId, permitirVencido ? 1 : 0, hoje()) as {
    id: string;
    inicial: number;
    custo: number;
    saldo: number;
  }[];
  if (lotes.reduce((a, l) => a + l.saldo, 0) < quantidade)
    throw new ErroHttp(409, 'Estoque disponível insuficiente.');
  let falta = quantidade,
    custo = 0;
  for (const l of lotes) {
    if (!falta) break;
    const n = Math.min(falta, l.saldo);
    const parcial =
      Math.round((l.custo * (l.inicial - l.saldo + n)) / l.inicial) -
      Math.round((l.custo * (l.inicial - l.saldo)) / l.inicial);
    estoqueMov(db, l.id, -n, tipo, origem, autor, motivo, parcial);
    custo += parcial;
    falta -= n;
  }
  return custo;
}
const entrada = z.object({
  produtoId: id,
  quantidade: qtd,
  custoCentavos: dinheiro,
  lote: texto,
  validade: data.nullable().optional()
});
function receber(db: Db, d: z.infer<typeof entrada>, compraId: string | null, autor: number) {
  produto(db, d.produtoId);
  const lote = uuid();
  db.prepare(
    'INSERT INTO lote(id,produto_id,compra_id,codigo,validade,quantidade,custo_centavos,em) VALUES(?,?,?,?,?,?,?,?)'
  ).run(lote, d.produtoId, compraId, d.lote, d.validade ?? null, d.quantidade, d.custoCentavos, agora());
  estoqueMov(db, lote, d.quantidade, 'entrada', compraId ?? lote, autor);
  return lote;
}
export const dadosProduto = z.object({
  commandId,
  nome: texto,
  codigo: z.string().trim().max(80).optional(),
  unidade: z.enum(['un', 'kg']),
  precoCentavos: dinheiro,
  minimo: z.number().int().min(0).max(10000000),
  categoria: z.string().trim().max(100).default(''),
  marca: z.string().trim().max(100).default('')
});
const vendaSchema = z.object({
  commandId,
  tutorId: z.number().int().positive().optional(),
  agendamentoId: z.number().int().positive().optional(),
  itens: z.array(z.object({ produtoId: id, quantidade: qtd })).max(100),
  pagamentos: z
    .array(z.object({ forma: z.enum(['dinheiro', 'pix', 'cartao', 'fiado']), valorCentavos: positivo }))
    .min(1)
    .max(10)
});
export function rotasErp(app: FastifyInstance, db: Db) {
  const write = <S extends z.ZodTypeAny>(
    req: FastifyRequest,
    s: S,
    rota: string,
    fn: (d: z.infer<S>, u: number) => unknown,
    admin = false
  ) => {
    const u = exigir(db, req, admin ? 'erp.gerenciar' : 'erp.vender');
    const d = validar(s, req.body);
    return idempotente(db, d.commandId, rota, () => fn(d, u.id), { autor: u.id, dados: d });
  };
  app.get('/api/erp/produtos', async (req, rep) => {
    const u = exigir(db, req, 'erp.vender');
    const { busca } = validar(listaSchema, req.query);
    const { codigo, categoria, ativos, favoritos, produtoId } = validar(
      z.object({
        codigo: z.string().max(100).optional(),
        categoria: z.string().max(100).optional(),
        ativos: z.literal('1').optional(),
        favoritos: z.literal('1').optional(),
        produtoId: z.string().max(80).optional()
      }),
      req.query
    );
    return paginaLista(
      db,
      req,
      rep,
      `SELECT p.id,p.nome,p.codigo,p.unidade,p.preco_centavos AS precoCentavos,p.minimo,p.categoria,p.marca,p.ativo,(p.foto IS NOT NULL) AS temFoto, EXISTS(SELECT 1 FROM pdv_favorito f WHERE f.usuario_id=? AND f.produto_id=p.id) AS favorito,COALESCE((SELECT SUM(m.quantidade) FROM lote l JOIN estoque_mov m ON m.lote_id=l.id WHERE l.produto_id=p.id),0) AS saldo,COALESCE((SELECT SUM(m.quantidade) FROM lote l JOIN estoque_mov m ON m.lote_id=l.id WHERE l.produto_id=p.id AND (l.validade IS NULL OR l.validade>=?)),0) AS disponivel FROM produto p WHERE (?='' OR p.nome LIKE ? ESCAPE '\\' OR p.codigo=? ) AND (? IS NULL OR p.codigo=?) AND (? IS NULL OR p.categoria=?) AND (? IS NULL OR EXISTS(SELECT 1 FROM pdv_favorito f WHERE f.usuario_id=? AND f.produto_id=p.id)) AND (? IS NULL OR p.ativo=1) AND (? IS NULL OR p.id=?) ORDER BY p.nome COLLATE NOCASE,p.id`,
      [
        u.id,
        hoje(),
        busca,
        likeLiteral(busca),
        busca,
        codigo ?? null,
        codigo ?? null,
        categoria ?? null,
        categoria ?? null,
        favoritos ?? null,
        u.id,
        ativos ?? null,
        produtoId ?? null,
        produtoId ?? null
      ]
    );
  });
  app.post('/api/erp/produtos/:id/favorito', async (req) => {
    const { id } = validar(params, req.params);
    return write(req, z.object({ commandId, favorito: z.boolean() }), 'pdv.favorito.' + id, (d, u) => {
      if (d.favorito) {
        produto(db, id);
        db.prepare('INSERT OR IGNORE INTO pdv_favorito(usuario_id,produto_id) VALUES(?,?)').run(u, id);
      } else {
        db.prepare('DELETE FROM pdv_favorito WHERE usuario_id=? AND produto_id=?').run(u, id);
      }
      return { favorito: d.favorito };
    });
  });
  app.get('/api/erp/categorias', async (req) => {
    exigir(db, req, 'erp.vender');
    return db
      .prepare('SELECT DISTINCT categoria FROM produto WHERE ativo=1 ORDER BY categoria COLLATE NOCASE')
      .all();
  });
  app.post('/api/erp/produtos', async (req) =>
    write(req, dadosProduto, 'erp.produto', (d, u) => criarProduto(db, d, u), true)
  );
  app.post('/api/erp/produtos/:id/editar', async (req) => {
    const { id } = validar(params, req.params);
    return write(
      req,
      dadosProduto.extend({ ativo: z.boolean() }),
      'erp.produto.editar.' + id,
      (d, u) => {
        const p = db.prepare('SELECT unidade FROM produto WHERE id=?').get(id) as
          | { unidade: string }
          | undefined;
        if (!p) throw naoEncontrado('Produto');
        if (p.unidade !== d.unidade && db.prepare('SELECT 1 FROM lote WHERE produto_id=?').get(id))
          throw new ErroHttp(409, 'Não altere a unidade de produto com histórico.');
        if (d.codigo && db.prepare('SELECT 1 FROM produto WHERE codigo=? AND id<>?').get(d.codigo, id))
          throw new ErroHttp(409, 'Código já cadastrado.');
        db.prepare(
          'UPDATE produto SET nome=?,codigo=?,unidade=?,preco_centavos=?,minimo=?,categoria=?,marca=?,ativo=? WHERE id=?'
        ).run(
          d.nome,
          d.codigo || null,
          d.unidade,
          d.precoCentavos,
          d.minimo,
          d.categoria,
          d.marca,
          d.ativo ? 1 : 0,
          id
        );
        auditar(db, u, 'editar_produto', 'produto', null, { id });
        return { id };
      },
      true
    );
  });
  app.get('/api/erp/fornecedores', async (req, rep) => {
    exigir(db, req, 'erp.gerenciar');
    return paginaLista(db, req, rep, 'SELECT * FROM fornecedor ORDER BY nome COLLATE NOCASE,id', []);
  });
  app.post('/api/erp/fornecedores', async (req) =>
    write(
      req,
      z.object({
        commandId,
        nome: texto,
        telefone: z.string().max(40).optional(),
        documento: z.string().max(40).optional()
      }),
      'erp.fornecedor',
      (d, u) => {
        const id = uuid();
        db.prepare('INSERT INTO fornecedor(id,nome,telefone,documento) VALUES(?,?,?,?)').run(
          id,
          d.nome,
          d.telefone ?? null,
          d.documento ?? null
        );
        auditar(db, u, 'fornecedor', 'sistema', null, { id });
        return { id };
      },
      true
    )
  );
  app.get('/api/erp/lotes', async (req, rep) => {
    exigir(db, req, 'erp.gerenciar');
    return paginaLista(
      db,
      req,
      rep,
      'SELECT l.id,l.produto_id AS produtoId,p.nome,l.codigo,l.validade,l.custo_centavos AS custoCentavos,COALESCE(SUM(m.quantidade),0) AS saldo FROM lote l JOIN produto p ON p.id=l.produto_id LEFT JOIN estoque_mov m ON m.lote_id=l.id GROUP BY l.id ORDER BY l.validade IS NULL,l.validade,l.id',
      []
    );
  });
  app.get('/api/erp/estoque/movimentos', async (req, rep) => {
    exigir(db, req, 'erp.gerenciar');
    return paginaLista(
      db,
      req,
      rep,
      'SELECT m.*,p.nome,l.codigo FROM estoque_mov m JOIN lote l ON l.id=m.lote_id JOIN produto p ON p.id=l.produto_id ORDER BY m.em DESC,m.id DESC',
      []
    );
  });
  app.post('/api/erp/estoque/entrada', async (req) =>
    write(
      req,
      entrada.extend({ commandId }),
      'erp.entrada',
      (d, u) => ({ id: receber(db, d, null, u) }),
      true
    )
  );
  app.post('/api/erp/estoque/saida', async (req) =>
    write(
      req,
      z.object({
        commandId,
        produtoId: id,
        quantidade: qtd,
        tipo: z.enum(['perda', 'ajuste', 'consumo']),
        motivo: texto
      }),
      'erp.saida',
      (d, u) => {
        const id = uuid();
        const custo = consumirEstoque(
          db,
          d.produtoId,
          d.quantidade,
          d.tipo,
          id,
          u,
          d.motivo,
          d.tipo !== 'consumo'
        );
        auditar(db, u, 'estoque_' + d.tipo, 'produto', null, { id });
        return { id, custo };
      },
      true
    )
  );
  app.post('/api/erp/compras', async (req) =>
    write(
      req,
      z.object({
        commandId,
        fornecedorId: id.optional(),
        itens: z.array(entrada).min(1).max(100),
        forma: z.enum(['dinheiro', 'pix', 'cartao', 'prazo']),
        vencimento: data.optional()
      }),
      'erp.compra',
      (d, u) => {
        if (
          d.fornecedorId &&
          !db.prepare('SELECT 1 FROM fornecedor WHERE id=? AND ativo=1').get(d.fornecedorId)
        )
          throw naoEncontrado('Fornecedor');
        if (d.forma === 'prazo' && (!d.fornecedorId || !d.vencimento))
          throw new ErroHttp(400, 'Informe fornecedor e vencimento.');
        const total = d.itens.reduce((n, i) => n + i.custoCentavos, 0);
        const id = uuid();
        db.prepare('INSERT INTO compra(id,fornecedor_id,em,usuario_id,total) VALUES(?,?,?,?,?)').run(
          id,
          d.fornecedorId ?? null,
          agora(),
          u,
          total
        );
        for (const i of d.itens) receber(db, i, id, u);
        if (d.forma === 'prazo')
          criarConta(
            db,
            'pagar',
            id,
            'Compra de mercadorias',
            total,
            null,
            d.fornecedorId ?? null,
            d.vencimento ?? null
          );
        else {
          if (d.forma === 'dinheiro' && total > saldoCaixa(db, exigirCaixa(db)))
            throw new ErroHttp(409, 'Dinheiro insuficiente no caixa.');
          movimentoFinanceiro(db, u, id, 'compra', d.forma, -total);
        }
        return { id, totalCentavos: total };
      },
      true
    )
  );
  app.get('/api/erp/caixa', async (req) => {
    exigir(db, req, 'erp.vender');
    const c = caixaAberto(db);
    return c
      ? {
          ...c,
          esperadoCentavos: saldoCaixa(db, c),
          movimentos: db
            .prepare('SELECT * FROM financeiro_mov WHERE caixa_id=? ORDER BY em DESC LIMIT 200')
            .all(c.id)
        }
      : null;
  });
  app.post('/api/erp/caixa/abrir', async (req) =>
    write(req, z.object({ commandId, valorCentavos: dinheiro }), 'erp.caixa.abrir', (d, u) => {
      if (caixaAberto(db)) throw new ErroHttp(409, 'Já existe um caixa aberto.');
      const id = uuid();
      db.prepare('INSERT INTO caixa(id,usuario_id,aberto_em,abertura) VALUES(?,?,?,?)').run(
        id,
        u,
        agora(),
        d.valorCentavos
      );
      return { id };
    })
  );
  app.post('/api/erp/caixa/movimento', async (req) =>
    write(
      req,
      z.object({
        commandId,
        tipo: z.enum(['sangria', 'suprimento']),
        valorCentavos: positivo,
        motivo: texto
      }),
      'erp.caixa.movimento',
      (d, u) => {
        const c = exigirCaixa(db);
        if (d.tipo === 'sangria' && d.valorCentavos > saldoCaixa(db, c))
          throw new ErroHttp(409, 'Dinheiro insuficiente no caixa.');
        const id = uuid();
        movimentoFinanceiro(db, u, id, d.tipo, 'dinheiro', d.valorCentavos * (d.tipo === 'sangria' ? -1 : 1));
        db.prepare('UPDATE financeiro_mov SET descricao=? WHERE origem=?').run(d.motivo, id);
        auditar(db, u, d.tipo, 'caixa', null, { id, motivo: d.motivo });
        return { id };
      }
    )
  );
  app.post('/api/erp/caixa/fechar', async (req) =>
    write(req, z.object({ commandId, valorCentavos: dinheiro }), 'erp.caixa.fechar', (d, u) => {
      const c = exigirCaixa(db),
        esperado = saldoCaixa(db, c);
      db.prepare('UPDATE caixa SET fechado_em=?,contado=?,esperado=? WHERE id=?').run(
        agora(),
        d.valorCentavos,
        esperado,
        c.id
      );
      auditar(db, u, 'fechar_caixa', 'caixa', null, { id: c.id });
      return { esperado, diferenca: d.valorCentavos - esperado };
    })
  );
  app.get('/api/erp/vendas', async (req, rep) => {
    exigir(db, req, 'erp.vender');
    return paginaLista(
      db,
      req,
      rep,
      'SELECT v.id,v.total AS totalCentavos,v.em,v.estornado_em AS estornadoEm,t.nome AS tutor,v.atendimento_id AS atendimentoId FROM venda v LEFT JOIN tutor t ON t.id=v.tutor_id ORDER BY v.em DESC,v.id DESC',
      []
    );
  });
  app.get('/api/erp/vendas/:id', async (req) => {
    exigir(db, req, 'erp.vender');
    const { id } = validar(params, req.params);
    const v = db
      .prepare(
        'SELECT v.*,t.nome AS tutor,p.id AS petId,p.nome AS pet,(p.foto IS NOT NULL AND p.arquivado_em IS NULL) AS temFoto FROM venda v LEFT JOIN tutor t ON t.id=v.tutor_id LEFT JOIN atendimento at ON at.id=v.atendimento_id LEFT JOIN agendamento a ON a.id=at.agendamento_id LEFT JOIN pet p ON p.id=a.pet_id WHERE v.id=?'
      )
      .get(id);
    if (!v) throw naoEncontrado('Venda');
    return {
      venda: v,
      totalDevolvido: (
        db.prepare('SELECT COALESCE(SUM(total),0) AS n FROM devolucao WHERE venda_id=?').get(id) as {
          n: number;
        }
      ).n,
      itens: db
        .prepare(
          'SELECT i.*,p.unidade,COALESCE((SELECT SUM(d.quantidade) FROM devolucao_item d WHERE d.venda_item_id=i.id),0) AS quantidadeDevolvida,COALESCE((SELECT SUM(d.valor_centavos) FROM devolucao_item d WHERE d.venda_item_id=i.id),0) AS valorDevolvido FROM venda_item i LEFT JOIN produto p ON p.id=i.produto_id WHERE i.venda_id=?'
        )
        .all(id),
      pagamentos: db
        .prepare("SELECT forma,valor FROM financeiro_mov WHERE origem=? AND tipo='venda'")
        .all(id),
      fiado: contaFiado(db, id) ?? null
    };
  });
  app.post('/api/erp/vendas', async (req) =>
    write(req, vendaSchema, 'erp.venda', (d, u) => {
      const c = exigirCaixa(db),
        id = uuid();
      let tutorId = d.tutorId ?? null;
      let at: { id: string; preco_centavos: number; tutor_id: number; revision: number } | undefined;
      if (d.agendamentoId) {
        at = db
          .prepare(
            "SELECT at.id,a.preco_centavos,p.tutor_id,a.revision FROM atendimento at JOIN agendamento a ON a.id=at.agendamento_id JOIN pet p ON p.id=a.pet_id WHERE a.id=? AND a.status='pronto' AND NOT EXISTS(SELECT 1 FROM atendimento_acerto ac WHERE ac.atendimento_id=at.id)"
          )
          .get(d.agendamentoId) as typeof at;
        if (!at) throw new ErroHttp(409, 'Atendimento não está pronto ou já foi pago.');
        if (tutorId && tutorId !== at.tutor_id) throw new ErroHttp(409, 'Tutor incompatível.');
        tutorId = at.tutor_id;
      }
      if (tutorId) tutorAtivo(db, tutorId);
      if (!d.itens.length && !at) throw new ErroHttp(400, 'Adicione um produto ou atendimento.');
      const quantidades = new Map<string, number>();
      for (const i of d.itens)
        quantidades.set(i.produtoId, (quantidades.get(i.produtoId) ?? 0) + i.quantidade);
      const linhas = [...quantidades].map(([produtoId, quantidade]) => {
        const p = produto(db, produtoId);
        return {
          p,
          quantidade,
          total: Math.round((p.preco_centavos * quantidade) / (p.unidade === 'kg' ? 1000 : 1))
        };
      });
      const total = linhas.reduce((n, l) => n + l.total, at?.preco_centavos ?? 0);
      if (total > 100000000 || d.pagamentos.reduce((n, p) => n + p.valorCentavos, 0) !== total)
        throw new ErroHttp(400, 'Pagamentos devem coincidir com o total calculado.');
      const fiado = d.pagamentos.filter((p) => p.forma === 'fiado').reduce((n, p) => n + p.valorCentavos, 0);
      if (fiado && !tutorId) throw new ErroHttp(400, 'Fiado exige tutor identificado.');
      db.prepare(
        'INSERT INTO venda(id,tutor_id,caixa_id,atendimento_id,total,em,usuario_id) VALUES(?,?,?,?,?,?,?)'
      ).run(id, tutorId, c.id, at?.id ?? null, total, agora(), u);
      for (const l of linhas) {
        db.prepare(
          'INSERT INTO venda_item(id,venda_id,produto_id,descricao,quantidade,preco,total) VALUES(?,?,?,?,?,?,?)'
        ).run(uuid(), id, l.p.id, l.p.nome, l.quantidade, l.p.preco_centavos, l.total);
        consumirEstoque(db, l.p.id, l.quantidade, 'venda', id, u);
      }
      if (at) {
        const agendamentoId = d.agendamentoId;
        if (agendamentoId === undefined) throw new Error('Atendimento sem identificação de agendamento.');
        finalizarGestao(db, at.id, agendamentoId, u, 'pdv', at.preco_centavos);
        db.prepare(
          'INSERT INTO venda_item(id,venda_id,produto_id,descricao,quantidade,preco,total) VALUES(?,?,?,?,?,?,?)'
        ).run(uuid(), id, null, 'Atendimento #' + d.agendamentoId, 1, at.preco_centavos, at.preco_centavos);
        db.prepare(
          "INSERT INTO atendimento_acerto(atendimento_id,tipo,valor_centavos,usuario_id,em) VALUES(?,'pdv',?,?,?)"
        ).run(at.id, at.preco_centavos, u, agora());
        db.prepare('UPDATE atendimento SET check_out=?,revision=revision+1 WHERE id=?').run(agora(), at.id);
        db.prepare("UPDATE agendamento SET status='entregue',revision=revision+1 WHERE id=?").run(
          agendamentoId
        );
        db.prepare(
          "INSERT INTO agendamento_status(agendamento_id,de,para,usuario_id,em) VALUES(?,'pronto','entregue',?,?)"
        ).run(agendamentoId, u, agora());
      }
      for (const pg of d.pagamentos)
        if (pg.forma !== 'fiado') movimentoFinanceiro(db, u, id, 'venda', pg.forma, pg.valorCentavos);
      if (fiado) criarConta(db, 'receber', id, 'Venda a prazo', fiado, tutorId);
      pontos(db, tutorId, 'venda:' + id, total - fiado, u);
      auditar(db, u, 'venda', 'venda', null, { id });
      return { id, totalCentavos: total };
    })
  );
  app.post('/api/erp/vendas/:id/estornar', async (req) => {
    const { id } = validar(params, req.params);
    return write(
      req,
      z.object({ commandId, motivo: texto }),
      'erp.estorno.' + id,
      (d, u) => {
        const c = exigirCaixa(db),
          v = db.prepare('SELECT estornado_em,atendimento_id FROM venda WHERE id=?').get(id) as
            | { estornado_em: string | null; atendimento_id: string | null }
            | undefined;
        if (!v) throw naoEncontrado('Venda');
        if (
          v.estornado_em ||
          v.atendimento_id ||
          db.prepare('SELECT 1 FROM devolucao WHERE venda_id=?').get(id)
        )
          throw new ErroHttp(
            409,
            'Venda já estornada, com devolução parcial ou serviço entregue; utilize devolução por item.'
          );
        if (
          db
            .prepare('SELECT 1 FROM financeiro_mov m JOIN conta c ON c.id=m.conta_id WHERE c.origem=?')
            .get(id)
        )
          throw new ErroHttp(409, 'Venda com recebimentos posteriores: regularize antes do estorno.');
        const pagamentos = db
          .prepare("SELECT forma,valor FROM financeiro_mov WHERE origem=? AND tipo='venda'")
          .all(id) as { forma: Forma; valor: number }[];
        if (
          pagamentos.filter((p) => p.forma === 'dinheiro').reduce((n, p) => n + p.valor, 0) >
          saldoCaixa(db, c)
        )
          throw new ErroHttp(409, 'Dinheiro insuficiente para devolver.');
        const movs = db
          .prepare("SELECT lote_id,quantidade FROM estoque_mov WHERE origem=? AND tipo='venda'")
          .all(id) as { lote_id: string; quantidade: number }[];
        for (const m of movs) estoqueMov(db, m.lote_id, -m.quantidade, 'estorno', id, u, d.motivo);
        for (const p of pagamentos) movimentoFinanceiro(db, u, id, 'estorno', p.forma, -p.valor);
        reverterPontos(db, 'venda:' + id, u);
        db.prepare('UPDATE conta SET cancelado_em=? WHERE origem=?').run(agora(), id);
        db.prepare('UPDATE venda SET estornado_em=?,motivo_estorno=? WHERE id=?').run(agora(), d.motivo, id);
        auditar(db, u, 'estorno', 'venda', null, { id, motivo: d.motivo });
        return { ok: true };
      },
      true
    );
  });
  app.get('/api/erp/contas', async (req, rep) => {
    const u = exigir(db, req, 'erp.vender');
    return paginaLista(
      db,
      req,
      rep,
      `SELECT c.*,t.nome AS tutor,f.nome AS fornecedor,COALESCE((SELECT SUM(a.valor) FROM conta_abatimento a WHERE a.conta_id=c.id),0) AS abatido,CASE WHEN c.cancelado_em IS NOT NULL THEN 0 ELSE c.valor-COALESCE((SELECT SUM(ABS(m.valor)) FROM financeiro_mov m WHERE m.conta_id=c.id),0)-COALESCE((SELECT SUM(a.valor) FROM conta_abatimento a WHERE a.conta_id=c.id),0) END AS saldo FROM conta c LEFT JOIN tutor t ON t.id=c.tutor_id LEFT JOIN fornecedor f ON f.id=c.fornecedor_id WHERE (?='admin' OR c.tipo='receber') ORDER BY c.em DESC,c.id DESC`,
      [u.perfil]
    );
  });
  app.post('/api/erp/contas', async (req) =>
    write(
      req,
      z.object({
        commandId,
        tipo: z.enum(['receber', 'pagar']),
        descricao: texto,
        valorCentavos: positivo,
        vencimento: data.optional(),
        tutorId: z.number().int().positive().optional(),
        fornecedorId: id.optional()
      }),
      'erp.conta',
      (d) => {
        if (d.tutorId) tutorAtivo(db, d.tutorId);
        if (d.fornecedorId && !db.prepare('SELECT 1 FROM fornecedor WHERE id=?').get(d.fornecedorId))
          throw naoEncontrado('Fornecedor');
        const origem = uuid();
        return {
          id: criarConta(
            db,
            d.tipo,
            origem,
            d.descricao,
            d.valorCentavos,
            d.tutorId ?? null,
            d.fornecedorId ?? null,
            d.vencimento ?? null
          )
        };
      },
      true
    )
  );
  app.post('/api/erp/contas/:id/baixar', async (req) => {
    const { id } = validar(params, req.params);
    return write(req, z.object({ commandId, valorCentavos: positivo, forma }), 'erp.baixa.' + id, (d, u) => {
      const c = db.prepare('SELECT tipo,valor,cancelado_em,tutor_id FROM conta WHERE id=?').get(id) as
        | { tipo: string; valor: number; cancelado_em: string | null; tutor_id: number | null }
        | undefined;
      if (!c || c.cancelado_em) throw naoEncontrado('Conta ativa');
      if (c.tipo === 'pagar' && !db.prepare("SELECT 1 FROM usuario WHERE id=? AND perfil='admin'").get(u))
        throw new ErroHttp(403, 'Somente administrador pode pagar contas.');
      const r = db
        .prepare(
          'SELECT COALESCE((SELECT SUM(ABS(valor)) FROM financeiro_mov WHERE conta_id=?),0)+COALESCE((SELECT SUM(valor) FROM conta_abatimento WHERE conta_id=?),0) AS n'
        )
        .get(id, id) as { n: number };
      if (d.valorCentavos > c.valor - r.n) throw new ErroHttp(409, 'Valor excede saldo.');
      if (d.forma === 'dinheiro') {
        const caixa = exigirCaixa(db);
        if (c.tipo === 'pagar' && d.valorCentavos > saldoCaixa(db, caixa))
          throw new ErroHttp(409, 'Dinheiro insuficiente.');
      }
      movimentoFinanceiro(db, u, id, 'baixa', d.forma, d.valorCentavos * (c.tipo === 'pagar' ? -1 : 1), id);
      if (c.tipo === 'receber') pontos(db, c.tutor_id, 'baixa:' + d.commandId, d.valorCentavos, u);
      return { saldo: c.valor - r.n - d.valorCentavos };
    });
  });
  app.get('/api/erp/financeiro', async (req, rep) => {
    exigir(db, req, 'erp.gerenciar');
    return paginaLista(db, req, rep, 'SELECT * FROM financeiro_mov ORDER BY em DESC,id DESC', []);
  });
  app.post('/api/erp/despesas', async (req) =>
    write(
      req,
      z.object({ commandId, descricao: texto, valorCentavos: positivo, forma }),
      'erp.despesa',
      (d, u) => {
        if (d.forma === 'dinheiro' && d.valorCentavos > saldoCaixa(db, exigirCaixa(db)))
          throw new ErroHttp(409, 'Dinheiro insuficiente.');
        const id = uuid();
        movimentoFinanceiro(db, u, id, 'despesa', d.forma, -d.valorCentavos);
        db.prepare('UPDATE financeiro_mov SET descricao=? WHERE origem=?').run(d.descricao, id);
        auditar(db, u, 'despesa', 'financeiro', null, { id, descricao: d.descricao });
        return { id };
      },
      true
    )
  );
}

export function criarProduto(db: Db, d: z.infer<typeof dadosProduto>, u: number) {
  if (d.codigo && db.prepare('SELECT 1 FROM produto WHERE codigo=?').get(d.codigo))
    throw new ErroHttp(409, 'Código já cadastrado.');
  const id = uuid();
  db.prepare(
    'INSERT INTO produto(id,nome,codigo,unidade,preco_centavos,minimo,categoria,marca) VALUES(?,?,?,?,?,?,?,?)'
  ).run(id, d.nome, d.codigo || null, d.unidade, d.precoCentavos, d.minimo, d.categoria, d.marca);
  auditar(db, u, 'criar_produto', 'produto', null, { id });
  return { id };
}
