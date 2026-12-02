import { formatarCentavos } from '@petshop/domain';
import { Campo } from './ui.tsx';
const formas = ['pix', 'dinheiro', 'cartao'] as const;
export type ValoresReembolso = Record<(typeof formas)[number], string>;
export const valoresVazios = (): ValoresReembolso => ({ pix: '', dinheiro: '', cartao: '' });
export function centavosReembolso(s: string) {
  const n = s.trim().replace(',', '.');
  return !n ? 0 : /^\d+(\.\d{1,2})?$/.test(n) ? Math.round(Number(n) * 100) : NaN;
}
export function pagamentosReembolso(v: ValoresReembolso) {
  return formas
    .map((forma) => ({ forma, valorCentavos: centavosReembolso(v[forma]) }))
    .filter((p) => p.valorCentavos !== 0);
}
export function somaReembolso(v: ValoresReembolso) {
  return pagamentosReembolso(v).reduce((n, p) => n + p.valorCentavos, 0);
}
export function ReembolsoValores({
  total,
  valores,
  alterar
}: {
  total: number;
  valores: ValoresReembolso;
  alterar: (v: ValoresReembolso) => void;
}) {
  if (!(total > 0)) return null;
  return (
    <fieldset>
      <legend>Valor efetivamente devolvido: {formatarCentavos(total)}</legend>
      <p className="meta">
        Informe somente pagamentos devolvidos ao cliente, nas formas originalmente recebidas. Este registro
        não transfere dinheiro nem aciona adquirentes.
      </p>
      <div className="grade-2">
        {formas.map((forma) => (
          <Campo
            key={forma}
            rotulo={'Reembolso ' + { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão' }[forma] + ' (R$)'}
          >
            <input
              inputMode="decimal"
              value={valores[forma]}
              onChange={(e) => alterar({ ...valores, [forma]: e.target.value })}
            />
          </Campo>
        ))}
      </div>
      <button
        type="button"
        className="link"
        onClick={() => alterar({ ...valoresVazios(), pix: (total / 100).toFixed(2) })}
      >
        Preencher tudo em Pix
      </button>
      <p>
        Informado:{' '}
        {Number.isFinite(somaReembolso(valores))
          ? formatarCentavos(somaReembolso(valores))
          : 'Valor inválido'}
      </p>
    </fieldset>
  );
}
