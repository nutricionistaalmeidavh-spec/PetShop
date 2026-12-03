import { paginaLista } from './paginacao.ts';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { paginacaoSchema, petSchema, servicoSchema, tutorSchema } from '@petshop/contracts';
import { agora, type Db } from './db.ts';
import { ErroHttp, naoEncontrado } from './erros.ts';
import { auditar, exigir, idempotente, validar } from './contexto.ts';

const idParam = z.object({ id: z.coerce.number().int().positive() });

/** Escapa curingas do LIKE para a busca do usuário ser literal. */
const like = (t: string) => `%${t.replace(/[\\%_]/g, (c) => '\\' + c)}%`;

export function rotasCadastros(app: FastifyInstance, db: Db) {
  // ---------- Tutores ----------
  app.get('/api/tutores', async (req) => {
    exigir(db, req, 'tutores.ler');
    const { busca, pagina, porPagina } = validar(paginacaoSchema, req.query);
    const digitos = busca.replace(/\D/g, '');
    const filtro = busca
      ? `AND (t.nome LIKE ? ESCAPE '\\' ${digitos ? 'OR t.telefone LIKE ? OR t.cpf=?' : ''}
          OR EXISTS (SELECT 1 FROM pet p WHERE p.tutor_id = t.id AND p.nome LIKE ? ESCAPE '\\'))`
      : '';
    const params: string[] = busca
      ? [like(busca), ...(digitos ? [`%${digitos}%`, digitos] : []), like(busca)]
      : [];
    const total = (
      db
        .prepare(`SELECT COUNT(*) AS n FROM tutor t WHERE t.arquivado_em IS NULL ${filtro}`)
        .get(...params) as { n: number }
    ).n;
    const itens = db
      .prepare(
        `SELECT t.id, t.nome, t.telefone, t.email,
           (SELECT GROUP_CONCAT(p.nome, ', ') FROM pet p WHERE p.tutor_id = t.id AND p.arquivado_em IS NULL) AS pets
         FROM tutor t WHERE t.arquivado_em IS NULL ${filtro}
         ORDER BY t.nome COLLATE NOCASE,t.id LIMIT ? OFFSET ?`
      )
      .all(...params, porPagina, (pagina - 1) * porPagina);
    return { itens, total, pagina, porPagina };
  });

  app.get('/api/tutores/:id', async (req) => {
    exigir(db, req, 'tutores.ler');
    const { id } = validar(idParam, req.params);
    const tutor = db
      .prepare(
        `SELECT id, nome, telefone, email, cpf, observacoes, consentimento_whatsapp_em AS consentimentoWhatsappEm
         FROM tutor WHERE id = ? AND arquivado_em IS NULL`
      )
      .get(id);
    if (!tutor) throw naoEncontrado('Tutor');
    const pets = db
      .prepare(
        `SELECT id, nome, especie, raca, porte, nascimento, peso_gramas AS pesoGramas, temperamento, alergias, observacoes, (foto IS NOT NULL) AS temFoto
         FROM pet WHERE tutor_id = ? AND arquivado_em IS NULL ORDER BY nome`
      )
      .all(id);
    return { ...tutor, pets };
  });

  app.post('/api/tutores', async (req) => {
    const u = exigir(db, req, 'tutores.escrever');
    const d = validar(tutorSchema, req.body);
    return idempotente(
      db,
      d.commandId,
      'tutores.criar',
      () => {
        return criarTutor(db, d, u.id);
      },
      { autor: u.id, dados: d }
    );
  });

  // ---------- Pets ----------
  app.get('/api/pets', async (req, rep) => {
    exigir(db, req, 'tutores.ler');
    const { busca } = validar(paginacaoSchema, req.query);
    return paginaLista(
      db,
      req,
      rep,
      `SELECT p.id, p.nome, p.porte, p.especie, p.raca, p.alergias, p.temperamento, (p.foto IS NOT NULL) AS temFoto, t.nome AS tutor, t.id AS tutorId
         FROM pet p JOIN tutor t ON t.id = p.tutor_id
         WHERE p.arquivado_em IS NULL AND t.arquivado_em IS NULL AND (p.nome LIKE ? ESCAPE '\\' OR t.nome LIKE ? ESCAPE '\\' OR (?<>'' AND t.telefone LIKE ? ESCAPE '\\') OR t.cpf=?)
         ORDER BY p.nome COLLATE NOCASE,p.id`,
      [
        like(busca),
        like(busca),
        busca.replace(/\D/g, ''),
        like(busca.replace(/\D/g, '')),
        busca.replace(/\D/g, '') || null
      ]
    );
  });

  app.post('/api/pets', async (req) => {
    const u = exigir(db, req, 'tutores.escrever');
    const d = validar(petSchema, req.body);
    return idempotente(
      db,
      d.commandId,
      'pets.criar',
      () => {
        return criarPet(db, d, u.id);
      },
      { autor: u.id, dados: d }
    );
  });

  const arquivarSchema = z.object({ commandId: z.string().uuid() });
  app.post('/api/tutores/:id/editar', async (req) => {
    const u = exigir(db, req, 'tutores.escrever');
    const { id } = validar(idParam, req.params);
    const d = validar(tutorSchema, req.body);
    return idempotente(
      db,
      d.commandId,
      'tutores.editar.' + id,
      () => {
        const atual = db
          .prepare('SELECT consentimento_whatsapp_em,cpf FROM tutor WHERE id=? AND arquivado_em IS NULL')
          .get(id) as { consentimento_whatsapp_em: string | null; cpf: string | null } | undefined;
        if (!atual) throw naoEncontrado('Tutor');
        db.prepare(
          'UPDATE tutor SET nome=?,telefone=?,email=?,observacoes=?,consentimento_whatsapp_em=?,cpf=? WHERE id=?'
        ).run(
          d.nome,
          d.telefone,
          d.email,
          d.observacoes,
          d.consentimentoWhatsapp ? (atual.consentimento_whatsapp_em ?? agora()) : null,
          d.cpf === undefined ? atual.cpf : d.cpf,
          id
        );
        auditar(db, u.id, 'editar', 'tutor', id);
        return { id };
      },
      { autor: u.id, dados: d }
    );
  });
  app.post('/api/pets/:id/editar', async (req) => {
    const u = exigir(db, req, 'tutores.escrever');
    const { id } = validar(idParam, req.params);
    const d = validar(petSchema, req.body);
    return idempotente(
      db,
      d.commandId,
      'pets.editar.' + id,
      () => {
        if (
          !db
            .prepare('SELECT 1 FROM pet WHERE id=? AND tutor_id=? AND arquivado_em IS NULL')
            .get(id, d.tutorId)
        )
          throw naoEncontrado('Pet');
        db.prepare(
          'UPDATE pet SET nome=?,especie=?,raca=?,porte=?,nascimento=?,peso_gramas=?,temperamento=?,alergias=?,observacoes=? WHERE id=?'
        ).run(
          d.nome,
          d.especie,
          d.raca,
          d.porte,
          d.nascimento ?? null,
          d.pesoGramas ?? null,
          d.temperamento,
          d.alergias,
          d.observacoes,
          id
        );
        auditar(db, u.id, 'editar', 'pet', id);
        return { id };
      },
      { autor: u.id, dados: d }
    );
  });
  for (const entidade of ['tutor', 'pet'] as const) {
    app.post('/api/' + (entidade === 'tutor' ? 'tutores' : 'pets') + '/:id/arquivar', async (req) => {
      const u = exigir(db, req, 'tutores.escrever');
      const { id } = validar(idParam, req.params);
      const d = validar(arquivarSchema, req.body);
      return idempotente(
        db,
        d.commandId,
        entidade + '.arquivar.' + id,
        () => {
          if (!db.prepare('SELECT 1 FROM ' + entidade + ' WHERE id=? AND arquivado_em IS NULL').get(id))
            throw naoEncontrado(entidade);
          const filtro = entidade === 'tutor' ? 'p.tutor_id' : 'p.id';
          if (
            db
              .prepare(
                'SELECT 1 FROM agendamento a JOIN pet p ON p.id=a.pet_id WHERE ' +
                  filtro +
                  "=? AND a.status NOT IN ('entregue','faltou','cancelado')"
              )
              .get(id)
          )
            throw new ErroHttp(409, 'Finalize ou cancele os atendimentos abertos antes de arquivar.');
          const em = agora();
          if (entidade === 'tutor')
            db.prepare('UPDATE pet SET arquivado_em=? WHERE tutor_id=? AND arquivado_em IS NULL').run(em, id);
          db.prepare('UPDATE ' + entidade + ' SET arquivado_em=? WHERE id=?').run(em, id);
          auditar(db, u.id, 'arquivar', entidade, id);
          return { id };
        },
        { autor: u.id, dados: d }
      );
    });
  }

  // ---------- Serviços ----------
  app.get('/api/servicos', async (req) => {
    exigir(db, req, 'agenda.ler');
    const rows = db
      .prepare('SELECT id, nome, categoria, tabela FROM servico WHERE ativo = 1 ORDER BY nome')
      .all() as {
      tabela: string;
    }[];
    return rows.map((r) => ({ ...r, tabela: JSON.parse(r.tabela) }));
  });

  app.post('/api/servicos', async (req) => {
    const u = exigir(db, req, 'servicos.gerenciar');
    const d = validar(servicoSchema, req.body);
    return idempotente(
      db,
      d.commandId,
      'servicos.criar',
      () => {
        const existe = db
          .prepare('SELECT 1 FROM servico WHERE nome = ? COLLATE NOCASE AND ativo = 1')
          .get(d.nome);
        if (existe) throw new ErroHttp(409, 'Já existe um serviço com este nome.');
        const r = db
          .prepare('INSERT INTO servico (nome, categoria, tabela, criado_em) VALUES (?, ?, ?, ?)')
          .run(d.nome, d.categoria, JSON.stringify(d.tabela), agora());
        const id = Number(r.lastInsertRowid);
        auditar(db, u.id, 'criar', 'servico', id);
        return { id };
      },
      { autor: u.id, dados: d }
    );
  });
}

