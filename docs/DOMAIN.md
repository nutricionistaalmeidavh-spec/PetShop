# Domínio: PetShop

Regras gerais (valem para todas as tabelas):

- Dinheiro sempre em **centavos** (inteiro). Peso em **gramas**. Datas em ISO 8601 UTC, exibidas no fuso da loja.
- Um único escritor SQLite (o processo principal do desktop). PWA e outros dispositivos escrevem via API local.
- Saldos (estoque, caixa, pacote de banhos) são **ledgers** de movimentos imutáveis; o saldo é projeção.
- Devolução, estorno e cancelamento são transações próprias, nunca edição do registro original.
- Todo comando de escrita carrega `commandId` (idempotência) e `revision` (concorrência otimista).
- Exclusão de cadastro é arquivamento (`archived_at`) quando há histórico ligado.

## Entidades

### Pessoas e pets

| Entidade     | Campos principais                                                                                                                       | Observações                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `tutor`      | nome, telefone/WhatsApp, e-mail, CPF (opcional), endereço, consentimento LGPD (data, canal)                                             | Um tutor tem N pets                      |
| `pet`        | tutor_id, nome, espécie, raça, porte (P/M/G/GG), pelagem, sexo, nascimento, peso_g, castrado, temperamento, alergias, observações, foto | Porte define preço e duração do serviço  |
| `pet_vacina` | pet_id, vacina, data_aplicação, próxima_dose, lote, aplicador                                                                           | Gera lembrete                            |
| `pet_foto`   | pet_id, atendimento_id, caminho, tipo (antes/depois)                                                                                    | Fotos ficam no disco local, não no banco |

### Serviços e agenda

| Entidade       | Campos principais                                                                                                    | Observações               |
| -------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `servico`      | nome, categoria (banho, tosa, hidratação, táxi dog, consulta, hotel), preço por porte, duração por porte, comissão % | Tabela de preço por porte |
| `profissional` | usuário vinculado, funções (banhista, tosador, veterinário, motorista)                                               |                           |
| `agendamento`  | pet_id, data/hora, serviços, profissional, táxi dog (busca/entrega), status, origem (balcão, WhatsApp, portal)       |                           |
| `atendimento`  | agendamento_id, check-in, check-out, checklist de entrada (pulgas, feridas, nós), fotos, observações                 | Criado no check-in        |

Status do agendamento (máquina de estados):

```
agendado → confirmado → check-in → em banho → em tosa → pronto → entregue
                  ↘ faltou            ↘ cancelado (com motivo)
```

Regras: só avança em ordem (pular etapa é permitido quando o serviço não tem tosa); `pronto` dispara aviso ao tutor; `entregue` exige atendimento quitado ou lançado em conta do tutor.

### Pacotes (assinatura de banhos)

| Entidade           | Campos                                                                               | Observações               |
| ------------------ | ------------------------------------------------------------------------------------ | ------------------------- |
| `pacote_modelo`    | nome, serviços inclusos, quantidade, validade em dias, preço                         | Ex.: 4 banhos/mês porte M |
| `pacote_venda`     | tutor_id, pet_id, modelo, venda_id, validade                                         |                           |
| `pacote_movimento` | pacote_venda_id, tipo (crédito, uso, estorno, expiração), quantidade, atendimento_id | Ledger; saldo = soma      |

### Loja e estoque

| Entidade            | Campos                                                                                                      | Observações                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `produto`           | nome, SKU, código de barras, categoria, unidade (un, g), preço, custo, estoque mínimo, granel (sim/não)     | Ração a granel vendida por peso (balança)                    |
| `estoque_movimento` | produto_id, tipo (entrada, venda, devolução, ajuste, perda, consumo interno), quantidade, custo, referência | Ledger. Baixa por movimento próprio, **não dentro da venda** |
| `fornecedor`        | nome, contato, CNPJ                                                                                         |                                                              |

Consumo interno: shampoo/condicionador usados no banho podem gerar `consumo interno` estimado por serviço (opcional, P2).

### Venda e caixa

| Entidade                | Campos                                                                          | Observações                                      |
| ----------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------ |
| `venda`                 | tutor_id (opcional), itens (produto ou serviço), descontos, total, status       | Serviços entram na venda a partir do atendimento |
| `pagamento`             | venda_id, forma (dinheiro, Pix, débito, crédito, pacote, conta do tutor), valor | Pix e cartão confirmados manualmente             |
| `caixa_sessao`          | abertura, fechamento, operador, valor inicial, valor contado                    |                                                  |
| `caixa_movimento`       | sessão, tipo (venda, sangria, suprimento, estorno), valor                       | Ledger                                           |
| `conta_tutor_movimento` | tutor_id, débito/crédito, referência                                            | "Fiado"/conta corrente do tutor                  |
| `comissao`              | profissional, atendimento, valor                                                | Projeção a partir de serviços entregues          |

### Módulos opcionais (ativáveis, mesmo núcleo)

- **Clínica**: `consulta` (anamnese, diagnóstico, prescrição), `receita` (PDF), `exame` (anexo). Usa a mesma ficha do pet.
- **Hotel/creche**: `hospedagem` (pet, entrada, saída prevista, baia, diárias, cuidados, medicação com horários), ocupação por baia.

### Sistema

`usuario`, `perfil` (RBAC), `auditoria`, `configuracao`, `backup`, `dispositivo_pareado`, `outbox`.

## Perfis padrão (RBAC)

| Perfil           | Pode                                                                     |
| ---------------- | ------------------------------------------------------------------------ |
| Administrador    | Tudo, inclusive usuários, preços, backup, relatórios financeiros         |
| Recepção/Caixa   | Tutores, pets, agenda, PDV, caixa da própria sessão                      |
| Banhista/Tosador | Ver agenda do dia, mudar status, checklist e fotos dos seus atendimentos |
| Veterinário      | Ficha clínica, vacinas, receitas (módulo clínica)                        |
| Estoque          | Produtos, entradas, ajustes com motivo                                   |

Permissões são validadas no backend; o menu apenas reflete.

## Avisos ao tutor

Mensagens com modelo editável e variáveis (`{pet}`, `{tutor}`, `{horario}`). P1: botão abre `wa.me` com texto pronto. P3: integração WhatsApp automática opcional. Sempre respeitando o consentimento LGPD registrado.
