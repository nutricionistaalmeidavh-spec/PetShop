import type { ReservaEstacaoInput } from '@petshop/contracts';
import { EditorReservas, SeletorEstacao, type Estacao } from '../RecursosPet.tsx';
import type { PetReferencia } from '../perfilPet.ts';
import type { DestinoBusca } from '../navegacao.ts';
import { PetLoading } from '../Mascote.tsx';
import { confirmarOperacao } from '../GuiaPet.tsx';
import { EtapaIcone } from '../PetVisual.tsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight, MessageCircle, PawPrint } from 'lucide-react';
import { formatarCentavos, ROTULO_PORTE, ROTULO_STATUS, type StatusAgendamento } from '@petshop/domain';
import { api, ErroApi } from '../api.ts';
import { enfileirar, habilitado, lerFila, type Escopo, type ComandoFila } from '../fila.ts';
import {
  Campo,
  Dialogo,
  Erro,
  useEnvio,
  Vazio,
  PetAvatar,
  PetCard,
  ChipServico,
  SeloAlerta,
  Kpi,
  BarraEtapas,
  Lembrete
} from '../ui.tsx';
import { useDados, Paginador } from '../useDados.tsx';
import { Anexos } from './Anexos.tsx';
import { CalendarioAgenda, LinhaProfissionais } from './CalendarioAgenda.tsx';
import { ReembolsoValores, valoresVazios, pagamentosReembolso, somaReembolso } from '../ReembolsoValores.tsx';
import { intervaloAgenda, navegar, somarDias, dataChave } from '../calendario.ts';

interface Agendamento {
  id: number;
  petId: number;
  tutorId?: number;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  revision: number;
  precoCentavos: number;
  pet: string;
  especie?: string;
  raca?: string | null;
  temFoto?: boolean;
  porte: 'P' | 'M' | 'G' | 'GG';
  alergias: string | null;
  temperamento: string | null;
  tutor: string;
  telefone: string;
  aceitaWhatsapp: boolean;
  servico: string;
  categorias?: string | null;
  profissional?: string | null;
  profissionalId?: number | null;
  estacaoId?: number | null;
  estacao?: string | null;
  secagemRealizada?: number;
  reservas?: (ReservaEstacaoInput & { estacao: string; inicio: string; fim: string })[];
  acerto?: string | null;
  reembolsadoCentavos?: number;
  saldoFiado?: number;
  observacoes: string | null;
  proximos: StatusAgendamento[];
}

const hoje = () => dataChave(new Date());
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const ROTULO_ACAO: Partial<Record<StatusAgendamento, string>> = {
  confirmado: 'Confirmar',
  check_in: 'Chegou',
  em_banho: 'Iniciar banho',
  em_secagem: 'Iniciar secagem',
  em_tosa: 'Iniciar tosa',
  pronto: 'Pronto',
  entregue: 'Entregar',
  faltou: 'Faltou',
  cancelado: 'Cancelar'
};

