import { beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { abrirBanco, type Db } from '../src/server/db.ts';
import { criarApp } from '../src/server/app.ts';

const SENHA = 'banho e tosa 2026';
const tabela = {
  P: { precoCentavos: 4500, duracaoMin: 60 },
  M: { precoCentavos: 5500, duracaoMin: 75 },
  G: { precoCentavos: 7000, duracaoMin: 90 },
  GG: { precoCentavos: 9000, duracaoMin: 120 }
};

let app: FastifyInstance;
let db: Db;
let cookie = '';

async function req(method: 'GET' | 'POST', url: string, body?: unknown, c = cookie) {
  const r = await app.inject({ method, url, payload: body as object, headers: c ? { cookie: c } : {} });
  return { status: r.statusCode, json: r.json(), setCookie: r.headers['set-cookie'] };
}
const cmd = () => crypto.randomUUID();
const extrairCookie = (sc: unknown) => String(Array.isArray(sc) ? sc[0] : sc).split(';')[0]!;

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'petshop-'));
  db = abrirBanco(join(dir, 'petshop.sqlite'));
  app = await criarApp({ db, dataDir: dir });
  cookie = '';
});

async function configurar() {
  const r = await req('POST', '/api/setup', {
    nome: 'Dona',
    login: 'admin',
    senha: SENHA,
    nomeLoja: 'Pet Teste'
  });
  expect(r.status).toBe(200);
  cookie = extrairCookie(r.setCookie);
}

describe('primeiro acesso e login', () => {
  it('não tem usuário padrão e exige senha forte', async () => {
    expect((await req('GET', '/api/estado')).json.precisaSetup).toBe(true);
    const fraca = await req('POST', '/api/setup', {
      nome: 'X',
      login: 'admin',
      senha: '123',
      nomeLoja: 'Loja'
    });
    expect(fraca.status).toBe(400);
  });

  it('configura uma única vez', async () => {
    await configurar();
    const de_novo = await req('POST', '/api/setup', {
      nome: 'Y',
      login: 'outro',
      senha: SENHA,
      nomeLoja: 'L'
    });
    expect(de_novo.status).toBe(409);
  });

  it('recusa senha errada e aceita a certa', async () => {
    await configurar();
    expect((await req('POST', '/api/login', { login: 'admin', senha: 'errada errada 1' }, '')).status).toBe(
      401
    );
    expect((await req('POST', '/api/login', { login: 'ADMIN', senha: SENHA }, '')).status).toBe(200);
  });

  it('bloqueia a API sem sessão', async () => {
    await configurar();
    expect((await req('GET', '/api/tutores', undefined, '')).status).toBe(401);
  });
});

describe('perfis no backend', () => {
  it('banhista não cadastra tutor nem cria usuário', async () => {
    await configurar();
    await req('POST', '/api/usuarios', {
      commandId: cmd(),
      nome: 'Banhista',
      login: 'joao',
      senha: SENHA,
      perfil: 'banhista'
    });
    const login = await req('POST', '/api/login', { login: 'joao', senha: SENHA }, '');
    const banhista = extrairCookie(login.setCookie);
    const r = await req(
      'POST',
      '/api/tutores',
      { commandId: cmd(), nome: 'Ana', telefone: '11988887777' },
      banhista
    );
    expect(r.status).toBe(403);
    expect((await req('GET', '/api/usuarios', undefined, banhista)).status).toBe(403);
  });
});

describe('fluxo de banho e tosa', () => {
  it('cadastra, agenda, avança status e entrega', async () => {
    await configurar();
    const tutor = await req('POST', '/api/tutores', {
      commandId: cmd(),
      nome: 'Ana Souza',
      telefone: '(11) 98888-7777'
    });
    expect(tutor.status).toBe(200);
    const pet = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: tutor.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const servico = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const ag = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: pet.json.id,
      servicoId: servico.json.id,
      inicio: '2026-12-02T13:00:00.000Z'
    });
    expect(ag.json.precoCentavos).toBe(7000);
    expect(ag.json.fim).toBe('2026-12-02T14:30:00.000Z');

    let revision = 1;
    for (const para of ['check_in', 'em_banho', 'pronto', 'entregue']) {
      const r = await req('POST', `/api/agenda/${ag.json.id}/status`, {
        commandId: cmd(),
        para,
        revision,
        ...(para === 'entregue' ? { acerto: 'pix' } : {})
      });
      expect(r.status, para).toBe(200);
      revision = r.json.revision;
    }

    const dia = await req('GET', '/api/agenda?de=2026-12-02T03:00:00.000Z&ate=2026-12-03T03:00:00.000Z');
    expect(dia.json).toHaveLength(1);
    expect(dia.json[0].status).toBe('entregue');
    expect(dia.json[0].proximos).toEqual([]);

    const busca = await req('GET', '/api/tutores?busca=thor');
    expect(busca.json.total).toBe(1);
  });

  it('recusa transição inválida e revisão desatualizada', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'B', telefone: '11999990000' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Mel',
      especie: 'gato',
      porte: 'P'
    });
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const a = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      inicio: '2026-12-02T13:00:00Z'
    });
    expect(
      (
        await req('POST', `/api/agenda/${a.json.id}/status`, {
          commandId: cmd(),
          para: 'entregue',
          revision: 1
        })
      ).status
    ).toBe(409);
    await req('POST', `/api/agenda/${a.json.id}/status`, { commandId: cmd(), para: 'check_in', revision: 1 });
    expect(
      (
        await req('POST', `/api/agenda/${a.json.id}/status`, {
          commandId: cmd(),
          para: 'em_banho',
          revision: 1
        })
      ).status
    ).toBe(409);
  });
});

describe('idempotência e backup', () => {
  it('mesmo commandId não duplica cadastro', async () => {
    await configurar();
    const id = cmd();
    const a = await req('POST', '/api/tutores', { commandId: id, nome: 'Ana', telefone: '11988887777' });
    const b = await req('POST', '/api/tutores', { commandId: id, nome: 'Ana', telefone: '11988887777' });
    expect(a.json.id).toBe(b.json.id);
    expect((await req('GET', '/api/tutores')).json.total).toBe(1);
  });

  it('gera backup do banco', async () => {
    await configurar();
    const r = await req('POST', '/api/backup');
    expect(r.status).toBe(200);
    expect(r.json.arquivo).toMatch(/petshop-.*\.sqlite$/);
  });
});

