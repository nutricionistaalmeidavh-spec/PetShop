import { afterEach, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { abrirBanco } from '../src/server/db.ts';
import {
  criarBackup,
  agendarRestauracao,
  aplicarRestauracaoPendente,
  listarBackups,
  restauracaoPendente
} from '../src/server/backup.ts';
let dir: string;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});
it('restaura a cópia da mesma empresa, preserva segurança anterior e recusa caminho externo', async () => {
  dir = mkdtempSync(join(tmpdir(), 'petshop-restore-'));
  const arquivo = join(dir, 'petshop.sqlite'),
    db = abrirBanco(arquivo);
  db.prepare('INSERT INTO loja VALUES(1,?,?)').run('Antes', new Date().toISOString());
  const nome = basename(criarBackup(db, dir));
  db.prepare('UPDATE loja SET nome=?').run('Depois');
  expect(() => agendarRestauracao(db, dir, '../petshop.sqlite')).toThrow();
  agendarRestauracao(db, dir, nome);
  expect(restauracaoPendente(dir)).toBe(nome);
  db.close();
  await aplicarRestauracaoPendente(dir);
  const restaurado = abrirBanco(arquivo);
  try {
    expect(restaurado.prepare('SELECT nome FROM loja').get()).toEqual({ nome: 'Antes' });
    expect(listarBackups(dir)).toHaveLength(2);
    expect(restauracaoPendente(dir)).toBeNull();
  } finally {
    restaurado.close();
  }
});

it('impede restaurar backup de empresa diferente', () => {
  dir = mkdtempSync(join(tmpdir(), 'petshop-tenant-'));
  const db = abrirBanco(join(dir, 'petshop.sqlite')),
    outro = abrirBanco(join(dir, 'outro.sqlite'));
  try {
    const nome = basename(criarBackup(outro, dir));
    expect(() => agendarRestauracao(db, dir, nome)).toThrow('outra empresa');
    expect(restauracaoPendente(dir)).toBeNull();
  } finally {
    db.close();
    outro.close();
  }
});
