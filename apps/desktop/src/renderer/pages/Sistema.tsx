import { EstacoesConfig, ConfigLembretes } from '../RecursosPet.tsx';
import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Plus } from 'lucide-react';
import { PERFIS, problemasDaSenha, ROTULO_PERFIL, type Perfil } from '@petshop/domain';
import { api } from '../api.ts';
import { Campo, Dialogo, Erro, useEnvio, HelpHeading } from '../ui.tsx';

interface Usuario {
  id: number;
  nome: string;
  login: string;
  perfil: Perfil;
  ativo: number;
}

export function Sistema({
  modoLan = false,
  licencaComercial
}: {
  modoLan?: boolean;
  licencaComercial?: { ativa: boolean; email: string | null; expiraEm: string | null };
}) {
  const validadeComercial = licencaComercial?.expiraEm
    ? new Date(licencaComercial.expiraEm).toLocaleDateString('pt-BR')
    : 'Vitalícia';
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
      <EstacoesConfig />
      <ConfigLembretes />

      <div className="cartao">
        <div className="subtitulo">
          <HelpHeading help="equipe">Equipe</HelpHeading>
          <button className="secundario" onClick={() => setNovo(true)}>
            <Plus size={16} /> Novo usuário
          </button>
        </div>
        <Erro erro={erro} />
        <ul className="lista-simples">
          {usuarios?.map((u) => (
            <li key={u.id}>
              <strong>{u.nome}</strong>{' '}
              <span className="meta">
                {u.login} · {ROTULO_PERFIL[u.perfil]}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {!modoLan && (
        <div className="cartao">
          <div className="subtitulo">
            <HelpHeading help="backup">Backup</HelpHeading>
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
          <RestaurarBackup chave={ultimoBackup} />
        </div>
      )}

      {!modoLan && <Dispositivos />}
      <ModelosMensagens />
      {!modoLan && (
        <>
          {licencaComercial ? (
            <section className="cartao">
              <HelpHeading help="licencaComercial">Licença comercial</HelpHeading>
              <p>{licencaComercial.ativa ? 'Ativa' : 'Inativa'} · validação local</p>
              <p>E-mail: {licencaComercial.email}</p>
              <p>Validade: {validadeComercial}</p>
            </section>
          ) : (
            <Licenca />
          )}
          <Telemetria />
        </>
      )}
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
        <input
          type="password"
          required
          value={f.senha}
          onChange={(e) => setF({ ...f, senha: e.target.value })}
          autoComplete="new-password"
        />
      </Campo>
      {problemas.length > 0 && <p className="problemas">{problemas.join(' ')}</p>}
      <Campo rotulo="Perfil" help="perfil">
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

type Convite = { url: string; pin: string; qr: string; expiraEm: string };
type ConfigRede = {
  habilitado: boolean;
  url: string | null;
  erro?: string | null;
  interfaces: string[];
  salva: { habilitado: boolean; ip: string; porta: number } | null;
  ambiente: boolean;
};
type Dispositivo = { id: number; nome: string; criadoEm: string; revogadoEm: string | null };
function Dispositivos() {
  const [config, setConfig] = useState<ConfigRede | null>(null),
    [lista, setLista] = useState<Dispositivo[]>([]),
    [convite, setConvite] = useState<Convite | null>(null),
    [erro, setErro] = useState<unknown>(null);
  const carregar = useCallback(
    () => api<Dispositivo[]>('GET', '/api/dispositivos').then(setLista, setErro),
    []
  );
  useEffect(() => {
    void api<ConfigRede>('GET', '/api/dispositivos/config').then(setConfig, setErro);
    void carregar();
    const timer = setInterval(() => void carregar(), 10000);
    return () => clearInterval(timer);
  }, [carregar]);
  const gerar = useEnvio(() => api<Convite>('POST', '/api/dispositivos/convite'));
  const revogar = useEnvio((_cmd, id: number) => api('POST', '/api/dispositivos/' + id + '/revogar'));
  return (
    <div className="cartao">
      <HelpHeading help="dispositivos">Dispositivos da rede local</HelpHeading>
      {config?.habilitado ? (
        <>
          <p>Rede HTTPS: {config.url}</p>
          <button
            className="primario"
            disabled={gerar.enviando}
            onClick={async () => {
              const r = await gerar.enviar();
              if (r) setConvite(r);
            }}
          >
            Gerar QR Code
          </button>
        </>
      ) : (
        <p>
          Rede local desativada.{' '}
          {config?.erro ?? 'Configure o certificado HTTPS no computador principal conforme o manual.'}
        </p>
      )}
      {config && !config.ambiente && <ConfigurarRede config={config} />}{' '}
      {convite && (
        <div className="cartao">
          <img alt="QR Code de pareamento" src={convite.qr} width={225} height={225} />
          <p>
            PIN: <strong>{convite.pin}</strong>
          </p>
          <p>Válido até {new Date(convite.expiraEm).toLocaleTimeString('pt-BR')}. Uso único.</p>
          <p className="meta">Escaneie no celular conectado ao mesmo Wi-Fi.</p>
          <button type="button" className="link" onClick={() => setConvite(null)}>
            Ocultar convite
          </button>
        </div>
      )}
      <Erro erro={erro} />
      <Erro erro={gerar.erro} />
      <Erro erro={revogar.erro} />
      <ul className="lista-simples">
        {lista.map((d) => (
          <li key={d.id}>
            {d.nome} · {d.revogadoEm ? 'Revogado' : 'Autorizado'}{' '}
            {!d.revogadoEm && (
              <button
                className="link"
                disabled={revogar.enviando}
                onClick={async () => {
                  if (window.confirm('Revogar acesso de ' + d.nome + '?') && (await revogar.enviar(d.id)))
                    void carregar();
                }}
              >
                Revogar
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RestaurarBackup({ chave }: { chave: string | null }) {
  const [dados, setDados] = useState<{
      itens: { nome: string; em: string; bytes: number }[];
      pendente: string | null;
    } | null>(null),
    [erro, setErro] = useState<unknown>(null),
    [nome, setNome] = useState(''),
    [confirmacao, setConfirmacao] = useState('');
  const carregar = useCallback(
    () =>
      api<{ itens: { nome: string; em: string; bytes: number }[]; pendente: string | null }>(
        'GET',
        '/api/backup/lista'
      ).then(setDados, setErro),
    []
  );
  useEffect(() => {
    void carregar();
  }, [carregar, chave]);
  const envio = useEnvio(() => api('POST', '/api/backup/restaurar', { nome, confirmacao }));
  return (
    <div>
      <h3>Restaurar backup</h3>
      <p className="meta">
        A restauração substitui os dados atuais na próxima inicialização. Antes disso, uma cópia de segurança
        será criada e os dispositivos precisarão ser pareados novamente.
      </p>
      {dados?.pendente ? (
        <p className="alerta ok">
          Restauração programada: {dados.pendente}. Feche e reabra o aplicativo para aplicar.
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await envio.enviar()) {
              setConfirmacao('');
              void carregar();
            }
          }}
        >
          <Campo rotulo="Backup">
            <select value={nome} onChange={(e) => setNome(e.target.value)} required>
              <option value="">Selecione a cópia</option>
              {dados?.itens.map((b) => (
                <option value={b.nome} key={b.nome}>
                  {new Date(b.em).toLocaleString('pt-BR')} · {(b.bytes / 1048576).toFixed(2)} MB
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Digite RESTAURAR para confirmar">
            <input value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
          </Campo>
          <button className="perigo" disabled={!nome || confirmacao !== 'RESTAURAR' || envio.enviando}>
            Programar restauração
          </button>
        </form>
      )}
      <Erro erro={erro} />
      <Erro erro={envio.erro} />
    </div>
  );
}

function ModelosMensagens() {
  const [itens, setItens] = useState<{ tipo: string; texto: string }[]>([]),
    [erro, setErro] = useState<unknown>(null);
  const carregar = useCallback(
    () => api<{ tipo: string; texto: string }[]>('GET', '/api/mensagens/modelos').then(setItens, setErro),
    []
  );
  useEffect(() => {
    void carregar();
  }, [carregar]);
  return (
    <section className="cartao">
      <HelpHeading help="whatsapp">Modelos de WhatsApp</HelpHeading>
      <p>
        Use {'{tutor}, {pet}, {horario}'}. A mensagem abre no WhatsApp e o operador confirma o envio. Nenhuma
        API paga.
      </p>
      <Erro erro={erro} />
      {itens.map((m) => (
        <ModeloMensagem key={m.tipo} item={m} />
      ))}
    </section>
  );
}
function ModeloMensagem({ item }: { item: { tipo: string; texto: string } }) {
  const [texto, setTexto] = useState(item.texto),
    [salvo, setSalvo] = useState(false);
  const envio = useEnvio((commandId) =>
    api('POST', '/api/mensagens/modelos', { commandId, tipo: item.tipo, texto })
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await envio.enviar()) setSalvo(true);
      }}
    >
      <Campo
        rotulo={
          item.tipo === 'pronto'
            ? 'Pet pronto'
            : item.tipo === 'lembrete'
              ? 'Lembrete de agendamento'
              : 'Convite de retorno'
        }
      >
        <textarea
          required
          maxLength={1000}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setSalvo(false);
          }}
        />
      </Campo>
      <button className="secundario" disabled={envio.enviando}>
        Salvar modelo
      </button>
      {salvo && <span role="status"> Salvo.</span>}
      <Erro erro={envio.erro} />
    </form>
  );
}

function ConfigurarRede({ config }: { config: ConfigRede }) {
  const [aberto, setAberto] = useState(false),
    [ip, setIp] = useState(config.salva?.ip ?? config.interfaces[0] ?? ''),
    [porta, setPorta] = useState(config.salva?.porta ?? 4781),
    [cert, setCert] = useState(''),
    [key, setKey] = useState(''),
    [salvo, setSalvo] = useState(false);
  const envio = useEnvio((_cmd, habilitado: boolean) =>
    api('POST', '/api/dispositivos/config', {
      habilitado,
      ip,
      porta,
      cert: habilitado ? cert : '',
      key: habilitado ? key : ''
    })
  );
  async function arquivo(file: File | undefined, set: (s: string) => void) {
    if (file && file.size <= 64000) set(await file.text());
    else set('');
  }
  return (
    <div>
      <button type="button" className="secundario" onClick={() => setAberto(!aberto)}>
        {aberto ? 'Fechar configuração' : 'Configurar HTTPS da rede local'}
      </button>
      {aberto && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await envio.enviar(true)) {
              setSalvo(true);
              setKey('');
              setCert('');
            }
          }}
        >
          <p className="meta">
            Use certificado PEM com SAN para o IP escolhido e sua chave privada. Gere-os com sua CA local (por
            exemplo, mkcert). Instale somente o certificado público da CA nos celulares; nunca a chave
            privada.
          </p>
          <Campo rotulo="IP privado do computador" help="ip">
            <select required value={ip} onChange={(e) => setIp(e.target.value)}>
              <option value="">Selecione</option>
              {config.interfaces.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Porta HTTPS" help="porta">
            <input
              type="number"
              min={1024}
              max={65535}
              required
              value={porta}
              onChange={(e) => setPorta(Number(e.target.value))}
            />
          </Campo>
          <Campo rotulo="Certificado PEM" help="certificado">
            <input
              type="file"
              accept=".pem,.crt,.cer"
              onChange={(e) => void arquivo(e.target.files?.[0], setCert)}
            />
          </Campo>
          <Campo rotulo="Chave privada PEM" help="chave">
            <input
              type="file"
              accept=".pem,.key"
              onChange={(e) => void arquivo(e.target.files?.[0], setKey)}
            />
          </Campo>
          <button className="primario" disabled={!ip || !cert || !key || envio.enviando}>
            Salvar e ativar após reinício
          </button>
          {(config.habilitado || config.salva?.habilitado) && (
            <button
              type="button"
              className="secundario"
              disabled={envio.enviando}
              onClick={async () => {
                if (await envio.enviar(false)) setSalvo(true);
              }}
            >
              Desativar após reinício
            </button>
          )}
          <Erro erro={envio.erro} />
          {salvo && <p role="status">Configuração salva. Feche e reabra o PetShop para aplicar.</p>}
        </form>
      )}
    </div>
  );
}

function Licenca() {
  const [estado, setEstado] = useState<{
      empresaId: string;
      configurada: boolean;
      edicao: string;
      expiraEm: string | null;
      motivo: string | null;
    } | null>(null),
    [token, setToken] = useState(''),
    [erro, setErro] = useState<unknown>(null);
  const carregar = useCallback(
    () => api<NonNullable<typeof estado>>('GET', '/api/licenca').then(setEstado, setErro),
    []
  );
  useEffect(() => {
    void carregar();
  }, [carregar]);
  const ativar = useEnvio((commandId) => api('POST', '/api/licenca', { commandId, token }));
  return (
    <section className="cartao">
      <HelpHeading help="licencaOpcional">Licença opcional</HelpHeading>
      <p>Edição {estado?.edicao ?? 'livre'}; o núcleo local não depende de licença nem conexão.</p>
      {estado && <p className="meta">ID da instalação: {estado.empresaId}</p>}
      {estado?.expiraEm && <p>Validade: {new Date(estado.expiraEm).toLocaleDateString('pt-BR')}</p>}
      {estado?.configurada ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await ativar.enviar()) {
              setToken('');
              void carregar();
            }
          }}
        >
          <Campo rotulo="Licença assinada" help="licenca">
            <textarea required value={token} onChange={(e) => setToken(e.target.value)} />
          </Campo>
          <button className="primario" disabled={ativar.enviando || !token.trim()}>
            Validar licença offline
          </button>
          <Erro erro={ativar.erro} />
        </form>
      ) : (
        <p>Emissor comercial não configurado. Nenhuma ativação é necessária.</p>
      )}
      <Erro erro={erro} />
    </section>
  );
}

