import { IlustracaoPet } from '../PetVisual.tsx';
import { useState } from 'react';
import { PawPrint } from 'lucide-react';
import { problemasDaSenha } from '@petshop/domain';
import { api } from '../api.ts';
import { Campo, Erro, useEnvio } from '../ui.tsx';

export function PrimeiroAcesso({ aoConcluir }: { aoConcluir: () => void }) {
  const [f, setF] = useState({ nomeLoja: '', nome: '', login: '', senha: '', confirmar: '' });
  const problemas = f.senha ? problemasDaSenha(f.senha) : [];
  const confere = f.senha === f.confirmar;
  const envio = useEnvio(() => api('POST', '/api/setup', f));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.value });

  return (
    <div className="tela-acesso">
      <form
        className="cartao-acesso"
        onSubmit={async (e) => {
          e.preventDefault();
          if (problemas.length || !confere) return;
          if (await envio.enviar()) aoConcluir();
        }}
      >
        <div className="marca">
          <PawPrint size={28} aria-hidden />
          <span>PetShop ArtiSys</span>
        </div>
        <IlustracaoPet />
        <h1>Vamos configurar sua loja</h1>
        <p className="sub">Crie o acesso do administrador. Não existe usuário ou senha padrão.</p>
        <Campo rotulo="Nome da loja">
          <input required value={f.nomeLoja} onChange={set('nomeLoja')} autoFocus />
        </Campo>
        <Campo rotulo="Seu nome">
          <input required value={f.nome} onChange={set('nome')} />
        </Campo>
        <Campo rotulo="Login" dica="Letras, números, ponto ou hífen">
          <input required value={f.login} onChange={set('login')} autoComplete="username" />
        </Campo>
        <Campo rotulo="Senha" dica="Mínimo de 12 caracteres, com letras e números. Pode ser uma frase.">
          <input
            type="password"
            required
            value={f.senha}
            onChange={set('senha')}
            autoComplete="new-password"
          />
        </Campo>
        {problemas.length > 0 && (
          <ul className="problemas" aria-live="polite">
            {problemas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <Campo rotulo="Confirmar senha">
          <input
            type="password"
            required
            value={f.confirmar}
            onChange={set('confirmar')}
            autoComplete="new-password"
          />
        </Campo>
        {f.confirmar && !confere && <p className="problemas">As senhas não conferem.</p>}
        <Erro erro={envio.erro} />
        <button className="primario" disabled={envio.enviando || problemas.length > 0 || !confere}>
          {envio.enviando ? 'Configurando…' : 'Criar acesso e entrar'}
        </button>
      </form>
    </div>
  );
}

export function Login({ loja, aoEntrar }: { loja: string | null; aoEntrar: () => void }) {
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const envio = useEnvio(() => api('POST', '/api/login', { login, senha }));
  return (
    <div className="tela-acesso">
      <form
        className="cartao-acesso"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await envio.enviar()) aoEntrar();
        }}
      >
        <div className="marca">
          <PawPrint size={28} aria-hidden />
          <span>{loja ?? 'PetShop ArtiSys'}</span>
        </div>
        <IlustracaoPet />
        <h1>Entrar</h1>
        <Campo rotulo="Login">
          <input
            required
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            autoFocus
            autoComplete="username"
          />
        </Campo>
        <Campo rotulo="Senha">
          <input
            type="password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="current-password"
          />
        </Campo>
        <Erro erro={envio.erro} />
        <button className="primario" disabled={envio.enviando}>
          {envio.enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
