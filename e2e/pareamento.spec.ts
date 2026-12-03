import { test, expect, devices } from '@playwright/test';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { get } from 'node:https';
import { createServer } from 'node:net';
const SENHA = 'banho e tosa 2026';
function porta(host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, host, () => {
      const a = s.address();
      const p = typeof a === 'object' && a ? a.port : 0;
      s.close(() => resolve(p));
    });
  });
}
async function manifest(url: string, cert: Buffer): Promise<string> {
  return new Promise((resolve, reject) =>
    get(url + '/manifest.webmanifest', { ca: cert, timeout: 3000 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (body += c));
      res.on('end', () =>
        res.statusCode === 200 ? resolve(body) : reject(new Error('HTTP ' + res.statusCode))
      );
    })
      .on('error', reject)
      .on('timeout', function () {
        this.destroy(new Error('timeout TLS'));
      })
  );
}
test('admin gera QR, celular autentica por HTTPS e revogação corta acesso', async ({ browser }) => {
  test.setTimeout(90000);
  const ip = Object.values(networkInterfaces())
    .flat()
    .find(
      (n) =>
        n?.family === 'IPv4' && !n.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)
    )?.address;
  if (!ip) throw new Error('Runner precisa de interface IPv4 privada');
  const dir = mkdtempSync(join(tmpdir(), 'petshop-e2e-lan-'));
  let processo: ChildProcess | undefined;
  const desktop = await browser.newContext(),
    celular = await browser.newContext({ ...devices['Pixel 7'], ignoreHTTPSErrors: true });
  try {
    const cert = join(dir, 'lan.crt'),
      key = join(dir, 'lan.key'),
      localPort = await porta('127.0.0.1'),
      lanPort = await porta(ip);
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=PetShop teste',
        '-addext',
        'subjectAltName=IP:' + ip,
        '-keyout',
        key,
        '-out',
        cert
      ],
      { stdio: 'ignore' }
    );
    const url = 'http://127.0.0.1:' + localPort,
      lan = 'https://' + ip + ':' + lanPort;
    processo = spawn(
      process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
      ['--filter', '@petshop/desktop', 'run', 'servidor'],
      {
        env: {
          ...process.env,
          PETSHOP_DATA_DIR: dir,
          PETSHOP_PORT: String(localPort),
          PETSHOP_HOST: '127.0.0.1',
          PETSHOP_LAN_IP: ip,
          PETSHOP_LAN_PORT: String(lanPort),
          PETSHOP_LAN_CERT: cert,
          PETSHOP_LAN_KEY: key
        },
        stdio: 'ignore',
        shell: process.platform === 'win32',
        detached: process.platform !== 'win32'
      }
    );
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
    // Cliente Node verifica a CA de teste e o SAN; bypass Chromium restrito ao contexto de QA.
    const m = JSON.parse(await manifest(lan, readFileSync(cert)));
    expect(m.display).toBe('standalone');
    const page = await desktop.newPage();
    await page.goto(url);
    await page.getByLabel('Nome da loja').fill('PetShop QA');
    await page.getByLabel('Seu nome').fill('Admin QA');
    await page.getByLabel('Login').fill('admin');
    await page.getByLabel('Senha', { exact: true }).fill(SENHA);
    await page.getByLabel('Confirmar senha').fill(SENHA);
    await page.getByRole('button', { name: 'Criar acesso e entrar' }).click();
    await expect(page.getByRole('heading', { name: 'Hoje no petshop' })).toBeVisible();
    const tutor = await (
      await page.request.post(url + '/api/tutores', {
        data: { commandId: crypto.randomUUID(), nome: 'Tutor QA', telefone: '11988887777' }
      })
    ).json();
    const pet = await (
      await page.request.post(url + '/api/pets', {
        data: {
          commandId: crypto.randomUUID(),
          tutorId: tutor.id,
          nome: 'Pet Offline QA',
          especie: 'cao',
          porte: 'P'
        }
      })
    ).json();
    const tabela = Object.fromEntries(
      ['P', 'M', 'G', 'GG'].map((p) => [p, { precoCentavos: 4000, duracaoMin: 60 }])
    );
    const servico = await (
      await page.request.post(url + '/api/servicos', {
        data: { commandId: crypto.randomUUID(), nome: 'Banho QA', categoria: 'banho', tabela }
      })
    ).json();
    const banhista = await page.request.post(url + '/api/usuarios', {
      data: {
        commandId: crypto.randomUUID(),
        nome: 'Banhista QA',
        login: 'banhista-qa',
        senha: SENHA,
        perfil: 'banhista'
      }
    });
    expect(banhista.ok()).toBeTruthy();
    const profissionalId = (await banhista.json()).id;
    const inicio = new Date();
    inicio.setHours(10, 0, 0, 0);
    const ag = await page.request.post(url + '/api/agenda', {
      data: {
        commandId: crypto.randomUUID(),
        petId: pet.id,
        servicoId: servico.id,
        profissionalId,
        inicio: inicio.toISOString()
      }
    });
    expect(ag.ok()).toBeTruthy();
    await page.getByRole('button', { name: 'Equipe', exact: true }).click();
    const resposta = page.waitForResponse(
      (r) => r.url().endsWith('/api/dispositivos/convite') && r.status() === 200
    );
    await page.getByRole('button', { name: 'Gerar QR Code' }).click();
    const convite = await (await resposta).json();
    await expect(page.getByRole('img', { name: 'QR Code de pareamento' })).toBeVisible();
    await page.screenshot({ path: 'test-results/pareamento-qr.png', fullPage: true });
    const mobile = await celular.newPage();
    await mobile.goto(convite.url);
    await expect(mobile.getByRole('heading', { name: 'Parear aparelho' })).toBeVisible();
    await mobile.getByLabel('Nome do aparelho').fill('Celular QA');
    await mobile.getByLabel('PIN de 6 dígitos', { exact: true }).fill(convite.pin);
    await mobile.getByRole('button', { name: 'Parear', exact: true }).click();
    await expect(mobile.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    await mobile.getByLabel('Login').fill('banhista-qa');
    await mobile.getByLabel('Senha').fill(SENHA);
    await mobile.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(mobile.getByRole('heading', { name: 'Hoje no petshop' })).toBeVisible();
    await expect(
      mobile.getByRole('navigation').getByRole('button', { name: 'PDV', exact: true })
    ).toHaveCount(0);
    await expect(
      mobile.getByRole('navigation').getByRole('button', { name: 'Tutores', exact: true })
    ).toHaveCount(0);
    const inferior = mobile.getByRole('navigation', { name: 'Navegação inferior' });
    await expect(inferior).toBeVisible();
    expect(await inferior.evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
    await inferior.getByRole('button', { name: 'Agenda', exact: true }).click();
    await expect(mobile.getByRole('heading', { name: 'Agenda', exact: true, level: 1 })).toBeVisible();
    await inferior.getByRole('button', { name: 'Hoje', exact: true }).click();
    const card = mobile.getByTestId('agendamento');
    await expect(card).toContainText('Pet Offline QA');
    await celular.setOffline(true);
    await card.getByRole('button', { name: 'Chegou', exact: true }).click();
    await expect(mobile.getByRole('heading', { name: 'Ações aguardando sincronização (1)' })).toBeVisible();
    await celular.setOffline(false);
    await expect(mobile.getByRole('heading', { name: 'Ações aguardando sincronização (1)' })).not.toBeVisible(
      { timeout: 20000 }
    );
    await expect(card.getByRole('button', { name: 'Iniciar banho', exact: true })).toBeVisible({
      timeout: 25000
    });
    await card.getByRole('button', { name: 'Iniciar banho', exact: true }).click();
    await card.getByRole('button', { name: 'Iniciar secagem', exact: true }).click();
    await expect(card.getByText('Na secagem', { exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Pronto', exact: true })).toBeVisible();
    await card.getByRole('button', { name: 'Pronto', exact: true }).click();
    await expect(card.getByText('Pronto', { exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Entregar', exact: true })).toHaveCount(0);
    await mobile.screenshot({ path: 'test-results/pareamento-mobile.png', fullPage: true });
    await expect(page.getByText('Celular QA · Autorizado')).toBeVisible({ timeout: 20000 });
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'Revogar', exact: true }).click();
    await expect(page.getByText('Celular QA · Revogado')).toBeVisible();
    await mobile.reload();
    await expect(mobile.getByRole('heading', { name: 'Parear aparelho' })).toBeVisible();
  } finally {
    await desktop.close();
    await celular.close();
    if (processo?.pid) {
      try {
        if (process.platform === 'win32')
          execFileSync('taskkill', ['/PID', String(processo.pid), '/T', '/F'], { stdio: 'ignore' });
        else process.kill(-processo.pid, 'SIGTERM');
      } catch {}
    }
    // Banco efêmero de QA, sem reaproveitar dados de outra execução.
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
});