function Telemetria() {
  const [dados, setDados] = useState<{
      habilitada: boolean;
      contagens: { dia: string; evento: string; quantidade: number }[];
    } | null>(null),
    [erro, setErro] = useState<unknown>(null);
  const carregar = useCallback(
    () => api<NonNullable<typeof dados>>('GET', '/api/telemetria').then(setDados, setErro),
    []
  );
  useEffect(() => {
    void carregar();
  }, [carregar]);
  const envio = useEnvio((commandId, habilitada: boolean) =>
    api('POST', '/api/telemetria', { commandId, habilitada })
  );
  return (
    <section className="cartao">
      <HelpHeading help="telemetria">Estatísticas de uso opcionais</HelpHeading>
      <p>
        Desativadas por padrão. Quando habilitadas, guardam apenas contagens diárias de requisições
        bem-sucedidas em quatro categorias, por até 90 dias. Nenhum envio externo, nome, telefone, IP ou valor
        financeiro é coletado neste recurso. Reenvios podem contar como requisição.
      </p>
      {dados && (
        <button
          className="secundario"
          disabled={envio.enviando}
          onClick={async () => {
            if (!dados.habilitada || window.confirm('Desativar e apagar as estatísticas locais?'))
              if (await envio.enviar(!dados.habilitada)) void carregar();
          }}
        >
          {dados.habilitada ? 'Desativar e apagar estatísticas' : 'Habilitar estatísticas locais'}
        </button>
      )}
      {dados?.habilitada && (
        <ul>
          {dados.contagens.map((c) => (
            <li key={c.dia + c.evento}>
              {c.dia} · {c.evento}: {c.quantidade}
            </li>
          ))}
        </ul>
      )}
      <Erro erro={erro} />
      <Erro erro={envio.erro} />
    </section>
  );
}
