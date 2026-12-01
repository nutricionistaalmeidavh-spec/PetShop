# Roadmap

Marque `[x]` somente com código + teste no CI. Homologação em loja real é item separado.

## P0 Fundação
- [x] Monorepo pnpm: `apps/desktop`, `apps/pwa`, `packages/contracts`, `packages/domain`
- [x] CI GitHub Actions: typecheck, test, build, E2E
- [ ] Lint (ESLint) no CI
- [x] Electron endurecido (contextIsolation, sandbox, sem nodeIntegration, navegação restrita ao servidor local, instância única)
- [ ] Instalador NSIS (electron-builder) + electron-updater
- [ ] Homologar o app Electron no Windows
- [x] SQLite (`node:sqlite`) com migrations versionadas e aditivas
- [x] Primeiro acesso seguro: cria administrador só em localhost, senha 12+, sem usuário padrão
- [x] Login, perfis (RBAC no backend), auditoria de ações
- [ ] Limite de tentativas de login
- [x] Backup manual (cópia consistente do banco)
- [ ] Backup automático, restauração e backup antes de cada atualização
- [x] Cadastro de tutores e pets (com busca, paginação, índices)
- [ ] Editar e arquivar tutor e pet
- [x] Cadastro de serviços com preço/duração por porte
- [x] Agenda do dia com máquina de estados, check-in, cancelamento com motivo e aviso por WhatsApp
- [ ] Visão de semana e por profissional
- [ ] Importação CSV/XLSX de tutores/pets/produtos com prévia e erro por linha; exportação CSV/XLSX/PDF
- [x] Estados vazios que orientam
- [ ] Onboarding/tour opcional
- [ ] Adotar shadcn/ui + Radix nos componentes (hoje CSS próprio com os tokens do DESIGN.md)
- [x] Playwright smoke: primeiro acesso → cadastrar tutor e pet → agendar banho → entregar

## P1 Operação
- [ ] PDV: produtos + serviços do atendimento na mesma venda; atalhos F2/F3/F6/F8; leitor de código de barras
- [ ] Ração a granel por peso (balança serial quando disponível; digitação manual sempre)
- [ ] Estoque por ledger: entrada, ajuste com motivo, perda, alerta de mínimo
- [ ] Caixa: abertura, sangria, suprimento, fechamento com conferência
- [ ] Conta do tutor (fiado) com extrato
- [ ] Pacotes de banho: venda, saldo, uso automático no check-out, expiração
- [ ] PWA na LAN com pareamento QR + PIN e HTTPS: tela do banhista (fila do dia, status, checklist, fotos antes/depois)
- [ ] Aviso "pet pronto" e lembretes (vacina, próximo banho) via link WhatsApp com modelos
- [ ] Impressão: cupom não fiscal 58/80 mm, comprovante de atendimento, etiqueta
- [ ] Dashboard com dados reais (atendimentos do dia, faturamento, ocupação da agenda) e relatórios
- [ ] Atualização automática com aviso e autorização explícita
- [ ] Outbox para comandos feitos no PWA sem conexão momentânea

## P2 Comercial
- [ ] Licenciamento ArtiSys (edição livre x comercial, trial 72 h, licença ativa não cai por falta de rede)
- [ ] Comissões por profissional e relatório de produtividade
- [ ] Táxi dog: rota do dia, busca/entrega no agendamento
- [ ] Consumo interno de insumos por serviço
- [ ] Telemetria opt-in, pseudonímica, com allowlist
- [ ] Manual do cliente, landing `artisys.dev/petshop`, screenshots com dados fictícios, anúncio Mercado Livre

## P3 Diferenciais
- [ ] Módulo Clínica (consulta, vacinas, receita em PDF)
- [ ] Módulo Hotel/Creche (baias, diárias, medicação com horários)
- [ ] Portal online do tutor para agendamento (Cloudflare Workers + D1), sincronizado com a agenda local
- [ ] Integração WhatsApp automática (opcional)
- [ ] Programa de fidelidade
- [ ] Assistente IA opcional (resumo do dia, sugestão de reposição)

## P4 Escala
- [ ] Multiunidade com isolamento real
- [ ] Previsão de demanda de agenda e estoque (transparente, sem caixa-preta)
- [ ] Integrações Pix (OFX/conciliação) e TEF

## Rodada incremental P0/P1 — branch chatgpt/p0-p1-operacao

- Código entregue para identidade global aditiva, empresa/unidade inicial, vínculo com profissional, múltiplos serviços e snapshots de preços/duração, conflito de horários por pet/profissional, ordem separada, checklist textual e histórico, confirmação de acerto na entrega e proteção de login e idempotência.
- Agenda: filtros por profissional e períodos de 1/7/30 dias, atualização periódica. Ainda não é calendário em grade nem PWA.
- Acerto é registro operacional, não PDV, caixa, ledger financeiro ou crédito do tutor. Não confundir com conciliação real.
- Empresa/unidade e UUIDs são preparação estrutural; ainda não há isolamento multitenant real nem sincronização.
- LAN permanece bloqueada até HTTPS e pareamento. Consentimento de WhatsApp não pré-selecionado.
- Pendentes: backup/restauração, instalador e auto-update, CRUD completo, fotos e assinatura, regras de etapas por serviço, recorrência, pacotes, PWA, painel dedicado e homologação Windows. Itens originais só devem ser marcados após CI e revisão.

