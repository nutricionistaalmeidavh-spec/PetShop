import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarPlus, ChevronLeft, ChevronRight, MessageCircle, PawPrint } from 'lucide-react';
import { formatarCentavos, ROTULO_PORTE, ROTULO_STATUS, type StatusAgendamento } from '@petshop/domain';
import { api } from '../api.ts';
import { Campo, Dialogo, Erro, useEnvio, Vazio } from '../ui.tsx';

interface Agendamento {
  id: number;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  revision: number;
  precoCentavos: number;
  pet: string;
  porte: 'P' | 'M' | 'G' | 'GG';
  alergias: string | null;
  temperamento: string | null;
  tutor: string;
  telefone: string;
  aceitaWhatsapp: boolean;
  servico: string;
  observacoes: string | null;
  proximos: StatusAgendamento[];
}

const hoje = () => new Date().toLocaleDateString('sv-SE');
const somarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE');
};
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const ROTULO_ACAO: Partial<Record<StatusAgendamento, string>> = {
  confirmado: 'Confirmar',
  check_in: 'Chegou',
  em_banho: 'Iniciar banho',
  em_tosa: 'Iniciar tosa',
  pronto: 'Pronto',
  entregue: 'Entregar',
  faltou: 'Faltou',
  cancelado: 'Cancelar'
};

