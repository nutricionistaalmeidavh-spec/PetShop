import { randomUUID } from 'node:crypto';
import { pontos } from './gestao.ts';
import { conferirDinheiro, pontosEstorno } from './devolucoes.ts';
import { movimentoFinanceiro } from './erp.ts';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { agora, type Db } from './db.ts';
import { exigir, idempotente, validar, auditar } from './contexto.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';

const idSchema = z.object({ id: z.coerce.number().int().positive() });
const tipoAnexo = z.enum(['antes', 'depois', 'assinatura']);
const schemaAnexo = z.object({
  commandId: z.string().uuid(),
  tipo: tipoAnexo,
  mime: z.enum(['image/png', 'image/jpeg']),
  base64: z
    .string()
    .min(16)
    .max(920000)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  signatario: z.string().trim().min(1).max(120).optional()
});
export function rotasOperacao(app: FastifyInstance, db: Db) {
  const atendimento = (id: number, u: { id: number; perfil: string }) => {
    const at = db
      .prepare(
        'SELECT t.id,a.status,a.profissional_id FROM atendimento t JOIN agendamento a ON a.id=t.agendamento_id WHERE a.id=?'
      )
      .get(id) as { id: string; status: string; profissional_id: number | null } | undefined;
    if (!at) throw naoEncontrado('Atendimento');
    if (u.perfil === 'banhista' && at.profissional_id !== u.id)
      throw new ErroHttp(403, 'Atendimento não atribuído.');
    return at;
  };
  app.get('/api/agenda/:id/anexos', async (req) => {
    const u = exigir(db, req, 'agenda.ler');
    const { id } = validar(idSchema, req.params);
    const at = atendimento(id, u);
    return db
      .prepare(
        'SELECT id,tipo,mime,signatario,em FROM atendimento_anexo WHERE atendimento_id=? ORDER BY em,id'
      )
      .all(at.id);
  });
  app.get('/api/agenda/:id/anexos/:anexo', async (req, rep) => {
    const u = exigir(db, req, 'agenda.ler');
    const { id, anexo } = validar(idSchema.extend({ anexo: z.string().uuid() }), req.params);
    const at = atendimento(id, u);
    const row = db
      .prepare('SELECT mime,dados FROM atendimento_anexo WHERE id=? AND atendimento_id=?')
      .get(anexo, at.id) as { mime: string; dados: Uint8Array } | undefined;
    if (!row) throw naoEncontrado('Anexo');
    return rep
      .type(row.mime)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-store')
      .send(Buffer.from(row.dados));
  });
  app.post('/api/agenda/:id/anexos', async (req) => {
    const u = exigir(db, req, 'agenda.status');
    const { id } = validar(idSchema, req.params);
    const d = validar(schemaAnexo, req.body);
    return idempotente(
      db,
      d.commandId,
      'anexo.' + id,
      () => {
        const at = atendimento(id, u);
        if (['entregue', 'cancelado'].includes(at.status)) throw new ErroHttp(409, 'Atendimento encerrado.');
        if (d.tipo === 'assinatura' && (!d.signatario || u.perfil === 'banhista'))
          throw new ErroHttp(403, 'A recepção deve registrar a assinatura identificada do tutor.');
        const dados = Buffer.from(d.base64, 'base64');
        const png = dados.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        const jpeg =
          dados[0] === 255 &&
          dados[1] === 216 &&
          dados[dados.length - 2] === 255 &&
          dados[dados.length - 1] === 217;
        if (
          dados.length > 690000 ||
          dados.toString('base64') !== d.base64 ||
          !(d.mime === 'image/png' ? png : jpeg)
        )
          throw new ErroHttp(400, 'Imagem inválida ou grande demais.');
        const n = (
          db
            .prepare('SELECT COUNT(*) AS n FROM atendimento_anexo WHERE atendimento_id=? AND tipo=?')
            .get(at.id, d.tipo) as { n: number }
        ).n;
        if (n >= (d.tipo === 'assinatura' ? 1 : 5))
          throw new ErroHttp(409, 'Limite de anexos deste tipo atingido.');
        const anexo = randomUUID();
        db.prepare(
          'INSERT INTO atendimento_anexo(id,atendimento_id,tipo,mime,dados,signatario,usuario_id,em) VALUES(?,?,?,?,?,?,?,?)'
        ).run(anexo, at.id, d.tipo, d.mime, dados, d.signatario ?? null, u.id, agora());
        auditar(db, u.id, 'anexar_' + d.tipo, 'agendamento', id, { anexo });
        return { id: anexo };
      },
      { autor: u.id, dados: d }
    );
  });
  app.get('/api/pacotes', async (req) => {
    exigir(db, req, 'agenda.escrever');
    const { petId } = validar(z.object({ petId: z.coerce.number().int().positive() }), req.query);
    return db
      .prepare(
        `SELECT p.id,p.servico_id AS servicoId,s.nome AS servico,p.preco_centavos AS precoCentavos,p.forma,p.expira_em AS expiraEm,
  CASE WHEN p.expira_em<=? THEN 0 ELSE COALESCE(SUM(m.quantidade),0)-COALESCE((SELECT SUM(r.quantidade) FROM pacote_reembolso r WHERE r.pacote_id=p.id),0) END AS saldo,COALESCE(SUM(m.quantidade),0)-COALESCE((SELECT SUM(r.quantidade) FROM pacote_reembolso r WHERE r.pacote_id=p.id),0) AS saldoHistorico,
  COALESCE((SELECT SUM(r.valor) FROM pacote_reembolso r WHERE r.pacote_id=p.id),0) AS reembolsadoCentavos,COALESCE((SELECT SUM(r.quantidade) FROM pacote_reembolso r WHERE r.pacote_id=p.id),0) AS quantidadeReembolsada,(SELECT SUM(quantidade) FROM pacote_movimento WHERE pacote_id=p.id AND tipo='credito') AS quantidadeOriginal
  FROM pacote p JOIN servico s ON s.id=p.servico_id LEFT JOIN pacote_movimento m ON m.pacote_id=p.id WHERE p.pet_id=? GROUP BY p.id ORDER BY p.criado_em DESC`
      )
      .all(agora(), petId);
  });
  app.post('/api/pacotes', async (req) => {
    const u = exigir(db, req, 'agenda.escrever');
    const d = validar(
      z.object({
        commandId: z.string().uuid(),
        petId: z.number().int().positive(),
        servicoId: z.number().int().positive(),
        quantidade: z.number().int().min(1).max(100),
        precoCentavos: z.number().int().positive().max(10000000),
        validadeDias: z.number().int().min(1).max(730),
        forma: z.enum(['pix', 'dinheiro', 'cartao'])
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'pacote.vender',
      () => {
        if (
          !db
            .prepare(
              'SELECT 1 FROM pet p JOIN tutor t ON t.id=p.tutor_id WHERE p.id=? AND p.arquivado_em IS NULL AND t.arquivado_em IS NULL'
            )
            .get(d.petId)
        )
          throw naoEncontrado('Pet');
        if (
          !db
            .prepare(
              "SELECT 1 FROM servico WHERE id=? AND ativo=1 AND categoria IN ('banho','tosa','banho_tosa','hidratacao')"
            )
            .get(d.servicoId)
        )
          throw naoEncontrado('Serviço');
        const id = randomUUID(),
          em = agora(),
          expiraEm = new Date(Date.now() + d.validadeDias * 86400000).toISOString();
        db.prepare(
          'INSERT INTO pacote(id,pet_id,servico_id,preco_centavos,forma,expira_em,criado_em,usuario_id) VALUES(?,?,?,?,?,?,?,?)'
        ).run(id, d.petId, d.servicoId, d.precoCentavos, d.forma, expiraEm, em, u.id);
        db.prepare(
          "INSERT INTO pacote_movimento(id,pacote_id,tipo,quantidade,atendimento_id,usuario_id,em) VALUES(?,?,'credito',?,NULL,?,?)"
        ).run(randomUUID(), id, d.quantidade, u.id, em);
        movimentoFinanceiro(db, u.id, 'pacote:' + id, 'pacote', d.forma, d.precoCentavos);
        const tutor = db.prepare('SELECT tutor_id FROM pet WHERE id=?').get(d.petId) as { tutor_id: number };
        pontos(db, tutor.tutor_id, 'pacote:' + id, d.precoCentavos, u.id);
        auditar(db, u.id, 'pacote_vendido', 'pet', d.petId, { pacoteId: id });
        return { id, expiraEm, saldo: d.quantidade };
      },
      { autor: u.id, dados: d }
    );
  });
  app.post('/api/pacotes/:id/reembolso', async (req) => {
    const u = exigir(db, req, 'erp.gerenciar'),
      { id } = validar(z.object({ id: z.string().uuid() }), req.params);
    const d = validar(
      z.object({
        commandId: z.string().uuid(),
        quantidade: z.number().int().min(1).max(100),
        motivo: z.string().trim().min(3).max(160)
      }),
      req.body
    );
    return idempotente(
      db,
      d.commandId,
      'pacote.reembolso.' + id,
      () => {
        const p = db
          .prepare(
            `SELECT p.*, (SELECT SUM(quantidade) FROM pacote_movimento WHERE pacote_id=p.id AND tipo='credito') AS original, (SELECT SUM(quantidade) FROM pacote_movimento WHERE pacote_id=p.id) AS saldo,COALESCE((SELECT SUM(quantidade) FROM pacote_reembolso WHERE pacote_id=p.id),0) AS devolvidas,COALESCE((SELECT SUM(valor) FROM pacote_reembolso WHERE pacote_id=p.id),0) AS valorDevolvido FROM pacote p WHERE p.id=?`
          )
          .get(id) as
          | {
              pet_id: number;
              preco_centavos: number;
              forma: 'pix' | 'dinheiro' | 'cartao';
              original: number;
              saldo: number;
              devolvidas: number;
              valorDevolvido: number;
            }
          | undefined;
        if (!p) throw naoEncontrado('Pacote');
        if (d.quantidade > p.saldo - p.devolvidas)
          throw new ErroHttp(409, 'Quantidade supera as sessões não utilizadas.');
        const valor =
          Math.round((p.preco_centavos * (p.devolvidas + d.quantidade)) / p.original) - p.valorDevolvido;
        const recebido = (
          db
            .prepare(
              "SELECT COALESCE(SUM(valor),0) AS n FROM financeiro_mov WHERE origem=? AND tipo='pacote' AND forma=? AND valor>0"
            )
            .get('pacote:' + id, p.forma) as { n: number }
        ).n;
        if (valor + p.valorDevolvido > recebido)
          throw new ErroHttp(409, 'Recebimento original insuficiente.');
        if (p.forma === 'dinheiro') conferirDinheiro(db, valor);
        const novo = randomUUID();
        db.prepare(
          'INSERT INTO pacote_reembolso(id,pacote_id,quantidade,valor,motivo,usuario_id,em) VALUES(?,?,?,?,?,?,?)'
        ).run(novo, id, d.quantidade, valor, d.motivo, u.id, agora());
        movimentoFinanceiro(db, u.id, 'pacote-reembolso:' + novo, 'estorno', p.forma, -valor);
        pontosEstorno(db, 'pacote:' + id, p.valorDevolvido + valor, p.preco_centavos, novo, u.id);
        auditar(db, u.id, 'pacote_reembolso', 'pet', p.pet_id, {
          pacoteId: id,
          id: novo,
          quantidade: d.quantidade,
          valor,
          motivo: d.motivo
        });
        return { id: novo, valorCentavos: valor, saldo: p.saldo - p.devolvidas - d.quantidade };
      },
      { autor: u.id, dados: d }
    );
  });
}
export function consumirPacote(
  db: Db,
  pacoteId: string | undefined,
  agendamentoId: number,
  atendimentoId: string,
  usuarioId: number
) {
  if (!pacoteId) throw new ErroHttp(400, 'Selecione um pacote.');
  const row = db
    .prepare(
      `SELECT p.id FROM pacote p JOIN agendamento a ON a.pet_id=p.pet_id JOIN agendamento_servico asi ON asi.agendamento_id=a.id AND asi.servico_id=p.servico_id
 WHERE p.id=? AND a.id=? AND p.expira_em>? AND (SELECT COUNT(*) FROM agendamento_servico WHERE agendamento_id=a.id)=1
 AND (SELECT COALESCE(SUM(quantidade),0) FROM pacote_movimento WHERE pacote_id=p.id)-COALESCE((SELECT SUM(quantidade) FROM pacote_reembolso WHERE pacote_id=p.id),0)>0`
    )
    .get(pacoteId, agendamentoId, agora());
  if (!row)
    throw new ErroHttp(
      409,
      'Pacote expirado, incompatível ou sem saldo. O pacote cobre somente o serviço contratado.'
    );
  db.prepare(
    "INSERT INTO pacote_movimento(id,pacote_id,tipo,quantidade,atendimento_id,usuario_id,em) VALUES(?,?,'uso',-1,?,?,?)"
  ).run(randomUUID(), pacoteId, atendimentoId, usuarioId, agora());
}