export function Agenda({
  podeAgendar,
  escopo,
  podeReembolsar = false,
  central = false,
  modoBanhista = false,
  destino,
  checkinTick = 0,
  usuarioNome = '',
  podeLembretes = false,
  aoAbrirTutor,
  aoAbrirAgenda,
  aoAbrirPet,
  agendaTick = 0
}: {
  aoAbrirPet?: (pet: PetReferencia) => void;
  agendaTick?: number;
  central?: boolean;
  modoBanhista?: boolean;
  destino?: DestinoBusca | null;
  checkinTick?: number;
  usuarioNome?: string;
  podeLembretes?: boolean;
  aoAbrirTutor?: (id: number) => void;
  aoAbrirAgenda?: () => void;
  podeAgendar: boolean;
  escopo?: Escopo | null;
  podeReembolsar?: boolean;
}) {
  const [dia, setDia] = useState(
    destino?.resultado.inicio ? dataChave(new Date(destino.resultado.inicio)) : hoje()
  );
  const [periodo, setPeriodo] = useState(1);
  const [filtro, setFiltro] = useState('');
  const [painel, setPainel] = useState(false);
  const [visao, setVisao] = useState<'lista' | 'jornada' | 'profissionais' | 'estacoes'>('lista');
  const [equipe, setEquipe] = useState<{ id: number; nome: string }[]>([]);
  const [estacoes, setEstacoes] = useState<Estacao[]>([]);
  useEffect(() => {
    if (podeAgendar)
      void api<Estacao[]>('GET', '/api/estacoes')
        .then(setEstacoes)
        .catch(() => setEstacoes([]));
  }, [podeAgendar]);
  useEffect(() => {
    if (podeAgendar)
      void api<{ id: number; nome: string }[]>('GET', '/api/profissionais')
        .then(setEquipe)
        .catch(() => setEquipe([]));
  }, [podeAgendar]);
  const [selecionado, setSelecionado] = useState<number | null>(
    destino?.resultado.tipo === 'agendamento' ? Number(destino.resultado.id) : null
  );
  const [checkinAberto, setCheckinAberto] = useState(checkinTick > 0);
  useEffect(() => {
    if (checkinTick > 0) setCheckinAberto(true);
  }, [checkinTick]);
  const arraste = useRef<{ a: Agendamento; mudar: (s: StatusAgendamento) => void } | null>(null);
  const [novoDia, setNovoDia] = useState(dia),
    [novoHorario, setNovoHorario] = useState('09:00');
  const [novoProfissional, setNovoProfissional] = useState<number | undefined>();
  const [novaEstacao, setNovaEstacao] = useState<number | undefined>();
  const intervalo = intervaloAgenda(dia, periodo);
  const abrirNovo = (d = dia, h = '09:00', profissionalId?: number, estacaoId?: number) => {
    setNovaEstacao(estacaoId);
    setNovoProfissional(profissionalId);
    setNovoDia(d);
    setNovoHorario(h);
    setNovo(true);
  };
  const [modelos, setModelos] = useState<Record<string, string>>({});
  useEffect(() => {
    void api<{ tipo: string; texto: string }[]>('GET', '/api/mensagens/modelos')
      .then((rows) => setModelos(Object.fromEntries(rows.map((r) => [r.tipo, r.texto]))))
      .catch(() => {});
  }, []);
  const [itens, setItens] = useState<Agendamento[] | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [novo, setNovo] = useState(false);
  const [cancelando, setCancelando] = useState<Agendamento | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const intervalo = intervaloAgenda(dia, periodo);
      const de = new Date(`${intervalo.inicio}T00:00:00`).toISOString();
      const ate = new Date(`${intervalo.fim}T00:00:00`).toISOString();
      setItens(
        await api<Agendamento[]>(
          'GET',
          `/api/agenda?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`
        )
      );
    } catch (e) {
      setErro(e);
    }
  }, [dia, periodo]);

  useEffect(() => {
    setItens(null);
    void carregar();
    const timer = setInterval(() => void carregar(), 15000);
    return () => clearInterval(timer);
  }, [carregar, agendaTick]);

  const titulo =
    periodo === 30
      ? new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      : periodo === 7
        ? new Date(intervalo.inicio + 'T12:00:00').toLocaleDateString('pt-BR') +
          ' – ' +
          new Date(somarDias(intervalo.fim, -1) + 'T12:00:00').toLocaleDateString('pt-BR')
        : new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', {
            weekday: 'long',
            day: '2-digit',
            month: 'long'
          });
  const filtrados =
    itens?.filter(
      (a) => !filtro || (filtro === 'sem' ? a.profissionalId == null : String(a.profissionalId) === filtro)
    ) ?? [];
  const detalhe = filtrados.find((a) => a.id === selecionado);
  const abrirDia = (d: string) => {
    setDia(d);
    setPeriodo(1);
    setPainel(false);
    setVisao('lista');
    setSelecionado(null);
  };

  return (
    <section
      className={(central ? 'pagina central-hoje' : 'pagina') + (modoBanhista ? ' modo-banhista' : '')}
    >
      {central ? (
        <header className="hoje-cabecalho">
          <div>
            <p className="meta">Balcão · {titulo}</p>
            <h1>Hoje no petshop</h1>
            <p>
              Olá, {usuarioNome.split(' ')[0] || 'equipe'}.{' '}
              {modoBanhista
                ? 'Acompanhe os atendimentos atribuídos a você.'
                : 'Acompanhe a jornada dos pets de hoje.'}
            </p>
          </div>
          <div className="acoes">
            {podeAgendar && (
              <button className="primario" onClick={() => abrirNovo()}>
                <CalendarPlus size={18} /> Novo agendamento
              </button>
            )}
            <button className="secundario" onClick={aoAbrirAgenda}>
              Abrir agenda completa
            </button>
          </div>
        </header>
      ) : (
        <header className="pagina-topo">
          <div>
            <h1>Agenda</h1>
            <div className="nav-dia">
              <button
                className="icone"
                onClick={() => {
                  setSelecionado(null);
                  setDia(navegar(dia, periodo, -1));
                }}
                aria-label={
                  periodo === 30 ? 'Mês anterior' : periodo === 7 ? 'Semana anterior' : 'Dia anterior'
                }
              >
                <ChevronLeft size={18} />
              </button>
              <span className="dia-titulo">{titulo}</span>
              <button
                className="icone"
                onClick={() => {
                  setSelecionado(null);
                  setDia(navegar(dia, periodo, 1));
                }}
                aria-label={periodo === 30 ? 'Próximo mês' : periodo === 7 ? 'Próxima semana' : 'Próximo dia'}
              >
                <ChevronRight size={18} />
              </button>
              {dia !== hoje() && (
                <button className="link" onClick={() => setDia(hoje())}>
                  Hoje
                </button>
              )}
            </div>
          </div>
          {podeAgendar && (
            <button className="primario" onClick={() => abrirNovo()}>
              <CalendarPlus size={18} /> Novo agendamento
            </button>
          )}
        </header>
      )}

      {!central && (
        <>
          <div className="acoes">
            <Campo rotulo="Período">
              <select
                aria-label="Período"
                value={periodo}
                onChange={(e) => {
                  setPeriodo(Number(e.target.value));
                  setPainel(false);
                  setVisao('lista');
                  setSelecionado(null);
                }}
              >
                <option value={1}>Dia</option>
                <option value={7}>Semana</option>
                <option value={30}>Mês</option>
              </select>
            </Campo>
            <Campo rotulo="Profissional">
              <select
                aria-label="Filtrar profissional"
                value={filtro}
                onChange={(e) => {
                  setFiltro(e.target.value);
                  setSelecionado(null);
                }}
              >
                <option value="">Todos</option>
                <option value="sem">Sem atribuição</option>
                {[
                  ...new Map(
                    [...equipe.map((p) => ({ profissionalId: p.id, profissional: p.nome })), ...(itens ?? [])]
                      .filter((a) => a.profissionalId != null)
                      .map((a) => [String(a.profissionalId), a.profissional ?? 'Profissional'])
                  ).entries()
                ].map(([id, n]) => (
                  <option key={id} value={id}>
                    {n}
                  </option>
                ))}
                {filtro && filtro !== 'sem' && !itens?.some((a) => String(a.profissionalId) === filtro) && (
                  <option value={filtro}>Profissional selecionado</option>
                )}
              </select>
            </Campo>
          </div>
          {periodo === 1 && (
            <div className="acoes agenda-visoes" aria-label="Visão da agenda">
              {(['lista', 'jornada', 'profissionais', 'estacoes'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  className={visao === v && !painel ? 'primario' : 'secundario'}
                  aria-pressed={visao === v && !painel}
                  onClick={() => {
                    setPainel(false);
                    setVisao(v);
                    setSelecionado(null);
                  }}
                >
                  {
                    {
                      lista: 'Lista',
                      jornada: 'Jornada',
                      profissionais: 'Por profissional',
                      estacoes: 'Por estação'
                    }[v]
                  }
                </button>
              ))}
            </div>
          )}
          <div className="acoes">
            <button
              type="button"
              className="secundario"
              aria-pressed={painel}
              onClick={() => {
                setPainel(!painel);
                setSelecionado(null);
              }}
            >
              {painel ? 'Voltar à agenda' : 'Painel operacional'}
            </button>
            <a
              className="botao secundario"
              href={
                '/api/relatorios/agenda.pdf?de=' +
                encodeURIComponent(new Date(intervalo.inicio + 'T00:00:00').toISOString()) +
                '&ate=' +
                encodeURIComponent(new Date(intervalo.fim + 'T00:00:00').toISOString()) +
                (filtro === 'sem' ? '&semProfissional=1' : filtro ? '&profissionalId=' + filtro : '')
              }
              download
            >
              Baixar agenda em PDF
            </a>
          </div>
          {periodo !== 1 && !painel && itens !== null && (
            <CalendarioAgenda
              dias={intervalo.dias}
              eventos={filtrados}
              mensal={periodo === 30}
              mes={dia.slice(0, 7)}
              aoAbrir={setSelecionado}
              aoDia={abrirDia}
              aoNovo={podeAgendar ? abrirNovo : undefined}
            />
          )}
        </>
      )}
      <Dialogo titulo="Detalhes do atendimento" aberto={!!detalhe} aoFechar={() => setSelecionado(null)}>
        {detalhe && (
          <ul className="lista-agenda">
            <CartaoAgendamento
              a={detalhe}
              podeAgendar={podeAgendar}
              aoAbrirPet={aoAbrirPet}
              modelos={modelos}
              escopo={escopo}
              podeReembolsar={podeReembolsar}
              aoAtualizar={(n) => setItens((l) => l?.map((x) => (x.id === n.id ? n : x)) ?? null)}
              aoConflito={carregar}
              aoCancelar={() => {
                setSelecionado(null);
                setCancelando(detalhe);
              }}
            />
          </ul>
        )}
      </Dialogo>
      <Erro erro={erro} />
      {itens === null && !erro && <PetLoading texto="Carregando agenda…" skeleton />}
      {central && itens !== null && (
        <section className="hoje-kpis" aria-label="Indicadores de hoje">
          <Kpi
            rotulo="Agendados / confirmados"
            valor={filtrados.filter((a) => ['agendado', 'confirmado'].includes(a.status)).length}
            status="agendado"
          />
          <Kpi
            rotulo="Em banho agora"
            valor={filtrados.filter((a) => a.status === 'em_banho').length}
            status="em_banho"
          />
          <Kpi
            rotulo="Previstos hoje"
            valor={filtrados.filter((a) => !['cancelado', 'faltou'].includes(a.status)).length}
          />
          <Kpi
            rotulo="Em secagem"
            valor={filtrados.filter((a) => a.status === 'em_secagem').length}
            status="em_secagem"
          />
          <Kpi
            rotulo="Prontos para entrega"
            valor={filtrados.filter((a) => a.status === 'pronto').length}
            status="pronto"
          />
        </section>
      )}
      {central && podeLembretes && <LembretesHoje dia={dia} aoAbrirTutor={aoAbrirTutor} />}
      {!central && itens !== null && filtrados.length > 0 && (
        <section className="pet-resumo-grid" aria-label="Resumo operacional da agenda">
          {(['agendado', 'check_in', 'em_banho', 'em_secagem', 'em_tosa', 'pronto', 'entregue'] as const).map(
            (s) => (
              <Kpi
                key={s}
                status={s}
                rotulo={
                  <span className="pet-item">
                    <EtapaIcone status={s} />
                    {ROTULO_STATUS[s]}
                  </span>
                }
                valor={filtrados.filter((a) => a.status === s).length}
              />
            )
          )}
        </section>
      )}
      {(periodo === 1 || painel) && itens?.length === 0 && (
        <Vazio
          cena="agenda"
          icone={<PawPrint size={32} />}
          titulo="Nenhum atendimento neste dia"
          texto={
            podeAgendar
              ? 'Agende um banho ou tosa para ele aparecer aqui.'
              : 'Quando a recepção agendar, aparece aqui.'
          }
          acao={
            podeAgendar ? (
              <button className="primario" onClick={() => abrirNovo()}>
                Agendar
              </button>
            ) : undefined
          }
        />
      )}
      {!central && periodo === 1 && visao === 'profissionais' && !painel && itens !== null && (
        <LinhaProfissionais
          dia={dia}
          eventos={filtrados}
          equipe={equipe.filter((p) => !filtro || String(p.id) === filtro)}
          aoAbrir={setSelecionado}
          aoNovo={podeAgendar ? abrirNovo : undefined}
        />
      )}
      {!central && periodo === 1 && visao === 'estacoes' && !painel && itens !== null && (
        <LinhaProfissionais
          modo="estacoes"
          dia={dia}
          eventos={filtrados.flatMap((a) =>
            a.reservas?.length
              ? a.reservas.map((r) => ({
                  ...a,
                  inicio: r.inicio,
                  fim: r.fim,
                  profissionalId: r.estacaoId,
                  profissional: r.estacao,
                  etapaReserva: r.etapa
                }))
              : [{ ...a, profissionalId: a.estacaoId, profissional: a.estacao }]
          )}
          equipe={estacoes.filter((s) => s.ativa)}
          aoAbrir={setSelecionado}
          aoNovo={podeAgendar ? (d, h, id) => abrirNovo(d, h, undefined, id) : undefined}
        />
      )}
      {(central || (periodo === 1 && visao === 'jornada' && !painel)) && itens !== null && (
        <div className="hoje-jornada" aria-label="Jornada dos pets">
          {(
            [
              { id: 'agendado', nome: 'Aguardando chegada', status: ['agendado', 'confirmado'] },
              { id: 'check_in', nome: 'Chegou', status: ['check_in'] },
              { id: 'em_banho', nome: 'No banho', status: ['em_banho'] },
              { id: 'em_secagem', nome: 'Na secagem', status: ['em_secagem'] },
              { id: 'em_tosa', nome: 'Na tosa', status: ['em_tosa'] },
              { id: 'pronto', nome: 'Pronto para entregar', status: ['pronto'] },
              { id: 'entregue', nome: 'Entregue', status: ['entregue'] },
              { id: 'cancelado', nome: 'Cancelados e faltas', status: ['cancelado', 'faltou'] }
            ] as { id: StatusAgendamento; nome: string; status: StatusAgendamento[] }[]
          ).map((col) => {
            const rows = filtrados.filter((a) => col.status.includes(a.status));
            return (
              <section
                key={col.id}
                className={'hoje-coluna hoje-' + col.id}
                aria-label={col.nome}
                onDragEnter={(e) => {
                  if (arraste.current?.a.proximos.includes(col.id) && col.id !== 'cancelado')
                    e.preventDefault();
                }}
                onDragOver={(e) => {
                  const r = arraste.current;
                  if (r && r.a.proximos.includes(col.id) && col.id !== 'cancelado') {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const r = arraste.current;
                  arraste.current = null;
                  if (!r || !r.a.proximos.includes(col.id) || col.id === 'cancelado') return;
                  if (col.id === 'entregue') {
                    if (podeAgendar) setSelecionado(r.a.id);
                    return;
                  }
                  r.mudar(col.id);
                }}
              >
                <h2 data-testid={'etapa-' + col.id}>
                  {col.nome} <span>{rows.length}</span>
                </h2>
                <ul className="lista-agenda">
                  {rows.map((a) => (
                    <CartaoAgendamento
                      key={a.id}
                      a={a}
                      podeAgendar={podeAgendar}
                      aoAbrirPet={aoAbrirPet}
                      modelos={modelos}
                      escopo={escopo}
                      podeReembolsar={podeReembolsar}
                      aoAtualizar={(n) => setItens((l) => l?.map((x) => (x.id === n.id ? n : x)) ?? null)}
                      aoConflito={carregar}
                      aoCancelar={() => setCancelando(a)}
                      aoArrastar={(mudar) => {
                        arraste.current = { a, mudar };
                      }}
                      aoFimArraste={() => {
                        arraste.current = null;
                      }}
                    />
                  ))}
                </ul>
                {!rows.length && <p className="meta hoje-coluna-vazia">Nenhum pet nesta etapa</p>}
              </section>
            );
          })}
        </div>
      )}
      {central && (
        <Dialogo titulo="Check-in de hoje" aberto={checkinAberto} aoFechar={() => setCheckinAberto(false)}>
          <p>Selecione um atendimento para confirmar a chegada.</p>
          {filtrados
            .filter((a) => a.proximos.includes('check_in'))
            .map((a) => (
              <button
                className="secundario"
                key={a.id}
                onClick={() => {
                  setCheckinAberto(false);
                  setSelecionado(a.id);
                }}
              >
                {a.pet} · {a.tutor} · {hora(a.inicio)}
              </button>
            ))}
          {!filtrados.some((a) => a.proximos.includes('check_in')) && <p>Nenhum pet aguardando chegada.</p>}
          {podeAgendar && (
            <button
              className="primario"
              onClick={() => {
                setCheckinAberto(false);
                abrirNovo();
              }}
            >
              Novo agendamento
            </button>
          )}
        </Dialogo>
      )}
      {!central && (painel || (periodo === 1 && visao === 'lista')) && (
        <div className={painel ? 'painel-operacional' : ''}>
          {(painel
            ? ([
                'agendado',
                'confirmado',
                'check_in',
                'em_banho',
                'em_secagem',
                'em_tosa',
                'pronto',
                'entregue',
                'faltou',
                'cancelado'
              ] as StatusAgendamento[])
            : [null]
          ).map((status) => (
            <section key={status ?? 'lista'}>
              {status && (
                <h3>
                  {ROTULO_STATUS[status]} · {filtrados.filter((a) => a.status === status).length}
                </h3>
              )}
              <ul className="lista-agenda">
                {filtrados
                  .filter((a) => !status || a.status === status)
                  .map((a) => (
                    <CartaoAgendamento
                      key={a.id}
                      a={a}
                      podeAgendar={podeAgendar}
                      aoAbrirPet={aoAbrirPet}
                      modelos={modelos}
                      escopo={escopo}
                      podeReembolsar={podeReembolsar}
                      aoAtualizar={(n) => setItens((l) => l?.map((x) => (x.id === n.id ? n : x)) ?? null)}
                      aoConflito={carregar}
                      aoCancelar={() => setCancelando(a)}
                    />
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Dialogo titulo="Novo agendamento" aberto={novo} aoFechar={() => setNovo(false)}>
        <NovoAgendamento
          dia={novoDia}
          horarioInicial={novoHorario}
          profissionalInicial={novoProfissional}
          estacaoInicial={novaEstacao}
          aoSalvar={() => {
            setNovo(false);
            void carregar();
          }}
        />
      </Dialogo>
      <Dialogo titulo="Cancelar agendamento" aberto={!!cancelando} aoFechar={() => setCancelando(null)}>
        {cancelando && (
          <Cancelar
            a={cancelando}
            aoConcluir={() => {
              setCancelando(null);
              void carregar();
            }}
          />
        )}
      </Dialogo>
    </section>
  );
}

function CartaoAgendamento(props: {
  a: Agendamento;
  podeAgendar: boolean;
  modelos: Record<string, string>;
  escopo?: Escopo | null;
  podeReembolsar?: boolean;
  aoAtualizar: (a: Agendamento) => void;
  aoConflito: () => void;
  aoCancelar: () => void;
  aoAbrirPet?: (pet: PetReferencia) => void;
  aoArrastar?: (mudar: (s: StatusAgendamento) => void) => void;
  aoFimArraste?: () => void;
}) {
  const { a } = props;
  const [ordem, setOrdem] = useState(false);
  const [fotoAviso, setFotoAviso] = useState(false);
  const [reagendar, setReagendar] = useState(false);
  const [acerto, setAcerto] = useState('');
  const [pacoteId, setPacoteId] = useState('');
  const [pacotes, setPacotes] = useState<{ id: string; servico: string; saldo: number }[]>([]);
  useEffect(() => {
    if (a.status === 'pronto' && props.podeAgendar)
      void api<{ id: string; servico: string; saldo: number }[]>('GET', '/api/pacotes?petId=' + a.petId)
        .then(setPacotes)
        .catch(() => setPacotes([]));
  }, [a.status, a.petId, props.podeAgendar]);
  const [pendente, setPendente] = useState(false);
  useEffect(() => {
    const atualizar = () =>
      setPendente(!!props.escopo && habilitado() && lerFila(props.escopo).some((c) => c.id === a.id));
    atualizar();
    window.addEventListener('petshop-fila', atualizar);
    return () => window.removeEventListener('petshop-fila', atualizar);
  }, [props.escopo, a.id]);
  const envio = useEnvio(async (commandId, para: StatusAgendamento) => {
    try {
      return await api<Agendamento>('POST', '/api/agenda/' + a.id + '/status', {
        commandId,
        para,
        revision: a.revision,
        ...(para === 'entregue' ? { acerto, ...(acerto === 'pacote' ? { pacoteId } : {}) } : {})
      });
    } catch (e) {
      if (
        e instanceof ErroApi &&
        e.status === 0 &&
        props.escopo &&
        habilitado() &&
        ['confirmado', 'check_in', 'em_banho', 'em_secagem', 'em_tosa', 'pronto', 'faltou'].includes(para)
      ) {
        enfileirar(props.escopo, {
          commandId,
          id: a.id,
          para: para as ComandoFila['para'],
          revision: a.revision,
          estado: 'pendente'
        });
        return null;
      }
      throw e;
    }
  });

  async function mudar(para: StatusAgendamento) {
    if (para === 'cancelado') return props.aoCancelar();
    const r = await envio.enviar(para);
    if (r) {
      props.aoAtualizar(r);
      if (para === 'entregue')
        confirmarOperacao('Atendimento concluído!', a.pet + ' foi entregue e o acerto foi registrado.');
    } else props.aoConflito();
  }

  const tipoMsg =
    a.status === 'pronto'
      ? 'pronto'
      : ['agendado', 'confirmado'].includes(a.status)
        ? 'lembrete'
        : a.status === 'entregue'
          ? 'retorno'
          : null;
  const padrao =
    tipoMsg === 'pronto'
      ? 'Olá, {tutor}! O {pet} já está pronto e cheiroso esperando por você.'
      : tipoMsg === 'lembrete'
        ? 'Olá, {tutor}! Lembramos do atendimento de {pet} em {horario}.'
        : 'Olá, {tutor}! Que tal agendar o próximo atendimento de {pet}?';
  const vars: Record<string, string> = {
    tutor: a.tutor.split(' ')[0] ?? a.tutor,
    pet: a.pet,
    horario: new Date(a.inicio).toLocaleString('pt-BR')
  };
  const msg = encodeURIComponent(
    (props.modelos[tipoMsg ?? ''] ?? padrao).replace(
      /\{(tutor|pet|horario)\}/g,
      (_, k: string) => vars[k] ?? ''
    )
  );
  const numero = a.telefone.replace(/\D/g, '');
  const whatsapp = /^\d{10,11}$/.test(numero) ? '55' + numero : /^55\d{10,11}$/.test(numero) ? numero : null;
  const avanco = a.proximos.filter(
    (s) => s !== 'cancelado' && s !== 'faltou' && (s !== 'entregue' || props.podeAgendar)
  );
  const secundarios = a.proximos.filter((s) => s === 'cancelado' || s === 'faltou');

  return (
    <li className={`cartao-agenda status-${a.status}`} data-testid="agendamento">
      {props.aoArrastar && !pendente && !envio.enviando && avanco.length > 0 && (
        <button
          type="button"
          className="hoje-arraste secundario"
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('text/plain', String(a.id));
            e.dataTransfer.effectAllowed = 'move';
            props.aoArrastar?.((s) => {
              if (avanco.includes(s) && s !== 'entregue') void mudar(s);
            });
          }}
          onDragEnd={props.aoFimArraste}
          aria-label={'Arrastar ' + a.pet + ' para etapa válida'}
          title="Arraste para uma etapa válida ou use os botões abaixo"
        >
          Mover atendimento
        </button>
      )}
      <div className="hora">
        <strong>{hora(a.inicio)}</strong>
        <small>até {hora(a.fim)}</small>
        <small>{new Date(a.inicio).toLocaleDateString('pt-BR')}</small>
      </div>
      <PetCard as="div" className="corpo">
        <div className="linha-titulo">
          <PetAvatar
            nome={a.pet}
            especie={a.especie}
            foto={a.temFoto ? '/api/fotos/pet/' + a.petId : undefined}
          />
          <h3>
            {props.aoAbrirPet ? (
              <button
                type="button"
                className="link pet-nome-link"
                onClick={() =>
                  props.aoAbrirPet?.({
                    id: a.petId,
                    tutorId: a.tutorId,
                    nome: a.pet,
                    tutor: a.tutor,
                    especie: a.especie,
                    raca: a.raca,
                    porte: a.porte,
                    temFoto: a.temFoto,
                    alergias: a.alergias,
                    temperamento: a.temperamento,
                    telefone: a.telefone
                  })
                }
              >
                {a.pet}
              </button>
            ) : (
              a.pet
            )}
          </h3>
          <span className={`pill pill-${a.status}`}>
            <EtapaIcone status={a.status} />
            {ROTULO_STATUS[a.status]}
          </span>
        </div>
        <p className="meta">
          {a.raca && a.raca + ' · '}
          <ChipServico categorias={a.categorias}>{a.servico}</ChipServico> · {ROTULO_PORTE[a.porte]} ·{' '}
          {formatarCentavos(a.precoCentavos)} · Tutor: {a.tutor}
          {a.profissional ? ' · ' + a.profissional : ''}
        </p>
        <div className="pet-item meta">
          Tutor: {a.tutor} · {a.telefone} · {a.profissional || 'Sem profissional atribuído'} · Previsão:{' '}
          {hora(a.fim)}
        </div>
        {(a.alergias || a.temperamento) && (
          <SeloAlerta>
            {[a.alergias && `Alergias: ${a.alergias}`, a.temperamento].filter(Boolean).join(' · ')}
          </SeloAlerta>
        )}
        {a.estacao && <p className="meta">Estação: {a.estacao}</p>}
        {!!a.reservas?.length && (
          <ul className="reserva-resumo">
            {a.reservas.map((r) => (
              <li key={r.etapa}>
                <strong>{ROTULO_STATUS[r.etapa]}</strong> · {r.estacao} · {hora(r.inicio)}–{hora(r.fim)}
              </li>
            ))}
          </ul>
        )}
        <BarraEtapas
          status={a.status}
          categorias={a.categorias}
          secagem={!!a.secagemRealizada || a.reservas?.some((r) => r.etapa === 'em_secagem')}
        />
        {a.observacoes && <p className="meta">{a.observacoes}</p>}
        {props.podeAgendar && a.status === 'pronto' && (
          <Campo
            rotulo="Acerto financeiro"
            ajuda="Informe a forma de acerto antes da entrega. Use pendência do tutor para contas a receber ou uma sessão pré-paga quando disponível."
          >
            <select value={acerto} onChange={(e) => setAcerto(e.target.value)}>
              <option value="">Selecione antes da entrega</option>
              <option value="dinheiro">Dinheiro recebido</option>
              <option value="pix">Pix confirmado</option>
              <option value="cartao">Cartão confirmado</option>
              <option value="conta_tutor">Lançar pendência do tutor</option>
              {pacotes.some((p) => p.saldo > 0) && <option value="pacote">Usar sessão pré-paga</option>}
              {a.precoCentavos === 0 && <option value="isento">Sem cobrança</option>}
            </select>
          </Campo>
        )}
        {acerto === 'pacote' && a.status === 'pronto' && (
          <Campo rotulo="Pacote" help="pacoteAgenda">
            <select value={pacoteId} onChange={(e) => setPacoteId(e.target.value)}>
              <option value="">Selecione</option>
              {pacotes
                .filter((p) => p.saldo > 0)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.servico} · {p.saldo} sessões
                  </option>
                ))}
            </select>
          </Campo>
        )}
        {a.acerto && (
          <p className="meta">
            Acerto registrado: {a.acerto === 'conta_tutor' ? 'Pendente do tutor' : a.acerto}
          </p>
        )}
        <div className="acoes">
          {avanco.map((s) => (
            <button
              key={s}
              className={s === 'entregue' || s === 'pronto' ? 'primario' : 'secundario'}
              disabled={
                pendente ||
                envio.enviando ||
                (s === 'entregue' && (!acerto || (acerto === 'pacote' && !pacoteId)))
              }
              onClick={() => mudar(s)}
            >
              <EtapaIcone status={s} />
              {ROTULO_ACAO[s]}
            </button>
          ))}
          {tipoMsg && a.aceitaWhatsapp && whatsapp && (
            <a
              className="botao whatsapp"
              href={`https://wa.me/${whatsapp}?text=${msg}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} />{' '}
              {tipoMsg === 'pronto'
                ? 'Avisar tutor'
                : tipoMsg === 'lembrete'
                  ? 'Enviar lembrete'
                  : 'Convidar para retorno'}
            </a>
          )}
          {a.status === 'pronto' && a.aceitaWhatsapp && whatsapp && (
            <button type="button" className="secundario" onClick={() => setFotoAviso(true)}>
              Avisar com foto
            </button>
          )}
          {secundarios.map((s) => (
            <button key={s} className="link" disabled={pendente || envio.enviando} onClick={() => mudar(s)}>
              {ROTULO_ACAO[s]}
            </button>
          ))}
        </div>
        {props.podeAgendar && ['agendado', 'confirmado'].includes(a.status) && (
          <button className="secundario" onClick={() => setReagendar(true)}>
            Reagendar / atribuir
          </button>
        )}
        <Dialogo titulo="Avisar tutor com foto" aberto={fotoAviso} aoFechar={() => setFotoAviso(false)}>
          {fotoAviso && whatsapp && <FotoAviso id={a.id} href={`https://wa.me/${whatsapp}?text=${msg}`} />}
        </Dialogo>
        <Dialogo titulo="Reagendar atendimento" aberto={reagendar} aoFechar={() => setReagendar(false)}>
          {reagendar && (
            <Reagendar
              a={a}
              aoSalvar={() => {
                setReagendar(false);
                props.aoConflito();
              }}
            />
          )}
        </Dialogo>
        {['check_in', 'em_banho', 'em_secagem', 'em_tosa', 'pronto', 'entregue'].includes(a.status) && (
          <button className="secundario" onClick={() => setOrdem(true)}>
            Ordem de serviço
          </button>
        )}
        <Dialogo titulo="Ordem de serviço" aberto={ordem} aoFechar={() => setOrdem(false)}>
          {ordem && (
            <>
              <div className="ordem-impressao">
                <h2>Ordem de serviço #{a.id}</h2>
                <p>
                  {a.pet} · {a.tutor} · {a.servico} · {new Date(a.inicio).toLocaleString('pt-BR')}
                </p>
                <p>
                  {a.status === 'entregue' ? 'Atendimento entregue' : 'Atendimento em andamento'} ·{' '}
                  {formatarCentavos(a.precoCentavos)}
                </p>
              </div>
              <button
                className="secundario nao-imprimir"
                onClick={() => {
                  document.body.classList.add('imprimir-ordem');
                  try {
                    window.print();
                  } finally {
                    document.body.classList.remove('imprimir-ordem');
                  }
                }}
              >
                Imprimir ordem / PDF
              </button>
              <a
                className="botao secundario nao-imprimir"
                href={'/api/relatorios/ordem/' + a.id + '.pdf'}
                download
              >
                Baixar ordem em PDF
              </a>
              <Checklist id={a.id} fechado={a.status === 'entregue'} />
              <Anexos id={a.id} fechado={a.status === 'entregue'} podeAssinar={props.podeAgendar} />
            </>
          )}
        </Dialogo>
        {a.status === 'entregue' && !!a.reembolsadoCentavos && (
          <p>Reembolsado: {formatarCentavos(a.reembolsadoCentavos)}</p>
        )}
        {props.podeReembolsar &&
          a.status === 'entregue' &&
          ['pix', 'dinheiro', 'cartao', 'conta_tutor'].includes(a.acerto ?? '') && (
            <ReembolsoServico a={a} aoAtualizar={props.aoConflito} />
          )}
        {pendente && <p role="status">Ação aguardando sincronização. Não avance até a confirmação.</p>}
        <Erro erro={envio.erro} />
      </PetCard>
    </li>
  );
}

function Cancelar({ a, aoConcluir }: { a: Agendamento; aoConcluir: () => void }) {
  const [motivo, setMotivo] = useState('');
  const envio = useEnvio((commandId) =>
    api('POST', `/api/agenda/${a.id}/status`, { commandId, para: 'cancelado', revision: a.revision, motivo })
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await envio.enviar()) aoConcluir();
      }}
    >
      <p>
        Cancelar <strong>{a.servico}</strong> do <strong>{a.pet}</strong> às {hora(a.inicio)}? O histórico
        fica registrado.
      </p>
      <Campo rotulo="Motivo">
        <input required value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />
      </Campo>
      <Erro erro={envio.erro} />
      <div className="rodape-form">
        <button className="perigo" disabled={envio.enviando}>
          Cancelar agendamento
        </button>
      </div>
    </form>
  );
}

interface PetBusca {
  id: number;
  nome: string;
  porte: 'P' | 'M' | 'G' | 'GG';
  tutor: string;
}
interface Servico {
  id: number;
  nome: string;
  categoria: string;
  tabela: Record<PetBusca['porte'], { precoCentavos: number; duracaoMin: number }>;
}

export function NovoAgendamento({
  dia,
  horarioInicial = '09:00',
  petInicial,
  profissionalInicial,
  estacaoInicial,
  aoSalvar
}: {
  dia: string;
  horarioInicial?: string;
  petInicial?: PetBusca;
  profissionalInicial?: number;
  estacaoInicial?: number;
  aoSalvar: () => void;
}) {
  const [busca, setBusca] = useState(petInicial?.nome ?? '');
  const listaPets = useDados<PetBusca[]>('/api/pets?busca=' + encodeURIComponent(busca) + '&porPagina=8', []);
  const pets = listaPets.dados;
  const [pet, setPet] = useState<PetBusca | null>(petInicial ?? null);
  const [servicos, setServicos] = useState<Servico[] | null>(null);
  const [servicoId, setServicoId] = useState('');
  const [adicionais, setAdicionais] = useState<number[]>([]);
  const [intervalo, setIntervalo] = useState(0);
  const [quantidade, setQuantidade] = useState(4);
  const [profissional, setProfissional] = useState(profissionalInicial ? String(profissionalInicial) : '');
  const [estacao, setEstacao] = useState(estacaoInicial ? String(estacaoInicial) : '');
  const [reservas, setReservas] = useState<ReservaEstacaoInput[]>([]);
  const [equipe, setEquipe] = useState<{ id: number; nome: string }[]>([]);
  useEffect(() => {
    void api<{ id: number; nome: string }[]>('GET', '/api/profissionais')
      .then(setEquipe)
      .catch(() => setEquipe([]));
  }, []);
  const [data, setData] = useState(dia);
  const [horario, setHorario] = useState(horarioInicial);
  const [observacoes, setObservacoes] = useState('');

  useEffect(() => {
    void api<Servico[]>('GET', '/api/servicos').then(setServicos);
  }, []);

  const servico = servicos?.find((s) => String(s.id) === servicoId);
  const linha =
    servico && pet
      ? [servico, ...(servicos ?? []).filter((s) => s.id !== servico.id && adicionais.includes(s.id))].reduce(
          (n, s) => ({
            precoCentavos: n.precoCentavos + s.tabela[pet.porte].precoCentavos,
            duracaoMin: n.duracaoMin + s.tabela[pet.porte].duracaoMin
          }),
          { precoCentavos: 0, duracaoMin: 0 }
        )
      : null;
  const categorias = [
    servico,
    ...(servicos ?? []).filter((s) => s.id !== servico?.id && adicionais.includes(s.id))
  ]
    .filter(Boolean)
    .map((s) => s?.categoria)
    .join(',');
  const envio = useEnvio((commandId) =>
    api('POST', '/api/agenda', {
      commandId,
      petId: pet?.id,
      servicoId: Number(servicoId),
      servicosAdicionais: adicionais.filter((id) => id !== Number(servicoId)),
      estacaoId: reservas.length ? null : estacao ? Number(estacao) : null,
      reservas,
      profissionalId: profissional ? Number(profissional) : null,
      ...(intervalo ? { recorrencia: { intervaloDias: intervalo, quantidade } } : {}),
      inicio: new Date(`${data}T${horario}:00`).toISOString(),
      observacoes
    })
  );

  if (servicos?.length === 0) {
    return <p>Cadastre pelo menos um serviço (menu Serviços) antes de agendar.</p>;
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await envio.enviar()) aoSalvar();
      }}
    >
      {pet ? (
        <div className="selecionado">
          <span>
            <strong>{pet.nome}</strong> ({ROTULO_PORTE[pet.porte]}) · {pet.tutor}
          </span>
          <button type="button" className="link" onClick={() => setPet(null)}>
            Trocar
          </button>
        </div>
      ) : (
        <Campo rotulo="Pet ou tutor">
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite o nome"
            autoFocus
          />
          <Paginador lista={listaPets} />
          <Erro erro={listaPets.erro} />
          <ul className="resultados">
            {pets.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setPet(p)}>
                  <strong>{p.nome}</strong> · {ROTULO_PORTE[p.porte]} · {p.tutor}
                </button>
              </li>
            ))}
            {pets.length === 0 && <li className="meta">Nenhum pet encontrado. Cadastre em Tutores.</li>}
          </ul>
        </Campo>
      )}
      <Campo rotulo="Serviço">
        <select
          required
          value={servicoId}
          onChange={(e) => {
            setServicoId(e.target.value);
            setReservas([]);
          }}
        >
          <option value="">Selecione</option>
          {servicos?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
      </Campo>
      <fieldset>
        <legend>Serviços adicionais</legend>
        {servicos
          ?.filter((s) => String(s.id) !== servicoId)
          .map((s) => (
            <label className="check" key={s.id}>
              <input
                type="checkbox"
                checked={adicionais.includes(s.id)}
                onChange={(e) => {
                  setAdicionais((prev) =>
                    e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                  );
                  setReservas([]);
                }}
              />
              {s.nome}
            </label>
          ))}
      </fieldset>
      <EditorReservas
        categorias={categorias}
        duracao={linha?.duracaoMin ?? 0}
        reservas={reservas}
        aoMudar={(v) => {
          setReservas(v);
          if (v.length) setEstacao('');
        }}
      />
      {!reservas.length && <SeletorEstacao valor={estacao} aoMudar={setEstacao} />}
      <Campo rotulo="Profissional">
        <select value={profissional} onChange={(e) => setProfissional(e.target.value)}>
          <option value="">A definir</option>
          {equipe.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </select>
      </Campo>
      <div className="grade-2">
        <Campo rotulo="Data">
          <input type="date" required value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Horário">
          <input type="time" required value={horario} onChange={(e) => setHorario(e.target.value)} />
        </Campo>
      </div>
      <Campo rotulo="Recorrência" help="recorrencia">
        <select value={intervalo} onChange={(e) => setIntervalo(Number(e.target.value))}>
          <option value={0}>Atendimento único</option>
          <option value={7}>Semanal</option>
          <option value={14}>Quinzenal</option>
          <option value={28}>A cada quatro semanas</option>
        </select>
      </Campo>
      {!!intervalo && (
        <Campo rotulo="Quantidade de atendimentos" help="repeticoes">
          <input
            type="number"
            min={2}
            max={12}
            required
            value={quantidade}
            onChange={(e) => setQuantidade(Number(e.target.value))}
          />
        </Campo>
      )}
      <Campo rotulo="Observações">
        <input value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
      </Campo>
      {linha && (
        <p className="resumo">
          {formatarCentavos(linha.precoCentavos)} · cerca de {linha.duracaoMin} min
        </p>
      )}
      <Erro erro={envio.erro} />
      <div className="rodape-form">
        <button className="primario" disabled={!pet || !servicoId || envio.enviando}>
          {envio.enviando ? 'Salvando…' : 'Agendar'}
        </button>
      </div>
    </form>
  );
}

