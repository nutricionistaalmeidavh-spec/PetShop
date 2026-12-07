# PetShop ArtiSys — Manual de uso

Como usar cada parte do sistema no dia a dia da loja. Se ainda não instalou, comece pelo guia **Instalação e primeiros passos**.

Em quase toda tela há um **ícone de ajuda (?)** ao lado dos títulos. Passe o mouse ou toque nele para ver a explicação do campo.

## Como o menu é organizado

- **Hoje**: o que está acontecendo agora na loja e a **Agenda**.
- **Vender**: o **PDV** (caixa).
- **Pets**: **Tutores** e seus pets.
- **Gestão**: **Visão geral**, **Estoque**, **Financeiro**, **Táxi dog**, **Serviços** e **Equipe**.

Cada pessoa só vê o que o seu perfil permite. O banhista, por exemplo, vê a agenda do dia e não vê o caixa.

**Busca rápida:** use a busca no topo para achar pet, tutor, produto, atendimento ou venda pelo nome, telefone ou código.

## Hoje

A tela de abertura do dia. Os pets aparecem em colunas conforme a etapa: **Aguardando chegada**, **Chegou**, **No banho**, **Na secagem**, **Na tosa**, **Pronto para entregar** e **Entregue**.

- Quando o tutor chegar, selecione o atendimento e marque **Chegou**.
- A cada etapa, clique no botão da próxima: **Iniciar banho**, **Iniciar secagem**, **Iniciar tosa**, **Pronto**.
- Os banhistas podem fazer isso pelo celular, sem sair da área de banho.
- Em **Lembretes do balcão** aparecem os avisos do dia, como pets prontos e retornos.

## Agenda

### Marcar um horário

1. Escolha a visão **Dia**, **Semana** ou **Mês**.
2. Clique no horário livre (ou no **+** do dia). A data e a hora já vêm preenchidas.
3. Escolha o **pet**, o **serviço**, os **serviços adicionais** se houver, e o **profissional** (ou deixe "A definir").
4. Para clientes fixos, use a **recorrência**: **Semanal**, **Quinzenal** ou **A cada quatro semanas**, e a quantidade de repetições.
5. Se o pet tem pacote de banhos, vincule a sessão do pacote.

O preço e a duração vêm do porte do pet. Horários fora da escala, em feriado ou bloqueio são recusados.

### Durante o atendimento

Clique no atendimento para ver as ações. Na **ordem de serviço** registre:

- as **condições de chegada** (nós, pulgas, machucados) e o checklist;
- **fotos** de antes e depois e a **assinatura** do tutor, quando ele autorizar;
- as **observações de saída**.

A ordem de serviço pode ser impressa ou baixada em PDF.

### Entregar e cobrar

Ao clicar em **Entregar**, escolha como o atendimento foi acertado:

- **Dinheiro recebido**, **Pix confirmado** ou **Cartão confirmado**;
- **Usar sessão pré-paga** (pacote);
- **Lançar pendência do tutor** (fiado);
- **Sem cobrança**, quando o serviço for gratuito.

Se o tutor também vai comprar produtos, não entregue pela agenda: no **PDV**, inclua o atendimento pronto na mesma venda.

O sistema **não processa pagamento**. Pix e cartão são conferidos na sua maquininha ou no app do banco; o sistema só registra o que você recebeu.

### Faltas, cancelamentos e avisos

Use **Faltou** ou **Cancelar** para tirar o horário da conta. Para avisar o tutor que o pet está pronto, o sistema abre o **WhatsApp da loja** com a mensagem já escrita; você só confere e envia. Os textos podem ser personalizados em **Gestão > Equipe > Modelos de WhatsApp**.

## Tutores e pets

- **Novo tutor**: nome, telefone e, se quiser, endereço para o táxi dog.
- **Novo pet**: espécie, raça, **porte**, peso, **temperamento**, **alergias** e vacinas. Alergia e temperamento aparecem em destaque para a equipe na hora do banho.
- **Ficha do pet**: histórico de atendimentos, fotos, pacotes e compras.
- **Pacotes**: venda pacotes de banhos pré-pagos com validade em dias. Cada atendimento vinculado desconta uma sessão. O administrador pode cancelar sessões não usadas, com devolução proporcional.
- **Fidelidade**: pontos sobre os valores recebidos. O saldo e o resgate ficam em **Visão geral > CRM e fidelidade**.

Envie mensagens por WhatsApp apenas para tutores que autorizaram.

## PDV (caixa)

### Abrir o caixa

No começo do dia clique em **Abrir caixa** e informe o **dinheiro de troco** que está na gaveta.

### Vender