describe('regressões P0/P1', () => {
  it('rejeita reutilização de comando com conteúdo diferente', async () => {
    await configurar();
    const commandId = cmd();
    expect(
      (await req('POST', '/api/tutores', { commandId, nome: 'Ana', telefone: '11988887777' })).status
    ).toBe(200);
    expect(
      (await req('POST', '/api/tutores', { commandId, nome: 'Bia', telefone: '11988887777' })).status
    ).toBe(409);
  });
  it('limita tentativas consecutivas de login', async () => {
    await configurar();
    for (let i = 0; i < 5; i++) {
      expect((await req('POST', '/api/login', { login: 'admin', senha: 'incorreta' }, '')).status).toBe(401);
    }
    expect((await req('POST', '/api/login', { login: 'admin', senha: SENHA }, '')).status).toBe(429);
  });
  it('cria ordem no check-in, impede sobreposição do pet e registra histórico', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const payload = { petId: p.json.id, servicoId: s.json.id, inicio: '2026-12-02T13:00:00Z' };
    const a = await req('POST', '/api/agenda', { commandId: cmd(), ...payload });
    expect(a.status).toBe(200);
    expect((await req('POST', '/api/agenda', { commandId: cmd(), ...payload })).status).toBe(409);
    const check = await req('POST', '/api/agenda/' + a.json.id + '/status', {
      commandId: cmd(),
      para: 'check_in',
      revision: 1
    });
    expect(check.status).toBe(200);
    const ordem = await req('GET', '/api/agenda/' + a.json.id + '/atendimento');
    expect(ordem.status).toBe(200);
    expect(ordem.json.agendamentoId).toBe(a.json.id);
    const historico = await req('GET', '/api/pets/' + p.json.id + '/historico');
    expect(historico.status).toBe(200);
    expect(historico.json).toHaveLength(1);
    expect(
      (
        await req('POST', '/api/agenda/' + a.json.id + '/checklist', {
          commandId: cmd(),
          revision: 1,
          entrada: 'Sem feridas',
          saida: null,
          observacoes: null
        })
      ).status
    ).toBe(200);
    expect((await req('GET', '/api/agenda/' + a.json.id + '/atendimento')).json.checklistEntrada).toBe(
      'Sem feridas'
    );
    await req('POST', '/api/agenda/' + a.json.id + '/status', {
      commandId: cmd(),
      para: 'em_banho',
      revision: 2
    });
    await req('POST', '/api/agenda/' + a.json.id + '/status', {
      commandId: cmd(),
      para: 'pronto',
      revision: 3
    });
    expect(
      (
        await req('POST', '/api/agenda/' + a.json.id + '/status', {
          commandId: cmd(),
          para: 'entregue',
          revision: 4
        })
      ).status
    ).toBe(409);
    expect(
      (
        await req('POST', '/api/agenda/' + a.json.id + '/status', {
          commandId: cmd(),
          para: 'entregue',
          revision: 4,
          acerto: 'conta_tutor'
        })
      ).status
    ).toBe(200);
    expect(db.prepare('SELECT tipo,valor_centavos FROM atendimento_acerto').get()).toEqual({
      tipo: 'conta_tutor',
      valor_centavos: 7000
    });
  });
});

describe('manutenção de cadastros e backup', () => {
  it('edita tutor e arquiva pet sem apagar o registro', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    expect(
      (
        await req('POST', '/api/tutores/' + t.json.id + '/editar', {
          commandId: cmd(),
          nome: 'Beatriz',
          telefone: '11988887777'
        })
      ).status
    ).toBe(200);
    expect((await req('GET', '/api/tutores/' + t.json.id)).json.nome).toBe('Beatriz');
    expect((await req('POST', '/api/pets/' + p.json.id + '/arquivar', { commandId: cmd() })).status).toBe(
      200
    );
    expect((await req('GET', '/api/tutores/' + t.json.id)).json.pets).toHaveLength(0);
    expect(db.prepare('SELECT nome FROM pet WHERE id=?').get(p.json.id)).toEqual({ nome: 'Thor' });
  });
});

describe('agenda especializada', () => {
  it('cria série, soma serviços e não pula a tosa contratada', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const banho = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const tosa = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Tosa',
      categoria: 'tosa',
      tabela
    });
    const a = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: banho.json.id,
      servicosAdicionais: [tosa.json.id],
      inicio: '2026-12-02T13:00:00Z',
      recorrencia: { intervaloDias: 7, quantidade: 3 }
    });
    expect(a.status).toBe(200);
    expect(a.json.ids).toHaveLength(3);
    expect(a.json.precoCentavos).toBe(14000);
    const id = a.json.id;
    expect(
      (
        await req('POST', '/api/agenda/' + id + '/reagendar', {
          commandId: cmd(),
          revision: 1,
          inicio: '2026-12-02T14:00:00Z',
          profissionalId: null
        })
      ).status
    ).toBe(200);
    expect(
      (
        await req('POST', '/api/agenda/' + id + '/status', {
          commandId: cmd(),
          para: 'check_in',
          revision: 2
        })
      ).status
    ).toBe(200);
    expect(
      (
        await req('POST', '/api/agenda/' + id + '/status', {
          commandId: cmd(),
          para: 'em_banho',
          revision: 3
        })
      ).status
    ).toBe(200);
    expect(
      (await req('POST', '/api/agenda/' + id + '/status', { commandId: cmd(), para: 'pronto', revision: 4 }))
        .status
    ).toBe(409);
    expect(
      (await req('POST', '/api/agenda/' + id + '/status', { commandId: cmd(), para: 'em_tosa', revision: 4 }))
        .status
    ).toBe(200);
  });
});

describe('complementos da operação', () => {
  it('anexa foto e assinatura vinculadas à ordem e não permite edição após entrega', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const a = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      inicio: '2026-12-03T13:00:00Z'
    });
    const id = a.json.id;
    await req('POST', '/api/agenda/' + id + '/status', { commandId: cmd(), para: 'check_in', revision: 1 });
    // PNG de teste de 1 pixel.
    const imagem =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/n2sAAAAASUVORK5CYII=';
    expect(
      (
        await req('POST', '/api/agenda/' + id + '/anexos', {
          commandId: cmd(),
          tipo: 'antes',
          mime: 'image/png',
          base64: imagem
        })
      ).status
    ).toBe(200);
    expect(
      (
        await req('POST', '/api/agenda/' + id + '/anexos', {
          commandId: cmd(),
          tipo: 'assinatura',
          mime: 'image/png',
          base64: imagem,
          signatario: 'Ana'
        })
      ).status
    ).toBe(200);
    const anexos = await req('GET', '/api/agenda/' + id + '/anexos');
    expect(anexos.json).toHaveLength(2);
    expect(anexos.json.find((a: { tipo: string }) => a.tipo === 'assinatura').signatario).toBe('Ana');
    for (const [para, revision] of [
      ['em_banho', 2],
      ['pronto', 3],
      ['entregue', 4]
    ] as const)
      await req('POST', '/api/agenda/' + id + '/status', {
        commandId: cmd(),
        para,
        revision,
        ...(para === 'entregue' ? { acerto: 'pix' } : {})
      });
    expect(
      (
        await req('POST', '/api/agenda/' + id + '/anexos', {
          commandId: cmd(),
          tipo: 'depois',
          mime: 'image/png',
          base64: imagem
        })
      ).status
    ).toBe(409);
  });
  it('vende pacote pré-pago, baixa uma sessão na entrega e não debita duas vezes', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const pacote = await req('POST', '/api/pacotes', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      quantidade: 2,
      precoCentavos: 10000,
      validadeDias: 30,
      forma: 'pix'
    });
    expect(pacote.status).toBe(200);
    const a = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      inicio: '2026-12-03T13:00:00Z'
    });
    const id = a.json.id;
    for (const [para, revision] of [
      ['check_in', 1],
      ['em_banho', 2],
      ['pronto', 3]
    ] as const)
      await req('POST', '/api/agenda/' + id + '/status', { commandId: cmd(), para, revision });
    const payload = {
      commandId: cmd(),
      para: 'entregue',
      revision: 4,
      acerto: 'pacote',
      pacoteId: pacote.json.id
    };
    expect((await req('POST', '/api/agenda/' + id + '/status', payload)).status).toBe(200);
    expect((await req('POST', '/api/agenda/' + id + '/status', payload)).status).toBe(200);
    const lista = await req('GET', '/api/pacotes?petId=' + p.json.id);
    expect(lista.json[0].saldo).toBe(1);
  });
});

