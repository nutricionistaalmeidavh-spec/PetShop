export class ErroHttp extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly detalhes?: unknown
  ) {
    super(message);
  }
}

export const naoEncontrado = (o = 'Registro') => new ErroHttp(404, `${o} não encontrado.`);