export function Agenda({ podeAgendar }: { podeAgendar: boolean }) {
  const [dia, setDia] = useState(hoje());
  const [itens, setItens] = useState<Agendamento[] | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [novo, setNovo] = useState(false);
  const [cancelando, setCancelando] = useState<Agendamento | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const de = new Date(`${dia}T00:00:00`).toISOString();
      const ate = new Date(`${somarDias(dia, 1)}T00:00:00`).toISOString();
      setItens(await api('GET', `/api/agenda?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`));
    } catch (e) {
      setErro(e);
    }
  }, [dia]);

  useEffect(() => {
    setItens(null);
    void carregar();
  }, [carregar]);

  const titulo = new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });

  return (
    <section className="pagina">
      <header className="pagina-topo">
        <div>
          <h1>Agenda</h1>
          <div className="nav-dia">
            <button className="icone" onClick={() => setDia(somarDias(dia, -1))} aria-label="Dia anterior">
              <ChevronLeft size={18} />
            </button>
            <span className="dia-titulo">{titulo}</span>
            <button className="icone" onClick={() => setDia(somarDias(dia, 1))} aria-label="Próximo dia">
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
          <button className="primario" onClick={() => setNovo(true)}>
            <CalendarPlus size={18} /> Novo agendamento
          </button>
        )}
      </header>

      <Erro erro={erro} />
      {itens === null && !erro && <p className="carregando">Carregando agenda…</p>}
      {itens?.length === 0 && (
        <Vazio
          icone={<PawPrint size={32} />}
          titulo="Nenhum atendimento neste dia"
          texto={podeAgendar ? 'Agende um banho ou tosa para ele aparecer aqui.' : 'Quando a recepção agendar, aparece aqui.'}
          acao={podeAgendar ? <button className="primario" onClick={() => setNovo(true)}>Agendar</button> : undefined}
        />
      )}
      <ul className="lista-agenda">
        {itens?.map((a) => (
          <CartaoAgendamento
            key={a.id}
            a={a}
            aoAtualizar={(n) => setItens((l) => l?.map((x) => (x.id === n.id ? n : x)) ?? null)}
            aoConflito={carregar}
            aoCancelar={() => setCancelando(a)}
          />
        ))}
      </ul>

      <Dialogo titulo="Novo agendamento" aberto={novo} aoFechar={() => setNovo(false)}>
        <NovoAgendamento
          dia={dia}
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
  aoAtualizar: (a: Agendamento) => void;
  aoConflito: () => void;
  aoCancelar: () => void;
}) {
  const { a } = props;
  const envio = useEnvio((commandId, para: StatusAgendamento) =>
    api<Agendamento>('POST', `/api/agenda/${a.id}/status`, { commandId, para, revision: a.revision })
  );

  async function mudar(para: StatusAgendamento) {
    if (para === 'cancelado') return props.aoCancelar();
    const r = await envio.enviar(para);
    if (r) props.aoAtualizar(r);
    else props.aoConflito();
  }

  const msg = encodeURIComponent(`Olá, ${a.tutor.split(' ')[0]}! O ${a.pet} já está pronto e cheiroso esperando por você.`);
  const avanco = a.proximos.filter((s) => s !== 'cancelado' && s !== 'faltou');
  const secundarios = a.proximos.filter((s) => s === 'cancelado' || s === 'faltou');

  return (
    <li className={`cartao-agenda status-${a.status}`} data-testid="agendamento">
      <div className="hora">
        <strong>{hora(a.inicio)}</strong>
        <small>até {hora(a.fim)}</small>
      </div>
      <div className="corpo">
        <div className="linha-titulo">
          <h3>{a.pet}</h3>
          <span className={`pill pill-${a.status}`}>{ROTULO_STATUS[a.status]}</span>
        </div>
        <p className="meta">
          {a.servico} · {ROTULO_PORTE[a.porte]} · {formatarCentavos(a.precoCentavos)} · Tutor: {a.tutor}
        </p>
        {(a.alergias || a.temperamento) && (
          <p className="aviso-pet">
            <AlertTriangle size={14} aria-hidden /> {[a.alergias && `Alergias: ${a.alergias}`, a.temperamento].filter(Boolean).join(' · ')}
          </p>
        )}
        {a.observacoes && <p className="meta">{a.observacoes}</p>}
        <div className="acoes">
          {avanco.map((s) => (
            <button key={s} className={s === 'entregue' || s === 'pronto' ? 'primario' : 'secundario'} disabled={envio.enviando} onClick={() => mudar(s)}>
              {ROTULO_ACAO[s]}
            </button>
          ))}
          {a.status === 'pronto' && a.aceitaWhatsapp && (
            <a className="botao whatsapp" href={`https://wa.me/55${a.telefone}?text=${msg}`} target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> Avisar tutor
            </a>
          )}
          {secundarios.map((s) => (
            <button key={s} className="link" disabled={envio.enviando} onClick={() => mudar(s)}>
              {ROTULO_ACAO[s]}
            </button>
          ))}
        </div>
        <Erro erro={envio.erro} />
      </div>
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
        Cancelar <strong>{a.servico}</strong> do <strong>{a.pet}</strong> às {hora(a.inicio)}? O histórico fica registrado.
      </p>
      <Campo rotulo="Motivo">
        <input required value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />
      </Campo>
      <Erro erro={envio.erro} />
      <div className="rodape-form">
        <button className="perigo" disabled={envio.enviando}>Cancelar agendamento</button>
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
  tabela: Record<string, { precoCentavos: number; duracaoMin: number }>;
}

function NovoAgendamento({ dia, aoSalvar }: { dia: string; aoSalvar: () => void }) {
  const [busca, setBusca] = useState('');
  const [pets, setPets] = useState<PetBusca[]>([]);
  const [pet, setPet] = useState<PetBusca | null>(null);
  const [servicos, setServicos] = useState<Servico[] | null>(null);
  const [servicoId, setServicoId] = useState('');
  const [data, setData] = useState(dia);
  const [horario, setHorario] = useState('09:00');
  const [observacoes, setObservacoes] = useState('');

  useEffect(() => {
    void api<Servico[]>('GET', '/api/servicos').then(setServicos);
  }, []);
  useEffect(() => {
    if (pet) return;
    const t = setTimeout(() => {
      void api<PetBusca[]>('GET', `/api/pets?busca=${encodeURIComponent(busca)}&porPagina=8`).then(setPets);
    }, 200);
    return () => clearTimeout(t);
  }, [busca, pet]);

  const servico = servicos?.find((s) => String(s.id) === servicoId);
  const linha = servico && pet ? servico.tabela[pet.porte] : null;
  const envio = useEnvio((commandId) =>
    api('POST', '/api/agenda', {
      commandId,
      petId: pet?.id,
      servicoId: Number(servicoId),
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
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Digite o nome" autoFocus />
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
        <select required value={servicoId} onChange={(e) => setServicoId(e.target.value)}>
          <option value="">Selecione</option>
          {servicos?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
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
