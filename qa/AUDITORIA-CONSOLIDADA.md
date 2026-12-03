# Auditoria consolidada — UI-0 a UI-8 e correções operacionais

Data: 03/12/2026. PR #16, branch isolada. Não autoriza merge nem publicação.

## Escopo e método

Revisão do roadmap UI e contrato UX, rotas do servidor, migração, código de agenda, PDV, perfil, atualizador, relatórios e evidência visual Chromium. A cobertura automatizada não equivale a auditoria exaustiva de segurança ou homologação física.

## Correções e evidências

| Área          | Correção ou verificação                                                                                                    | Evidência                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Dados         | Migração 17 aditiva; backup pré-migração; CPF, vacinas, estações, lembretes                                                | Testes de migração 16→17, registros e invariantes                                                  |
| Agenda        | Reserva de estação, conflito, recorrência e reagendamento; timeline por estação                                            | Testes de servidor; agenda em lista, jornada, semana e mês capturada                               |
| Carteira      | Cadastro, edição, arquivamento, próxima dose e alerta                                                                      | Testes de dose mais recente; ficha PDF                                                             |
| Busca         | CPF, homônimos, prioridade numérica e expansão até 100 por categoria                                                       | Testes de servidor e busca Chromium                                                                |
| PDV           | Carrinho preservado entre módulos; inclusão compartilhada; atalhos                                                         | Smoke com navegação, venda e entrega                                                               |
| PWA           | Perfil banhista real, reconexão offline e fluxo até pronto, sem entrega financeira                                         | Teste Playwright                                                                                   |
| API           | Verificação de ausência de sessão nas rotas estáticas enumeradas; fotos e relatório autenticam antes de validar parâmetros | Teste de servidor; não substitui matriz de autorização de todas as operações                       |
| PDF           | Comprovante, ficha, OS; fonte Nunito OFL embutida localmente                                                               | Renderização Poppler no QA anterior à fonte; nova suíte unitária aprovada após correção de caminho |
| Atualização   | Canal comercial isolado; manifesto, blockmap, hashes; confirmação e backup                                                 | Testes de seleção da release; empacotamento anterior aprovado                                      |
| Exportação    | CPF em modelos de tutores, vacinas e estações na exportação administrativa                                                 | Código e suíte unitária                                                                            |
| Design system | Vite não intercepta api.ts; laboratório funciona                                                                           | QA aprovado antes da mudança PDF                                                                   |

QA integral aprovado: https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/47161043380 — 89 testes unitários, 2 cenários E2E, build, laboratório e capturas. Artefato https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/47161043380/artifacts/15754171521 (antes da incorporação Nunito ao PDF).
Nova revisão 3bf8084bd56df05f324c38cda2f3e5dc8f049ce2: https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/47162482534. Lint, tipos, 89 testes e build aprovados na consulta; E2E, renderização final e instalador sujeitos ao resultado desse run.

## Inspeção visual

Foram revisadas as 49 imagens do artefato anterior: entrada, guia, busca, hoje, agenda, perfil, tutores, PDV, estoque, financeiro, gestão, exportações, táxi dog, equipe, pareamento, laboratório e documentos. As telas operacionais usam informação real do banco fictício isolado; formulários de gestão permanecem densos. As imagens de tutores, serviços e visão geral em particular registraram carregamento inicial, portanto não comprovam o estado final. Não foi realizada comparação pixel a pixel de toda a baseline nem teste completo de ausência de mascote. A captura de agenda por estação precisa de dados demonstrativos com reservas atribuídas. A versão móvel mantém navegação superior, divergindo da navegação inferior prevista no contrato.

## Limites e bloqueios de aceite

- A nova estação reserva um recurso para toda a duração do atendimento; não há alocação de múltiplos recursos por subetapa. Secagem não ganhou estado artificial; é um tipo de estação. A decisão preserva transições atuais.
- Vacinas registram informações fornecidas pela loja, sem prescrever doses. CPF opcional e local, com validação.
- Limite de 100 resultados de busca por categoria; lembretes resumidos no painel.
- Clientes com edição comercial antiga, cujo atualizador estava desativado, precisam instalar uma versão de transição manualmente; atualização real entre versões comerciais, cancelamento, interrupção e preservação do banco em Windows não homologados.
- Sem teste físico de impressoras, balanças/HID, Android/iOS, rede local instável, restauração em máquina de cliente.
- Sem auditoria manual integral de acessibilidade WCAG 2.2 AA, contraste e navegação por teclado em todos os controles, ou pentest completo.
- A captura não é garantia de preservação de toda regra de negócio. Não marcar itens de roadmap sem evidência específica.
- Core permanece local, sem serviços pagos obrigatórios. Nenhuma release foi publicada.

Estado de aceite: **não homologado para publicação** até os bloqueios aplicáveis serem resolvidos.

## Consolidação dos PRs #11, #13–#17

QA anterior ao merge: [UI final, reservas e mobile](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/47167474362) aprovado (inclui Playwright, PDFs e laboratório). [Volume na branch própria](https://github.com/nutricionistaalmeidavh-spec/PetShop/actions/runs/47168491334) aprovado. A integração incorpora consentimento único, progresso, seleção de canal gratuito/comercial e testes de falha do PR #11; preserva a validação de manifesto comercial existente. Incorpora os testes de volume do PR #17 com seletores compatíveis com a nova navegação e PDV persistente. A nova CI integrada é necessária; homologação física permanece não comprovada.
