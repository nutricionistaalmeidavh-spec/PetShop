import type { PetReferencia } from '../perfilPet.ts';
import type { DestinoBusca } from '../navegacao.ts';
import { Mascote, PetLoading } from '../Mascote.tsx';
import { confirmarOperacao } from '../GuiaPet.tsx';
import { Star } from 'lucide-react';
import { FotoCadastro } from '../FotoCadastro.tsx';
import { ProdutoIcone } from '../PetVisual.tsx';
import { useDados, Paginador } from '../useDados.tsx';
import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../api.ts';
import { lerPesoSerial } from '../balanca.ts';
import { ReembolsoValores, valoresVazios, pagamentosReembolso, somaReembolso } from '../ReembolsoValores.tsx';
import { Campo, Erro, useEnvio, HelpHeading, ChipServico } from '../ui.tsx';
import { formatarCentavos as moeda } from '@petshop/domain';
type Produto = {
  id: string;
  nome: string;
  codigo: string | null;
  unidade: 'un' | 'kg';
  precoCentavos: number;
  minimo: number;
  saldo: number;
  disponivel: number;
  categoria: string;
  temFoto?: boolean;
  favorito?: boolean;
  marca: string;
  ativo: number;
};
type Caixa = {
  id: string;
  abertura: number;
  esperadoCentavos: number;
  movimentos: { id: string; tipo: string; forma: string; valor: number; em: string }[];
};
type Venda = {
  id: string;
  totalCentavos: number;
  em: string;
  estornadoEm: string | null;
  tutor: string | null;
  atendimentoId: string | null;
};
type Conta = {
  id: string;
  tipo: string;
  descricao: string;
  valor: number;
  saldo: number;
  abatido: number;
  tutor: string | null;
  fornecedor: string | null;
  vencimento: string | null;
  cancelado_em: string | null;
};
type Tutor = { id: number; nome: string };
type Atendimento = {
  id: number;
  pet: string;
  petId: number;
  tutorId: number;
  tutor: string;
  precoCentavos: number;
  status: string;
  acerto?: string | null;
  servico?: string;
  categorias?: string | null;
};
type Fornecedor = { id: string; nome: string };
type Lote = {
  id: string;
  nome: string;
  codigo: string;
  validade: string | null;
  saldo: number;
  custoCentavos: number;
};
const cent = (s: string) => {
  const n = s.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(n) ? Math.round(Number(n) * 100) : NaN;
};
const quantidade = (p: Produto, s: string) => {
  const n = Number(s.replace(',', '.'));
  return p.unidade === 'kg' ? Math.round(n * 1000) : Number.isInteger(n) ? n : NaN;
};
const exibirQtd = (p: Produto, n: number) =>
  p.unidade === 'kg' ? (n / 1000).toLocaleString('pt-BR') + ' kg' : n + ' un';
