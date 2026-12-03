/** Status de um agendamento de banho/tosa. */
export const STATUS_AGENDAMENTO = [
  'agendado',
  'confirmado',
  'check_in',
  'em_banho',
  'em_secagem',
  'em_tosa',
  'pronto',
  'entregue',
  'faltou',
  'cancelado'
] as const;
export type StatusAgendamento = (typeof STATUS_AGENDAMENTO)[number];

export const ROTULO_STATUS: Record<StatusAgendamento, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  check_in: 'Chegou',
  em_banho: 'No banho',
  em_secagem: 'Na secagem',
  em_tosa: 'Na tosa',
  pronto: 'Pronto',
  entregue: 'Entregue',
  faltou: 'Faltou',
  cancelado: 'Cancelado'
};

const TRANSICOES: Record<StatusAgendamento, readonly StatusAgendamento[]> = {
  agendado: ['confirmado', 'check_in', 'faltou', 'cancelado'],
  confirmado: ['check_in', 'faltou', 'cancelado'],
  check_in: ['em_banho', 'em_tosa', 'pronto', 'cancelado'],
  em_banho: ['em_secagem', 'em_tosa', 'pronto'],
  em_secagem: ['em_tosa', 'pronto'],
  em_tosa: ['pronto'],
  pronto: ['entregue'],
  entregue: [],
  faltou: [],
  cancelado: []
};

export const STATUS_FINAIS: readonly StatusAgendamento[] = ['entregue', 'faltou', 'cancelado'];

export function proximosStatus(atual: StatusAgendamento): readonly StatusAgendamento[] {
  return TRANSICOES[atual];
}

export function podeTransicionar(de: StatusAgendamento, para: StatusAgendamento): boolean {
  return TRANSICOES[de].includes(para);
}

export class TransicaoInvalidaError extends Error {
  constructor(
    readonly de: StatusAgendamento,
    readonly para: StatusAgendamento
  ) {
    super(`Não é possível passar de "${ROTULO_STATUS[de]}" para "${ROTULO_STATUS[para]}".`);
    this.name = 'TransicaoInvalidaError';
  }
}

export interface TransicaoInput {
  de: StatusAgendamento;
  para: StatusAgendamento;
  motivo?: string | null;
}

/** Valida a transição e as exigências de cada status de destino. */
export function validarTransicao({ de, para, motivo }: TransicaoInput): void {
  if (!podeTransicionar(de, para)) throw new TransicaoInvalidaError(de, para);
  if (para === 'cancelado' && !motivo?.trim()) {
    throw new Error('Informe o motivo do cancelamento.');
  }
}