describe('ERP comercial', () => {
  it('recebe ração em gramas, vende com pagamentos mistos, não permite saldo negativo e estorna uma vez', async () => {
    await configurar();
    const produto = await req('POST', '/api/erp/produtos', {
      commandId: cmd(),
      nome: 'Ração',
      codigo: '123',
      unidade: 'kg',
      precoCentavos: 2400,
      minimo: 500
    });
    expect(produto.status).toBe(200);
    const produtoId = produto.json.id;
    const caixa = await req('POST', '/api/erp/caixa/abrir', { commandId: cmd(), valorCentavos: 10000 });
    expect(caixa.status).toBe(200);
    expect(
      (
        await req('POST', '/api/erp/estoque/entrada', {
          commandId: cmd(),
          produtoId,
          quantidade: 2000,
          custoCentavos: 3000,
          lote: 'A',
          validade: '2099-01-01'
        })
      ).status
    ).toBe(200);
    const payload = {
      commandId: cmd(),
      itens: [{ produtoId, quantidade: 500 }],
      pagamentos: [
        { forma: 'pix', valorCentavos: 700 },
        { forma: 'dinheiro', valorCentavos: 500 }
      ]
    };
    const v = await req('POST', '/api/erp/vendas', payload);
    expect(v.status).toBe(200);
    expect(v.json.totalCentavos).toBe(1200);
    expect((await req('POST', '/api/erp/vendas', payload)).json.id).toBe(v.json.id);
    expect((await req('GET', '/api/erp/produtos')).json[0].saldo).toBe(1500);
    expect(
      (
        await req('POST', '/api/erp/vendas', {
          ...payload,
          commandId: cmd(),
          itens: [{ produtoId, quantidade: 3000 }],
          pagamentos: [{ forma: 'pix', valorCentavos: 7200 }]
        })
      ).status
    ).toBe(409);
    expect(
      (
        await req('POST', '/api/erp/vendas/' + v.json.id + '/estornar', {
          commandId: cmd(),
          motivo: 'Devolução integral'
        })
      ).status
    ).toBe(200);
    expect((await req('GET', '/api/erp/produtos')).json[0].saldo).toBe(2000);
    expect(
      (
        await req('POST', '/api/erp/vendas/' + v.json.id + '/estornar', {
          commandId: cmd(),
          motivo: 'Duplicado'
        })
      ).status
    ).toBe(409);
    expect((await req('GET', '/api/erp/caixa')).json.esperadoCentavos).toBe(10000);
  });
  it('registra fiado e baixa parcial sem duplicação', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/erp/produtos', {
      commandId: cmd(),
      nome: 'Brinquedo',
      unidade: 'un',
      precoCentavos: 1000,
      minimo: 1
    });
    await req('POST', '/api/erp/caixa/abrir', { commandId: cmd(), valorCentavos: 0 });
    await req('POST', '/api/erp/estoque/entrada', {
      commandId: cmd(),
      produtoId: p.json.id,
      quantidade: 2,
      custoCentavos: 600,
      lote: 'A'
    });
    const v = await req('POST', '/api/erp/vendas', {
      commandId: cmd(),
      tutorId: t.json.id,
      itens: [{ produtoId: p.json.id, quantidade: 1 }],
      pagamentos: [{ forma: 'fiado', valorCentavos: 1000 }]
    });
    expect(v.status).toBe(200);
    const conta = (await req('GET', '/api/erp/contas')).json.find(
      (x: { origem: string }) => x.origem === v.json.id
    );
    const baixa = { commandId: cmd(), valorCentavos: 400, forma: 'pix' };
    expect((await req('POST', '/api/erp/contas/' + conta.id + '/baixar', baixa)).status).toBe(200);
    expect((await req('POST', '/api/erp/contas/' + conta.id + '/baixar', baixa)).status).toBe(200);
    expect(
      (await req('GET', '/api/erp/contas')).json.find((x: { id: string }) => x.id === conta.id).saldo
    ).toBe(600);
  });
});

describe('gestão avançada', () => {
  it('gera comissão congelada e fidelidade sem duplicar o recebimento do atendimento', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    expect(
      (await req('POST', '/api/gestao/comissoes/config', { commandId: cmd(), profissionalId: 1, bps: 1500 }))
        .status
    ).toBe(200);
    const a = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      profissionalId: 1,
      inicio: '2026-12-03T13:00:00Z'
    });
    for (const [para, revision] of [
      ['check_in', 1],
      ['em_banho', 2],
      ['pronto', 3],
      ['entregue', 4]
    ] as const)
      expect(
        (
          await req('POST', '/api/agenda/' + a.json.id + '/status', {
            commandId: cmd(),
            para,
            revision,
            ...(para === 'entregue' ? { acerto: 'pix' } : {})
          })
        ).status
      ).toBe(200);
    const lista = await req('GET', '/api/gestao/comissoes');
    expect(lista.json[0].valorCentavos).toBe(1050);
    await req('POST', '/api/gestao/comissoes/config', { commandId: cmd(), profissionalId: 1, bps: 2500 });
    expect((await req('GET', '/api/gestao/comissoes')).json[0].valorCentavos).toBe(1050);
    const crm = await req('GET', '/api/gestao/crm');
    expect(crm.json[0].pontos).toBe(70);
    expect(
      (db.prepare("SELECT SUM(valor) AS n FROM financeiro_mov WHERE tipo='servico'").get() as { n: number }).n
    ).toBe(7000);
  });
});

it('relatórios e exportações usam dados reais e respeitam acesso', async () => {
  await configurar();
  const d = await req(
    'GET',
    '/api/gestao/dashboard?de=2026-01-01T00%3A00%3A00Z&ate=2027-01-01T00%3A00%3A00Z'
  );
  expect(d.status).toBe(200);
  expect(d.json.financeiro.entradas).toBe(0);
  const exportado = await app.inject({
    method: 'GET',
    url: '/api/gestao/exportar/produtos',
    headers: { cookie }
  });
  expect(exportado.statusCode).toBe(200);
  expect(exportado.headers['content-type']).toContain('text/csv');
  await req('POST', '/api/usuarios', {
    commandId: cmd(),
    nome: 'Banhista',
    login: 'banho',
    senha: SENHA,
    perfil: 'banhista'
  });
  const login = await req('POST', '/api/login', { login: 'banho', senha: SENHA }, '');
  const banhista = extrairCookie(login.setCookie);
  expect((await req('GET', '/api/erp/produtos', undefined, banhista)).status).toBe(403);
  expect((await req('GET', '/api/gestao/crm', undefined, banhista)).status).toBe(403);
});

