import { describe, expect, it } from 'vitest';
import { tutorSchema } from '../src/index.ts';

describe('contracts', () => {
  it('normaliza telefone e e-mail vazio', () => {
    const r = tutorSchema.parse({
      commandId: crypto.randomUUID(),
      nome: 'Ana Souza',
      telefone: '(11) 98888-7777',
      email: ''
    });
    expect(r.telefone).toBe('11988887777');
    expect(r.email).toBeNull();
  });
});
