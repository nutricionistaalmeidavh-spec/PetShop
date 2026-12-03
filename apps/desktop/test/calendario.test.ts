import { describe, expect, it } from 'vitest';
import {
  intervaloAgenda,
  navegar,
  colunasDia,
  eventosDia,
  minutosOcupados
} from '../src/renderer/calendario.ts';
describe('grade civil', () => {
  it('alinha semana na segunda e mês em semanas inteiras, incluindo fevereiro bissexto', () => {
    expect(intervaloAgenda('2026-12-01', 7)).toMatchObject({ inicio: '2026-11-30', fim: '2026-12-07' });
    const mes = intervaloAgenda('2024-02-29', 30);
    expect(mes.inicio).toBe('2024-01-29');
    expect(mes.fim).toBe('2024-03-04');
    expect(mes.dias).toHaveLength(35);
    expect(navegar('2026-12-31', 30, 1)).toBe('2027-01-01');
    expect(navegar('2024-03-31', 30, -1)).toBe('2024-02-01');
  });
  it('mostra eventos sobrepostos e que cruzam meia-noite', () => {
    const e = [
      {
        id: 1,
        inicio: new Date('2026-12-01T23:00:00').toISOString(),
        fim: new Date('2026-12-02T01:00:00').toISOString()
      },
      {
        id: 2,
        inicio: new Date('2026-12-02T00:30:00').toISOString(),
        fim: new Date('2026-12-02T02:00:00').toISOString()
      }
    ];
    expect(eventosDia(e, '2026-12-02')).toHaveLength(2);
    const c = colunasDia(e, '2026-12-02');
    expect(c.faixas).toBe(2);
    expect(c.itens[0]).toMatchObject({ inicio: 0, fim: 60, faixa: 0 });
    expect(c.itens[1]?.faixa).toBe(1);
  });
});

describe('ocupação por profissional', () => {
  it('não conta horários sobrepostos duas vezes', () => {
    expect(
      minutosOcupados([
        { inicio: 60, fim: 120 },
        { inicio: 90, fim: 150 },
        { inicio: 180, fim: 210 }
      ])
    ).toBe(120);
    expect(minutosOcupados([])).toBe(0);
  });
});
