import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { temPermissao } from '@petshop/domain';
import type { Db } from './db.ts';
import { exigir, validar } from './contexto.ts';

const literal = (s: string) => '%' + s.replace(/[\\%_]/g, '\\$&') + '%';

export function rotasBuscaGlobal(app: FastifyInstance, db: Db) {
  app.get('/api/busca-global', async (req) => {
    const u = exigir(db, req);
    const { q, limite } = validar(
      z.object({
        q: z.string().trim().max(100).default(''),
        limite: z.coerce.number().int().min(8).max(100).default(8)
      }),
      req.query
    );
    const busca = literal(q);
    const digitos = q.replace(/\D/g, '');
    const numerico = /^[\d\s()+.-]+$/.test(q) && digitos.length >= 3;
    const telefone = numerico ? literal(digitos) : '';
    const podeTutor = temPermissao(u.perfil, 'tutores.ler');
    const podeAgenda = temPermissao(u.perfil, 'agenda.ler');
    const podeVenda = temPermissao(u.perfil, 'erp.vender');
    const pets = podeTutor
      ? db
          .prepare(
            `SELECT 'pet' AS tipo,CAST(p.id AS TEXT) AS id,p.nome,p.especie,p.raca,p.porte,
      (p.foto IS NOT NULL) AS temFoto,t.id AS tutorId,t.nome AS tutor,t.telefone,
      (SELECT MAX(a.inicio) FROM agendamento a WHERE a.pet_id=p.id AND a.status='entregue') AS ultimo
      FROM pet p JOIN tutor t ON t.id=p.tutor_id WHERE p.arquivado_em IS NULL AND t.arquivado_em IS NULL
      AND ((?='' AND ultimo IS NOT NULL) OR (?<>'' AND (p.nome LIKE ? ESCAPE '\\' OR t.nome LIKE ? ESCAPE '\\' OR (?<>'' AND t.telefone LIKE ? ESCAPE '\\') OR t.cpf=?)))
      ORDER BY CASE WHEN ?='' THEN ultimo END DESC,p.nome COLLATE NOCASE,p.id LIMIT ?`
          )
          .all(q, q, busca, busca, telefone, telefone, digitos || null, q, limite)
      : [];
    const tutores = podeTutor
      ? db
          .prepare(
            `SELECT 'tutor' AS tipo,CAST(t.id AS TEXT) AS id,t.nome,t.telefone,
      (SELECT MAX(a.inicio) FROM agendamento a JOIN pet p ON p.id=a.pet_id WHERE p.tutor_id=t.id AND a.status='entregue') AS ultimo
      FROM tutor t WHERE t.arquivado_em IS NULL AND ((?='' AND ultimo IS NOT NULL) OR (?<>'' AND (t.nome LIKE ? ESCAPE '\\' OR (?<>'' AND t.telefone LIKE ? ESCAPE '\\') OR t.cpf=?)))
      ORDER BY CASE WHEN ?='' THEN ultimo END DESC,t.nome COLLATE NOCASE,t.id LIMIT ?`
          )
          .all(q, q, busca, telefone, telefone, digitos || null, q, limite)
      : [];
    const produtos =
      q && podeVenda
        ? db
            .prepare(
              `SELECT 'produto' AS tipo,p.id,p.nome,p.codigo,p.unidade,(p.foto IS NOT NULL) AS temFoto
      FROM produto p WHERE p.ativo=1 AND (p.codigo=? OR p.nome LIKE ? ESCAPE '\\')
      ORDER BY CASE WHEN p.codigo=? THEN 0 ELSE 1 END,p.nome COLLATE NOCASE,p.id LIMIT ?`
            )
            .all(q, busca, q, limite)
        : [];
    const agendamentos =
      q && podeAgenda
        ? db
            .prepare(
              `SELECT 'agendamento' AS tipo,CAST(a.id AS TEXT) AS id,p.id AS petId,p.nome,p.especie,p.raca,p.porte,(p.foto IS NOT NULL) AS temFoto,t.nome AS tutor,t.telefone,a.inicio,a.status
      FROM agendamento a JOIN pet p ON p.id=a.pet_id JOIN tutor t ON t.id=p.tutor_id JOIN servico s ON s.id=a.servico_id
      WHERE (?<>'banhista' OR a.profissional_id=?) AND (CAST(a.id AS TEXT)=? OR p.nome LIKE ? ESCAPE '\\' OR t.nome LIKE ? ESCAPE '\\' OR s.nome LIKE ? ESCAPE '\\' OR (?<>'' AND t.telefone LIKE ? ESCAPE '\\'))
      ORDER BY a.inicio DESC,a.id DESC LIMIT ?`
            )
            .all(u.perfil, u.id, q, busca, busca, busca, telefone, telefone, limite)
        : [];
    const vendas =
      q && podeVenda
        ? db
            .prepare(
              `SELECT 'venda' AS tipo,v.id,COALESCE(t.nome,'Venda sem tutor') AS nome,v.total AS totalCentavos,v.em
      FROM venda v LEFT JOIN tutor t ON t.id=v.tutor_id WHERE v.id LIKE ? ESCAPE '\\' OR t.nome LIKE ? ESCAPE '\\' OR (?<>'' AND t.telefone LIKE ? ESCAPE '\\')
      ORDER BY v.em DESC,v.id DESC LIMIT ?`
            )
            .all(busca, busca, telefone, telefone, limite)
        : [];
    return { pets, tutores, produtos, agendamentos, vendas };
  });
  app.get('/api/hoje/lembretes', async (req) => {
    exigir(db, req, 'tutores.ler');
    const { dia } = validar(z.object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }), req.query);
    const config = db
      .prepare('SELECT dias_banho AS diasBanho,dias_vacina AS diasVacina FROM lembrete_config WHERE id=1')
      .get() as { diasBanho: number; diasVacina: number };
    const aniversarios = db
      .prepare(
        `SELECT p.id,p.nome,t.id AS tutorId,t.nome AS tutor FROM pet p JOIN tutor t ON t.id=p.tutor_id
      WHERE p.arquivado_em IS NULL AND t.arquivado_em IS NULL AND substr(p.nascimento,6,5)=substr(?,6,5)
      ORDER BY p.nome COLLATE NOCASE LIMIT ?`
      )
      .all(dia, 8);
    const retornos = db
      .prepare(
        `SELECT p.id,p.nome,t.id AS tutorId,t.nome AS tutor,MAX(a.inicio) AS ultimo FROM pet p
      JOIN tutor t ON t.id=p.tutor_id JOIN agendamento a ON a.pet_id=p.id
      WHERE p.arquivado_em IS NULL AND t.arquivado_em IS NULL AND a.status='entregue' AND EXISTS(SELECT 1 FROM agendamento_servico s WHERE s.agendamento_id=a.id AND s.categoria IN ('banho','banho_tosa'))
      GROUP BY p.id HAVING date(MAX(a.inicio))<=date(?,'-'||?||' days') ORDER BY ultimo LIMIT ?`
      )
      .all(dia, config.diasBanho, 8);
    const vacinas = db
      .prepare(
        `SELECT v.id,p.id AS petId,p.nome,t.id AS tutorId,t.nome AS tutor,v.nome AS vacina,v.proxima FROM pet_vacina v JOIN pet p ON p.id=v.pet_id JOIN tutor t ON t.id=p.tutor_id WHERE v.arquivada_em IS NULL AND p.arquivado_em IS NULL AND t.arquivado_em IS NULL AND v.proxima<=date(?,'+'||?||' days') AND NOT EXISTS(SELECT 1 FROM pet_vacina n WHERE n.pet_id=v.pet_id AND n.nome=v.nome COLLATE NOCASE AND n.arquivada_em IS NULL AND (n.aplicacao>v.aplicacao OR (n.aplicacao=v.aplicacao AND n.id>v.id))) ORDER BY v.proxima,v.id LIMIT 8`
      )
      .all(dia, config.diasVacina);
    return { aniversarios, retornos, vacinas, ...config };
  });
}
