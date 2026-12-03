import { randomUUID } from 'node:crypto';
import { xlsx, MIME_XLSX } from './xlsx.ts';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { tutorSchema, petSchema } from '@petshop/contracts';
import { type Db } from './db.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';
import { ErroHttp } from './erros.ts';
import { dadosProduto, criarProduto } from './erp.ts';
import { criarTutor, criarPet } from './rotas-cadastros.ts';
type Tipo = 'produtos' | 'tutores' | 'pets';
const schema = z.object({
  tipo: z.enum(['produtos', 'tutores', 'pets']),
  csv: z.string().min(1).max(600000)
});
const cabecalhos: Record<Tipo, string[]> = {
  produtos: ['nome', 'codigo', 'unidade', 'preco_centavos', 'minimo', 'categoria', 'marca'],
  tutores: ['nome', 'telefone', 'email', 'observacoes', 'cpf'],
  pets: [
    'nome',
    'tutor_telefone',
    'especie',
    'raca',
    'porte',
    'nascimento',
    'peso_gramas',
    'temperamento',
    'alergias',
    'observacoes'
  ]
};
const obrigatorios: Record<Tipo, string[]> = {
  produtos: ['nome', 'unidade', 'preco_centavos', 'minimo'],
  tutores: ['nome', 'telefone'],
  pets: ['nome', 'tutor_telefone', 'especie', 'porte']
};
function lerCSV(input: string) {
  const text = input.replace(/^\uFEFF/, '');
  const delimiter = (text.split(/\r?\n/, 1)[0] ?? '').includes(';') ? ';' : ',';
  const rows: { linha: number; cells: string[] }[] = [];
  let linha = 1,
    inicio = 1,
    cells: string[] = [],
    cell = '',
    quoted = false,
    closed = false;
  const push = () => {
    cells.push(cell);
    cell = '';
    closed = false;
  };
  const row = () => {
    push();
    if (cells.some((c) => c.trim() !== '')) rows.push({ linha: inicio, cells });
    cells = [];
    inicio = linha + 1;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else {
        cell += c;
        if (c === '\n') linha++;
      }
      continue;
    }
    if (c === delimiter) {
      push();
      continue;
    }
    if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row();
      linha++;
      continue;
    }
    if (c === '"' && !cell && !closed) {
      quoted = true;
      continue;
    }
    if (closed || c === '"') throw new ErroHttp(400, 'CSV inválido na linha ' + linha + '.');
    cell += c;
  }
  if (quoted) throw new ErroHttp(400, 'Aspas não fechadas na linha ' + inicio + '.');
  if (cells.length || cell || closed) row();
  if (rows.length < 2 || rows.length > 1001) throw new ErroHttp(400, 'Informe de 1 a 1000 linhas de dados.');
  return rows;
}
const inteiro = (s: string | undefined) => (s !== undefined && /^\d+$/.test(s.trim()) ? Number(s) : NaN);
type Linha = { linha: number; nome: string; tipo: Tipo; dados: unknown; chave: string };
function preparar(db: Db, tipo: Tipo, raw: string) {
  const rows = lerCSV(raw);
  const cabecalho = rows.shift();
  if (!cabecalho) throw new ErroHttp(400, 'Cabeçalho ausente.');
  const head = cabecalho.cells.map((x) => x.trim().toLowerCase());
  if (new Set(head).size !== head.length || obrigatorios[tipo].some((k) => !head.includes(k)))
    throw new ErroHttp(400, 'Cabeçalho inválido. Use o modelo de ' + tipo + '.');
  const erros: { linha: number; mensagem: string }[] = [],
    linhas: Linha[] = [],
    seen = new Set<string>();
  for (const row of rows) {
    try {
      if (row.cells.length !== head.length) throw Error('Número de colunas diferente do cabeçalho.');
      const r = Object.fromEntries(head.map((k, i) => [k, (row.cells[i] ?? '').trim()])),
        commandId = randomUUID();
      let dados: unknown,
        nome = '',
        chave = '';
      if (tipo === 'produtos') {
        const d = dadosProduto.parse({
          commandId,
          nome: r.nome,
          codigo: r.codigo,
          unidade: r.unidade,
          precoCentavos: inteiro(r.preco_centavos),
          minimo: inteiro(r.minimo),
          categoria: r.categoria ?? '',
          marca: r.marca ?? ''
        });
        nome = d.nome;
        chave = d.codigo ? 'codigo:' + d.codigo : 'nome:' + nome.toLowerCase() + ':' + d.unidade;
        const existe = d.codigo
          ? db.prepare('SELECT 1 FROM produto WHERE codigo=?').get(d.codigo)
          : db
              .prepare('SELECT 1 FROM produto WHERE nome=? COLLATE NOCASE AND unidade=?')
              .get(nome, d.unidade);
        if (existe) throw Error('Produto já cadastrado.');
        dados = d;
      } else if (tipo === 'tutores') {
        const d = tutorSchema.parse({
          commandId,
          nome: r.nome,
          telefone: r.telefone,
          email: r.email ?? null,
          cpf: r.cpf ?? null,
          observacoes: r.observacoes ?? null,
          consentimentoWhatsapp: false
        });
        nome = d.nome;
        chave = d.nome.toLowerCase() + ':' + d.telefone;
        if (
          db.prepare('SELECT 1 FROM tutor WHERE nome=? COLLATE NOCASE AND telefone=?').get(nome, d.telefone)
        )
          throw Error('Tutor já cadastrado.');
        dados = d;
      } else {
        const tel = (r.tutor_telefone ?? '').replace(/\D/g, '');
        const tutores = db
          .prepare('SELECT id FROM tutor WHERE telefone=? AND arquivado_em IS NULL')
          .all(tel) as { id: number }[];
        const [tutor] = tutores;
        if (!tutor || tutores.length !== 1)
          throw Error('Telefone do tutor precisa identificar exatamente um tutor ativo.');
        const d = petSchema.parse({
          commandId,
          tutorId: tutor.id,
          nome: r.nome,
          especie: r.especie,
          raca: r.raca ?? null,
          porte: r.porte,
          nascimento: r.nascimento || null,
          pesoGramas: r.peso_gramas ? inteiro(r.peso_gramas) : null,
          temperamento: r.temperamento ?? null,
          alergias: r.alergias ?? null,
          observacoes: r.observacoes ?? null
        });
        nome = d.nome;
        chave = d.tutorId + ':' + nome.toLowerCase() + ':' + d.especie;
        if (
          db
            .prepare('SELECT 1 FROM pet WHERE tutor_id=? AND nome=? COLLATE NOCASE AND especie=?')
            .get(d.tutorId, nome, d.especie)
        )
          throw Error('Pet já cadastrado.');
        dados = d;
      }
      if (seen.has(chave)) throw Error('Registro duplicado no arquivo.');
      seen.add(chave);
      linhas.push({ linha: row.linha, nome, tipo, dados, chave });
    } catch (e) {
      erros.push({
        linha: row.linha,
        mensagem:
          e instanceof z.ZodError
            ? e.issues.map((i) => i.path.join('.') + ': ' + i.message).join('; ')
            : e instanceof Error
              ? e.message
              : 'Linha inválida.'
      });
    }
  }
  return { linhas, erros, total: rows.length };
}
export function rotasImportacao(app: FastifyInstance, db: Db) {
  app.get('/api/gestao/importar/modelo/:tipo', async (req, rep) => {
    exigir(db, req, 'erp.gerenciar');
    const { tipo } = validar(z.object({ tipo: schema.shape.tipo }), req.params);
    const { formato } = validar(z.object({ formato: z.enum(['csv', 'xlsx']).default('csv') }), req.query);
    return formato === 'xlsx'
      ? rep
          .type(MIME_XLSX)
          .header('Content-Disposition', 'attachment; filename="modelo-' + tipo + '.xlsx"')
          .send(await xlsx([], cabecalhos[tipo]))
      : rep
          .type('text/csv; charset=utf-8')
          .header('Content-Disposition', 'attachment; filename="modelo-' + tipo + '.csv"')
          .send('\uFEFF' + cabecalhos[tipo].join(';') + '\r\n');
  });
  app.post('/api/gestao/importar/previa', async (req) => {
    exigir(db, req, 'erp.gerenciar');
    const d = validar(schema, req.body),
      p = preparar(db, d.tipo, d.csv);
    return {
      total: p.total,
      validos: p.linhas.length,
      erros: p.erros,
      previa: p.linhas.slice(0, 20).map((l) => ({ linha: l.linha, nome: l.nome }))
    };
  });
  app.post('/api/gestao/importar', async (req) => {
    const u = exigir(db, req, 'erp.gerenciar'),
      d = validar(schema.extend({ commandId: z.string().uuid() }), req.body);
    return idempotente(
      db,
      d.commandId,
      'importacao.' + d.tipo,
      () => {
        const p = preparar(db, d.tipo, d.csv);
        if (p.erros.length) throw new ErroHttp(409, 'Corrija os erros da prévia antes de importar.');
        for (const l of p.linhas) {
          if (l.tipo === 'produtos') criarProduto(db, l.dados as z.infer<typeof dadosProduto>, u.id);
          else if (l.tipo === 'tutores') criarTutor(db, l.dados as z.infer<typeof tutorSchema>, u.id);
          else criarPet(db, l.dados as z.infer<typeof petSchema>, u.id);
        }
        auditar(db, u.id, 'importar_' + d.tipo, 'sistema', null, { quantidade: p.linhas.length });
        return { importados: p.linhas.length };
      },
      { autor: u.id, dados: d }
    );
  });
}
