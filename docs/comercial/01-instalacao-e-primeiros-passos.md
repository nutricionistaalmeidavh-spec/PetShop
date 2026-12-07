# PetShop ArtiSys — Instalação e primeiros passos

Este guia é para você, dono ou responsável pelo pet shop. Siga na ordem: em cerca de 30 minutos o sistema estará pronto para o primeiro atendimento.

## 1. O que você precisa

- Um computador com **Windows 10 ou Windows 11 de 64 bits**. Ele será o computador principal da loja: é nele que os dados ficam guardados.
- **Internet só para baixar e ativar.** Depois disso o sistema funciona sem internet.
- O **e-mail usado na compra** e o **código de ativação de seis dígitos** que a ArtiSys enviou para esse e-mail.
- Opcional: impressora térmica de cupom (58 mm ou 80 mm) instalada no Windows, leitor de código de barras USB, balança com saída serial (USB-serial) e celulares ou tablets na mesma rede Wi-Fi da loja.

Dica: se puder, use um computador que fique ligado durante todo o expediente. Os celulares da equipe só acessam o sistema enquanto ele estiver ligado.

## 2. Instalar

1. Abra o e-mail de entrega da ArtiSys e clique no link **Baixar o instalador**. O arquivo se chama `PetShop-ArtiSys-Comercial-Setup-x64.exe`.
2. Dê dois cliques no arquivo baixado.
3. O Windows pode mostrar a tela azul **"O Windows protegeu o computador"**. Isso acontece com programas de empresas menores que ainda não têm assinatura digital paga. Clique em **Mais informações** e depois em **Executar assim mesmo**. Só faça isso com o arquivo baixado pelo link oficial do e-mail.
4. Siga o instalador até o fim. Um atalho **PetShop ArtiSys Comercial** fica no Menu Iniciar.

## 3. Ativar a licença

Na primeira vez que abrir, o sistema mostra a tela **Ative seu PetShop ArtiSys**.

1. Confirme que o computador está com internet.
2. Em **E-mail da compra**, digite o mesmo e-mail que recebeu a mensagem da ArtiSys.
3. Em **Código de ativação**, digite os seis números do e-mail.
4. Clique em **Ativar licença**.

Pontos importantes:

- O código vale por **48 horas** e só pode ser usado **uma vez**. Se ele vencer, peça outro ao suporte. A sua licença não vence junto com o código.
- Depois de ativado, o sistema funciona sem internet. Quando houver conexão, ele confere a licença sozinho, sem atrapalhar o uso.
- A ativação é feita **somente no computador principal**. Celulares e tablets da equipe não precisam de licença própria.

## 4. Configurar a loja e criar o administrador

Logo após a ativação aparece a tela **Vamos configurar sua loja**.

1. **Nome da loja**: como ele vai aparecer no sistema e nos comprovantes.
2. **Seu nome**, **Login** (letras, números, ponto ou hífen) e **Senha**.
3. A senha precisa ter **pelo menos 12 caracteres, com letras e números**. Uma frase fácil de lembrar funciona bem, por exemplo `banho de sexta 2026`.
4. Confirme a senha e conclua.

Esse primeiro usuário é o **Administrador**. Guarde a senha em lugar seguro e não use esse login no dia a dia do balcão.

## 5. Cadastrar a equipe

Vá em **Gestão > Equipe** e clique em **Novo usuário**. Crie um login para cada pessoa. Assim o sistema registra quem fez cada venda, entrega ou estorno.

| Perfil               | Para quem                  | O que pode fazer                                   |
| -------------------- | -------------------------- | -------------------------------------------------- |
| **Administrador**    | Dono ou gerente            | Tudo, inclusive estornos, backup e configurações   |
| **Recepção/Caixa**   | Balcão e atendimento       | Agenda, tutores e pets, PDV, caixa                 |
| **Banhista/Tosador** | Quem dá banho e faz a tosa | Ver a agenda do dia e avançar o andamento dos pets |

## 6. Primeiros cadastros (antes do primeiro atendimento)

Faça nesta ordem:

1. **Serviços** (menu **Serviços**): banho, tosa, hidratação etc., com **preço e duração por porte** (P, M, G e GG).
2. **Horários de trabalho** (opcional, em **Gestão > Visão geral > Escalas**): os dias e horários de cada profissional. Deixe em branco se não quiser que a agenda limite os horários. Ali também ficam os **feriados e bloqueios**.
3. **Produtos** (menu **Estoque**), se você vende ração, petiscos e acessórios.
4. **Tutores e pets** (menu **Tutores**). Se você já tem uma lista em planilha, veja a seção 11.

## 7. Impressora de cupom (58 mm ou 80 mm)

O PetShop imprime pela impressora do Windows. Não existe configuração de impressora dentro do sistema.

1. Instale a impressora térmica com o **driver do fabricante** (Elgin, Bematech, Epson, Daruma, Tanca e similares trazem o driver no CD ou no site).
2. No Windows, abra **Configurações > Bluetooth e dispositivos > Impressoras e scanners**, escolha a térmica e, em **Preferências de impressão**, selecione o papel de **80 mm** ou **58 mm** e o corte automático, se houver.
3. Faça uma venda de teste no PDV, abra o comprovante e clique em **Imprimir / salvar PDF**.
4. Na janela de impressão escolha a impressora térmica, **Margens: nenhuma** e desmarque **Cabeçalhos e rodapés**.
5. **Papel de 58 mm:** o cupom é desenhado para 80 mm. Na mesma janela, em **Mais configurações**, use **Escala: ajustar à área de impressão** (ou personalizada, cerca de 75%). Confira se o total e os pagamentos saíram inteiros antes de usar com cliente.

O mesmo botão permite **salvar em PDF** para mandar o comprovante por WhatsApp. O comprovante é **não fiscal**.

Etiquetas de preço (em **Estoque**) e a ordem de serviço (na **Agenda**) também são impressas pela janela de impressão do Windows. Use papel A4 ou etiqueta conforme a sua impressora.

## 8. Leitor de código de barras

Leitores USB comuns funcionam sem configuração: eles "digitam" o código e o Enter. No PDV, clique no campo **Produto / código de barras (F2)** e passe o produto. Se o leitor parar, você sempre pode digitar o código ou o nome do produto.

## 9. Balança (venda de ração a granel)

A balança é opcional e precisa de **saída serial** (cabo serial ou USB-serial) que envie o peso em texto, em kg ou g. Balanças que só mostram o peso no visor não se conectam ao computador; nesse caso digite o peso à mão.

1. Instale o driver USB-serial que veio com a balança.
2. No PDV, ao vender um produto cadastrado **por kg**, abra **Balança serial (opcional)**.
3. Em **Velocidade da porta**, escolha a mesma velocidade do manual da balança (o mais comum é **9600**).
4. Coloque o produto, clique em **Ler peso da balança**, escolha a porta quando o Windows perguntar e confira a leitura.
5. Se o peso estiver certo, clique em **Usar peso**. Sempre confira o peso mostrado com o visor da balança.

## 10. Usar no celular e no tablet (rede local)

Recepcionistas e banhistas podem usar o sistema no celular, **pela rede Wi-Fi da loja**, sem internet e sem pagar licença extra. O computador principal precisa estar ligado.

Esta é a configuração mais técnica do sistema, porque a conexão é protegida (HTTPS) e precisa de um certificado de segurança. Faça uma vez só:

1. **Fixe o endereço do computador no roteador** (reserva de IP / DHCP estático), para ele não mudar. Anote o IP, por exemplo `192.168.0.10`.
2. **Gere o certificado** para esse IP com uma ferramenta de certificado local, como o **mkcert**. Ela cria dois arquivos `.pem` (certificado e chave) e um certificado de autoridade (CA).
3. No PetShop, vá em **Gestão > Equipe > Dispositivos da rede local > Configurar HTTPS da rede local**. Informe o **IP privado do computador**, a **Porta HTTPS** e escolha os arquivos **Certificado PEM** e **Chave privada PEM**. Feche e abra o sistema.
4. Instale **apenas o certificado da autoridade (CA)** nos celulares autorizados. Nunca copie a chave privada para o celular.
5. Quando o Windows perguntar, permita o PetShop **somente em redes privadas**. Nunca libere a porta do sistema para a internet no roteador.