type Ordem = {
  id: string;
  revision: number;
  checkIn: string;
  checkOut: string | null;
  checklistEntrada: string | null;
  checklistSaida: string | null;
  observacoes: string | null;
};
function Checklist({ id, fechado }: { id: number; fechado: boolean }) {
  const [o, setO] = useState<Ordem | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [entrada, setEntrada] = useState('');
  const [saida, setSaida] = useState('');
  const [obs, setObs] = useState('');
  useEffect(() => {
    void api<Ordem>('GET', '/api/agenda/' + id + '/atendimento').then((r) => {
      setO(r);
      setEntrada(r.checklistEntrada ?? '');
      setSaida(r.checklistSaida ?? '');
      setObs(r.observacoes ?? '');
    }, setErro);
  }, [id]);
  const envio = useEnvio((commandId) =>
    api<{ revision: number }>('POST', '/api/agenda/' + id + '/checklist', {
      commandId,
      revision: o?.revision,
      entrada,
      saida,
      observacoes: obs
    })
  );
  if (!o) return erro ? <Erro erro={erro} /> : <p>Carregando ordem…</p>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await envio.enviar();
        if (r) setO({ ...o, revision: r.revision });
      }}
    >
      <p>Entrada: {new Date(o.checkIn).toLocaleString('pt-BR')}</p>
      <Campo rotulo="Checklist de entrada" help="entrada">
        <textarea
          disabled={fechado}
          value={entrada}
          onChange={(e) => setEntrada(e.target.value)}
          maxLength={2000}
        />
      </Campo>
      <Campo rotulo="Checklist de saída" help="saida">
        <textarea
          disabled={fechado}
          value={saida}
          onChange={(e) => setSaida(e.target.value)}
          maxLength={2000}
        />
      </Campo>
      <Campo rotulo="Observações">
        <textarea disabled={fechado} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={2000} />
      </Campo>
      <Erro erro={envio.erro} />
      {!fechado && (
        <button className="primario" disabled={envio.enviando}>
          Salvar checklist
        </button>
      )}
    </form>
  );
}

