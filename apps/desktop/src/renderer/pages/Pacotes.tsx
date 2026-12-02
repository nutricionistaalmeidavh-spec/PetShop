import { useEffect, useState, useCallback } from 'react';
import { formatarCentavos, reaisParaCentavos } from '@petshop/domain';
import { api } from '../api.ts';
import { Campo, Erro, useEnvio, Dialogo, HelpHeading } from '../ui.tsx';
type Pacote = {
  id: string;
  servico: string;
  saldo: number;
  saldoHistorico: number;
  expiraEm: string;
  precoCentavos: number;
  forma: string;
  quantidadeOriginal: number;
  quantidadeReembolsada: number;
  reembolsadoCentavos: number;
};
export function Pacotes({ petId, podeReembolsar = false }: { petId: number; podeReembolsar?: boolean }) {
  const [aberto, setAberto] = useState(false),
    [lista, setLista] = useState<Pacote[]>([]),
    [servicos, setServicos] = useState<{ id: number; nome: string; categoria: string }[]>([]),
    [erro, setErro] = useState<unknown>(null);
  const [servico, setServico] = useState(''),
    [quantidade, setQuantidade] = useState(4),
    [preco, setPreco] = useState(''),
    [dias, setDias] = useState(30),
    [forma, setForma] = useState('pix');
  const carregar = useCallback(
    () => api<Pacote[]>('GET', '/api/pacotes?petId=' + petId).then(setLista, setErro),
    [petId]
  );
  useEffect(() => {
    if (aberto) {
      void carregar();
      void api<{ id: number; nome: string; categoria: string }[]>('GET', '/api/servicos').then(
        setServicos,
        setErro
      );
    }
  }, [aberto, carregar]);
  const envio = useEnvio((commandId) =>
    api('POST', '/api/pacotes', {
      commandId,
      petId,
      servicoId: Number(servico),
      quantidade,
      precoCentavos: reaisParaCentavos(preco),
      validadeDias: dias,
      forma
    })
  );
  return (
    <div>
      <button type="button" className="link" onClick={() => setAberto(!aberto)}>
        {aberto ? 'Ocultar pacotes' : 'Pacotes de serviços'}
      </button>
      {aberto && (
        <section className="cartao">
          <HelpHeading as="h4" help="pacotes">
            Pacotes pré-pagos
          </HelpHeading>
          <Erro erro={erro} />
          {lista.length === 0 ? (
            <p>Sem pacotes vendidos.</p>
          ) : (
            <ul>
              {lista.map((p) => (
                <li key={p.id}>
                  {p.servico} · {p.saldo} sessões · {formatarCentavos(p.precoCentavos)} · validade{' '}
                  {new Date(p.expiraEm).toLocaleDateString('pt-BR')}
                  {p.reembolsadoCentavos > 0 && (
                    <small> · Reembolsado {formatarCentavos(p.reembolsadoCentavos)}</small>
                  )}
                  {podeReembolsar && p.saldoHistorico > 0 && (
                    <CancelarPacote pacote={p} atualizar={carregar} />
                  )}
                </li>
              ))}
            </ul>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await envio.enviar()) {
                setPreco('');
                void carregar();
              }
            }}
          >
            <Campo rotulo="Serviço">
              <select value={servico} required onChange={(e) => setServico(e.target.value)}>
                <option value="">Selecione</option>
                {servicos
                  .filter((s) => ['banho', 'tosa', 'banho_tosa', 'hidratacao'].includes(s.categoria))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
              </select>
            </Campo>
            <Campo rotulo="Sessões" help="sessoes">
              <input
                type="number"
                min={1}
                max={100}
                required
                value={quantidade}
                onChange={(e) => setQuantidade(Number(e.target.value))}
              />
            </Campo>
            <Campo rotulo="Preço recebido (R$)">
              <input required inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} />
            </Campo>
            <Campo rotulo="Validade em dias" help="validadePacote">
              <input
                type="number"
                min={1}
                max={730}
                required
                value={dias}
                onChange={(e) => setDias(Number(e.target.value))}
              />
            </Campo>
            <Campo rotulo="Pagamento confirmado" help="pagamentoPacote">
              <select value={forma} onChange={(e) => setForma(e.target.value)}>
                <option value="pix">Pix</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao">Cartão</option>
              </select>
            </Campo>
            <Erro erro={envio.erro} />
            <button
              className="primario"
              disabled={envio.enviando || !servico || !(Number(reaisParaCentavos(preco)) > 0)}
            >
              Registrar venda do pacote
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

function CancelarPacote({ pacote: p, atualizar }: { pacote: Pacote; atualizar: () => void }) {
  const [aberto, setAberto] = useState(false),
    [quantidade, setQuantidade] = useState(1),
    [motivo, setMotivo] = useState('');
  const valor =
    Math.round((p.precoCentavos * (p.quantidadeReembolsada + quantidade)) / p.quantidadeOriginal) -
    p.reembolsadoCentavos;
  const envio = useEnvio((commandId) =>
    api('POST', '/api/pacotes/' + p.id + '/reembolso', { commandId, quantidade, motivo })
  );
  return (
    <>
      <button
        className="link"
        onClick={() => {
          setQuantidade(p.saldoHistorico);
          setAberto(true);
        }}
      >
        Cancelar sessões / reembolsar
      </button>
      <Dialogo titulo="Regularizar pacote pré-pago" aberto={aberto} aoFechar={() => setAberto(false)}>
        <p>
          {p.saldoHistorico} sessão(ões) não utilizada(s), inclusive se o pacote estiver vencido. Sessões já
          realizadas e seus custos/comissões permanecem no histórico.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              window.confirm('Confirma cancelar as sessões e registrar o valor efetivamente devolvido?') &&
              (await envio.enviar())
            ) {
              setAberto(false);
              setMotivo('');
              atualizar();
            }
          }}
        >
          <Campo rotulo="Sessões a cancelar" help="cancelarSessoes">
            <input
              type="number"
              min={1}
              max={p.saldoHistorico}
              required
              value={quantidade}
              onChange={(e) => setQuantidade(Number(e.target.value))}
            />
          </Campo>
          <p>
            Reembolso proporcional: {formatarCentavos(valor)} · forma original: {p.forma}
          </p>
          <Campo rotulo="Motivo do cancelamento">
            <input required value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Campo>
          <button
            className="primario"
            disabled={
              envio.enviando ||
              !Number.isInteger(quantidade) ||
              quantidade < 1 ||
              quantidade > p.saldoHistorico ||
              motivo.trim().length < 3
            }
          >
            Confirmar cancelamento e reembolso
          </button>
          <Erro erro={envio.erro} />
        </form>
      </Dialogo>
    </>
  );
}
