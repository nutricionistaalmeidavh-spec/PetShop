import { describe, expect, it } from 'vitest';
import {
  podeTransicionar,
  validarTransicao,
  TransicaoInvalidaError,
  precoParaPorte,
  reaisParaCentavos,
  problemasDaSenha,
  temPermissao
} from '../src/index.ts';

describe('agenda', () => {
  it('segue o fluxo completo de banho e tosa', () => {
    const fluxo = [
      'agendado',
      'confirmado',
      'check_in',
      'em_banho',
      'em_tosa',
      'pronto',
      'entregue'
    ] as const;
    for (const [i, atual] of fluxo.entries()) {
      const proximo = fluxo[i + 1];
      if (proximo !== undefined) expect(podeTransicionar(atual, proximo)).toBe(true);
    }
  });

  it('permite pular a tosa quando o serviço é só banho', () => {
    expect(podeTransicionar('em_banho', 'pronto')).toBe(true);
  });

  it('não entrega pet que não está pronto', () => {
    expect(() => validarTransicao({ de: 'em_banho', para: 'entregue' })).toThrow(TransicaoInvalidaError);
  });

  it('não mexe em agendamento finalizado', () => {
    expect(podeTransicionar('entregue', 'pronto')).toBe(false);
    expect(podeTransicionar('cancelado', 'agendado')).toBe(false);
  });

  it('exige motivo para cancelar', () => {
    expect(() => validarTransicao({ de: 'agendado', para: 'cancelado' })).toThrow(/motivo/);
    expect(() =>
      validarTransicao({ de: 'agendado', para: 'cancelado', motivo: 'Tutor desmarcou' })
    ).not.toThrow();
  });
});

describe('serviço', () => {
  const tabela = {
    P: { precoCentavos: 4500, duracaoMin: 60 },
    M: { precoCentavos: 5500, duracaoMin: 75 },
    G: { precoCentavos: 7000, duracaoMin: 90 },
    GG: { precoCentavos: 9000, duracaoMin: 120 }
  };
  it('retorna preço e duração do porte', () => {
    expect(precoParaPorte(tabela, 'G')).toEqual({ precoCentavos: 7000, duracaoMin: 90 });
  });
  it('converte reais em centavos', () => {
    expect(reaisParaCentavos('45,90')).toBe(4590);
    expect(reaisParaCentavos('R$ 1.234,50')).toBe(123450);
    expect(reaisParaCentavos('70')).toBe(7000);
    expect(reaisParaCentavos('abc')).toBeNull();
  });
});

describe('senha', () => {
  it('recusa senha curta ou sem números', () => {
    expect(problemasDaSenha('curta1')).not.toHaveLength(0);
    expect(problemasDaSenha('somenteletrasaqui')).toContain('Inclua números.');
  });
  it('aceita senha forte', () => {
    expect(problemasDaSenha('banho e tosa 2026')).toEqual([]);
  });
});

describe('perfis', () => {
  it('banhista muda status mas não agenda nem gerencia usuários', () => {
    expect(temPermissao('banhista', 'agenda.status')).toBe(true);
    expect(temPermissao('banhista', 'agenda.escrever')).toBe(false);
    expect(temPermissao('banhista', 'usuarios.gerenciar')).toBe(false);
  });
});
