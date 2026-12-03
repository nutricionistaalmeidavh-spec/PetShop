# Design — Balcão acolhedor

## Direção UI-1

A interface de trabalho é profissional, acolhedora e centrada nos pets. A fonte canônica de tokens é `apps/desktop/src/renderer/styles.css`. Layouts e navegação completos serão tratados em UI-2 a UI-8.

| Token                      | Valor       | Uso                                     |
| -------------------------- | ----------- | --------------------------------------- |
| `--bg`                     | `#FBF6EF`   | Creme de fundo                          |
| `--surface`                | `#FFFFFF`   | Superfícies                             |
| `--brand` / `--brand-navy` | `#0F4D42`   | Verde-petróleo, títulos e ação primária |
| `--destaque`               | `#E2702A`   | Ação de destaque com texto escuro       |
| `--text`                   | `#22352E`   | Texto                                   |
| `--muted`                  | `#52665D`   | Texto secundário                        |
| `--radius` / `--radius-lg` | 18px / 24px | Superfícies e modais                    |

Nunito Variable (OFL-1.1) empacotada pelo Vite para títulos e números, fonte de sistema para corpo de 16px. Escala de cinco níveis; controles principais com mínimo de 44px, ajuda contextual e controles compactos ampliados em toque. Ícones Lucide e mascote existentes preservados.

Paleta de serviço definida por categoria real: banho (azul), tosa (âmbar), banho e tosa (violeta), hidratação (verde), outro (neutro). Texto acompanha toda cor. Estados usam os existentes; nenhuma secagem fictícia. `BarraEtapas` destaca o estado atual e não presume etapas realizadas. O componente de lembretes não cria dados nem alertas novos.

Componentes: `PetAvatar`, `PetCard`, `ChipServico`, `SeloAlerta`, `Kpi`, `BarraEtapas`, `Lembrete` em `ui.tsx` (avatar reexportado). Laboratório somente Vite dev em `/?design-system`; sem menu ou rota de produção.

Referência anterior: [UI-0](qa/ui-baseline/origem.json) e [inventário](qa/UI-0-INVENTARIO.md). Contraste testado sobre os pares declarados em CSS. A auditoria integral WCAG e o redesign dos documentos permanecem em UI-8.
