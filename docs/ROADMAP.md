# Roadmap técnico — ArtiSys PetShop

Escopo: desenvolvimento, operação, segurança, qualidade, instalação e manutenção do sistema. Núcleo local, self-hosted, sem serviços pagos obrigatórios. Landing page, anúncios, campanhas, materiais promocionais, publicação em marketplaces e definição de estratégia comercial não são entregas deste projeto. Licenciamento comercial e telemetria são decisões opcionais separadas, não bloqueiam a entrega técnica. Documentação operacional e screenshots para QA permanecem no escopo.

A reformulação visual da interface está em [`ROADMAP-UI.md`](ROADMAP-UI.md).

Este documento consolida o roadmap após o merge P0–P3 do PR #2 (385e8c0). Estado em 05/12/2026: a `main` está na versão 0.2.1 com os PRs #1 a #18 mergeados; o que resta de P0–P3 é homologação física e auditoria de acessibilidade, descritas em [`HOMOLOGACAO-WINDOWS.md`](HOMOLOGACAO-WINDOWS.md). Marque [x] somente para código entregue com validação automatizada correspondente; homologação física é separada. O histórico anterior permanece no Git.

## P0 — Fundação

- [x] Monorepo pnpm, Electron, React, API local, SQLite e migrations aditivas.
- [x] CI GitHub Actions: typecheck, testes, build e E2E.
- [x] Login seguro, RBAC, auditoria, limite de tentativas, idempotência e controle de concorrência.
- [x] Identidade global, empresa/unidade inicial e isolamento por banco de cada instalação.
- [x] Cadastro, edição e arquivamento de tutores/pets, cadastro de serviços e preservação do histórico.
- [x] Backup manual/automático, restauração validada da mesma empresa, cópia anterior à restauração.
- [x] Pipeline NSIS Windows e smoke do executável empacotado.
- [ ] Homologar instalação/atualização real no Windows, incluindo preservação de dados e consentimento de download/instalação (auto-update implementado, ainda não homologado). Roteiro em [`HOMOLOGACAO-WINDOWS.md`](HOMOLOGACAO-WINDOWS.md).
- [x] ESLint de corretude no CI; correções de rótulos acessíveis e prevenção de cliques duplos.
- [ ] Auditoria abrangente de acessibilidade e consistência visual.
- [x] Catálogo ArtiSys conferido e versões registradas em `artisys-modules.lock.json`; verificador de licença vendorizado e parser serial adaptado. Demais módulos avaliados, sem reescrita gratuita.

## P1 — Operação de banho e tosa

- [x] Agenda, múltiplos serviços, profissionais, prevenção de conflito, recorrência, reagendamento e máquina de estados.
- [x] Ordem de serviço, checklist, histórico, fotos antes/depois e assinatura manuscrita.
- [x] Painel operacional, pacotes pré-pagos, baixa de sessões e expiração.
- [x] PWA LAN HTTPS com QR/PIN, convite de uso único, login individual e revogação.
- [x] Modelos WhatsApp para pet pronto, lembrete e retorno (envio confirmado pelo operador).
- [x] Escala semanal opcional com turnos, validação de novos horários e indicador de ocupação pela escala atual.
- [x] Grade semanal por horários, eventos simultâneos em faixas, mês civil com semanas completas, navegação e criação por horário/dia; filtros e detalhes reutilizam os fluxos existentes.
- [x] Exceções de calendário: feriados e bloqueios pontuais por unidade ou profissional, dia inteiro ou faixa de horário, impedindo novos agendamentos e sinalizando a agenda.
- [x] Fila local de estados operacionais vinculada à instalação e ao operador, com teste E2E de reconexão.
- [ ] Homologação em rede física instável e cenários ampliados de conflito; fila limitada à sessão aberta, financeiro exige conexão.
- [ ] Homologar PWA e pareamento em Android/iOS reais com certificado confiável.

## P2 — ERP comercial

