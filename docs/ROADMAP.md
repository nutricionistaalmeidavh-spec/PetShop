# Roadmap técnico — ArtiSys PetShop

Escopo: desenvolvimento, operação, segurança, qualidade, instalação e manutenção do sistema. Núcleo local, self-hosted, sem serviços pagos obrigatórios. Landing page, anúncios, campanhas, materiais promocionais, publicação em marketplaces e definição de estratégia comercial não são entregas deste projeto. Licenciamento comercial e telemetria são decisões opcionais separadas, não bloqueiam a entrega técnica. Documentação operacional e screenshots para QA permanecem no escopo.

Este documento consolida o roadmap após o merge P0–P3 do PR #2 (385e8c0). Marque [x] somente para código entregue com validação automatizada correspondente; homologação física é separada. O histórico anterior permanece no Git.

## P0 — Fundação

- [x] Monorepo pnpm, Electron, React, API local, SQLite e migrations aditivas.
- [x] CI GitHub Actions: typecheck, testes, build e E2E.
- [x] Login seguro, RBAC, auditoria, limite de tentativas, idempotência e controle de concorrência.
- [x] Identidade global, empresa/unidade inicial e isolamento por banco de cada instalação.
- [x] Cadastro, edição e arquivamento de tutores/pets, cadastro de serviços e preservação do histórico.
- [x] Backup manual/automático, restauração validada da mesma empresa, cópia anterior à restauração.
- [x] Pipeline NSIS Windows e smoke do executável empacotado.
- [ ] Homologar instalação/atualização real no Windows, incluindo preservação de dados e consentimento de download/instalação (auto-update implementado, ainda não homologado).
- [ ] ESLint no CI e revisão de acessibilidade/consistência dos componentes existentes.
- [ ] Consolidar reuso do catálogo ArtiSys (módulos confirmados, versões pinadas e registro de consumo). Avaliar shadcn/Radix somente se necessário, sem reescrita gratuita.

## P1 — Operação de banho e tosa

- [x] Agenda, múltiplos serviços, profissionais, prevenção de conflito, recorrência, reagendamento e máquina de estados.
- [x] Ordem de serviço, checklist, histórico, fotos antes/depois e assinatura manuscrita.
- [x] Painel operacional, pacotes pré-pagos, baixa de sessões e expiração.
- [x] PWA LAN HTTPS com QR/PIN, convite de uso único, login individual e revogação.
- [x] Modelos WhatsApp para pet pronto, lembrete e retorno (envio confirmado pelo operador).
- [ ] Aperfeiçoar grade semanal/mensal, horários de trabalho, bloqueios e capacidade por profissional; calendário por dia e filtros já implementados.
- [ ] Homologar sincronização móvel em rede instável e testes de conflito; fila local de mudanças operacionais já implementada, limitada a sessão aberta. Operações financeiras exigem conexão.
- [ ] Homologar PWA e pareamento em Android/iOS reais com certificado confiável.

## P2 — ERP comercial

- [x] Produtos, categorias, marcas, fornecedores, compras, estoque por movimentos, lotes, validade e FEFO.
- [x] Ração fracionada em gramas, digitação de peso e leitor HID.
- [x] PDV misto de produtos/serviços, pagamentos manuais mistos, caixa, sangria, suprimento, fechamento.
- [x] Fiado, contas a pagar/receber, baixas, despesas e fluxo financeiro.
- [x] Estorno integral de produtos, devoluções parciais por lote e reembolso de serviço pago.
- [x] CSV e XLSX com modelos, prévia, erros por linha, rejeição de duplicatas e importação transacional.
- [ ] Homologar balança serial (digitação manual permanece disponível).
- [ ] Completar regularização de reembolso de fiado/pacotes e conciliação de adquirentes conforme escopo de pagamento.
- [ ] Homologar impressão 58/80 mm, comprovantes e etiquetas em periféricos reais (impressão pelo sistema já implementada); avaliar driver térmico dedicado.
- [ ] Relatórios PDF dedicados; impressão/salvar PDF pelo navegador disponível.

## P3 — Gestão avançada e qualidade

- [x] Dashboard com dados reais, produtividade e margem bruta de produtos.
- [x] Comissões por profissional com percentual congelado e registro de pagamento.
- [x] Consumo de insumos por serviço, CRM, inatividade, fidelidade e previsão de recompra por histórico.
- [x] Táxi dog vinculado aos atendimentos.
- [ ] Revisão do guia inicial e documentação operacional (guia e manual preliminar implementados).
- [ ] Auditoria visual completa, testes de acessibilidade e fluxos de regressão ampliados, inclusive sincronização e restauração.
- [ ] Homologação de versão estável, sem exigir publicação comercial, landing ou anúncio.

## P4 — Expansões técnicas futuras

- [ ] Clínica veterinária (consulta, vacinas, receita em PDF).
- [ ] Hotel/creche (baias, diárias e acompanhamento).
- [ ] Portal do tutor, agendamento externo e sincronização opcional.
- [ ] Multiunidade e multiempresa em banco compartilhado, com isolamento real.
- [ ] Integração WhatsApp automática, Pix/conciliação e TEF opcionais.
- [ ] Previsão de demanda transparente e assistente IA opcional.

## Evidência da consolidação P0–P3

- [CI aprovado: 42 testes e 2 E2E, typecheck e build](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/46745978151).
- [NSIS e smoke Windows aprovados](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/46745978171).
- Limites: fila offline restrita a estados operacionais; XLSX lê a primeira folha e rejeita fórmulas; assinatura manuscrita não é assinatura digital certificada; pagamentos são registros manuais. Nenhuma homologação física deve ser inferida dos testes automatizados.