Para cada aparelho:

1. No computador, em **Dispositivos da rede local**, clique em **Gerar QR Code**. Aparecem o QR code e um **PIN**.
2. No celular, conectado ao mesmo Wi-Fi, leia o QR code com a câmera, dê um nome ao aparelho e digite o PIN.
3. Entre com o login da pessoa.
4. No menu do navegador, toque em **Adicionar à tela inicial** para ter o ícone como um aplicativo.

O convite vale 5 minutos e serve uma vez só. Se um celular for perdido ou um funcionário sair, **revogue** o aparelho na mesma tela.

[DEFINIR] A configuração da rede local é incluída no suporte de instalação ou é um serviço à parte? Ajustar este parágrafo conforme a política de suporte.

## 11. Trazer seus dados de planilha

Se você já tem clientes em planilha, vá em **Gestão > Visão geral > Exportações**:

1. Baixe o **modelo** (CSV) de tutores e preencha. Depois faça o mesmo com pets e produtos.
2. Importe **primeiro os tutores, depois os pets**. O telefone do tutor é o que liga o pet ao dono.
3. Confira a **prévia**, corrija as linhas com erro e só então confirme.
4. Planilhas do Excel (XLSX): até mil linhas, na primeira aba, sem fórmulas. Não deixe o Excel transformar telefone e código de barras em número.

A importação de produtos não cria saldo de estoque. Lance a contagem inicial pelo **Estoque**.

## 12. Backup e restauração

**Seus dados ficam no computador da loja, não na internet.** Se o computador queimar ou for roubado sem backup, os dados se perdem. Por isso:

- O sistema faz **um backup automático por dia** enquanto estiver aberto.
- Você pode fazer um backup a qualquer momento em **Gestão > Equipe > Backup > Fazer backup agora**. A tela mostra onde o arquivo foi salvo.
- Os backups ficam na pasta de dados do sistema, dentro de `backups`. Normalmente: `C:\Users\<seu usuário>\AppData\Roaming\PetShop ArtiSys Comercial\dados\backups`.
- **Uma vez por semana, copie essa pasta para fora do computador**: pen drive, HD externo ou Google Drive/OneDrive. Backup que fica só no mesmo computador não protege contra defeito ou roubo.

Para **restaurar**:

1. Em **Gestão > Equipe > Backup > Restaurar backup**, escolha a cópia na lista.
2. Digite `RESTAURAR` para confirmar.
3. Feche o PetShop por completo e abra de novo. A troca acontece nessa abertura.
4. Antes de trocar, o sistema guarda uma cópia dos dados atuais. Depois de restaurar, todos precisam entrar de novo e os celulares precisam ser pareados outra vez.

Só é possível restaurar backups **da mesma loja**.

**Trocar de computador:** fale com o suporte antes de formatar ou desinstalar. Você vai precisar de um novo código de ativação e de levar a pasta de backups para o computador novo.

## 13. Atualizações

Quando houver versão nova, a ArtiSys avisa por e-mail. Antes de atualizar, **faça um backup** (seção 12). Baixe o instalador pelo mesmo link da compra e execute por cima: seus dados são mantidos. O sistema só baixa ou instala algo com a sua autorização.

## 14. Precisa de ajuda?

Veja o **Manual de uso** para o dia a dia de cada tela. Para falar com o suporte, responda ao e-mail de entrega ou escreva para **contato@artisys.dev** informando:

- versão do Windows e do PetShop;
- o que você estava fazendo e a mensagem que apareceu (uma foto da tela ajuda muito).

Nunca envie senhas, códigos de ativação já usados por outra pessoa ou dados pessoais dos seus clientes.

[DEFINIR] Horário de atendimento, prazo de resposta e canais (e-mail, WhatsApp, acesso remoto).
