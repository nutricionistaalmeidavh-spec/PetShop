# Roadmap

Marque `[x]` somente com código + teste no CI. Homologação em loja real é item separado.

## P0 Fundação
- [ ] Monorepo pnpm: `apps/desktop`, `apps/pwa`, `packages/contracts`, `packages/domain`
- [ ] CI GitHub Actions: lint, typecheck, test, build
- [ ] Electron endurecido (contextIsolation, sandbox, preload com allowlist)
- [ ] SQLite (`node:sqlite`) com migrations versionadas e aditivas
- [ ] Primeiro acesso seguro: cria administrador só em localhost, senha 12+, sem usuário padrão
- [ ] Login, perfis (RBAC no backend), auditoria de ações
- [ ] Backup automático/manual e restauração; backup antes de cada atualização
- [ ] Cadastro de tutores e pets (com busca, paginação, índices)
- [ ] Cadastro de serviços com preço/duração por porte
- [ ] Agenda de banho e tosa (dia/semana) com máquina de estados e check-in
- [ ] Importação CSV/XLSX de tutores/pets/produtos com prévia e erro por linha; exportação CSV/XLSX/PDF
- [ ] Onboarding opcional e estados vazios que orientam
- [ ] Playwright smoke: primeiro acesso → cadastrar tutor e pet → agendar banho → entregar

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
