/** Textos complementares; alertas e requisitos obrigatórios continuam visíveis. */
export const helpContent = {
  acerto:
    'Escolha como o atendimento será acertado financeiramente, conforme as opções disponíveis.',
  alergias: 'Informe substâncias ou produtos que devem ser evitados no atendimento do pet.',
  backup: 'Cópia dos dados da loja para recuperação em caso de perda ou troca do computador.',
  baixa: 'Valor que será liquidado nesta operação, conforme o saldo da conta.',
  cancelarSessoes:
    'Informe quantas sessões serão canceladas; confira os valores antes de confirmar.',
  carteira: 'Consulte o relacionamento e o histórico dos tutores cadastrados.',
  categoriaServico: 'Agrupa serviços por tipo para facilitar a organização dos atendimentos.',
  certificado: 'Arquivo PEM do certificado HTTPS utilizado para proteger a conexão na rede local.',
  chave: 'Chave privada correspondente ao certificado HTTPS. Mantenha o arquivo protegido.',
  comissao: 'Percentual da comissão do profissional. A regra é aplicada na entrega do atendimento.',
  comissoesGeradas: 'Acompanhe as comissões já geradas e os respectivos pagamentos.',
  comprovante: 'Registro da venda para conferência; não substitui um documento fiscal.',
  consentimento: 'Registre a autorização do tutor conforme o procedimento exibido na tela.',
  custoLote: 'Informe o custo total de aquisição da quantidade recebida, não o preço unitário.',
  dispositivos: 'Autorize aparelhos da rede local a acessar o sistema por meio do pareamento.',
  duracaoPorte: 'Tempo estimado do serviço para cada porte, em minutos.',
  entrada: 'Registre as condições observadas na chegada do pet antes de iniciar o serviço.',
  equipe: 'Cadastre os usuários e organize as permissões de acesso da equipe.',
  escalas:
    'Configure os horários de trabalho utilizados para calcular a disponibilidade dos profissionais.',
  estoqueMin: 'Limite de estoque configurado para sinalizar a necessidade de reposição.',
  exportacao: 'Gere arquivos para análise e uso em planilhas externas.',
  fiado: 'Controle valores a pagar e receber, incluindo vendas ou serviços com saldo pendente.',
  fluxo: 'Acompanhe os movimentos financeiros registrados no período.',
  importacao:
    'Selecione uma planilha compatível e confira a prévia antes de confirmar a importação.',
  insumos: 'Vincule produtos e quantidades consumidas na execução de cada serviço.',
  ip: 'Endereço IP privado do computador que executa o servidor local.',
  licenca: 'Licença assinada pelo emissor para ativar a edição correspondente.',
  licencaComercial: 'Consulte os dados de ativação comercial e a validade da licença local.',
  licencaOpcional:
    'A edição opcional pode ser ativada com uma licença assinada; o núcleo local continua disponível.',
  lote: 'Identificador do lote recebido, útil para rastrear produtos e vencimentos.',
  loteValidade: 'Acompanhe os lotes cadastrados, seus saldos e datas de vencimento.',
  margem: 'Indicador da receita de produtos descontado o custo das mercadorias vendidas.',
  movimentoCaixa: 'Escolha a operação de caixa correspondente à entrada ou retirada de dinheiro.',
  movimentoEstoque:
    'Registre compras, entradas, saídas e ajustes do estoque conforme a operação selecionada.',
  ocupacao: 'Compara a ocupação dos horários com a disponibilidade cadastrada dos profissionais.',
  pacoteAgenda: 'Vincule uma sessão de um pacote do pet ao atendimento.',
  pacotes: 'Gerencie sessões adquiridas antecipadamente, validade, consumo e cancelamento.',
  pagamentoPacote: 'Indique se o pagamento do pacote já foi confirmado.',
  perfil: 'O perfil determina as permissões do usuário e as funcionalidades que pode acessar.',
  pin: 'Código de seis dígitos informado durante o pareamento do dispositivo.',
  porta: 'Porta utilizada para acessar o servidor por HTTPS na rede local.',
  porte: 'O porte do pet é utilizado para definir o preço e a duração dos serviços.',
  precoPorte: 'Informe o preço do serviço para cada porte de pet.',
  produtividade: 'Acompanhe os atendimentos realizados e os custos de serviços no período.',
  quantidadePdv:
    'Use unidades inteiras para itens unitários e quantidades fracionárias para produtos vendidos por kg.',
  recompra: 'Estimativa baseada no histórico de compras de ração, quando houver dados suficientes.',
  recorrencia:
    'Crie uma sequência de agendamentos para o mesmo pet e serviço, conforme a frequência selecionada.',
  registros: 'Reúna fotografias e informações documentais do atendimento.',
  repeticoes: 'Quantidade total de atendimentos que você deseja programar na sequência.',
  reposicao: 'Identifica produtos que precisam de atenção conforme o estoque mínimo cadastrado.',
  resgate: 'Quantidade de pontos de fidelidade que o tutor utilizará nesta operação.',
  rota: 'Organização dos compromissos de busca e entrega pelos horários informados.',
  saida: 'Registre a conferência do pet e as observações antes da entrega.',
  segmento: 'Filtre os tutores pelo perfil de relacionamento disponível no cadastro.',
  sessoes: 'Quantidade de atendimentos incluídos no pacote adquirido.',
  statusAgenda: 'Distribuição dos atendimentos conforme os status registrados no período.',
  telemetria:
    'Opção de compartilhamento de estatísticas de uso; consulte as informações antes de ativar.',
  temperamento: 'Registre comportamentos que ajudam a equipe a manejar o pet com segurança.',
  tipoFoto: 'Classifique a fotografia conforme o momento ou finalidade do registro.',
  unidade: 'Define se o produto é controlado por unidade ou por peso.',
  validadeLote: 'Data de vencimento indicada no lote do produto.',
  validadePacote: 'Prazo em dias para utilização das sessões do pacote.',
  valorCaixa: 'Informe o valor da operação selecionada ou o dinheiro inicial disponível para troco.',
  velocidade:
    'Velocidade de comunicação da porta serial; use a configuração indicada pelo fabricante.',
  vinculoAtendimento: 'Associe à venda um atendimento pronto do dia, quando aplicável.',
  whatsapp:
    'Personalize os textos utilizados nos avisos aos tutores, respeitando as variáveis disponíveis.'
} as const;

export type HelpKey = keyof typeof helpContent;