const hoje = () => new Date().toLocaleDateString('sv-SE');
const amanha = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString('sv-SE');
};
const formaOp = (
  <>
    <option value="pix">Pix</option>
    <option value="dinheiro">Dinheiro</option>
    <option value="cartao">Cartão</option>
  </>
);
export function Comercial({
  pagina,
  admin,
  destino,
  aoAbrirPet,
  ativo = true,
  aoPendente
}: {
  ativo?: boolean;
  aoPendente?: (v: boolean) => void;
  aoAbrirPet?: (pet: PetReferencia) => void;
  pagina: 'pdv' | 'estoque' | 'financeiro';
  admin: boolean;
  destino?: DestinoBusca | null;
}) {
  const [caixaAberto, setCaixaAberto] = useState(false);
  const [buscaEstoque, setBuscaEstoque] = useState(
    destino?.resultado.tipo === 'produto' ? destino.resultado.nome : ''
  );
  useEffect(() => {
    if (pagina === 'estoque' && destino?.resultado.tipo === 'produto')
      setBuscaEstoque(destino.resultado.nome);
  }, [pagina, destino]);
  const produtos = useDados<Produto[]>('/api/erp/produtos?busca=' + encodeURIComponent(buscaEstoque), []),
    caixa = useDados<Caixa | null>('/api/erp/caixa', null);
  const recarregarProdutos = produtos.carregar,
    recarregarCaixa = caixa.carregar;
  useEffect(() => {
    if (ativo && pagina === 'pdv') {
      void recarregarProdutos();
      void recarregarCaixa();
    }
  }, [ativo, pagina, recarregarProdutos, recarregarCaixa]);
  const refresh = () => {
    void produtos.carregar();
    void caixa.carregar();
  };
  return (
    <section className={pagina === 'pdv' ? 'pagina pdv-estacao' : 'pagina'}>
      <header className="pagina-topo">
        <h1>
          {pagina === 'pdv'
            ? 'Ponto de venda'
            : pagina === 'estoque'
              ? 'Produtos e estoque'
              : 'Caixa e financeiro'}
        </h1>
      </header>
      <Erro erro={produtos.erro} />
      <Erro erro={caixa.erro} />
      {pagina === 'pdv' && (
        <>
          <details
            className="pdv-caixa cartao"
            open={!caixa.dados || caixaAberto}
            onToggle={(e) => {
              if (caixa.dados) setCaixaAberto(e.currentTarget.open);
            }}
          >
            <summary>
              <strong>{caixa.dados ? 'Controle de caixa · aberto' : 'Controle de caixa · fechado'}</strong>
              <span className="meta">
                {caixa.dados ? 'Suprimento, sangria e fechamento' : 'Abra o caixa para vender'}
              </span>
            </summary>
            <ControleCaixa caixa={caixa.dados} refresh={refresh} />
          </details>
          <PDV
            produtos={produtos.dados}
            caixa={caixa.dados}
            refresh={refresh}
            admin={admin}
            destino={destino}
            aoAbrirPet={aoAbrirPet}
            ativo={ativo}
            aoPendente={aoPendente}
          />
        </>
      )}
      {pagina === 'estoque' && admin && (
        <>
          <Campo rotulo="Buscar produto no estoque">
            <input value={buscaEstoque} onChange={(e) => setBuscaEstoque(e.target.value)} />
          </Campo>
          <Paginador lista={produtos} />
          <Estoque produtos={produtos.dados} refresh={refresh} />
        </>
      )}
      {pagina === 'financeiro' && (
        <>
          <ControleCaixa caixa={caixa.dados} refresh={refresh} />
          <Contas admin={admin} refresh={refresh} />
          {admin && <Financeiro />}
        </>
      )}
    </section>
  );
}
function ControleCaixa({ caixa, refresh }: { caixa: Caixa | null; refresh: () => void }) {
  const [valor, setValor] = useState('0'),
    [tipo, setTipo] = useState('suprimento'),
    [motivo, setMotivo] = useState(''),
    [resultado, setResultado] = useState('');
  const envio = useEnvio((commandId, acao: string) =>
    api<{ diferenca?: number }>('POST', '/api/erp/caixa/' + acao, {
      commandId,
      valorCentavos: cent(valor),
      tipo,
      motivo
    })
  );
  async function executar(acao: string) {
    if (acao === 'fechar' && !window.confirm('Confirma o fechamento do caixa?')) return;
    const r = await envio.enviar(acao);
    if (r) {
      setResultado(acao === 'fechar' ? 'Diferença: ' + moeda(r.diferenca ?? 0) : 'Operação registrada.');
      setValor('0');
      refresh();
    }
  }
  return (
    <section className="cartao">
      <h2>Caixa {caixa ? 'aberto' : 'fechado'}</h2>
      {caixa && (
        <p>
          Dinheiro esperado: <strong>{moeda(caixa.esperadoCentavos)}</strong>
        </p>
      )}
      <Campo rotulo={caixa ? 'Valor da operação (R$)' : 'Fundo de troco (R$)'} help="valorCaixa">
        <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
      </Campo>
      {caixa ? (
        <>
          <div className="grade-2">
            <Campo rotulo="Movimento" help="movimentoCaixa">
              <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="suprimento">Suprimento</option>
                <option value="sangria">Sangria</option>
              </select>
            </Campo>
            <Campo rotulo="Motivo">
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </Campo>
          </div>
          <div className="acoes">
            <button
              className="secundario"
              disabled={envio.enviando || !(cent(valor) > 0) || !motivo.trim()}
              onClick={() => void executar('movimento')}
            >
              Registrar movimento
            </button>
            <button
              className="secundario"
              disabled={envio.enviando || !Number.isFinite(cent(valor))}
              onClick={() => void executar('fechar')}
            >
              Fechar com valor contado
            </button>
          </div>
        </>
      ) : (
        <button
          className="primario"
          disabled={envio.enviando || !Number.isFinite(cent(valor))}
          onClick={() => void executar('abrir')}
        >
          Abrir caixa
        </button>
      )}
      <Erro erro={envio.erro} />
      {resultado && <p role="status">{resultado}</p>}
    </section>
  );
}
function PDV({
  produtos,
  caixa,
  refresh,
  admin,
  destino,
  aoAbrirPet,
  ativo = true,
  aoPendente
}: {
  ativo?: boolean;
  aoPendente?: (v: boolean) => void;
  aoAbrirPet?: (pet: PetReferencia) => void;
  destino?: DestinoBusca | null;
  produtos: Produto[];
  caixa: Caixa | null;
  refresh: () => void;
  admin: boolean;
}) {
  const [busca, setBusca] = useState(
      destino?.resultado.tipo === 'produto' ? (destino.resultado.codigo ?? destino.resultado.nome) : ''
    ),
    [qtd, setQtd] = useState('1'),
    [carrinho, setCarrinho] = useState<Record<string, number>>({}),
    [tutor, setTutor] = useState(''),
    [atendimento, setAtendimento] = useState(''),
    [forma, setForma] = useState('pix'),
    [valor, setValor] = useState(''),
    [pgs, setPgs] = useState<{ forma: string; valorCentavos: number }[]>([]),
    [erro, setErro] = useState<unknown>(null),
    [recibo, setRecibo] = useState<{
      venda: {
        id: string;
        total: number;
        em: string;
        tutor: string | null;
        estornado_em: string | null;
        petId?: number | null;
        pet?: string | null;
        temFoto?: number;
      };
      totalDevolvido: number;
      itens: {
        id: string;
        produto_id: string | null;
        unidade: string | null;
        descricao: string;
        quantidade: number;
        quantidadeDevolvida: number;
        valorDevolvido: number;
        total: number;
      }[];
      pagamentos: { forma: string; valor: number }[];
      fiado: { valor: number; saldo: number } | null;
    } | null>(null);
  const [buscaTutor, setBuscaTutor] = useState(''),
    [tutorEscolhido, setTutorEscolhido] = useState<Tutor | null>(null),
    [produtosCarrinho, setProdutosCarrinho] = useState<Record<string, Produto>>({});
  const [categoriaVitrine, setCategoriaVitrine] = useState<string | null>(null);
  const [soFavoritos, setSoFavoritos] = useState(false);
  const favoritoEnvio = useEnvio((commandId, p: Produto) =>
    api('POST', '/api/erp/produtos/' + p.id + '/favorito', { commandId, favorito: !p.favorito })
  );
  const categoriasVitrine = useDados<{ categoria: string }[]>('/api/erp/categorias', []);
  const vitrine = useDados<Produto[]>(
    '/api/erp/produtos?ativos=1&porPagina=8' +
      (categoriaVitrine === null ? '' : '&categoria=' + encodeURIComponent(categoriaVitrine)) +
      (soFavoritos ? '&favoritos=1' : ''),
    []
  );
  const resultados = useDados<Produto[]>(
    '/api/erp/produtos?porPagina=15&busca=' + encodeURIComponent(busca),
    []
  );
  const input = useRef<HTMLInputElement>(null),
    tutores = useDados<{ itens?: Tutor[] } | Tutor[]>(
      '/api/tutores?porPagina=100&busca=' + encodeURIComponent(buscaTutor),
      []
    ),
    ag = useDados<Atendimento[]>(
      '/api/agenda?de=' +
        encodeURIComponent(new Date(hoje() + 'T00:00:00').toISOString()) +
        '&ate=' +
        encodeURIComponent(new Date(amanha() + 'T00:00:00').toISOString()),
      []
    ),
    vendas = useDados<Venda[]>('/api/erp/vendas', []);
  const listaBase = Array.isArray(tutores.dados) ? tutores.dados : (tutores.dados.itens ?? []);
  const listaT =
    tutorEscolhido && !listaBase.some((t) => t.id === tutorEscolhido.id)
      ? [tutorEscolhido, ...listaBase]
      : listaBase;
  const prontos = ag.dados.filter(
    (a) => a.status === 'pronto' && !a.acerto && (!tutor || String(a.tutorId) === tutor)
  );
  const selecionado = ag.dados.find((a) => String(a.id) === atendimento);
  function escolherAtendimento(id: string) {
    setAtendimento(id);
    const a = ag.dados.find((x) => String(x.id) === id);
    if (a) {
      setTutor(String(a.tutorId));
      setTutorEscolhido({ id: a.tutorId, nome: a.tutor });
    }
  }
  const caixaId = caixa?.id;
  useEffect(() => {
    if (ativo && caixaId) input.current?.focus();
  }, [caixaId, ativo]);
  useEffect(() => {
    aoPendente?.(Object.keys(carrinho).length > 0 || pgs.length > 0 || !!atendimento);
  }, [carrinho, pgs, atendimento, aoPendente]);
  useEffect(() => {
    const pendente = Object.keys(carrinho).length > 0 || pgs.length > 0 || !!atendimento;
    const impedir = (e: BeforeUnloadEvent) => {
      if (pendente) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', impedir);
    return () => window.removeEventListener('beforeunload', impedir);
  }, [carrinho, pgs, atendimento]);
  const itens = Object.entries(carrinho).flatMap(([id, q]) => {
    const p = produtos.find((p) => p.id === id) ?? produtosCarrinho[id];
    return p ? [{ p, q, total: Math.round((p.precoCentavos * q) / (p.unidade === 'kg' ? 1000 : 1)) }] : [];
  });
  const total = itens.reduce((n, i) => n + i.total, selecionado?.precoCentavos ?? 0),
    pago = pgs.reduce((n, p) => n + p.valorCentavos, 0);
  const envio = useEnvio((commandId) =>
    api<{ id: string; totalCentavos: number }>('POST', '/api/erp/vendas', {
      commandId,
      ...(tutor ? { tutorId: Number(tutor) } : {}),
      ...(atendimento ? { agendamentoId: Number(atendimento) } : {}),
      itens: itens.map((i) => ({ produtoId: i.p.id, quantidade: i.q })),
      pagamentos: pgs
    })
  );
  const estorno = useEnvio((commandId, id: string, motivo: string) =>
    api('POST', '/api/erp/vendas/' + id + '/estornar', { commandId, motivo })
  );
  const carrinhoRef = useRef(carrinho);
  carrinhoRef.current = carrinho;
  const incluir = useCallback(
    (p: Produto, quant: string) => {
      const q = quantidade(p, quant);
      if (!caixaId) {
        setErro(new Error('Abra o caixa antes de adicionar produtos.'));
        return;
      }
      if (!Number.isInteger(q) || q <= 0) {
        setErro(new Error('Quantidade inválida'));
        return;
      }
      const nova = (carrinhoRef.current[p.id] ?? 0) + q;
      if (nova > p.disponivel) {
        setErro(new Error('Quantidade excede o estoque disponível.'));
        return;
      }
      const prox = { ...carrinhoRef.current, [p.id]: nova };
      carrinhoRef.current = prox;
      setProdutosCarrinho((prev) => ({ ...prev, [p.id]: p }));
      setCarrinho(prox);
      setBusca('');
      setQtd('1');
      setErro(null);
      input.current?.focus();
    },
    [caixaId]
  );
  const destinoTratado = useRef<number | null>(null);
  useEffect(() => {
    if (!destino || destinoTratado.current === destino.nonce) return;
    destinoTratado.current = destino.nonce;
    const r = destino.resultado;
    if (r.tipo === 'produto') {
      setBusca(r.codigo ?? r.nome);
      if (destino.modo === 'adicionar' && caixa && r.unidade === 'un') {
        void api<Produto[]>(
          'GET',
          '/api/erp/produtos?ativos=1&produtoId=' + encodeURIComponent(r.id) + '&porPagina=1'
        ).then((rows) => {
          const p = rows[0];
          if (!p) {
            setErro(new Error('Produto indisponível.'));
            return;
          }
          incluir(p, '1');
        }, setErro);
      } else {
        input.current?.focus();
      }
    } else if (r.tipo === 'venda') {
      void api<NonNullable<typeof recibo>>('GET', '/api/erp/vendas/' + encodeURIComponent(r.id)).then(
        setRecibo,
        setErro
      );
    } else if (r.tipo === 'tutor') {
      setTutor(String(r.id));
      setAtendimento('');
      setTutorEscolhido({ id: Number(r.id), nome: r.nome });
      setBuscaTutor(r.nome);
    }
  }, [destino, caixa, incluir]);
  function add(p: Produto) {
    incluir(p, qtd);
  }
  function ver(id: string) {
    void api<NonNullable<typeof recibo>>('GET', '/api/erp/vendas/' + id).then(setRecibo, setErro);
  }
  async function finalizar() {
    const r = await envio.enviar();
    if (r) {
      confirmarOperacao('Venda registrada!', 'Pagamento e venda registrados com sucesso.');
      setCarrinho({});
      setProdutosCarrinho({});
      setPgs([]);
      setTutor('');
      setTutorEscolhido(null);
      setAtendimento('');
      setValor('');
      refresh();
      void ag.carregar();
      void vendas.carregar();
      void vitrine.carregar();
      ver(r.id);
      input.current?.focus();
    }
  }
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (!ativo || document.querySelector('dialog[open]')) return;
      if (e.key === 'F2') {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === 'F3') {
        e.preventDefault();
        document.getElementById('pdv-qtd')?.focus();
      }
      if (e.key === 'F6') {
        e.preventDefault();
        document.getElementById('pdv-pg')?.focus();
      }
      if (e.key === 'F8') {
        e.preventDefault();
        if (!e.repeat) (document.getElementById('pdv-finalizar') as HTMLButtonElement | null)?.click();
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [ativo]);
  return (
    <>
      <div className="pdv-duas-colunas">
        <section className="cartao pdv-catalogo" aria-label="Produtos e leitura">
          <h2>Nova venda</h2>
          <div className="grade-2">
            <Campo
              rotulo="Produto / código de barras (F2)"
              ajuda="Busque pelo nome ou escaneie o código de barras e pressione Enter. F2 retorna ao campo de busca."
            >
              <input
                ref={input}
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onKeyDown={async (e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const codigo = busca.trim();
                    if (!codigo) return;
                    try {
                      const lista = await api<Produto[]>(
                        'GET',
                        '/api/erp/produtos?codigo=' + encodeURIComponent(codigo) + '&porPagina=1'
                      );
                      const p = lista.find((p) => p.ativo && p.codigo === codigo);
                      if (p) add(p);
                      else setErro(new Error('Código não encontrado.'));
                    } catch (err) {
                      setErro(err);
                    }
                  }
                }}
              />
            </Campo>
            <Campo rotulo="Quantidade (F3) — unidades ou kg" help="quantidadePdv">
              <input id="pdv-qtd" value={qtd} inputMode="decimal" onChange={(e) => setQtd(e.target.value)} />
            </Campo>
          </div>
          <PesoBalcao onPeso={(n) => setQtd(String(n))} />
          {busca && (
            <>
              <Erro erro={resultados.erro} />
              <ul className="lista-simples">
                {resultados.dados
                  .filter((p) => p.ativo)
                  .map((p) => (
                    <li key={p.id}>
                      <button className="link" onClick={() => add(p)}>
                        <ProdutoIcone
                          categoria={p.categoria}
                          nome={p.nome}
                          foto={p.temFoto ? '/api/fotos/produto/' + p.id : undefined}
                        />
                        {p.nome} · {moeda(p.precoCentavos)}/{p.unidade} · {exibirQtd(p, p.disponivel)}
                      </button>
                    </li>
                  ))}
              </ul>
              <Paginador lista={resultados} />
            </>
          )}
          <section className="pet-vitrine" aria-label="Catálogo visual do PDV">
            <h3>Catálogo de produtos</h3>
            <div className="acoes" aria-label="Categorias do catálogo">
              <button
                type="button"
                className={categoriaVitrine === null && !soFavoritos ? 'primario' : 'secundario'}
                aria-pressed={categoriaVitrine === null && !soFavoritos}
                onClick={() => {
                  setCategoriaVitrine(null);
                  setSoFavoritos(false);
                }}
              >
                Todos
              </button>
              <button
                type="button"
                className={soFavoritos ? 'primario' : 'secundario'}
                aria-pressed={soFavoritos}
                onClick={() => {
                  setSoFavoritos(!soFavoritos);
                  setCategoriaVitrine(null);
                }}
              >
                <Star size={16} aria-hidden="true" /> Favoritos
              </button>
              {categoriasVitrine.dados.map(({ categoria }) => (
                <button
                  type="button"
                  key={categoria}
                  className={categoriaVitrine === categoria ? 'primario' : 'secundario'}
                  aria-pressed={categoriaVitrine === categoria}
                  onClick={() => setCategoriaVitrine(categoria)}
                >
                  {categoria || 'Sem categoria'}
                </button>
              ))}
            </div>
            <Erro erro={vitrine.erro || categoriasVitrine.erro || favoritoEnvio.erro} />
            {vitrine.carregando && <PetLoading texto="Carregando catálogo…" skeleton />}
            <div className="pet-vitrine-grid">
              {vitrine.dados.map((p) => (
                <div className="pet-produto-bloco" key={p.id}>
                  <button
                    type="button"
                    className="pet-produto-card"
                    disabled={!caixa || p.disponivel <= 0}
                    onClick={() => add(p)}
                  >
                    <ProdutoIcone
                      categoria={p.categoria}
                      nome={p.nome}
                      foto={p.temFoto ? '/api/fotos/produto/' + p.id : undefined}
                    />
                    <strong>{p.nome}</strong>
                    <span>
                      {moeda(p.precoCentavos)}/{p.unidade}
                    </span>
                    <small>Disponível: {exibirQtd(p, p.disponivel)}</small>
                  </button>
                  <button
                    type="button"
                    className="secundario pet-favorito"
                    aria-pressed={!!p.favorito}
                    aria-label={(p.favorito ? 'Remover dos favoritos: ' : 'Favoritar: ') + p.nome}
                    disabled={favoritoEnvio.enviando || vitrine.carregando}
                    onClick={async () => {
                      if (await favoritoEnvio.enviar(p)) await vitrine.carregar();
                    }}
                  >
                    <Star size={16} fill={p.favorito ? 'currentColor' : 'none'} aria-hidden="true" />{' '}
                    {p.favorito ? 'Favorito' : 'Favoritar'}
                  </button>
                </div>
              ))}
            </div>
            {!vitrine.carregando && !vitrine.dados.length && (
              <div className="pet-vitrine-vazio">
                <Mascote cena="estoque" compacto />
                <p className="meta">
                  {soFavoritos
                    ? 'Nenhum favorito neste filtro. Selecione Todos para favoritar produtos.'
                    : 'Nenhum produto nesta categoria.'}
                </p>
              </div>
            )}
            <Paginador lista={vitrine} />
          </section>
        </section>
        <section className="cartao pdv-carrinho" aria-label="Carrinho e pagamento">
          <div className="pdv-carrinho-topo">
            <h2>Carrinho</h2>
            <p className="meta">{itens.length + (selecionado ? 1 : 0)} item(ns)</p>
          </div>
          <Campo rotulo="Buscar tutor da venda">
            <input value={buscaTutor} onChange={(e) => setBuscaTutor(e.target.value)} />
          </Campo>
          <Paginador lista={tutores} />
          <Campo rotulo="Tutor (opcional)">
            <select
              value={tutor}
              onChange={(e) => {
                setTutor(e.target.value);
                setAtendimento('');
                setTutorEscolhido(listaT.find((t) => String(t.id) === e.target.value) ?? null);
              }}
            >
              <option value="">Venda avulsa</option>
              {listaT.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Atendimento pronto de hoje" help="vinculoAtendimento">
            <select value={atendimento} onChange={(e) => escolherAtendimento(e.target.value)}>
              <option value="">Sem atendimento</option>
              {prontos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.pet} · {a.tutor} · {moeda(a.precoCentavos)}
                </option>
              ))}
            </select>
          </Campo>
          {tutor && (
            <section className="pdv-prontos" aria-label="Atendimentos prontos deste tutor">
              <h3>Atendimentos prontos deste tutor</h3>
              {prontos.length ? (
                prontos.map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    className={String(a.id) === atendimento ? 'primario' : 'secundario'}
                    onClick={() => escolherAtendimento(String(a.id))}
                  >
                    {a.pet} · {a.servico ?? 'Atendimento'} · {moeda(a.precoCentavos)}
                  </button>
                ))
              ) : (
                <p className="meta">Nenhum atendimento pronto sem acerto hoje.</p>
              )}
            </section>
          )}
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Quantidade</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {itens.map((i) => (
                  <tr key={i.p.id}>
                    <td>{i.p.nome}</td>
                    <td>{exibirQtd(i.p, i.q)}</td>
                    <td>{moeda(i.total)}</td>
                    <td>
                      <button
                        className="link"
                        onClick={() =>
                          setCarrinho((v) =>
                            Object.fromEntries(Object.entries(v).filter(([id]) => id !== i.p.id))
                          )
                        }
                      >
                        Remover
                      </button>
                    </td>
                  </tr>
                ))}
                {selecionado && (
                  <tr>
                    <td>
                      Serviço: {selecionado.pet}
                      {aoAbrirPet && (
                        <button
                          type="button"
                          className="link"
                          onClick={() =>
                            aoAbrirPet({
                              id: selecionado.petId,
                              tutorId: selecionado.tutorId,
                              nome: selecionado.pet,
                              tutor: selecionado.tutor
                            })
                          }
                        >
                          Perfil de {selecionado.pet}
                        </button>
                      )}
                      {selecionado.servico && (
                        <div>
                          <ChipServico categorias={selecionado.categorias}>{selecionado.servico}</ChipServico>
                        </div>
                      )}
                    </td>
                    <td>1</td>
                    <td>{moeda(selecionado.precoCentavos)}</td>
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="pdv-total">
            <span>Total da venda</span>
            <h2>Total: {moeda(total)}</h2>
            <p>Pago: {moeda(pago)}</p>
          </div>
          <div className="grade-2">
            <Campo rotulo="Forma de pagamento">
              <select
                aria-label="Forma de pagamento"
                value={forma}
                onChange={(e) => setForma(e.target.value)}
              >
                {formaOp}
                <option value="fiado">Fiado</option>
              </select>
            </Campo>
            <Campo rotulo="Valor (F6)">
              <input
                id="pdv-pg"
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
              />
            </Campo>
          </div>
          <div className="acoes">
            <button
              className="secundario"
              disabled={!(cent(valor) > 0)}
              onClick={() => {
                setPgs((p) => [...p, { forma, valorCentavos: cent(valor) }]);
                setValor('');
              }}
            >
              Adicionar pagamento
            </button>
            <button
              className="link"
              disabled={total <= pago}
              onClick={() => setValor(((total - pago) / 100).toFixed(2))}
            >
              Preencher saldo
            </button>
          </div>
          <ul>
            {pgs.map((p, i) => (
              <li key={i}>
                {p.forma}: {moeda(p.valorCentavos)}{' '}
                <button className="link" onClick={() => setPgs((v) => v.filter((_, j) => j !== i))}>
                  Remover
                </button>
              </li>
            ))}
          </ul>
          <p>Falta: {moeda(total - pago)}</p>
          <button
            id="pdv-finalizar"
            className="primario"
            disabled={!caixa || total <= 0 || pago !== total || envio.enviando}
            onClick={() => void finalizar()}
          >
            Finalizar venda (F8)
          </button>
          <Erro erro={envio.erro} />
          <Erro erro={erro} />
        </section>
      </div>
      <section className="cartao">
        <h2>Vendas recentes</h2>
        <Paginador lista={vendas} />
        <Erro erro={vendas.erro} />
        <Erro erro={estorno.erro} />
        <ul className="lista-simples">
          {vendas.dados.map((v) => (
            <li key={v.id}>
              {new Date(v.em).toLocaleString('pt-BR')} · {v.tutor ?? 'Avulsa'} · {moeda(v.totalCentavos)}{' '}
              {v.estornadoEm ? '· Estornada' : ''}
              <div className="acoes">
                <button className="link" onClick={() => ver(v.id)}>
                  Comprovante
                </button>
                {admin && !v.estornadoEm && !v.atendimentoId && (
                  <button
                    className="link"
                    onClick={async () => {
                      const motivo = window.prompt('Motivo da devolução integral');
                      if (motivo?.trim() && (await estorno.enviar(v.id, motivo))) {
                        refresh();
                        void vendas.carregar();
                      }
                    }}
                  >
                    Estornar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      {recibo && (
        <section className="cartao comprovante">
          <HelpHeading help="comprovante">Comprovante não fiscal</HelpHeading>
          {recibo.venda.estornado_em && <strong>VENDA ESTORNADA — sem validade como recebimento</strong>}
          <div className="recibo-marca">
            <Mascote compacto />
            <div>
              <strong>PetShop ArtiSys</strong>
              <p className="meta">Registro comercial · não fiscal</p>
            </div>
          </div>
          {recibo.venda.pet && (
            <div className="recibo-pet">
              {recibo.venda.temFoto && (
                <img alt={'Foto de ' + recibo.venda.pet} src={'/api/fotos/pet/' + recibo.venda.petId} />
              )}
              <strong>{recibo.venda.pet}</strong>
            </div>
          )}
          <p>Venda {recibo.venda.id}</p>
          <p>
            {new Date(recibo.venda.em).toLocaleString('pt-BR')} · {recibo.venda.tutor ?? 'Avulsa'}
          </p>
          {recibo.itens.map((i, n) => (
            <p key={n}>
              {i.descricao} · {moeda(i.total)}
            </p>
          ))}
          <strong>Total {moeda(recibo.venda.total)}</strong>
          {recibo.totalDevolvido > 0 && <p>Devolvido: {moeda(recibo.totalDevolvido)}</p>}
          {recibo.pagamentos.map((p, n) => (
            <p key={n}>
              {p.forma}: {moeda(p.valor)}
            </p>
          ))}
          {recibo.fiado && (
            <p>
              Fiado original {moeda(recibo.fiado.valor)} · saldo em aberto {moeda(recibo.fiado.saldo)}
            </p>
          )}
          {admin && !recibo.venda.estornado_em && (
            <DevolverVenda
              recibo={recibo}
              atualizar={() => {
                ver(recibo.venda.id);
                refresh();
                void vendas.carregar();
              }}
            />
          )}
          <div className="acoes">
            <button
              className="secundario"
              onClick={() => {
                document.body.classList.add('imprimir-comprovante');
                try {
                  window.print();
                } finally {
                  document.body.classList.remove('imprimir-comprovante');
                }
              }}
            >
              Imprimir / salvar PDF
            </button>
            <a
              className="botao secundario"
              href={'/api/relatorios/recibo/' + recibo.venda.id + '.pdf'}
              download
            >
              Baixar comprovante PDF
            </a>
            <button className="link" onClick={() => setRecibo(null)}>
              Fechar
            </button>
          </div>
        </section>
      )}
    </>
  );
}
function Estoque({ produtos, refresh }: { produtos: Produto[]; refresh: () => void }) {
  const [edit, setEdit] = useState<Produto | null>(null),
    [nome, setNome] = useState(''),
    [codigo, setCodigo] = useState(''),
    [un, setUn] = useState<'un' | 'kg'>('un'),
    [preco, setPreco] = useState(''),
    [min, setMin] = useState('0'),
    [categoria, setCategoria] = useState(''),
    [marca, setMarca] = useState(''),
    [ativo, setAtivo] = useState(true);
  const [produtoId, setProdutoId] = useState(''),
    [q, setQ] = useState(''),
    [custo, setCusto] = useState(''),
    [lote, setLote] = useState(''),
    [validade, setValidade] = useState(''),
    [modo, setModo] = useState('entrada'),
    [motivo, setMotivo] = useState(''),
    [fornecedorId, setFornecedorId] = useState(''),
    [pag, setPag] = useState('pix'),
    [venc, setVenc] = useState(''),
    [fornecedor, setFornecedor] = useState('');
  const fornecedores = useDados<Fornecedor[]>('/api/erp/fornecedores', []),
    lotes = useDados<Lote[]>('/api/erp/lotes', []),
    movs = useDados<
      { id: string; nome: string; codigo: string; tipo: string; quantidade: number; em: string }[]
    >('/api/erp/estoque/movimentos', []);
  const [produtoEscolhido, setProdutoEscolhido] = useState<Produto | null>(null),
    [fornecedorEscolhido, setFornecedorEscolhido] = useState<Fornecedor | null>(null);
  const p = produtos.find((p) => p.id === produtoId) ?? produtoEscolhido;
  const opcoesProdutos = p && !produtos.some((x) => x.id === p.id) ? [p, ...produtos] : produtos;
  const opcoesFornecedores =
    fornecedorEscolhido && !fornecedores.dados.some((x) => x.id === fornecedorEscolhido.id)
      ? [fornecedorEscolhido, ...fornecedores.dados]
      : fornecedores.dados;
  const salvar = useEnvio((commandId) =>
    api('POST', '/api/erp/produtos' + (edit ? '/' + edit.id + '/editar' : ''), {
      commandId,
      nome,
      codigo,
      unidade: un,
      precoCentavos: cent(preco),
      minimo: un === 'kg' ? Math.round(Number(min.replace(',', '.')) * 1000) : Number(min),
      categoria,
      marca,
      ativo
    })
  );
  const salvarF = useEnvio((commandId) =>
    api('POST', '/api/erp/fornecedores', { commandId, nome: fornecedor })
  );
  const mover = useEnvio((commandId) => {
    const d = {
      produtoId,
      quantidade: p ? quantidade(p, q) : 0,
      custoCentavos: cent(custo),
      lote,
      validade: validade || null
    };
    return modo === 'compra'
      ? api('POST', '/api/erp/compras', {
          commandId,
          fornecedorId: fornecedorId || undefined,
          itens: [d],
          forma: pag,
          vencimento: venc || undefined
        })
      : modo === 'entrada'
        ? api('POST', '/api/erp/estoque/entrada', { commandId, ...d })
        : api('POST', '/api/erp/estoque/saida', {
            commandId,
            produtoId,
            quantidade: d.quantidade,
            tipo: modo,
            motivo
          });
  });
  function editar(p: Produto | null) {
    setEdit(p);
    setNome(p?.nome ?? '');
    setCodigo(p?.codigo ?? '');
    setUn(p?.unidade ?? 'un');
    setPreco(p ? (p.precoCentavos / 100).toFixed(2) : '');
    setMin(p ? String(p.minimo / (p.unidade === 'kg' ? 1000 : 1)) : '0');
    setCategoria(p?.categoria ?? '');
    setMarca(p?.marca ?? '');
    setAtivo(p ? !!p.ativo : true);
  }
  const atualizar = () => {
    refresh();
    void lotes.carregar();
    void movs.carregar();
  };
  return (
    <>
      <section className="cartao">
        <h2>{edit ? 'Editar produto' : 'Novo produto'}</h2>
        {edit && (
          <FotoCadastro
            key={edit.id}
            tipo="produto"
            id={edit.id}
            temFoto={!!(produtos.find((p) => p.id === edit.id) ?? edit).temFoto}
            aoSalvar={refresh}
          />
        )}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await salvar.enviar()) {
              editar(null);
              atualizar();
            }
          }}
        >
          <div className="grade-2">
            <Campo rotulo="Nome do produto">
              <input required value={nome} onChange={(e) => setNome(e.target.value)} />
            </Campo>
            <Campo rotulo="Código de barras">
              <input value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            </Campo>
            <Campo rotulo="Categoria">
              <input value={categoria} onChange={(e) => setCategoria(e.target.value)} />
            </Campo>
            <Campo rotulo="Marca">
              <input value={marca} onChange={(e) => setMarca(e.target.value)} />
            </Campo>
            <Campo rotulo="Unidade" help="unidade">
              <select aria-label="Unidade" value={un} onChange={(e) => setUn(e.target.value as 'un' | 'kg')}>
                <option value="un">Unidade</option>
                <option value="kg">Quilograma</option>
              </select>
            </Campo>
            <Campo rotulo="Preço por unidade ou kg (R$)">
              <input required value={preco} onChange={(e) => setPreco(e.target.value)} />
            </Campo>
            <Campo rotulo="Estoque mínimo (un/kg)" help="estoqueMin">
              <input value={min} onChange={(e) => setMin(e.target.value)} />
            </Campo>
            {edit && (
              <label>
                <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} /> Ativo
              </label>
            )}
          </div>
          <Erro erro={salvar.erro} />
          <button className="primario" disabled={salvar.enviando}>
            Salvar produto
          </button>
          {edit && (
            <button type="button" className="link" onClick={() => editar(null)}>
              Cancelar
            </button>
          )}
        </form>
      </section>
      <section className="cartao">
        <h2>Produtos cadastrados</h2>
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Preço</th>
                <th>Saldo total</th>
                <th>Disponível</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {produtos.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="pet-item">
                      <ProdutoIcone
                        categoria={p.categoria}
                        nome={p.nome}
                        foto={p.temFoto ? '/api/fotos/produto/' + p.id : undefined}
                      />
                      <div>
                        {p.nome} {p.ativo ? '' : '(inativo)'}
                        {p.categoria && <div className="meta">{p.categoria}</div>}
                      </div>
                    </div>
                  </td>
                  <td>{moeda(p.precoCentavos)}</td>
                  <td>{exibirQtd(p, p.saldo)}</td>
                  <td>
                    {exibirQtd(p, p.disponivel)}{' '}
                    {p.disponivel <= p.minimo && <strong className="pet-repor">· Repor</strong>}
                  </td>
                  <td>
                    <button className="link" onClick={() => editar(p)}>
                      Editar
                    </button>
                    <Etiqueta produto={p} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="cartao">
        <h2>Fornecedores</h2>
        <Paginador lista={fornecedores} />
        <Campo rotulo="Nome do fornecedor">
          <input value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} />
        </Campo>
        <button
          className="secundario"
          disabled={!fornecedor.trim() || salvarF.enviando}
          onClick={async () => {
            if (await salvarF.enviar()) {
              setFornecedor('');
              void fornecedores.carregar();
            }
          }}
        >
          Cadastrar fornecedor
        </button>
        <Erro erro={salvarF.erro} />
        <Erro erro={fornecedores.erro} />
        <p>{fornecedores.dados.map((f) => f.nome).join(' · ')}</p>
      </section>
      <section className="cartao">
        <HelpHeading help="movimentoEstoque">Movimentar estoque / compra</HelpHeading>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await mover.enviar()) {
              setQ('');
              setCusto('');
              setLote('');
              setMotivo('');
              atualizar();
            }
          }}
        >
          <Campo rotulo="Operação">
            <select aria-label="Operação" value={modo} onChange={(e) => setModo(e.target.value)}>
              <option value="entrada">Entrada inicial/ajuste positivo</option>
              <option value="compra">Compra</option>
              <option value="perda">Perda</option>
              <option value="ajuste">Ajuste negativo</option>
              <option value="consumo">Consumo interno</option>
            </select>
          </Campo>
          <Campo rotulo="Produto">
            <select
              aria-label="Produto"
              required
              value={produtoId}
              onChange={(e) => {
                setProdutoId(e.target.value);
                setProdutoEscolhido(opcoesProdutos.find((p) => p.id === e.target.value) ?? null);
              }}
            >
              <option value="">Selecione</option>
              {opcoesProdutos
                .filter((p) => p.ativo)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
            </select>
          </Campo>
          <Campo rotulo={'Quantidade (' + (p?.unidade ?? 'un/kg') + ')'}>
            <input required value={q} onChange={(e) => setQ(e.target.value)} />
          </Campo>
          {['entrada', 'compra'].includes(modo) ? (
            <>
              <Campo rotulo="Custo total do lote (R$)" help="custoLote">
                <input required value={custo} onChange={(e) => setCusto(e.target.value)} />
              </Campo>
              <Campo rotulo="Lote" help="lote">
                <input required value={lote} onChange={(e) => setLote(e.target.value)} />
              </Campo>
              <Campo rotulo="Validade" help="validadeLote">
                <input type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />
              </Campo>
              {modo === 'compra' && (
                <>
                  <Campo rotulo="Fornecedor">
                    <select
                      value={fornecedorId}
                      onChange={(e) => {
                        setFornecedorId(e.target.value);
                        setFornecedorEscolhido(
                          opcoesFornecedores.find((f) => f.id === e.target.value) ?? null
                        );
                      }}
                    >
                      <option value="">Selecione</option>
                      {opcoesFornecedores.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Pagamento">
                    <select value={pag} onChange={(e) => setPag(e.target.value)}>
                      {formaOp}
                      <option value="prazo">A prazo</option>
                    </select>
                  </Campo>
                  {pag === 'prazo' && (
                    <Campo rotulo="Vencimento">
                      <input required type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
                    </Campo>
                  )}
                </>
              )}
            </>
          ) : (
            <Campo rotulo="Motivo">
              <input required value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </Campo>
          )}
          <Erro erro={mover.erro} />
          <button className="primario" disabled={mover.enviando}>
            Registrar movimento
          </button>
        </form>
      </section>
      <section className="cartao">
        <HelpHeading help="loteValidade">Lotes e validade</HelpHeading>
        <Paginador lista={lotes} />
        <Erro erro={lotes.erro} />
        <ul className="lista-simples">
          {lotes.dados.map((l) => (
            <li key={l.id}>
              {l.nome} · {l.codigo} · saldo base {l.saldo} · {l.validade ?? 'sem validade'}{' '}
              {l.validade && l.validade < hoje() ? '· Vencido' : ''}
            </li>
          ))}
        </ul>
        <h3>Movimentações recentes</h3>
        <Paginador lista={movs} />
        <Erro erro={movs.erro} />
        <ul>
          {movs.dados.map((m) => (
            <li key={m.id}>
              {m.nome} · {m.tipo} · {m.quantidade} · {new Date(m.em).toLocaleString('pt-BR')}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
function Contas({ admin, refresh }: { admin: boolean; refresh: () => void }) {
  const contas = useDados<Conta[]>('/api/erp/contas', []),
    [tipo, setTipo] = useState('pagar'),
    [desc, setDesc] = useState(''),
    [valor, setValor] = useState(''),
    [venc, setVenc] = useState(''),
    [forma, setForma] = useState('pix'),
    [id, setId] = useState(''),
    [baixa, setBaixa] = useState('');
  const criar = useEnvio((commandId) =>
    api('POST', '/api/erp/contas', {
      commandId,
      tipo,
      descricao: desc,
      valorCentavos: cent(valor),
      vencimento: venc || undefined
    })
  );
  const pagar = useEnvio((commandId) =>
    api('POST', '/api/erp/contas/' + id + '/baixar', { commandId, valorCentavos: cent(baixa), forma })
  );
  return (
    <section className="cartao">
      <HelpHeading help="fiado">Contas a pagar e receber / fiado</HelpHeading>
      <Paginador lista={contas} />
      {admin && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await criar.enviar()) {
              setDesc('');
              setValor('');
              void contas.carregar();
            }
          }}
        >
          <div className="grade-2">
            <Campo rotulo="Tipo">
              <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="pagar">Pagar</option>
                <option value="receber">Receber</option>
              </select>
            </Campo>
            <Campo rotulo="Descrição">
              <input required value={desc} onChange={(e) => setDesc(e.target.value)} />
            </Campo>
            <Campo rotulo="Valor (R$)">
              <input required value={valor} onChange={(e) => setValor(e.target.value)} />
            </Campo>
            <Campo rotulo="Vencimento">
              <input type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
            </Campo>
          </div>
          <button className="primario" disabled={criar.enviando}>
            Criar conta
          </button>
          <Erro erro={criar.erro} />
        </form>
      )}
      <Erro erro={contas.erro} />
      <ul className="lista-simples">
        {contas.dados
          .filter((c) => admin || c.tipo === 'receber')
          .map((c) => (
            <li key={c.id}>
              {c.tipo} · {c.descricao} · {c.tutor ?? c.fornecedor ?? ''} · saldo {moeda(c.saldo)}{' '}
              {c.abatido > 0 ? '· Abatido ' + moeda(c.abatido) : ''} {c.vencimento ? '· ' + c.vencimento : ''}{' '}
              {c.saldo > 0 && (
                <button
                  className="link"
                  onClick={() => {
                    setId(c.id);
                    setBaixa((c.saldo / 100).toFixed(2));
                  }}
                >
                  Baixar
                </button>
              )}
            </li>
          ))}
      </ul>
      {id && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await pagar.enviar()) {
              setId('');
              void contas.carregar();
              refresh();
            }
          }}
        >
          <Campo rotulo="Valor da baixa" help="baixa">
            <input value={baixa} onChange={(e) => setBaixa(e.target.value)} />
          </Campo>
          <Campo rotulo="Forma">
            <select value={forma} onChange={(e) => setForma(e.target.value)}>
              {formaOp}
            </select>
          </Campo>
          <button className="primario" disabled={pagar.enviando}>
            Confirmar baixa
          </button>
          <button type="button" className="link" onClick={() => setId('')}>
            Cancelar
          </button>
          <Erro erro={pagar.erro} />
        </form>
      )}
    </section>
  );
}
function Financeiro() {
  const mov = useDados<{ id: string; tipo: string; forma: string; valor: number; em: string }[]>(
      '/api/erp/financeiro',
      []
    ),
    [desc, setDesc] = useState(''),
    [valor, setValor] = useState(''),
    [forma, setForma] = useState('pix');
  const envio = useEnvio((commandId) =>
    api('POST', '/api/erp/despesas', { commandId, descricao: desc, valorCentavos: cent(valor), forma })
  );
  return (
    <section className="cartao">
      <HelpHeading help="fluxo">Fluxo financeiro</HelpHeading>
      <Paginador lista={mov} />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await envio.enviar()) {
            setDesc('');
            setValor('');
            void mov.carregar();
          }
        }}
      >
        <Campo rotulo="Descrição da despesa">
          <input required value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Campo>
        <Campo rotulo="Valor (R$)">
          <input required value={valor} onChange={(e) => setValor(e.target.value)} />
        </Campo>
        <Campo rotulo="Forma de pagamento">
          <select value={forma} onChange={(e) => setForma(e.target.value)}>
            {formaOp}
          </select>
        </Campo>
        <button className="primario" disabled={envio.enviando}>
          Registrar despesa
        </button>
        <Erro erro={envio.erro} />
      </form>
      <Erro erro={mov.erro} />
      <p>Total desta página: {moeda(mov.dados.reduce((n, m) => n + m.valor, 0))}</p>
      <ul>
        {mov.dados.map((m) => (
          <li key={m.id}>
            {new Date(m.em).toLocaleString('pt-BR')} · {m.tipo} · {m.forma} · {moeda(m.valor)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Etiqueta({ produto }: { produto: Produto }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button className="link" onClick={() => setAberta(!aberta)}>
        Etiqueta
      </button>
      {aberta && (
        <div className="etiqueta-produto">
          <strong>{produto.nome}</strong>
          <span>
            {moeda(produto.precoCentavos)} / {produto.unidade}
          </span>
          {produto.codigo && <span>Código: {produto.codigo}</span>}
          <div className="acoes">
            <button
              className="secundario"
              onClick={(e) => {
                const el = e.currentTarget.closest('.etiqueta-produto');
                el?.classList.add('selecionada-impressao');
                document.body.classList.add('imprimir-etiqueta');
                try {
                  window.print();
                } finally {
                  document.body.classList.remove('imprimir-etiqueta');
                  el?.classList.remove('selecionada-impressao');
                }
              }}
            >
              Imprimir etiqueta
            </button>
            <button className="link" onClick={() => setAberta(false)}>
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function DevolverVenda({
  recibo,
  atualizar
}: {
  recibo: {
    venda: { id: string };
    itens: {
      id: string;
      produto_id: string | null;
      unidade: string | null;
      descricao: string;
      quantidade: number;
      quantidadeDevolvida: number;
      valorDevolvido: number;
      total: number;
    }[];
    pagamentos: { forma: string; valor: number }[];
    fiado: { valor: number; saldo: number } | null;
  };
  atualizar: () => void;
}) {
  const [aberto, setAberto] = useState(false),
    [itemId, setItemId] = useState(''),
    [q, setQ] = useState(''),
    [motivo, setMotivo] = useState(''),
    [valores, setValores] = useState(valoresVazios);
  const i = recibo.itens.find((i) => i.id === itemId),
    n = i?.produto_id
      ? i.unidade === 'kg'
        ? Math.round(Number(q.replace(',', '.')) * 1000)
        : Number(q)
      : cent(q);
  const total = i?.produto_id
    ? Math.round((i.total * (i.quantidadeDevolvida + n)) / i.quantidade) - i.valorDevolvido
    : n;
  const abatimento = Math.min(recibo.fiado?.saldo ?? 0, Math.max(0, total)),
    reembolso = total - abatimento;
  const valido =
    !!i &&
    Number.isInteger(n) &&
    n > 0 &&
    total > 0 &&
    (i.produto_id ? n <= i.quantidade - i.quantidadeDevolvida : n <= i.total - i.valorDevolvido);
  const envio = useEnvio((commandId) =>
    api('POST', '/api/erp/vendas/' + recibo.venda.id + '/devolver', {
      commandId,
      motivo,
      itens: [{ itemId, ...(i?.produto_id ? { quantidade: n } : { valorCentavos: n }) }],
      pagamentos: reembolso > 0 ? pagamentosReembolso(valores) : []
    })
  );
  return (
    <div className="nao-imprimir">
      <button className="link" onClick={() => setAberto(!aberto)}>
        Devolução por item
      </button>
      {aberto && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (window.confirm('Confirma a devolução efetiva?') && (await envio.enviar())) {
              setAberto(false);
              setQ('');
              setMotivo('');
              setValores(valoresVazios());
              atualizar();
            }
          }}
        >
          <p>
            Selecione um produto retornado ou reembolso de serviço entregue. O servidor confere o saldo
            original de pagamento.
          </p>
          <Campo rotulo="Item para devolver">
            <select
              required
              value={itemId}
              onChange={(e) => {
                setItemId(e.target.value);
                setQ('');
                setValores(valoresVazios());
              }}
            >
              <option value="">Selecione</option>
              {recibo.itens
                .filter((i) => i.valorDevolvido < i.total)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.descricao} — restante {moeda(i.total - i.valorDevolvido)}
                  </option>
                ))}
            </select>
          </Campo>
          <Campo
            rotulo={
              i?.produto_id ? 'Quantidade devolvida (' + (i.unidade ?? 'un') + ')' : 'Valor a reembolsar (R$)'
            }
          >
            <input required inputMode="decimal" value={q} onChange={(e) => setQ(e.target.value)} />
          </Campo>
          <ReembolsoValores total={reembolso} valores={valores} alterar={setValores} />
          <Campo rotulo="Motivo da devolução">
            <input required value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Campo>
          <p>
            Total da devolução: {Number.isFinite(total) ? moeda(total) : '—'} · Abatimento de fiado:{' '}
            {Number.isFinite(abatimento) ? moeda(abatimento) : '—'} · Reembolso efetivo:{' '}
            {Number.isFinite(reembolso) ? moeda(reembolso) : '—'}
          </p>
          <button
            className="primario"
            disabled={
              !valido ||
              (reembolso > 0 && somaReembolso(valores) !== reembolso) ||
              motivo.trim().length < 3 ||
              envio.enviando
            }
          >
            Registrar devolução
          </button>
          <Erro erro={envio.erro} />
        </form>
      )}
    </div>
  );
}

function PesoBalcao({ onPeso }: { onPeso: (n: number) => void }) {
  const [baud, setBaud] = useState(9600),
    [peso, setPeso] = useState<number | null>(null),
    [lendo, setLendo] = useState(false),
    [erro, setErro] = useState<unknown>(null);
  if (!('serial' in navigator)) return null;
  return (
    <div className="nao-imprimir">
      <details>
        <summary>Balança serial (opcional)</summary>
        <Campo rotulo="Velocidade da porta" help="velocidade">
          <select value={baud} onChange={(e) => setBaud(Number(e.target.value))}>
            {[2400, 4800, 9600, 19200, 38400, 115200].map((n) => (
              <option key={n} value={n}>
                {n} baud
              </option>
            ))}
          </select>
        </Campo>
        <button
          className="secundario"
          disabled={lendo}
          onClick={async () => {
            setLendo(true);
            setErro(null);
            setPeso(null);
            try {
              setPeso(await lerPesoSerial(baud));
            } catch (e) {
              setErro(e);
            } finally {
              setLendo(false);
            }
          }}
        >
          {lendo ? 'Lendo peso…' : 'Ler peso da balança'}
        </button>
        <Erro erro={erro} />
        {peso !== null && (
          <p>
            Leitura: {peso.toLocaleString('pt-BR')} kg{' '}
            <button
              className="primario"
              onClick={() => {
                onPeso(peso);
                setPeso(null);
              }}
            >
              Usar peso
            </button>
          </p>
        )}
        <p className="meta">
          Saída textual contínua estável em kg/g, 8N1. Confira a leitura; digitação manual disponível.
        </p>
      </details>
    </div>
  );
}