function Reagendar({ a, aoSalvar }: { a: Agendamento; aoSalvar: () => void }) {
  const [data, setData] = useState(new Date(a.inicio).toLocaleDateString('sv-SE'));
  const [horario, setHorario] = useState(hora(a.inicio));
  const [profissional, setProfissional] = useState(a.profissionalId ? String(a.profissionalId) : '');
  const [estacao, setEstacao] = useState(a.estacaoId ? String(a.estacaoId) : '');
  const [reservas, setReservas] = useState<ReservaEstacaoInput[]>(() =>
    (a.reservas ?? []).map(({ etapa, estacaoId, inicioMin, duracaoMin }) => ({
      etapa,
      estacaoId,
      inicioMin,
      duracaoMin
    }))
  );
  const [equipe, setEquipe] = useState<{ id: number; nome: string }[]>([]);
  const [erro, setErro] = useState<unknown>(null);
  useEffect(() => {
    void api<{ id: number; nome: string }[]>('GET', '/api/profissionais').then(setEquipe, setErro);
  }, []);
  const envio = useEnvio((commandId) =>
    api('POST', '/api/agenda/' + a.id + '/reagendar', {
      commandId,
      revision: a.revision,
      inicio: new Date(data + 'T' + horario + ':00').toISOString(),
      estacaoId: reservas.length ? null : estacao ? Number(estacao) : null,
      reservas,
      profissionalId: profissional ? Number(profissional) : null
    })
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await envio.enviar()) aoSalvar();
      }}
    >
      <Campo rotulo="Data">
        <input type="date" required value={data} onChange={(e) => setData(e.target.value)} />
      </Campo>
      <Campo rotulo="Horário">
        <input type="time" required value={horario} onChange={(e) => setHorario(e.target.value)} />
      </Campo>
      <EditorReservas
        categorias={a.categorias ?? ''}
        duracao={Math.round((Date.parse(a.fim) - Date.parse(a.inicio)) / 60000)}
        reservas={reservas}
        aoMudar={(v) => {
          setReservas(v);
          if (v.length) setEstacao('');
        }}
      />
      {!reservas.length && <SeletorEstacao valor={estacao} aoMudar={setEstacao} />}
      <Campo rotulo="Profissional">
        <select value={profissional} onChange={(e) => setProfissional(e.target.value)}>
          <option value="">A definir</option>
          {equipe.map((u) => (
            <option value={u.id} key={u.id}>
              {u.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Erro erro={erro} />
      <Erro erro={envio.erro} />
      <button className="primario" disabled={envio.enviando || !!erro}>
        Salvar reagendamento
      </button>
    </form>
  );
}

function ReembolsoServico({ a, aoAtualizar }: { a: Agendamento; aoAtualizar: () => void }) {
  const [aberto, setAberto] = useState(false),
    [valor, setValor] = useState(''),
    [motivo, setMotivo] = useState(''),
    [valores, setValores] = useState(valoresVazios);
  const cents = /^\d+([.,]\d{1,2})?$/.test(valor.trim())
    ? Math.round(Number(valor.replace(',', '.')) * 100)
    : NaN;
  const fiado = a.acerto === 'conta_tutor',
    abatimento = fiado ? Math.min(a.saldoFiado ?? 0, Math.max(0, cents)) : 0,
    reembolso = cents - abatimento;
  const envio = useEnvio((commandId) =>
    api('POST', '/api/agenda/' + a.id + '/reembolso', {
      commandId,
      valorCentavos: cents,
      motivo,
      ...(fiado ? { pagamentos: reembolso > 0 ? pagamentosReembolso(valores) : [] } : {})
    })
  );
  return (
    <>
      <button className="link" onClick={() => setAberto(true)}>
        Reembolsar serviço
      </button>
      <Dialogo titulo="Reembolso do serviço" aberto={aberto} aoFechar={() => setAberto(false)}>
        <p>
          Limite de regularização: {formatarCentavos(a.precoCentavos - (a.reembolsadoCentavos ?? 0))}. O
          atendimento permanece entregue; o trabalho e os insumos não são desfeitos.
        </p>
        {fiado && <p>Fiado em aberto: {formatarCentavos(a.saldoFiado ?? 0)}. A dívida é abatida primeiro.</p>}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              window.confirm('Confirma o abatimento e/ou valor efetivamente devolvido ao tutor?') &&
              (await envio.enviar())
            ) {
              setAberto(false);
              setValor('');
              setMotivo('');
              setValores(valoresVazios());
              aoAtualizar();
            }
          }}
        >
          <Campo rotulo="Valor da regularização (R$)">
            <input required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
          </Campo>
          {fiado && (
            <>
              <p>
                Abatimento: {Number.isFinite(abatimento) ? formatarCentavos(abatimento) : '—'} · Reembolso:{' '}
                {Number.isFinite(reembolso) ? formatarCentavos(reembolso) : '—'}
              </p>
              <ReembolsoValores total={reembolso} valores={valores} alterar={setValores} />
            </>
          )}
          <Campo rotulo="Motivo">
            <input required value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Campo>
          <button
            className="primario"
            disabled={
              envio.enviando ||
              !(cents > 0) ||
              cents > a.precoCentavos - (a.reembolsadoCentavos ?? 0) ||
              motivo.trim().length < 3 ||
              (fiado && reembolso > 0 && somaReembolso(valores) !== reembolso)
            }
          >
            Confirmar reembolso
          </button>
          <Erro erro={envio.erro} />
        </form>
      </Dialogo>
    </>
  );
}

