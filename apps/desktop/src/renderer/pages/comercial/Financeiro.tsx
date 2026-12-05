import { useState } from 'react';
import { api } from '../../api.ts';
import { useDados, Paginador } from '../../useDados.tsx';
import { Campo, Erro, useEnvio, HelpHeading } from '../../ui.tsx';
import { formatarCentavos as moeda } from '@petshop/domain';
import { cent, formaOp, type Conta } from './comum.tsx';

export function Contas({ admin, refresh }: { admin: boolean; refresh: () => void }) {
  const contas = useDados<Conta[]>('/api/erp/contas', []),
    [tipo, setTipo] = useState('pagar'),
    [desc, setDesc] = useState(''),
    [valor, setValor] = useState(''),
    [venc, setVenc] = useState(''),
    [forma, setForma] = useState('pix'),
    [id, setId] = useState(''),
    [baixa, setBaixa] = useState('');
  const criar = useEnvio((commandId) =>
    api('POST', '/api/erp/contas', {
      commandId,
      tipo,
      descricao: desc,
      valorCentavos: cent(valor),
      vencimento: venc || undefined
    })
  );
  const pagar = useEnvio((commandId) =>
    api('POST', '/api/erp/contas/' + id + '/baixar', { commandId, valorCentavos: cent(baixa), forma })
  );
  return (
    <section className="cartao">
      <HelpHeading help="fiado">Contas a pagar e receber / fiado</HelpHeading>
      <Paginador lista={contas} />
      {admin && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await criar.enviar()) {
              setDesc('');
              setValor('');
              void contas.carregar();
            }
          }}
        >
          <div className="grade-2">
            <Campo rotulo="Tipo">
              <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="pagar">Pagar</option>
                <option value="receber">Receber</option>
              </select>
            </Campo>
            <Campo rotulo="Descrição">
              <input required value={desc} onChange={(e) => setDesc(e.target.value)} />
            </Campo>
            <Campo rotulo="Valor (R$)">
              <input required value={valor} onChange={(e) => setValor(e.target.value)} />
            </Campo>
            <Campo rotulo="Vencimento">
              <input type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
            </Campo>
          </div>
          <button className="primario" disabled={criar.enviando}>
            Criar conta
          </button>
          <Erro erro={criar.erro} />
        </form>
      )}
      <Erro erro={contas.erro} />
      <ul className="lista-simples">
        {contas.dados
          .filter((c) => admin || c.tipo === 'receber')
          .map((c) => (
            <li key={c.id}>
              {c.tipo} · {c.descricao} · {c.tutor ?? c.fornecedor ?? ''} · saldo {moeda(c.saldo)}{' '}
              {c.abatido > 0 ? '· Abatido ' + moeda(c.abatido) : ''} {c.vencimento ? '· ' + c.vencimento : ''}{' '}
              {c.saldo > 0 && (
                <button
                  className="link"
                  onClick={() => {
                    setId(c.id);
                    setBaixa((c.saldo / 100).toFixed(2));
                  }}
                >
                  Baixar
                </button>
              )}
            </li>
          ))}
      </ul>
      {id && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await pagar.enviar()) {
              setId('');
              void contas.carregar();
              refresh();
            }
          }}
        >
          <Campo rotulo="Valor da baixa" help="baixa">
            <input value={baixa} onChange={(e) => setBaixa(e.target.value)} />
          </Campo>
          <Campo rotulo="Forma">
            <select value={forma} onChange={(e) => setForma(e.target.value)}>
              {formaOp}
            </select>
          </Campo>
          <button className="primario" disabled={pagar.enviando}>
            Confirmar baixa
          </button>
          <button type="button" className="link" onClick={() => setId('')}>
            Cancelar
          </button>
          <Erro erro={pagar.erro} />
        </form>
      )}
    </section>
  );
}
export function Financeiro() {
  const mov = useDados<{ id: string; tipo: string; forma: string; valor: number; em: string }[]>(
      '/api/erp/financeiro',
      []
    ),
    [desc, setDesc] = useState(''),
    [valor, setValor] = useState(''),
    [forma, setForma] = useState('pix');
  const envio = useEnvio((commandId) =>
    api('POST', '/api/erp/despesas', { commandId, descricao: desc, valorCentavos: cent(valor), forma })
  );
  return (
    <section className="cartao">
      <HelpHeading help="fluxo">Fluxo financeiro</HelpHeading>
      <Paginador lista={mov} />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await envio.enviar()) {
            setDesc('');
            setValor('');
            void mov.carregar();
          }
        }}
      >
        <Campo rotulo="Descrição da despesa">
          <input required value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Campo>
        <Campo rotulo="Valor (R$)">
          <input required value={valor} onChange={(e) => setValor(e.target.value)} />
        </Campo>
        <Campo rotulo="Forma de pagamento">
          <select value={forma} onChange={(e) => setForma(e.target.value)}>
            {formaOp}
          </select>
        </Campo>
        <button className="primario" disabled={envio.enviando}>
          Registrar despesa
        </button>
        <Erro erro={envio.erro} />
      </form>
      <Erro erro={mov.erro} />
      <p>Total desta página: {moeda(mov.dados.reduce((n, m) => n + m.valor, 0))}</p>
      <ul>
        {mov.dados.map((m) => (
          <li key={m.id}>
            {new Date(m.em).toLocaleString('pt-BR')} · {m.tipo} · {m.forma} · {moeda(m.valor)}
          </li>
        ))}
      </ul>
    </section>
  );
}
