# Distribuição comercial PetShop

A edição livre continua com núcleo local e sem ativação obrigatória. A edição comercial distribuída pela ArtiSys tem chave pública fixada no binário durante o build; não aceita chave indicada pelo cliente e não libera APIs operacionais antes da ativação. O código de seis dígitos e o e-mail são enviados via Central existente. A Central assina o direito de uso vinculado ao identificador da instalação, com produto PETSHOP. O direito é validado offline no computador principal, inclusive para a LAN. Após a ativação, a edição comercial consulta a Central na abertura e a cada 24 horas, sem exigir conexão permanente. Falhas de rede ou respostas inválidas preservam a licença local; novas tentativas ocorrem após 15 minutos em caso de falha.

O comprador recebe boas-vindas com código de uso único de 48 horas, links diretos do instalador e manual PDF. No painel, a licença tem validade opcional (em branco, vitalícia). Reativar emite novo código e reenvia e-mail; não cancela a licença. Antes da publicação do instalador e manual, a Central rejeita emissão para evitar enviar links quebrados.

A primeira edição comercial usa instalador e identificador de aplicação próprios, para não substituir a edição livre. Atualização comercial é manual nesta etapa; reinstalação deve preservar a pasta de dados. A licença offline vitalícia já emitida não é revogável instantaneamente sem conexão. Cancelar ou desvincular no painel bloqueia a instalação após resposta explícita de inatividade da Central. O bloqueio é persistido localmente, inclusive após reinício offline; para liberar novamente, é necessário novo código de ativação. Uma instalação permanentemente offline não recebe a revogação. A proteção não é DRM inviolável: o núcleo é aberto e os dados locais pertencem ao cliente.

## Publicação

1. Publicar primeiro o Worker da Central e o mailer existentes com a rota PetShop. Preservar todas as configurações e segredos.
2. Executar o workflow de distribuição comercial na main, com `.github/commercial-release.json` indicando a versão do desktop. O workflow consulta apenas a chave pública HTTPS da Central, valida a chave, gera o instalador com o bloqueio e executa o smoke; gera manual e SHA256SUMS.
3. A release `petshop-comercial-vX.Y.Z` deve conter `PetShop-ArtiSys-Comercial-Setup-x64.exe` e `Manual-PetShop-ArtiSys.pdf`. A Central verifica ambos antes de enviar.
4. Validar os links `/download/petshop` e `/manual/petshop.pdf`. Não emitir licenças para clientes antes dessa verificação.

Nenhuma API de IA, assinatura mensal ou novo serviço pago é necessário para o núcleo. O envio comercial usa a infraestrutura existente, sujeita aos limites da conta.

## Material de venda

Manuais do cliente, e-mail de entrega e anúncio do Mercado Livre ficam em [docs/comercial/](comercial/README.md). O manual PDF da release é gerado a partir de `docs/comercial/01-*.md` e `02-*.md`.