it('pré-visualiza CSV, rejeita erros por linha e importa atomicamente sem duplicar', async () => {
  await configurar();
  const csv =
    'nome;codigo;unidade;preco_centavos;minimo;categoria;marca\n"Ração; Premium";789;kg;2400;500;Ração;Marca\nInválido;790;kg;-1;0;;';
  const invalid = await req('POST', '/api/gestao/importar/previa', { tipo: 'produtos', csv });
  expect(invalid.status).toBe(200);
  expect(invalid.json.erros[0].linha).toBe(3);
  expect(
    (await req('POST', '/api/gestao/importar', { commandId: cmd(), tipo: 'produtos', csv })).status
  ).toBe(409);
  expect((await req('GET', '/api/erp/produtos')).json).toHaveLength(0);
  const valido = csv.split('\n').slice(0, 2).join('\n');
  const payload = { commandId: cmd(), tipo: 'produtos', csv: valido };
  expect((await req('POST', '/api/gestao/importar', payload)).json.importados).toBe(1);
  expect((await req('POST', '/api/gestao/importar', payload)).json.importados).toBe(1);
  expect((await req('GET', '/api/erp/produtos')).json[0].nome).toBe('Ração; Premium');
  expect((await req('POST', '/api/gestao/importar', { ...payload, commandId: cmd() })).status).toBe(409);
});

it('permite estoque mínimo zero, inclusive no cadastro inicial do PDV', async () => {
  await configurar();
  const r = await req('POST', '/api/erp/produtos', {
    commandId: cmd(),
    nome: 'Ração sem mínimo',
    unidade: 'kg',
    precoCentavos: 2400,
    minimo: 0
  });
  expect(r.status).toBe(200);
  expect((await req('GET', '/api/erp/produtos')).json[0].minimo).toBe(0);
});

it('exporta planilha XLSX e modelo válidos sem fórmulas', async () => {
  await configurar();
  await req('POST', '/api/erp/produtos', {
    commandId: cmd(),
    nome: '=1+1',
    unidade: 'un',
    precoCentavos: 100,
    minimo: 0
  });
  const x = await app.inject({
    method: 'GET',
    url: '/api/gestao/exportar/produtos?formato=xlsx',
    headers: { cookie }
  });
  expect(x.statusCode).toBe(200);
  expect(x.headers['content-type']).toContain('spreadsheetml');
  expect(x.rawPayload.subarray(0, 4).toString('hex')).toBe('504b0304');
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(x.rawPayload as never);
  expect(wb.worksheets[0]?.getCell('A2').value).toBe('=1+1');
  expect(wb.worksheets[0]?.getCell('A2').type).toBe(ExcelJS.ValueType.String);
  const modelo = await app.inject({
    method: 'GET',
    url: '/api/gestao/importar/modelo/pets?formato=xlsx',
    headers: { cookie }
  });
  expect(modelo.statusCode).toBe(200);
  const modeloWb = new ExcelJS.Workbook();
  await modeloWb.xlsx.load(modelo.rawPayload as never);
  expect(modeloWb.worksheets[0]?.getRow(1).values).toContain('tutor_telefone');
});

describe('devoluções parciais', () => {
  it('devolve apenas quantidade comprada ao lote original e rejeita reembolso superior ao recebido', async () => {
    await configurar();
    const p = await req('POST', '/api/erp/produtos', {
      commandId: cmd(),
      nome: 'Ração devolução',
      unidade: 'kg',
      precoCentavos: 3000,
      minimo: 0
    });
    await req('POST', '/api/erp/caixa/abrir', { commandId: cmd(), valorCentavos: 0 });
    await req('POST', '/api/erp/estoque/entrada', {
      commandId: cmd(),
      produtoId: p.json.id,
      quantidade: 2000,
      custoCentavos: 4000,
      lote: 'LOTE-1'
    });
    const v = await req('POST', '/api/erp/vendas', {
      commandId: cmd(),
      itens: [{ produtoId: p.json.id, quantidade: 1000 }],
      pagamentos: [{ forma: 'pix', valorCentavos: 3000 }]
    });
    expect(v.status).toBe(200);
    const detalhe = await req('GET', '/api/erp/vendas/' + v.json.id);
    const item = detalhe.json.itens[0].id;
    const payload = {
      commandId: cmd(),
      motivo: 'Devolução de 300 g',
      itens: [{ itemId: item, quantidade: 300 }],
      pagamentos: [{ forma: 'pix', valorCentavos: 900 }]
    };
    const d = await req('POST', '/api/erp/vendas/' + v.json.id + '/devolver', payload);
    expect(d.status).toBe(200);
    expect(d.json.totalCentavos).toBe(900);
    expect((await req('POST', '/api/erp/vendas/' + v.json.id + '/devolver', payload)).json.id).toBe(
      d.json.id
    );
    expect((await req('GET', '/api/erp/produtos')).json[0].saldo).toBe(1300);
    expect(
      (
        await req('POST', '/api/erp/vendas/' + v.json.id + '/devolver', {
          ...payload,
          commandId: cmd(),
          itens: [{ itemId: item, quantidade: 701 }]
        })
      ).status
    ).toBe(409);
    expect(
      (
        await req('POST', '/api/erp/vendas/' + v.json.id + '/estornar', {
          commandId: cmd(),
          motivo: 'Duplicado'
        })
      ).status
    ).toBe(409);
    expect((await req('GET', '/api/erp/vendas/' + v.json.id)).json.totalDevolvido).toBe(900);
  });
  it('reembolsa serviço avulso sem reabrir atendimento ou devolver insumos', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const a = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      inicio: '2026-12-03T13:00:00Z'
    });
    for (const [para, revision] of [
      ['check_in', 1],
      ['em_banho', 2],
      ['pronto', 3],
      ['entregue', 4]
    ] as const)
      expect(
        (
          await req('POST', '/api/agenda/' + a.json.id + '/status', {
            commandId: cmd(),
            para,
            revision,
            ...(para === 'entregue' ? { acerto: 'pix' } : {})
          })
        ).status
      ).toBe(200);
    const payload = { commandId: cmd(), valorCentavos: 2000, motivo: 'Desconto após atendimento' };
    expect((await req('POST', '/api/agenda/' + a.json.id + '/reembolso', payload)).status).toBe(200);
    expect((await req('POST', '/api/agenda/' + a.json.id + '/reembolso', payload)).status).toBe(200);
    expect(
      (
        await req('POST', '/api/agenda/' + a.json.id + '/reembolso', {
          ...payload,
          commandId: cmd(),
          valorCentavos: 6000
        })
      ).status
    ).toBe(409);
    expect(
      (db.prepare('SELECT status FROM agendamento WHERE id=?').get(a.json.id) as { status: string }).status
    ).toBe('entregue');
    expect((await req('GET', '/api/gestao/crm')).json[0].pontos).toBe(50);
  });
});

it('verifica licença Ed25519 ArtiSys offline sem exigir licença para o core', async () => {
  await configurar();
  expect((await req('GET', '/api/licenca')).json.edicao).toBe('livre');
  const { generateKeyPairSync } = await import('node:crypto');
  const { signLicense } = await import('../src/server/vendor/licensing.mjs');
  const { verificarPetShop } = await import('../src/server/licenca.ts');
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const empresa = (db.prepare('SELECT id FROM identidade_empresa').get() as { id: string }).id;
  const token = signLicense(
    {
      licenseId: 'qa',
      product: 'petshop',
      customerId: 'cliente',
      issuedAt: new Date().toISOString(),
      expiresAt: null,
      deviceIds: [empresa],
      features: []
    },
    privateKey
  );
  expect(verificarPetShop(token, publicKey, empresa).valida).toBe(true);
  expect(verificarPetShop(token, publicKey, 'outra').valida).toBe(false);
  expect(verificarPetShop(token + 'x', publicKey, empresa).valida).toBe(false);
});
it('parser de balança aceita unidades e rejeita sobrecarga e leitura instável', async () => {
  const { pesoKg } = await import('../src/renderer/balanca.ts');
  expect(pesoKg('ST,GS,+ 0,500 kg')).toBe(0.5);
  expect(pesoKg('500 g')).toBe(0.5);
  for (const s of ['US,GS,1 kg', 'OL', 'ABC 500', '-1 kg', '500 kg', '0 kg']) expect(pesoKg(s)).toBeNull();
});