function LembretesHoje({ dia, aoAbrirTutor }: { dia: string; aoAbrirTutor?: (id: number) => void }) {
  const dados = useDados<{
    aniversarios: { id: number; nome: string; tutor: string; tutorId: number }[];
    retornos: { id: number; nome: string; tutor: string; tutorId: number; ultimo: string }[];
    vacinas: { id: number; nome: string; tutorId: number; vacina: string; proxima: string }[];
    diasBanho: number;
    diasVacina: number;
  }>('/api/hoje/lembretes?dia=' + encodeURIComponent(dia), {
    aniversarios: [],
    retornos: [],
    vacinas: [],
    diasBanho: 60,
    diasVacina: 30
  });
  return (
    <section className="hoje-lembretes" aria-label="Lembretes de hoje">
      <h2>Lembretes do balcão</h2>
      <Erro erro={dados.erro} />
      {dados.carregando ? (
        <p className="meta">Carregando lembretes…</p>
      ) : (
        <div className="hoje-lembretes-grid">
          <Lembrete titulo="Aniversariantes">
            {dados.dados.aniversarios.length
              ? dados.dados.aniversarios.map((p) => (
                  <span className="hoje-lembrete-item" key={p.id}>
                    <button className="link" onClick={() => aoAbrirTutor?.(p.tutorId)}>
                      {p.nome}
                    </button>{' '}
                    · {p.tutor}
                  </span>
                ))
              : 'Nenhum aniversário cadastrado para hoje.'}
          </Lembrete>
          <Lembrete titulo={'Retorno sem banho · ' + dados.dados.diasBanho + ' dias'}>
            {dados.dados.retornos.length
              ? dados.dados.retornos.map((p) => (
                  <span className="hoje-lembrete-item" key={p.id}>
                    <button className="link" onClick={() => aoAbrirTutor?.(p.tutorId)}>
                      {p.nome}
                    </button>{' '}
                    · último banho {new Date(p.ultimo).toLocaleDateString('pt-BR')}
                  </span>
                ))
              : 'Nenhum retorno encontrado neste critério.'}
          </Lembrete>
          <Lembrete titulo={'Vacinas vencidas ou próximas · ' + dados.dados.diasVacina + ' dias'}>
            {dados.dados.vacinas.length
              ? dados.dados.vacinas.map((v) => (
                  <span className="hoje-lembrete-item" key={v.id}>
                    <button className="link" onClick={() => aoAbrirTutor?.(v.tutorId)}>
                      {v.nome}
                    </button>{' '}
                    · {v.vacina} · {v.proxima}
                  </span>
                ))
              : 'Nenhum vencimento registrado.'}
          </Lembrete>
        </div>
      )}
    </section>
  );
}