export function criarTutor(db: Db, d: z.infer<typeof tutorSchema>, autor: number) {
  const r = db
    .prepare(
      `INSERT INTO tutor (nome, telefone, email, observacoes, consentimento_whatsapp_em, criado_em,cpf)
           VALUES (?, ?, ?, ?, ?, ?,?)`
    )
    .run(
      d.nome,
      d.telefone,
      d.email,
      d.observacoes,
      d.consentimentoWhatsapp ? agora() : null,
      agora(),
      d.cpf ?? null
    );
  const id = Number(r.lastInsertRowid);
  auditar(db, autor, 'criar', 'tutor', id);
  return { id };
}

export function criarPet(db: Db, d: z.infer<typeof petSchema>, autor: number) {
  const tutor = db.prepare('SELECT 1 FROM tutor WHERE id = ? AND arquivado_em IS NULL').get(d.tutorId);
  if (!tutor) throw naoEncontrado('Tutor');
  const r = db
    .prepare(
      `INSERT INTO pet (tutor_id, nome, especie, raca, porte, nascimento, peso_gramas, temperamento, alergias, observacoes, criado_em)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.tutorId,
      d.nome,
      d.especie,
      d.raca,
      d.porte,
      d.nascimento ?? null,
      d.pesoGramas ?? null,
      d.temperamento,
      d.alergias,
      d.observacoes,
      agora()
    );
  const id = Number(r.lastInsertRowid);
  auditar(db, autor, 'criar', 'pet', id);
  return { id };
}