it('escala opcional bloqueia horários incompatíveis e calcula ocupação', async () => {
  await configurar();
  const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
  const p = await req('POST', '/api/pets', {
    commandId: cmd(),
    tutorId: t.json.id,
    nome: 'Thor',
    especie: 'cao',
    porte: 'G'
  });
  const s = await req('POST', '/api/servicos', {
    commandId: cmd(),
    nome: 'Banho',
    categoria: 'banho',
    tabela
  });
  expect(
    (
      await req('POST', '/api/gestao/escalas', {
        commandId: cmd(),
        profissionalId: 1,
        configurada: true,
        horarios: [{ dia: 4, inicio: 480, fim: 1020 }]
      })
    ).status
  ).toBe(200);
  const base = { petId: p.json.id, servicoId: s.json.id, profissionalId: 1 };
  expect(
    (await req('POST', '/api/agenda', { commandId: cmd(), ...base, inicio: '2026-12-03T22:00:00Z' })).status
  ).toBe(409);
  expect(
    (await req('POST', '/api/agenda', { commandId: cmd(), ...base, inicio: '2026-12-03T13:00:00Z' })).status
  ).toBe(200);
  const d = await req(
    'GET',
    '/api/gestao/dashboard?de=2026-12-03T03%3A00%3A00Z&ate=2026-12-04T03%3A00%3A00Z'
  );
  expect(d.status).toBe(200);
  expect(d.json.ocupacao[0].minutosDisponiveis).toBe(540);
  expect(d.json.ocupacao[0].minutosOcupados).toBe(90);
});
it('estatísticas locais são opt-in e podem ser apagadas', async () => {
  await configurar();
  expect((await req('GET', '/api/telemetria')).json.habilitada).toBe(false);
  const criar = (habilitada: boolean) => req('POST', '/api/telemetria', { commandId: cmd(), habilitada });
  expect((await criar(true)).status).toBe(200);
  expect((await req('GET', '/api/telemetria')).json.habilitada).toBe(true);
  expect((await criar(false)).status).toBe(200);
  expect((await req('GET', '/api/telemetria')).json).toEqual({ habilitada: false, contagens: [] });
});

describe('regularização de fiado e pacotes', () => {
  it('abate saldo de fiado antes de devolver dinheiro efetivamente recebido, inclusive após baixa', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', {
      commandId: cmd(),
      nome: 'Ana Fiado',
      telefone: '11988887777'
    });
    const p = await req('POST', '/api/erp/produtos', {
      commandId: cmd(),
      nome: 'Ração',
      unidade: 'kg',
      precoCentavos: 10000,
      minimo: 0
    });
    await req('POST', '/api/erp/caixa/abrir', { commandId: cmd(), valorCentavos: 0 });
    await req('POST', '/api/erp/estoque/entrada', {
      commandId: cmd(),
      produtoId: p.json.id,
      quantidade: 2000,
      custoCentavos: 4000,
      lote: 'F'
    });
    const v = await req('POST', '/api/erp/vendas', {
      commandId: cmd(),
      tutorId: t.json.id,
      itens: [{ produtoId: p.json.id, quantidade: 1000 }],
      pagamentos: [
        { forma: 'pix', valorCentavos: 3000 },
        { forma: 'fiado', valorCentavos: 7000 }
      ]
    });
    expect(v.status).toBe(200);
    const conta = (await req('GET', '/api/erp/contas')).json[0];
    expect(
      (
        await req('POST', '/api/erp/contas/' + conta.id + '/baixar', {
          commandId: cmd(),
          valorCentavos: 2000,
          forma: 'pix'
        })
      ).status
    ).toBe(200);
    const item = (await req('GET', '/api/erp/vendas/' + v.json.id)).json.itens[0].id;
    const d = {
      commandId: cmd(),
      motivo: 'Devolução parcial',
      itens: [{ itemId: item, quantidade: 600 }],
      pagamentos: [{ forma: 'pix', valorCentavos: 1000 }]
    };
    const a = await req('POST', '/api/erp/vendas/' + v.json.id + '/devolver', d);
    expect(a.status).toBe(200);
    expect(a.json.abatimentoCentavos).toBe(5000);
    expect(a.json.reembolsoCentavos).toBe(1000);
    expect((await req('POST', '/api/erp/vendas/' + v.json.id + '/devolver', d)).json.id).toBe(a.json.id);
    expect((await req('GET', '/api/erp/contas')).json[0].saldo).toBe(0);
    expect(
      (
        await req('POST', '/api/erp/contas/' + conta.id + '/baixar', {
          commandId: cmd(),
          valorCentavos: 1,
          forma: 'pix'
        })
      ).status
    ).toBe(409);
    const b = await req('POST', '/api/erp/vendas/' + v.json.id + '/devolver', {
      ...d,
      commandId: cmd(),
      itens: [{ itemId: item, quantidade: 400 }],
      pagamentos: [{ forma: 'pix', valorCentavos: 4000 }]
    });
    expect(b.status).toBe(200);
    expect((await req('GET', '/api/erp/produtos')).json[0].saldo).toBe(2000);
    expect((await req('GET', '/api/gestao/crm')).json[0].pontos).toBe(0);
  });
  it('reembolsa sessões não utilizadas de pacote sem reabrir atendimento', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G'
    });
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const pacote = await req('POST', '/api/pacotes', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      quantidade: 3,
      precoCentavos: 10001,
      validadeDias: 30,
      forma: 'pix'
    });
    const a = await req('POST', '/api/agenda', {
      commandId: cmd(),
      petId: p.json.id,
      servicoId: s.json.id,
      inicio: '2026-12-03T13:00:00Z'
    });
    for (const [para, revision] of [
      ['check_in', 1],
      ['em_banho', 2],
      ['pronto', 3],
      ['entregue', 4]
    ] as const)
      expect(
        (
          await req('POST', '/api/agenda/' + a.json.id + '/status', {
            commandId: cmd(),
            para,
            revision,
            ...(para === 'entregue' ? { acerto: 'pacote', pacoteId: pacote.json.id } : {})
          })
        ).status
      ).toBe(200);
    const d = { commandId: cmd(), quantidade: 2, motivo: 'Cancelar sessões restantes' };
    const x = await req('POST', '/api/pacotes/' + pacote.json.id + '/reembolso', d);
    expect(x.status).toBe(200);
    expect(x.json.valorCentavos).toBe(6667);
    expect((await req('POST', '/api/pacotes/' + pacote.json.id + '/reembolso', d)).json.id).toBe(x.json.id);
    expect((await req('GET', '/api/pacotes?petId=' + p.json.id)).json[0].saldo).toBe(0);
    expect(
      (
        await req('POST', '/api/pacotes/' + pacote.json.id + '/reembolso', {
          ...d,
          commandId: cmd(),
          quantidade: 1
        })
      ).status
    ).toBe(409);
    expect((await req('GET', '/api/gestao/crm')).json[0].pontos).toBe(33);
  });
});
it('gera PDFs locais autenticados, com cabeçalho e paginação', async () => {
  await configurar();
  const url = '/api/relatorios/financeiro.pdf?de=2026-12-01T00%3A00%3A00Z&ate=2027-01-01T00%3A00%3A00Z';
  expect((await app.inject({ url })).statusCode).toBe(401);
  const x = await app.inject({ url, headers: { cookie } });
  expect(x.statusCode).toBe(200);
  expect(x.headers['content-type']).toContain('application/pdf');
  expect(x.rawPayload.toString('latin1')).toMatch(/^%PDF-1\.4/);
  expect(x.rawPayload.toString('latin1')).toContain('%%EOF');
});