function FotoAviso({ id, href }: { id: number; href: string }) {
  const lista = useDados<{ id: string; tipo: string; mime: string; em: string }[]>(
    '/api/agenda/' + id + '/anexos',
    []
  );
  return (
    <div>
      <p>
        Baixe a foto escolhida e anexe manualmente no WhatsApp. O sistema não envia imagens automaticamente.
      </p>
      <Erro erro={lista.erro} />
      {lista.carregando && <p role="status">Carregando fotos…</p>}
      <div className="anexos-pet">
        {lista.dados
          .filter((f) => f.tipo === 'depois')
          .map((f) => (
            <figure key={f.id}>
              <img src={'/api/agenda/' + id + '/anexos/' + f.id} alt="Foto depois do atendimento" />
              <a
                className="botao secundario"
                download={'pet-pronto-' + f.id + (f.mime === 'image/png' ? '.png' : '.jpg')}
                href={'/api/agenda/' + id + '/anexos/' + f.id}
              >
                Baixar foto
              </a>
            </figure>
          ))}
      </div>
      {!lista.carregando && !lista.dados.some((f) => f.tipo === 'depois') && (
        <p className="meta">
          Nenhuma foto de depois cadastrada. Registre uma na ordem de serviço ou anexe uma foto do
          dispositivo.
        </p>
      )}
      <a className="botao whatsapp" href={href} target="_blank" rel="noreferrer">
        Abrir WhatsApp com mensagem
      </a>
    </div>
  );
}
