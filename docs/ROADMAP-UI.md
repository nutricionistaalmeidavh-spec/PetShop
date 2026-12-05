# Roadmap de interface — direção "Balcão acolhedor"

Escopo: reformular a **composição visual** do desktop e do PWA do banhista para que a interface seja reconhecível como um produto de petshop, e não como um ERP tematizado. **Backend, regras de negócio, contratos da API, permissões e migrations não mudam.** Nenhuma funcionalidade some: o que sai do menu continua acessível pela busca global ou pela área Gestão.

Este documento complementa o [`ROADMAP.md`](ROADMAP.md) técnico (P0–P4). As fases aqui usam o prefixo **UI-** para não colidir com as fases P. Marque [x] somente quando houver validação automatizada correspondente (unitário, E2E ou captura de tela de QA comparada).

**Estado em 05/12/2026:** UI-0 a UI-8 foram mergeadas na `main` (PRs #13 a #17, versão 0.2.1). O QA visual consolidado da `main` está aprovado, com lint, formatação, tipos, 101 testes unitários, build, E2E e capturas. O único item de interface ainda aberto é a auditoria integral de acessibilidade com leitor de tela e em dispositivos físicos, em UI-8.

## Decisão de direção

Foram comparadas três direções para a tela "Hoje" (canvas _PetShop ArtiSys — 3 direções da tela Hoje_):

| Direção                 | Resumo                                                                                                                            | Decisão                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| A · Balcão acolhedor    | Creme e verde-petróleo, tipografia arredondada, jornada do pet em colunas, cards grandes, lembretes de vacina/aniversário/retorno | **Base adotada**                                                                             |
| B · Estúdio de agenda   | Branco técnico, linha do tempo por mesa/box, ficha do pet em painel lateral                                                       | **Painel lateral do pet** e a **linha do tempo por mesa** (como visão alternativa da agenda) |
| C · Central de operação | Fundo escuro, números grandes, fila com barra de etapas                                                                           | Ideias reaproveitadas: barra de etapas no card e destaque "pronto para entregar"             |

## Critério de aceite geral (teste do mascote)

Cada tela reformulada só é considerada pronta quando, **removendo o mascote e os nomes dos módulos**, ainda for evidente que se trata de um sistema de petshop. Esse critério é avaliado na revisão visual de cada PR, com as capturas de QA antes/depois anexadas.

## Princípios

1. **O pet é a entidade visual principal.** Foto (ou inicial colorida, quando não houver foto), raça, porte e alertas de temperamento aparecem em todo card, resultado de busca, venda e recibo.
2. **A busca é global.** Um único campo (Ctrl+K) encontra pet, tutor, telefone, CPF, produto, código de barras e venda, com resultados agrupados por tipo. A busca não é restrita ao nome do pet.
3. **Nomes repetidos se desfazem pelo contexto:** cada resultado de pet mostra foto, raça, porte, tutor e o final do telefone (ex.: _Thor · Shih-tzu · Ana P. · …4521_).
4. **A tela inicial é operacional ("Hoje"), não gerencial.** Indicadores de gestão ficam na área Gestão.
5. **Cor de serviço é fixa** e a mesma em agenda, PDV, histórico e relatórios. Cor nunca é o único sinal: sempre há texto (WCAG 2.2 AA, conforme `UX-CONTRACT.md`).
6. **Menos caixas, mais hierarquia.** Números grandes para o que importa, texto secundário recolhido, separação por espaço em vez de bordas.
7. **Sem dependências pagas e sem rede obrigatória.** Fontes livres embutidas no app (sem Google Fonts em runtime).

## UI-0 — Base e congelamento de referência

- [x] Capturas de QA de referência (antes) de todas as telas principais, versionadas em `qa/` para comparação.
- [x] Inventário de rotas, atalhos e ações atuais do menu lateral, com o destino de cada um na nova navegação (nada pode ficar sem caminho). Ver [inventário UI-0](../qa/UI-0-INVENTARIO.md); QA Chromium concluído.
- [x] Atualizar `DESIGN.md` para refletir os tokens de runtime; documentação atualizada conforme CSS de UI-1.

## UI-1 — Design system próprio

Entregue nos PRs #13 a #16 (mergeados em 03/12/2026). Tokens, paleta por serviço, Nunito OFL embutida, raios/alvos de toque e componentes base em `ui.tsx`, com `DesignLab.tsx` como página de referência e contraste coberto por `apps/desktop/test/design-system.test.ts`.

- [x] Tokens em `styles.css` como fonte canônica: fundo creme `#FBF6EF`, superfície branca, verde-petróleo `#0F4D42` (marca/texto forte), laranja `#E2702A` (ação de destaque), tons de coluna por etapa.
- [x] Paleta fixa por serviço (banho, banho e tosa, tosa higiênica, hidratação e demais), com par texto/fundo que passa 4,5:1.
- [x] Tipografia: Nunito (OFL) embutida localmente para títulos e números; corpo legível em 15–16 px; escala de 5 níveis (display, título, subtítulo, corpo, legenda).
- [x] Raios maiores (16–24 px) em cards, pílulas para navegação e filtros, alvos de toque ≥ 44 px.
- [x] Componentes base em `ui.tsx`: `PetAvatar` (foto ou inicial colorida), `PetCard`, `ChipServico`, `SeloAlerta`, `Kpi`, `BarraEtapas`, `Lembrete`.
- [x] Página interna de referência dos componentes (somente em desenvolvimento) para revisão visual.
- [x] Testes unitários de contraste dos pares de cor declarados.

## UI-2 — Navegação e busca global

Entregue nos PRs #14 e #16. Quatro áreas no topo, `BuscaGlobal.tsx` com Ctrl+K, recentes, detecção de dígitos e CPF (migração 17) sobre o endpoint somente leitura `busca-global.ts`; limite de 100 resultados por categoria. E2E de busca por telefone e por código de barras em `e2e/smoke.spec.ts`. A auditoria com leitor de tela real continua pendente em UI-8.

- [x] Substituir o menu lateral de 9 itens por **4 áreas** no topo: **Hoje, Vender, Pets, Gestão**. Táxi dog, Estoque, Financeiro, Serviços e Equipe passam para Gestão (ou contexto); permissões continuam filtrando o que aparece.
- [x] Barra superior com logo/mascote, áreas, busca global e botão **+ Check-in**.
- [x] Busca global (Ctrl+K e campo fixo): endpoint agregador **somente leitura** sobre as buscas paginadas já existentes no servidor; resultados agrupados (Pets, Tutores, Produtos, Agendamentos, Vendas).
- [x] Detecção do tipo de termo: dígitos → telefone/CPF/código de barras primeiro; texto → nomes.
- [x] Recentes no topo antes de digitar (últimos pets/tutores atendidos).
- [x] Comportamento por contexto: no PDV o resultado adiciona ao carrinho; fora dele abre a ficha.
- [x] Navegação 100% por teclado (setas, Enter, Escape), foco preso no modal, anúncio de resultados para leitor de tela.
- [x] E2E: buscar por nome repetido, por telefone e por código de barras.

## UI-3 — Tela "Hoje" (nova inicial da recepção)

Entregue nos PRs #14 e #16. Jornada em colunas sobre a máquina de estados existente, `PetCard` com `BarraEtapas`, arrastar com equivalente por teclado, aviso ao tutor pelo WhatsApp e faixa de lembretes (vacina, aniversário e retorno). A secagem é um tipo de estação, não um estado artificial.

- [x] Saudação com data e total de pets do dia; 3 KPIs operacionais (agendados, no banho agora, previsto hoje).
- [x] **Jornada em colunas:** Chegou → No banho → Secagem → Pronto → Entregue, mapeada sobre a máquina de estados existente (sem estados novos no backend; "Secagem" só aparece se o estado existir ou for configurado como etapa visual).
- [x] `PetCard` com foto/inicial, raça e porte, tutor e final do telefone, chip de serviço, selo de alerta (temperamento, alergia), horário e `BarraEtapas`.
- [x] Arrastar card entre colunas e botão equivalente (acessível por teclado) para avançar status, reutilizando a rota atual de mudança de estado.
- [x] Coluna "Pronto" com ação **Avisar tutor no WhatsApp** (modelo existente, envio confirmado pelo operador).
- [x] Faixa de lembretes: vacina vencendo, aniversário do pet, pets sem banho há N dias (dados já calculados pelo CRM/inatividade).
- [x] Estados de carregando, vazio ("Nenhum pet hoje — agendar") e erro, conforme o contrato de UX.
- [x] Atualização da fila offline e reconexão preservadas (E2E existente continua verde).

## UI-4 — Ficha do pet em painel lateral

Entregue nos PRs #15 e #16. `PerfilPet.tsx` abre em painel lateral a partir de Hoje, busca, agenda e PDV, com abas Resumo, Histórico, Fotos, Documentos, Vacinas e Cadastro. A carteira de vacinas passou a ter entidade própria na migração 17.

- [x] Clicar em qualquer pet (Hoje, busca, agenda, PDV) abre um **painel lateral** sem sair da tela.
- [x] Topo: foto grande, nome, raça/porte/peso, tutor com telefone, selos de alerta em destaque.
- [x] Linha do tempo de atendimentos com cor do serviço, data, valor e fotos antes/depois.
- [x] Ações rápidas: agendar, vender, enviar mensagem, abrir ficha completa.
- [x] Ficha completa reorganizada como perfil (abas: Resumo, Histórico, Vacinas, Fotos, Documentos).

## UI-5 — Agenda reformulada

Entregue nos PRs #15 e #16. Jornada, linha do tempo por profissional e por estação, além da grade semanal e do mês civil restilizados com criação por horário e por dia. Minutos reservados são a união dos intervalos ativos, não a jornada contratual.

- [x] Duas visões: **Jornada** (a mesma da tela Hoje, para qualquer dia) e **Por mesa/profissional** (linha do tempo horizontal inspirada na direção B, com ocupação por linha).
- [x] Blocos de agendamento com avatar do pet e cor do serviço; linha do "agora".
- [x] A grade semanal e o mês existentes são mantidos e restilizados, sem perder criação por horário/dia.

## UI-6 — PDV como estação de venda

Entregue no PR #16. Catálogo e carrinho em duas colunas, caixa em painel próprio, bloco de atendimentos prontos do tutor e atalhos F2/F3/F6/F8, balança serial e fracionamento sem regressão nos testes.

- [x] Layout em duas colunas: catálogo visual + busca à esquerda, **carrinho fixo** à direita com total grande.
- [x] Atalhos F2/F3/F6/F8 e foco permanente no campo de leitura preservados.
- [x] Bloco "Atendimentos prontos deste tutor" ao identificar o tutor, puxando serviços para a venda.
- [x] Caixa (suprimento, sangria, fechamento) sai do topo da tela de venda e vai para um painel próprio.
- [x] Balança serial e fracionamento em gramas sem regressão (testes atuais verdes).

## UI-7 — Tutores e pets, Gestão e PWA

Entregue no PR #16. Grade de cartões com alternância para tabela densa, área Gestão reunindo dashboard, financeiro, estoque, comissões, escalas, CRM e exportações, e PWA do banhista com os mesmos componentes e alvos de toque.

- [x] Lista de pets em grade de cartões, com alternância para tabela densa.
- [x] Área Gestão reúne dashboard gerencial, financeiro, estoque, comissões, escalas, CRM e exportações, com o dashboard recomposto (números grandes, menos caixas).
- [x] PWA do banhista com os mesmos `PetCard` e `BarraEtapas`, toque grande para avançar status.

## UI-8 — Identidade fora da tela e acabamento

Entregue nos PRs #16 e #17: PDFs com a identidade e Nunito OFL embutida (verificada por `pdffonts` no QA), aviso de pronto com foto, mascote restrito a estados vazios e guia, e transições respeitando `prefers-reduced-motion`. A auditoria integral de acessibilidade com leitor de tela permanece aberta e é o único item pendente desta fase.

- [x] Recibo, OS e ficha do pet em PDF com a nova identidade (cores, tipografia, foto do pet).
- [x] Mensagem "seu pet está pronto" com foto do pet anexada pelo operador.
- [x] Mascote integrado a estados vazios, guia de início e confirmações, sem poluir telas de trabalho.
- [x] Transições curtas respeitando `prefers-reduced-motion`.
- [ ] Auditoria de acessibilidade (contraste, foco, teclado, leitor de tela) e capturas de QA depois, comparadas com UI-0.

## Ordem e dependências

```
UI-0 ─► UI-1 ─► UI-2 ─► UI-3 ─► UI-4 ─┬─► UI-5
                                       ├─► UI-6
                                       └─► UI-7 ─► UI-8
```

UI-1 a UI-4 formam o primeiro entregável visível (nova inicial + busca + ficha). UI-5 a UI-7 podem correr em paralelo depois disso.

## Riscos e cuidados

- **Hábito dos usuários atuais** com o menu lateral: manter atalhos e um aviso de "onde foi parar" por uma versão.
- **Busca global pesada:** reutilizar índices e paginação do servidor; limitar resultados por grupo.
- **Estados da agenda × colunas visuais:** o mapeamento é só de apresentação; nenhuma transição nova no backend.
- **Fontes embutidas:** conferir licença (OFL) e incluir aviso em `docs/reuse-sources.md`.
- **Capturas do Mercado Livre** dependem das telas novas; regerar após UI-3, UI-4 e UI-6.

## Fora de escopo

Mudanças de regra de negócio, novos módulos (clínica, hotel, portal do tutor), integrações pagas e redesign do instalador.
