import { ROTULO_STATUS, type StatusAgendamento } from '@petshop/domain';
import { categoriaVisual, etapasVisuais } from './designSystem.ts';
import { EtapaIcone } from './PetVisual.tsx';
export { PetAvatar } from './PetVisual.tsx';
import { IlustracaoPet } from './PetVisual.tsx';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Bell, CircleHelp, X } from 'lucide-react';
import type { CenaMascote } from './Mascote.tsx';
import { ErroApi, mensagemDeErro } from './api.ts';
import { helpContent, type HelpKey } from './helpContent.ts';

/** Popover nativo: teclado, toque, fechamento por Escape e clique externo. */
export function HelpHint({ label, help }: { label: string; help: HelpKey }) {
  return <AjudaContextual rotulo={label} texto={helpContent[help]} />;
}

export function AjudaContextual({ texto, rotulo }: { texto: string; rotulo: string }) {
  const id = useId();
  return (
    <span className="help-hint">
      <button type="button" className="help-trigger" aria-label={`Ajuda: ${rotulo}`} popoverTarget={id}>
        <CircleHelp size={16} aria-hidden="true" />
      </button>
      <span id={id} popover="auto" className="help-popover">
        {texto}
      </span>
    </span>
  );
}

export function HelpHeading({
  as: Tag = 'h2',
  help,
  children
}: {
  as?: 'h2' | 'h3' | 'h4';
  help: HelpKey;
  children: string;
}) {
  return (
    <Tag aria-label={children}>
      {children} <HelpHint label={children} help={help} />
    </Tag>
  );
}

export function Campo(props: {
  rotulo: string;
  children: ReactNode;
  dica?: string;
  help?: HelpKey;
  ajuda?: string;
}) {
  return (
    <div className={props.help || props.ajuda ? 'campo campo-com-ajuda' : 'campo'}>
      <label>
        <span>{props.rotulo}</span>
        {props.children}
      </label>
      {props.ajuda ? (
        <AjudaContextual rotulo={props.rotulo} texto={props.ajuda} />
      ) : (
        props.help && <HelpHint label={props.rotulo} help={props.help} />
      )}
      {props.dica && <small>{props.dica}</small>}
    </div>
  );
}

export function Vazio(props: {
  icone: ReactNode;
  titulo: string;
  texto: string;
  acao?: ReactNode;
  cena?: CenaMascote;
}) {
  return (
    <div className="vazio">
      <IlustracaoPet cena={props.cena ?? 'busca'} />
      <div className="vazio-icone">{props.icone}</div>
      <h3>{props.titulo}</h3>
      <p>{props.texto}</p>
      {props.acao}
    </div>
  );
}

export function Erro({ erro }: { erro: unknown }) {
  if (!erro) return null;
  return (
    <div className="alerta erro" role="alert">
      {mensagemDeErro(erro)}
    </div>
  );
}

/** Diálogo modal acessível: foco preso, Escape fecha. */
export function Dialogo(props: {
  titulo: string;
  lateral?: boolean;
  aberto: boolean;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.aberto && !d.open) d.showModal();
    if (!props.aberto && d.open) d.close();
  }, [props.aberto]);
  return (
    <dialog
      ref={ref}
      className={props.lateral ? 'dialogo perfil-lateral' : 'dialogo'}
      onClose={props.aoFechar}
      aria-label={props.titulo}
    >
      <header>
        <h2>{props.titulo}</h2>
        <button type="button" className="icone" onClick={props.aoFechar} aria-label="Fechar">
          <X size={18} />
        </button>
      </header>
      {props.aberto && props.children}
    </dialog>
  );
}

/** Envio com bloqueio de clique duplo e mesmo commandId em reenvios do mesmo formulário. */
export function useEnvio<T, A extends unknown[] = []>(fn: (commandId: string, ...args: A) => Promise<T>) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const comando = useRef(crypto.randomUUID());
  const ocupado = useRef(false);
  async function enviar(...args: A): Promise<T | undefined> {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    setErro(null);
    try {
      const r = await fn(comando.current, ...args);
      comando.current = crypto.randomUUID();
      return r;
    } catch (e) {
      setErro(e);
      // Rejeições definitivas não foram gravadas; uma nova tentativa pode corrigir campos.
      if (e instanceof ErroApi && e.status >= 400 && e.status < 500) comando.current = crypto.randomUUID();
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }
  return { enviar, enviando, erro };
}

export function PetCard({
  as: Tag = 'article',
  className = '',
  children
}: {
  as?: 'article' | 'div' | 'li';
  className?: string;
  children: ReactNode;
}) {
  return <Tag className={'ds-pet-card ' + className}>{children}</Tag>;
}

export function ChipServico({ categorias, children }: { categorias?: string | null; children: ReactNode }) {
  return <span className={'ds-chip ds-servico-' + categoriaVisual(categorias)}>{children}</span>;
}

export function SeloAlerta({ children }: { children: ReactNode }) {
  return (
    <span className="ds-alerta">
      <AlertTriangle size={15} aria-hidden="true" />
      {children}
    </span>
  );
}

export function Kpi({
  rotulo,
  valor,
  status
}: {
  rotulo: ReactNode;
  valor: ReactNode;
  status?: StatusAgendamento;
}) {
  return (
    <div className="ds-kpi" data-status={status}>
      <span className="meta">{rotulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

export function BarraEtapas({
  categorias,
  status,
  secagem = false
}: {
  categorias?: string | null;
  status: StatusAgendamento;
  secagem?: boolean;
}) {
  const etapas = etapasVisuais(categorias, secagem || status === 'em_secagem');
  const atual = status === 'confirmado' ? 'agendado' : status;
  if (!etapas.includes(atual))
    return (
      <span className="meta" aria-label={'Etapa atual: ' + ROTULO_STATUS[status]}>
        <EtapaIcone status={status} />
      </span>
    );
  return (
    <ol className="ds-etapas" aria-label={'Etapa atual: ' + ROTULO_STATUS[status]}>
      {etapas.map((e) => (
        <li
          key={e}
          aria-current={e === atual ? 'step' : undefined}
          aria-label={ROTULO_STATUS[e]}
          title={ROTULO_STATUS[e]}
        />
      ))}
    </ol>
  );
}

export function Lembrete({
  titulo,
  children,
  acao
}: {
  titulo: string;
  children: ReactNode;
  acao?: ReactNode;
}) {
  return (
    <article className="ds-lembrete">
      <Bell size={20} aria-hidden="true" />
      <div>
        <strong>{titulo}</strong>
        <p>{children}</p>
        {acao}
      </div>
    </article>
  );
}
