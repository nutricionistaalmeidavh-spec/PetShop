import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from './db.ts';
import { exigir, validar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';
import { gerarPdf } from './pdf.ts';
import { formatarCentavos, ROTULO_STATUS, type StatusAgendamento } from '@petshop/domain';
const date = z.string().datetime({ offset: true }),
  tz = 'America/Sao_Paulo';
const dia = (v: unknown) => new Date(String(v)).toLocaleDateString('pt-BR', { timeZone: tz });
const dataHora = (v: unknown) =>
  new Date(String(v)).toLocaleString('pt-BR', {
    timeZone: tz,
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
const money = (n: unknown) => formatarCentavos(Number(n ?? 0));
const col = (titulo: string, largura: number) => ({ titulo, largura });
export function rotasRelatorios(app: FastifyInstance, db: Db) {
  const loja = () =>
    String(
      (db.prepare('SELECT nome FROM loja WHERE id=1').get() as { nome: string } | undefined)?.nome ??
        'PetShop'
    );
  app.get('/api/relatorios/:tipo.pdf', async (req, rep) => {
    exigir(db, req);
    const { tipo } = validar(
      z.object({ tipo: z.enum(['financeiro', 'agenda', 'estoque', 'comissoes', 'vendas']) }),
      req.params
    );
    const u = exigir(db, req, tipo === 'agenda' ? 'agenda.ler' : 'gestao.ler');
    const d = validar(
      z.object({
        de: date,
        ate: date,
        profissionalId: z.coerce.number().int().positive().optional(),
        semProfissional: z.literal('1').optional()
      }),
      req.query
    );
    const de = new Date(d.de).toISOString(),
      ate = new Date(d.ate).toISOString();
    if (de >= ate || Date.parse(ate) - Date.parse(de) > 367 * 86400000)
      throw new ErroHttp(400, 'Informe um período de até 367 dias.');
    let titulo = '',
      colunas: { titulo: string; largura: number }[] = [],
      registros: unknown[][] = [],
      notas: string[] = [];
    const rows = (sql: string, ...args: (string | number | null)[]) => {
      const rs = db.prepare(sql + ' LIMIT 5001').all(...args) as Record<string, unknown>[];
      if (rs.length > 5000) throw new ErroHttp(400, 'Mais de 5.000 registros. Reduza o período.');
      return rs;
    };
    if (tipo === 'financeiro') {
      titulo = 'Movimentações financeiras';
      colunas = [col('Data e hora', 92), col('Tipo / descrição', 220), col('Forma', 74), col('Valor', 125)];
      const rs = rows(
        'SELECT em,tipo,descricao,forma,valor FROM financeiro_mov WHERE em>=? AND em<? ORDER BY em,id',
        de,
        ate
      );
      const en = rs
          .filter((r) => Number(r.valor) > 0 && !['sangria', 'suprimento'].includes(String(r.tipo)))
          .reduce((n, r) => n + Number(r.valor), 0),
        sa = rs
          .filter((r) => Number(r.valor) < 0 && !['sangria', 'suprimento'].includes(String(r.tipo)))
          .reduce((n, r) => n - Number(r.valor), 0);
      notas = [
        'Entradas: ' + money(en) + ' | Saídas: ' + money(sa) + ' | Fluxo líquido: ' + money(en - sa),
        'Sangria e suprimento constam na lista, mas não nos totais de resultado.'
      ];
      registros = rs.map((r) => [
        dataHora(r.em),
        String(r.tipo) + (r.descricao ? ' - ' + r.descricao : ''),
        r.forma,
        money(r.valor)
      ]);
    } else if (tipo === 'agenda') {
      titulo = 'Agenda de atendimentos';
      colunas = [
        col('Horário', 100),
        col('Pet / tutor', 125),
        col('Serviços / profissional', 172),
        col('Status', 114)
      ];
      const rs = rows(
        `SELECT a.inicio,a.fim,a.status,p.nome AS pet,t.nome AS tutor,u.nome AS profissional,COALESCE((SELECT GROUP_CONCAT(s2.nome,' + ') FROM agendamento_servico asi JOIN servico s2 ON s2.id=asi.servico_id WHERE asi.agendamento_id=a.id),s.nome) AS servico FROM agendamento a JOIN pet p ON p.id=a.pet_id JOIN tutor t ON t.id=p.tutor_id JOIN servico s ON s.id=a.servico_id LEFT JOIN usuario u ON u.id=a.profissional_id WHERE a.inicio<? AND a.fim>? AND (?!='banhista' OR a.profissional_id=?) AND (? IS NULL OR a.profissional_id=?) AND (?=0 OR a.profissional_id IS NULL) ORDER BY a.inicio,a.id`,
        ate,
        de,
        u.perfil,
        u.id,
        d.profissionalId ?? null,
        d.profissionalId ?? null,
        d.semProfissional ? 1 : 0
      );
      notas = [rs.length + ' atendimento(s) no intervalo.'];
      registros = rs.map((r) => [
        dataHora(r.inicio) + ' - ' + dataHora(r.fim),
        r.pet + ' / ' + r.tutor,
        r.servico + ' / ' + (r.profissional ?? 'Sem atribuição'),
        ROTULO_STATUS[r.status as StatusAgendamento] ?? r.status
      ]);
    } else if (tipo === 'estoque') {
      titulo = 'Estoque por lote e validade';
      colunas = [
        col('Produto', 155),
        col('Lote', 92),
        col('Validade', 90),
        col('Saldo', 84),
        col('Situação', 90)
      ];
      const rs = rows(
        'SELECT p.nome,p.unidade,l.codigo,l.validade,COALESCE(SUM(m.quantidade),0) AS saldo FROM lote l JOIN produto p ON p.id=l.produto_id LEFT JOIN estoque_mov m ON m.lote_id=l.id GROUP BY l.id ORDER BY p.nome,l.validade,l.codigo'
      );
      const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: tz });
      notas = ['Posição atual de estoque; não é uma reconstrução histórica.'];
      registros = rs.map((r) => [
        r.nome,
        r.codigo,
        r.validade ?? 'Sem validade',
        r.unidade === 'kg' ? (Number(r.saldo) / 1000).toLocaleString('pt-BR') + ' kg' : r.saldo + ' un',
        r.validade && String(r.validade) < hoje ? 'Vencido' : 'Disponível'
      ]);
    } else if (tipo === 'comissoes') {
      titulo = 'Comissões por profissional';
      colunas = [
        col('Data', 90),
        col('Profissional / pet', 165),
        col('Base', 80),
        col('Comissão', 90),
        col('Situação', 86)
      ];
      const rs = rows(
        'SELECT c.em,u.nome,p.nome AS pet,c.base_centavos,c.valor_centavos,c.pago_em FROM comissao c JOIN usuario u ON u.id=c.profissional_id JOIN atendimento at ON at.id=c.atendimento_id JOIN agendamento a ON a.id=at.agendamento_id JOIN pet p ON p.id=a.pet_id WHERE c.em>=? AND c.em<? ORDER BY c.em,c.id',
        de,
        ate
      );
      notas = [
        'Total gerado: ' +
          money(rs.reduce((n, r) => n + Number(r.valor_centavos), 0)) +
          ' | Pago: ' +
          money(rs.filter((r) => r.pago_em).reduce((n, r) => n + Number(r.valor_centavos), 0))
      ];
      registros = rs.map((r) => [
        dataHora(r.em),
        r.nome + ' / ' + r.pet,
        money(r.base_centavos),
        money(r.valor_centavos),
        r.pago_em ? 'Pago' : 'Pendente'
      ]);
    } else {
      titulo = 'Vendas e devoluções';
      colunas = [
        col('Data', 90),
        col('Tutor / venda', 180),
        col('Bruto', 80),
        col('Devolução', 80),
        col('Líquido', 81)
      ];
      const rs = rows(
        'SELECT v.id,v.em,t.nome,v.total,CASE WHEN v.estornado_em IS NOT NULL THEN v.total ELSE COALESCE((SELECT SUM(d.total) FROM devolucao d WHERE d.venda_id=v.id),0) END AS devolvido FROM venda v LEFT JOIN tutor t ON t.id=v.tutor_id WHERE v.em>=? AND v.em<? ORDER BY v.em,v.id',
        de,
        ate
      );
      notas = [
        'Total líquido: ' +
          money(rs.reduce((n, r) => n + Number(r.total) - Number(r.devolvido), 0)) +
          ' | Devoluções acumuladas da venda até a geração.'
      ];
      registros = rs.map((r) => [
        dataHora(r.em),
        (r.nome ?? 'Avulsa') + ' / ' + String(r.id).slice(0, 8),
        money(r.total),
        money(r.devolvido),
        money(Number(r.total) - Number(r.devolvido))
      ]);
    }
    const pdf = gerarPdf({
      loja: loja(),
      titulo,
      subtitulo:
        tipo === 'estoque'
          ? 'Posição em ' + dataHora(new Date().toISOString())
          : 'Período: ' + dia(de) + ' até ' + dia(new Date(Date.parse(ate) - 1).toISOString()),
      notas,
      colunas,
      registros
    });
    return rep
      .type('application/pdf')
      .header('Content-Disposition', 'attachment; filename="petshop-' + tipo + '.pdf"')
      .header('X-Content-Type-Options', 'nosniff')
      .send(pdf);
  });
  app.get('/api/relatorios/recibo/:id.pdf', async (req, rep) => {
    exigir(db, req, 'erp.vender');
    const { id } = validar(z.object({ id: z.string().min(1).max(80) }), req.params);
    const v = db
      .prepare(
        'SELECT v.*,t.nome AS tutor,p.nome AS pet,p.foto FROM venda v LEFT JOIN tutor t ON t.id=v.tutor_id LEFT JOIN atendimento at ON at.id=v.atendimento_id LEFT JOIN agendamento a ON a.id=at.agendamento_id LEFT JOIN pet p ON p.id=a.pet_id WHERE v.id=?'
      )
      .get(id);
    if (!v) throw naoEncontrado('Venda');
    const itens = db.prepare('SELECT descricao,total FROM venda_item WHERE venda_id=? ORDER BY id').all(id);
    const pagamentos = db
      .prepare("SELECT forma,valor FROM financeiro_mov WHERE origem=? AND tipo='venda'")
      .all(id);
    const devolvido = db
      .prepare('SELECT COALESCE(SUM(total),0) AS valor FROM devolucao WHERE venda_id=?')
      .get(id);
    const pdf = gerarPdf({
      loja: loja(),
      titulo: 'Comprovante não fiscal',
      subtitulo: 'Venda ' + id,
      foto: v.foto as Uint8Array | null,
      notas: [
        v.estornado_em
          ? 'VENDA ESTORNADA — sem validade como recebimento'
          : 'Venda registrada em ' + dataHora(v.em)
      ],
      colunas: [col('Campo / item', 275), col('Registro / valor', 236)],
      registros: [
        ['Tutor', v.tutor ?? 'Avulsa'],
        ['Pet', v.pet ?? 'Sem atendimento vinculado'],
        ...itens.map((i) => [i.descricao, money(i.total)]),
        ['Total original', money(v.total)],
        ...pagamentos.map((p) => ['Pagamento · ' + p.forma, money(p.valor)]),
        ['Total devolvido', money(devolvido?.valor)]
      ]
    });
    return rep
      .type('application/pdf')
      .header('Content-Disposition', 'attachment; filename="comprovante.pdf"')
      .send(pdf);
  });
  app.get('/api/relatorios/pet/:id.pdf', async (req, rep) => {
    exigir(db, req, 'tutores.ler');
    const { id } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    const p = db
      .prepare(
        'SELECT p.*,t.nome AS tutor,t.telefone FROM pet p JOIN tutor t ON t.id=p.tutor_id WHERE p.id=? AND p.arquivado_em IS NULL AND t.arquivado_em IS NULL'
      )
      .get(id);
    if (!p) throw naoEncontrado('Pet');
    const pdf = gerarPdf({
      loja: loja(),
      titulo: 'Ficha do pet #' + id,
      subtitulo: 'Cadastro e informações de atendimento',
      foto: p.foto as Uint8Array | null,
      colunas: [col('Campo', 145), col('Registro', 366)],
      registros: [
        ['Nome', p.nome],
        ['Tutor', p.tutor],
        ['Telefone', p.telefone],
        [
          'Espécie',
          ({ cao: 'Cão', gato: 'Gato', outro: 'Outro' } as Record<string, string>)[String(p.especie)]
        ],
        ['Raça', p.raca],
        ['Porte', p.porte],
        ['Peso', p.peso_gramas == null ? 'Não informado' : Number(p.peso_gramas) / 1000 + ' kg'],
        ['Nascimento', p.nascimento],
        ['Alergias', p.alergias],
        ['Temperamento', p.temperamento],
        ['Observações', p.observacoes],
        ...db
          .prepare(
            'SELECT nome,aplicacao,proxima FROM pet_vacina WHERE pet_id=? AND arquivada_em IS NULL ORDER BY aplicacao DESC,id DESC'
          )
          .all(id)
          .map((v) => [
            'Vacina · ' + v.nome,
            String(v.aplicacao) + ' / próxima: ' + (v.proxima ?? 'Não informada')
          ])
      ]
    });
    return rep
      .type('application/pdf')
      .header('Content-Disposition', 'attachment; filename="pet-' + id + '.pdf"')
      .send(pdf);
  });
  app.get('/api/relatorios/ordem/:id.pdf', async (req, rep) => {
    const u = exigir(db, req, 'agenda.ler'),
      { id } = validar(z.object({ id: z.coerce.number().int().positive() }), req.params);
    const a = db
      .prepare(
        `SELECT a.id,a.inicio,a.fim,a.status,a.preco_centavos,p.nome AS pet,p.foto AS foto,p.alergias,p.temperamento,t.nome AS tutor,u.nome AS profissional,at.id AS atendimentoId,at.check_in,at.check_out,at.checklist_entrada,at.checklist_saida,at.observacoes,COALESCE((SELECT GROUP_CONCAT(s2.nome,' + ') FROM agendamento_servico asi JOIN servico s2 ON s2.id=asi.servico_id WHERE asi.agendamento_id=a.id),s.nome) AS servico FROM agendamento a JOIN atendimento at ON at.agendamento_id=a.id JOIN pet p ON p.id=a.pet_id JOIN tutor t ON t.id=p.tutor_id JOIN servico s ON s.id=a.servico_id LEFT JOIN usuario u ON u.id=a.profissional_id WHERE a.id=? AND (?!='banhista' OR a.profissional_id=?)`
      )
      .get(id, u.perfil, u.id) as Record<string, unknown> | undefined;
    if (!a) throw naoEncontrado('Ordem de serviço');
    const anexos = db
      .prepare('SELECT tipo,signatario,em FROM atendimento_anexo WHERE atendimento_id=? ORDER BY em')
      .all(String(a.atendimentoId));
    const registros: unknown[][] = [
      ['Pet / tutor', a.pet + ' / ' + a.tutor],
      ['Serviços', a.servico],
      ['Profissional', a.profissional],
      ['Status', ROTULO_STATUS[a.status as StatusAgendamento]],
      ['Horário', dataHora(a.inicio) + ' - ' + dataHora(a.fim)],
      ['Valor nominal', money(a.preco_centavos)],
      ['Alergias / temperamento', [a.alergias, a.temperamento].filter(Boolean).join(' / ')],
      ['Entrada', a.check_in ? dataHora(a.check_in) : ''],
      ['Saída', a.check_out ? dataHora(a.check_out) : ''],
      ['Checklist de entrada', a.checklist_entrada],
      ['Checklist de saída', a.checklist_saida],
      ['Observações', a.observacoes],
      ...anexos.map((x) => ['Anexo ' + x.tipo, (x.signatario ?? '') + ' ' + dataHora(x.em)])
    ];
    const pdf = gerarPdf({
      loja: loja(),
      titulo: 'Ordem de serviço #' + id,
      subtitulo: 'Registro operacional',
      foto: a.foto as Uint8Array | null,
      notas: [
        'Fotos e assinatura originais permanecem na ordem de serviço do sistema; este documento lista seus registros.'
      ],
      colunas: [col('Campo', 145), col('Registro', 366)],
      registros
    });
    return rep
      .type('application/pdf')
      .header('Content-Disposition', 'attachment; filename="ordem-' + id + '.pdf"')
      .send(pdf);
  });
}
