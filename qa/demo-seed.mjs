import { randomUUID } from 'node:crypto';
export async function populate(ctx) {
  async function post(path, data) {
    const r = await ctx.request.post(path, { data: { commandId: randomUUID(), ...data } });
    if (!r.ok()) throw new Error(path + ' ' + r.status() + ' ' + (await r.text()));
    return r.json();
  }
  const login = 'demo-admin',
    senha = randomUUID();
  await post('/api/setup', { nomeLoja: 'Pet & Companhia', nome: 'Carla Mendes', login, senha });
  await post('/api/login', { login, senha });
  const pets = [],
    tutors = [],
    services = [];
  for (const [nome, categoria, base] of [
    ['Banho completo', 'banho', 4500],
    ['Banho e tosa', 'banho_tosa', 7500],
    ['Tosa higiênica', 'tosa', 3500],
    ['Hidratação', 'hidratacao', 5500]
  ]) {
    const tabela = Object.fromEntries(
      ['P', 'M', 'G', 'GG'].map((p, i) => [p, { precoCentavos: base + i * 1500, duracaoMin: 45 }])
    );
    services.push(await post('/api/servicos', { nome, categoria, tabela }));
  }
  const names = [
    'Luna',
    'Thor',
    'Mel',
    'Bob',
    'Nina',
    'Max',
    'Amora',
    'Bento',
    'Chico',
    'Maya',
    'Theo',
    'Pipoca',
    'Belinha',
    'Fred',
    'Cacau',
    'Simba',
    'Lola',
    'Toby',
    'Cookie',
    'Zeus',
    'Duda',
    'Jade',
    'Floquinho',
    'Milo',
    'Paçoca',
    'Kira',
    'Nala',
    'Billy',
    'Romeu',
    'Frida'
  ];
  for (let i = 0; i < names.length; i++) {
    const nome =
      ['Ana', 'Pedro', 'Camila', 'Lucas', 'Fernanda', 'Gabriel'][i % 6] +
      ' ' +
      ['Souza', 'Martins', 'Ribeiro', 'Oliveira', 'Dias'][Math.floor(i / 6)];
    const t = await post('/api/tutores', {
      nome,
      telefone: '1690000' + String(1000 + i),
      email: 'demo' + i + '@example.com'
    });
    tutors.push(t);
    pets.push(
      await post('/api/pets', {
        tutorId: t.id,
        nome: names[i],
        especie: i % 8 === 0 ? 'gato' : 'cao',
        raca: ['SRD', 'Golden Retriever', 'Poodle', 'Shih Tzu', 'Yorkshire', 'Labrador'][i % 6],
        porte: ['P', 'G', 'M', 'P', 'P', 'G'][i % 6],
        temperamento: 'Dócil',
        alergias: i % 7 === 0 ? 'Shampoo perfumado' : null
      })
    );
  }
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const day = (d) => new Date(Date.parse(today + 'T12:00:00Z') + d * 86400000).toISOString().slice(0, 10);
  for (let d = -5; d <= 6; d++)
    for (let i = 0; i < (d === 0 ? 12 : 5); i++) {
      const a = await post('/api/agenda', {
        petId: pets[(i + (d + 5) * 5) % pets.length].id,
        servicoId: services[i % 4].id,
        inicio:
          day(d) +
          'T' +
          String(8 + Math.floor(i / 2)).padStart(2, '0') +
          ':' +
          (i % 2 ? '30' : '00') +
          ':00-03:00'
      });
      if (d < 0 || (d === 0 && i < 6)) {
        let rev = 1;
        const steps =
          i % 4 === 1
            ? ['check_in', 'em_banho', 'em_tosa', 'pronto']
            : i % 4 === 2
              ? ['check_in', 'em_tosa', 'pronto']
              : ['check_in', 'em_banho', 'pronto'];
        if (d < 0 || i < 2) steps.push('entregue');
        for (const para of d < 0 || i < 2 ? steps : steps.slice(0, 1 + (i % steps.length))) {
          const v = await post('/api/agenda/' + a.id + '/status', {
            para,
            revision: rev,
            acerto: para === 'entregue' ? 'pix' : undefined
          });
          rev = v.revision;
        }
      }
    }
  const products = [];
  for (const [i, nome] of [
    'Ração Premium 3 kg',
    'Ração Filhotes',
    'Shampoo Neutro',
    'Condicionador Pet',
    'Coleira ajustável',
    'Guia retrátil',
    'Petisco Dental',
    'Tapete higiênico',
    'Brinquedo mordedor',
    'Bola interativa',
    'Areia sanitária',
    'Comedouro inox',
    'Escova de pelos',
    'Cama macia',
    'Sachê para gatos',
    'Ração Natural 10 kg',
    'Perfume pet',
    'Biscoito canino'
  ].entries()) {
    const preco = 1990 + i * 500;
    const p = await post('/api/erp/produtos', {
      nome,
      codigo: String(7891234500000 + i),
      unidade: 'un',
      precoCentavos: preco,
      minimo: 5,
      categoria: [
        'Alimentação',
        'Alimentação',
        'Higiene',
        'Higiene',
        'Acessórios',
        'Acessórios',
        'Petiscos',
        'Higiene',
        'Brinquedos',
        'Brinquedos',
        'Gatos',
        'Acessórios',
        'Higiene',
        'Acessórios',
        'Gatos',
        'Alimentação',
        'Higiene',
        'Petiscos'
      ][i],
      marca: 'Linha Pet'
    });
    products.push({ ...p, preco });
    if (i < 5) await post('/api/erp/produtos/' + p.id + '/favorito', { favorito: true });
    await post('/api/erp/estoque/entrada', {
      produtoId: p.id,
      quantidade: 30 + i,
      custoCentavos: Math.round((30 + i) * preco * 0.55),
      lote: 'PET-' + i
    });
  }
  await post('/api/erp/caixa/abrir', { valorCentavos: 15000 });
  for (let i = 0; i < 30; i++) {
    const p = products[i % products.length];
    await post('/api/erp/vendas', {
      tutorId: tutors[i].id,
      itens: [{ produtoId: p.id, quantidade: 1 }],
      pagamentos: [{ forma: ['pix', 'cartao', 'dinheiro'][i % 3], valorCentavos: p.preco }]
    });
  }
  for (const [i, descricao] of [
    'Fornecedor de rações',
    'Energia elétrica',
    'Aluguel',
    'Material de banho e tosa',
    'Internet',
    'Embalagens'
  ].entries())
    await post('/api/erp/contas', {
      tipo: 'pagar',
      descricao,
      valorCentavos: 8500 + i * 19500,
      vencimento: day(i + 1)
    });
  for (let i = 0; i < 6; i++)
    await post('/api/erp/contas', {
      tipo: 'receber',
      descricao: 'Pacote de banho e tosa',
      valorCentavos: 12000 + i * 1500,
      tutorId: tutors[i].id,
      vencimento: day(i - 2)
    });
  for (const [i, nome] of ['Mariana Lima', 'Rafael Costa', 'Juliana Santos', 'Bruna Alves'].entries())
    await post('/api/usuarios', { nome, login: 'demo-equipe-' + i, senha: randomUUID(), perfil: 'banhista' });
  if (process.env.PETSHOP_QA_ETAPAS === '1') {
    const estacoes = [];
    for (const [nome, tipo] of [
      ['Banheira 01', 'banheira'],
      ['Secador 01', 'secador'],
      ['Mesa 01', 'mesa']
    ]) {
      estacoes.push(await post('/api/estacoes', { nome, tipo }));
    }
    const reservas = ['em_banho', 'em_secagem', 'em_tosa'].map((etapa, i) => ({
      etapa,
      estacaoId: estacoes[i].id,
      inicioMin: i * 15,
      duracaoMin: 15
    }));
    for (let i = 0; i < 2; i++) {
      const a = await post('/api/agenda', {
        petId: pets[i].id,
        servicoId: services[1].id,
        inicio: today + (i ? 'T15:15:00-03:00' : 'T15:00:00-03:00'),
        reservas
      });
      if (!i) {
        let revision = 1;
        for (const para of ['check_in', 'em_banho', 'em_secagem']) {
          const v = await post('/api/agenda/' + a.id + '/status', { para, revision });
          revision = v.revision;
        }
      }
    }
  }
}
