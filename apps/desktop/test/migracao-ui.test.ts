import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../src/server/migrations.ts';
import { migrar } from '../src/server/db.ts';
describe('upgrade SQLite anterior ao redesign', () => {
  it('migra versão 16 preservando dados, identidade e integridade', () => {
    const db = new DatabaseSync(':memory:');
    try {
      db.exec(
        'PRAGMA foreign_keys=ON; CREATE TABLE schema_migrations(id INTEGER PRIMARY KEY,nome TEXT NOT NULL,aplicada_em TEXT NOT NULL)'
      );
      for (const m of MIGRATIONS.filter((m) => m.id <= 16)) {
        db.exec(m.sql);
        db.prepare('INSERT INTO schema_migrations(id,nome,aplicada_em) VALUES(?,?,?)').run(
          m.id,
          m.nome,
          '2026-12-01'
        );
      }
      db.prepare('INSERT INTO tutor(nome,telefone,criado_em) VALUES(?,?,?)').run(
        'Cliente antigo',
        '11999999999',
        '2026-12-01'
      );
      const antes = db.prepare('SELECT id,nome,telefone FROM tutor').all();
      migrar(db);
      migrar(db);
      expect(db.prepare('SELECT id,nome,telefone FROM tutor').all()).toEqual(antes);
      expect(db.prepare('SELECT MAX(id) AS id FROM schema_migrations').get()).toEqual({
        id: Math.max(...MIGRATIONS.map((m) => m.id))
      });
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
      expect(db.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
    } finally {
      db.close();
    }
  });
});
