import { useCallback, useEffect, useState } from 'react';
import { Truck, ShoppingCart, Package, Wallet, LayoutDashboard, CalendarDays, LogOut, PawPrint, Scissors, Settings, Users } from 'lucide-react';
import { ROTULO_PERFIL, type Perfil, type Permissao } from '@petshop/domain';
import { api,ErroApi } from './api.ts';
import { Parear } from './pages/Parear.tsx';
import { Erro } from './ui.tsx';
import { Login, PrimeiroAcesso } from './pages/Acesso.tsx';
import { Agenda } from './pages/Agenda.tsx';
import { Tutores } from './pages/Tutores.tsx';
import { Servicos } from './pages/Servicos.tsx';
import { Sistema } from './pages/Sistema.tsx';
import { Comercial } from './pages/Comercial.tsx';
import { Gestao, Transporte } from './pages/Gestao.tsx';

interface Estado {
  precisaSetup: boolean;
  modoLan?:boolean;
  loja: string | null;
  usuario: { id: number; nome: string; perfil: Perfil; permissoes: Permissao[] } | null;
}
type Pagina = 'agenda' | 'tutores' | 'servicos' | 'sistema' | 'pdv' | 'estoque' | 'financeiro' | 'gestao' | 'transporte';

export function App() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [pagina, setPagina] = useState<Pagina>('agenda');

  const carregar = useCallback(() => api<Estado>('GET', '/api/estado').then(v=>{setErro(null);setEstado(v);}, setErro), []);
  useEffect(() => {
    void carregar();
    if(location.protocol==='https:'){const timer=setInterval(()=>void carregar(),15000);return ()=>clearInterval(timer);}
  }, [carregar]);

  if(erro instanceof ErroApi && erro.status===403 && location.protocol==='https:')return <Parear aoConcluir={carregar}/>;
  if (erro) return <div className="tela-acesso"><Erro erro={erro} /></div>;
  if (!estado) return <div className="tela-acesso"><p className="carregando">Abrindo…</p></div>;
  if (estado.precisaSetup) return <PrimeiroAcesso aoConcluir={carregar} />;
  if (!estado.usuario) return <Login loja={estado.loja} aoEntrar={carregar} />;

  const pode = (p: Permissao) => estado.usuario!.permissoes.includes(p);
  const menu: { id: Pagina; rotulo: string; icone: React.ReactNode; visivel: boolean }[] = [
    { id:'gestao',rotulo:'Visão geral',icone:<LayoutDashboard size={20}/>,visivel:pode('gestao.ler') },
    { id:'transporte',rotulo:'Táxi dog',icone:<Truck size={20}/>,visivel:pode('erp.vender') },
    { id:'pdv',rotulo:'PDV',icone:<ShoppingCart size={20}/>,visivel:pode('erp.vender') },
    { id:'estoque',rotulo:'Estoque',icone:<Package size={20}/>,visivel:pode('erp.gerenciar') },
    { id:'financeiro',rotulo:'Financeiro',icone:<Wallet size={20}/>,visivel:pode('erp.vender') },
    { id: 'agenda', rotulo: 'Agenda', icone: <CalendarDays size={20} />, visivel: pode('agenda.ler') },
    { id: 'tutores', rotulo: 'Tutores', icone: <Users size={20} />, visivel: pode('tutores.ler') },
    { id: 'servicos', rotulo: 'Serviços', icone: <Scissors size={20} />, visivel: pode('agenda.ler') },
    { id: 'sistema', rotulo: 'Equipe', icone: <Settings size={20} />, visivel: pode('usuarios.gerenciar') }
  ];

  const atual=menu.find(m=>m.id===pagina&&m.visivel)?.id??'agenda';
  return (
    <div className="app">
      <nav className="menu" aria-label="Menu principal">
        <div className="marca">
          <PawPrint size={22} aria-hidden />
          <span>{estado.loja}</span>
        </div>
        <ul>
          {menu
            .filter((m) => m.visivel)
            .map((m) => (
              <li key={m.id}>
                <button className={atual === m.id ? 'ativo' : ''} aria-current={atual === m.id ? 'page' : undefined} onClick={() => setPagina(m.id)}>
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
        {atual==='gestao'&&pode('gestao.ler')&&<Gestao/>}
        {atual==='transporte'&&pode('erp.vender')&&<Transporte/>}
        {(['pdv','estoque','financeiro'] as string[]).includes(atual)&&pode('erp.vender')&&<Comercial key={atual} pagina={atual as 'pdv'|'estoque'|'financeiro'} admin={pode('erp.gerenciar')}/>}
        {atual === 'agenda' && <Agenda podeAgendar={pode('agenda.escrever')} />}
        {atual === 'tutores' && <Tutores podeEscrever={pode('tutores.escrever')} />}
        {atual === 'servicos' && <Servicos podeGerenciar={pode('servicos.gerenciar')} />}
        {atual === 'sistema' && pode('usuarios.gerenciar') && <Sistema modoLan={estado.modoLan}/>}
      </main>
    </div>
  );
}
