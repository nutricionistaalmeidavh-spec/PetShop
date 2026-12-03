import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const SENHA = 'banho e tosa 2026';

test('primeiro acesso → tutor e pet → serviço → agendar → entregar', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');

  // Primeiro acesso (sem usuário padrão)
  await expect(page.getByRole('heading', { name: 'Vamos configurar sua loja' })).toBeVisible();
  await page.getByLabel('Nome da loja').fill('Pet Feliz');
  await page.getByLabel('Seu nome').fill('Carla Mendes');
  await page.getByLabel('Login').fill('carla');
  await page.getByLabel('Senha', { exact: true }).fill(SENHA);
  await page.getByLabel('Confirmar senha').fill(SENHA);
  await page.getByRole('button', { name: 'Criar acesso e entrar' }).click();

  await expect(page.getByRole('heading', { name: 'Hoje no petshop' })).toBeVisible();
  // Agenda vazia orienta
  await expect(page.getByText('Nenhum atendimento neste dia')).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Primeiros passos' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar guia' }).click();
  const guia = page.getByRole('dialog', { name: 'Guia de início' });
  await expect(guia.getByRole('heading', { name: 'Boas-vindas ao PetShop ArtiSys' })).toBeVisible();
  await page.screenshot({ path: 'test-results/p4-guia-boas-vindas.png' });
  await guia.getByRole('button', { name: 'Começar agora' }).click();
  await expect(guia.getByRole('heading', { name: 'Agende banhos e tosas' })).toBeVisible();
  await page.screenshot({ path: 'test-results/p4-guia-agenda.png' });
  await guia.getByRole('button', { name: 'Próximo' }).click();
  await expect(guia.getByRole('heading', { name: 'Resultados da sua loja' })).toBeVisible();
  await page.screenshot({ path: 'test-results/p4-guia-resultados.png' });
  await guia.getByRole('button', { name: 'Começar a usar' }).click();
  await expect(guia).not.toBeVisible();
  await page.getByRole('button', { name: 'Guia de início' }).click();
  await guia.getByRole('button', { name: 'Pular tutorial' }).click();
  await expect(guia).not.toBeVisible();

  // Serviço com preço por porte
  await page.getByRole('navigation').getByRole('button', { name: 'Serviços' }).click();
  await page.getByRole('button', { name: 'Cadastrar serviço' }).click();
  const dlgServico = page.getByRole('dialog', { name: 'Novo serviço' });
  await dlgServico.getByLabel('Nome').fill('Banho completo');
  for (const [porte, preco] of [
    ['Pequeno', '45,00'],
    ['Médio', '55,00'],
    ['Grande', '70,00'],
    ['Gigante', '90,00']
  ] as const) {
    await dlgServico.getByLabel(`Preço ${porte}`).fill(preco);
  }
  await dlgServico.getByRole('button', { name: 'Salvar serviço' }).click();
  await expect(page.getByRole('cell', { name: /Banho completo/ })).toBeVisible();

  // Tutor e pet
  await page.getByRole('navigation').getByRole('button', { name: 'Tutores' }).click();
  await page.getByRole('button', { name: 'Cadastrar tutor' }).click();
  const dlgTutor = page.getByRole('dialog', { name: 'Novo tutor' });
  await dlgTutor.getByLabel('Nome').fill('Ana Souza');
  await dlgTutor.getByLabel('WhatsApp / telefone').fill('(11) 98888-7777');
  await dlgTutor.getByLabel('Tutor aceita receber avisos pelo WhatsApp').check();
  await dlgTutor.getByRole('button', { name: 'Salvar tutor' }).click();

  const ficha = page.getByRole('dialog', { name: 'Ficha do tutor' });
  await ficha.getByRole('button', { name: 'Adicionar pet' }).click();
  await ficha.getByLabel('Nome do pet').fill('Thor');
  await ficha.getByRole('combobox', { name: /^Porte/ }).selectOption('G');
  await expect(ficha.getByRole('combobox', { name: /^Porte/ })).toHaveValue('G');
  await ficha.getByLabel('Alergias', { exact: true }).fill('Shampoo com perfume');
  await ficha.getByRole('button', { name: 'Salvar pet' }).click();
  await expect(ficha.getByText('Thor')).toBeVisible();
  await expect(ficha.getByTestId('pet-avatar')).toBeVisible();
  await expect(ficha.getByLabel('Foto do pet')).toBeVisible();
  await ficha.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('cell', { name: 'Thor' })).toBeVisible();
  await page.getByRole('button', { name: 'Grade de pets', exact: true }).click();
  await page.getByRole('region', { name: 'Grade de pets' }).getByRole('button', { name: /Thor/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'Perfil do pet' }).getByRole('heading', { name: 'Thor' })
  ).toBeVisible();
  await page.getByRole('dialog', { name: 'Perfil do pet' }).getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Tabela de tutores', exact: true }).click();

  await page.keyboard.press('Control+k');
  const buscaGlobal = page.getByRole('dialog', { name: 'Busca global' });
  await buscaGlobal.getByRole('textbox').fill('11988887777');
  await expect(buscaGlobal.getByRole('button', { name: /Thor.*7777/ })).toBeVisible();
  await buscaGlobal.getByRole('textbox').press('ArrowDown');
  await expect(buscaGlobal.getByRole('button', { name: /Thor.*7777/ })).toBeFocused();
  await page.keyboard.press('Enter');
  const perfil = page.getByRole('dialog', { name: 'Perfil do pet' });
  await expect(perfil.getByRole('heading', { name: 'Thor', exact: true })).toBeVisible();
  await expect(perfil.getByText('Alergias: Shampoo com perfume')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tutores e pets', includeHidden: true })).toHaveCount(1);
  await perfil.getByRole('button', { name: 'Vacinas', exact: true }).click();
  await perfil.getByLabel('Nome da vacina').fill('V10 QA');
  await perfil.getByLabel('Data de aplicação').fill('2026-12-01');
  await perfil.getByLabel('Próxima dose').fill('2027-12-01');
  await perfil.getByRole('button', { name: 'Salvar vacina', exact: true }).click();
  await expect(perfil.getByText('V10 QA', { exact: true })).toBeVisible();
  await perfil.getByRole('button', { name: 'Abrir ficha completa' }).click();
  await expect(ficha).toBeVisible();
  await ficha.getByRole('button', { name: 'Fechar' }).click();
  // Agendar com duas estações sequenciais
  for (const [nome, tipo] of [
    ['Banheira QA', 'banheira'],
    ['Secador QA', 'secador']
  ]) {
    const r = await page.request.post('/api/estacoes', { data: { commandId: randomUUID(), nome, tipo } });
    expect(r.ok()).toBeTruthy();
  }
  await page.getByRole('navigation').getByRole('button', { name: 'Agenda' }).click();
  await page.getByRole('button', { name: 'Novo agendamento' }).click();
  const dlgAg = page.getByRole('dialog', { name: 'Novo agendamento' });
  const ajudaRecorrencia = dlgAg.getByRole('button', { name: 'Ajuda: Recorrência' });
  await expect(dlgAg.getByText('Crie uma sequência de agendamentos', { exact: false })).toBeHidden();
  await ajudaRecorrencia.focus();
  await ajudaRecorrencia.press('Enter');
  await expect(dlgAg.getByText('Crie uma sequência de agendamentos', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlgAg.getByText('Crie uma sequência de agendamentos', { exact: false })).toBeHidden();
  await expect(dlgAg).toBeVisible();
  await dlgAg.getByLabel('Pet ou tutor').fill('Thor');
  await dlgAg.getByRole('button', { name: /Thor/ }).click();
  await dlgAg.getByLabel('Serviço').selectOption({ label: 'Banho completo' });
  await dlgAg.getByLabel('Horário').fill('10:30');
  await dlgAg.getByLabel('Banho — estação').selectOption({ label: 'Banheira QA' });
  await dlgAg.getByLabel('Secagem — estação').selectOption({ label: 'Secador QA' });
  await expect(dlgAg.getByLabel('Secagem — início (min)')).not.toHaveValue('0');
  await page.screenshot({ path: 'test-results/reservas-formulario.png' });
  await expect(dlgAg.getByText(/R\$\s?70,00/)).toBeVisible();
  await dlgAg.getByRole('button', { name: 'Agendar' }).click();

  const cartao = page.getByTestId('agendamento');
  await expect(cartao).toContainText('Thor');
  await expect(cartao.getByTestId('pet-avatar')).toBeVisible();
  await expect(cartao).toContainText('Alergias: Shampoo com perfume');
  await expect(page.getByRole('region', { name: 'Resumo operacional da agenda' })).toBeVisible();

  await page.getByRole('navigation').getByRole('button', { name: 'Hoje', exact: true }).click();
  const jornada = page.getByLabel('Jornada dos pets');
  await expect(
    jornada.getByRole('region', { name: 'Aguardando chegada' }).getByTestId('agendamento')
  ).toContainText('Thor');
  await page.getByRole('button', { name: 'Check-in', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Check-in de hoje' }).getByRole('button', { name: /Thor/ })
  ).toBeVisible();
  await page
    .getByRole('dialog', { name: 'Check-in de hoje' })
    .getByRole('button', { name: 'Fechar' })
    .click();
  await jornada
    .getByRole('button', { name: 'Arrastar Thor para etapa válida' })
    .dragTo(jornada.getByTestId('etapa-check_in'), { targetPosition: { x: 30, y: 20 } });
  await expect(jornada.getByRole('region', { name: 'Chegou' }).getByTestId('agendamento')).toContainText(
    'Thor'
  );
  await page.screenshot({ path: 'test-results/ui3-hoje.png', fullPage: true });
  await page.getByRole('navigation').getByRole('button', { name: 'Agenda', exact: true }).click();
  await page.getByRole('button', { name: 'Por profissional', exact: true }).click();
  const linha = page.getByRole('region', { name: 'Agenda por profissional' });
  await expect(linha.getByRole('button', { name: /Thor/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/ui5-profissionais.png' });
  await linha.getByRole('button', { name: /Thor/ }).click();
  const detalhe = page.getByRole('dialog', { name: 'Detalhes do atendimento' });
  await expect(detalhe.getByRole('button', { name: 'Thor', exact: true })).toBeVisible();
  await detalhe.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Por estação', exact: true }).click();
  const estacoes = page.getByRole('region', { name: 'Agenda por estação' });
  await expect(estacoes.getByText('Banheira QA', { exact: true }).first()).toBeVisible();
  await expect(estacoes.getByText('Secador QA', { exact: true }).first()).toBeVisible();
  await expect(estacoes.getByRole('button', { name: /Thor/ })).toHaveCount(2);
  await page.screenshot({ path: 'test-results/reservas-estacoes.png' });
  await page.getByRole('button', { name: 'Jornada', exact: true }).click();
  await expect(
    page.getByLabel('Jornada dos pets').getByRole('region', { name: 'Chegou' }).getByTestId('agendamento')
  ).toContainText('Thor');
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  // Fluxo de status até a entrega
  for (const acao of ['Iniciar banho', 'Iniciar secagem', 'Pronto']) {
    await cartao.getByRole('button', { name: acao, exact: true }).click();
  }
  await expect(cartao.getByText('Pronto', { exact: true })).toBeVisible();
  await expect(cartao.getByRole('link', { name: 'Avisar tutor' })).toHaveAttribute(
    'href',
    /wa\.me\/5511988887777/
  );
  const pets = await (await page.request.get('/api/pets?busca=Thor')).json();
  const historico = await (await page.request.get('/api/pets/' + pets[0].id + '/historico')).json();
  const base64 = (await page.screenshot({ clip: { x: 0, y: 0, width: 32, height: 32 } })).toString('base64');
  for (const tipo of ['antes', 'depois']) {
    const foto = await page.request.post('/api/agenda/' + historico[0].id + '/anexos', {
      data: { commandId: randomUUID(), tipo, mime: 'image/png', base64 }
    });
    expect(foto.ok()).toBeTruthy();
  }
  await cartao.getByRole('button', { name: 'Avisar com foto' }).click();
  const aviso = page.getByRole('dialog', { name: 'Avisar tutor com foto' });
  await expect(aviso.getByRole('link', { name: 'Baixar foto' })).toBeVisible();
  await expect(aviso.getByRole('link', { name: 'Abrir WhatsApp com mensagem' })).toHaveAttribute(
    'href',
    /wa\.me\/5511988887777/
  );
  await aviso.getByRole('button', { name: 'Fechar' }).click();
  await page.screenshot({ path: 'test-results/agenda-pronto.png' });
  await cartao.getByRole('combobox', { name: /Acerto financeiro/ }).selectOption('pix');
  await cartao.getByRole('button', { name: 'Entregar' }).click();
  await expect(cartao.getByText('Entregue', { exact: true })).toBeVisible();

  await page.screenshot({ path: 'test-results/agenda-entregue.png', fullPage: true });
  await cartao.getByRole('button', { name: 'Thor', exact: true }).click();
  await expect(perfil.getByRole('button', { name: 'Fotos', exact: true })).toBeVisible();
  await perfil.getByRole('button', { name: 'Fotos', exact: true }).click();
  await expect(perfil.getByAltText('Foto antes do atendimento')).toBeVisible();
  await expect(perfil.getByAltText('Foto depois do atendimento')).toBeVisible();
  await page.screenshot({ path: 'test-results/ui4-perfil-fotos.png' });
  await perfil.getByRole('button', { name: 'Documentos', exact: true }).click();
  await expect(perfil.getByRole('link', { name: 'Ordem de serviço PDF' })).toBeVisible();
  const fichaPdf = await page.request.get('/api/relatorios/pet/' + pets[0].id + '.pdf');
  expect(fichaPdf.ok()).toBeTruthy();
  expect((await fichaPdf.body()).subarray(0, 8).toString()).toBe('%PDF-1.4');
  const { writeFileSync } = await import('node:fs');
  writeFileSync('test-results/ficha-pet-qa.pdf', await fichaPdf.body());
  await perfil.getByRole('button', { name: 'Fechar' }).click();
  await page.getByLabel('Período', { exact: true }).selectOption('7');
  await expect(page.getByRole('region', { name: 'Grade semanal por horário' })).toBeVisible();
  await page.screenshot({ path: 'test-results/agenda-semanal.png', fullPage: true });
  await page.getByLabel('Período', { exact: true }).selectOption('30');
  await expect(page.getByRole('region', { name: 'Grade mensal da agenda' })).toBeVisible();
  await page.screenshot({ path: 'test-results/agenda-mensal.png', fullPage: true });
  await page.getByLabel('Período', { exact: true }).selectOption('1');
  await page.getByRole('navigation').getByRole('button', { name: 'Tutores' }).click();
  await page.getByRole('button', { name: 'Ana Souza', exact: true }).click();
  await page.getByRole('button', { name: 'Ver histórico' }).click();
  await expect(page.getByAltText('Foto antes do atendimento')).toBeVisible();
  await expect(page.getByAltText('Foto depois do atendimento')).toBeVisible();
  await expect(page.getByAltText('Foto depois do atendimento')).toHaveJSProperty('complete', true);
  await page.screenshot({ path: 'test-results/historico-fotos.png' });
  await page.getByRole('dialog', { name: 'Ficha do tutor' }).getByRole('button', { name: 'Fechar' }).click();
  // Comercial: cadastra produto por kg, recebe lote, vende 500 g com pagamentos mistos.
  await page.getByRole('navigation').getByRole('button', { name: 'Estoque', exact: true }).click();
  await page.getByLabel('Nome do produto').fill('Ração QA');
  await page.getByLabel('Código de barras', { exact: true }).fill('7890001');
  await page.getByLabel('Unidade', { exact: true }).selectOption('kg');
  await page.getByLabel('Preço por unidade ou kg (R$)').fill('24,00');
  await page.getByRole('button', { name: 'Salvar produto', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Ração QA', exact: true })).toBeVisible();
  await page.getByLabel('Produto', { exact: true }).selectOption({ label: 'Ração QA' });
  await page.getByLabel('Quantidade (kg)', { exact: true }).fill('2');
  await page.getByLabel('Custo total do lote (R$)', { exact: true }).fill('30');
  await page.getByLabel('Lote', { exact: true }).fill('QA-01');
  await page.getByRole('button', { name: 'Registrar movimento', exact: true }).click();
  await expect(page.getByText('Ração QA · QA-01 · saldo base 2000', { exact: false })).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'PDV', exact: true }).click();
  await page.getByLabel('Fundo de troco (R$)', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Abrir caixa', exact: true }).click();
  await expect(page.getByText('Controle de caixa · aberto', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Carrinho e pagamento' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Produtos e leitura' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Catálogo visual do PDV' }).getByRole('button', { name: /^Ração QA/ })
  ).toBeVisible();
  await page.keyboard.press('Control+k');
  await buscaGlobal.getByRole('textbox').fill('7890001');
  await expect(buscaGlobal.getByRole('button', { name: /Ração QA.*7890001/ })).toBeVisible();
  await buscaGlobal.getByRole('button', { name: /Ração QA.*7890001/ }).click();
  await expect(page.getByRole('textbox', { name: 'Produto / código de barras (F2)' })).toHaveValue('7890001');
  await page.getByRole('button', { name: 'Favoritar: Ração QA' }).click();
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Ração QA' })).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'Estoque', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'PDV', exact: true }).click();
  await page.getByRole('button', { name: 'Favoritos', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Ração QA' })).toBeVisible();
  await page.screenshot({ path: 'test-results/pdv-favoritos.png' });
  await page.getByRole('button', { name: 'Todos', exact: true }).click();
  await page.getByLabel('Quantidade (F3) — unidades ou kg', { exact: true }).fill('0,5');
  await page.getByRole('textbox', { name: 'Produto / código de barras (F2)' }).fill('7890001');
  await page.getByRole('textbox', { name: 'Produto / código de barras (F2)' }).press('Enter');
  await expect(page.getByRole('heading', { name: /Total: R\$\s?12,00/ })).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'Estoque', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'PDV', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Total: R\$\s?12,00/ })).toBeVisible();
  await page.getByLabel('Valor (F6)').fill('7');
  await page.getByRole('button', { name: 'Adicionar pagamento', exact: true }).click();
  await page.getByLabel('Forma de pagamento', { exact: true }).selectOption('dinheiro');
  await page.getByLabel('Valor (F6)').fill('5');
  await page.getByRole('button', { name: 'Adicionar pagamento', exact: true }).click();
  await page.keyboard.press('F8');
  await expect(page.getByRole('heading', { name: 'Comprovante não fiscal' })).toBeVisible();
  const reciboUrl = await page.getByRole('link', { name: 'Baixar comprovante PDF' }).getAttribute('href');
  expect(reciboUrl).toBeTruthy();
  const reciboPdf = await page.request.get(reciboUrl ?? '/api/relatorios/recibo/inexistente.pdf');
  expect(reciboPdf.ok()).toBeTruthy();
  writeFileSync('test-results/comprovante-qa.pdf', await reciboPdf.body());
  await page.screenshot({ path: 'test-results/pdv-venda.png', fullPage: true });
  await page.getByRole('navigation').getByRole('button', { name: 'Visão geral', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Margem bruta de produtos' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Indicadores especializados do petshop' })).toContainText(
    'Pets distintos atendidos'
  );
  await expect(page.getByRole('cell', { name: 'Ração QA', exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/gestao-dashboard.png', fullPage: true });
  await page.getByRole('button', { name: 'Exportações', exact: true }).click();
  const livro = await page.request.get('/api/gestao/exportar/produtos?formato=xlsx');
  expect(livro.ok()).toBeTruthy();
  await page.getByLabel('Arquivo CSV ou XLSX', { exact: true }).setInputFiles({
    name: 'produtos.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await livro.body()
  });
  await page.getByRole('button', { name: 'Validar prévia' }).click();
  await expect(page.getByText(/Produto já cadastrado/)).toBeVisible();
});
