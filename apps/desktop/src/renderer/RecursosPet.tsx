import type { ReservaEstacaoInput } from '@petshop/contracts';
import { useState } from 'react';
import { useDados } from './useDados.tsx';
import { Campo, Erro, useEnvio } from './ui.tsx';
import { api } from './api.ts';
type Vacina = {
  id: number;
  nome: string;
  aplicacao: string;
  proxima: string | null;
  observacoes: string | null;
};
export type Estacao = {
  id: number;
  nome: string;
  tipo: 'banheira' | 'mesa' | 'secador' | 'outro';
  ativa: number;
};
export function Vacinas({ petId, podeEditar }: { petId: number; podeEditar: boolean }) {
  const lista = useDados<Vacina[]>('/api/pets/' + petId + '/vacinas', []);
  const [edit, setEdit] = useState<Vacina | null>(null);
  const [nome, setNome] = useState(''),
    [aplicacao, setAplicacao] = useState(''),
    [proxima, setProxima] = useState(''),
    [obs, setObs] = useState('');
  const envio = useEnvio((commandId) =>
    api('POST', '/api/pets/' + petId + '/vacinas', {
      commandId,
      vacinaId: edit?.id,
      nome,
      aplicacao,
      proxima: proxima || null,
      observacoes: obs
    })
  );
  const arquivar = useEnvio((commandId, vacinaId: number) =>
    api('POST', '/api/pets/' + petId + '/vacinas/arquivar', { commandId, vacinaId })
  );
  function limpar() {
    setEdit(null);
    setNome('');
    setAplicacao('');
    setProxima('');
    setObs('');
  }
  return (
    <section>
      <h3>Carteira de vacinação</h3>
      <p className="meta">
        Registre as datas fornecidas pelo tutor ou veterinário. O sistema não prescreve doses.
      </p>
      <Erro erro={lista.erro} />
      <Erro erro={envio.erro} />
      <Erro erro={arquivar.erro} />
      {lista.carregando ? (
        <p role="status">Carregando…</p>
      ) : !lista.dados.length ? (
        <p>Nenhum registro de vacinação.</p>
      ) : (
        <ul className="lista-simples">
          {lista.dados.map((v) => (
            <li key={v.id}>
              <div>
                <strong>{v.nome}</strong>
                <p>
                  Aplicação: {v.aplicacao} · Próxima: {v.proxima ?? 'Não informada'}
                </p>
                <p>{v.observacoes}</p>
              </div>
              {podeEditar && (
                <div className="acoes">
                  <button
                    type="button"
                    className="secundario"
                    onClick={() => {
                      setEdit(v);
                      setNome(v.nome);
                      setAplicacao(v.aplicacao);
                      setProxima(v.proxima ?? '');
                      setObs(v.observacoes ?? '');
                    }}
                  >
                    Editar vacina
                  </button>
                  <button
                    type="button"
                    className="link"
                    disabled={arquivar.enviando}
                    onClick={async () => {
                      if (window.confirm('Arquivar este registro?') && (await arquivar.enviar(v.id))) {
                        limpar();
                        void lista.carregar();
                      }
                    }}
                  >
                    Arquivar vacina
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {podeEditar && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await envio.enviar()) {
              limpar();
              void lista.carregar();
            }
          }}
        >
          <h3>{edit ? 'Editar registro' : 'Nova vacina'}</h3>
          <Campo rotulo="Nome da vacina">
            <input required maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} />
          </Campo>
          <Campo rotulo="Data de aplicação">
            <input required type="date" value={aplicacao} onChange={(e) => setAplicacao(e.target.value)} />
          </Campo>
          <Campo rotulo="Próxima dose">
            <input type="date" min={aplicacao} value={proxima} onChange={(e) => setProxima(e.target.value)} />
          </Campo>
          <Campo rotulo="Observações">
            <textarea maxLength={1000} value={obs} onChange={(e) => setObs(e.target.value)} />
          </Campo>
          <button className="primario" disabled={envio.enviando}>
            Salvar vacina
          </button>
          {edit && (
            <button type="button" className="link" onClick={limpar}>
              Cancelar edição
            </button>
          )}
        </form>
      )}
    </section>
  );
}
export function EstacoesConfig() {
  const lista = useDados<Estacao[]>('/api/estacoes', []);
  const [edit, setEdit] = useState<number | undefined>(),
    [nome, setNome] = useState(''),
    [tipo, setTipo] = useState<Estacao['tipo']>('banheira');
  const envio = useEnvio((commandId, id: number | undefined, n: string, t: Estacao['tipo'], ativa: boolean) =>
    api('POST', '/api/estacoes', { commandId, id, nome: n, tipo: t, ativa })
  );
  return (
    <section className="cartao">
      <h2>Estações de atendimento</h2>
      <p className="meta">
        Estações podem ser reservadas por etapa, com horários independentes de banho, secagem e tosa.
      </p>
      <Erro erro={lista.erro} />
      <Erro erro={envio.erro} />
      <ul className="lista-simples">
        {lista.dados.map((s) => (
          <li key={s.id}>
            <strong>
              {s.nome} · {s.tipo} · {s.ativa ? 'Ativa' : 'Inativa'}
            </strong>
            <div className="acoes">
              <button
                className="secundario"
                onClick={() => {
                  setEdit(s.id);
                  setNome(s.nome);
                  setTipo(s.tipo);
                }}
              >
                Editar
              </button>
              <button
                className="link"
                disabled={envio.enviando}
                onClick={async () => {
                  if (await envio.enviar(s.id, s.nome, s.tipo, !s.ativa)) void lista.carregar();
                }}
              >
                {s.ativa ? 'Desativar' : 'Ativar'}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await envio.enviar(edit, nome, tipo, lista.dados.find((s) => s.id === edit)?.ativa !== 0)) {
            setNome('');
            setEdit(undefined);
            void lista.carregar();
          }
        }}
      >
        <Campo rotulo="Nome da estação">
          <input required value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} />
        </Campo>
        <Campo rotulo="Tipo de estação">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as Estacao['tipo'])}>
            {['banheira', 'mesa', 'secador', 'outro'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Campo>
        <button className="primario" disabled={envio.enviando}>
          Salvar estação
        </button>
        {edit && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setEdit(undefined);
              setNome('');
            }}
          >
            Cancelar
          </button>
        )}
      </form>
    </section>
  );
}
export function ConfigLembretes() {
  const lista = useDados<{ diasBanho: number; diasVacina: number } | null>('/api/lembretes/config', null);
  return (
    <section className="cartao">
      <h2>Configuração de lembretes</h2>
      <Erro erro={lista.erro} />
      {lista.dados && <FormLembretes inicial={lista.dados} aoSalvar={() => void lista.carregar()} />}
    </section>
  );
}
function FormLembretes({
  inicial,
  aoSalvar
}: {
  inicial: { diasBanho: number; diasVacina: number };
  aoSalvar: () => void;
}) {
  const [banho, setBanho] = useState(inicial.diasBanho),
    [vacina, setVacina] = useState(inicial.diasVacina);
  const envio = useEnvio((commandId) =>
    api('POST', '/api/lembretes/config', { commandId, diasBanho: banho, diasVacina: vacina })
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await envio.enviar()) aoSalvar();
      }}
    >
      <Campo rotulo="Dias sem banho para retorno">
        <input
          type="number"
          required
          min={1}
          max={365}
          value={banho}
          onChange={(e) => setBanho(Number(e.target.value))}
        />
      </Campo>
      <Campo rotulo="Antecedência do aviso de vacina (dias)">
        <input
          type="number"
          required
          min={0}
          max={90}
          value={vacina}
          onChange={(e) => setVacina(Number(e.target.value))}
        />
      </Campo>
      <Erro erro={envio.erro} />
      <button className="primario" disabled={envio.enviando}>
        Salvar lembretes
      </button>
    </form>
  );
}
export function SeletorEstacao({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const lista = useDados<Estacao[]>('/api/estacoes', []);
  return (
    <>
      <Campo rotulo="Estação física (opcional)">
        <select value={valor} onChange={(e) => aoMudar(e.target.value)}>
          <option value="">Sem estação</option>
          {lista.dados
            .filter((s) => s.ativa || String(s.id) === valor)
            .map((s) => (
              <option value={s.id} key={s.id}>
                {s.nome} · {s.tipo}
              </option>
            ))}
        </select>
      </Campo>
      <Erro erro={lista.erro} />
    </>
  );
}

const etapasEstacao = [
  { etapa: 'em_banho', nome: 'Banho', tipo: 'banheira' },
  { etapa: 'em_secagem', nome: 'Secagem', tipo: 'secador' },
  { etapa: 'em_tosa', nome: 'Tosa', tipo: 'mesa' }
] as const;
export function EditorReservas({
  categorias,
  duracao,
  reservas,
  aoMudar
}: {
  categorias: string;
  duracao: number;
  reservas: ReservaEstacaoInput[];
  aoMudar: (v: ReservaEstacaoInput[]) => void;
}) {
  const lista = useDados<Estacao[]>('/api/estacoes', []);
  const cat = categorias.split(',');
  const banho = cat.some((c) => ['banho', 'banho_tosa', 'hidratacao'].includes(c)),
    tosa = cat.some((c) => ['tosa', 'banho_tosa'].includes(c));
  const etapas = etapasEstacao.filter((e) => (e.etapa === 'em_tosa' ? tosa : banho));
  function atualizar(etapa: ReservaEstacaoInput['etapa'], dados: Partial<ReservaEstacaoInput>) {
    const atual = reservas.find((r) => r.etapa === etapa);
    if (dados.estacaoId === 0) {
      aoMudar(reservas.filter((r) => r.etapa !== etapa));
      return;
    }
    const indice = etapas.findIndex((e) => e.etapa === etapa),
      inicioMin = Math.floor((indice * duracao) / etapas.length),
      fimMin = Math.floor(((indice + 1) * duracao) / etapas.length);
    aoMudar([
      ...reservas.filter((r) => r.etapa !== etapa),
      { etapa, estacaoId: 0, inicioMin, duracaoMin: Math.max(1, fimMin - inicioMin), ...atual, ...dados }
    ]);
  }
  if (!duracao || !etapas.length) return null;
  return (
    <fieldset className="reservas-etapas">
      <legend>Estações por etapa</legend>
      <p className="meta">
        Minutos contados a partir do horário do atendimento. Total contratado: {duracao} min. Os intervalos
        não podem se sobrepor. Secagem reservada torna a etapa obrigatória.
      </p>
      <Erro erro={lista.erro} />
      {etapas.map((e) => {
        const atual = reservas.find((r) => r.etapa === e.etapa);
        return (
          <div key={e.etapa} className="reserva-etapa">
            <Campo rotulo={e.nome + ' — estação'}>
              <select
                value={atual?.estacaoId ?? 0}
                onChange={(ev) => atualizar(e.etapa, { estacaoId: Number(ev.target.value) })}
              >
                <option value={0}>Sem reserva</option>
                {lista.dados
                  .filter(
                    (s) => (s.ativa || s.id === atual?.estacaoId) && (s.tipo === e.tipo || s.tipo === 'outro')
                  )
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
              </select>
            </Campo>
            {atual && (
              <div className="grade-2">
                <Campo rotulo={e.nome + ' — início (min)'}>
                  <input
                    type="number"
                    required
                    min={0}
                    max={duracao - 1}
                    value={atual.inicioMin}
                    onChange={(ev) => atualizar(e.etapa, { inicioMin: Number(ev.target.value) })}
                  />
                </Campo>
                <Campo rotulo={e.nome + ' — duração (min)'}>
                  <input
                    type="number"
                    required
                    min={1}
                    max={duracao}
                    value={atual.duracaoMin}
                    onChange={(ev) => atualizar(e.etapa, { duracaoMin: Number(ev.target.value) })}
                  />
                </Campo>
              </div>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
