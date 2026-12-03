import type { PetReferencia } from '../perfilPet.ts';
import { PetLoading } from '../Mascote.tsx';
import { FotoCadastro } from '../FotoCadastro.tsx';
import { EtapaIcone } from '../PetVisual.tsx';
import { ROTULO_STATUS, type StatusAgendamento } from '@petshop/domain';
import { useDados, Paginador } from '../useDados.tsx';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import { PORTES, ROTULO_PORTE, formatarCentavos } from '@petshop/domain';
import { api } from '../api.ts';
import {
  Campo,
  Dialogo,
  Erro,
  useEnvio,
  Vazio,
  PetAvatar,
  PetCard,
  ChipServico,
  SeloAlerta
} from '../ui.tsx';
import { Pacotes } from './Pacotes.tsx';

interface TutorLinha {
  id: number;
  nome: string;
  telefone: string;
  email: string | null;
  pets: string | null;
}
interface Pet {
  id: number;
  nome: string;
  especie: string;
  temFoto?: boolean;
  raca: string | null;
  porte: 'P' | 'M' | 'G' | 'GG';
  pesoGramas: number | null;
  temperamento: string | null;
  alergias: string | null;
  nascimento?: string | null;
  observacoes?: string | null;
}
interface TutorDetalhe extends TutorLinha {
  cpf?: string | null;
  observacoes: string | null;
  consentimentoWhatsappEm: string | null;
  pets: never;
}

