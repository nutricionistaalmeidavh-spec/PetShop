# Design

## Intenção

Profissional, acolhedor e limpo. Fundo claro, leitura rápida no balcão e no tablet molhado da área de banho (alvos de toque grandes). Glassmorphism moderado só em login, onboarding e cards de destaque; telas de trabalho (agenda, PDV) ficam densas e limpas.

## Tokens

| Token          | Valor     | Uso                                                     |
| -------------- | --------- | ------------------------------------------------------- |
| `--brand`      | `#0b6cff` | Azul ArtiSys, ações primárias                           |
| `--brand-navy` | `#081a35` | Texto forte, menu lateral                               |
| `--accent`     | `#14a38b` | Acento PetShop (verde-água): destaques, status "pronto" |
| `--bg`         | `#f6f8fb` | Fundo                                                   |
| `--surface`    | `#ffffff` | Cards                                                   |
| `--text`       | `#1b2433` | Texto                                                   |
| `--muted`      | `#5b6678` | Texto secundário                                        |
| `--warning`    | `#c77700` | Alertas (vacina vencendo, estoque mínimo)               |
| `--danger`     | `#d12c2c` | Erros, cancelamento                                     |
| `--radius`     | `12px`    | Cards e botões                                          |

Status da agenda usam cor **e** ícone + texto: agendado, confirmado, check-in, banho, tosa, pronto, entregue, faltou, cancelado.

Fonte: Inter (local). Ícones: Lucide. O CSS de runtime é a fonte canônica dos tokens.
