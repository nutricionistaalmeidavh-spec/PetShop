import { useEffect, useState } from 'react';
import { CalendarPlus, MessageCircle, ShoppingBag } from 'lucide-react';
import { ROTULO_PORTE, type Porte } from '@petshop/domain';
import { api } from './api.ts';
import { Dialogo, Erro, PetAvatar, SeloAlerta } from './ui.tsx';
import { FichaTutor, HistoricoLista, formatarTelefone } from './pages/Tutores.tsx';
import { Vacinas } from './RecursosPet.tsx';
import { NovoAgendamento } from './pages/Agenda.tsx';
import { dataChave } from './calendario.ts';
import type { PetReferencia } from './perfilPet.ts';

type Detalhe = {
  id: number;
  nome: string;
  especie: string;
  raca: string | null;
  porte: Porte;
  temFoto?: boolean;
  pesoGramas?: number | null;
  nascimento?: string | null;
  observacoes?: string | null;
  alergias?: string | null;
  temperamento?: string | null;
};
type Tutor = {
  id: number;
  nome: string;
  telefone: string;
  consentimentoWhatsappEm: string | null;
  pets: Detalhe[];
};
type Aba = 'Resumo' | 'Histórico' | 'Fotos' | 'Documentos' | 'Vacinas' | 'Cadastro';

