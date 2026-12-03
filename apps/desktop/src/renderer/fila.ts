import { api, ErroApi } from './api.ts';
export type Escopo = { empresaId: string; unidadeId: string; usuarioId: number; usuarioGlobalId: string };
export type ComandoFila = {
  commandId: string;
  id: number;
  para: 'confirmado' | 'check_in' | 'em_banho' | 'em_secagem' | 'em_tosa' | 'pronto' | 'faltou';
  revision: number;
  estado: 'pendente' | 'conflito';
  mensagem?: string;
};
const prefix = 'petshop-fila-v1:';
const key = (s: Escopo) => prefix + s.empresaId + ':' + s.unidadeId + ':' + s.usuarioGlobalId;
export const habilitado = () => location.protocol === 'https:';
export function lerFila(s: Escopo): ComandoFila[] {
  try {
    return JSON.parse(localStorage.getItem(key(s)) ?? '[]') as ComandoFila[];
  } catch {
    return [];
  }
}
function salvar(s: Escopo, items: ComandoFila[]) {
  localStorage.setItem(key(s), JSON.stringify(items));
  window.dispatchEvent(new Event('petshop-fila'));
}
export function descartar(s: Escopo, commandId: string) {
  salvar(
    s,
    lerFila(s).filter((c) => c.commandId !== commandId)
  );
}
export function enfileirar(s: Escopo, c: ComandoFila) {
  const items = lerFila(s);
  if (items.some((x) => x.id === c.id)) throw Error('Este atendimento já tem uma ação pendente.');
  if (items.length >= 100) throw Error('Fila cheia. Reconecte à rede da loja.');
  salvar(s, [...items, c]);
}
let ocupado = false;
export async function sincronizar(s: Escopo) {
  if (!habilitado() || ocupado || !lerFila(s).some((c) => c.estado === 'pendente')) return;
  ocupado = true;
  try {
    const e = await api<{
      identidade?: { empresaId: string; unidadeId: string };
      usuario: { id: number; globalId: string } | null;
    }>('GET', '/api/estado');
    if (
      e.usuario?.id !== s.usuarioId ||
      e.usuario.globalId !== s.usuarioGlobalId ||
      e.identidade?.empresaId !== s.empresaId ||
      e.identidade?.unidadeId !== s.unidadeId
    )
      return;
    for (const c of lerFila(s)) {
      if (c.estado !== 'pendente') continue;
      try {
        await api(
          'POST',
          '/api/agenda/' + c.id + '/status',
          { commandId: c.commandId, para: c.para, revision: c.revision },
          {
            'X-PetShop-Operador': s.usuarioGlobalId,
            'X-PetShop-Empresa': s.empresaId,
            'X-PetShop-Unidade': s.unidadeId
          }
        );
        descartar(s, c.commandId);
      } catch (e) {
        if (e instanceof ErroApi && [400, 403, 404, 409].includes(e.status)) {
          salvar(
            s,
            lerFila(s).map((x) =>
              x.commandId === c.commandId ? { ...x, estado: 'conflito', mensagem: e.message } : x
            )
          );
        } else break;
      }
    }
  } catch {
    /* Aguarda reconexão ou login do mesmo operador. */
  } finally {
    ocupado = false;
  }
}
