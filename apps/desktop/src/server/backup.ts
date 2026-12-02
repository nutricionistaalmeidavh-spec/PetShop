import {
  mkdirSync,
  readdirSync,
  statSync,
  lstatSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync, backup } from 'node:sqlite';
import { abrirBanco, type Db } from './db.ts';
import { MIGRATIONS } from './migrations.ts';
export function criarBackup(db: Db, dataDir: string): string {
  const pasta = join(dataDir, 'backups');
  mkdirSync(pasta, { recursive: true });
  const arquivo = join(
    pasta,
    'petshop-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID() + '.sqlite'
  );
  db.prepare('VACUUM INTO ?').run(arquivo);
  const copia = new DatabaseSync(arquivo, { readOnly: true });
  try {
    const r = copia.prepare('PRAGMA quick_check').get() as { quick_check: string };
    if (r.quick_check !== 'ok') throw new Error('Backup não íntegro');
  } finally {
    copia.close();
  }
  return arquivo;
}
export function backupDiario(db: Db, dataDir: string): string | null {
  const pasta = join(dataDir, 'backups');
  mkdirSync(pasta, { recursive: true });
  const recente = readdirSync(pasta)
    .filter((n) => n.startsWith('petshop-') && n.endsWith('.sqlite'))
    .some((n) => Date.now() - statSync(join(pasta, n)).mtimeMs < 86400000);
  return recente ? null : criarBackup(db, dataDir);
}

const nomeValido = /^petshop-[0-9A-Za-z-]+\.sqlite$/;
const marcador = (dataDir: string) => join(dataDir, 'restauracao-pendente.json');
function caminhoSeguro(dataDir: string, nome: string) {
  if (!nomeValido.test(nome)) throw new Error('Nome de backup inválido.');
  const arquivo = join(dataDir, 'backups', nome);
  const info = lstatSync(arquivo);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error('Backup inválido.');
  return arquivo;
}
export function listarBackups(dataDir: string) {
  const pasta = join(dataDir, 'backups');
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta)
    .filter((n) => nomeValido.test(n))
    .flatMap((nome) => {
      try {
        const stat = lstatSync(caminhoSeguro(dataDir, nome));
        return [{ nome, bytes: stat.size, em: stat.mtime.toISOString() }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.em.localeCompare(a.em));
}
function identidade(db: Db) {
  return (db.prepare('SELECT id FROM identidade_empresa LIMIT 1').get() as { id: string } | undefined)?.id;
}
function validarCopia(db: Db, arquivo: string) {
  const copia = new DatabaseSync(arquivo, { readOnly: true });
  try {
    const check = copia.prepare('PRAGMA integrity_check').all() as { integrity_check: string }[];
    if (
      check.some((r) => r.integrity_check !== 'ok') ||
      copia.prepare('PRAGMA foreign_key_check').all().length
    )
      throw new Error('Backup corrompido.');
    if (!identidade(db) || identidade(db) !== identidade(copia))
      throw new Error('Backup pertence a outra empresa.');
    const versao = copia.prepare('SELECT MAX(id) AS id FROM schema_migrations').get() as {
      id: number | null;
    };
    const ultima = MIGRATIONS.at(-1);
    if (!ultima || !versao.id || versao.id > ultima.id) throw new Error('Backup de versão incompatível.');
  } finally {
    copia.close();
  }
}
export function agendarRestauracao(db: Db, dataDir: string, nome: string) {
  const arquivo = caminhoSeguro(dataDir, nome);
  validarCopia(db, arquivo);
  const tmp = marcador(dataDir) + '.tmp';
  writeFileSync(tmp, JSON.stringify({ nome }), { mode: 0o600 });
  renameSync(tmp, marcador(dataDir));
}
export function restauracaoPendente(dataDir: string): string | null {
  const arquivo = marcador(dataDir);
  if (!existsSync(arquivo)) return null;
  const parsed = JSON.parse(readFileSync(arquivo, 'utf8')) as { nome?: unknown };
  if (typeof parsed.nome !== 'string' || !nomeValido.test(parsed.nome))
    throw new Error('Solicitação de restauração inválida.');
  return parsed.nome;
}
// Executar somente na inicialização, antes de qualquer listener ou acesso ao banco.
export async function aplicarRestauracaoPendente(dataDir: string) {
  const nome = restauracaoPendente(dataDir);
  if (!nome) return null;
  const atual = join(dataDir, 'petshop.sqlite'),
    origem = caminhoSeguro(dataDir, nome);
  const anterior = abrirBanco(atual);
  let seguranca: string;
  try {
    validarCopia(anterior, origem);
    seguranca = criarBackup(anterior, dataDir);
  } finally {
    anterior.close();
  }
  const copia = new DatabaseSync(origem, { readOnly: true });
  try {
    await backup(copia, atual);
  } finally {
    copia.close();
  }
  const restaurado = abrirBanco(atual);
  try {
    restaurado.exec('BEGIN IMMEDIATE');
    try {
      restaurado.exec(
        "DELETE FROM sessao; DELETE FROM convite_dispositivo; UPDATE dispositivo SET revogado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE revogado_em IS NULL; COMMIT;"
      );
    } catch (e) {
      restaurado.exec('ROLLBACK');
      throw e;
    }
  } finally {
    restaurado.close();
  }
  unlinkSync(marcador(dataDir));
  return { nome, seguranca };
}
