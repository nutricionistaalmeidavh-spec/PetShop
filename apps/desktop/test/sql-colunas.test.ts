import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
describe('SQL explícito', () => {
  it('não admite INSERT posicional em comandos do servidor', () => {
    const pasta = join(import.meta.dirname, '../src/server');
    const falhas = readdirSync(pasta)
      .filter((p) => p.endsWith('.ts'))
      .flatMap((p) => {
        const texto = readFileSync(join(pasta, p), 'utf8');
        return [
          ...texto.matchAll(
            /\bINSERT\s+(?:OR\s+\w+\s+)?INTO\s+([a-z_][a-z_0-9]*)\s+(?:VALUES\s*\(|SELECT\s)/gi
          )
        ].map((m) => p + ': ' + m[1]);
      });
    expect(falhas).toEqual([]);
  });
});
