import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { expect, it } from 'vitest';
import { abrirBanco } from '../src/server/db.ts';
import { criarApp } from '../src/server/app.ts';

it('reconcilia 1500 vendas reais, estoque, caixa, fiado, devoluções e paginação', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'petshop-volume-'));
  const db = abrirBanco(join(dir, 'volume.sqlite'));
  const app = await criarApp({ db, dataDir: dir });
  let cookie = '';
  const tempos: number[] = [];
  const inicio = Date.now();
  try {
    const setup = await app.inject({
      method: 'POST',
      url: '/api/setup',
      payload: { nome: 'QA', login: 'admin', senha: 'banho e tosa 2026', nomeLoja: 'Pet Volume QA' }
    });
    expect(setup.statusCode).toBe(200);
    cookie = String(setup.headers['set-cookie']).split(';')[0]!;
    async function post<T>(url: string, dados: object, commandId = randomUUID() as string) {
      const t = performance.now();
      const r = await app.inject({
        method: 'POST',
        url,
        headers: { cookie },
        payload: { commandId, ...dados }
      });
      if (url === '/api/erp/vendas') tempos.push(performance.now() - t);
      expect(r.statusCode, url + ': ' + r.body).toBe(200);
      return r.json<T>();
    }
    async function get<T>(url: string) {
      const r = await app.inject({ url, headers: { cookie } });
      expect(r.statusCode, url + ': ' + r.body).toBe(200);
      return r.json<T>();
    }
    async function paginas<T extends { id: string | number }>(url: string, total: number) {
      const itens: T[] = [];
      for (let p = 1; p <= Math.ceil(total / 100) + 1; p++) {
        const r = await app.inject({ url: url + '?pagina=' + p + '&porPagina=100', headers: { cookie } });
        expect(r.statusCode).toBe(200);
        expect(r.headers['x-total-count']).toBe(String(total));
        itens.push(...r.json<T[]>());
      }
      expect(itens).toHaveLength(total);
      expect(new Set(itens.map((x) => x.id)).size).toBe(total);
      return itens;
    }

    const tutores: number[] = [];
    for (let i = 0; i < 300; i++) {
      const t = await post<{ id: number }>('/api/tutores', {
        nome: 'Tutor QA ' + i,
        telefone: '119' + String(80000000 + i)
      });
      tutores.push(t.id);
    }
    for (let i = 0; i < 450; i++) {
      await post('/api/pets', {
        tutorId: tutores[i % tutores.length],
        nome: 'Pet QA ' + i,
        especie: 'cao',
        porte: 'M'
      });
    }
    await paginas('/api/pets', 450);
    expect((await get<{ total: number }>('/api/tutores?porPagina=100')).total).toBe(300);

    const produtos: { id: string; preco: number; saldo: number }[] = [];
    for (let i = 0; i < 200; i++) {
      const preco = 1000 + i * 10;
      const p = await post<{ id: string }>('/api/erp/produtos', {
        nome: 'Produto QA ' + String(i).padStart(3, '0'),
        codigo: 'QA-' + i,
        unidade: 'un',
        precoCentavos: preco,
        minimo: 5
      });
      produtos.push({ id: p.id, preco, saldo: 1000 });
      await post('/api/erp/estoque/entrada', {
        produtoId: p.id,
        quantidade: 1000,
        custoCentavos: 500000,
        lote: 'QA-' + i
      });
    }
    await post('/api/erp/caixa/abrir', { valorCentavos: 10000 });

    let entradas = 0;
    let saidas = 0;
    let dinheiro = 10000;
    let recebiveis = 0;
    let movimentos = 0;
    const vendas = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      const a = produtos[i % 80]!;
      const b = produtos[(i + 17) % 80]!;
      const total = a.preco * 2 + b.preco;
      const modo = i % 10;
      const forma = modo === 0 ? 'dinheiro' : modo === 3 ? 'fiado' : modo === 5 ? 'cartao' : 'pix';
      const pagamentos =
        modo === 4
          ? [
              { forma: 'dinheiro', valorCentavos: 500 },
              { forma: 'pix', valorCentavos: total - 500 }
            ]
          : [{ forma, valorCentavos: total }];
      const payload = {
        tutorId: tutores[i % tutores.length],
        itens: [
          { produtoId: a.id, quantidade: 2 },
          { produtoId: b.id, quantidade: 1 }
        ],
        pagamentos
      };
      const commandId = randomUUID();
      const v = await post<{ id: string; totalCentavos: number }>('/api/erp/vendas', payload, commandId);
      expect(v.totalCentavos).toBe(total);
      expect(vendas.has(v.id)).toBe(false);
      vendas.add(v.id);
      a.saldo -= 2;
      b.saldo--;
      for (const pg of pagamentos) {
        if (pg.forma === 'fiado') continue;
        entradas += pg.valorCentavos;
        movimentos++;
        if (pg.forma === 'dinheiro') dinheiro += pg.valorCentavos;
      }
      if (i % 25 === 0) {
        const repetida = await post<{ id: string }>('/api/erp/vendas', payload, commandId);
        expect(repetida.id).toBe(v.id);
      }
      if (modo === 1) {
        await post('/api/erp/vendas/' + v.id + '/estornar', { motivo: 'Estorno QA integral' });
        a.saldo += 2;
        b.saldo++;
        saidas += total;
        movimentos++;
      }
      if (modo === 2) {
        const detalhe = await get<{ itens: { id: string; produto_id: string }[] }>('/api/erp/vendas/' + v.id);
        const item = detalhe.itens.find((x) => x.produto_id === a.id)!;
        await post('/api/erp/vendas/' + v.id + '/devolver', {
          motivo: 'Devolução QA parcial',
          itens: [{ itemId: item.id, quantidade: 1 }],
          pagamentos: [{ forma: 'pix', valorCentavos: a.preco }]
        });
        a.saldo++;
        saidas += a.preco;
        movimentos++;
      }
      if (modo === 3) {
        const conta = db.prepare('SELECT id FROM conta WHERE origem=?').get(v.id) as { id: string };
        const metade = Math.floor(total / 2);
        const baixa = await post<{ saldo: number }>('/api/erp/contas/' + conta.id + '/baixar', {
          forma: 'pix',
          valorCentavos: metade
        });
        expect(baixa.saldo).toBe(total - metade);
        entradas += metade;
        recebiveis += total - metade;
        movimentos++;
      }
    }

    const lista = await paginas<{ id: string }>('/api/erp/vendas', 1500);
    expect(new Set(lista.map((x) => x.id))).toEqual(vendas);
    const estoque = await paginas<{ id: string; saldo: number }>('/api/erp/produtos', 200);
    const esperados = new Map(produtos.map((p) => [p.id, p.saldo]));
    for (const p of estoque) expect(p.saldo).toBe(esperados.get(p.id));
    const contas = await paginas<{ id: string; saldo: number }>('/api/erp/contas', 150);
    expect(contas.reduce((n, c) => n + c.saldo, 0)).toBe(recebiveis);
    const financeiro = await paginas<{ id: string; valor: number }>('/api/erp/financeiro', movimentos);
    expect(financeiro.reduce((n, m) => n + m.valor, 0)).toBe(entradas - saidas);
    const caixa = await get<{ esperadoCentavos: number }>('/api/erp/caixa');
    expect(caixa.esperadoCentavos).toBe(dinheiro);
    const periodo =
      '?de=' + new Date(inicio - 1000).toISOString() + '&ate=' + new Date(Date.now() + 60000).toISOString();
    const dashboard = await get<{ financeiro: { entradas: number; saidas: number } }>(
      '/api/gestao/dashboard' + periodo
    );
    expect(dashboard.financeiro).toEqual({ entradas, saidas });
    const fechamento = await post<{ diferenca: number }>('/api/erp/caixa/fechar', {
      valorCentavos: dinheiro
    });
    expect(fechamento.diferenca).toBe(0);
    expect(db.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    const ordenados = tempos.toSorted((a, b) => a - b);
    console.info(
      JSON.stringify({
        vendas: vendas.size,
        entradas,
        saidas,
        recebiveis,
        dinheiro,
        movimentos,
        duracaoMs: Date.now() - inicio,
        vendaP95Ms: ordenados[Math.ceil(ordenados.length * 0.95) - 1],
        vendaMaxMs: ordenados.at(-1)
      })
    );
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 120000);
