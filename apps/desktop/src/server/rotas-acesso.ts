import { paginaLista } from './paginacao.ts';
import type { FastifyInstance } from 'fastify';
import { loginSchema, setupSchema, usuarioCriarSchema } from '@petshop/contracts';
import { permissoesDoPerfil, problemasDaSenha } from '@petshop/domain';
import { agora, transacao, type Db } from './db.ts';
import { ErroHttp } from './erros.ts';
import { auditar, COOKIE_SESSAO, exigir, idempotente, usuarioDaRequisicao, validar } from './contexto.ts';
import { dispositivoDaRequisicao } from './pareamento.ts';
import { conferirSenha, ehLocalhost, hashSenha, hashToken, novoToken } from './seguranca.ts';

const DURACAO_SESSAO_MS = 12 * 60 * 60 * 1000;

function exigirSenhaForte(senha: string) {
  const problemas = problemasDaSenha(senha);
  if (problemas.length) {
    throw new ErroHttp(
      400,
      'Senha fraca.',
      problemas.map((mensagem) => ({ campo: 'senha', mensagem }))
    );
  }
}

import type { LicencaComercial } from './licenca-comercial.ts';

export function rotasAcesso(
  app: FastifyInstance,
  db: Db,
  modoLan = false,
  licencaComercial?: LicencaComercial
) {
  const precisaSetup = () => (db.prepare('SELECT COUNT(*) AS n FROM usuario').get() as { n: number }).n === 0;

  app.get('/api/estado', async (req) => {
    const usuario = usuarioDaRequisicao(db, req);
    const loja = db.prepare('SELECT nome FROM loja WHERE id = 1').get() as { nome: string } | undefined;
    const identidade = usuario
      ? db
          .prepare(
            'SELECT e.id AS empresaId,u.id AS unidadeId FROM identidade_empresa e JOIN unidade u ON u.empresa_id=e.id LIMIT 1'
          )
          .get()
      : null;
    return {
      identidade,
      precisaSetup: precisaSetup(),
      ...(licencaComercial ? { licencaComercial: licencaComercial.estado() } : {}),
      modoLan,
      loja: loja?.nome ?? null,
      usuario: usuario
        ? {
            ...usuario,
            globalId: (
              db.prepare('SELECT global_id AS id FROM usuario WHERE id=?').get(usuario.id) as { id: string }
            ).id,
            permissoes: permissoesDoPerfil(usuario.perfil)
          }
        : null
    };
  });

  /** Primeiro acesso: só sem usuários e só a partir do próprio computador. */
  app.post('/api/setup', async (req, rep) => {
    if (!ehLocalhost(req.ip))
      throw new ErroHttp(403, 'O primeiro acesso só pode ser feito no computador da loja.');
    const dados = validar(setupSchema, req.body);
    exigirSenhaForte(dados.senha);
    const id = transacao(db, () => {
      if (!precisaSetup()) throw new ErroHttp(409, 'O sistema já foi configurado.');
      db.prepare('INSERT INTO loja (id, nome, criado_em) VALUES (1, ?, ?)').run(dados.nomeLoja, agora());
      const r = db
        .prepare(
          "INSERT INTO usuario (nome, login, senha_hash, perfil, criado_em) VALUES (?, ?, ?, 'admin', ?)"
        )
        .run(dados.nome, dados.login, hashSenha(dados.senha), agora());
      const id = Number(r.lastInsertRowid);
      auditar(db, id, 'primeiro_acesso', 'usuario', id);
      return id;
    });
    abrirSessao(id, rep);
    return { ok: true };
  });

  const tentativas = new Map<string, { n: number; ate: number }>();
  app.post('/api/login', async (req, rep) => {
    const { login, senha } = validar(loginSchema, req.body);
    const agoraMs = Date.now();
    for (const [k, v] of tentativas) if (v.ate <= agoraMs) tentativas.delete(k);
    const chave = req.ip + ':' + login.toLowerCase();
    const falhas = tentativas.get(chave);
    if (falhas && falhas.n >= 5) throw new ErroHttp(429, 'Muitas tentativas. Tente em 15 minutos.');
    const u = db.prepare('SELECT id, senha_hash FROM usuario WHERE login = ? AND ativo = 1').get(login) as
      | { id: number; senha_hash: string }
      | undefined;
    if (!u || !conferirSenha(senha, u.senha_hash)) {
      if (tentativas.size >= 10000 && !falhas) throw new ErroHttp(429, 'Muitas tentativas.');
      tentativas.set(chave, { n: (falhas?.n ?? 0) + 1, ate: falhas?.ate ?? agoraMs + 900000 });
      auditar(db, null, 'login_falhou', 'usuario', null, { login });
      throw new ErroHttp(401, 'Usuário ou senha incorretos.');
    }
    tentativas.delete(chave);
    abrirSessao(u.id, rep, modoLan ? dispositivoDaRequisicao(db, req) : null);
    auditar(db, u.id, 'login', 'usuario', u.id);
    return { ok: true };
  });

  app.post('/api/logout', async (req, rep) => {
    const token = req.cookies[COOKIE_SESSAO];
    if (token) db.prepare('DELETE FROM sessao WHERE token_hash = ?').run(hashToken(token));
    rep.clearCookie(COOKIE_SESSAO, { path: '/' });
    return { ok: true };
  });

  app.get('/api/usuarios', async (req) => {
    exigir(db, req, 'usuarios.gerenciar');
    return db.prepare('SELECT id, nome, login, perfil, ativo FROM usuario ORDER BY nome').all();
  });

  app.post('/api/usuarios', async (req) => {
    const autor = exigir(db, req, 'usuarios.gerenciar');
    const dados = validar(usuarioCriarSchema, req.body);
    exigirSenhaForte(dados.senha);
    return idempotente(
      db,
      dados.commandId,
      'usuarios.criar',
      () => {
        const existe = db.prepare('SELECT 1 FROM usuario WHERE login = ?').get(dados.login);
        if (existe) throw new ErroHttp(409, 'Já existe um usuário com este login.');
        const r = db
          .prepare('INSERT INTO usuario (nome, login, senha_hash, perfil, criado_em) VALUES (?, ?, ?, ?, ?)')
          .run(dados.nome, dados.login, hashSenha(dados.senha), dados.perfil, agora());
        const id = Number(r.lastInsertRowid);
        auditar(db, autor.id, 'criar', 'usuario', id, { login: dados.login, perfil: dados.perfil });
        return { id };
      },
      { autor: autor.id, dados }
    );
  });

  app.get('/api/auditoria', async (req, rep) => {
    exigir(db, req, 'auditoria.ler');
    return paginaLista(
      db,
      req,
      rep,
      `SELECT a.id, a.acao, a.entidade, a.entidade_id AS entidadeId, a.em, u.nome AS usuario FROM auditoria a LEFT JOIN usuario u ON u.id=a.usuario_id ORDER BY a.id DESC`
    );
  });

  function abrirSessao(
    usuarioId: number,
    rep: import('fastify').FastifyReply,
    dispositivoId: number | null = null
  ) {
    const token = novoToken();
    db.prepare('DELETE FROM sessao WHERE expira_em <= ?').run(agora());
    db.prepare(
      'INSERT INTO sessao (token_hash, usuario_id, expira_em, criado_em,dispositivo_id) VALUES (?, ?, ?, ?,?)'
    ).run(
      hashToken(token),
      usuarioId,
      new Date(Date.now() + DURACAO_SESSAO_MS).toISOString(),
      agora(),
      dispositivoId
    );
    rep.setCookie(COOKIE_SESSAO, token, {
      path: '/',
      httpOnly: true,
      secure: modoLan,
      sameSite: 'strict',
      maxAge: DURACAO_SESSAO_MS / 1000
    });
  }
}
