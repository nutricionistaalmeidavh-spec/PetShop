import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import {
  formatarCentavos,
  ROTULO_PORTE,
  ROTULO_STATUS,
  type Porte,
  type StatusAgendamento
} from '@petshop/domain';
import { api } from './api.ts';
import { Dialogo, Erro, PetAvatar } from './ui.tsx';
import type { ResultadoBusca } from './navegacao.ts';

const grupos = [
  ['pets', 'Pets'],
  ['tutores', 'Tutores'],
  ['produtos', 'Produtos'],
  ['agendamentos', 'Agendamentos'],
  ['vendas', 'Vendas']
] as const;
type Dados = Partial<Record<(typeof grupos)[number][0], ResultadoBusca[]>>;

export function BuscaGlobal({ aoEscolher }: { aoEscolher: (r: ResultadoBusca) => void }) {
  const [aberto, setAberto] = useState(false);
  const [q, setQ] = useState('');
  const [limite, setLimite] = useState(8);
  const [dados, setDados] = useState<Dados>({});
  const [erro, setErro] = useState<unknown>(null);
  const [carregando, setCarregando] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAberto(true);
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  useEffect(() => {
    if (!aberto) return;
    campo.current?.focus();
  }, [aberto]);
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    setDados({});
    setErro(null);
    setCarregando(true);
    const t = setTimeout(() => {
      void api<Dados>(
        'GET',
        '/api/busca-global?q=' + encodeURIComponent(q.trim()) + '&limite=' + limite
      ).then(
        (d) => {
          if (ativo) {
            setDados(d);
            setCarregando(false);
          }
        },
        (e) => {
          if (ativo) {
            setErro(e);
            setCarregando(false);
          }
        }
      );
    }, 180);
    return () => {
      ativo = false;
      clearTimeout(t);
    };
  }, [aberto, q, limite]);
  const total = grupos.reduce((n, [id]) => n + (dados[id]?.length ?? 0), 0);
  function escolher(r: ResultadoBusca) {
    setAberto(false);
    setQ('');
    setLimite(8);
    aoEscolher(r);
  }
  return (
    <>
      <button type="button" className="busca-global-trigger" onClick={() => setAberto(true)}>
        <Search size={19} />
        <span>Buscar pet, tutor, produto...</span>
        <kbd>Ctrl+K</kbd>
      </button>
      <Dialogo titulo="Busca global" aberto={aberto} aoFechar={() => setAberto(false)}>
        <div
          className="busca-global-corpo"
          ref={lista}
          onKeyDown={(e) => {
            if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            const botoes = Array.from(
              lista.current?.querySelectorAll<HTMLButtonElement>('button[data-resultado]') ?? []
            );
            if (!botoes.length) return;
            e.preventDefault();
            const i = botoes.indexOf(document.activeElement as HTMLButtonElement);
            if (e.key === 'ArrowUp' && i <= 0) campo.current?.focus();
            else
              botoes[Math.min(botoes.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
          }}
        >
          <input
            ref={campo}
            aria-label="Pesquisar em todo o sistema"
            placeholder="Nome, telefone, CPF, código de barras ou venda"
            maxLength={100}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimite(8);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                lista.current?.querySelector<HTMLButtonElement>('button[data-resultado]')?.click();
              }
            }}
          />
          <p className="meta" role="status">
            {carregando
              ? 'Buscando…'
              : q.trim()
                ? total + ' resultados (até ' + limite + ' por grupo)'
                : 'Recentes · ' + total + ' registros'}
          </p>
          <Erro erro={erro} />
          {!carregando && !erro && !total && (
            <p>{q.trim() ? 'Nenhum resultado encontrado.' : 'Nenhum atendimento entregue recentemente.'}</p>
          )}
          {(q.trim() && /^[\d\s()+.-]+$/.test(q)
            ? [grupos[2], grupos[1], grupos[0], grupos[3], grupos[4]]
            : grupos
          ).map(
            ([id, rotulo]) =>
              !!dados[id]?.length && (
                <section key={id}>
                  <h3>{rotulo}</h3>
                  <div className="busca-global-lista">
                    {dados[id]?.map((r) => (
                      <button type="button" data-resultado key={r.id} onClick={() => escolher(r)}>
                        {(r.tipo === 'pet' || r.tipo === 'agendamento') && (
                          <PetAvatar
                            nome={r.nome}
                            especie={r.especie}
                            pequeno
                            foto={
                              r.temFoto ? '/api/fotos/pet/' + (r.tipo === 'pet' ? r.id : r.petId) : undefined
                            }
                          />
                        )}
                        <span>
                          <strong>{r.nome}</strong>
                          <small>
                            {[
                              r.raca,
                              r.porte ? ROTULO_PORTE[r.porte as Porte] : null,
                              r.tutor,
                              r.telefone ? '…' + r.telefone.slice(-4) : null,
                              r.codigo,
                              r.unidade,
                              r.inicio ? new Date(r.inicio).toLocaleString('pt-BR') : null,
                              r.status ? ROTULO_STATUS[r.status as StatusAgendamento] : null,
                              r.em ? new Date(r.em).toLocaleString('pt-BR') : null,
                              r.totalCentavos !== undefined ? formatarCentavos(r.totalCentavos) : null,
                              r.tipo === 'venda' ? '#' + r.id.slice(0, 8) : null
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )
          )}
          {limite < 100 && grupos.some(([id]) => (dados[id]?.length ?? 0) >= limite) && (
            <button
              type="button"
              className="secundario"
              onClick={() => setLimite((n) => Math.min(100, n + 16))}
            >
              Mostrar mais resultados
            </button>
          )}
        </div>
      </Dialogo>
    </>
  );
}