it('permite estorno de atendimento fiado sem criar saída de caixa indevida', async () => {
  await configurar();
  const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11988887777' });
  const p = await req('POST', '/api/pets', {
    commandId: cmd(),
    tutorId: t.json.id,
    nome: 'Thor',
    especie: 'cao',
    porte: 'G'
  });
  const s = await req('POST', '/api/servicos', {
    commandId: cmd(),
    nome: 'Banho',
    categoria: 'banho',
    tabela
  });
  const a = await req('POST', '/api/agenda', {
    commandId: cmd(),
    petId: p.json.id,
    servicoId: s.json.id,
    inicio: '2026-12-03T13:00:00Z'
  });
  for (const [para, revision] of [
    ['check_in', 1],
    ['em_banho', 2],
    ['pronto', 3],
    ['entregue', 4]
  ] as const)
    expect(
      (
        await req('POST', '/api/agenda/' + a.json.id + '/status', {
          commandId: cmd(),
          para,
          revision,
          ...(para === 'entregue' ? { acerto: 'conta_tutor' } : {})
        })
      ).status
    ).toBe(200);
  const payload = {
    commandId: cmd(),
    valorCentavos: 4000,
    motivo: 'Abatimento por cortesia',
    pagamentos: []
  };
  const r = await req('POST', '/api/agenda/' + a.json.id + '/reembolso', payload);
  expect(r.status).toBe(200);
  expect(r.json.abatimentoCentavos).toBe(4000);
  expect(r.json.reembolsoCentavos).toBe(0);
  expect((await req('GET', '/api/erp/contas')).json[0].saldo).toBe(3000);
  expect((db.prepare('SELECT COUNT(*) AS n FROM financeiro_mov').get() as { n: number }).n).toBe(0);
  const pdf = await app.inject({ url: '/api/relatorios/ordem/' + a.json.id + '.pdf', headers: { cookie } });
  expect(pdf.statusCode).toBe(200);
});
it('gera PDF com múltiplas páginas e offsets xref válidos, incluindo acentos', async () => {
  const { gerarPdf } = await import('../src/server/pdf.ts');
  const b = gerarPdf({
    loja: 'Pet São José',
    titulo: 'Relatório de teste',
    subtitulo: 'Dezembro',
    colunas: [{ titulo: 'Produto', largura: 511 }],
    registros: Array.from({ length: 100 }, (_, i) => ['Ração (tipo ' + i + ')'])
  });
  const t = b.toString('latin1');
  const n = Number(t.match(/\/Type \/Pages \/Count (\d+)/)?.[1]);
  expect(n).toBeGreaterThan(1);
  const offset = Number(t.match(/startxref\n(\d+)/)?.[1]);
  expect(t.slice(offset, offset + 4)).toBe('xref');
  const offsets = t
    .slice(offset)
    .split('\n')
    .slice(3, 3 + 5 + 2 * n);
  for (let i = 0; i < offsets.length; i++) {
    const off = Number(offsets[i]!.slice(0, 10));
    expect(t.slice(off, off + String(i + 1).length + 6)).toContain(i + 1 + ' 0 obj');
  }
  expect(t).toContain('Ração \\(tipo 0\\)');
});

it('pagina todo o catálogo sem truncar e encontra produto além da primeira página', async () => {
  await configurar();
  const insert = db.prepare(
    "INSERT INTO produto(id,nome,codigo,unidade,preco_centavos,minimo,categoria,marca,ativo) VALUES(?,?,?,'un',100,0,'','',1)"
  );
  db.exec('BEGIN');
  for (let i = 0; i < 10005; i++) insert.run('qa-' + i, 'Produto ' + String(i).padStart(5, '0'), 'COD' + i);
  db.exec('COMMIT');
  const first = await app.inject({ url: '/api/erp/produtos?pagina=1&porPagina=100', headers: { cookie } });
  expect(first.statusCode).toBe(200);
  expect(first.json()).toHaveLength(100);
  expect(first.headers['x-total-count']).toBe('10005');
  const last = await app.inject({ url: '/api/erp/produtos?pagina=101&porPagina=100', headers: { cookie } });
  expect(last.json()).toHaveLength(5);
  expect(last.json()[4].codigo).toBe('COD10004');
  const search = await app.inject({
    url: '/api/erp/produtos?busca=COD10004&porPagina=10',
    headers: { cookie }
  });
  expect(search.json()).toHaveLength(1);
  expect(search.json()[0].codigo).toBe('COD10004');
});

describe('busca global e lembretes', () => {
  it('exige sessão, limita resultados por grupo e respeita perfil banhista', async () => {
    expect((await req('GET', '/api/busca-global?q=Thor', undefined, '')).status).toBe(401);
    await configurar();
    const t = await req('POST', '/api/tutores', {
      commandId: cmd(),
      nome: 'Ana Busca',
      telefone: '11988887777',
      consentimentoWhatsapp: false
    });
    expect(t.status).toBe(200);
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Thor',
      especie: 'cao',
      porte: 'G',
      nascimento: '2020-12-03'
    });
    expect(p.status).toBe(200);
    const achou = await req('GET', '/api/busca-global?q=11988887777');
    expect(achou.status).toBe(200);
    expect(achou.json.pets[0].nome).toBe('Thor');
    expect(achou.json.tutores[0].nome).toBe('Ana Busca');
    expect((await req('GET', '/api/busca-global?q=%25')).json.pets).toEqual([]);
    expect((await req('GET', '/api/hoje/lembretes?dia=2026-12-03')).json.aniversarios[0].nome).toBe('Thor');
    const novo = await req('POST', '/api/usuarios', {
      commandId: cmd(),
      nome: 'Banhista Busca',
      login: 'banhista-busca',
      senha: SENHA,
      perfil: 'banhista'
    });
    expect(novo.status).toBe(200);
    const login = await req('POST', '/api/login', { login: 'banhista-busca', senha: SENHA }, '');
    const c = extrairCookie(login.setCookie);
    const restrito = await req('GET', '/api/busca-global?q=Thor', undefined, c);
    expect(restrito.json.pets).toEqual([]);
    expect(restrito.json.tutores).toEqual([]);
    expect(restrito.json.produtos).toEqual([]);
    expect(restrito.json.agendamentos).toEqual([]);
    expect((await req('GET', '/api/hoje/lembretes?dia=2026-12-03', undefined, c)).status).toBe(403);
  });
});

