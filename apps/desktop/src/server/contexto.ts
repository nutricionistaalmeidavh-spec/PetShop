import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { temPermissao, type Perfil, type Permissao } from '@petshop/domain';
import { agora, transacao, type Db } from './db.ts';
import { ErroHttp } from './erros.ts';
import { hashToken } from './seguranca.ts';

export const COOKIE_SESSAO = 'petshop_sessao';

export interface UsuarioSessao {
  id: number;
  nome: string;
  login: string;
  perfil: Perfil;
}

export function usuarioDaRequisicao(db: Db, req: FastifyRequest): UsuarioSessao | null {
  const token = req.cookies[COOKIE_SESSAO];
  if (!token) return null;
  const dispositivo = req.cookies.petshop_dispositivo;
  const device = dispositivo
    ? (db
        .prepare('SELECT id FROM dispositivo WHERE token_hash=? AND revogado_em IS NULL')
        .get(hashToken(dispositivo)) as { id: number } | undefined)
    : undefined;
  const row = db
    .prepare(
      `SELECT u.id, u.nome, u.login, u.perfil FROM sessao s JOIN usuario u ON u.id = s.usuario_id
       WHERE s.token_hash = ? AND s.expira_em > ? AND u.ativo = 1 AND s.dispositivo_id IS ?`
    )
    .get(hashToken(token), agora(), device?.id ?? null) as UsuarioSessao | undefined;
  return row ? { ...row } : null;
}

/** Exige sessão válida e a permissão informada (validação no backend, não só no menu). */
export function exigir(db: Db, req: FastifyRequest, permissao?: Permissao): UsuarioSessao {
  const u = usuarioDaRequisicao(db, req);
  if (!u) throw new ErroHttp(401, 'Entre no sistema para continuar.');
  if (permissao && !temPermissao(u.perfil, permissao)) {
    throw new ErroHttp(403, 'Seu perfil não tem permissão para esta ação.');
  }
  return u;
}

export function validar<S extends z.ZodTypeAny>(schema: S, dados: unknown): z.infer<S> {
  const r = schema.safeParse(dados);
  if (!r.success) {
    const campos = r.error.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message }));
    throw new ErroHttp(400, 'Confira os campos destacados.', campos);
  }
  return r.data;
}

export function auditar(
  db: Db,
  usuarioId: number | null,
  acao: string,
  entidade: string,
  entidadeId: number | null,
  detalhes?: unknown
): void {
  db.prepare(
    'INSERT INTO auditoria (usuario_id, acao, entidade, entidade_id, detalhes, em) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    usuarioId,
    acao,
    entidade,
    entidadeId,
    detalhes === undefined ? null : JSON.stringify(detalhes),
    agora()
  );
}

/**
 * Executa um comando de escrita uma única vez por commandId.
 * Repetir o mesmo commandId (clique duplo, reenvio do outbox) devolve a mesma resposta.
 */
export function idempotente<T>(
  db: Db,
  commandId: string,
  rota: string,
  fn: () => T,
  contexto: { autor: number; dados: unknown }
): T {
  return transacao(db, () => {
    const hash = createHash('sha256').update(JSON.stringify(contexto.dados)).digest('hex');
    const anterior = db
      .prepare('SELECT rota,resposta,autor_id,payload_hash FROM comando WHERE command_id = ?')
      .get(commandId) as
      | { rota: string; resposta: string; autor_id: number | null; payload_hash: string | null }
      | undefined;
    if (anterior) {
      if (anterior.rota !== rota || anterior.autor_id !== contexto.autor || anterior.payload_hash !== hash)
        throw new ErroHttp(409, 'Identificador de comando já usado em outra ação.');
      return JSON.parse(anterior.resposta) as T;
    }
    const resposta = fn();
    db.prepare(
      'INSERT INTO comando (command_id, rota, resposta, em, autor_id, payload_hash) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(commandId, rota, JSON.stringify(resposta), agora(), contexto.autor, hash);
    return resposta;
  });
}
