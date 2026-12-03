import { useEffect, useState } from 'react';
import { ChipServico, PetAvatar } from '../ui.tsx';
import { EtapaIcone } from '../PetVisual.tsx';
import { ROTULO_STATUS, type StatusAgendamento } from '@petshop/domain';
import { dataChave, eventosDia, colunasDia, minutosOcupados } from '../calendario.ts';
export type Evento = {
  petId?: number;
  especie?: string;
  temFoto?: boolean;
  profissionalId?: number | null;
  id: number;
  inicio: string;
  fim: string;
  pet: string;
  servico: string;
  categorias?: string | null;
  profissional?: string | null;
  status: StatusAgendamento;
  etapaReserva?: StatusAgendamento;
};
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const label = (d: string) =>
  new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit'
  });
const fmtMin = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
function EventoBotao({
  evento: e,
  aoAbrir,
  style
}: {
  evento: Evento;
  aoAbrir: (id: number) => void;
  style?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      style={style}
      className={'cal-evento status-' + e.status}
      onClick={() => aoAbrir(e.id)}
      title={
        hora(e.inicio) +
        '–' +
        hora(e.fim) +
        ' · ' +
        e.pet +
        ' · ' +
        e.servico +
        ' · ' +
        (e.profissional ?? 'Sem atribuição') +
        ' · ' +
        ROTULO_STATUS[e.status]
      }
      aria-label={hora(e.inicio) + ' ' + e.pet + ' ' + ROTULO_STATUS[e.status]}
    >
      <strong>
        <PetAvatar
          nome={e.pet}
          especie={e.especie}
          pequeno
          foto={e.temFoto && e.petId ? '/api/fotos/pet/' + e.petId : undefined}
        />{' '}
        <EtapaIcone status={e.etapaReserva ?? e.status} /> {hora(e.inicio)} {e.pet}
      </strong>
      <ChipServico categorias={e.categorias}>
        {e.etapaReserva ? ROTULO_STATUS[e.etapaReserva] : e.servico}
      </ChipServico>
      <small>
        {e.profissional ?? 'Sem atribuição'} · {ROTULO_STATUS[e.status]}
      </small>
    </button>
  );
}
export function CalendarioAgenda({
  dias,
  eventos,
  mensal,
  mes,
  aoAbrir,
  aoDia,
  aoNovo
}: {
  dias: string[];
  eventos: Evento[];
  mensal: boolean;
  mes: string;
  aoAbrir: (id: number) => void;
  aoDia: (dia: string) => void;
  aoNovo?: (dia: string, horario: string) => void;
}) {
  const agora = useAgora();
  const hoje = dataChave(agora);
  if (mensal)
    return (
      <div className="cal-scroll">
        <section className="cal-mes" aria-label="Grade mensal da agenda">
          {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((x) => (
            <div key={x} className="cal-dia-titulo">
              {x}
            </div>
          ))}
          {dias.map((d) => {
            const es = eventosDia(eventos, d);
            return (
              <section
                key={d}
                className={
                  'cal-celula' + (d.slice(0, 7) !== mes ? ' cal-fora' : '') + (d === hoje ? ' cal-hoje' : '')
                }
                aria-label={label(d)}
              >
                <div className="cal-dia-topo">
                  <button className="link" aria-label={'Abrir dia ' + d} onClick={() => aoDia(d)}>
                    {Number(d.slice(-2))}
                  </button>
                  {aoNovo && (
                    <button
                      type="button"
                      className="link"
                      aria-label={'Agendar em ' + d}
                      onClick={() => aoNovo(d, '09:00')}
                    >
                      +
                    </button>
                  )}
                </div>
                {es.slice(0, 3).map((e) => (
                  <EventoBotao key={e.id} evento={e} aoAbrir={aoAbrir} />
                ))}
                {es.length > 3 && (
                  <button className="link" onClick={() => aoDia(d)}>
                    + {es.length - 3} atendimento(s)
                  </button>
                )}
              </section>
            );
          })}
        </section>
      </div>
    );
  const colunas = dias.map((dia) => ({ dia, ...colunasDia(eventos, dia) }));
  const todos = colunas.flatMap((x) => x.itens),
    ini = Math.max(0, Math.min(7, Math.floor(Math.min(...todos.map((x) => x.inicio), 420) / 60))),
    fim = Math.min(24, Math.max(20, Math.ceil(Math.max(...todos.map((x) => x.fim), 1200) / 60)));
  const horas = Array.from({ length: fim - ini }, (_, i) => (ini + i) * 60),
    altura = (fim - ini) * 64;
  return (
    <div className="cal-scroll">
      <section className="cal-semana" aria-label="Grade semanal por horário">
        <div className="cal-dia-titulo">Hora</div>
        {dias.map((d) => (
          <div className={'cal-dia-titulo' + (d === hoje ? ' cal-hoje' : '')} key={d}>
            <button className="link" onClick={() => aoDia(d)}>
              {label(d)}
            </button>
            {aoNovo && (
              <button className="link" aria-label={'Agendar em ' + d} onClick={() => aoNovo(d, '09:00')}>
                +
              </button>
            )}
          </div>
        ))}
        <div className="cal-horas" style={{ height: altura }}>
          {horas.map((h) => (
            <div key={h} style={{ height: 64 }}>
              {fmtMin(h)}
            </div>
          ))}
        </div>
        {colunas.map(({ dia: d, itens, faixas }) => (
          <div key={d} className={'cal-coluna' + (d === hoje ? ' cal-hoje' : '')} style={{ height: altura }}>
            {horas.map((h) => (
              <div key={h} className="cal-slot" style={{ height: 64 }}>
                {aoNovo && (
                  <button
                    aria-label={'Agendar em ' + d + ' às ' + fmtMin(h)}
                    className="cal-slot-btn"
                    onClick={() => aoNovo(d, fmtMin(h))}
                  >
                    +
                  </button>
                )}
              </div>
            ))}
            {d === hoje &&
              agora.getHours() + agora.getMinutes() / 60 >= ini &&
              agora.getHours() + agora.getMinutes() / 60 < fim && (
                <div
                  className="cal-agora"
                  style={{ top: (agora.getHours() + agora.getMinutes() / 60 - ini) * 64 }}
                  aria-label="Horário atual"
                />
              )}
            {itens.map((x) => (
              <EventoBotao
                key={x.evento.id}
                evento={x.evento}
                aoAbrir={aoAbrir}
                style={{
                  position: 'absolute',
                  top: (x.inicio / 60 - ini) * 64,
                  height: Math.max(14, ((x.fim - x.inicio) / 60) * 64),
                  left: (100 * x.faixa) / faixas + '%',
                  width: 100 / faixas + '%'
                }}
              />
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}

function useAgora() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  return agora;
}

export function LinhaProfissionais({
  modo = 'profissionais',
  dia,
  eventos,
  equipe,
  aoAbrir,
  aoNovo
}: {
  modo?: 'profissionais' | 'estacoes';
  dia: string;
  eventos: Evento[];
  equipe: { id: number; nome: string }[];
  aoAbrir: (id: number) => void;
  aoNovo?: (dia: string, hora: string, profissionalId?: number) => void;
}) {
  const agora = useAgora();
  const grupos = new Map<string, { nome: string; id?: number; eventos: Evento[] }>();
  for (const p of equipe) grupos.set(String(p.id), { nome: p.nome, id: p.id, eventos: [] });
  for (const e of eventosDia(eventos, dia)) {
    const chave = String(e.profissionalId ?? 'sem');
    const g = grupos.get(chave) ?? {
      nome: e.profissional ?? 'Sem atribuição',
      id: e.profissionalId ?? undefined,
      eventos: []
    };
    g.eventos.push(e);
    grupos.set(chave, g);
  }
  if (!grupos.has('sem')) grupos.set('sem', { nome: 'Sem atribuição', eventos: [] });
  const rows = Array.from(grupos.entries()).map(([id, g]) => ({
    chave: id,
    ...g,
    grade: colunasDia(g.eventos, dia)
  }));
  const todos = rows.flatMap((r) => r.grade.itens);
  const ini = Math.max(0, Math.min(7, Math.floor(Math.min(420, ...todos.map((x) => x.inicio)) / 60)));
  const fim = Math.min(24, Math.max(20, Math.ceil(Math.max(1200, ...todos.map((x) => x.fim)) / 60)));
  const horas = Array.from({ length: fim - ini }, (_, i) => ini + i);
  const largura = (fim - ini) * 132;
  const minutoAgora = agora.getHours() * 60 + agora.getMinutes();
  const mostraAgora = dataChave(agora) === dia && minutoAgora >= ini * 60 && minutoAgora < fim * 60;
  return (
    <section
      className="agenda-linha"
      aria-label={modo === 'estacoes' ? 'Agenda por estação' : 'Agenda por profissional'}
    >
      <p className="meta">
        Tempo reservado no dia, sem dupla contagem de sobreposições. Não representa jornada contratual.
      </p>
      <div className="agenda-linha-scroll">
        <div className="agenda-linha-grid" style={{ minWidth: largura + 185 }}>
          <div className="agenda-linha-rotulo">{modo === 'estacoes' ? 'Estação' : 'Profissional'}</div>
          <div className="agenda-linha-horas" style={{ width: largura }}>
            {horas.map((h) => (
              <span key={h}>{fmtMin(h * 60)}</span>
            ))}
          </div>
          {rows.map((r) => (
            <div className="agenda-linha-row" key={r.chave}>
              <div className="agenda-linha-rotulo">
                <strong>{r.nome}</strong>
                <small>{r.eventos.length} atendimento(s)</small>
                <small>
                  {Math.round(
                    minutosOcupados(
                      r.grade.itens.filter((x) => !['cancelado', 'faltou'].includes(x.evento.status))
                    )
                  )}{' '}
                  min reservados
                </small>
              </div>
              <div
                className="agenda-linha-trilho"
                style={{ width: largura, height: Math.max(108, r.grade.faixas * 90 + 12) }}
              >
                {horas.map((h, i) => (
                  <div className="agenda-linha-slot" key={h} style={{ left: i * 132 }}>
                    {aoNovo && (
                      <button
                        type="button"
                        className="cal-slot-btn"
                        aria-label={'Agendar ' + r.nome + ' às ' + fmtMin(h * 60)}
                        onClick={() => aoNovo(dia, fmtMin(h * 60), r.id)}
                      >
                        +
                      </button>
                    )}
                  </div>
                ))}
                {r.grade.itens.map((x) => (
                  <EventoBotao
                    key={x.evento.id + ':' + (x.evento.etapaReserva ?? 'integral')}
                    evento={x.evento}
                    aoAbrir={aoAbrir}
                    style={{
                      position: 'absolute',
                      left: (x.inicio - ini * 60) * 2.2,
                      top: 6 + x.faixa * 90,
                      width: Math.max(16, (x.fim - x.inicio) * 2.2),
                      height: 84
                    }}
                  />
                ))}
                {mostraAgora && (
                  <div
                    className="agenda-linha-agora"
                    style={{ left: (minutoAgora - ini * 60) * 2.2 }}
                    aria-label="Horário atual"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