describe('recursos operacionais UI', () => {
  it('CPF opcional validado, busca por homônimos e expansão sem expor CPF no resultado', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', {
      commandId: cmd(),
      nome: 'Ana CPF',
      telefone: '11911112222',
      cpf: '529.982.247-25'
    });
    expect(t.status).toBe(200);
    expect((await req('GET', '/api/tutores/' + t.json.id)).json.cpf).toBe('52998224725');
    expect(
      (
        await req('POST', '/api/tutores', {
          commandId: cmd(),
          nome: 'Inválido',
          telefone: '11911112223',
          cpf: '11111111111'
        })
      ).status
    ).toBe(400);
    for (let i = 0; i < 10; i++)
      expect(
        (
          await req('POST', '/api/pets', {
            commandId: cmd(),
            tutorId: t.json.id,
            nome: 'Thor',
            especie: 'cao',
            porte: 'P'
          })
        ).status
      ).toBe(200);
    const inicial = await req('GET', '/api/busca-global?q=52998224725');
    expect(inicial.json.pets).toHaveLength(8);
    const mais = await req('GET', '/api/busca-global?q=52998224725&limite=24');
    expect(mais.json.pets).toHaveLength(10);
    expect(mais.json.tutores[0].cpf).toBeUndefined();
  });
  it('registra, edita, arquiva vacina e evita lembrete de dose anterior', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11911112222' });
    const p = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: t.json.id,
      nome: 'Luna',
      especie: 'cao',
      porte: 'P'
    });
    const url = '/api/pets/' + p.json.id + '/vacinas';
    expect(
      (
        await req('POST', url, {
          commandId: cmd(),
          nome: 'V10',
          aplicacao: '2026-01-01',
          proxima: '2025-12-31'
        })
      ).status
    ).toBe(400);
    const v = await req('POST', url, {
      commandId: cmd(),
      nome: 'V10',
      aplicacao: '2026-01-01',
      proxima: '2026-12-10'
    });
    expect(v.status).toBe(200);
    expect((await req('GET', '/api/hoje/lembretes?dia=2026-12-03')).json.vacinas).toHaveLength(1);
    const n = await req('POST', url, {
      commandId: cmd(),
      nome: 'V10',
      aplicacao: '2026-12-02',
      proxima: '2027-12-02'
    });
    expect(n.status).toBe(200);
    expect((await req('GET', '/api/hoje/lembretes?dia=2026-12-03')).json.vacinas).toHaveLength(0);
    expect(
      (
        await req('POST', url, {
          commandId: cmd(),
          vacinaId: n.json.id,
          nome: 'V10',
          aplicacao: '2026-12-02',
          proxima: '2027-12-03'
        })
      ).status
    ).toBe(200);
    expect((await req('POST', url + '/arquivar', { commandId: cmd(), vacinaId: v.json.id })).status).toBe(
      200
    );
    expect((await req('GET', url)).json).toHaveLength(1);
    expect((await req('GET', url, undefined, '')).status).toBe(401);
  });
  it('bloqueia conflito de estação inclusive na recorrência e reagendamento', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', { commandId: cmd(), nome: 'Ana', telefone: '11911112222' });
    const pets = [];
    for (const nome of ['Luna', 'Thor'])
      pets.push(
        (
          await req('POST', '/api/pets', {
            commandId: cmd(),
            tutorId: t.json.id,
            nome,
            especie: 'cao',
            porte: 'P'
          })
        ).json.id
      );
    const s = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho',
      categoria: 'banho',
      tabela
    });
    const est = await req('POST', '/api/estacoes', {
      commandId: cmd(),
      nome: 'Banheira 1',
      tipo: 'banheira'
    });
    expect(est.status).toBe(200);
    const criar = (petId: number, inicio: string) =>
      req('POST', '/api/agenda', {
        commandId: cmd(),
        petId,
        servicoId: s.json.id,
        estacaoId: est.json.id,
        inicio
      });
    const a = await criar(pets[0], '2026-12-03T13:00:00Z');
    expect(a.status).toBe(200);
    expect((await criar(pets[1], '2026-12-03T13:30:00Z')).status).toBe(409);
    const livre = await criar(pets[1], '2026-12-03T14:00:00Z');
    expect(livre.status).toBe(200);
    expect(
      (
        await req('POST', '/api/agenda/' + livre.json.id + '/reagendar', {
          commandId: cmd(),
          revision: 1,
          inicio: '2026-12-03T13:00:00Z',
          profissionalId: null
        })
      ).status
    ).toBe(409);
    expect(
      (
        await req('POST', '/api/estacoes', {
          commandId: cmd(),
          id: est.json.id,
          nome: 'Banheira 1',
          tipo: 'banheira',
          ativa: false
        })
      ).status
    ).toBe(409);
    expect(
      (await req('POST', '/api/lembretes/config', { commandId: cmd(), diasBanho: 20, diasVacina: 10 })).status
    ).toBe(200);
    expect((await req('GET', '/api/lembretes/config')).json).toEqual({ diasBanho: 20, diasVacina: 10 });
  });
});

