import { EtapaIcone } from '../PetVisual.tsx';
import { useDados, Paginador } from '../useDados.tsx';
import { useState } from 'react';
import { api } from '../api.ts';
import { xlsxParaCsv } from '../planilha.ts';
import { Campo, Erro, useEnvio, HelpHeading, Kpi } from '../ui.tsx';
import { formatarCentavos as moeda, ROTULO_STATUS } from '@petshop/domain';
const hoje = () => new Date().toLocaleDateString('sv-SE');
function iso(d: string) {
  return new Date(d + 'T00:00:00').toISOString();
}
function prox(d: string) {
  const x = new Date(d + 'T12:00:00');
  x.setDate(x.getDate() + 1);
  return x.toLocaleDateString('sv-SE');
}
type Dashboard = {
  pets: { atendidos: number; tutores: number };
  especies: { especie: string; quantidade: number }[];
  servicos: { nome: string; quantidade: number }[];
  recorrentes: { quantidade: number };
  produtosParcial?: boolean;
  estoqueParcial?: boolean;
  ocupacao: {
    profissional: string;
    minutosDisponiveis: number;
    minutosOcupados: number;
    percentual: number | null;
  }[];
  financeiro: { entradas: number; saidas: number };
  agenda: { status: keyof typeof ROTULO_STATUS; quantidade: number; minutos: number }[];
  produtos: { nome: string; unidade: string; quantidade: number; receita: number; custo: number }[];
  equipe: { nome: string; atendimentos: number; valorNominal: number; comissao: number; insumos: number }[];
  estoque: { id: string; nome: string; minimo: number; saldo: number }[];
};
export function Gestao({
  aoFinanceiro,
  aoEstoque
}: { aoFinanceiro?: () => void; aoEstoque?: () => void } = {}) {
  const [tab, setTab] = useState('indicadores');
  return (
    <section className="pagina">
      <header className="pagina-topo">
        <h1>Gestão e indicadores</h1>
      </header>
      <div className="acoes gestao-modulos" role="group" aria-label="Módulos da gestão">
        {(
          [
            ['indicadores', 'Indicadores'],
            ['comissoes', 'Comissões'],
            ['insumos', 'Insumos'],
            ['escalas', 'Escalas'],
            ['crm', 'CRM e fidelidade'],
            ['dados', 'Exportações']
          ] as const
        ).map(([id, n]) => (
          <button key={id} className={tab === id ? 'primario' : 'secundario'} onClick={() => setTab(id)}>
            {n}
          </button>
        ))}
      </div>
      <div className="acoes gestao-acessos">
        {aoFinanceiro && (
          <button className="secundario" onClick={aoFinanceiro}>
            Abrir financeiro
          </button>
        )}
        {aoEstoque && (
          <button className="secundario" onClick={aoEstoque}>
            Abrir estoque
          </button>
        )}
      </div>
      {tab === 'indicadores' && <Indicadores />}
      {tab === 'comissoes' && <Comissoes />}
      {tab === 'insumos' && <Insumos />}
      {tab === 'escalas' && <Escalas />}
      {tab === 'escalas' && <Excecoes />}
      {tab === 'crm' && <CRM />}
      {tab === 'dados' && <Exportacoes />}
    </section>
  );
}
function Indicadores() {
  const [de, setDe] = useState(hoje().slice(0, 8) + '01'),
    [ate, setAte] = useState(hoje());
  const dados = useDados<Dashboard | null>(
      '/api/gestao/dashboard?de=' +
        encodeURIComponent(iso(de || hoje())) +
        '&ate=' +
        encodeURIComponent(iso(prox(ate || hoje()))),
      null
    ),
    d = dados.dados;
  return (
    <>
      <section className="cartao">
        <div className="grade-2">
          <Campo rotulo="De">
            <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
          </Campo>
          <Campo rotulo="Até">
            <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
          </Campo>
        </div>
        <button className="secundario" onClick={() => void dados.carregar()}>
          Atualizar indicadores
        </button>
        <button className="secundario" onClick={() => window.print()}>
          Imprimir indicadores / PDF
        </button>
        <div className="acoes" aria-label="Relatórios PDF">
          {[
            ['financeiro', 'Financeiro'],
            ['agenda', 'Agenda'],
            ['estoque', 'Estoque atual'],
            ['comissoes', 'Comissões'],
            ['vendas', 'Vendas']
          ].map(([tipo, n]) => (
            <a
              key={tipo}
              className="botao secundario"
              href={
                '/api/relatorios/' +
                tipo +
                '.pdf?de=' +
                encodeURIComponent(iso(de || hoje())) +
                '&ate=' +
                encodeURIComponent(iso(prox(ate || hoje())))
              }
              download
            >
              PDF {n}
            </a>
          ))}
        </div>
        <Erro erro={dados.erro} />
      </section>
      {d && (
        <>
          <div className="gestao-resultados">
            <div className="gestao-destaque">
              <p>Resultado financeiro do período</p>
              <strong>{moeda(d.financeiro.entradas - d.financeiro.saidas)}</strong>
              <span>
                Entradas {moeda(d.financeiro.entradas)} · Saídas {moeda(d.financeiro.saidas)}
              </span>
            </div>
            <div className="indicadores-grid gestao-resumo">
              {[
                ['Entradas financeiras', moeda(d.financeiro.entradas)],
                ['Saídas financeiras', moeda(d.financeiro.saidas)],
                ['Agendamentos', d.agenda.reduce((n, a) => n + a.quantidade, 0)],
                ['Entregues', d.agenda.find((a) => a.status === 'entregue')?.quantidade ?? 0],
                [
                  'Horas agendadas',
                  (
                    d.agenda
                      .filter((a) => !['cancelado', 'faltou'].includes(a.status))
                      .reduce((n, a) => n + a.minutos, 0) / 60
                  ).toFixed(1)
                ]
              ].map(([n, x]) => (
                <Kpi key={n} rotulo={n} valor={x} />
              ))}
            </div>
          </div>
          <section className="cartao" aria-label="Indicadores especializados do petshop">
            <h2>Operação petshop</h2>
            <p className="meta">Atendimentos entregues, pela data agendada no período selecionado.</p>
            <div className="pet-resumo-grid">
              {[
                ['Pets distintos atendidos', d.pets.atendidos],
                ['Tutores atendidos', d.pets.tutores],
                ['Tutores com mais de um atendimento', d.recorrentes.quantidade],
                [
                  'Em atendimento',
                  d.agenda
                    .filter((a) => ['check_in', 'em_banho', 'em_secagem', 'em_tosa'].includes(a.status))
                    .reduce((n, a) => n + a.quantidade, 0)
                ]
              ].map(([n, x]) => (
                <Kpi key={n} rotulo={n} valor={x} />
              ))}
            </div>
            <div className="grade-2 pet-graficos">
              <div>
                <h3>Pets atendidos por espécie</h3>
                {d.especies.length ? (
                  d.especies.map((e) => (
                    <div key={e.especie} className="barra-indicador">
                      <span>
                        {({ cao: 'Cães', gato: 'Gatos', outro: 'Outros' } as Record<string, string>)[
                          e.especie
                        ] ?? e.especie}
                      </span>
                      <progress max={Math.max(1, d.pets.atendidos)} value={e.quantidade} />
                      <strong>{e.quantidade}</strong>
                    </div>
                  ))
                ) : (
                  <p className="meta">Sem entregas no período.</p>
                )}
              </div>
              <div>
                <h3>Serviços mais executados</h3>
                {d.servicos.length ? (
                  d.servicos.map((s) => (
                    <div key={s.nome} className="barra-indicador">
                      <span>{s.nome}</span>
                      <progress
                        max={Math.max(1, ...d.servicos.map((x) => x.quantidade))}
                        value={s.quantidade}
                      />
                      <strong>{s.quantidade}</strong>
                    </div>
                  ))
                ) : (
                  <p className="meta">Sem serviços entregues no período.</p>
                )}
              </div>
            </div>
          </section>
          <section className="cartao">
            <HelpHeading help="statusAgenda">Agenda por status</HelpHeading>
            {d.agenda.length ? (
              d.agenda.map((a) => (
                <div key={a.status} className="barra-indicador">
                  <span className="pet-item">
                    <EtapaIcone status={a.status} />
                    {ROTULO_STATUS[a.status]}
                  </span>
                  <progress max={Math.max(1, ...d.agenda.map((x) => x.quantidade))} value={a.quantidade} />
                  <strong>{a.quantidade}</strong>
                </div>
              ))
            ) : (
              <p>Sem agendamentos no período.</p>
            )}
          </section>
          <section className="cartao">
            <HelpHeading help="ocupacao">Ocupação da agenda</HelpHeading>
            {d.ocupacao.length ? (
              <ul>
                {d.ocupacao.map((p) => (
                  <li key={p.profissional}>
                    {p.profissional} · {p.minutosOcupados}/{p.minutosDisponiveis} min ·{' '}
                    {p.percentual === null ? 'Sem capacidade no período' : p.percentual + '%'}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Configure as escalas para calcular a ocupação.</p>
            )}
          </section>
          <section className="cartao">
            <HelpHeading help="margem">Margem bruta de produtos</HelpHeading>
            {d.produtosParcial && (
              <p className="meta">
                Exibindo os 100 produtos de maior receita. Consulte as exportações completas em Exportações.
              </p>
            )}
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Receita</th>
                    <th>Custo</th>
                    <th>Margem</th>
                  </tr>
                </thead>
                <tbody>
                  {d.produtos.map((p) => (
                    <tr key={p.nome}>
                      <td>{p.nome}</td>
                      <td>{moeda(p.receita)}</td>
                      <td>{moeda(p.custo)}</td>
                      <td>{moeda(p.receita - p.custo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="cartao">
            <HelpHeading help="produtividade">Produtividade e custos de serviços</HelpHeading>
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Profissional</th>
                    <th>Atendimentos</th>
                    <th>Valor nominal</th>
                    <th>Comissão</th>
                    <th>Insumos</th>
                  </tr>
                </thead>
                <tbody>
                  {d.equipe.map((p) => (
                    <tr key={p.nome}>
                      <td>{p.nome}</td>
                      <td>{p.atendimentos}</td>
                      <td>{moeda(p.valorNominal)}</td>
                      <td>{moeda(p.comissao)}</td>
                      <td>{moeda(p.insumos)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="cartao">
            <HelpHeading help="reposicao">Reposição de estoque</HelpHeading>
            {d.estoqueParcial && (
              <p className="meta">
                Exibindo os primeiros 100 alertas. Consulte todos os produtos em Estoque.
              </p>
            )}
            {d.estoque.length ? (
              <ul>
                {d.estoque.map((p) => (
                  <li key={p.id}>
                    {p.nome} — saldo {p.saldo}, mínimo {p.minimo} (unidade base)
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhum produto abaixo do mínimo.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
function Comissoes() {
  const regras = useDados<{ id: number; nome: string; bps: number }[]>('/api/gestao/comissoes/config', []),
    lista = useDados<
      {
        id: string;
        profissional: string;
        pet: string;
        valorCentavos: number;
        baseCentavos: number;
        bps: number;
        em: string;
        pagoEm: string | null;
      }[]
    >('/api/gestao/comissoes', []);
  const [id, setId] = useState(''),
    [percent, setPercent] = useState(''),
    [forma, setForma] = useState('pix');
  const salvar = useEnvio((commandId) =>
    api('POST', '/api/gestao/comissoes/config', {
      commandId,
      profissionalId: Number(id),
      bps: Math.round(Number(percent.replace(',', '.')) * 100)
    })
  );
  const pagar = useEnvio((commandId, cid: string) =>
    api('POST', '/api/gestao/comissoes/' + cid + '/pagar', { commandId, forma })
  );
  return (
    <>
      <section className="cartao">
        <HelpHeading help="comissao">Regra de comissão</HelpHeading>
        <p className="meta">Aplicada na entrega. Alterações futuras não mudam comissões já geradas.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await salvar.enviar()) void regras.carregar();
          }}
        >
          <Campo rotulo="Profissional">
            <select
              required
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setPercent(
                  String((regras.dados.find((r) => String(r.id) === e.target.value)?.bps ?? 0) / 100)
                );
              }}
            >
              <option value="">Selecione</option>
              {regras.dados.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.nome} · {r.bps / 100}%
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Percentual (%)" help="comissao">
            <input
              required
              type="number"
              min={0}
              max={100}
              step=".01"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
            />
          </Campo>
          <button className="primario" disabled={salvar.enviando}>
            Salvar regra
          </button>
          <Erro erro={salvar.erro} />
          <Erro erro={regras.erro} />
        </form>
      </section>
      <section className="cartao">
        <HelpHeading help="comissoesGeradas">Comissões geradas</HelpHeading>
        <Paginador lista={lista} />
        <p>
          Pendentes nesta página:{' '}
          {moeda(lista.dados.filter((c) => !c.pagoEm).reduce((n, c) => n + c.valorCentavos, 0))}
        </p>
        <Campo rotulo="Forma de pagamento">
          <select value={forma} onChange={(e) => setForma(e.target.value)}>
            <option value="pix">Pix</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="cartao">Cartão</option>
          </select>
        </Campo>
        <Erro erro={lista.erro} />
        <Erro erro={pagar.erro} />
        <ul className="lista-simples">
          {lista.dados.map((c) => (
            <li key={c.id}>
              {c.profissional} · {c.pet} · {moeda(c.valorCentavos)} · {c.bps / 100}%{' '}
              {c.pagoEm ? (
                '· Pago'
              ) : (
                <button
                  className="link"
                  disabled={pagar.enviando}
                  onClick={async () => {
                    if (window.confirm('Confirmar pagamento da comissão?') && (await pagar.enviar(c.id)))
                      void lista.carregar();
                  }}
                >
                  Registrar pagamento
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
function Insumos() {
  const [buscaInsumo, setBuscaInsumo] = useState('');
  const servicos = useDados<{ id: number; nome: string }[]>('/api/servicos', []),
    produtos = useDados<{ id: string; nome: string; unidade: string; ativo: number }[]>(
      '/api/erp/produtos?busca=' + encodeURIComponent(buscaInsumo),
      []
    ),
    regras = useDados<
      {
        servicoId: number;
        servico: string;
        produtoId: string;
        produto: string;
        unidade: string;
        quantidade: number;
      }[]
    >('/api/gestao/insumos', []);
  const [s, setS] = useState(''),
    [p, setP] = useState(''),
    [q, setQ] = useState('');
  const produto = produtos.dados.find((x) => x.id === p);
  const salvar = useEnvio((commandId) =>
    api('POST', '/api/gestao/insumos', {
      commandId,
      servicoId: Number(s),
      produtoId: p,
      quantidade: produto?.unidade === 'kg' ? Math.round(Number(q.replace(',', '.')) * 1000) : Number(q)
    })
  );
  return (
    <section className="cartao">
      <HelpHeading help="insumos">Consumo de insumos por serviço</HelpHeading>
      <p>
        O estoque será baixado na entrega. Quantidade zero remove a regra. Cadastre estoque suficiente para os
        serviços configurados.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await salvar.enviar()) void regras.carregar();
        }}
      >
        <Campo rotulo="Serviço">
          <select value={s} required onChange={(e) => setS(e.target.value)}>
            <option value="">Selecione</option>
            {servicos.dados.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Buscar insumo">
          <input
            value={buscaInsumo}
            onChange={(e) => {
              setBuscaInsumo(e.target.value);
              setP('');
            }}
          />
        </Campo>
        <Paginador lista={produtos} />
        <Campo rotulo="Insumo">
          <select required value={p} onChange={(e) => setP(e.target.value)}>
            <option value="">Selecione</option>
            {produtos.dados
              .filter((p) => p.ativo)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} ({p.unidade})
                </option>
              ))}
          </select>
        </Campo>
        <Campo rotulo={'Quantidade por atendimento (' + (produto?.unidade ?? 'un/kg') + ')'}>
          <input required value={q} onChange={(e) => setQ(e.target.value)} />
        </Campo>
        <button className="primario" disabled={salvar.enviando}>
          Salvar consumo
        </button>
        <Erro erro={salvar.erro} />
      </form>
      <Erro erro={regras.erro} />
      <Paginador lista={regras} />
      <ul>
        {regras.dados.map((r) => (
          <li key={r.servicoId + ':' + r.produtoId}>
            {r.servico}: {r.produto} — {r.unidade === 'kg' ? r.quantidade / 1000 : r.quantidade} {r.unidade}
          </li>
        ))}
      </ul>
    </section>
  );
}
type Cliente = {
  id: number;
  nome: string;
  telefone: string;
  consentimento: string | null;
  ultimoAtendimento: string | null;
  ultimaCompra: string | null;
  pontos: number;
  comprasCentavos: number;
  pets: number;
};
function CRM() {
  const recompra = useDados<
    {
      tutorId: number;
      tutor: string;
      produto: string;
      previsao: string;
      intervaloDias: number;
      intervalos: number;
    }[]
  >('/api/gestao/recompra', []);
  const [busca, setBusca] = useState(''),
    [filtro, setFiltro] = useState('todos'),
    [selecionado, setSelecionado] = useState<Cliente | null>(null),
    [q, setQ] = useState(''),
    [motivo, setMotivo] = useState('');
  const clientes = useDados<Cliente[]>(
    '/api/gestao/crm?busca=' + encodeURIComponent(busca) + '&segmento=' + filtro,
    []
  );
  const extrato = useDados<{ pontos: number; motivo: string; em: string }[]>(
    selecionado ? '/api/gestao/fidelidade/' + selecionado.id : '/api/gestao/fidelidade/1',
    []
  );
  const resgate = useEnvio((commandId) =>
    api('POST', '/api/gestao/fidelidade/resgatar', {
      commandId,
      tutorId: selecionado?.id,
      pontos: Number(q),
      motivo
    })
  );
  const inativo = (c: Cliente) => {
    const ultimo = [c.ultimoAtendimento, c.ultimaCompra].filter(Boolean).sort().at(-1);
    return !!ultimo && Date.now() - Date.parse(ultimo) > 60 * 86400000;
  };
  return (
    <>
      <section className="cartao">
        <HelpHeading help="carteira">Carteira de tutores</HelpHeading>
        <div className="grade-2">
          <Campo rotulo="Buscar tutor">
            <input value={busca} onChange={(e) => setBusca(e.target.value)} />
          </Campo>
          <Campo rotulo="Segmento" help="segmento">
            <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="todos">Todos</option>
              <option value="inativos">Inativos há mais de 60 dias</option>
              <option value="novos">Sem histórico de atendimento ou compra</option>
              <option value="fidelidade">Com pontos</option>
            </select>
          </Campo>
        </div>
        <Erro erro={clientes.erro} />
        <Paginador lista={clientes} />
        <ul className="lista-simples">
          {clientes.dados.map((c) => (
            <li key={c.id}>
              <strong>{c.nome}</strong> · {c.pets} pet(s) · {c.pontos} pontos {inativo(c) ? '· Inativo' : ''}
              <p className="meta">
                Último atendimento:{' '}
                {c.ultimoAtendimento ? new Date(c.ultimoAtendimento).toLocaleDateString('pt-BR') : '—'} ·
                Compras PDV: {moeda(c.comprasCentavos)}
              </p>
              <button
                className="link"
                onClick={() => {
                  setSelecionado(c);
                  setQ('');
                  setMotivo('');
                }}
              >
                Extrato / resgate
              </button>
              {c.consentimento && (
                <a
                  className="botao"
                  target="_blank"
                  rel="noreferrer"
                  href={
                    'https://wa.me/' +
                    (c.telefone.replace(/\D/g, '').length <= 11 ? '55' : '') +
                    c.telefone.replace(/\D/g, '') +
                    '?text=' +
                    encodeURIComponent('Olá, ' + c.nome + '! Gostaria de agendar um atendimento?')
                  }
                >
                  WhatsApp
                </a>
              )}
            </li>
          ))}
        </ul>
        {selecionado && (
          <section className="cartao">
            <h3>Fidelidade — {selecionado.nome}</h3>
            <p>
              1 ponto por real efetivamente recebido, arredondado por operação. Resgate registrado manualmente
              como benefício, sem desconto automático no PDV.
            </p>
            <Paginador lista={extrato} />
            <ul>
              {extrato.dados.map((x, i) => (
                <li key={i}>
                  {x.pontos} · {x.motivo} · {new Date(x.em).toLocaleDateString('pt-BR')}
                </li>
              ))}
            </ul>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await resgate.enviar()) {
                  setQ('');
                  setMotivo('');
                  void extrato.carregar();
                  void clientes.carregar();
                }
              }}
            >
              <Campo rotulo="Pontos a resgatar" help="resgate">
                <input required type="number" min={1} value={q} onChange={(e) => setQ(e.target.value)} />
              </Campo>
              <Campo rotulo="Benefício concedido">
                <input required value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              </Campo>
              <button className="primario" disabled={resgate.enviando}>
                Registrar resgate
              </button>
              <button type="button" className="link" onClick={() => setSelecionado(null)}>
                Fechar
              </button>
              <Erro erro={resgate.erro} />
            </form>
          </section>
        )}
      </section>
      <section className="cartao">
        <HelpHeading help="recompra">Previsão de recompra de ração</HelpHeading>
        <p className="meta">
          Média dos intervalos entre compras do mesmo produto pelo tutor (mínimo de três datas distintas). Não
          usa IA nem estima sem histórico suficiente.
        </p>
        <Erro erro={recompra.erro} />
        <Paginador lista={recompra} />
        {recompra.dados.length ? (
          <ul>
            {recompra.dados.map((r, i) => (
              <li key={i}>
                {r.tutor} · {r.produto} · previsão {r.previsao} · média {r.intervaloDias} dias ({r.intervalos}{' '}
                intervalos)
              </li>
            ))}
          </ul>
        ) : (
          <p>Histórico insuficiente para estimar recompra.</p>
        )}
      </section>
    </>
  );
}
function Exportacoes() {
  return (
    <section className="cartao">
      <HelpHeading help="exportacao">Exportar dados</HelpHeading>
      <p>CSV UTF-8 para planilhas. Os arquivos contêm dados da loja; guarde-os em local protegido.</p>
      <div className="acoes">
        {['produtos', 'tutores', 'pets', 'financeiro', 'vendas', 'comissoes', 'vacinas', 'estacoes'].map(
          (x) => (
            <a className="botao" href={'/api/gestao/exportar/' + x} download={x + '.csv'} key={x}>
              Exportar {x}
            </a>
          )
        )}
      </div>
      <div className="acoes">
        {['produtos', 'tutores', 'pets', 'financeiro', 'vendas', 'comissoes', 'vacinas', 'estacoes'].map(
          (x) => (
            <a
              className="botao"
              href={'/api/gestao/exportar/' + x + '?formato=xlsx'}
              download={x + '.xlsx'}
              key={x}
            >
              Excel: {x}
            </a>
          )
        )}
      </div>
      <button className="secundario" onClick={() => window.print()}>
        Imprimir / salvar página em PDF
      </button>
      <Importacao />
    </section>
  );
}
type Rota = {
  id: string;
  agendamento_id: number;
  tipo: string;
  endereco: string;
  horario: string;
  status: string;
  motorista: string;
  pet: string;
  tutor: string;
  revision: number;
};
export function Transporte() {
  const [dia, setDia] = useState(hoje()),
    [agendamento, setAgendamento] = useState(''),
    [tipo, setTipo] = useState('busca'),
    [end, setEnd] = useState(''),
    [hora, setHora] = useState('09:00'),
    [motorista, setMotorista] = useState(''),
    [obs, setObs] = useState('');
  const agenda = useDados<{ id: number; pet: string; tutor: string; status: string }[]>(
      '/api/agenda?de=' +
        encodeURIComponent(iso(dia || hoje())) +
        '&ate=' +
        encodeURIComponent(iso(prox(dia || hoje()))),
      []
    ),
    rotas = useDados<Rota[]>(
      '/api/gestao/transporte?de=' +
        encodeURIComponent(iso(dia || hoje())) +
        '&ate=' +
        encodeURIComponent(iso(prox(dia || hoje()))),
      []
    );
  const salvar = useEnvio((commandId) =>
    api('POST', '/api/gestao/transporte', {
      commandId,
      agendamentoId: Number(agendamento),
      tipo,
      endereco: end,
      horario: new Date(dia + 'T' + hora).toISOString(),
      motorista,
      observacoes: obs
    })
  );
  const mudar = useEnvio((commandId, r: Rota, status: string) =>
    api('POST', '/api/gestao/transporte/' + r.id + '/status', { commandId, revision: r.revision, status })
  );
  return (
    <section className="pagina">
      <header className="pagina-topo">
        <h1>Táxi dog — busca e entrega</h1>
      </header>
      <section className="cartao">
        <Campo rotulo="Data da rota">
          <input
            type="date"
            value={dia}
            onChange={(e) => {
              setDia(e.target.value);
              setAgendamento('');
            }}
          />
        </Campo>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await salvar.enviar()) {
              setEnd('');
              setObs('');
              void rotas.carregar();
            }
          }}
        >
          <Campo rotulo="Atendimento">
            <select required value={agendamento} onChange={(e) => setAgendamento(e.target.value)}>
              <option value="">Selecione</option>
              {agenda.dados
                .filter((a) => !['cancelado', 'faltou'].includes(a.status))
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.pet} · {a.tutor}
                  </option>
                ))}
            </select>
          </Campo>
          <Campo rotulo="Tipo">
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="busca">Buscar pet</option>
              <option value="entrega">Entregar pet</option>
            </select>
          </Campo>
          <Campo rotulo="Endereço">
            <input required value={end} onChange={(e) => setEnd(e.target.value)} />
          </Campo>
          <Campo rotulo="Horário">
            <input type="time" required value={hora} onChange={(e) => setHora(e.target.value)} />
          </Campo>
          <Campo rotulo="Motorista">
            <input value={motorista} onChange={(e) => setMotorista(e.target.value)} />
          </Campo>
          <Campo rotulo="Observações">
            <input value={obs} onChange={(e) => setObs(e.target.value)} />
          </Campo>
          <button className="primario" disabled={salvar.enviando}>
            Registrar transporte
          </button>
          <Erro erro={salvar.erro} />
          <Erro erro={agenda.erro} />
        </form>
      </section>
      <section className="cartao">
        <HelpHeading help="rota">Rota do dia — ordem de horário</HelpHeading>
        <Paginador lista={rotas} />
        <Erro erro={rotas.erro} />
        <Erro erro={mudar.erro} />
        <ul className="lista-simples">
          {rotas.dados
            .filter((r) => new Date(r.horario).toLocaleDateString('sv-SE') === dia)
            .map((r) => (
              <li key={r.id}>
                <strong>
                  {new Date(r.horario).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ·{' '}
                  {r.tipo} · {r.pet}
                </strong>
                <p>
                  {r.tutor} · {r.endereco} · {r.motorista || 'Sem motorista'}
                </p>
                <p>{r.status}</p>
                {(r.status === 'pendente' || r.status === 'em_rota') && (
                  <div className="acoes">
                    {(r.status === 'pendente' ? ['em_rota', 'cancelado'] : ['concluido', 'cancelado']).map(
                      (s) => (
                        <button
                          className="secundario"
                          key={s}
                          disabled={mudar.enviando}
                          onClick={async () => {
                            if (await mudar.enviar(r, s)) void rotas.carregar();
                          }}
                        >
                          {s === 'em_rota' ? 'Iniciar rota' : s === 'concluido' ? 'Concluir' : 'Cancelar'}
                        </button>
                      )
                    )}
                  </div>
                )}
              </li>
            ))}
        </ul>
      </section>
    </section>
  );
}

function Importacao() {
  const [tipo, setTipo] = useState('produtos'),
    [csv, setCsv] = useState(''),
    [nome, setNome] = useState(''),
    [erro, setErro] = useState<unknown>(null),
    [p, setP] = useState<{
      total: number;
      validos: number;
      erros: { linha: number; mensagem: string }[];
      previa: { linha: number; nome: string }[];
    } | null>(null),
    [resultado, setResultado] = useState('');
  const preview = useEnvio(() =>
    api<NonNullable<typeof p>>('POST', '/api/gestao/importar/previa', { tipo, csv })
  );
  const importar = useEnvio((commandId) =>
    api<{ importados: number }>('POST', '/api/gestao/importar', { commandId, tipo, csv })
  );
  return (
    <section className="cartao">
      <h3>Importação de cadastros CSV / XLSX</h3>
      <p>
        Até 1.000 registros por arquivo. Importe tutores antes dos pets. Use o modelo; preço em centavos,
        estoque mínimo em unidades ou gramas. Não importa consentimento de WhatsApp.
      </p>
      <Campo rotulo="Cadastro">
        <select
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value);
            setP(null);
            setCsv('');
            setNome('');
            setResultado('');
          }}
        >
          <option value="produtos">Produtos</option>
          <option value="tutores">Tutores</option>
          <option value="pets">Pets</option>
        </select>
      </Campo>
      <a className="botao" href={'/api/gestao/importar/modelo/' + tipo} download>
        Baixar modelo CSV
      </a>
      <a className="botao" href={'/api/gestao/importar/modelo/' + tipo + '?formato=xlsx'} download>
        Baixar modelo Excel
      </a>
      <Campo rotulo="Arquivo CSV ou XLSX" help="importacao">
        <input
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          key={tipo}
          onChange={async (e) => {
            setP(null);
            setResultado('');
            setCsv('');
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > (file.name.toLowerCase().endsWith('.xlsx') ? 2 * 1024 * 1024 : 600000)) {
              setErro(new Error('Arquivo acima do limite.'));
              return;
            }
            try {
              setCsv(file.name.toLowerCase().endsWith('.xlsx') ? await xlsxParaCsv(file) : await file.text());
              setNome(file.name);
              setErro(null);
            } catch (e) {
              setErro(e instanceof Error ? e : new Error('Não foi possível ler o arquivo.'));
            }
          }}
        />
      </Campo>
      {nome && <p>{nome}</p>}
      <button
        className="secundario"
        disabled={!csv || preview.enviando}
        onClick={async () => {
          const r = await preview.enviar();
          if (r) setP(r);
        }}
      >
        Validar prévia
      </button>
      <Erro erro={erro} />
      <Erro erro={preview.erro} />
      <Erro erro={importar.erro} />
      {p && (
        <>
          <p>
            {p.validos} de {p.total} registros válidos.
          </p>
          <ul>
            {p.erros.map((e) => (
              <li key={e.linha}>
                Linha {e.linha}: {e.mensagem}
              </li>
            ))}
          </ul>
          <ul>
            {p.previa.map((l) => (
              <li key={l.linha}>
                Linha {l.linha}: {l.nome}
              </li>
            ))}
          </ul>
          <button
            className="primario"
            disabled={p.erros.length > 0 || importar.enviando}
            onClick={async () => {
              if (window.confirm('Importar ' + p.validos + ' registros?')) {
                const r = await importar.enviar();
                if (r) {
                  setResultado(r.importados + ' registros importados.');
                  setP(null);
                  setCsv('');
                }
              }
            }}
          >
            Confirmar importação
          </button>
        </>
      )}
      {resultado && <p role="status">{resultado}</p>}
    </section>
  );
}

type Turno = { dia: number; inicio: number; fim: number };
type Escala = { id: number; nome: string; configurada: number; horarios: Turno[] };
const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const formatMin = (n: number) =>
  String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
const toMin = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
function Escalas() {
  const dados = useDados<Escala[]>('/api/gestao/escalas', []),
    [id, setId] = useState(''),
    [ativa, setAtiva] = useState(false),
    [turnos, setTurnos] = useState<Turno[]>([]),
    [dia, setDia] = useState(1),
    [ini, setIni] = useState('08:00'),
    [fim, setFim] = useState('17:00');
  const envio = useEnvio((commandId) =>
    api('POST', '/api/gestao/escalas', {
      commandId,
      profissionalId: Number(id),
      configurada: ativa,
      horarios: ativa ? turnos : []
    })
  );
  return (
    <section className="cartao">
      <HelpHeading help="escalas">Disponibilidade semanal por profissional</HelpHeading>
      <p>
        Horários no fuso America/Sao_Paulo. A escala é opcional; quando configurada, novos agendamentos
        precisam caber em um intervalo. Adicione turnos separados para pausas.
      </p>
      <Campo rotulo="Profissional">
        <select
          required
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            const p = dados.dados.find((p) => String(p.id) === e.target.value);
            setAtiva(!!p?.configurada);
            setTurnos(p?.horarios ?? []);
          }}
        >
          <option value="">Selecione</option>
          {dados.dados.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      {id && (
        <>
          <label>
            <input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} /> Restringir
            novos agendamentos à escala
          </label>
          {ativa && (
            <>
              <div className="grade-2">
                <Campo rotulo="Dia">
                  <select value={dia} onChange={(e) => setDia(Number(e.target.value))}>
                    {diasSemana.map((d, i) => (
                      <option key={d} value={i}>
                        {d}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo rotulo="Início">
                  <input type="time" value={ini} onChange={(e) => setIni(e.target.value)} />
                </Campo>
                <Campo rotulo="Fim">
                  <input type="time" value={fim} onChange={(e) => setFim(e.target.value)} />
                </Campo>
              </div>
              <button
                className="secundario"
                disabled={!ini || !fim || toMin(ini) >= toMin(fim)}
                onClick={() => setTurnos((t) => [...t, { dia, inicio: toMin(ini), fim: toMin(fim) }])}
              >
                Adicionar turno
              </button>
              <ul>
                {turnos.map((t, i) => (
                  <li key={i}>
                    {diasSemana[t.dia]} {formatMin(t.inicio)}–{formatMin(t.fim)}{' '}
                    <button className="link" onClick={() => setTurnos((x) => x.filter((_, j) => i !== j))}>
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button
            className="primario"
            disabled={envio.enviando}
            onClick={async () => {
              if (await envio.enviar()) void dados.carregar();
            }}
          >
            Salvar escala
          </button>
          <Erro erro={envio.erro} />
        </>
      )}
      <Erro erro={dados.erro} />
    </section>
  );
}

type ExcecaoCalendario = {
  id: number;
  profissionalId: number | null;
  profissional: string | null;
  motivo: string;
  inicio: string;
  fim: string;
};
const hojeLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString();
const localParaIso = (dia: string, hora: string) => new Date(dia + 'T' + hora).toISOString();
const exibirPeriodo = (e: ExcecaoCalendario) => {
  const i = new Date(e.inicio),
    f = new Date(e.fim),
    data = i.toLocaleDateString('pt-BR'),
    fimData = new Date(f.getTime() - 1).toLocaleDateString('pt-BR'),
    diaInteiro = i.getHours() === 0 && i.getMinutes() === 0 && f.getHours() === 0 && f.getMinutes() === 0;
  if (diaInteiro) return data === fimData ? data + ' · dia inteiro' : data + ' a ' + fimData;
  return (
    data +
    ' · ' +
    i.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) +
    '–' +
    f.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  );
};
function Excecoes() {
  const inicioJanela = hojeLocal().slice(0, 10) + 'T00:00:00.000Z';
  const janela =
    '?de=' +
    encodeURIComponent(inicioJanela) +
    '&ate=' +
    encodeURIComponent(new Date(Date.parse(inicioJanela) + 180 * 86400000).toISOString());
  const dados = useDados<ExcecaoCalendario[]>('/api/agenda/excecoes' + janela, []),
    profissionais = useDados<Escala[]>('/api/gestao/escalas', []),
    [motivo, setMotivo] = useState(''),
    [profissionalId, setProfissionalId] = useState(''),
    [dia, setDia] = useState(() => hojeLocal().slice(0, 10)),
    [diaFim, setDiaFim] = useState(() => hojeLocal().slice(0, 10)),
    [diaInteiro, setDiaInteiro] = useState(true),
    [ini, setIni] = useState('08:00'),
    [fim, setFim] = useState('18:00'),
    [aviso, setAviso] = useState('');
  const periodo = () =>
    diaInteiro
      ? {
          inicio: localParaIso(dia, '00:00'),
          fim: localParaIso(diaFim < dia ? dia : diaFim, '00:00')
        }
      : { inicio: localParaIso(dia, ini), fim: localParaIso(dia, fim) };
  const envio = useEnvio(async (commandId) => {
    const p = periodo();
    const r = (await api('POST', '/api/gestao/excecoes', {
      commandId,
      motivo: motivo.trim(),
      profissionalId: profissionalId ? Number(profissionalId) : null,
      inicio: p.inicio,
      fim: diaInteiro ? new Date(Date.parse(p.fim) + 86400000).toISOString() : p.fim
    })) as { agendamentosExistentes: number };
    setAviso(
      r.agendamentosExistentes
        ? 'Bloqueio criado. Há ' +
            r.agendamentosExistentes +
            ' agendamento(s) já marcado(s) nesse período; remarque ou cancele manualmente.'
        : 'Bloqueio criado.'
    );
    return r;
  });
  const remover = useEnvio((commandId, id?: number) =>
    api('POST', '/api/gestao/excecoes/' + id + '/remover', { commandId })
  );
  return (
    <section className="cartao">
      <HelpHeading help="excecoes">Feriados e bloqueios de calendário</HelpHeading>
      <p>
        Um bloqueio impede novos agendamentos no período. Sem profissional, vale para toda a unidade
        (feriado). Agendamentos já existentes não são cancelados automaticamente.
      </p>
      <Campo rotulo="Motivo">
        <input
          required
          maxLength={120}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Feriado, manutenção, folga"
        />
      </Campo>
      <Campo rotulo="Profissional">
        <select value={profissionalId} onChange={(e) => setProfissionalId(e.target.value)}>
          <option value="">Toda a unidade</option>
          {profissionais.dados.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      <label>
        <input type="checkbox" checked={diaInteiro} onChange={(e) => setDiaInteiro(e.target.checked)} /> Dia
        inteiro
      </label>
      <div className="grade-2">
        <Campo rotulo={diaInteiro ? 'Primeiro dia' : 'Dia'}>
          <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
        </Campo>
        {diaInteiro ? (
          <Campo rotulo="Último dia">
            <input type="date" min={dia} value={diaFim} onChange={(e) => setDiaFim(e.target.value)} />
          </Campo>
        ) : (
          <>
            <Campo rotulo="Início">
              <input type="time" value={ini} onChange={(e) => setIni(e.target.value)} />
            </Campo>
            <Campo rotulo="Fim">
              <input type="time" value={fim} onChange={(e) => setFim(e.target.value)} />
            </Campo>
          </>
        )}
      </div>
      <button
        className="primario"
        disabled={envio.enviando || motivo.trim().length < 2 || (!diaInteiro && ini >= fim)}
        onClick={async () => {
          if (await envio.enviar()) {
            setMotivo('');
            void dados.carregar();
          }
        }}
      >
        Bloquear período
      </button>
      {aviso && <p role="status">{aviso}</p>}
      <Erro erro={envio.erro} />
      <h3>Próximos 180 dias</h3>
      {dados.dados.length === 0 ? (
        <p>Nenhum bloqueio registrado.</p>
      ) : (
        <ul>
          {dados.dados.map((e) => (
            <li key={e.id}>
              <strong>{e.motivo}</strong> · {exibirPeriodo(e)} · {e.profissional ?? 'toda a unidade'}{' '}
              <button
                className="link"
                disabled={remover.enviando}
                onClick={async () => {
                  if (await remover.enviar(e.id)) void dados.carregar();
                }}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}
      <Erro erro={remover.erro} />
      <Erro erro={dados.erro} />
    </section>
  );
}