const POR_PAGINA = 25;
export const formatarTelefone = (t: string) =>
  t.length === 11
    ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}`
    : t.length === 10
      ? `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}`
      : t;
const ESPECIE: Record<string, string> = { cao: 'Cão', gato: 'Gato', outro: 'Outro' };

export function Tutores({
  podeEscrever,
  podeReembolsar = false,
  tutorInicial,
  aoAbrirPet
}: {
  aoAbrirPet?: (p: PetReferencia) => void;
  tutorInicial?: number;
  podeEscrever: boolean;
  podeReembolsar?: boolean;
}) {
  const [busca, setBusca] = useState('');
  const [visao, setVisao] = useState<'tabela' | 'pets'>('tabela');
  const [pagina, setPagina] = useState(1);
  const [dados, setDados] = useState<{ itens: TutorLinha[]; total: number } | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [novo, setNovo] = useState(false);
  const [aberto, setAberto] = useState<number | null>(tutorInicial ?? null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      setDados(
        await api(
          'GET',
          `/api/tutores?busca=${encodeURIComponent(busca)}&pagina=${pagina}&porPagina=${POR_PAGINA}`
        )
      );
    } catch (e) {
      setErro(e);
    }
  }, [busca, pagina]);

  useEffect(() => {
    const t = setTimeout(carregar, 200);
    return () => clearTimeout(t);
  }, [carregar]);

  const paginas = dados ? Math.max(1, Math.ceil(dados.total / POR_PAGINA)) : 1;

  return (
    <section className="pagina">
      <header className="pagina-topo">
        <h1>Tutores e pets</h1>
        {podeEscrever && (
          <button className="primario" onClick={() => setNovo(true)}>
            <Plus size={18} /> Novo tutor
          </button>
        )}
      </header>
      <div className="busca">
        <Search size={16} aria-hidden />
        <input
          aria-label="Buscar"
          placeholder="Buscar por tutor, pet ou telefone"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setPagina(1);
          }}
        />
      </div>
      <div className="acoes" aria-label="Visualização de tutores e pets">
        <button
          className={visao === 'tabela' ? 'primario' : 'secundario'}
          aria-pressed={visao === 'tabela'}
          onClick={() => setVisao('tabela')}
        >
          Tabela de tutores
        </button>
        <button
          className={visao === 'pets' ? 'primario' : 'secundario'}
          aria-pressed={visao === 'pets'}
          onClick={() => setVisao('pets')}
        >
          Grade de pets
        </button>
      </div>
      {visao === 'pets' && (
        <GradePets
          busca={busca}
          aoAbrirPet={(p) => (aoAbrirPet ? aoAbrirPet(p) : setAberto(p.tutorId ?? null))}
        />
      )}
      {visao === 'tabela' && (
        <>
          <Erro erro={erro} />
          {dados === null && !erro && <PetLoading texto="Carregando tutores e pets…" skeleton />}
          {dados?.total === 0 && (
            <Vazio
              icone={<Users size={32} />}
              titulo={busca ? 'Nada encontrado' : 'Nenhum tutor cadastrado'}
              texto={busca ? 'Tente outro nome ou telefone.' : 'Cadastre o primeiro tutor e os pets dele.'}
              acao={
                !busca && podeEscrever ? (
                  <button className="primario" onClick={() => setNovo(true)}>
                    Cadastrar tutor
                  </button>
                ) : undefined
              }
            />
          )}
          {!!dados?.itens.length && (
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Tutor</th>
                    <th>Telefone</th>
                    <th>Pets</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.itens.map((t) => (
                    <tr key={t.id} onClick={() => setAberto(t.id)} className="clicavel">
                      <td>
                        <button className="link" onClick={() => setAberto(t.id)}>
                          {t.nome}
                        </button>
                      </td>
                      <td>{formatarTelefone(t.telefone)}</td>
                      <td>{t.pets ?? <span className="meta">Nenhum</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {paginas > 1 && (
            <div className="paginacao">
              <button className="secundario" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
                Anterior
              </button>
              <span>
                Página {pagina} de {paginas} · {dados?.total} tutores
              </span>
              <button
                className="secundario"
                disabled={pagina >= paginas}
                onClick={() => setPagina(pagina + 1)}
              >
                Próxima
              </button>
            </div>
          )}
        </>
      )}
      <Dialogo titulo="Novo tutor" aberto={novo} aoFechar={() => setNovo(false)}>
        <NovoTutor
          aoSalvar={(id) => {
            setNovo(false);
            void carregar();
            setAberto(id);
          }}
        />
      </Dialogo>
      <Dialogo titulo="Ficha do tutor" aberto={aberto !== null} aoFechar={() => setAberto(null)}>
        {aberto !== null && (
          <FichaTutor
            id={aberto}
            podeEscrever={podeEscrever}
            podeReembolsar={podeReembolsar}
            aoMudar={carregar}
            aoArquivar={() => {
              setAberto(null);
              void carregar();
            }}
          />
        )}
      </Dialogo>
    </section>
  );
}

function NovoTutor({
  aoSalvar,
  inicial
}: {
  aoSalvar: (id: number) => void;
  inicial?: Omit<TutorDetalhe, 'pets'>;
}) {
  const [f, setF] = useState({
    nome: inicial?.nome ?? '',
    telefone: inicial?.telefone ?? '',
    email: inicial?.email ?? '',
    cpf: inicial?.cpf ?? '',
    observacoes: inicial?.observacoes ?? '',
    consentimentoWhatsapp: !!inicial?.consentimentoWhatsappEm
  });
  const envio = useEnvio((commandId) =>
    api<{ id: number }>('POST', inicial ? '/api/tutores/' + inicial.id + '/editar' : '/api/tutores', {
      commandId,
      ...f
    })
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await envio.enviar();
        if (r) aoSalvar(r.id);
      }}
    >
      <Campo rotulo="Nome">
        <input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} autoFocus />
      </Campo>
      <Campo rotulo="WhatsApp / telefone" dica="Com DDD">
        <input
          required
          inputMode="tel"
          value={f.telefone}
          onChange={(e) => setF({ ...f, telefone: e.target.value })}
        />
      </Campo>
      <Campo rotulo="CPF (opcional)">
        <input
          inputMode="numeric"
          maxLength={20}
          value={f.cpf}
          onChange={(e) => setF({ ...f, cpf: e.target.value })}
        />
      </Campo>
      <Campo rotulo="E-mail (opcional)">
        <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </Campo>
      <Campo rotulo="Observações">
        <input value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} />
      </Campo>
      <label className="check">
        <input
          type="checkbox"
          checked={f.consentimentoWhatsapp}
          onChange={(e) => setF({ ...f, consentimentoWhatsapp: e.target.checked })}
        />
        Tutor aceita receber avisos pelo WhatsApp
      </label>
      <Erro erro={envio.erro} />
      <div className="rodape-form">
        <button className="primario" disabled={envio.enviando}>
          {envio.enviando ? 'Salvando…' : 'Salvar tutor'}
        </button>
      </div>
    </form>
  );
}

export function FichaTutor({
  id,
  podeEscrever,
  podeReembolsar,
  aoMudar,
  aoArquivar
}: {
  id: number;
  podeEscrever: boolean;
  podeReembolsar: boolean;
  aoMudar: () => void;
  aoArquivar: () => void;
}) {
  const [t, setT] = useState<(Omit<TutorDetalhe, 'pets'> & { pets: Pet[] }) | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [novoPet, setNovoPet] = useState(false);
  const [editarTutor, setEditarTutor] = useState(false);
  const [editarPet, setEditarPet] = useState<number | null>(null);
  const carregar = useCallback(
    () => api<Omit<TutorDetalhe, 'pets'> & { pets: Pet[] }>('GET', `/api/tutores/${id}`).then(setT, setErro),
    [id]
  );
  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (erro) return <Erro erro={erro} />;
  if (!t) return <PetLoading texto="Carregando ficha do tutor…" />;
  return (
    <div className="ficha">
      <h3>{t.nome}</h3>
      {podeEscrever && (
        <div className="acoes">
          <button type="button" className="secundario" onClick={() => setEditarTutor(!editarTutor)}>
            Editar tutor
          </button>
          <Arquivar
            caminho={'/api/tutores/' + id + '/arquivar'}
            nome={t.nome + ' e seus pets'}
            aoSalvar={aoArquivar}
          />
        </div>
      )}
      {editarTutor && (
        <NovoTutor
          inicial={t}
          aoSalvar={() => {
            setEditarTutor(false);
            void carregar();
            aoMudar();
          }}
        />
      )}
      <p className="meta">
        {formatarTelefone(t.telefone)}
        {t.email && ` · ${t.email}`}
        {t.consentimentoWhatsappEm ? ' · aceita WhatsApp' : ' · sem consentimento de WhatsApp'}
      </p>
      {t.observacoes && <p>{t.observacoes}</p>}
      <div className="subtitulo">
        <h4>Pets</h4>
        {podeEscrever && !novoPet && (
          <button className="secundario" onClick={() => setNovoPet(true)}>
            <Plus size={16} /> Adicionar pet
          </button>
        )}
      </div>
      {novoPet && (
        <NovoPet
          tutorId={id}
          aoCancelar={() => setNovoPet(false)}
          aoSalvar={() => {
            setNovoPet(false);
            void carregar();
            aoMudar();
          }}
        />
      )}
      {t.pets.length === 0 && !novoPet && <p className="meta">Nenhum pet cadastrado ainda.</p>}
      <ul className="lista-pets">
        {t.pets.map((p) => (
          <PetCard as="li" key={p.id}>
            <div className="pet-ficha-cabecalho">
              <PetAvatar
                nome={p.nome}
                especie={p.especie}
                foto={p.temFoto ? '/api/fotos/pet/' + p.id : undefined}
              />
              <div>
                <strong>{p.nome}</strong>
                <div className="meta">
                  {ESPECIE[p.especie]} · {p.raca ?? 'SRD'} · {ROTULO_PORTE[p.porte]}
                  {p.pesoGramas ? ` · ${(p.pesoGramas / 1000).toLocaleString('pt-BR')} kg` : ''}
                </div>
                {p.nascimento && (
                  <div className="meta">
                    Nascimento: {new Date(p.nascimento + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </div>
                )}
                {p.observacoes && <div className="meta">{p.observacoes}</div>}
              </div>
            </div>
            {podeEscrever && (
              <>
                <FotoCadastro
                  tipo="pet"
                  id={p.id}
                  temFoto={!!p.temFoto}
                  aoSalvar={() => {
                    void carregar();
                    aoMudar();
                  }}
                />
                <Historico petId={p.id} />
                <Pacotes petId={p.id} podeReembolsar={podeReembolsar} />
                <div className="acoes">
                  <button className="link" onClick={() => setEditarPet(editarPet === p.id ? null : p.id)}>
                    Editar pet
                  </button>
                  <Arquivar
                    caminho={'/api/pets/' + p.id + '/arquivar'}
                    nome={p.nome}
                    aoSalvar={() => {
                      void carregar();
                      aoMudar();
                    }}
                  />
                </div>
                {editarPet === p.id && (
                  <NovoPet
                    inicial={p}
                    tutorId={id}
                    aoCancelar={() => setEditarPet(null)}
                    aoSalvar={() => {
                      setEditarPet(null);
                      void carregar();
                      aoMudar();
                    }}
                  />
                )}
              </>
            )}
            {(p.alergias || p.temperamento) && (
              <SeloAlerta>
                {[p.alergias && `Alergias: ${p.alergias}`, p.temperamento].filter(Boolean).join(' · ')}
              </SeloAlerta>
            )}
          </PetCard>
        ))}
      </ul>
    </div>
  );
}

function NovoPet({
  tutorId,
  aoSalvar,
  aoCancelar,
  inicial
}: {
  tutorId: number;
  aoSalvar: () => void;
  aoCancelar: () => void;
  inicial?: Pet;
}) {
  const [f, setF] = useState({
    nome: inicial?.nome ?? '',
    especie: inicial?.especie ?? 'cao',
    raca: inicial?.raca ?? '',
    porte: inicial?.porte ?? 'M',
    peso: inicial?.pesoGramas ? String(inicial.pesoGramas / 1000) : '',
    temperamento: inicial?.temperamento ?? '',
    alergias: inicial?.alergias ?? '',
    nascimento: inicial?.nascimento ?? '',
    observacoes: inicial?.observacoes ?? ''
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });
  const envio = useEnvio((commandId) => {
    const kg = Number(f.peso.replace(',', '.'));
    return api('POST', inicial ? '/api/pets/' + inicial.id + '/editar' : '/api/pets', {
      commandId,
      tutorId,
      nome: f.nome,
      especie: f.especie,
      raca: f.raca,
      porte: f.porte,
      pesoGramas: f.peso && kg > 0 ? Math.round(kg * 1000) : null,
      temperamento: f.temperamento,
      alergias: f.alergias,
      nascimento: f.nascimento || null,
      observacoes: f.observacoes
    });
  });
  return (
    <form
      className="sub-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await envio.enviar()) aoSalvar();
      }}
    >
      <div className="grade-2">
        <Campo rotulo="Nome do pet">
          <input required value={f.nome} onChange={set('nome')} autoFocus />
        </Campo>
        <Campo rotulo="Espécie">
          <select value={f.especie} onChange={set('especie')}>
            <option value="cao">Cão</option>
            <option value="gato">Gato</option>
            <option value="outro">Outro</option>
          </select>
        </Campo>
        <Campo rotulo="Raça">
          <input value={f.raca} onChange={set('raca')} placeholder="SRD" />
        </Campo>
        <Campo rotulo="Porte" help="porte">
          <select value={f.porte} onChange={set('porte')}>
            {PORTES.map((p) => (
              <option key={p} value={p}>
                {ROTULO_PORTE[p]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Peso (kg)">
          <input inputMode="decimal" value={f.peso} onChange={set('peso')} />
        </Campo>
        <Campo rotulo="Temperamento" help="temperamento">
          <input
            value={f.temperamento}
            onChange={set('temperamento')}
            placeholder="Ex.: medroso com secador"
          />
        </Campo>
      </div>
      <Campo rotulo="Nascimento">
        <input type="date" value={f.nascimento} onChange={set('nascimento')} />
      </Campo>
      <Campo rotulo="Observações">
        <input value={f.observacoes} onChange={set('observacoes')} />
      </Campo>
      <Campo rotulo="Alergias" help="alergias">
        <input value={f.alergias} onChange={set('alergias')} />
      </Campo>
      <Erro erro={envio.erro} />
      <div className="rodape-form">
        <button type="button" className="link" onClick={aoCancelar}>
          Cancelar
        </button>
        <button className="primario" disabled={envio.enviando}>
          {envio.enviando ? 'Salvando…' : 'Salvar pet'}
        </button>
      </div>
    </form>
  );
}

function Historico({ petId }: { petId: number }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div>
      <button type="button" className="link" onClick={() => setAberto(!aberto)}>
        {aberto ? 'Ocultar histórico' : 'Ver histórico'}
      </button>
      {aberto && <HistoricoLista petId={petId} />}
    </div>
  );
}
export function HistoricoLista({
  petId,
  modo = 'historico'
}: {
  petId: number;
  modo?: 'historico' | 'fotos' | 'documentos';
}) {
  const lista = useDados<
    {
      id: number;
      inicio: string;
      servico: string;
      categorias?: string | null;
      status: StatusAgendamento;
      precoCentavos: number;
      fotos: { id: string; tipo: 'antes' | 'depois'; em: string }[];
    }[]
  >('/api/pets/' + petId + '/historico', []);
  return (
    <>
      <Erro erro={lista.erro} />
      <Paginador lista={lista} />
      {modo === 'fotos' &&
        !lista.carregando &&
        lista.dados.length > 0 &&
        !lista.dados.some((a) => a.fotos.length) && (
          <p className="meta">Nenhuma foto nesta página do histórico.</p>
        )}
      <ul className="perfil-timeline">
        {lista.dados.length === 0 && !lista.carregando ? (
          <li>Sem atendimentos</li>
        ) : (
          lista.dados
            .filter((a) => modo !== 'fotos' || a.fotos.length > 0)
            .map((a) => (
              <li key={a.id}>
                <EtapaIcone status={a.status} /> {new Date(a.inicio).toLocaleString('pt-BR')} ·{' '}
                <ChipServico categorias={a.categorias}>{a.servico}</ChipServico> · {ROTULO_STATUS[a.status]}
                {modo !== 'fotos' && (
                  <p className="meta">Valor do serviço: {formatarCentavos(a.precoCentavos)}</p>
                )}
                {modo === 'documentos' && (
                  <a className="botao secundario" href={'/api/relatorios/ordem/' + a.id + '.pdf'} download>
                    Ordem de serviço PDF
                  </a>
                )}
                {modo !== 'documentos' && a.fotos.length > 0 && (
                  <div className="pet-historico-fotos" aria-label="Galeria do atendimento">
                    {(['antes', 'depois'] as const).map((tipo) => (
                      <div key={tipo}>
                        <h4>{tipo === 'antes' ? 'Antes' : 'Depois'}</h4>
                        <div className="anexos-pet">
                          {a.fotos
                            .filter((f) => f.tipo === tipo)
                            .map((f) => {
                              const url = '/api/agenda/' + a.id + '/anexos/' + f.id;
                              return (
                                <figure key={f.id}>
                                  <a href={url} target="_blank" rel="noreferrer">
                                    <img
                                      src={url}
                                      loading="lazy"
                                      alt={
                                        tipo === 'antes'
                                          ? 'Foto antes do atendimento'
                                          : 'Foto depois do atendimento'
                                      }
                                    />
                                  </a>
                                  <figcaption>{new Date(f.em).toLocaleString('pt-BR')}</figcaption>
                                </figure>
                              );
                            })}
                          {!a.fotos.some((f) => f.tipo === tipo) && <p className="meta">Sem fotos</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            ))
        )}
      </ul>
    </>
  );
}

function Arquivar({ caminho, nome, aoSalvar }: { caminho: string; nome: string; aoSalvar: () => void }) {
  const [confirmar, setConfirmar] = useState(false);
  const envio = useEnvio((commandId) => api('POST', caminho, { commandId }));
  return (
    <div>
      <button type="button" className="link" onClick={() => setConfirmar(!confirmar)}>
        Arquivar
      </button>
      {confirmar && (
        <div className="alerta">
          <p>Arquivar {nome}? Os registros históricos serão preservados.</p>
          <button
            type="button"
            className="perigo"
            disabled={envio.enviando}
            onClick={async () => {
              if (await envio.enviar()) aoSalvar();
            }}
          >
            Confirmar arquivamento
          </button>
          <button type="button" className="link" onClick={() => setConfirmar(false)}>
            Cancelar
          </button>
          <Erro erro={envio.erro} />
        </div>
      )}
    </div>
  );
}

function GradePets({ busca, aoAbrirPet }: { busca: string; aoAbrirPet: (p: PetReferencia) => void }) {
  const [consulta, setConsulta] = useState(busca);
  useEffect(() => {
    const t = setTimeout(() => setConsulta(busca), 200);
    return () => clearTimeout(t);
  }, [busca]);
  const lista = useDados<PetReferencia[]>('/api/pets?porPagina=24&busca=' + encodeURIComponent(consulta), []);
  return (
    <section aria-label="Grade de pets">
      <Erro erro={lista.erro} />
      {lista.carregando && <PetLoading texto="Carregando pets…" />}
      {!lista.carregando && !lista.dados.length && <p className="meta">Nenhum pet encontrado.</p>}
      <div className="grade-pets">
        {lista.dados.map((p) => (
          <PetCard key={p.id} className="grade-pet">
            <button type="button" className="grade-pet-abrir" onClick={() => aoAbrirPet(p)}>
              <PetAvatar
                nome={p.nome}
                especie={p.especie}
                foto={p.temFoto ? '/api/fotos/pet/' + p.id : undefined}
              />
              <strong>{p.nome}</strong>
              <span>
                {p.raca || 'Raça não informada'} · {p.porte ? ROTULO_PORTE[p.porte] : ''}
              </span>
              <small>Tutor: {p.tutor}</small>
            </button>
            {(p.alergias || p.temperamento) && (
              <SeloAlerta>{[p.alergias, p.temperamento].filter(Boolean).join(' · ')}</SeloAlerta>
            )}
          </PetCard>
        ))}
      </div>
      <Paginador lista={lista} />
    </section>
  );
}
