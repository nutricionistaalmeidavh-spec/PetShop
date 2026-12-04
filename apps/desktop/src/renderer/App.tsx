import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Bone,
  Wallet,
  LayoutDashboard,
  CalendarDays,
  LogOut,
  Scissors,
  Settings,
  Dog,
  House,
  Plus,
  MoreHorizontal
} from 'lucide-react';
import { ROTULO_PERFIL, type Perfil, type Permissao } from '@petshop/domain';
import { PerfilPet } from './PerfilPet.tsx';
import type { PetReferencia } from './perfilPet.ts';
import { BuscaGlobal } from './BuscaGlobal.tsx';
import type { DestinoBusca, ResultadoBusca } from './navegacao.ts';
import { TaxiPetIcone } from './PetVisual.tsx';
import { api, ErroApi } from './api.ts';
import { Parear } from './pages/Parear.tsx';
import { Erro } from './ui.tsx';
import { GuiaPet, FeedbackPet } from './GuiaPet.tsx';
import { Mascote, PetLoading } from './Mascote.tsx';
import { habilitado, lerFila, sincronizar, descartar, type Escopo } from './fila.ts';
import { AtivarComercial } from './pages/AtivarComercial.tsx';
import { Login, PrimeiroAcesso } from './pages/Acesso.tsx';
import { Agenda } from './pages/Agenda.tsx';
import { Tutores } from './pages/Tutores.tsx';
import { Servicos } from './pages/Servicos.tsx';
import { Sistema } from './pages/Sistema.tsx';
import { Comercial } from './pages/Comercial.tsx';
import { Gestao, Transporte } from './pages/Gestao.tsx';

interface Estado {
  precisaSetup: boolean;
  licencaComercial?: {
    obrigatoria: boolean;
    ativa: boolean;
    revogada?: boolean;
    email: string | null;
    expiraEm: string | null;
  };
  identidade?: { empresaId: string; unidadeId: string };
  modoLan?: boolean;
  loja: string | null;
  usuario: { id: number; globalId: string; nome: string; perfil: Perfil; permissoes: Permissao[] } | null;
}
type Pagina =
  | 'hoje'
  | 'agenda'
  | 'tutores'
  | 'servicos'
  | 'sistema'
  | 'pdv'
  | 'estoque'
  | 'financeiro'
  | 'gestao'
  | 'transporte';

