export class ErroApi extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly detalhes: { campo: string; mensagem: string }[] | null
  ) {
    super(message);
  }
}

export async function apiDetalhes<T>(
  metodo: 'GET' | 'POST',
  url: string,
  corpo?: unknown,
  extras?: Record<string, string>
): Promise<{ dados: T; headers: Headers }> {
  let r: Response;
  try {
    r = await fetch(url, {
      method: metodo,
      credentials: 'same-origin',
      headers: { ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}), ...extras },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined
    });
  } catch {
    throw new ErroApi(0, 'Sem conexão com o computador da loja.', null);
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroApi(r.status, json.erro ?? 'Erro inesperado.', json.detalhes ?? null);
  return { dados: json as T, headers: r.headers };
}

export async function api<T = unknown>(
  metodo: 'GET' | 'POST',
  url: string,
  corpo?: unknown,
  extras?: Record<string, string>
): Promise<T> {
  return (await apiDetalhes<T>(metodo, url, corpo, extras)).dados;
}

export const novoComando = () => crypto.randomUUID();

export function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi) {
    const extra = e.detalhes?.map((d) => d.mensagem).join(' ');
    return extra ? `${e.message} ${extra}` : e.message;
  }
  return e instanceof Error ? e.message : 'Erro inesperado.';
}
