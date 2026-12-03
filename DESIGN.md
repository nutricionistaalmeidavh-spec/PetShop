# Design

## Intenção

Profissional, acolhedor e limpo. Fundo claro, leitura rápida no balcão e no tablet molhado da área de banho (alvos de toque grandes). Glassmorphism moderado só em login, onboarding e cards de destaque; telas de trabalho (agenda, PDV) ficam densas e limpas.

## Tokens

| Token          | Valor     | Uso                                                     |
| -------------- | --------- | ------------------------------------------------------- |
| `--brand`      | `#237b63` | Verde-petróleo, ações primárias                           |
| `--brand-navy` | `#142437` | Texto forte, menu lateral                               |
| `--accent`     | `#398b73` | Acento PetShop (verde-água): destaques, status "pronto" |
| `--bg`         | `#f5f7f6` | Fundo                                                   |
| `--surface`    | `#ffffff` | Cards                                                   |
| `--text`       | `#1b2433` | Texto                                                   |
| `--muted`      | `#5b6678` | Texto secundário                                        |
| `--warning`    | `#c77700` | Alertas (vacina vencendo, estoque mínimo)               |
| `--danger`     | `#d12c2c` | Erros, cancelamento                                     |
| `--radius`     | `12px`    | Cards e botões                                          |

Status da agenda usam cor **e** ícone + texto: agendado, confirmado, check-in, banho, tosa, pronto, entregue, faltou, cancelado.

Fonte atual: Inter se instalada, com fallback para fontes do sistema; não há fonte embutida confirmada. A UI-1 prevê Nunito OFL local. Ícones: Lucide. O CSS de runtime é a fonte canônica dos tokens.

## Próxima direção: Balcão acolhedor

A UI-1 definirá creme, verde-petróleo escuro e laranja em tokens canônicos, com contraste validado. Até a captura de UI-0, a aparência de runtime não deve mudar. Ver [roadmap de interface](docs/ROADMAP-UI.md) e [inventário de navegação](qa/UI-0-INVENTARIO.md).
