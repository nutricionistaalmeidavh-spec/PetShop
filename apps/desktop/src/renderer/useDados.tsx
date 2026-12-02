import { useCallback, useEffect, useRef, useState } from 'react';
import { apiDetalhes } from './api.ts';
export type Paginacao = { pagina: number; porPagina: number; total: number };
type Controle = { paginacao: Paginacao | null; carregando: boolean; ir: (n: number) => void };
export function useDados<T>(url: string, inicial: T) {
  const inicialRef = useRef(inicial),
    seq = useRef(0);
  const [navegacao, setNavegacao] = useState({ url, pagina: 1 });
  const pagina = navegacao.url === url ? navegacao.pagina : 1;
  const chave = url + '#' + pagina;
  const [resultado, setResultado] = useState<{ chave: string; dados: T; paginacao: Paginacao | null } | null>(
    null
  );
  const [erro, setErro] = useState<unknown>(null),
    [carregando, setCarregando] = useState(true);
  const carregar = useCallback(async () => {
    const id = ++seq.current;
    setCarregando(true);
    setErro(null);
    const u = new URL(url, location.origin);
    u.searchParams.set('pagina', String(pagina));
    try {
      const { dados, headers } = await apiDetalhes<T>('GET', u.pathname + u.search);
      if (id !== seq.current) return;
      const count = headers.get('x-total-count'),
        obj = dados as { total?: number; pagina?: number; porPagina?: number; itens?: unknown };
      const paginacao =
        count !== null
          ? {
              total: Number(count),
              pagina: Number(headers.get('x-page')),
              porPagina: Number(headers.get('x-page-size'))
            }
          : obj && typeof obj.total === 'number' && Array.isArray(obj.itens)
            ? { total: obj.total, pagina: obj.pagina ?? pagina, porPagina: obj.porPagina ?? 25 }
            : null;
      setResultado({ chave, dados, paginacao });
    } catch (e) {
      if (id === seq.current) setErro(e);
    } finally {
      if (id === seq.current) setCarregando(false);
    }
  }, [url, pagina, chave]);
  const invalidar = useCallback(() => {
    seq.current++;
  }, []);
  useEffect(() => {
    void carregar();
    return invalidar;
  }, [carregar, invalidar]);
  const atual = resultado?.chave === chave ? resultado : null;
  return {
    dados: atual?.dados ?? inicialRef.current,
    erro,
    carregar,
    paginacao: atual?.paginacao ?? null,
    carregando,
    ir: (n: number) => setNavegacao({ url, pagina: Math.max(1, n) })
  };
}
export function Paginador({ lista }: { lista: Controle }) {
  const p = lista.paginacao;
  if (!p) return null;
  const paginas = Math.max(1, Math.ceil(p.total / p.porPagina));
  return (
    <div className="acoes" aria-label="Paginação">
      <button
        type="button"
        className="secundario"
        disabled={lista.carregando || p.pagina <= 1}
        onClick={() => lista.ir(p.pagina - 1)}
      >
        Anterior
      </button>
      <span role="status">
        Página {p.pagina} de {paginas} · {p.total} registro(s)
      </span>
      <button
        type="button"
        className="secundario"
        disabled={lista.carregando || p.pagina >= paginas}
        onClick={() => lista.ir(p.pagina + 1)}
      >
        Próxima
      </button>
    </div>
  );
}
