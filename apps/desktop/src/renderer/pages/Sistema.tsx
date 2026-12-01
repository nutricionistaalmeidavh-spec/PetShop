import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Plus } from 'lucide-react';
import { PERFIS, problemasDaSenha, ROTULO_PERFIL, type Perfil } from '@petshop/domain';
import { api } from '../api.ts';
import { Campo, Dialogo, Erro, useEnvio } from '../ui.tsx';

interface Usuario {
  id: number;
  nome: string;
  login: string;
  perfil: Perfil;
  ativo: number;
}

export function Sistema() {
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [novo, setNovo] = useState(false);
  const [ultimoBackup, setUltimoBackup] = useState<string | null>(null);
  const carregar = useCallback(() => api<Usuario[]>('GET', '/api/usuarios').then(setUsuarios, setErro), []);
  useEffect(() => {
    void carregar();
  }, [carregar]);
  const backup = useEnvio(() => api<{ arquivo: string }>('POST', '/api/backup'));

  return (
    <section className="pagina">
      <header className="pagina-topo">
        <h1>Equipe e sistema</h1>
      </header>

      <div className="cartao">
        <div className="subtitulo">
          <h2>Equipe</h2>
          <button className="secundario" onClick={() => setNovo(true)}>
            <Plus size={16} /> Novo usuário
          </button>
        </div>
        <Erro erro={erro} />
        <ul className="lista-simples">
          {usuarios?.map((u) => (
            <li key={u.id}>
              <strong>{u.nome}</strong> <span className="meta">{u.login} · {ROTULO_PERFIL[u.perfil]}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="cartao">
        <div className="subtitulo">
          <h2>Backup</h2>
          <button
            className="secundario"
            disabled={backup.enviando}
            onClick={async () => {
              const r = await backup.enviar();
              if (r) setUltimoBackup(r.arquivo);
            }}
          >
            <DatabaseBackup size={16} /> {backup.enviando ? 'Gerando…' : 'Fazer backup agora'}
          </button>
        </div>
        <p className="meta">Cópia completa do banco de dados na pasta de dados da loja.</p>
        {ultimoBackup && <div className="alerta ok">Backup salvo em {ultimoBackup}</div>}
        <Erro erro={backup.erro} />
      </div>

      <Dialogo titulo="Novo usuário" aberto={novo} aoFechar={() => setNovo(false)}>
        <NovoUsuario
          aoSalvar={() => {
            setNovo(false);
            void carregar();
          }}
        />
      </Dialogo>
    </section>
  );
}

function NovoUsuario({ aoSalvar }: { aoSalvar: () => void }) {
  const [f, setF] = useState({ nome: '', login: '', senha: '', perfil: 'recepcao' as Perfil });
  const problemas = f.senha ? problemasDaSenha(f.senha) : [];
  const envio = useEnvio((commandId) => api('POST', '/api/usuarios', { commandId, ...f }));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await envio.enviar()) aoSalvar();
      }}
    >
      <Campo rotulo="Nome">
        <input required value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} autoFocus />
      </Campo>
      <Campo rotulo="Login">
        <input required value={f.login} onChange={(e) => setF({ ...f, login: e.target.value })} />
      </Campo>
      <Campo rotulo="Senha inicial" dica="Mínimo de 12 caracteres, com letras e números">
        <input type="password" required value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} autoComplete="new-password" />
      </Campo>
      {problemas.length > 0 && <p className="problemas">{problemas.join(' ')}</p>}
      <Campo rotulo="Perfil">
        <select value={f.perfil} onChange={(e) => setF({ ...f, perfil: e.target.value as Perfil })}>
          {PERFIS.map((p) => (
            <option key={p} value={p}>
              {ROTULO_PERFIL[p]}
            </option>
          ))}
        </select>
      </Campo>
      <Erro erro={envio.erro} />
      <div className="rodape-form">
        <button className="primario" disabled={envio.enviando || problemas.length > 0}>
          Criar usuário
        </button>
      </div>
    </form>
  );
}