export function PerfilPet({
  pet,
  aoFechar,
  podeTutor,
  podeHistorico,
  podeAgendar,
  podeVender,
  aoFicha,
  aoVenda,
  aoAgendar
}: {
  pet: PetReferencia;
  aoFechar: () => void;
  podeTutor: boolean;
  podeHistorico: boolean;
  podeAgendar: boolean;
  podeVender: boolean;
  aoFicha: (id: number) => void;
  aoVenda: (id: number, nome: string) => void;
  aoAgendar: () => void;
}) {
  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [aba, setAba] = useState<Aba>('Resumo');
  const [agendar, setAgendar] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!podeTutor || !pet.tutorId) return;
    let ativo = true;
    void api<Tutor>('GET', '/api/tutores/' + pet.tutorId).then(
      (t) => {
        if (ativo) setTutor(t);
      },
      (e) => {
        if (ativo) setErro(e);
      }
    );
    return () => {
      ativo = false;
    };
  }, [pet.tutorId, podeTutor]);
  const detalhe = tutor?.pets.find((p) => p.id === pet.id);
  const p = { ...pet, ...detalhe };
  const tel = tutor?.telefone ?? pet.telefone ?? '';
  const digitos = tel.replace(/\D/g, '');
  const numero = /^\d{10,11}$/.test(digitos)
    ? '55' + digitos
    : /^55\d{10,11}$/.test(digitos)
      ? digitos
      : null;
  const tutorId = tutor?.id ?? pet.tutorId;
  const abas: Aba[] = podeHistorico
    ? ['Resumo', 'Histórico', 'Fotos', 'Documentos', 'Vacinas', 'Cadastro']
    : ['Resumo'];
  return (
    <Dialogo lateral aberto titulo="Perfil do pet" aoFechar={aoFechar}>
      <div className="perfil-pet">
        <div className="perfil-hero">
          <PetAvatar
            nome={p.nome}
            especie={p.especie}
            foto={p.temFoto ? '/api/fotos/pet/' + p.id : undefined}
          />
          <div>
            <p className="meta">Perfil individual</p>
            <h3>{p.nome}</h3>
            <p>
              {[
                p.raca || 'Raça não informada',
                p.porte ? ROTULO_PORTE[p.porte] : null,
                detalhe?.pesoGramas ? (detalhe.pesoGramas / 1000).toLocaleString('pt-BR') + ' kg' : null
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
        <div className="perfil-tutor">
          <strong>{tutor?.nome ?? pet.tutor}</strong>
          {tel && <span>{formatarTelefone(tel)}</span>}
        </div>
        {(p.alergias || p.temperamento) && (
          <SeloAlerta>
            {[p.alergias && 'Alergias: ' + p.alergias, p.temperamento].filter(Boolean).join(' · ')}
          </SeloAlerta>
        )}
        <Erro erro={erro} />
        {podeTutor && pet.tutorId && !tutor && !erro && <p role="status">Carregando cadastro completo…</p>}
        {tutor && !detalhe && <p className="meta">Pet arquivado ou indisponível no cadastro atual.</p>}
        <div className="acoes perfil-acoes">
          {podeAgendar && detalhe && (
            <button className="primario" onClick={() => setAgendar(!agendar)}>
              <CalendarPlus size={17} /> Agendar
            </button>
          )}
          {podeVender && tutorId && detalhe && (
            <button className="secundario" onClick={() => aoVenda(tutorId, tutor?.nome ?? pet.tutor)}>
              <ShoppingBag size={17} /> Vender
            </button>
          )}
          {tutor?.consentimentoWhatsappEm && numero && (
            <a
              className="botao secundario"
              href={
                'https://wa.me/' +
                numero +
                '?text=' +
                encodeURIComponent('Olá, ' + tutor.nome.split(' ')[0] + '! Tudo bem com ' + p.nome + '?')
              }
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={17} /> Mensagem
            </a>
          )}
          {podeTutor && tutorId && (
            <button className="secundario" onClick={() => aoFicha(tutorId)}>
              Abrir ficha completa
            </button>
          )}
        </div>
        {agendar && detalhe && (
          <section className="cartao">
            <h3>Novo agendamento</h3>
            <NovoAgendamento
              dia={dataChave(new Date())}
              petInicial={{
                id: detalhe.id,
                nome: detalhe.nome,
                porte: detalhe.porte,
                tutor: tutor?.nome ?? pet.tutor
              }}
              aoSalvar={() => {
                setAgendar(false);
                setTick((n) => n + 1);
                aoAgendar();
              }}
            />
          </section>
        )}
        <div className="acoes perfil-abas" aria-label="Seções do perfil">
          {abas.map((a) => (
            <button
              key={a}
              type="button"
              className={aba === a ? 'primario' : 'secundario'}
              aria-pressed={aba === a}
              onClick={() => setAba(a)}
            >
              {a}
            </button>
          ))}
        </div>
        {aba === 'Resumo' && (
          <section>
            <h3>Informações do pet</h3>
            <dl className="perfil-dados">
              <dt>Espécie</dt>
              <dd>
                {p.especie === 'cao' ? 'Cão' : p.especie === 'gato' ? 'Gato' : (p.especie ?? 'Não informada')}
              </dd>
              <dt>Nascimento</dt>
              <dd>
                {detalhe?.nascimento
                  ? new Date(detalhe.nascimento + 'T12:00:00').toLocaleDateString('pt-BR')
                  : 'Não informado'}
              </dd>
              <dt>Observações</dt>
              <dd>{detalhe?.observacoes || 'Sem observações cadastradas'}</dd>
            </dl>
            {!podeTutor && (
              <p className="meta">
                Resumo do atendimento atribuído. Dados completos do tutor e histórico são restritos ao perfil
                autorizado.
              </p>
            )}
            {podeHistorico && (
              <>
                <h3>Histórico de atendimentos</h3>
                <HistoricoLista key={tick} petId={p.id} />
              </>
            )}
          </section>
        )}
        {podeHistorico && aba === 'Histórico' && <HistoricoLista key={'h' + tick} petId={p.id} />}
        {podeHistorico && aba === 'Fotos' && <HistoricoLista key={'f' + tick} petId={p.id} modo="fotos" />}
        {podeHistorico && aba === 'Documentos' && (
          <>
            {detalhe && (
              <a className="botao primario" href={'/api/relatorios/pet/' + p.id + '.pdf'} download>
                Baixar ficha do pet em PDF
              </a>
            )}
            <HistoricoLista key={'d' + tick} petId={p.id} modo="documentos" />
          </>
        )}
        {aba === 'Vacinas' && <Vacinas petId={p.id} podeEditar={podeAgendar} />}
        {aba === 'Cadastro' && tutorId && (
          <FichaTutor
            id={tutorId}
            podeEscrever={podeAgendar}
            podeReembolsar={false}
            aoArquivar={aoFechar}
            aoMudar={() => {
              void api<Tutor>('GET', '/api/tutores/' + tutorId).then(setTutor, setErro);
              aoAgendar();
            }}
          />
        )}
      </div>
    </Dialogo>
  );
}
