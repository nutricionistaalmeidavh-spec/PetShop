import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleHelp, X } from 'lucide-react';
import { Mascote, type CenaMascote } from './Mascote.tsx';
import { Dialogo } from './ui.tsx';

const etapas: { cena: CenaMascote; titulo: string; texto: string; dica: string }[] = [
  {
    cena: 'boas-vindas',
    titulo: 'Boas-vindas ao PetShop ArtiSys',
    texto: 'Organize seus pets, agenda e vendas em um só lugar.',
    dica: 'Use Hoje para a jornada, Vender para o PDV, Pets para tutores e Gestão para os demais módulos. Os atalhos diretos continuam visíveis.'
  },
  {
    cena: 'agenda',
    titulo: 'Agende banhos e tosas',
    texto: 'Acompanhe cada etapa do atendimento, do agendamento à entrega do pet.',
    dica: 'Clique no nome do pet para abrir seu perfil sem sair da tela. Use a jornada, agenda por profissional e ordem de serviço para checklist, fotos e aviso ao tutor.'
  },
  {
    cena: 'resultados',
    titulo: 'Resultados da sua loja',
    texto: 'Acompanhe serviços, clientes e estoque com relatórios claros e práticos.',
    dica: 'Abra o caixa, registre vendas, acompanhe lotes e consulte indicadores conforme suas permissões. Em Equipe, o administrador pode configurar backups e pareamento.'
  }
];

function visto(chave: string) {
  try {
    return localStorage.getItem('petshop-guia-p4:' + chave) === '1';
  } catch {
    return false;
  }
}

export function GuiaPet({ chave }: { chave: string }) {
  const [aberto, setAberto] = useState(false);
  const [etapa, setEtapa] = useState(0);
  const [dispensado, setDispensado] = useState(() => visto(chave));
  const e = etapas[etapa];
  if (!e) return null;
  function abrir() {
    setEtapa(0);
    setAberto(true);
  }
  function fechar() {
    setAberto(false);
    setDispensado(true);
    try {
      localStorage.setItem('petshop-guia-p4:' + chave, '1');
    } catch {}
  }
  return (
    <>
      <button className="link pet-ajuda-guia" type="button" onClick={abrir}>
        <CircleHelp size={17} aria-hidden="true" /> Guia de início
      </button>
      {!dispensado && (
        <aside className="pet-boas-vindas" aria-label="Primeiros passos">
          <Mascote compacto />
          <div>
            <strong>Boas-vindas ao PetShop ArtiSys</strong>
            <p className="meta">
              Conheça o sistema em três passos. Você também pode começar a trabalhar agora.
            </p>
          </div>
          <div className="acoes">
            <button type="button" className="primario" onClick={abrir}>
              Começar guia
            </button>
            <button type="button" className="link" onClick={fechar}>
              Pular guia
            </button>
          </div>
        </aside>
      )}
      <Dialogo titulo="Guia de início" aberto={aberto} aoFechar={fechar}>
        <div className="pet-tour">
          <div className="pet-tour-topo">
            <span>
              ETAPA {etapa + 1} DE {etapas.length}
            </span>
            <button type="button" className="link" onClick={fechar}>
              Pular tutorial
            </button>
          </div>
          <div className="pet-tour-ilustra">
            <Mascote cena={e.cena} />
          </div>
          <h3>{e.titulo}</h3>
          <p>{e.texto}</p>
          <p className="pet-tour-dica">{e.dica}</p>
          <div className="pet-tour-dots" aria-label={'Etapa ' + (etapa + 1) + ' de ' + etapas.length}>
            {etapas.map((x, i) => (
              <span key={x.cena} className={i === etapa ? 'ativo' : ''} />
            ))}
          </div>
          <div className="pet-tour-nav">
            {etapa > 0 && (
              <button type="button" className="secundario" onClick={() => setEtapa(etapa - 1)}>
                <ArrowLeft size={17} /> Voltar
              </button>
            )}
            <button
              type="button"
              className="primario"
              onClick={() => (etapa === etapas.length - 1 ? fechar() : setEtapa(etapa + 1))}
            >
              {etapa === 0 ? 'Começar agora' : etapa === etapas.length - 1 ? 'Começar a usar' : 'Próximo'}
              {etapa === etapas.length - 1 ? <Check size={18} /> : <ArrowRight size={18} />}
            </button>
          </div>
        </div>
      </Dialogo>
    </>
  );
}

type Aviso = { titulo: string; texto: string };
export function confirmarOperacao(titulo: string, texto: string) {
  window.dispatchEvent(new CustomEvent<Aviso>('petshop-sucesso-p4', { detail: { titulo, texto } }));
}
export function FeedbackPet() {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  useEffect(() => {
    const receber = (e: Event) => setAviso((e as CustomEvent<Aviso>).detail);
    window.addEventListener('petshop-sucesso-p4', receber);
    return () => window.removeEventListener('petshop-sucesso-p4', receber);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(null), 6500);
    return () => clearTimeout(t);
  }, [aviso]);
  return (
    aviso && (
      <aside className="pet-feedback" role="status">
        <Mascote cena="sucesso" compacto />
        <div>
          <strong>{aviso.titulo}</strong>
          <p>{aviso.texto}</p>
        </div>
        <button
          type="button"
          className="icone"
          aria-label="Dispensar confirmação"
          onClick={() => setAviso(null)}
        >
          <X size={18} />
        </button>
      </aside>
    )
  );
}
