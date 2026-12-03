import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { populate } from './demo-seed.mjs';

const url = 'http://127.0.0.1:4790';
const dir = process.env.PETSHOP_QA_DIR || 'qa/ui-baseline';
const browser = await chromium.launch({ headless: true });
await mkdir(dir, { recursive: true });
try {
  const context = await browser.newContext({
    baseURL: url,
    viewport: { width: 1440, height: 1000 },
    timezoneId: 'America/Sao_Paulo'
  });
  await populate(context);
  const page = await context.newPage();
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Menu principal' });
  await menu.getByRole('button', { name: 'Agenda', exact: true }).waitFor();
  const expected = [
    ['Agenda', '01-agenda', 'Agenda'],
    ['Tutores', '02-tutores', 'Tutores e pets'],
    ['Serviços', '03-servicos', 'Serviços'],
    ['PDV', '04-pdv', 'Ponto de venda'],
    ['Estoque', '05-estoque', 'Produtos e estoque'],
    ['Financeiro', '06-financeiro', 'Caixa e financeiro'],
    ['Visão geral', '07-gestao', 'Gestão e indicadores'],
    ['Táxi dog', '08-taxi-dog', 'Táxi dog — busca e entrega'],
    ['Equipe', '09-equipe', 'Equipe e sistema']
  ];
  async function screenshot(name) {
    await page.waitForLoadState('networkidle');
    await page
      .getByText(/^Carregando(?:.*)…$/)
      .filter({ visible: true })
      .first()
      .waitFor({ state: 'hidden', timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: dir + '/' + name + '.png', animations: 'disabled' });
  }
  await screenshot('00-primeiros-passos');
  await page.getByRole('button', { name: 'Pular guia', exact: true }).click();
  if (await page.getByRole('heading', { name: 'Hoje no petshop' }).count()) {
    await page.getByLabel('Jornada dos pets').waitFor();
    if (process.env.PETSHOP_QA_ETAPAS === '1') {
      await page
        .getByRole('region', { name: 'Na secagem', exact: true })
        .getByTestId('agendamento')
        .first()
        .waitFor();
    }
    await screenshot('00-hoje');
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog', { name: 'Busca global' }).getByRole('textbox').fill('Ana');
    await page.getByRole('dialog', { name: 'Busca global' }).locator('[data-resultado]').first().waitFor();
    await screenshot('00-busca-global');
    await page.keyboard.press('Escape');
  }
  for (const [label, name, heading] of expected) {
    await menu.getByRole('button', { name: label, exact: true }).click();
    await page.getByRole('heading', { name: heading, exact: true, level: 1 }).waitFor();
    await screenshot(name);
    if (label === 'Agenda') {
      const perfil = page.getByRole('dialog', { name: 'Perfil do pet' });
      const pet = page.locator('.pet-nome-link').first();
      if (await pet.count()) {
        await pet.click();
        await perfil.getByRole('button', { name: 'Abrir ficha completa' }).waitFor();
        await screenshot('01-perfil-pet');
        await perfil.getByRole('button', { name: 'Fechar' }).click();
      }
      await page.getByRole('button', { name: 'Por profissional', exact: true }).click();
      await screenshot('01-por-profissional');
      if (process.env.PETSHOP_QA_ETAPAS === '1') {
        await page.getByRole('button', { name: 'Por estação', exact: true }).click();
        const agenda = page.getByRole('region', { name: 'Agenda por estação' });
        await agenda.getByText('Banheira 01', { exact: true }).waitFor();
        await agenda.getByText('Secador 01', { exact: true }).waitFor();
        await agenda.getByText('Mesa 01', { exact: true }).waitFor();
        await screenshot('01-por-estacao');
      }
      await page.getByRole('button', { name: 'Jornada', exact: true }).click();
      await screenshot('01-jornada');
      await page.getByRole('button', { name: 'Lista', exact: true }).click();
      for (const [value, suffix] of [
        ['7', 'semana'],
        ['30', 'mes']
      ]) {
        await page.getByLabel('Período', { exact: true }).selectOption(value);
        await screenshot(name + '-' + suffix);
      }
      await page.getByLabel('Período', { exact: true }).selectOption('1');
    }
    if (label === 'Tutores') {
      await page.getByRole('button', { name: 'Grade de pets', exact: true }).click();
      await page.getByRole('region', { name: 'Grade de pets' }).locator('.grade-pet').first().waitFor();
      await screenshot('02-grade-pets');
      await page.getByRole('button', { name: 'Tabela de tutores', exact: true }).click();
      await page.getByRole('button', { name: 'Ana Souza', exact: true }).click();
      await page.getByRole('dialog', { name: 'Ficha do tutor' }).getByText('Luna', { exact: true }).waitFor();
      await screenshot('02-ficha-pet');
      await page
        .getByRole('dialog', { name: 'Ficha do tutor' })
        .getByRole('button', { name: 'Fechar' })
        .click();
    }
    if (label === 'PDV') {
      await page.getByRole('region', { name: 'Carrinho e pagamento' }).waitFor();
      await screenshot('04-estacao-venda');
    }
    if (label === 'Visão geral') {
      for (const [tab, suffix] of [
        ['Comissões', 'comissoes'],
        ['Insumos', 'insumos'],
        ['Escalas', 'escalas'],
        ['CRM e fidelidade', 'crm'],
        ['Exportações', 'exportacoes']
      ]) {
        await page
          .getByRole('group', { name: 'Módulos da gestão' })
          .getByRole('button', { name: tab, exact: true })
          .click();
        await screenshot(name + '-' + suffix);
      }
    }
  }
  await menu.getByRole('button', { name: 'Hoje', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('navigation', { name: 'Navegação inferior' }).waitFor();
  await screenshot('11-hoje-mobile');
  await page.getByRole('navigation', { name: 'Navegação inferior' }).getByRole('button', { name: 'Mais', exact: true }).click();
  await screenshot('12-menu-mobile');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await menu.getByRole('button', { name: 'Sair', exact: true }).click();
  await page.getByRole('heading', { name: 'Entrar', exact: true }).waitFor();
  await screenshot('10-login');
  await writeFile(
    dir + '/origem.json',
    JSON.stringify(
      {
        referencia: 'b4ef35bf0d195b487038c6dddf30fbea8a5fecf0',
        commitCaptura: process.env.GITHUB_SHA ?? null,
        viewport: '1440x1000',
        dados: 'fictícios, banco isolado',
        navegador: 'Chromium'
      },
      null,
      2
    ) + '\n'
  );
} finally {
  await browser.close();
}
