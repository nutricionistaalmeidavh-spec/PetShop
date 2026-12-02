import { useState } from 'react';
import { api } from '../api.ts';
import { Campo, Erro, useEnvio } from '../ui.tsx';
export function Parear({ aoConcluir }: { aoConcluir: () => void }) {
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('parear') ?? '');
  const [pin, setPin] = useState(''),
    [nome, setNome] = useState('');
  const envio = useEnvio(() => api('POST', '/api/parear', { token, pin, nome }));
  return (
    <div className="tela-acesso">
      <section className="cartao">
        <h1>Parear aparelho</h1>
        <p>
          Escaneie o QR Code gerado no computador principal e digite o PIN exibido nele. Depois entre com seu
          próprio usuário.
        </p>
        {!token ? (
          <p>Este aparelho precisa de um novo QR Code.</p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await envio.enviar()) {
                history.replaceState(null, '', location.pathname);
                aoConcluir();
              }
            }}
          >
            <Campo rotulo="Nome do aparelho">
              <input required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
            </Campo>
            <Campo rotulo="PIN de 6 dígitos" help="pin">
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
            </Campo>
            <Erro erro={envio.erro} />
            <button className="primario" disabled={envio.enviando}>
              Parear
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
