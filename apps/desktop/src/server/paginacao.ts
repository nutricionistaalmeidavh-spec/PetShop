import type { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Db } from './db.ts';
import { validar } from './contexto.ts';
export const listaSchema = z.object({
  pagina: z.coerce.number().int().min(1).max(1000000).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(100),
  busca: z.string().trim().max(100).default('')
});
export const likeLiteral = (s: string) => '%' + s.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
export function paginaLista(
  db: Db,
  req: FastifyRequest,
  rep: FastifyReply,
  sql: string,
  args: (string | number | null)[] = []
) {
  const { pagina, porPagina } = validar(listaSchema, req.query);
  const total = (db.prepare('SELECT COUNT(*) AS n FROM (' + sql + ')').get(...args) as { n: number }).n;
  rep
    .header('X-Total-Count', String(total))
    .header('X-Page', String(pagina))
    .header('X-Page-Size', String(porPagina));
  return db.prepare(sql + ' LIMIT ? OFFSET ?').all(...args, porPagina, (pagina - 1) * porPagina);
}
