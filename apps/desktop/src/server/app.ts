import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import type { Db } from './db.ts';
import { ErroHttp } from './erros.ts';
import { auditar, exigir, validar } from './contexto.ts';
import { criarBackup, listarBackups, agendarRestauracao, restauracaoPendente } from './backup.ts';
import { z } from 'zod';
import { rotasAcesso } from './rotas-acesso.ts';
import { rotasRecursosPet } from './recursos-pet.ts';
import { rotasBuscaGlobal } from './busca-global.ts';
import { rotasCadastros } from './rotas-cadastros.ts';
import { rotasFotos } from './fotos.ts';
import { rotasAgenda } from './rotas-agenda.ts';
import { rotasOperacao } from './rotas-operacao.ts';
import { rotasMensagens } from './rotas-mensagens.ts';
import { rotasErp } from './erp.ts';
import { rotasDevolucoes } from './devolucoes.ts';
import { rotasGestao } from './gestao.ts';
import { rotasImportacao } from './importacao.ts';
import { rotasLicenca } from './licenca.ts';
import { ativacaoSchema, type LicencaComercial } from './licenca-comercial.ts';
import { ehLocalhost } from './seguranca.ts';
import { rotasEscala } from './escala.ts';
import { rotasTelemetria } from './telemetria.ts';
import { rotasRelatorios } from './relatorios.ts';
import { dispositivoDaRequisicao, rotasPareamento } from './pareamento.ts';

export interface OpcoesApp {
  db: Db;
  /** Pasta de dados (backups ficam em <dataDir>/backups). */
  dataDir: string;
  /** Pasta do front-end compilado, servido em "/". */
  rendererDir?: string;
  logger?: boolean;
  modoLan?: boolean;
  lanUrl?: string;
  lanErro?: string;
  portaLocal?: number;
  tls?: { key: Buffer; cert: Buffer };
  licencaComercial?: LicencaComercial;
}

export async function criarApp({
  db,
  dataDir,
  rendererDir,
  logger = false,
  modoLan = false,
  lanUrl,
  lanErro,
  portaLocal = 4780,
  tls,
  licencaComercial
}: OpcoesApp): Promise<FastifyInstance> {
  const app = Fastify({
    logger,
    bodyLimit: 1024 * 1024,
    ...(tls ? { https: { ...tls, minVersion: 'TLSv1.2' as const } } : {})
  }) as unknown as FastifyInstance;
  await app.register(cookie);

  app.setErrorHandler((erro, _req, rep) => {
    if (erro instanceof ErroHttp) {
      return rep.status(erro.status).send({ erro: erro.message, detalhes: erro.detalhes ?? null });
    }
    const status = (erro as { statusCode?: number }).statusCode;
    if (status && status < 500) return rep.status(status).send({ erro: 'Requisição inválida.' });
    app.log.error(erro);
    return rep
      .status(500)
      .send({ erro: 'Erro inesperado. Tente novamente; se continuar, faça um backup e chame o suporte.' });
  });

  app.addHook('onRequest', async (req, rep) => {
    const path = req.url.split('?')[0] ?? '';
    if (!modoLan && !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.host))
      throw new ErroHttp(403, 'Host não autorizado.');
    if (path.startsWith('/api/')) {
      rep.header('Cache-Control', 'no-store');
      if (
        licencaComercial &&
        !licencaComercial.estado().ativa &&
        path !== '/api/estado' &&
        !(path === '/api/comercial/ativar' && !modoLan) &&
        path !== '/api/login' &&
        path !== '/api/logout' &&
        !(!modoLan && path.startsWith('/api/backup'))
      ) {
        throw new ErroHttp(
          423,
          licencaComercial.estado().revogada
            ? 'Licença revogada pela Central ArtiSys. Solicite reativação ao suporte.'
            : 'Ative a licença no computador principal.'
        );
      }
      if (modoLan && path !== '/api/parear') {
        if (path === '/api/setup' || path.startsWith('/api/dispositivos') || path.startsWith('/api/backup'))
          throw new ErroHttp(403, 'Disponível somente no computador principal.');
        if (!dispositivoDaRequisicao(db, req))
          throw new ErroHttp(403, 'Aparelho não pareado. Escaneie o QR Code no computador principal.');
      }
    }
  });
  rotasPareamento(app, db, modoLan, lanUrl, lanErro, dataDir, portaLocal);
  rotasAcesso(app, db, modoLan, licencaComercial);
  if (licencaComercial && !modoLan)
    app.post('/api/comercial/ativar', async (req) => {
      if (!ehLocalhost(req.ip)) throw new ErroHttp(403, 'Ativação somente no computador principal.');
      return licencaComercial.ativar(validar(ativacaoSchema, req.body));
    });
  rotasCadastros(app, db);
  rotasBuscaGlobal(app, db);
  rotasRecursosPet(app, db);
  rotasAgenda(app, db);
  rotasFotos(app, db);
  rotasOperacao(app, db);
  rotasMensagens(app, db);
  rotasErp(app, db);
  rotasDevolucoes(app, db);
  rotasGestao(app, db);
  rotasImportacao(app, db);
  rotasLicenca(app, db, modoLan);
  rotasEscala(app, db);
  rotasTelemetria(app, db, modoLan);
  rotasRelatorios(app, db);

  app.get('/api/backup/lista', async (req) => {
    exigir(db, req, 'backup.executar');
    return { itens: listarBackups(dataDir), pendente: restauracaoPendente(dataDir) };
  });
  app.post('/api/backup/restaurar', async (req) => {
    const u = exigir(db, req, 'backup.executar');
    const d = validar(z.object({ nome: z.string().max(150), confirmacao: z.literal('RESTAURAR') }), req.body);
    try {
      agendarRestauracao(db, dataDir, d.nome);
    } catch (e) {
      throw new ErroHttp(400, e instanceof Error ? e.message : 'Backup inválido.');
    }
    auditar(db, u.id, 'restauracao_agendada', 'sistema', null, { nome: d.nome });
    return { ok: true };
  });
  app.post('/api/backup', async (req) => {
    const u = exigir(db, req, 'backup.executar');
    const arquivo = criarBackup(db, dataDir);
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