it('audita acesso anônimo em todas as rotas estáticas protegidas declaradas no servidor', async () => {
  await configurar();
  const pasta = join(import.meta.dirname, '../src/server');
  const rotas = new Set<string>();
  for (const p of readdirSync(pasta).filter((p) => p.endsWith('.ts'))) {
    const c = readFileSync(join(pasta, p), 'utf8');
    for (const match of c.matchAll(/app\.(get|post)\(\s*['"]([^'"]+)['"]/g)) {
      const metodo = match[1]?.toUpperCase(),
        rota = match[2];
      if (rota?.startsWith('/api/') && metodo) rotas.add(metodo + ' ' + rota);
    }
  }
  const publicas = new Set([
    'GET /api/estado',
    'POST /api/login',
    'POST /api/logout',
    'POST /api/setup',
    'POST /api/parear',
    'POST /api/comercial/ativar'
  ]);
  const excecoes: string[] = [];
  for (const r of rotas) {
    if (publicas.has(r)) continue;
    const [method, path] = r.split(' ');
    if (!path || !method) continue;
    const url = path.replace(/:[a-zA-Z_][a-zA-Z0-9_]*/g, '1');
    // Rotas montadas apenas em LAN e edições opcionais retornam 404 na instância local.
    const res = await app.inject({
      method: method as 'GET' | 'POST',
      url,
      ...(method === 'POST' ? { payload: {} } : {})
    });
    if (![401, 403, 404].includes(res.statusCode)) excecoes.push(r + ' → ' + res.statusCode);
  }
  expect(rotas.size).toBeGreaterThan(70);
  expect(excecoes).toEqual([]);
});

describe('reservas por etapa e secagem', () => {
  it('compartilha estações em intervalos distintos, impede conflitos, exige secagem reservada e preserva reagendamento', async () => {
    await configurar();
    const t = await req('POST', '/api/tutores', {
      commandId: cmd(),
      nome: 'Tutor etapas',
      telefone: '11911112222'
    });
    const pets: number[] = [];
    for (const nome of ['Luna', 'Thor', 'Mel'])
      pets.push(
        (
          await req('POST', '/api/pets', {
            commandId: cmd(),
            tutorId: t.json.id,
            nome,
            especie: 'cao',
            porte: 'P'
          })
        ).json.id
      );
    const servico = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho e tosa',
      categoria: 'banho_tosa',
      tabela
    });
    const ids: number[] = [];
    for (const [nome, tipo] of [
      ['Banheira A', 'banheira'],
      ['Secador A', 'secador'],
      ['Mesa A', 'mesa']
    ]) {
      const est = await req('POST', '/api/estacoes', { commandId: cmd(), nome, tipo });
      expect(est.status).toBe(200);
      ids.push(est.json.id);
    }
    const etapas = [
      { etapa: 'em_banho', estacaoId: ids[0], inicioMin: 0, duracaoMin: 20 },
      { etapa: 'em_secagem', estacaoId: ids[1], inicioMin: 20, duracaoMin: 20 },
      { etapa: 'em_tosa', estacaoId: ids[2], inicioMin: 40, duracaoMin: 20 }
    ];
    const criar = (petId: number, inicio: string, reservas = etapas) =>
      req('POST', '/api/agenda', { commandId: cmd(), petId, servicoId: servico.json.id, inicio, reservas });
    const a = await criar(pets[0] ?? 0, '2026-12-03T13:00:00Z');
    expect(a.status).toBe(200);
    const b = await criar(pets[1] ?? 0, '2026-12-03T13:20:00Z');
    expect(b.status).toBe(200);
    expect((await criar(pets[2] ?? 0, '2026-12-03T13:10:00Z')).status).toBe(409);
    expect(
      (
        await criar(
          pets[2] ?? 0,
          '2026-12-03T15:00:00Z',
          etapas.slice(0, 2).map((r, i) => (i === 0 ? { ...r, duracaoMin: 45 } : r))
        )
      ).status
    ).toBe(400);
    expect(
      (
        await req('POST', '/api/agenda/' + b.json.id + '/reagendar', {
          commandId: cmd(),
          revision: 1,
          inicio: '2026-12-03T13:10:00Z',
          profissionalId: null
        })
      ).status
    ).toBe(409);
    expect(
      (
        await req('POST', '/api/agenda', {
          commandId: cmd(),
          petId: pets[2] ?? 0,
          servicoId: servico.json.id,
          inicio: '2026-12-03T13:00:00Z',
          estacaoId: ids[0]
        })
      ).status
    ).toBe(409);
    expect(
      (
        await criar(
          pets[2] ?? 0,
          '2026-12-03T15:00:00Z',
          etapas.map((r) => ({ ...r, estacaoId: ids[2] }))
        )
      ).status
    ).toBe(400);
    const nova = await req('POST', '/api/agenda/' + b.json.id + '/reagendar', {
      commandId: cmd(),
      revision: 1,
      inicio: '2026-12-03T13:25:00Z',
      profissionalId: null
    });
    expect(nova.status).toBe(200);
    expect(nova.json.reservas[0].inicio).toBe('2026-12-03T13:25:00.000Z');
    const lista = await req('GET', '/api/agenda?de=2026-12-03T00:00:00Z&ate=2026-12-04T00:00:00Z');
    expect(lista.json[0].reservas).toHaveLength(3);
    const mudar = (id: number, para: string, revision: number) =>
      req('POST', '/api/agenda/' + id + '/status', { commandId: cmd(), para, revision });
    expect((await mudar(a.json.id, 'check_in', 1)).status).toBe(200);
    expect((await mudar(a.json.id, 'em_banho', 2)).status).toBe(200);
    expect((await mudar(a.json.id, 'em_tosa', 3)).status).toBe(409);
    expect((await mudar(b.json.id, 'check_in', 2)).status).toBe(200);
    expect((await mudar(b.json.id, 'em_banho', 3)).status).toBe(409);
    expect((await mudar(a.json.id, 'em_secagem', 3)).status).toBe(200);
    expect((await mudar(b.json.id, 'em_banho', 3)).status).toBe(200);
    expect((await mudar(b.json.id, 'em_secagem', 4)).status).toBe(409);
    expect((await mudar(a.json.id, 'em_tosa', 4)).status).toBe(200);
    expect((await mudar(b.json.id, 'em_secagem', 4)).status).toBe(200);
  });
});

describe('exceções de calendário', () => {
  it('bloqueia feriado da unidade e folga do profissional, informa agendamentos existentes e libera ao remover', async () => {
    await configurar();
    const servico = await req('POST', '/api/servicos', {
      commandId: cmd(),
      nome: 'Banho feriado',
      categoria: 'banho',
      tabela
    });
    const tutor = await req('POST', '/api/tutores', {
      commandId: cmd(),
      nome: 'Tutor feriado',
      telefone: '11955554444'
    });
    const pet = await req('POST', '/api/pets', {
      commandId: cmd(),
      tutorId: tutor.json.id,
      nome: 'Pipoca',
      especie: 'cao',
      porte: 'P'
    });
    const banhista = await req('POST', '/api/usuarios', {
      commandId: cmd(),
      nome: 'Banhista folga',
      login: 'folga',
      senha: SENHA,
      perfil: 'banhista'
    });
    const agendar = (inicio: string, profissionalId?: number) =>
      req('POST', '/api/agenda', {
        commandId: cmd(),
        petId: pet.json.id,
        servicoId: servico.json.id,
        inicio,
        ...(profissionalId ? { profissionalId } : {})
      });

    const existente = await agendar('2026-12-25T13:00:00Z');
    expect(existente.status).toBe(200);

    const feriado = await req('POST', '/api/gestao/excecoes', {
      commandId: cmd(),
      motivo: 'Natal',
      inicio: '2026-12-25T03:00:00Z',
      fim: '2026-12-26T03:00:00Z'
    });
    expect(feriado.status).toBe(200);
    expect(feriado.json.agendamentosExistentes).toBe(1);

    const recusado = await agendar('2026-12-25T16:00:00Z');
    expect(recusado.status).toBe(409);
    expect(recusado.json.mensagem ?? recusado.json.erro ?? '').toContain('Natal');
    expect((await agendar('2026-12-27T13:00:00Z')).status).toBe(200);

    const folga = await req('POST', '/api/gestao/excecoes', {
      commandId: cmd(),
      motivo: 'Folga combinada',
      profissionalId: banhista.json.id,
      inicio: '2026-12-28T11:00:00Z',
      fim: '2026-12-28T20:00:00Z'
    });
    expect(folga.status).toBe(200);
    expect(folga.json.agendamentosExistentes).toBe(0);
    expect((await agendar('2026-12-28T13:00:00Z', banhista.json.id)).status).toBe(409);
    expect((await agendar('2026-12-28T13:00:00Z')).status).toBe(200);

    const lista = await req('GET', '/api/agenda/excecoes?de=2026-12-01T00:00:00Z&ate=2026-12-31T00:00:00Z');
    expect(lista.status).toBe(200);
    expect(lista.json.map((e: { motivo: string }) => e.motivo)).toEqual(['Natal', 'Folga combinada']);

    const remocao = await req('POST', '/api/gestao/excecoes/' + feriado.json.id + '/remover', {
      commandId: cmd()
    });
    expect(remocao.status).toBe(200);
    expect((await agendar('2026-12-25T16:00:00Z')).status).toBe(200);

    const login = await req('POST', '/api/login', { login: 'folga', senha: SENHA }, '');
    const comoBanhista = extrairCookie(login.setCookie);
    expect(
      (
        await req(
          'GET',
          '/api/agenda/excecoes?de=2026-12-01T00:00:00Z&ate=2026-12-31T00:00:00Z',
          undefined,
          comoBanhista
        )
      ).status
    ).toBe(200);
    expect(
      (
        await req(
          'POST',
          '/api/gestao/excecoes',
          {
            commandId: cmd(),
            motivo: 'Sem permissão',
            inicio: '2026-12-29T11:00:00Z',
            fim: '2026-12-29T20:00:00Z'
          },
          comoBanhista
        )
      ).status
    ).toBe(403);
  });
});