export function App() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [menuMobile, setMenuMobile] = useState(false);
  const [pagina, setPagina] = useState<Pagina>('hoje');
  const [pdvVisitado, setPdvVisitado] = useState(false);
  const [pdvPendente, setPdvPendente] = useState(false);
  useEffect(() => {
    if (pagina === 'pdv') setPdvVisitado(true);
  }, [pagina]);
  const [destino, setDestino] = useState<DestinoBusca | null>(null);
  const [checkinTick, setCheckinTick] = useState(0);
  const [filaTick, setFilaTick] = useState(0);
  const [perfilPet, setPerfilPet] = useState<PetReferencia | null>(null);
  const [agendaTick, setAgendaTick] = useState(0);
  const empresaId = estado?.identidade?.empresaId;
  const unidadeId = estado?.identidade?.unidadeId;
  const usuarioId = estado?.usuario?.id;
  const usuarioGlobalId = estado?.usuario?.globalId;
  const comercial = Boolean(estado?.licencaComercial);
  const acessoLicenciado = !comercial || estado?.licencaComercial?.ativa === true;
  const escopo = useMemo<Escopo | null>(
    () =>
      acessoLicenciado && empresaId && unidadeId && usuarioId !== undefined && usuarioGlobalId
        ? { empresaId, unidadeId, usuarioId, usuarioGlobalId }
        : null,
    [acessoLicenciado, empresaId, unidadeId, usuarioId, usuarioGlobalId]
  );
  const chave = escopo ? escopo.empresaId + ':' + escopo.unidadeId + ':' + escopo.usuarioGlobalId : '';
  useEffect(() => {
    if (!escopo || !habilitado()) return;
    const s = escopo;
    const atualizar = () => setFilaTick((n) => n + 1);
    const sync = () => void sincronizar(s);
    window.addEventListener('petshop-fila', atualizar);
    window.addEventListener('online', sync);
    const timer = setInterval(sync, 5000);
    sync();
    return () => {
      clearInterval(timer);
      window.removeEventListener('petshop-fila', atualizar);
      window.removeEventListener('online', sync);
    };
  }, [escopo]);

  const carregar = useCallback(
    () =>
      api<Estado>('GET', '/api/estado').then((v) => {
        setErro(null);
        setEstado(v);
      }, setErro),
    []
  );
  useEffect(() => {
    void carregar();
    if (location.protocol === 'https:') {
      const timer = setInterval(() => void carregar(), 15000);
      return () => clearInterval(timer);
    }
  }, [carregar]);

  useEffect(() => {
    if (!comercial || location.protocol === 'https:') return;
    let encerrado = false;
    const timer = setInterval(() => {
      void api<Estado>('GET', '/api/estado').then(
        (v) => {
          if (encerrado) return;
          setEstado((anterior) => {
            if (!anterior?.licencaComercial || !v.licencaComercial) return anterior;
            if (
              anterior.licencaComercial.ativa === v.licencaComercial.ativa &&
              anterior.licencaComercial.revogada === v.licencaComercial.revogada
            )
              return anterior;
            return { ...anterior, licencaComercial: v.licencaComercial };
          });
        },
        () => {
          // A falha na consulta local não modifica o estado de licença já exibido.
        }
      );
    }, 15000);
    return () => {
      encerrado = true;
      clearInterval(timer);
    };
  }, [comercial]);

  if (erro instanceof ErroApi && erro.status === 403 && location.protocol === 'https:')
    return <Parear aoConcluir={carregar} />;
  if (erro && !(erro instanceof ErroApi && erro.status === 0 && estado?.usuario && habilitado()))
    return (
      <div className="tela-acesso">
        <Erro erro={erro} />
      </div>
    );
  if (!estado)
    return (
      <div className="tela-acesso">
        <PetLoading texto="Preparando o seu PetShop ArtiSys…" />
      </div>
    );
  if (estado.licencaComercial && !estado.licencaComercial.ativa)
    return (
      <AtivarComercial
        modoLan={!!estado.modoLan}
        revogada={estado.licencaComercial.revogada}
        aoConcluir={carregar}
      />
    );
  if (estado.precisaSetup) return <PrimeiroAcesso aoConcluir={carregar} />;
  if (!estado.usuario) return <Login loja={estado.loja} aoEntrar={carregar} />;

  const usuario = estado.usuario;
  const pode = (p: Permissao) => usuario.permissoes.includes(p);
  const menu: { id: Pagina; rotulo: string; icone: React.ReactNode; visivel: boolean }[] = [
    { id: 'hoje', rotulo: 'Hoje', icone: <House size={20} />, visivel: pode('agenda.ler') },
    {
      id: 'gestao',
      rotulo: 'Visão geral',
      icone: <LayoutDashboard size={20} />,
      visivel: pode('gestao.ler')
    },
    { id: 'transporte', rotulo: 'Táxi dog', icone: <TaxiPetIcone />, visivel: pode('erp.vender') },
    { id: 'pdv', rotulo: 'PDV', icone: <ShoppingBag size={20} />, visivel: pode('erp.vender') },
    { id: 'estoque', rotulo: 'Estoque', icone: <Bone size={20} />, visivel: pode('erp.gerenciar') },
    { id: 'financeiro', rotulo: 'Financeiro', icone: <Wallet size={20} />, visivel: pode('erp.vender') },
    { id: 'agenda', rotulo: 'Agenda', icone: <CalendarDays size={20} />, visivel: pode('agenda.ler') },
    { id: 'tutores', rotulo: 'Tutores', icone: <Dog size={20} />, visivel: pode('tutores.ler') },
    { id: 'servicos', rotulo: 'Serviços', icone: <Scissors size={20} />, visivel: pode('agenda.ler') },
    { id: 'sistema', rotulo: 'Equipe', icone: <Settings size={20} />, visivel: pode('usuarios.gerenciar') }
  ];

  const fila = escopo && habilitado() ? lerFila(escopo) : [];
  void filaTick;
  const atual =
    menu.find((m) => m.id === pagina && m.visivel)?.id ?? menu.find((m) => m.visivel)?.id ?? 'hoje';
  const grupos: { rotulo: string; ids: Pagina[] }[] = [
    { rotulo: 'Hoje', ids: ['hoje', 'agenda'] },
    { rotulo: 'Vender', ids: ['pdv'] },
    { rotulo: 'Pets', ids: ['tutores'] },
    { rotulo: 'Gestão', ids: ['gestao', 'estoque', 'financeiro', 'transporte', 'servicos', 'sistema'] }
  ];
  const visiveis = menu.filter((m) => m.visivel);
  const grupoAtual = grupos.find((g) => g.ids.includes(atual));
  function ir(p: Pagina) {
    setMenuMobile(false);
    setDestino(null);
    setPagina(p);
  }
  function escolher(r: ResultadoBusca) {
    const nonce = Date.now();
    if (r.tipo === 'pet' && pode('tutores.ler')) {
      setPerfilPet({
        id: Number(r.id),
        tutorId: r.tutorId,
        nome: r.nome,
        tutor: r.tutor ?? '',
        especie: r.especie,
        raca: r.raca,
        temFoto: !!r.temFoto
      });
      return;
    }
    if (r.tipo === 'tutor') {
      if (atual === 'pdv' && pode('erp.vender') && r.tipo === 'tutor') {
        setDestino({ resultado: r, nonce });
        return;
      }
      if (pode('tutores.ler')) {
        setDestino({ resultado: r, nonce });
        setPagina('tutores');
      }
    } else if (r.tipo === 'agendamento' && pode('agenda.ler')) {
      setDestino({ resultado: r, nonce });
      setPagina('agenda');
    } else if (r.tipo === 'produto' && pode('erp.vender')) {
      setDestino({ resultado: r, nonce, modo: atual === 'pdv' ? 'adicionar' : 'consultar' });
      setPagina(atual === 'pdv' || !pode('erp.gerenciar') ? 'pdv' : 'estoque');
    } else if (r.tipo === 'venda' && pode('erp.vender')) {
      setDestino({ resultado: r, nonce });
      setPagina('pdv');
    }
  }
  return (
    <div className="app app-balcao">
      <nav className="menu" aria-label="Menu principal">
        <div className="marca">
          <Mascote compacto />
          <span>
            {estado.loja}
            <small className="pet-marca-sub">Gestão pet • ArtiSys</small>
          </span>
        </div>
        <div className="balcao-areas" aria-label="Áreas principais">
          {grupos.map((g) => {
            const primeira =
              visiveis.find((m) => g.ids[0] === m.id) ?? visiveis.find((m) => g.ids.includes(m.id));
            return (
              primeira && (
                <button
                  type="button"
                  key={g.rotulo}
                  className={grupoAtual === g ? 'ativo' : ''}
                  aria-pressed={grupoAtual === g}
                  onClick={() => ir(primeira.id)}
                >
                  {primeira.icone}
                  <span>{g.rotulo}</span>
                </button>
              )
            );
          })}
        </div>
        <BuscaGlobal key={chave || String(usuario.id)} aoEscolher={escolher} />
        {pode('agenda.escrever') && (
          <button
            type="button"
            className="primario balcao-checkin"
            onClick={() => {
              ir('hoje');
              setCheckinTick((n) => n + 1);
            }}
          >
            <Plus size={17} /> Check-in
          </button>
        )}
        <div className="usuario">
          <div>
            <strong>{estado.usuario.nome}</strong>
            <small>{ROTULO_PERFIL[estado.usuario.perfil]}</small>
          </div>
          <button
            className="icone"
            aria-label="Sair"
            title="Sair"
            onClick={async () => {
              if (pdvPendente && !window.confirm('Há uma venda em andamento. Sair e descartar o rascunho?'))
                return;
              await api('POST', '/api/logout');
              setPdvVisitado(false);
              setPdvPendente(false);
              ir('hoje');
              setPerfilPet(null);
              setCheckinTick(0);
              void carregar();
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
        <div className="balcao-destinos" aria-label="Acesso direto aos módulos">
          {grupos.map((g) => (
            <div key={g.rotulo} className="balcao-grupo">
              {visiveis
                .filter((m) => g.ids.includes(m.id) && m.id !== 'hoje')
                .map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    className={atual === m.id ? 'ativo' : ''}
                    aria-current={atual === m.id ? 'page' : undefined}
                    onClick={() => ir(m.id)}
                  >
                    {m.icone}
                    <span>{m.rotulo}</span>
                  </button>
                ))}
            </div>
          ))}
        </div>
      </nav>
      <main className="conteudo">
        <div className="acoes">
          <GuiaPet key={chave || String(usuario.id)} chave={chave || String(usuario.id)} />
          {erro instanceof ErroApi && erro.status === 0 && (
            <span role="status">Sem conexão com a loja — ações financeiras indisponíveis</span>
          )}
        </div>
        {fila.length > 0 && (
          <section className="cartao" aria-label="Fila de sincronização">
            <h2>Ações aguardando sincronização ({fila.length})</h2>
            <p>As ações só são confirmadas após resposta do servidor. Conflitos exigem revisão da agenda.</p>
            {fila.map((c) => (
              <p key={c.commandId}>
                Atendimento #{c.id}: {c.para} — {c.estado}
                {c.mensagem ? ' · ' + c.mensagem : ''}{' '}
                {c.estado === 'conflito' && (
                  <button className="link" onClick={() => escopo && descartar(escopo, c.commandId)}>
                    Descartar conflito
                  </button>
                )}
              </p>
            ))}
          </section>
        )}
        <FeedbackPet key={chave || String(usuario.id)} />
        {atual === 'gestao' && pode('gestao.ler') && (
          <Gestao
            aoFinanceiro={pode('erp.vender') ? () => ir('financeiro') : undefined}
            aoEstoque={pode('erp.gerenciar') ? () => ir('estoque') : undefined}
          />
        )}
        {atual === 'transporte' && pode('erp.vender') && <Transporte />}
        {pode('erp.vender') && (atual === 'pdv' || pdvVisitado) && (
          <div hidden={atual !== 'pdv'}>
            <Comercial
              key={'pdv:' + chave}
              pagina="pdv"
              admin={pode('erp.gerenciar')}
              destino={atual === 'pdv' ? destino : null}
              aoAbrirPet={setPerfilPet}
              ativo={atual === 'pdv'}
              aoPendente={setPdvPendente}
            />
          </div>
        )}
        {(['estoque', 'financeiro'] as string[]).includes(atual) && pode('erp.vender') && (
          <Comercial
            key={atual}
            pagina={atual as 'pdv' | 'estoque' | 'financeiro'}
            admin={pode('erp.gerenciar')}
            destino={destino}
            aoAbrirPet={setPerfilPet}
          />
        )}
        {(atual === 'agenda' || atual === 'hoje') && pode('agenda.ler') && (
          <Agenda
            key={atual + ':' + (destino?.resultado.tipo === 'agendamento' ? destino.nonce : 0)}
            central={atual === 'hoje'}
            modoBanhista={usuario.perfil === 'banhista'}
            aoAbrirPet={setPerfilPet}
            agendaTick={agendaTick}
            destino={atual === 'agenda' ? destino : null}
            checkinTick={atual === 'hoje' ? checkinTick : 0}
            usuarioNome={usuario.nome}
            podeLembretes={pode('tutores.ler')}
            aoAbrirTutor={(id) => escolher({ tipo: 'tutor', id: String(id), nome: '' })}
            aoAbrirAgenda={() => ir('agenda')}
            podeAgendar={pode('agenda.escrever')}
            escopo={escopo}
            podeReembolsar={pode('erp.gerenciar')}
          />
        )}
        {atual === 'tutores' && (
          <Tutores
            key={destino?.nonce ?? 0}
            tutorInicial={
              destino?.resultado.tipo === 'pet'
                ? destino.resultado.tutorId
                : destino?.resultado.tipo === 'tutor'
                  ? Number(destino.resultado.id)
                  : undefined
            }
            aoAbrirPet={setPerfilPet}
            podeEscrever={pode('tutores.escrever')}
            podeReembolsar={pode('erp.gerenciar')}
          />
        )}
        {atual === 'servicos' && <Servicos podeGerenciar={pode('servicos.gerenciar')} />}
        {atual === 'sistema' && pode('usuarios.gerenciar') && (
          <Sistema modoLan={estado.modoLan} licencaComercial={estado.licencaComercial} />
        )}
      </main>
      <nav className="balcao-mobile" aria-label="Navegação inferior">
        {menuMobile && (
          <div className="balcao-mobile-mais" id="balcao-mobile-mais">
            {visiveis
              .filter((m) => !['hoje', 'agenda', 'pdv', 'tutores'].includes(m.id))
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-current={atual === m.id ? 'page' : undefined}
                  onClick={() => ir(m.id)}
                >
                  {m.icone}
                  <span>{m.rotulo}</span>
                </button>
              ))}
          </div>
        )}
        <div className="balcao-mobile-barra">
          {['hoje', 'agenda', 'pdv', 'tutores']
            .map((id) => visiveis.find((m) => m.id === id))
            .filter((m) => m !== undefined)
            .map((m) => (
              <button
                key={m.id}
                type="button"
                className={atual === m.id ? 'ativo' : ''}
                aria-current={atual === m.id ? 'page' : undefined}
                onClick={() => ir(m.id)}
              >
                {m.icone}
                <span>{m.rotulo}</span>
              </button>
            ))}
          {visiveis.some((m) => !['hoje', 'agenda', 'pdv', 'tutores'].includes(m.id)) && (
            <button
              type="button"
              aria-expanded={menuMobile}
              onClick={() => setMenuMobile((v) => !v)}
              className={!['hoje', 'agenda', 'pdv', 'tutores'].includes(atual) ? 'ativo' : ''}
            >
              <MoreHorizontal size={20} />
              <span>Mais</span>
            </button>
          )}
        </div>
      </nav>
      {perfilPet && (
        <PerfilPet
          key={perfilPet.id}
          pet={perfilPet}
          aoFechar={() => setPerfilPet(null)}
          podeTutor={pode('tutores.ler')}
          podeHistorico={pode('agenda.escrever')}
          podeAgendar={pode('agenda.escrever')}
          podeVender={pode('erp.vender')}
          aoFicha={(id) => {
            setPerfilPet(null);
            setDestino({ resultado: { tipo: 'tutor', id: String(id), nome: '' }, nonce: Date.now() });
            setPagina('tutores');
          }}
          aoVenda={(id, nome) => {
            setPerfilPet(null);
            setDestino({ resultado: { tipo: 'tutor', id: String(id), nome }, nonce: Date.now() });
            setPagina('pdv');
          }}
          aoAgendar={() => setAgendaTick((n) => n + 1)}
        />
      )}
    </div>
  );
}
