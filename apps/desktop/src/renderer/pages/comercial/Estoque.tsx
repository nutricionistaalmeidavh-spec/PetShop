import { useState } from 'react';
import { api } from '../../api.ts';
import { useDados, Paginador } from '../../useDados.tsx';
import { FotoCadastro } from '../../FotoCadastro.tsx';
import { ProdutoIcone } from '../../PetVisual.tsx';
import { Campo, Erro, useEnvio, HelpHeading } from '../../ui.tsx';
import { formatarCentavos as moeda } from '@petshop/domain';
import {
  cent,
  exibirQtd,
  formaOp,
  hoje,
  quantidade,
  type Fornecedor,
  type Lote,
  type Produto
} from './comum.tsx';

export function Estoque({ produtos, refresh }: { produtos: Produto[]; refresh: () => void }) {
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

export function Etiqueta({ produto }: { produto: Produto }) {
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
