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
  },
  {
    id: 2,
    nome: 'fundacao_operacional',
    sql: `
ALTER TABLE comando ADD COLUMN autor_id INTEGER REFERENCES usuario(id);
ALTER TABLE comando ADD COLUMN payload_hash TEXT;
CREATE TABLE identidade_empresa (id TEXT PRIMARY KEY);
INSERT INTO identidade_empresa(id) VALUES (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))));
CREATE TABLE unidade (id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES identidade_empresa(id));
INSERT INTO unidade(id,empresa_id) SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))),id FROM identidade_empresa;
ALTER TABLE usuario ADD COLUMN global_id TEXT;
UPDATE usuario SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)));
CREATE UNIQUE INDEX usuario_global ON usuario(global_id);
CREATE TRIGGER usuario_global_insert AFTER INSERT ON usuario WHEN NEW.global_id IS NULL BEGIN UPDATE usuario SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) WHERE id=NEW.id; END;
ALTER TABLE tutor ADD COLUMN global_id TEXT;
UPDATE tutor SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)));
CREATE UNIQUE INDEX tutor_global ON tutor(global_id);
CREATE TRIGGER tutor_global_insert AFTER INSERT ON tutor WHEN NEW.global_id IS NULL BEGIN UPDATE tutor SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) WHERE id=NEW.id; END;
ALTER TABLE pet ADD COLUMN global_id TEXT;
UPDATE pet SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)));
CREATE UNIQUE INDEX pet_global ON pet(global_id);
CREATE TRIGGER pet_global_insert AFTER INSERT ON pet WHEN NEW.global_id IS NULL BEGIN UPDATE pet SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) WHERE id=NEW.id; END;
ALTER TABLE servico ADD COLUMN global_id TEXT;
UPDATE servico SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)));
CREATE UNIQUE INDEX servico_global ON servico(global_id);
CREATE TRIGGER servico_global_insert AFTER INSERT ON servico WHEN NEW.global_id IS NULL BEGIN UPDATE servico SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) WHERE id=NEW.id; END;
ALTER TABLE agendamento ADD COLUMN global_id TEXT;
UPDATE agendamento SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)));
CREATE UNIQUE INDEX agendamento_global ON agendamento(global_id);
CREATE TRIGGER agendamento_global_insert AFTER INSERT ON agendamento WHEN NEW.global_id IS NULL BEGIN UPDATE agendamento SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) WHERE id=NEW.id; END;
ALTER TABLE agendamento_status ADD COLUMN global_id TEXT;
UPDATE agendamento_status SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)));
CREATE UNIQUE INDEX agendamento_status_global ON agendamento_status(global_id);
CREATE TRIGGER agendamento_status_global_insert AFTER INSERT ON agendamento_status WHEN NEW.global_id IS NULL BEGIN UPDATE agendamento_status SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) WHERE id=NEW.id; END;
ALTER TABLE auditoria ADD COLUMN global_id TEXT;
UPDATE auditoria SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)));
CREATE UNIQUE INDEX auditoria_global ON auditoria(global_id);
CREATE TRIGGER auditoria_global_insert AFTER INSERT ON auditoria WHEN NEW.global_id IS NULL BEGIN UPDATE auditoria SET global_id=lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))) WHERE id=NEW.id; END;
ALTER TABLE agendamento ADD COLUMN profissional_id INTEGER REFERENCES usuario(id);
CREATE INDEX agenda_profissional ON agendamento(profissional_id,inicio,fim);
CREATE TABLE agendamento_servico (
  agendamento_id INTEGER NOT NULL REFERENCES agendamento(id),
  servico_id INTEGER NOT NULL REFERENCES servico(id),
  preco_centavos INTEGER NOT NULL,
  duracao_min INTEGER NOT NULL,
  PRIMARY KEY(agendamento_id,servico_id)
);
INSERT INTO agendamento_servico(agendamento_id,servico_id,preco_centavos,duracao_min) SELECT id,servico_id,preco_centavos,MAX(1,round((julianday(fim)-julianday(inicio))*1440)) FROM agendamento;
CREATE TABLE atendimento (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))),
  agendamento_id INTEGER NOT NULL UNIQUE REFERENCES agendamento(id),
  check_in TEXT NOT NULL,
  check_out TEXT,
  checklist_entrada TEXT,
  checklist_saida TEXT,
  observacoes TEXT,
  revision INTEGER NOT NULL DEFAULT 1
);
INSERT INTO atendimento(agendamento_id,check_in,check_out)
SELECT a.id,COALESCE((SELECT MIN(s.em) FROM agendamento_status s WHERE s.agendamento_id=a.id AND s.para='check_in'),a.criado_em),CASE WHEN a.status='entregue' THEN (SELECT MAX(s.em) FROM agendamento_status s WHERE s.agendamento_id=a.id AND s.para='entregue') END FROM agendamento a WHERE a.status IN ('check_in','em_banho','em_tosa','pronto','entregue') OR EXISTS(SELECT 1 FROM agendamento_status s WHERE s.agendamento_id=a.id AND s.para='check_in');
CREATE INDEX atendimento_agendamento ON atendimento(agendamento_id);
`
  },
  {
    id: 3,
    nome: 'acerto_atendimento',
    sql: `
CREATE TABLE atendimento_acerto (
 atendimento_id TEXT PRIMARY KEY REFERENCES atendimento(id),
 tipo TEXT NOT NULL CHECK(tipo IN ('dinheiro','pix','cartao','conta_tutor','isento')),
 valor_centavos INTEGER NOT NULL CHECK(valor_centavos>=0),
 usuario_id INTEGER NOT NULL REFERENCES usuario(id),
 em TEXT NOT NULL
);
`
  },
  {
    id: 4,
    nome: 'agenda_recorrente_e_etapas',
    sql: `
ALTER TABLE agendamento_servico ADD COLUMN categoria TEXT;
UPDATE agendamento_servico SET categoria=(SELECT categoria FROM servico WHERE id=servico_id);
ALTER TABLE agendamento ADD COLUMN serie_id TEXT;
CREATE INDEX agenda_serie ON agendamento(serie_id);
`
  },
  {
    id: 5,
    nome: 'dispositivos_lan',
    sql: `
CREATE TABLE convite_dispositivo (
 token_hash TEXT PRIMARY KEY,
 pin_hash TEXT NOT NULL,
 autor_id INTEGER NOT NULL REFERENCES usuario(id),
 expira_em TEXT NOT NULL,
 tentativas INTEGER NOT NULL DEFAULT 0,
 usado_em TEXT
);
CREATE TABLE dispositivo (
 id INTEGER PRIMARY KEY,
 nome TEXT NOT NULL,
 token_hash TEXT NOT NULL UNIQUE,
 criado_em TEXT NOT NULL,
 revogado_em TEXT
);
ALTER TABLE sessao ADD COLUMN dispositivo_id INTEGER REFERENCES dispositivo(id);
`
  },
  {
    id: 6,
    nome: 'anexos_pacotes',
    sql: `
CREATE TABLE atendimento_anexo (
 id TEXT PRIMARY KEY, atendimento_id TEXT NOT NULL REFERENCES atendimento(id),
 tipo TEXT NOT NULL CHECK(tipo IN ('antes','depois','assinatura')), mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png')),
 dados BLOB NOT NULL, signatario TEXT, usuario_id INTEGER NOT NULL REFERENCES usuario(id), em TEXT NOT NULL
);
CREATE INDEX anexo_atendimento ON atendimento_anexo(atendimento_id);
CREATE TABLE pacote (
 id TEXT PRIMARY KEY, pet_id INTEGER NOT NULL REFERENCES pet(id), servico_id INTEGER NOT NULL REFERENCES servico(id),
 preco_centavos INTEGER NOT NULL CHECK(preco_centavos>=0), forma TEXT NOT NULL CHECK(forma IN ('pix','dinheiro','cartao')),
 expira_em TEXT NOT NULL, criado_em TEXT NOT NULL, usuario_id INTEGER NOT NULL REFERENCES usuario(id)
);
CREATE INDEX pacote_pet ON pacote(pet_id,expira_em);
CREATE TABLE pacote_movimento (
 id TEXT PRIMARY KEY, pacote_id TEXT NOT NULL REFERENCES pacote(id),
 tipo TEXT NOT NULL CHECK(tipo IN ('credito','uso')), quantidade INTEGER NOT NULL CHECK(quantidade<>0),
 atendimento_id TEXT UNIQUE REFERENCES atendimento(id), usuario_id INTEGER NOT NULL REFERENCES usuario(id), em TEXT NOT NULL
);
CREATE INDEX pacote_mov_pacote ON pacote_movimento(pacote_id);
ALTER TABLE atendimento_acerto RENAME TO atendimento_acerto_v1;
CREATE TABLE atendimento_acerto (
 atendimento_id TEXT PRIMARY KEY REFERENCES atendimento(id),
 tipo TEXT NOT NULL CHECK(tipo IN ('dinheiro','pix','cartao','conta_tutor','isento','pacote')),
 valor_centavos INTEGER NOT NULL CHECK(valor_centavos>=0), usuario_id INTEGER NOT NULL REFERENCES usuario(id), em TEXT NOT NULL
);
INSERT INTO atendimento_acerto(atendimento_id,tipo,valor_centavos,usuario_id,em) SELECT atendimento_id,tipo,valor_centavos,usuario_id,em FROM atendimento_acerto_v1;
DROP TABLE atendimento_acerto_v1;
`
  },
  {
    id: 7,
    nome: 'mensagens_e_identidade',
    sql: `
CREATE TABLE mensagem_modelo(tipo TEXT PRIMARY KEY CHECK(tipo IN ('pronto','lembrete','retorno')),texto TEXT NOT NULL);
INSERT INTO mensagem_modelo(tipo,texto) VALUES
 ('pronto','Olá, {tutor}! O {pet} já está pronto e cheiroso esperando por você.'),
 ('lembrete','Olá, {tutor}! Lembramos do atendimento de {pet} em {horario}.'),
 ('retorno','Olá, {tutor}! Que tal agendar o próximo atendimento de {pet}?');
`
  },
  {
    id: 8,
    nome: 'erp_comercial',
    sql: `
CREATE TABLE fornecedor(id TEXT PRIMARY KEY,nome TEXT NOT NULL,telefone TEXT,documento TEXT,ativo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE produto(
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  codigo TEXT UNIQUE,
  unidade TEXT NOT NULL CHECK(unidade IN ('un','kg')),
  preco_centavos INTEGER NOT NULL CHECK(preco_centavos>=0),
  minimo INTEGER NOT NULL CHECK(minimo>=0),
  categoria TEXT NOT NULL DEFAULT '',
  marca TEXT NOT NULL DEFAULT '',
  ativo INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE caixa(id TEXT PRIMARY KEY,usuario_id INTEGER NOT NULL REFERENCES usuario(id),aberto_em TEXT NOT NULL,fechado_em TEXT,abertura INTEGER NOT NULL,contado INTEGER,esperado INTEGER);
CREATE UNIQUE INDEX caixa_unico_aberto ON caixa((1)) WHERE fechado_em IS NULL;
CREATE TABLE compra(id TEXT PRIMARY KEY,fornecedor_id TEXT REFERENCES fornecedor(id),em TEXT NOT NULL,usuario_id INTEGER NOT NULL REFERENCES usuario(id),total INTEGER NOT NULL);
CREATE TABLE lote(
  id TEXT PRIMARY KEY,
  produto_id TEXT NOT NULL REFERENCES produto(id),
  compra_id TEXT REFERENCES compra(id),
  codigo TEXT NOT NULL,
  validade TEXT,
  quantidade INTEGER NOT NULL CHECK(quantidade>0),
  custo_centavos INTEGER NOT NULL CHECK(custo_centavos>=0),
  em TEXT NOT NULL
);
CREATE INDEX lote_produto ON lote(produto_id,validade,em);
CREATE TABLE venda(
  id TEXT PRIMARY KEY,
  tutor_id INTEGER REFERENCES tutor(id),
  caixa_id TEXT NOT NULL REFERENCES caixa(id),
  atendimento_id TEXT UNIQUE REFERENCES atendimento(id),
  total INTEGER NOT NULL,
  em TEXT NOT NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  estornado_em TEXT,
  motivo_estorno TEXT
);
CREATE TABLE venda_item(
  id TEXT PRIMARY KEY,
  venda_id TEXT NOT NULL REFERENCES venda(id),
  produto_id TEXT REFERENCES produto(id),
  descricao TEXT NOT NULL,
  quantidade INTEGER NOT NULL,
  preco INTEGER NOT NULL,
  total INTEGER NOT NULL
);
CREATE TABLE estoque_mov(
  id TEXT PRIMARY KEY,
  lote_id TEXT NOT NULL REFERENCES lote(id),
  quantidade INTEGER NOT NULL CHECK(quantidade<>0),
  tipo TEXT NOT NULL,
  origem TEXT NOT NULL,
  motivo TEXT,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  em TEXT NOT NULL
);
CREATE INDEX estoque_lote ON estoque_mov(lote_id);
CREATE INDEX estoque_origem ON estoque_mov(origem);
CREATE TABLE conta(
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK(tipo IN ('receber','pagar')),
  origem TEXT NOT NULL,
  descricao TEXT NOT NULL,
  tutor_id INTEGER REFERENCES tutor(id),
  fornecedor_id TEXT REFERENCES fornecedor(id),
  valor INTEGER NOT NULL CHECK(valor>0),
  vencimento TEXT,
  em TEXT NOT NULL,
  cancelado_em TEXT
);
CREATE INDEX conta_origem ON conta(origem);
CREATE TABLE financeiro_mov(
  id TEXT PRIMARY KEY,
  caixa_id TEXT REFERENCES caixa(id),
  conta_id TEXT REFERENCES conta(id),
  origem TEXT NOT NULL,
  tipo TEXT NOT NULL,
  forma TEXT NOT NULL CHECK(forma IN ('dinheiro','pix','cartao')),
  valor INTEGER NOT NULL CHECK(valor<>0),
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  em TEXT NOT NULL
);
CREATE INDEX financeiro_caixa ON financeiro_mov(caixa_id);
CREATE INDEX financeiro_conta ON financeiro_mov(conta_id);
CREATE INDEX financeiro_origem ON financeiro_mov(origem);
-- Importa recebimentos anteriores sem atribuir a um caixa novo.
INSERT INTO financeiro_mov(id,caixa_id,conta_id,origem,tipo,forma,valor,usuario_id,em) SELECT lower(hex(randomblob(16))),NULL,NULL,'atendimento:'||atendimento_id,'servico',tipo,valor_centavos,usuario_id,em FROM atendimento_acerto WHERE tipo IN ('dinheiro','pix','cartao') AND valor_centavos>0;
INSERT INTO financeiro_mov(id,caixa_id,conta_id,origem,tipo,forma,valor,usuario_id,em) SELECT lower(hex(randomblob(16))),NULL,NULL,'pacote:'||id,'pacote',forma,preco_centavos,usuario_id,criado_em FROM pacote WHERE preco_centavos>0;
INSERT INTO conta(id,tipo,origem,descricao,tutor_id,fornecedor_id,valor,vencimento,em,cancelado_em) SELECT lower(hex(randomblob(16))),'receber','atendimento:'||ac.atendimento_id,'Serviço a receber',p.tutor_id,NULL,ac.valor_centavos,NULL,ac.em,NULL FROM atendimento_acerto ac JOIN atendimento at ON at.id=ac.atendimento_id JOIN agendamento a ON a.id=at.agendamento_id JOIN pet p ON p.id=a.pet_id WHERE ac.tipo='conta_tutor' AND ac.valor_centavos>0;
ALTER TABLE atendimento_acerto RENAME TO atendimento_acerto_v2;
CREATE TABLE atendimento_acerto(
  atendimento_id TEXT PRIMARY KEY REFERENCES atendimento(id),
  tipo TEXT NOT NULL CHECK(tipo IN ('dinheiro','pix','cartao','conta_tutor','isento','pacote','pdv')),
  valor_centavos INTEGER NOT NULL CHECK(valor_centavos>=0),
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  em TEXT NOT NULL
);
INSERT INTO atendimento_acerto(atendimento_id,tipo,valor_centavos,usuario_id,em) SELECT atendimento_id,tipo,valor_centavos,usuario_id,em FROM atendimento_acerto_v2;
DROP TABLE atendimento_acerto_v2;
`
  },
  {
    id: 9,
    nome: 'gestao_comercial',
    sql: `
CREATE TABLE comissao_regra(profissional_id INTEGER PRIMARY KEY REFERENCES usuario(id),bps INTEGER NOT NULL CHECK(bps BETWEEN 0 AND 10000));
CREATE TABLE comissao(
  id TEXT PRIMARY KEY,
  atendimento_id TEXT NOT NULL UNIQUE REFERENCES atendimento(id),
  profissional_id INTEGER NOT NULL REFERENCES usuario(id),
  base_centavos INTEGER NOT NULL,
  bps INTEGER NOT NULL,
  valor_centavos INTEGER NOT NULL,
  em TEXT NOT NULL,
  pago_em TEXT,
  pago_por INTEGER REFERENCES usuario(id)
);
CREATE TABLE servico_insumo(
  servico_id INTEGER NOT NULL REFERENCES servico(id),
  produto_id TEXT NOT NULL REFERENCES produto(id),
  quantidade INTEGER NOT NULL CHECK(quantidade>0),
  PRIMARY KEY(servico_id,produto_id)
);
CREATE TABLE atendimento_custo(atendimento_id TEXT PRIMARY KEY REFERENCES atendimento(id),insumos_centavos INTEGER NOT NULL);
CREATE TABLE fidelidade_mov(
  id TEXT PRIMARY KEY,
  tutor_id INTEGER NOT NULL REFERENCES tutor(id),
  origem TEXT NOT NULL UNIQUE,
  pontos INTEGER NOT NULL CHECK(pontos<>0),
  motivo TEXT NOT NULL,
  em TEXT NOT NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id)
);
CREATE INDEX fidelidade_tutor ON fidelidade_mov(tutor_id);
CREATE TABLE transporte(
  id TEXT PRIMARY KEY,
  agendamento_id INTEGER NOT NULL REFERENCES agendamento(id),
  tipo TEXT NOT NULL CHECK(tipo IN ('busca','entrega')),
  endereco TEXT NOT NULL,
  horario TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK(status IN ('pendente','em_rota','concluido','cancelado')),
  motorista TEXT NOT NULL DEFAULT '',
  observacoes TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1,
  UNIQUE(agendamento_id,tipo)
);
CREATE INDEX transporte_horario ON transporte(horario);
ALTER TABLE estoque_mov ADD COLUMN custo_centavos INTEGER;
ALTER TABLE financeiro_mov ADD COLUMN descricao TEXT;
`
  },
  {
    id: 10,
    nome: 'devolucoes',
    sql: `
CREATE TABLE devolucao(
  id TEXT PRIMARY KEY,
  venda_id TEXT REFERENCES venda(id),
  atendimento_id TEXT REFERENCES atendimento(id),
  em TEXT NOT NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  motivo TEXT NOT NULL,
  total INTEGER NOT NULL CHECK(total>0),
  CHECK((venda_id IS NULL)<>(atendimento_id IS NULL))
);
CREATE INDEX devolucao_venda ON devolucao(venda_id);
CREATE INDEX devolucao_atendimento ON devolucao(atendimento_id);
CREATE TABLE devolucao_item(
  id TEXT PRIMARY KEY,
  devolucao_id TEXT NOT NULL REFERENCES devolucao(id),
  venda_item_id TEXT NOT NULL REFERENCES venda_item(id),
  quantidade INTEGER NOT NULL CHECK(quantidade>=0),
  valor_centavos INTEGER NOT NULL CHECK(valor_centavos>=0),
  custo_centavos INTEGER NOT NULL CHECK(custo_centavos>=0)
);
CREATE INDEX devolucao_item_venda ON devolucao_item(venda_item_id);
CREATE TABLE devolucao_lote(
  id TEXT PRIMARY KEY,
  devolucao_id TEXT NOT NULL REFERENCES devolucao(id),
  movimento_id TEXT NOT NULL REFERENCES estoque_mov(id),
  quantidade INTEGER NOT NULL CHECK(quantidade>0),
  custo_centavos INTEGER NOT NULL CHECK(custo_centavos>=0)
);
CREATE INDEX devolucao_lote_mov ON devolucao_lote(movimento_id);
`
  },
  {
    id: 11,
    nome: 'licenca_opcional',
    sql: `
CREATE TABLE licenca_local(id INTEGER PRIMARY KEY CHECK(id=1),token TEXT NOT NULL,em TEXT NOT NULL,usuario_id INTEGER NOT NULL REFERENCES usuario(id));
`
  },
  {
    id: 12,
    nome: 'escala_telemetria_local',
    sql: `
CREATE TABLE profissional_escala(profissional_id INTEGER PRIMARY KEY REFERENCES usuario(id));
CREATE TABLE profissional_horario(
  profissional_id INTEGER NOT NULL REFERENCES profissional_escala(profissional_id) ON DELETE CASCADE,
  dia INTEGER NOT NULL CHECK(dia BETWEEN 0 AND 6),
  inicio INTEGER NOT NULL CHECK(inicio>=0),
  fim INTEGER NOT NULL CHECK(fim<=1440 AND fim>inicio),
  PRIMARY KEY(profissional_id,dia,inicio)
);
CREATE TABLE telemetria_config(id INTEGER PRIMARY KEY CHECK(id=1),habilitada INTEGER NOT NULL CHECK(habilitada IN(0,1)));
INSERT INTO telemetria_config(id,habilitada) VALUES(1,0);
CREATE TABLE telemetria_dia(dia TEXT NOT NULL,evento TEXT NOT NULL,quantidade INTEGER NOT NULL CHECK(quantidade>0),PRIMARY KEY(dia,evento));
`
  },
  {
    id: 13,
    nome: 'regularizacao_fiado_pacotes',
    sql: `
CREATE TABLE conta_abatimento(id TEXT PRIMARY KEY,conta_id TEXT NOT NULL REFERENCES conta(id),devolucao_id TEXT NOT NULL UNIQUE REFERENCES devolucao(id),valor INTEGER NOT NULL CHECK(valor>0));
CREATE INDEX conta_abatimento_conta ON conta_abatimento(conta_id);
CREATE TABLE devolucao_pagamento(
  id TEXT PRIMARY KEY,
  devolucao_id TEXT NOT NULL REFERENCES devolucao(id),
  movimento_id TEXT NOT NULL REFERENCES financeiro_mov(id),
  valor INTEGER NOT NULL CHECK(valor>0)
);
CREATE INDEX devolucao_pagamento_mov ON devolucao_pagamento(movimento_id);
CREATE TABLE pacote_reembolso(
  id TEXT PRIMARY KEY,
  pacote_id TEXT NOT NULL REFERENCES pacote(id),
  quantidade INTEGER NOT NULL CHECK(quantidade>0),
  valor INTEGER NOT NULL CHECK(valor>=0),
  motivo TEXT NOT NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuario(id),
  em TEXT NOT NULL
);
CREATE INDEX pacote_reembolso_pacote ON pacote_reembolso(pacote_id);
`
  },
  {
    id: 14,
    nome: 'indices_paginacao',
    sql: `
CREATE INDEX IF NOT EXISTS produto_nome_id ON produto(nome COLLATE NOCASE,id);
CREATE INDEX IF NOT EXISTS tutor_nome_id ON tutor(nome COLLATE NOCASE,id);
CREATE INDEX IF NOT EXISTS pet_nome_id ON pet(nome COLLATE NOCASE,id);
CREATE INDEX IF NOT EXISTS venda_em_id ON venda(em DESC,id DESC);
CREATE INDEX IF NOT EXISTS financeiro_em_id ON financeiro_mov(em DESC,id DESC);
CREATE INDEX IF NOT EXISTS conta_em_id ON conta(em DESC,id DESC);
CREATE INDEX IF NOT EXISTS estoque_mov_em_id ON estoque_mov(em DESC,id DESC);
CREATE INDEX IF NOT EXISTS comissao_em_id ON comissao(em DESC,id DESC);
CREATE INDEX IF NOT EXISTS transporte_horario_id ON transporte(horario,id);
CREATE INDEX IF NOT EXISTS fidelidade_tutor_em ON fidelidade_mov(tutor_id,em DESC,id DESC);
CREATE INDEX IF NOT EXISTS agendamento_pet_inicio ON agendamento(pet_id,inicio DESC,id DESC);
`
  },
  {
    id: 15,
    nome: 'fotos_pet_produto',
    sql: `
ALTER TABLE pet ADD COLUMN foto BLOB;
ALTER TABLE produto ADD COLUMN foto BLOB;
`
  },
  {
    id: 16,
    nome: 'favoritos_pdv_operador',
    sql: `
CREATE TABLE pdv_favorito(usuario_id INTEGER NOT NULL REFERENCES usuario(id) ON DELETE CASCADE, produto_id TEXT NOT NULL REFERENCES produto(id) ON DELETE CASCADE, PRIMARY KEY(usuario_id,produto_id));
`
  },
  {
    id: 17,
    nome: 'cadastros_operacionais_ui',
    sql: `
ALTER TABLE tutor ADD COLUMN cpf TEXT;
CREATE INDEX tutor_cpf_idx ON tutor(cpf);
CREATE TABLE estacao(
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL COLLATE NOCASE UNIQUE,
  tipo TEXT NOT NULL CHECK(tipo IN ('banheira','mesa','secador','outro')),
  ativa INTEGER NOT NULL DEFAULT 1 CHECK(ativa IN(0,1))
);
ALTER TABLE agendamento ADD COLUMN estacao_id INTEGER REFERENCES estacao(id);
CREATE INDEX agendamento_estacao_intervalo ON agendamento(estacao_id,inicio,fim);
CREATE TABLE pet_vacina(
  id INTEGER PRIMARY KEY,
  pet_id INTEGER NOT NULL REFERENCES pet(id),
  nome TEXT NOT NULL,
  aplicacao TEXT NOT NULL,
  proxima TEXT,
  observacoes TEXT,
  criado_por INTEGER NOT NULL REFERENCES usuario(id),
  criado_em TEXT NOT NULL,
  arquivada_em TEXT
);
CREATE INDEX vacina_pet ON pet_vacina(pet_id,aplicacao);
CREATE INDEX vacina_proxima ON pet_vacina(proxima) WHERE arquivada_em IS NULL;
CREATE TABLE lembrete_config(id INTEGER PRIMARY KEY CHECK(id=1),dias_banho INTEGER NOT NULL CHECK(dias_banho BETWEEN 1 AND 365),dias_vacina INTEGER NOT NULL CHECK(dias_vacina BETWEEN 0 AND 90));
INSERT INTO lembrete_config(id,dias_banho,dias_vacina) VALUES(1,60,30);
`
  },
  {
    id: 18,
    nome: 'reservas_por_etapa',
    sql: `
CREATE TABLE reserva_estacao(
  agendamento_id INTEGER NOT NULL REFERENCES agendamento(id),
  etapa TEXT NOT NULL CHECK(etapa IN ('em_banho','em_secagem','em_tosa')),
  estacao_id INTEGER NOT NULL REFERENCES estacao(id),
  inicio_min INTEGER NOT NULL CHECK(inicio_min>=0),
  duracao_min INTEGER NOT NULL CHECK(duracao_min>0),
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL CHECK(fim>inicio),
  PRIMARY KEY(agendamento_id,etapa)
);
CREATE INDEX reserva_estacao_intervalo ON reserva_estacao(estacao_id,inicio,fim);
`
  },
  {
    id: 19,
    nome: 'excecoes_calendario',
    sql: `
CREATE TABLE calendario_excecao(
  id INTEGER PRIMARY KEY,
  profissional_id INTEGER REFERENCES usuario(id),
  motivo TEXT NOT NULL,
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,
  criado_por INTEGER NOT NULL REFERENCES usuario(id),
  criado_em TEXT NOT NULL,
  CHECK(inicio < fim)
);
CREATE INDEX calendario_excecao_intervalo ON calendario_excecao(inicio, fim);
CREATE INDEX calendario_excecao_profissional ON calendario_excecao(profissional_id, inicio, fim);
`
  }
];
