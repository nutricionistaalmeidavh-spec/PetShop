# Contrato de UX

## Comportamento obrigatório

- Toda tela tem estados de carregando, vazio (com ação que orienta) e erro.
- Sucesso só é exibido depois de persistir. Botões de envio bloqueiam clique duplo.
- Ação destrutiva mostra contexto (o que será afetado) e pede confirmação.
- Nenhum dado ou gráfico inventado; sem dados, mostra estado vazio.
- Todo botão, card e atalho faz algo real.
- Nomes de negócio na interface (Tutor, Pet, Banho), nunca identificadores técnicos.

## Telas principais

1. **Agenda do dia** (tela inicial da recepção): colunas por status ou por profissional, arrastar para mudar status, botão "Avisar tutor" quando pronto.
2. **Ficha do pet**: dados, alertas (alergia, temperamento) em destaque no topo, vacinas, histórico com fotos.
3. **PDV**: foco permanente no campo de leitura; F2 foco na leitura, F3 quantidade, F6 pagamento, F8 finalizar; puxar atendimentos prontos do tutor para a venda.
4. **PWA do banhista**: lista do dia, toque grande para avançar status, checklist de entrada, câmera para antes/depois.
5. **Dashboard**: atendimentos do dia, faturamento, ocupação da agenda, vacinas vencendo, estoque abaixo do mínimo.

## Permissões

Validadas no backend. Itens sem permissão não aparecem no menu, e a API recusa com mensagem clara.

## Acessibilidade (WCAG 2.2 AA)

Foco visível, navegação por teclado, modal com foco preso e Escape, `prefers-reduced-motion`, cor nunca é o único sinal, contraste AA. Mobile com navegação inferior; tabelas rolam internamente.