1. No campo **Produto / código de barras (F2)**, passe o leitor ou digite o nome.
2. Em **Quantidade (F3)**, informe unidades ou, para ração a granel, o peso em **kg**. Se tiver balança, use **Balança serial (opcional)**.
3. Para cobrar um banho junto, escolha o atendimento em **Atendimentos prontos deste tutor**.
4. Escolha a **Forma de pagamento** (Dinheiro, Pix, Cartão ou Fiado), o **Valor (F6)** e clique em **Adicionar pagamento**. Dá para dividir em mais de uma forma.
5. Clique em **Finalizar venda (F8)**.

Atalhos do teclado: **F2** busca o produto, **F3** quantidade, **F6** valor, **F8** finalizar.

### Comprovante

Depois da venda, abra o comprovante e clique em **Imprimir / salvar PDF** ou **Baixar comprovante PDF** para enviar ao cliente. É um **comprovante não fiscal**: o sistema não emite NF-e nem NFC-e.

### Devoluções

No comprovante, o administrador pode **devolver itens**. O produto volta ao estoque e você informa como devolveu o dinheiro. Se havia fiado em aberto, ele é abatido primeiro. A devolução é só um registro: o estorno no cartão ou Pix é feito por você na maquininha ou no banco.

## Estoque

- **Novo produto**: nome, código de barras, categoria, marca, se é vendido por **Unidade** ou **Quilograma**, preço e **estoque mínimo**.
- **Movimentar estoque / compra**: escolha **Compra**, **Entrada inicial/ajuste positivo**, **Perda**, **Ajuste negativo** ou **Consumo interno**. Na compra, informe o **custo total do lote** (não o preço de cada unidade), o lote e a validade.
- **Lotes e validade**: o sistema vende primeiro o lote que vence antes e mostra o que está perto de vencer.
- **Fornecedores**: cadastro de quem vende para você.
- **Etiquetas de preço**: selecione o produto e imprima.
- **Reposição**: em **Visão geral**, a lista de produtos abaixo do mínimo mostra o que precisa comprar.

## Financeiro

- **Caixa**: registre **Sangria** (retirada de dinheiro da gaveta) e **Suprimento** (reforço de troco). No fim do dia, feche o caixa informando o **valor contado**; o sistema mostra a diferença.
- **Contas a pagar e receber / fiado**: lance contas a **Pagar** (aluguel, fornecedor, água, luz) e a **Receber**. O fiado sempre fica no nome de um tutor. Quando ele pagar, dê **baixa** total ou parcial.
- **Fluxo financeiro**: todas as entradas e saídas do período.

Estornos e devoluções não fazem transferência de dinheiro: eles só registram o que você fez fora do sistema.

## Visão geral (gestão)

Disponível para o administrador. Os botões no topo separam os assuntos:

- **Indicadores**: entradas e saídas, agendamentos, ocupação da agenda, margem dos produtos, produtividade dos serviços e reposição. Escolha o período e baixe os **relatórios em PDF** de financeiro, agenda, vendas, comissões e estoque.
- **Comissões**: percentual de cada profissional. A comissão é calculada na entrega e não muda depois.
- **Insumos**: quanto de cada produto (shampoo, condicionador) cada serviço consome. O estoque baixa sozinho na entrega.
- **Escalas**: horário de trabalho de cada profissional e **Feriados e bloqueios de calendário**. Bloquear um dia impede novos agendamentos; os já marcados continuam e precisam ser remarcados à mão.
- **CRM e fidelidade**: carteira de tutores, quem está sumido e **previsão de recompra de ração**, para você oferecer antes de o cliente comprar em outro lugar.
- **Exportações**: baixe os dados em planilha e importe cadastros (veja o guia de instalação).

## Táxi dog

Organize as buscas e entregas do dia por horário, com endereço do tutor. O sistema não calcula rota no mapa: ele mostra a ordem dos compromissos.

## Serviços

Cadastre cada serviço com **categoria**, **preço por porte** e **duração por porte**. Para os pets, a agenda já calcula o tempo e o valor certos.

Em **Gestão > Equipe > Estações de atendimento** você cadastra banheiras, mesas de secagem e de tosa, para a agenda não marcar dois pets na mesma estação ao mesmo tempo.

## Equipe

- **Novo usuário**: um login por pessoa, com o perfil certo.
- **Backup**: faça e restaure cópias (veja o guia de instalação).
- **Dispositivos da rede local**: celulares e tablets autorizados.
- **Modelos de WhatsApp**: textos dos avisos ao tutor.
- **Licença comercial**: mostra se a licença está ativa, o e-mail e a validade.

## Boas práticas

- Cada funcionário com o **próprio login**. Nunca compartilhe a senha do administrador.
- **Feche o caixa todo dia** e confira a diferença.
- **Copie a pasta de backups para fora do computador uma vez por semana.**
- Mantenha a **data, a hora e o fuso horário do Windows** corretos: a agenda depende disso.
- Se algo parecer errado, não tente "corrigir" lançando uma venda ou devolução falsa. Fale com o suporte.
