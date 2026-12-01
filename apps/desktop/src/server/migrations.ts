/**
 * Migrations versionadas e ADITIVAS: nunca apagar coluna/tabela com dados do cliente.
 * Para mudar algo, crie uma nova migration; nunca edite uma já publicada.
 */
export const MIGRATIONS: { id: number; nome: string; sql: string }[] = [
  {
    id: 1,
    nome: 'fundacao',
    sql: `
CREATE TABLE loja (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nome TEXT NOT NULL,
  criado_em TEXT NOT NULL
);

CREATE TABLE usuario (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  login TEXT NOT NULL UNIQUE COLLATE NOCASE,
  senha_hash TEXT NOT NULL,
  perfil TEXT NOT NULL CHECK (perfil IN ('admin','recepcao','banhista')),
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL
);

CREATE TABLE sessao (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  expira_em TEXT NOT NULL,
  criado_em TEXT NOT NULL
);
CREATE INDEX sessao_usuario ON sessao(usuario_id);

CREATE TABLE auditoria (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuario(id),
  acao TEXT NOT NULL,
  entidade TEXT NOT NULL,
  entidade_id INTEGER,
  detalhes TEXT,
  em TEXT NOT NULL
);
CREATE INDEX auditoria_em ON auditoria(em);

CREATE TABLE comando (
  command_id TEXT PRIMARY KEY,
  rota TEXT NOT NULL,
  resposta TEXT NOT NULL,
  em TEXT NOT NULL
);

CREATE TABLE tutor (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  telefone TEXT NOT NULL,
  email TEXT,
  observacoes TEXT,
  consentimento_whatsapp_em TEXT,
  arquivado_em TEXT,
  criado_em TEXT NOT NULL
);
CREATE INDEX tutor_nome ON tutor(nome COLLATE NOCASE);
CREATE INDEX tutor_telefone ON tutor(telefone);

CREATE TABLE pet (
  id INTEGER PRIMARY KEY,
  tutor_id INTEGER NOT NULL REFERENCES tutor(id),
  nome TEXT NOT NULL,
  especie TEXT NOT NULL CHECK (especie IN ('cao','gato','outro')),
  raca TEXT,
  porte TEXT NOT NULL CHECK (porte IN ('P','M','G','GG')),
  nascimento TEXT,
  peso_gramas INTEGER,
  temperamento TEXT,
  alergias TEXT,
  observacoes TEXT,
  arquivado_em TEXT,
  criado_em TEXT NOT NULL
);
CREATE INDEX pet_tutor ON pet(tutor_id);
CREATE INDEX pet_nome ON pet(nome COLLATE NOCASE);

CREATE TABLE servico (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL,
  tabela TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL
);

CREATE TABLE agendamento (
  id INTEGER PRIMARY KEY,
  pet_id INTEGER NOT NULL REFERENCES pet(id),
  servico_id INTEGER NOT NULL REFERENCES servico(id),
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,
  preco_centavos INTEGER NOT NULL,
  status TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  observacoes TEXT,
  criado_por INTEGER REFERENCES usuario(id),
  criado_em TEXT NOT NULL
);
CREATE INDEX agendamento_inicio ON agendamento(inicio);
CREATE INDEX agendamento_pet ON agendamento(pet_id);

CREATE TABLE agendamento_status (
  id INTEGER PRIMARY KEY,
  agendamento_id INTEGER NOT NULL REFERENCES agendamento(id),
  de TEXT,
  para TEXT NOT NULL,
  motivo TEXT,
  usuario_id INTEGER REFERENCES usuario(id),
  em TEXT NOT NULL
);
CREATE INDEX agendamento_status_ag ON agendamento_status(agendamento_id);
`
  }
];
