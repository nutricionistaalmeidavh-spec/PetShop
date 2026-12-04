import { useState } from 'react';
import { PawPrint } from 'lucide-react';
import { api } from '../api.ts';
import { Campo, Erro, useEnvio } from '../ui.tsx';
export function AtivarComercial({
  modoLan,
  revogada,
  aoConcluir
}: {
  modoLan: boolean;
  revogada?: boolean;
  aoConcluir: () => void;
}) {
  const [email, setEmail] = useState(''),
    [code, setCode] = useState('');
  const envio = useEnvio(() => api('POST', '/api/comercial/ativar', { email, code }));
  return (
    <main className="tela-acesso">
      <section className="cartao">
        <PawPrint size={28} aria-hidden />
        <h1>{revogada ? 'Licença revogada' : 'Ative seu PetShop ArtiSys'}</h1>
        {revogada && (
          <p role="alert">
            A Central ArtiSys confirmou a revogação. Seus dados foram preservados. Solicite um novo código ao
            suporte.
          </p>
        )}
        {modoLan ? (
          <p>O acesso comercial deve ser ativado no computador principal da loja.</p>
        ) : (
          <>
            <p>
              Informe o e-mail da compra e o código de seis dígitos enviado pela ArtiSys. A internet é
              necessária para ativar. O sistema funciona offline e consulta a Central quando houver conexão.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await envio.enviar()) aoConcluir();
              }}
            >
              <Campo rotulo="E-mail da compra">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </Campo>
              <Campo rotulo="Código de ativação">
                <input
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  autoComplete="one-time-code"
                />
              </Campo>
              <Erro erro={envio.erro} />
              <button className="primario" disabled={envio.enviando || code.length !== 6 || !email.trim()}>
                Ativar licença
              </button>
            </form>
            <p className="meta">
              O código expira em 48 horas. Se necessário, peça um novo código ao suporte: contato@artisys.dev.
              Seus dados permanecem neste computador.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
