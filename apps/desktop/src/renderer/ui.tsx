import { IlustracaoPet } from './PetVisual.tsx';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CircleHelp, X } from 'lucide-react';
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
    <dialog ref={ref} className="dialogo" onClose={props.aoFechar} aria-label={props.titulo}>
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
