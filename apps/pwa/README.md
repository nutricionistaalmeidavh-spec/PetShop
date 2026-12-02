# PWA da equipe

O mesmo renderer React do desktop é servido por HTTPS na LAN, sem duplicar regras. O computador principal conserva HTTP restrito ao loopback; a LAN usa outro listener, vinculado ao IP privado escolhido.

## Configuração (opcional)

Configure um certificado TLS com SAN para o IP privado do computador (por exemplo, mkcert/CA local). Instale **apenas o certificado público da CA confiável** nos aparelhos autorizados; nunca distribua chave privada. Não ignore erros do navegador. Configure PETSHOP_LAN_IP, PETSHOP_LAN_PORT, PETSHOP_LAN_CERT e PETSHOP_LAN_KEY no ambiente do processo antes de iniciar. Reserve o IP no roteador, restrinja o firewall à rede privada, não encaminhe a porta para a internet. O modo padrão continua offline, sem LAN.

Em Equipe e sistema → Dispositivos, gere o QR e informe o PIN separado. O convite expira em 5 minutos, tem uso único e bloqueia após 5 PINs incorretos. O celular escaneia, informa nome e PIN, e depois autentica com seu usuário. Revogação invalida o aparelho e suas sessões. No navegador compatível, instale/adiciona à tela inicial pelo menu. Sem rede local, não há gravação offline no celular; a fila outbox permanece futura. Não são armazenados dados de clientes no cache do service worker. Certificado e firewall ainda precisam de homologação física Windows/Android/iOS.

Se houver erro de certificado, IP ou porta, a LAN permanece desativada e a operação local continua; o administrador vê o motivo na tela de dispositivos.

O administrador também pode configurar o IP, a porta, o certificado e a chave PEM pela tela Equipe e sistema → Dispositivos → Configurar HTTPS da rede local. A configuração é salva no diretório de dados e aplicada no próximo início. O certificado e sua chave não são retornados pela API; mantenha o diretório restrito ao usuário do Windows. A configuração por variáveis de ambiente continua opcional e tem precedência.

Fila de reconexão: com a página aberta, alterações não financeiras de estado da agenda podem ser enfileiradas se a comunicação falhar. A fila guarda apenas identificadores de comando/atendimento, revisão e estado, no escopo do operador e instalação. O servidor verifica o escopo e a revisão antes de aplicar. Se houver conflito, revise e descarte a ação; uma nova sessão de outro operador não reenvia a fila. Não confirma pagamentos offline. Após recarregar sem servidor, a página exibe indisponibilidade, não uma cópia da agenda.
