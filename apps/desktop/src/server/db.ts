import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { MIGRATIONS } from './migrations.ts';

export type Db = DatabaseSync;

export function abrirBanco(arquivo: string): Db {
  if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  if (
    arquivo !== ':memory:' &&
    existsSync(arquivo) &&
    db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get()
  ) {
    const v = db.prepare('SELECT MAX(id) AS id FROM schema_migrations').get() as { id: number | null };
    if (v.id && v.id < (MIGRATIONS.at(-1)?.id ?? 0)) {
      const pasta = join(dirname(arquivo), 'backups');
      mkdirSync(pasta, { recursive: true });
      db.prepare('VACUUM INTO ?').run(join(pasta, 'petshop-pre-migracao-' + randomUUID() + '.sqlite'));
    }
  }
  migrar(db);
  return db;
}

export function migrar(db: Db): void {
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, aplicada_em TEXT NOT NULL)'
  );
  const aplicadas = new Set(
    (db.prepare('SELECT id FROM schema_migrations').all() as { id: number }[]).map((r) => r.id)
  );
  for (const m of MIGRATIONS) {
    if (aplicadas.has(m.id)) continue;
    transacao(db, () => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (id, nome, aplicada_em) VALUES (?, ?, ?)').run(
        m.id,
        m.nome,
        agora()
      );
    });
  }
}

export function transacao<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export const agora = () => new Date().toISOString();
