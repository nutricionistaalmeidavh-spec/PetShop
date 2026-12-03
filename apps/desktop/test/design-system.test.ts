import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { categoriaVisual, etapasVisuais } from '../src/renderer/designSystem.ts';

const css = readFileSync(new URL('../src/renderer/styles.css', import.meta.url), 'utf8');
function token(nome: string) {
  const match = css.match(new RegExp('--' + nome + ':\\s*(#[0-9a-fA-F]{6})\\s*;'));
  if (!match?.[1]) throw new Error('Token ausente: ' + nome);
  return match[1];
}
function luminancia(hex: string) {
  const rgb = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return (rgb[0] ?? 0) * 0.2126 + (rgb[1] ?? 0) * 0.7152 + (rgb[2] ?? 0) * 0.0722;
}
function contraste(a: string, b: string) {
  const x = luminancia(token(a)),
    y = luminancia(token(b));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
describe('Design system Balcão acolhedor', () => {
  it.each([
    ['text', 'bg'],
    ['text', 'surface'],
    ['muted', 'bg'],
    ['muted', 'surface'],
    ['brand-navy', 'bg'],
    ['surface', 'brand'],
    ['destaque-texto', 'destaque'],
    ['warning', 'bg'],
    ['surface', 'danger'],
    ['surface', 'brand-navy'],
    ...[
      'banho',
      'tosa',
      'banho-tosa',
      'hidratacao',
      'outro',
      'alerta',
      'chegou',
      'pronto',
      'entregue',
      'espera',
      'cancelado'
    ].map((nome) => ['ds-' + nome + '-fg', 'ds-' + nome + '-bg'])
  ])('contraste AA: %s / %s', (fg, bg) => {
    expect(contraste(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('usa categoria registrada, não deduz a partir do nome comercial', () => {
    expect(categoriaVisual('banho')).toBe('banho');
    expect(categoriaVisual('tosa,banho')).toBe('banho-tosa');
    expect(categoriaVisual('banho_tosa')).toBe('banho-tosa');
    expect(categoriaVisual('hidratacao')).toBe('hidratacao');
    expect(categoriaVisual('banho,outro')).toBe('outro');
    expect(categoriaVisual(null)).toBe('outro');
  });
  it('não inventa secagem ou banho para uma tosa exclusiva', () => {
    expect(etapasVisuais('tosa')).toEqual(['agendado', 'check_in', 'em_tosa', 'pronto', 'entregue']);
    expect(etapasVisuais('banho_tosa')).toContain('em_banho');
    expect(etapasVisuais('banho_tosa')).toContain('em_tosa');
    expect(etapasVisuais('banho_tosa', true)).toContain('em_secagem');
    expect(etapasVisuais('tosa', true)).not.toContain('em_secagem');
    expect(etapasVisuais('banho')).not.toContain('em_secagem');
    expect(etapasVisuais(null)).not.toContain('em_banho');
  });
});
