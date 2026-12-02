import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Bone,
  Wallet,
  LayoutDashboard,
  CalendarDays,
  LogOut,
  PawPrint,
  Scissors,
  Settings,
  Dog
} from 'lucide-react';
import { ROTULO_PERFIL, type Perfil, type Permissao } from '@petshop/domain';
import { TaxiPetIcone } from './PetVisual.tsx';
import { api, ErroApi } from './api.ts';
import { Parear } from './pages/Parear.tsx';
import { Erro, Dialogo } from './ui.tsx';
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
  licencaComercial?: { obrigatoria: boolean; ativa: boolean; email: string | null; expiraEm: string | null };
  identidade?: { empresaId: string; unidadeId: string };
  modoLan?: boolean;
  loja: string | null;
  usuario: { id: number; globalId: string; nome: string; perfil: Perfil; permissoes: Permissao[] } | null;
}
type Pagina =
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
  const [pagina, setPagina] = useState<Pagina>('agenda');
  const [ajuda, setAjuda] = useState(false);
  const [filaTick, setFilaTick] = useState(0);
  const empresaId = estado?.identidade?.empresaId;
  const unidadeId = estado?.identidade?.unidadeId;
  const usuarioId = estado?.usuario?.id;
  const usuarioGlobalId = estado?.usuario?.globalId;
  const escopo = useMemo<Escopo | null>(
    () =>
      empresaId && unidadeId && usuarioId !== undefined && usuarioGlobalId
        ? { empresaId, unidadeId, usuarioId, usuarioGlobalId }
        : null,
    [empresaId, unidadeId, usuarioId, usuarioGlobalId]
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
        <p className="carregando">Abrindo…</p>
      </div>
    );
  if (estado.licencaComercial && !estado.licencaComercial.ativa)
    return <AtivarComercial modoLan={!!estado.modoLan} aoConcluir={carregar} />;
  if (estado.precisaSetup) return <PrimeiroAcesso aoConcluir={carregar} />;
  if (!estado.usuario) return <Login loja={estado.loja} aoEntrar={carregar} />;

  const usuario = estado.usuario;
  const pode = (p: Permissao) => usuario.permissoes.includes(p);
  const menu: { id: Pagina; rotulo: string; icone: React.ReactNode; visivel: boolean }[] = [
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
  const atual = menu.find((m) => m.id === pagina && m.visivel)?.id ?? 'agenda';
  return (
    <div className="app">
      <nav className="menu" aria-label="Menu principal">
        <div className="marca">
          <PawPrint size={22} aria-hidden />
          <span>
            {estado.loja}
            <small className="pet-marca-sub">Gestão pet • ArtiSys</small>
          </span>
        </div>
        <ul>
          {menu
            .filter((m) => m.visivel)
            .map((m) => (
              <li key={m.id}>
                <button
                  className={atual === m.id ? 'ativo' : ''}
                  aria-current={atual === m.id ? 'page' : undefined}
                  onClick={() => setPagina(m.id)}
                >
                  {m.icone}
                  <span>{m.rotulo}</span>
                </button>
              </li>
            ))}
        </ul>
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
              await api('POST', '/api/logout');
              void carregar();
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </nav>
      <main className="conteudo">
        <div className="acoes">
          <button className="link" onClick={() => setAjuda(true)}>
            Guia de início
          </button>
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
        <Dialogo
          titulo="Guia de início"
          aberto={ajuda}
          aoFechar={() => {
            setAjuda(false);
            try {
              localStorage.setItem('petshop-guia:' + chave, '1');
            } catch {}
          }}
        >
          <p>1. Cadastre serviços, tutores e pets.</p>
          <p>2. Agende e execute os atendimentos; use a ordem de serviço.</p>
          <p>3. Cadastre produtos e lotes, abra o caixa e registre vendas.</p>
          <p>
            4. Acompanhe comissões, financeiro e backups. Para celular, configure HTTPS e pareie em Equipe.
          </p>
          <button
            className="primario"
            onClick={() => {
              setAjuda(false);
              try {
                localStorage.setItem('petshop-guia:' + chave, '1');
              } catch {}
            }}
          >
            Concluir guia
          </button>
        </Dialogo>
        {atual === 'gestao' && pode('gestao.ler') && <Gestao />}
        {atual === 'transporte' && pode('erp.vender') && <Transporte />}
        {(['pdv', 'estoque', 'financeiro'] as string[]).includes(atual) && pode('erp.vender') && (
          <Comercial
            key={atual}
            pagina={atual as 'pdv' | 'estoque' | 'financeiro'}
            admin={pode('erp.gerenciar')}
          />
        )}
        {atual === 'agenda' && (
          <Agenda
            podeAgendar={pode('agenda.escrever')}
            escopo={escopo}
            podeReembolsar={pode('erp.gerenciar')}
          />
        )}
        {atual === 'tutores' && (
          <Tutores podeEscrever={pode('tutores.escrever')} podeReembolsar={pode('erp.gerenciar')} />
        )}
        {atual === 'servicos' && <Servicos podeGerenciar={pode('servicos.gerenciar')} />}
        {atual === 'sistema' && pode('usuarios.gerenciar') && (
          <Sistema modoLan={estado.modoLan} licencaComercial={estado.licencaComercial} />
        )}
      </main>
    </div>
  );
}
