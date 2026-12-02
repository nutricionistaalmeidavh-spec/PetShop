import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.ts';
import { Campo, Erro, useEnvio, HelpHeading } from '../ui.tsx';
type Anexo = {
  id: string;
  tipo: 'antes' | 'depois' | 'assinatura';
  mime: string;
  signatario: string | null;
  em: string;
};
const nomeTipo = { antes: 'Antes', depois: 'Depois', assinatura: 'Assinatura' };
export async function comprimir(file: File) {
  if (file.size > 20 * 1024 * 1024) throw new Error('Imagem muito grande.');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas'),
      scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Não foi possível processar a imagem.');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dados = canvas.toDataURL('image/jpeg', 0.72).split(',')[1];
    if (!dados) throw new Error('Não foi possível codificar a imagem.');
    return dados;
  } finally {
    image.close();
  }
}
export function Anexos({ id, fechado, podeAssinar }: { id: number; fechado: boolean; podeAssinar: boolean }) {
  const [lista, setLista] = useState<Anexo[]>([]),
    [erro, setErro] = useState<unknown>(null),
    [foto, setFoto] = useState(''),
    [tipo, setTipo] = useState<'antes' | 'depois'>('antes'),
    [signatario, setSignatario] = useState(''),
    [desenhou, setDesenhou] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    ativo = useRef(false);
  const carregar = useCallback(
    () => api<Anexo[]>('GET', '/api/agenda/' + id + '/anexos').then(setLista, setErro),
    [id]
  );
  useEffect(() => {
    void carregar();
  }, [carregar]);
  const envio = useEnvio(
    (commandId, t: 'antes' | 'depois' | 'assinatura', mime: string, base64: string, nome?: string) =>
      api('POST', '/api/agenda/' + id + '/anexos', { commandId, tipo: t, mime, base64, signatario: nome })
  );
  function ponto(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget,
      b = c.getBoundingClientRect();
    return [((e.clientX - b.left) * c.width) / b.width, ((e.clientY - b.top) * c.height) / b.height] as const;
  }
  return (
    <section className="cartao">
      <HelpHeading as="h3" help="registros">
        Registros do atendimento
      </HelpHeading>
      <Erro erro={erro} />
      <Erro erro={envio.erro} />
      <div className="anexos-pet">
        {lista.map((a) => (
          <figure key={a.id}>
            <img src={'/api/agenda/' + id + '/anexos/' + a.id} alt={nomeTipo[a.tipo]} loading="lazy" />
            <figcaption>
              {nomeTipo[a.tipo]} {a.signatario && '· ' + a.signatario}
            </figcaption>
          </figure>
        ))}
      </div>
      {!fechado && (
        <>
          <Campo rotulo="Tipo de foto" help="tipoFoto">
            <select value={tipo} onChange={(e) => setTipo(e.target.value as 'antes' | 'depois')}>
              <option value="antes">Antes</option>
              <option value="depois">Depois</option>
            </select>
          </Campo>
          <Campo rotulo="Fotografia">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  setFoto(await comprimir(file));
                  setErro(null);
                } catch {
                  setErro(new Error('Não foi possível preparar a foto.'));
                }
              }}
            />
          </Campo>
          {foto && (
            <>
              <img alt="Prévia da foto" className="foto-previa" src={'data:image/jpeg;base64,' + foto} />
              <button
                type="button"
                className="secundario"
                disabled={envio.enviando}
                onClick={async () => {
                  if (await envio.enviar(tipo, 'image/jpeg', foto)) {
                    setFoto('');
                    void carregar();
                  }
                }}
              >
                Salvar foto
              </button>
            </>
          )}
          {podeAssinar && !lista.some((a) => a.tipo === 'assinatura') && (
            <>
              <HelpHeading as="h4" help="consentimento">
                Consentimento do tutor
              </HelpHeading>
              <p>
                Declaro que autorizo os serviços identificados nesta ordem e o registro fotográfico do
                atendimento.
              </p>
              <Campo rotulo="Nome do signatário">
                <input value={signatario} onChange={(e) => setSignatario(e.target.value)} maxLength={120} />
              </Campo>
              <canvas
                ref={canvas}
                width={600}
                height={200}
                className="assinatura"
                aria-label="Área para assinatura do tutor"
                onPointerDown={(e) => {
                  const c = e.currentTarget;
                  const ctx = c.getContext('2d');
                  if (!ctx) {
                    setErro(new Error('Área de assinatura indisponível.'));
                    return;
                  }
                  ativo.current = true;
                  c.setPointerCapture(e.pointerId);
                  ctx.beginPath();
                  ctx.moveTo(...ponto(e));
                  ctx.lineWidth = 3;
                  ctx.lineCap = 'round';
                  ctx.strokeStyle = '#081a35';
                }}
                onPointerMove={(e) => {
                  if (!ativo.current) return;
                  const ctx = e.currentTarget.getContext('2d');
                  if (!ctx) return;
                  ctx.lineTo(...ponto(e));
                  ctx.stroke();
                  setDesenhou(true);
                }}
                onPointerUp={() => {
                  ativo.current = false;
                }}
                onPointerCancel={() => {
                  ativo.current = false;
                }}
              />
              <button
                type="button"
                className="link"
                onClick={() => {
                  canvas.current?.getContext('2d')?.clearRect(0, 0, 600, 200);
                  setDesenhou(false);
                }}
              >
                Limpar assinatura
              </button>
              <button
                type="button"
                className="primario"
                disabled={!desenhou || !signatario.trim() || envio.enviando}
                onClick={async () => {
                  const data = canvas.current?.toDataURL('image/png').split(',')[1];
                  if (data && (await envio.enviar('assinatura', 'image/png', data, signatario))) {
                    void carregar();
                  }
                }}
              >
                Registrar assinatura
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
