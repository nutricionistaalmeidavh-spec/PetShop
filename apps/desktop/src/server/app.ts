import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Db } from './db.ts';
import { ErroHttp } from './erros.ts';
import { auditar, exigir } from './contexto.ts';
import { rotasAcesso } from './rotas-acesso.ts';
import { rotasCadastros } from './rotas-cadastros.ts';
import { rotasAgenda } from './rotas-agenda.ts';

export interface OpcoesApp {
  db: Db;
  /** Pasta de dados (backups ficam em <dataDir>/backups). */
  dataDir: string;
  /** Pasta do front-end compilado, servido em "/". */
  rendererDir?: string;
  logger?: boolean;
}

export async function criarApp({ db, dataDir, rendererDir, logger = false }: OpcoesApp): Promise<FastifyInstance> {
  const app = Fastify({ logger, bodyLimit: 1024 * 1024 });
  await app.register(cookie);

  app.setErrorHandler((erro, _req, rep) => {
    if (erro instanceof ErroHttp) {
      return rep.status(erro.status).send({ erro: erro.message, detalhes: erro.detalhes ?? null });
    }
    const status = (erro as { statusCode?: number }).statusCode;
    if (status && status < 500) return rep.status(status).send({ erro: 'Requisição inválida.' });
    app.log.error(erro);
    return rep.status(500).send({ erro: 'Erro inesperado. Tente novamente; se continuar, faça um backup e chame o suporte.' });
  });

  rotasAcesso(app, db);
  rotasCadastros(app, db);
  rotasAgenda(app, db);

  app.post('/api/backup', async (req) => {
    const u = exigir(db, req, 'backup.executar');
    const pasta = join(dataDir, 'backups');
    mkdirSync(pasta, { recursive: true });
    const arquivo = join(pasta, `petshop-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`);
    db.prepare('VACUUM INTO ?').run(arquivo);
    auditar(db, u.id, 'backup', 'sistema', null, { arquivo });
    return { arquivo };
  });

  if (rendererDir && existsSync(rendererDir)) {
    await app.register(fastifyStatic, { root: rendererDir });
    app.setNotFoundHandler((req, rep) => {
      if (req.url.startsWith('/api/')) return rep.status(404).send({ erro: 'Rota não encontrada.' });
      return rep.sendFile('index.html');
    });
  }

  return app;
}
