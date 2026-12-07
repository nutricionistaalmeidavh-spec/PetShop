import { expect, test, type APIResponse } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('volume real no Chromium: vendas, catálogo, agenda e concorrência', async ({ browser }, info) => {
  // No CI o volume completo leva perto de 5 min; a folga evita falha por tempo sem afrouxar as verificações.
  test.setTimeout(480000);
  const dir = mkdtempSync(join(tmpdir(), 'petshop-volume-ui-'));
  const port = await new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const a = s.address();
      const p = typeof a === 'object' && a ? a.port : 0;
      s.close(() => resolve(p));
    });
  });
  const url = 'http://127.0.0.1:' + port;
  const server = spawn(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    ['--filter', '@petshop/desktop', 'run', 'servidor'],
    {
      env: {
        ...process.env,
        PETSHOP_DATA_DIR: dir,
        PETSHOP_PORT: String(port),
        PETSHOP_HOST: '127.0.0.1'
      },
      stdio: 'ignore',
      shell: process.platform === 'win32',
      detached: process.platform !== 'win32'
    }
  );
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    await expect
      .poll(
        async () => {
          try {
            return (await fetch(url + '/api/estado')).status;
          } catch {
            return 0;
          }
        },
        { timeout: 30000 }
      )
      .toBe(200);
    const page = await context.newPage();
    const request = page.request;
    async function post<T>(path: string, data: object, commandId = randomUUID() as string): Promise<T> {
      const r = await request.post(url + path, { data: { commandId, ...data } });
      expect(r.status(), path + ': ' + (r.ok() ? '' : await r.text())).toBe(200);
      const result = (await r.json()) as T;
      await r.dispose();
      return result;
    }
    async function get<T>(path: string): Promise<T> {
      const r = await request.get(url + path);
      expect(r.status(), path).toBe(200);
      const result = (await r.json()) as T;
      await r.dispose();
      return result;
    }
    async function batch<T>(n: number, fn: (i: number) => Promise<T>) {
      const result: T[] = [];
      for (let i = 0; i < n; i += 20) {
        result.push(...(await Promise.all(Array.from({ length: Math.min(20, n - i) }, (_, j) => fn(i + j)))));
      }
      return result;
    }
    function at<T>(items: T[], i: number): T {
      const item = items[i];
      if (item === undefined) throw new Error('Registro ausente: ' + i);
      return item;
    }
    const code = (i: number) => String(i).padStart(5, '0');
    await post('/api/setup', {
      nome: 'QA Volume',
      login: 'admin',
      senha: 'banho e tosa 2026',
      nomeLoja: 'PetShop Volume QA'
    });
    const seedStart = Date.now();
    const tutores = await batch(3000, (i) =>
      post<{ id: number }>('/api/tutores', {
        nome: 'Tutor Volume ' + code(i),
        telefone: '119' + String(80000000 + i)
      })
    );
    const pets = await batch(5000, (i) =>
      post<{ id: number }>('/api/pets', {
        tutorId: at(tutores, i % tutores.length).id,
        nome: 'Pet Volume ' + code(i),
        especie: 'cao',
        porte: 'M'
      })
    );
    const produtos = await batch(5000, (i) =>
      post<{ id: string }>('/api/erp/produtos', {
        nome: 'Produto Volume ' + code(i),
        codigo: 'VOL-' + code(i),
        unidade: 'un',
        precoCentavos: 1000,
        minimo: 0
      })
    );
    await batch(5000, (i) =>
      post('/api/erp/estoque/entrada', {
        produtoId: at(produtos, i).id,
        quantidade: i === 4998 ? 1 : 100,
        custoCentavos: 5000,
        lote: 'VOL-' + code(i)
      })
    );
    await post('/api/erp/caixa/abrir', { valorCentavos: 10000 });
    const venda = (i: number) => ({
      tutorId: at(tutores, i % tutores.length).id,
      itens: [{ produtoId: at(produtos, i % 4998).id, quantidade: 1 }],
      pagamentos: [{ forma: 'pix', valorCentavos: 1000 }]
    });
    const latencias: number[] = [];
    const vendas = await batch(10000, async (i) => {
      const t = performance.now();
      const v = await post<{ id: string; totalCentavos: number }>('/api/erp/vendas', venda(i));
      latencias.push(performance.now() - t);
      expect(v.totalCentavos).toBe(1000);
      return v.id;
    });
    expect(new Set(vendas).size).toBe(10000);
    const commandId = randomUUID();
    const repetidas = await batch(20, () => post<{ id: string }>('/api/erp/vendas', venda(0), commandId));
    expect(new Set(repetidas.map((v) => v.id)).size).toBe(1);
    expect(vendas).not.toContain(at(repetidas, 0).id);
    const disputa = await batch(20, () =>
      request.post(url + '/api/erp/vendas', {
        data: {
          ...venda(0),
          commandId: randomUUID(),
          itens: [{ produtoId: at(produtos, 4998).id, quantidade: 1 }]
        }
      })
    );
    expect(disputa.filter((r) => r.status() === 200)).toHaveLength(1);
    expect(disputa.filter((r) => r.status() === 409)).toHaveLength(19);
    await Promise.all(disputa.map((r: APIResponse) => r.dispose()));
    const saldo = await get<{ saldo: number }[]>('/api/erp/produtos?codigo=VOL-04998');
    expect(at(saldo, 0).saldo).toBe(0);
    const servico = await post<{ id: number }>('/api/servicos', {
      nome: 'Banho Volume',
      categoria: 'banho',
      tabela: Object.fromEntries(
        ['P', 'M', 'G', 'GG'].map((p) => [p, { precoCentavos: 4000, duracaoMin: 30 }])
      )
    });
    await batch(2000, (i) => {
      const inicio = new Date();
      inicio.setDate(inicio.getDate() - (i % 30));
      inicio.setHours(8 + (i % 10), 0, 0, 0);
      return post('/api/agenda', {
        petId: at(pets, i).id,
        servicoId: servico.id,
        inicio: inicio.toISOString()
      });
    });
    const ordenadas = latencias.sort((a, b) => a - b);
    console.info(
      'VOLUME_HTTP ' +
        JSON.stringify({
          seedMs: Date.now() - seedStart,
          vendas: 10002,
          produtos: produtos.length,
          tutores: tutores.length,
          pets: pets.length,
          agendamentos: 2000,
          concorrencia: 20,
          p95Ms: ordenadas[Math.ceil(ordenadas.length * 0.95) - 1],
          maxMs: ordenadas.at(-1)
        })
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('response', (r) => {
      if (r.status() >= 500) errors.push(r.status() + ' ' + r.url());
    });
    await page.addInitScript(() => {
      const w = window as Window & { qaLongTasks: number[] };
      w.qaLongTasks = [];
      if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
        new PerformanceObserver((list) => {
          w.qaLongTasks.push(...list.getEntries().map((e) => e.duration));
        }).observe({ type: 'longtask', buffered: true });
      }
    });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    await page.goto(url);
    const nav = page.getByRole('navigation', { name: 'Menu principal' });
    await expect(nav).toBeVisible();
    const metrics: Record<string, number>[] = [];
    async function measure(name: string, action: () => Promise<void>) {
      const start = performance.now();
      await action();
      const elapsed = performance.now() - start;
      const m = await cdp.send('Performance.getMetrics');
      const values = Object.fromEntries(m.metrics.map((v) => [v.name, v.value]));
      metrics.push({
        ms: elapsed,
        heapBytes: values.JSHeapUsedSize ?? 0,
        nodes: values.Nodes ?? 0,
        taskSeconds: values.TaskDuration ?? 0
      });
      console.info('VOLUME_UI ' + name + ' ' + JSON.stringify(metrics.at(-1)));
      await page.screenshot({ path: info.outputPath(name + '.png') });
    }
    await measure('agenda-dia', async () => {
      await nav.getByRole('button', { name: 'Agenda', exact: true }).click();
      await expect(page.getByTestId('agendamento')).toHaveCount(67);
    });
    await measure('agenda-semana', async () => {
      await page.getByLabel('Período', { exact: true }).selectOption('7');
      await expect(page.getByRole('region', { name: 'Grade semanal por horário' })).toBeVisible();
    });
    await measure('agenda-mes', async () => {
      await page.getByLabel('Período', { exact: true }).selectOption('30');
      await expect(page.getByRole('region', { name: 'Grade mensal da agenda' })).toBeVisible();
    });
    await measure('agenda-mes-anterior', async () => {
      await page.getByRole('button', { name: 'Mês anterior' }).click();
      await expect(page.getByRole('region', { name: 'Grade mensal da agenda' })).toBeVisible();
    });
    await measure('tutores', async () => {
      await nav.getByRole('button', { name: 'Tutores', exact: true }).click();
      await expect(page.getByText(/3000 tutores/)).toBeVisible();
      await page.getByRole('button', { name: 'Próxima', exact: true }).click();
      await expect(page.getByText(/Página 2 de/)).toBeVisible();
    });
    await measure('busca-tutor', async () => {
      await page.getByRole('textbox', { name: 'Buscar' }).fill('Tutor Volume 02999');
      await expect(page.getByRole('button', { name: 'Tutor Volume 02999', exact: true })).toBeVisible();
    });
    await measure('estoque', async () => {
      await nav.getByRole('button', { name: 'Estoque', exact: true }).click();
      const estoque = page.locator('main .pagina:visible');
      // Lotes e movimentações têm paginador próprio e ambos podem mostrar 5000 registros:
      // o contador conferido é o de lotes, o primeiro da seção.
      const lotes = estoque
        .locator('section')
        .filter({ has: page.getByRole('heading', { name: 'Lotes e validade' }) });
      await expect(
        lotes
          .getByRole('status')
          .filter({ hasText: /5000 registro/ })
          .first()
      ).toBeVisible();
      await page.getByLabel('Buscar produto no estoque').fill('Produto Volume 04999');
      await expect(page.getByRole('cell', { name: 'Produto Volume 04999', exact: true })).toBeVisible();
    });
    const recent = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Vendas recentes' }) });
    await measure('pdv-vendas', async () => {
      await nav.getByRole('button', { name: 'PDV', exact: true }).click();
      await expect(page.getByText(/10002 registro/)).toBeVisible();
      await page
        .getByText(/10002 registro/)
        .locator('..')
        .getByRole('button', { name: 'Próxima' })
        .click();
      await expect(page.getByText(/Página 2 de .*10002 registro/)).toBeVisible();
      await recent.last().getByRole('button', { name: 'Comprovante', exact: true }).first().click();
      await expect(page.getByRole('heading', { name: 'Comprovante não fiscal' })).toBeVisible();
    });
    await measure('pdv-nova-venda', async () => {
      const busca = page.getByRole('textbox', { name: 'Produto / código de barras (F2)' });
      await busca.fill('VOL-04999');
      await busca.press('Enter');
      await expect(page.getByRole('heading', { name: /Total: R\$\s?10,00/ })).toBeVisible();
      await page.getByLabel('Valor (F6)').fill('10');
      await page.getByRole('button', { name: 'Adicionar pagamento', exact: true }).click();
      await page.getByRole('button', { name: 'Finalizar venda (F8)', exact: true }).click();
      await expect(page.getByText(/10003 registro/)).toBeVisible();
    });
    await measure('financeiro', async () => {
      await nav.getByRole('button', { name: 'Financeiro', exact: true }).click();
      const financeiro = page.locator('main .pagina:visible');
      await expect(financeiro.getByText(/10003 registro/)).toBeVisible();
      await financeiro
        .getByText(/10003 registro/)
        .locator('..')
        .getByRole('button', { name: 'Próxima' })
        .click();
      await expect(financeiro.getByText(/Página 2 de .*10003 registro/)).toBeVisible();
    });
    await measure('dashboard', async () => {
      await nav.getByRole('button', { name: 'Visão geral', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Margem bruta de produtos' })).toBeVisible();
      await expect(page.getByText('Entradas financeiras').locator('..')).toContainText(/100\.030,00/);
    });
    const scroll = await page.evaluate(async () => {
      const frames: number[] = [];
      const el = document.scrollingElement;
      if (!el) throw new Error('Documento sem área de rolagem');
      window.scrollTo(0, 0);
      let maxScroll = 0;
      let last = performance.now();
      for (let i = 0; i < 60; i++) {
        window.scrollBy(0, i < 30 ? 100 : -100);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        maxScroll = Math.max(maxScroll, window.scrollY);
        const now = performance.now();
        frames.push(now - last);
        last = now;
      }
      const w = window as Window & { qaLongTasks: number[] };
      frames.sort((a, b) => a - b);
      return { frameP95Ms: frames[56], longTasks: w.qaLongTasks, frames: frames.length, maxScroll };
    });
    console.info('VOLUME_SCROLL ' + JSON.stringify(scroll));
    expect(scroll.maxScroll).toBeGreaterThan(0);
    await info.attach('volume-metricas', {
      body: JSON.stringify({ metrics, scroll, errors }, null, 2),
      contentType: 'application/json'
    });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    if (server.pid) {
      try {
        if (process.platform === 'win32')
          execFileSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
        else process.kill(-server.pid, 'SIGTERM');
      } catch {}
    }
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
});