- [x] Produtos, categorias, marcas, fornecedores, compras, estoque por movimentos, lotes, validade e FEFO.
- [x] Ração fracionada em gramas, digitação de peso e leitor HID.
- [x] PDV misto de produtos/serviços, pagamentos manuais mistos, caixa, sangria, suprimento, fechamento.
- [x] Fiado, contas a pagar/receber, baixas, despesas e fluxo financeiro.
- [x] Estorno integral de produtos, devoluções parciais por lote e reembolso de serviço pago.
- [x] CSV e XLSX com modelos, prévia, erros por linha, rejeição de duplicatas e importação transacional.
- [x] Leitura serial opcional de saída textual kg/g, escolha de porta e confirmação do peso.
- [ ] Homologar modelos físicos e protocolos específicos; digitação manual permanece disponível.
- [x] Regularização de fiado de vendas/serviços: abatimento antes de reembolso, alocação por pagamento original e reversão de fidelidade. Cancelamento proporcional de sessões de pacote não utilizadas.
- [ ] Conciliação de adquirentes e reembolsos automáticos via integrações opcionais.
- [ ] Homologar impressão 58/80 mm, comprovantes e etiquetas em periféricos reais (impressão pelo sistema já implementada); avaliar driver térmico dedicado.
- [x] Impressão da ordem de serviço e dos indicadores, com opção de salvar PDF pelo diálogo.
- [x] PDFs A4 dedicados com paginação e download direto (agenda, financeiro, estoque atual, comissões, vendas e OS). Anexos da OS permanecem armazenados no sistema.

## P3 — Gestão avançada e qualidade

- [x] Dashboard com dados reais, produtividade e margem bruta de produtos.
- [x] Comissões por profissional com percentual congelado e registro de pagamento.
- [x] Consumo de insumos por serviço, CRM, inatividade, fidelidade e previsão de recompra por histórico.
- [x] Táxi dog vinculado aos atendimentos.
- [x] Guia inicial e manual operacional atualizados com limites dos fluxos.
- [x] Regressões automatizadas ampliadas (restauração, sincronização móvel, ERP, XLSX, devoluções, escala e opt-in).
- [ ] Auditoria visual e acessibilidade abrangentes em dispositivos físicos.
- [ ] Homologação de versão estável, sem exigir publicação comercial, landing ou anúncio.

## P4 — Expansões técnicas futuras

- [ ] Clínica veterinária (consulta, vacinas, receita em PDF).
- [ ] Hotel/creche (baias, diárias e acompanhamento).
- [ ] Portal do tutor, agendamento externo e sincronização opcional.
- [ ] Multiunidade e multiempresa em banco compartilhado, com isolamento real.
- [ ] Integração WhatsApp automática, Pix/conciliação e TEF opcionais.
- [ ] Previsão de demanda transparente e assistente IA opcional.

## Evidência da consolidação P0–P3

- [CI aprovado: 42 testes e 2 E2E, typecheck e build](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/46745978151) na consolidação original. A `main` hoje roda lint, formatação, tipos, testes, build e E2E a cada push; a contagem de testes unitários está acima de 100.
- [NSIS e smoke Windows aprovados](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/46745978171).
- Limites: fila offline restrita a estados operacionais; XLSX lê a primeira folha e rejeita fórmulas; assinatura manuscrita não é assinatura digital certificada; pagamentos são registros manuais. Nenhuma homologação física deve ser inferida dos testes automatizados.

## Complementos do PR #3

- Licença Ed25519 opcional, verificada offline com chave pública do emissor, sem bloqueio do núcleo. Configuração do emissor comercial não provisionada.
- Estatísticas locais opt-in, sem transmissão externa, desativadas por padrão, com exclusão das contagens ao desativar. Expurgo por janela de 90 dias na coleta.
- [CI com lint e teste de reconexão](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/46747142132) e [NSIS](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/46747142383) aprovados antes da inclusão das escalas e opt-in; validação do head deve ser consultada no PR #3.

## Saneamento técnico

- Colunas explícitas em INSERTs e migrações; teste automatizado contra regressão (`apps/desktop/test/sql-colunas.test.ts`).
- QR por qrcode, XLSX por ExcelJS, validação de arquivos preservada.
- Listas paginadas com total, busca no servidor e índices; indicadores com recorte explícito.
- ESLint e Prettier integrados ao workspace e CI, com formatação isolada.

## Dívida técnica conhecida (05/12/2026)

Nenhum destes itens bloqueia a operação, mas todos aumentam o custo de cada alteração futura:

- Telas muito grandes: `Comercial.tsx` (1.720 linhas) e `Agenda.tsx` (1.631 linhas) concentram dezenas de estados locais. A divisão por sub-tela está em andamento e deve continuar a cada novo recurso dessas áreas.
- Regra de negócio acoplada ao SQL: `packages/domain` tem pouco mais de 170 linhas, enquanto comissão, devolução e fechamento vivem nas rotas (`erp.ts`, `gestao.ts`, `devolucoes.ts`). Cada regra nova deve nascer em `domain`, com teste sem banco.
- SQL legível: as consultas antigas ficam em uma única linha longa. Novas consultas usam template literal multilinha, como em `migrations.ts`.
