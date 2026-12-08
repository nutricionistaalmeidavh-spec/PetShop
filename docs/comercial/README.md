# Pacote de venda do PetShop ArtiSys

Material para vender e entregar o PetShop pelo Mercado Livre. O licenciamento segue o mesmo processo dos outros produtos ArtiSys: o comprador é liberado no painel ArtiSys e a Central envia por e-mail o código de ativação, o instalador e o manual. Nada aqui muda esse fluxo.

| Arquivo                                                                    | Para quem | O que é                                                                      |
| -------------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------- |
| [01-instalacao-e-primeiros-passos.md](01-instalacao-e-primeiros-passos.md) | Cliente   | Requisitos, instalar, ativar, primeiro usuário, periféricos, celular, backup |
| [02-manual-de-uso.md](02-manual-de-uso.md)                                 | Cliente   | Uso de cada tela no dia a dia                                                |
| [03-email-de-entrega.md](03-email-de-entrega.md)                           | Victor    | Texto do e-mail pós-venda e da mensagem curta no Mercado Livre               |
| [04-anuncio-mercado-livre.md](04-anuncio-mercado-livre.md)                 | Victor    | Título, descrição, requisitos, perguntas frequentes e lista de fotos         |

## O manual em PDF sai destes arquivos

O `scripts/manual-comercial.py` monta o `Manual-PetShop-ArtiSys.pdf` da release comercial a partir dos arquivos 01 e 02. Para mudar o manual, edite os Markdown. O script **para com erro se encontrar `[DEFINIR]`** nesses dois arquivos, para que nenhum texto provisório chegue ao cliente. Teste local:

```bash
pip install reportlab==4.4.9
python scripts/manual-comercial.py   # gera artifacts/Manual-PetShop-ArtiSys.pdf
```

## Decisões em aberto ([DEFINIR])

Ficam só no e-mail de entrega e no anúncio; o manual PDF traz apenas orientações de uso do sistema.

### Já definidos (08/12/2026)

- **Licença:** vitalícia, 1 computador principal, sem mensalidade.
- **Atualizações:** garantidas por 2 anos a partir da compra.
- **Suporte:** por e-mail, para dúvidas de instalação e uso. **Não inclui configuração remota** (instalação, rede local, impressora, periféricos). Quem quiser contratar responde o e-mail de entrega ou escreve para `sistemas.artisys@gmail.com`. No anúncio do Mercado Livre o endereço não aparece (regra do ML); o texto só diz que pode ser contratada à parte.

### Ainda em aberto

1. **Preço** do anúncio e se existe licença adicional para outra loja.
2. **Atendimento:** dias e horários e prazo de resposta.
3. **Prazo de liberação** depois da compra, garantia e se há versão de teste.
4. **Formato de entrega** no anúncio e **como o e-mail do comprador é obtido** no Mercado Livre (manter o mesmo processo dos outros produtos).

## Pontos a confirmar na homologação no Windows

Itens do manual que dependem do teste físico de `docs/HOMOLOGACAO-WINDOWS.md`:

- **Cupom de 58 mm:** o comprovante é desenhado com 72 mm de largura (bobina de 80 mm). Para 58 mm o manual orienta reduzir a escala na janela de impressão. Confirmar na impressora real (item 4.1); se não ficar legível, vale criar um layout próprio de 58 mm.
- **Aviso do SmartScreen:** o instalador não tem assinatura de código, então o Windows mostra o aviso descrito no manual. Conferir se o texto bate com a tela real (item 1.1).
- **Pasta de dados:** o manual indica `%APPDATA%\PetShop ArtiSys Comercial\dados\backups`. Conferir o caminho na instalação comercial (item 1.4).
- **Balança:** conferir a leitura e a escolha da porta no Electron (item 4.6).
