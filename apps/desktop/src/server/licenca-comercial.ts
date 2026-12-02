import { createPublicKey, randomUUID, verify, type KeyObject } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { ErroHttp } from './erros.ts';

const CENTRAL = 'https://pdv-artisys.sistema-artisys.workers.dev';
const payloadSchema = z
  .object({
    licenseId: z.string().min(1).max(128),
    email: z.string().email().max(254),
    installationId: z.string().uuid().or(z.string().min(8).max(128)),
    product: z.literal('PETSHOP'),
    kind: z.literal('COMMERCIAL'),
    issuedAt: z.string().datetime(),
    expiresAt: z.string().datetime().nullable()
  })
  .strict();
const direitoSchema = z
  .object({ payload: payloadSchema, signature: z.string().regex(/^[A-Za-z0-9_-]{86}$/) })
  .strict();
type Direito = z.infer<typeof direitoSchema>;
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;
export const ativacaoSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((s) => s.toLowerCase()),
    code: z.string().regex(/^\d{6}$/)
  })
  .strict();

export function chaveComercial(raw: string): KeyObject {
  const jwk = z
    .object({
      kty: z.literal('EC'),
      crv: z.literal('P-256'),
      x: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      y: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      ext: z.boolean().optional()
    })
    .strict()
    .parse(JSON.parse(raw));
  return createPublicKey({ key: jwk, format: 'jwk' });
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}
export class LicencaComercial {
  readonly installationId: string;
  private readonly arquivo: string;
  private direito: Direito | null = null;
  private enviando = false;
  constructor(
    dir: string,
    private readonly key: KeyObject,
    private readonly enviar: Fetcher = fetch
  ) {
    mkdirSync(dir, { recursive: true });
    const idPath = join(dir, 'commercial-installation-id');
    let id: string;
    try {
      id = readFileSync(idPath, 'utf8').trim();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      id = randomUUID();
      try {
        writeFileSync(idPath, id, { flag: 'wx', mode: 0o600 });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
        id = readFileSync(idPath, 'utf8').trim();
      }
    }
    this.installationId = z.string().uuid().parse(id);
    this.arquivo = join(dir, 'commercial-entitlement.json');
    try {
      const raw = readJson(this.arquivo);
      if (this.validar(raw)) this.direito = direitoSchema.parse(raw);
    } catch {
      /* Sem comprovante válido, permanece bloqueado. */
    }
  }
  validar(raw: unknown): boolean {
    const parsed = direitoSchema.safeParse(raw);
    if (!parsed.success) return false;
    const { payload, signature } = parsed.data;
    if (
      payload.installationId !== this.installationId ||
      Date.parse(payload.issuedAt) > Date.now() + 300000 ||
      (payload.expiresAt !== null && Date.parse(payload.expiresAt) <= Date.now())
    )
      return false;
    try {
      // A ordem original dos campos é parte da assinatura da Central.
      const original = raw as Direito;
      return verify(
        'sha256',
        Buffer.from(JSON.stringify(original.payload)),
        { key: this.key, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url')
      );
    } catch {
      return false;
    }
  }
  estado() {
    const ativa = this.direito !== null && this.validar(this.direito);
    return {
      obrigatoria: true,
      ativa,
      email: ativa ? (this.direito?.payload.email ?? null) : null,
      expiraEm: ativa ? (this.direito?.payload.expiresAt ?? null) : null
    };
  }
  async ativar(dados: z.infer<typeof ativacaoSchema>) {
    if (this.estado().ativa) throw new ErroHttp(409, 'Esta instalação já está ativada.');
    if (this.enviando) throw new ErroHttp(409, 'Ativação em andamento.');
    this.enviando = true;
    try {
      let response: Response;
      try {
        response = await this.enviar(CENTRAL + '/v1/activation/verify', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          redirect: 'error',
          body: JSON.stringify({ ...dados, installationId: this.installationId, product: 'PETSHOP' }),
          signal: AbortSignal.timeout(15000)
        });
      } catch {
        throw new ErroHttp(
          503,
          'Não foi possível conectar à Central de Licenças. Confira sua internet e tente novamente.'
        );
      }
      if (!response.ok)
        throw new ErroHttp(
          response.status >= 500 ? 503 : 400,
          response.status >= 500
            ? 'Central temporariamente indisponível.'
            : 'Código inválido, expirado ou limite de instalações atingido. Solicite reativação ao suporte.'
        );
      const body = z
        .object({ entitlement: direitoSchema })
        .safeParse(await response.json().catch(() => null));
      if (
        !body.success ||
        body.data.entitlement.payload.email !== dados.email ||
        !this.validar(body.data.entitlement)
      )
        throw new ErroHttp(502, 'A Central não devolveu uma licença assinada válida.');
      const temp = this.arquivo + '.' + randomUUID() + '.tmp';
      try {
        writeFileSync(temp, JSON.stringify(body.data.entitlement), { mode: 0o600, flag: 'wx' });
        renameSync(temp, this.arquivo);
      } finally {
        rmSync(temp, { force: true });
      }
      this.direito = body.data.entitlement;
      return { ok: true, ...this.estado() };
    } finally {
      this.enviando = false;
    }
  }
}
