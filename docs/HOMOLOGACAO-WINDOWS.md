# Homologação no Windows — roteiro de aceite

Este roteiro cobre o que os testes automatizados não provam: instalação real, atualização sem perda de dados, periféricos e rede. Nada aqui é verificado pelo CI. Enquanto um item estiver aberto, o sistema não deve ser tratado como homologado para venda.

Ambiente mínimo: Windows 10 ou 11 de 64 bits, usuário sem privilégio de administrador para a operação diária, e um segundo computador ou celular na mesma rede local para o PWA.

Preencha a data, a versão e o resultado de cada item. Anexe as evidências na pasta `qa/homologacao/<data>/`.

## 1. Instalação e primeiro acesso

| #   | Verificação                                           | Como validar                                                                          | Resultado |
| --- | ----------------------------------------------------- | ------------------------------------------------------------------------------------- | --------- |
| 1.1 | Instalador NSIS roda sem aviso bloqueante             | Executar o `.exe` publicado pelo workflow de distribuição comercial, em máquina limpa |           |
| 1.2 | Atalhos e desinstalador criados                       | Menu Iniciar e Painel de Controle                                                     |           |
| 1.3 | Primeiro acesso cria empresa, unidade e administrador | Tela de configuração inicial, com senha forte exigida                                 |           |
| 1.4 | Banco criado na pasta de dados do usuário             | Conferir o caminho e o tamanho do arquivo `petshop.sqlite`                            |           |
| 1.5 | Sistema abre e opera sem internet                     | Desligar a rede antes de abrir o aplicativo                                           |           |

## 2. Atualização e preservação de dados

| #   | Verificação                                                                            | Como validar                                                      | Resultado |
| --- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------- |
| 2.1 | Versão anterior atualiza para a atual pelo canal comercial                             | Instalar a versão anterior, cadastrar dados, atualizar            |           |
| 2.2 | Dados preservados após a atualização                                                   | Conferir tutores, pets, agenda, estoque e caixa cadastrados antes |           |
| 2.3 | Backup automático gerado antes da migração                                             | Conferir o arquivo de backup e a data                             |           |
| 2.4 | Consentimento de download e instalação respeitado                                      | Recusar a atualização e confirmar que o sistema segue funcionando |           |
| 2.5 | Atualização interrompida não corrompe o banco                                          | Encerrar o processo durante a instalação e abrir novamente        |           |
| 2.6 | Cliente com atualizador desativado consegue instalar a versão de transição manualmente | Seguir o procedimento de `docs/COMERCIAL.md`                      |           |

## 3. Backup e restauração

| #   | Verificação                                      | Como validar                                             | Resultado |
| --- | ------------------------------------------------ | -------------------------------------------------------- | --------- |
| 3.1 | Backup manual gera arquivo íntegro               | Executar e conferir o tamanho e a data                   |           |
| 3.2 | Backup automático roda na frequência configurada | Deixar o sistema aberto e conferir os arquivos           |           |
| 3.3 | Restauração recupera o estado exato              | Restaurar em uma máquina diferente e comparar relatórios |           |
| 3.4 | Restauração de outra empresa é recusada          | Tentar restaurar um backup de outra instalação           |           |
| 3.5 | Cópia anterior à restauração é preservada        | Conferir o arquivo gerado antes da troca                 |           |

## 4. Periféricos

| #   | Verificação                                                 | Como validar                                              | Resultado |
| --- | ----------------------------------------------------------- | --------------------------------------------------------- | --------- |
| 4.1 | Impressão de comprovante em 58 mm                           | Imprimir uma venda e conferir as margens e o corte        |           |
| 4.2 | Impressão de comprovante em 80 mm                           | Idem                                                      |           |
| 4.3 | Impressão da ordem de serviço em A4                         | Conferir a identidade visual e a legibilidade             |           |
| 4.4 | Etiqueta de produto sai no tamanho correto                  | Imprimir e medir                                          |           |
| 4.5 | PDFs A4 abrem e paginam corretamente                        | Agenda, financeiro, estoque, comissões e vendas           |           |
| 4.6 | Balança serial lê o peso em kg ou g                         | Conferir a porta, o valor e a confirmação antes de lançar |           |
| 4.7 | Leitor HID digita o código no campo de leitura              | Testar com produto de venda por unidade e fracionado      |           |
| 4.8 | Digitação manual continua disponível com periférico ausente | Desconectar e repetir a venda                             |           |

## 5. PWA e rede local

| #   | Verificação                                   | Como validar                                           | Resultado |
| --- | --------------------------------------------- | ------------------------------------------------------ | --------- |
| 5.1 | Pareamento por QR e PIN em Android real       | Certificado aceito pelo navegador do aparelho          |           |
| 5.2 | Pareamento em iPhone real                     | Idem                                                   |           |
| 5.3 | Convite de uso único não serve duas vezes     | Tentar reutilizar o mesmo convite                      |           |
| 5.4 | Revogação encerra o acesso do aparelho        | Revogar e tentar avançar um status                     |           |
| 5.5 | Fila offline retoma ao reconectar             | Desligar o Wi-Fi do aparelho durante a troca de status |           |
| 5.6 | Rede instável não duplica estados             | Alternar a conexão várias vezes durante o uso          |           |
| 5.7 | Operação financeira continua exigindo conexão | Conferir a mensagem no aparelho offline                |           |

## 6. Acessibilidade e consistência visual

| #   | Verificação                                            | Como validar                                    | Resultado |
| --- | ------------------------------------------------------ | ----------------------------------------------- | --------- |
| 6.1 | Navegação completa por teclado nas telas de operação   | Hoje, agenda, PDV, perfil do pet e busca global |           |
| 6.2 | Leitor de tela anuncia resultados e mudanças de estado | Narrador do Windows ou NVDA                     |           |
| 6.3 | Contraste conferido na tela física                     | Comparar com os pares declarados em `DESIGN.md` |           |
| 6.4 | Foco visível em todos os controles                     | Percorrer com Tab                               |           |
| 6.5 | Alvos de toque adequados no PWA                        | Medir no aparelho real                          |           |
| 6.6 | Capturas depois comparadas com a baseline UI-0         | Guardar na pasta de evidências                  |           |

## 7. Licenciamento comercial

| #   | Verificação                                             | Como validar                                 | Resultado |
| --- | ------------------------------------------------------- | -------------------------------------------- | --------- |
| 7.1 | Ativação com serial válido funciona offline             | Ativar sem internet                          |           |
| 7.2 | Revalidação de 24 horas não bloqueia o uso offline      | Deixar a máquina sem rede por mais de um dia |           |
| 7.3 | Licença revogada é respeitada após a revalidação        | Revogar no emissor e reabrir o sistema       |           |
| 7.4 | Núcleo continua utilizável conforme a política definida | Conferir com `docs/COMERCIAL.md`             |           |

## Registro

| Data | Versão | Responsável | Itens aprovados | Itens reprovados |
| ---- | ------ | ----------- | --------------- | ---------------- |
|      |        |             |                 |                  |
