export const PORTES = ['P', 'M', 'G', 'GG'] as const;
export type Porte = (typeof PORTES)[number];

export const ROTULO_PORTE: Record<Porte, string> = {
  P: 'Pequeno',
  M: 'Médio',
  G: 'Grande',
  GG: 'Gigante'
};

/** Preço (centavos) e duração (minutos) por porte. */
export type TabelaPorPorte = Record<Porte, { precoCentavos: number; duracaoMin: number }>;

export function precoParaPorte(tabela: TabelaPorPorte, porte: Porte) {
  const linha = tabela[porte];
  if (!Number.isInteger(linha.precoCentavos) || linha.precoCentavos < 0) {
    throw new Error('Preço inválido para o porte ' + porte);
  }
  if (!Number.isInteger(linha.duracaoMin) || linha.duracaoMin <= 0) {
    throw new Error('Duração inválida para o porte ' + porte);
  }
  return linha;
}

/** Formata centavos como moeda brasileira. */
export function formatarCentavos(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Converte "45,90" ou "45.90" em centavos; retorna null se inválido. */
export function reaisParaCentavos(texto: string): number | null {
  let limpo = texto.trim().replace(/^R\$\s*/, '');
  if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo) * 100);
}