Complemento: edição e arquivamento de tutores/pets com preservação do histórico, nascimento e observações, bloqueio de arquivamento com atendimentos ativos; backup diário com verificação SQLite. Restauração ainda pendente.

Complemento: recorrência em lotes de até 12 (semanal, quinzenal, quatro semanas), reagendamento e atribuição antes do check-in, categorias congeladas na contratação e etapas obrigatórias para banho/tosa. Períodos de agenda continuam em lista, não calendário em grade.

Rodada adicional: PWA compartilhado com manifest/service worker de indisponibilidade, listener HTTPS opcional na LAN, QR Code gerado localmente, PIN separado, expiração/uso único, revogação e sessão por dispositivo. Certificado confiável é provisionado pelo operador; sem outbox offline ainda. Homologação física pendente.

Complemento: painel por status, registros fotográficos (JPEG/PNG, tamanho e quantidade limitados) e assinatura manuscrita identificada, armazenados no SQLite para incluir no backup; venda local de pacote de um serviço, ledger de crédito/uso e validade, baixa atômica no checkout. Não inclui PDV/estornos de pacote nem assinatura digital certificada.

Complemento: restauração programada pelo administrador com validação da mesma empresa, integridade SQLite e backup anterior; aplica no próximo início e invalida sessões/dispositivos. Pipeline Windows NSIS separado com smoke do executável, verificação de atualizações sem download/instalação automática e backup pré-update. Publicação e homologação física permanecem separadas.

Complemento: modelos editáveis de WhatsApp (pet pronto, lembrete e retorno), identidade de empresa/unidade retornada após autenticação e teste de restauração cruzada rejeitada. Cada instalação é um tenant isolado por banco; não há compartilhamento multitenant em um banco único. Falha de certificado/rede não impede operação local.

QA adicional: teste Playwright em Chromium com viewport móvel, servidor HTTPS real, certificado de teste validado por Node e revogação no navegador. O instalador usa builder em caminho curto para evitar limitação do NSIS no Windows.

Configuração do certificado, IP e porta também disponível na interface do administrador; ativação/desativação após reiniciar. Chave privada permanece no diretório local e não é retornada pela API.

## Rodada P2/P3 consolidada (ERP)
Implementação incremental: produtos, fornecedores, lotes/validade, estoque FEFO em unidades/gramas, compra, PDV misto com atendimento pronto, caixa, fiado e contas, estorno integral de produto, despesas e comprovante não fiscal. Integração dos pagamentos de atendimento e pacote anteriores e futuros ao ledger. Sem TEF nem emissão fiscal; pagamentos são confirmação manual. Interface comercial inicial com leitor HID e digitação de peso. Aguardando CI da rodada.

Gestão avançada: comissão congelada na entrega, pagamento de comissão, consumo de insumos configurado por serviço, fidelidade por recebimento com resgate manual e reversão no estorno, CRM/segmentação, média de recompra, táxi dog por horário e status, dashboard financeiro, estoque e produtividade, exportação CSV. Política inicial: 1 ponto por R$ recebido por operação; comissão sobre preço do serviço, pacote proporcional; não é contabilidade fiscal. Clínicas, hotel, portal externo e IA ficam no P4 consolidado. Sem dependências pagas.

QA P2/P3: fluxo comercial pelo navegador integrado ao smoke existente (cadastro de ração, lote, caixa, venda fracionada e mista, comprovante, dashboard). Pendências: balança serial, estorno parcial/serviço, reconciliação de adquirentes, etiquetas, importação XLSX/CSV, emissão PDF dedicada, onboarding e auditoria visual. Licenciamento e telemetria não ativados; definição comercial separada.

Importação CSV de produtos/tutores/pets com modelos, prévia, erros por linha, rejeição de duplicatas e confirmação atômica (até 1000 registros). Reutiliza os escritores de cadastro, sem consentimento automático. XLSX permanece pendente; planilhas podem ser salvas como CSV.

## Fechamento P0–P3 consolidado
- Correções de estoque mínimo zero, acessibilidade, idempotência de UI e origem Electron.
- Fila operacional LAN persistente por instalação e operador, reconciliação automática de estados não financeiros; outros comandos continuam online. Sem cache de informações pessoais nem promessa de operação completa sem servidor.
- Guia de início, calendário por dia, exportação/importação XLSX de primeira folha sem fórmulas, etiquetas e impressão de OS/indicadores/PDF via diálogo.
- Devolução parcial de produtos com retorno aos lotes originais, reembolso de serviços pagos, ajuste de pontos e margem. Fiado com baixas e pacotes precisam de regularização específica; não há refund automático em adquirentes. Comissões de serviço executado não são canceladas pelo reembolso.
- Leitura serial Web Serial de saída textual kg/g, confirmação manual e seleção de porta. Homologação física e protocolos específicos permanecem pendentes.
- Verificador opcional ArtiSys Ed25519 offline, vinculado à instalação. Núcleo livre sem trial obrigatório; emissor central/planos ainda não provisionados. Sem telemetria ativa.
- ESLint de corretude no CI, catálogo ArtiSys verificado. Isolamento atual por banco de instalação; multiempresa compartilhada segue P4. Landing/anúncios dependem de publicação/integração comercial; nenhum deploy de sites externos nesta rodada.

Escala semanal opcional, turnos por profissional e ocupação calculada com a escala atual no fuso São Paulo. Estatísticas locais opt-in com quatro eventos permitidos e expurgo em 90 dias, sem transmissão externa; desativação apaga contagens.
