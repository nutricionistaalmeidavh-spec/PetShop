import type { StatusAgendamento } from '@petshop/domain';

export type CategoriaVisual = 'banho' | 'tosa' | 'banho-tosa' | 'hidratacao' | 'outro';

export function categoriaVisual(categorias?: string | null): CategoriaVisual {
  const cat = [
    ...new Set(
      (categorias ?? '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    )
  ];
  if (cat.length === 1) {
    const c = cat[0];
    if (c === 'banho' || c === 'tosa' || c === 'hidratacao') return c;
    if (c === 'banho_tosa') return 'banho-tosa';
  }
  if (
    cat.length > 0 &&
    cat.every((c) => ['banho', 'tosa', 'banho_tosa'].includes(c)) &&
    (cat.includes('banho_tosa') || (cat.includes('banho') && cat.includes('tosa')))
  )
    return 'banho-tosa';
  return 'outro';
}

/** Apresentação de estados existentes; não implica histórico nem autoriza transições. */
export function etapasVisuais(categorias?: string | null, secagem = false): StatusAgendamento[] {
  const cat = (categorias ?? '').split(',');
  const etapas: StatusAgendamento[] = ['agendado', 'check_in'];
  if (cat.some((c) => ['banho', 'banho_tosa', 'hidratacao'].includes(c)))
    etapas.push('em_banho', ...(secagem ? ['em_secagem' as const] : []));
  if (cat.some((c) => ['tosa', 'banho_tosa'].includes(c))) etapas.push('em_tosa');
  return [...etapas, 'pronto', 'entregue'];
}
