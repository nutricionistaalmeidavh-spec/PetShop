import { ServicoIcone } from '../PetVisual.tsx';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Scissors } from 'lucide-react';
import { formatarCentavos, PORTES, reaisParaCentavos, ROTULO_PORTE, type Porte } from '@petshop/domain';
import { api } from '../api.ts';
import { Campo, Dialogo, Erro, useEnvio, Vazio, HelpHint, ChipServico } from '../ui.tsx';

interface Servico {
  id: number;
  nome: string;
  categoria: string;
  tabela: Record<Porte, { precoCentavos: number; duracaoMin: number }>;
}
const CATEGORIAS: Record<string, string> = {
  banho: 'Banho',
  tosa: 'Tosa',
  banho_tosa: 'Banho e tosa',
  hidratacao: 'Hidratação',
  outro: 'Outro'
};

export function Servicos({ podeGerenciar }: { podeGerenciar: boolean }) {
  const [itens, setItens] = useState<Servico[] | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [novo, setNovo] = useState(false);
  const carregar = useCallback(() => api<Servico[]>('GET', '/api/servicos').then(setItens, setErro), []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <section className="pagina">
      <header className="pagina-topo">
        <h1>Serviços</h1>
        {podeGerenciar && (
          <button className="primario" onClick={() => setNovo(true)}>
            <Plus size={18} /> Novo serviço
          </button>
        )}
      </header>
      <Erro erro={erro} />
      {itens === null && !erro && <p className="carregando">Carregando…</p>}
      {itens?.length === 0 && (
        <Vazio
          icone={<Scissors size={32} />}
          titulo="Nenhum serviço cadastrado"
          texto="Cadastre banho, tosa e outros serviços com preço e duração por porte."
          acao={
            podeGerenciar ? (
              <button className="primario" onClick={() => setNovo(true)}>
                Cadastrar serviço
              </button>
            ) : undefined
          }
        />
      )}
      {!!itens?.length && (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Serviço</th>
                {PORTES.map((p) => (
                  <th key={p}>{ROTULO_PORTE[p]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {itens.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="pet-item">
                      <ServicoIcone categoria={s.categoria} />
                      <div>
                        <strong>{s.nome}</strong>
                        <ChipServico categorias={s.categoria}>
                          {CATEGORIAS[s.categoria] ?? 'Outro'}
                        </ChipServico>
                      </div>
                    </div>
                  </td>
                  {PORTES.map((p) => (
                    <td key={p}>
                      {formatarCentavos(s.tabela[p].precoCentavos)}
                      <div className="meta">{s.tabela[p].duracaoMin} min</div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialogo titulo="Novo serviço" aberto={novo} aoFechar={() => setNovo(false)}>
        <NovoServico
          aoSalvar={() => {
            setNovo(false);
            void carregar();
          }}
        />
      </Dialogo>
    </section>
  );
}

function NovoServico({ aoSalvar }: { aoSalvar: () => void }) {
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('banho');
  const [linhas, setLinhas] = useState<Record<Porte, { preco: string; duracao: string }>>({
    P: { preco: '', duracao: '60' },
    M: { preco: '', duracao: '60' },
    G: { preco: '', duracao: '90' },
    GG: { preco: '', duracao: '120' }
  });
  const invalidos = PORTES.filter((p) => reaisParaCentavos(linhas[p].preco) === null);
  const envio = useEnvio((commandId) =>
    api('POST', '/api/servicos', {
      commandId,
      nome,
      categoria,
      tabela: Object.fromEntries(
        PORTES.map((p) => [
          p,
          { precoCentavos: reaisParaCentavos(linhas[p].preco), duracaoMin: Number(linhas[p].duracao) }
        ])
      )
    })
  );
  const set = (p: Porte, k: 'preco' | 'duracao', v: string) =>
    setLinhas({ ...linhas, [p]: { ...linhas[p], [k]: v } });

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (invalidos.length) return;
        if (await envio.enviar()) aoSalvar();
      }}
    >
      <div className="grade-2">
        <Campo rotulo="Nome">
          <input required value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        </Campo>
        <Campo rotulo="Categoria" help="categoriaServico">
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {Object.entries(CATEGORIAS).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <table className="tabela compacta">
        <thead>
          <tr>
            <th>Porte</th>
            <th>
              Preço (R$) <HelpHint label="Preço por porte" help="precoPorte" />
            </th>
            <th>
              Duração (min) <HelpHint label="Duração por porte" help="duracaoPorte" />
            </th>
          </tr>
        </thead>
        <tbody>
          {PORTES.map((p) => (
            <tr key={p}>
              <td>{ROTULO_PORTE[p]}</td>
              <td>
                <input
                  aria-label={`Preço ${ROTULO_PORTE[p]}`}
                  inputMode="decimal"
                  required
                  value={linhas[p].preco}
                  onChange={(e) => set(p, 'preco', e.target.value)}
                  placeholder="0,00"
                />
              </td>
              <td>
                <input
                  aria-label={`Duração ${ROTULO_PORTE[p]}`}
                  type="number"
                  min={5}
                  required
                  value={linhas[p].duracao}
                  onChange={(e) => set(p, 'duracao', e.target.value)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Erro erro={envio.erro} />
      <div className="rodape-form">
        <button className="primario" disabled={envio.enviando || invalidos.length > 0 || !nome}>
          {envio.enviando ? 'Salvando…' : 'Salvar serviço'}
        </button>
      </div>
    </form>
  );
}
