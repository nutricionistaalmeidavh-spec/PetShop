# PetShop ArtiSys — guia operacional (rascunho)

## Primeiro acesso

Crie a loja e o administrador. Cadastre usuários individuais, serviços por porte, tutores e pets. Não compartilhe a senha administrativa.

## Banho e tosa

Agende os serviços e o profissional. Registre a chegada, confira alergias, preencha a ordem de serviço e as fotos/assinatura quando autorizadas. Marque pronto. Confirme o pagamento, pacote ou fiado na entrega, ou escolha o atendimento pronto no PDV para vender junto com produtos. A entrega não pode ser registrada duas vezes.

## Estoque e PDV

Cadastre produtos com unidade ou kg, código de barras, categoria, marca e preço por unidade/kg. A quantidade interna do kg é em gramas. Registre entrada inicial ou compra por lote; custo informado é do lote inteiro. Venda usa primeiro o lote válido que vence antes. Abra caixa, informe fundo de troco, adicione produtos e quantidade, e registre os pagamentos efetivamente recebidos. Leitor HID pode digitar código e Enter. Atalhos F2 busca, F3 quantidade, F6 valor, F8 foco na finalização. O comprovante é não fiscal. A emissão fiscal e integração com adquirente não estão incluídas.

## Financeiro

Controle sangria, suprimento, fechamento com valor contado, contas a pagar/receber e despesas. Fiado requer tutor e baixa parcial ou integral. O estorno integral de venda de produto devolve os lotes e reverte os pagamentos; exige autorização de administrador e não cobre venda com serviço entregue ou conta já recebida. Para esses casos, não simule uma devolução: procure o responsável.

## Gestão

Na visão geral, confira entradas, saídas, agendamentos e margens de produtos. Configure comissão por profissional e consumo de insumo por serviço. Comissão é congelada na entrega e não muda retroativamente. A baixa de insumo configurado exige saldo. Fidelidade: pontos sobre valores recebidos, resgate manual registrado. Recompra usa média de intervalos observados; não é garantia de compra. Táxi dog organiza busca e entrega por horário, sem roteirização automática.

## Rede local e backup

Veja apps/pwa/README.md. Faça backups e teste recuperação. Para restaurar, selecione cópia da mesma instalação, confirme e reinicie. A operação exige novo login e pareamento após restaurar.

## Importação e exportação

Em Visão geral → Exportações, baixe o modelo CSV. Preencha os dados e selecione o arquivo. Valide a prévia e corrija todos os erros antes de confirmar. Importe tutores antes dos pets; o telefone do tutor precisa identificar um único cadastro ativo. Os produtos usam centavos e quantidades base (gramas ou unidades). A importação não cria saldos de estoque nem opt-in de WhatsApp. Para XLSX, salve a planilha em CSV UTF-8.

## Complementos

XLSX: primeira folha, sem fórmulas, até mil registros. As exportações mantêm códigos como texto; use datas ISO e não converta telefone/código em número no Excel. Etiquetas de preço e ordem de serviço podem ser impressas ou salvas em PDF. No PDV, a balança opcional requer porta serial e saída textual estável kg/g; confira o peso antes de usar. O botão de devolução por item registra a devolução efetiva, não aciona banco/adquirente. Serviço avulso pago admite reembolso, sem reabrir atendimento nem apagar trabalho executado. Na PWA, alterações não financeiras podem ficar em fila em caso de interrupção; aguarde confirmação antes de avançar. Uma licença assinada ArtiSys pode ser validada offline se houver chave pública configurada; o núcleo não exige licença.

Escalas: configure os turnos em Visão geral → Escalas. Deixe desativada se a agenda não deve restringir os horários. Ocupação usa escala atual, não escalas históricas. Estatísticas de uso são locais e opcionais, desativadas inicialmente.

## Agenda, relatórios e regularizações

A agenda oferece Dia, Semana e Mês. Clique no horário livre ou no + do dia para abrir o cadastro com data/hora preenchida; clique no atendimento para ver as ações existentes. O mês utiliza semanas completas de segunda a domingo. A grade segue o fuso do computador, que deve ser configurado corretamente.
Em Gestão → Indicadores, escolha o intervalo e baixe o PDF de financeiro, agenda, vendas ou comissões; estoque é posição atual. A ordem de serviço permite baixar PDF com checklist e metadados dos anexos, sem incorporar imagens/assinaturas. Relatórios têm limite de 5.000 registros e 367 dias; reduza o intervalo se necessário.
No comprovante da venda ou no atendimento fiado entregue, use devolução por item/reembolso. O saldo da conta em aberto é abatido antes de devolver dinheiro; o valor restante deve ser informado por forma efetivamente devolvida, limitada ao recebimento original, inclusive baixas posteriores. A conta conserva seu valor original e abatimentos. Em Tutores → Pacotes, o administrador pode cancelar sessões não utilizadas, inclusive vencidas, com reembolso proporcional ao preço pago, na forma original. O histórico de sessões, insumos e comissões executadas permanece. Os estornos são registros contábeis internos, não acionam transferências, adquirentes ou emissão fiscal.
