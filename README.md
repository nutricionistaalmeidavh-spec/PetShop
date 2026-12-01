# PetShop ArtiSys

Sistema de gestão para petshop (banho e tosa, loja e, opcionalmente, clínica e hotel), **local-first**: roda no computador do balcão, funciona sem internet e deixa celulares e tablets da equipe usarem o sistema pela rede local (PWA na LAN).

> **Status:** P0 em andamento. Já funciona: primeiro acesso, login com perfis, tutores e pets, serviços por porte, agenda do dia com status até a entrega, equipe e backup manual. Ver [docs/ROADMAP.md](docs/ROADMAP.md).

## Rodando

```bash
pnpm install
pnpm build          # front-end + processo principal do Electron
pnpm --filter @petshop/desktop run servidor   # servidor local em http://127.0.0.1:4780
pnpm --filter @petshop/desktop run electron   # app de balcão (Windows)
pnpm dev            # desenvolvimento (Vite em :5173 + servidor com recarga)
pnpm test           # domínio, contratos e API
pnpm e2e            # Playwright: primeiro acesso → tutor/pet → agendar → entregar
```

## Para quem é

Petshops pequenos e médios brasileiros (1 a 3 unidades, 2 a 15 funcionários) que hoje controlam agenda de banho e tosa em caderno/WhatsApp e vendem produtos sem controle de estoque confiável.

## Problemas que resolve

1. **Agenda de banho e tosa** com status em tempo real (chegou, no banho, na tosa, pronto, entregue) visível no balcão e no tablet do banhista.
2. **Ficha do pet**: tutor, espécie, raça, porte, peso, temperamento, alergias, vacinas e histórico de serviços com fotos.
3. **PDV e estoque**: venda de produtos e serviços no mesmo caixa, estoque por movimentos (ledger), ração a granel por peso.
4. **Pacotes e recorrência**: pacotes de banhos pré-pagos com saldo e lembrete do próximo banho.
5. **Avisos ao tutor**: "seu pet está pronto", lembrete de vacina e de retorno via WhatsApp (link pronto, envio pelo próprio WhatsApp da loja).

## O que NÃO é

- Não emite nota fiscal (NF-e/NFC-e fica com solução externa).
- Não é sistema hospitalar veterinário completo (o módulo clínica cobre prontuário simples, vacinas e receitas).
- Não depende de nuvem para a operação diária. A parte online (agendamento pelo tutor, licenças) é opcional.
- Não processa pagamento: Pix e cartão são confirmados manualmente no caixa.

## Estrutura

```
apps/
  desktop/        Electron + React (balcão, caixa, gestão) e servidor local da LAN
  pwa/            PWA para celular/tablet (banhista, tosador, recepção móvel)
packages/
  contracts/      Schemas Zod + tipos compartilhados entre apps
  domain/         Regras de negócio puras (agenda, pacotes, estoque, caixa), testadas
docs/
  ROADMAP.md      Marcos P0 a P4
  DOMAIN.md       Modelo de dados e regras do negócio petshop
  adr/            Decisões de arquitetura
  reuse-sources.md Módulos artisys-* e open source a reaproveitar
qa/flows/         Fluxos de QA (smoke)
DESIGN.md         Tokens visuais e intenção de design
UX-CONTRACT.md    Comportamento observável, permissões e acessibilidade
```

## Stack (resumo)

Electron + React + TypeScript + Vite, SQLite nativo (`node:sqlite`) com migrations versionadas, servidor local (Fastify) servindo API e PWA para a LAN, electron-builder (NSIS) + electron-updater. Detalhes em [docs/adr/0001-stack-local-first.md](docs/adr/0001-stack-local-first.md).

## Rede local, backup e instalador

A configuração do certificado e pareamento por QR/PIN está em [apps/pwa/README.md](apps/pwa/README.md). Em Equipe e sistema, o administrador pode programar restauração de backup da mesma empresa; feche todas as instâncias e reabra para aplicar. O fluxo preserva uma cópia dos dados anteriores e invalida sessões e aparelhos. O workflow `Windows installer` produz NSIS e metadados de atualização como artefatos; não publica automaticamente releases. A atualização só baixa e instala após autorizações explícitas; o pacote não é assinado comercialmente.

O núcleo permanece livre, sem licença obrigatória. Para licença comercial opcional, configure a chave pública Ed25519 do emissor e use o identificador da instalação; a assinatura é verificada offline. Consulte o manual e o lock de módulos ArtiSys para os limites dos periféricos e integrações.
