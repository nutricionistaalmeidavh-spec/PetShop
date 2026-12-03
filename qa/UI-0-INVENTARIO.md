# UI-0 — Inventário de navegação e preservação funcional

Referência: main b4ef35bf0d195b487038c6dddf30fbea8a5fecf0. Os caminhos abaixo são propostas para UI-2; nenhum controle foi movido nesta fase. O menu atual permanece funcional.

| Rota interna | Menu atual  | Permissão de entrada | Destino proposto explícito          | Fluxos a preservar                                                                                                                                        |
| ------------ | ----------- | -------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| agenda       | Agenda      | agenda.ler           | Hoje > Agenda                       | Dia/semana/mês, filtros, criação, recorrência, reagendamento, OS, checklist, anexos, entrega/acerto, pacotes, WhatsApp, fila offline                      |
| tutores      | Tutores     | tutores.ler          | Pets > Tutores e pets               | Busca/paginação, cadastro/edição, arquivo, fotos, histórico, pacotes e reembolso autorizado                                                               |
| pdv          | PDV         | erp.vender           | Vender > PDV                        | Caixa, busca/código, balança, quantidade fracionada, favoritos, catálogo, tutor, atendimento pronto, pagamentos, comprovante, vendas e estorno autorizado |
| estoque      | Estoque     | erp.gerenciar        | Gestão > Estoque                    | Produtos, etiquetas, fotos, fornecedores, lotes, compras, entradas e saídas, alertas                                                                      |
| financeiro   | Financeiro  | erp.vender           | Gestão > Financeiro; Vender > Caixa | Suprimento, sangria, fechamento, contas, recebimentos e controles administrativos                                                                         |
| transporte   | Táxi dog    | erp.vender           | Gestão > Táxi dog                   | Busca e entrega, rotas e motorista                                                                                                                        |
| gestao       | Visão geral | gestao.ler           | Gestão > Indicadores                | Indicadores, relatórios PDF, comissões, insumos, escalas, CRM/fidelidade, importação/exportação                                                           |
| servicos     | Serviços    | agenda.ler           | Gestão > Serviços                   | Catálogo, preços e duração por porte; edição exige servicos.gerenciar                                                                                     |
| sistema      | Equipe      | usuarios.gerenciar   | Gestão > Equipe e sistema           | Usuários, backup/restauração, pareamento, HTTPS e licença                                                                                                 |

## Acesso por perfil

Admin: todas as nove entradas. Recepção: Táxi dog, PDV, Financeiro, Agenda, Tutores e Serviços. Banhista: Agenda e Serviços (somente leitura de serviços). A área Gestão deve aparecer se **qualquer** destino permitido estiver disponível, não apenas com gestao.ler. Não ampliar permissões no backend. Atalhos de ajuda, logout, licença, pareamento e fila de sincronização permanecem.

## Atalhos reais no PDV

- F2: foco na busca/código de barras.
- F3: foco na quantidade.
- F6: foco no pagamento.
- F8: finalizar venda, obedecendo validações vigentes.

Os atalhos descritos em UX-CONTRACT.md precisam refletir os atuais; não trocar seus significados no redesign. Ctrl+K será adicional.

## Guardas para próximas fases

- Gestão com lista de destinos explícita; busca global não é substituta da navegação.
- Endpoint agregador somente leitura é uma exceção planejada ao congelamento do backend: reutilizar autorização, índices e paginação; sem revelar dados fora do perfil. CPF só se houver campo real.
- Jornada usa estados reais; não inventar secagem, vacinação ou indicadores. Arrastar não ignora confirmação de entrega/acerto nem fila offline.
- Manter tabela densa, grades de agenda, atalhos, ajuda contextual, formulários, modais e links de impressão.
- Não alterar atualizador, edição comercial, licenciamento, secrets, diretório de dados ou migrações.
- QA de UI-0: capturas Chromium com dados fictícios em banco isolado, desktop 1440×1000, nove rotas, variações de agenda, ficha do pet, abas gerenciais, primeiro acesso ao guia e login. PWA por perfil e estados de sucesso/erro ainda precisam de referência específica.
