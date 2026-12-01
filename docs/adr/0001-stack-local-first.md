# ADR 0001: Stack desktop local-first com PWA na LAN

- Status: proposta
- Data: 2026-12-01

## Contexto

O petshop opera no balcão o dia inteiro e não pode parar por queda de internet. A equipe (banhistas, tosadores) precisa atualizar status e tirar fotos pelo celular/tablet. O produto será vendido para PMEs (pagamento único, implantação).

## Decisão

- **Desktop:** Electron + React + TypeScript + Vite; electron-builder (NSIS) + electron-updater.
- **Banco:** SQLite nativo (`node:sqlite`), um único escritor no processo principal, migrations versionadas e aditivas.
- **Servidor local:** Fastify no processo principal servindo API e o PWA. Escuta em `127.0.0.1` por padrão; LAN habilitada pela UI com HTTPS e pareamento QR + PIN.
- **Contratos:** Zod em `packages/contracts`; regras puras em `packages/domain`.
- **Monorepo:** pnpm workspaces.
- **UI:** shadcn/ui + Radix, Lucide, TanStack Table, React Hook Form + Zod, ECharts. Fontes locais.
- **Testes:** Vitest (domínio), Playwright (E2E e screenshots). CI só no GitHub Actions.
- **Online (P3, opcional):** Cloudflare Workers + D1 para portal de agendamento do tutor e licenças. A operação diária nunca depende dela.

## Por quê

Volume de um petshop (milhares de pets, dezenas de atendimentos/dia) cabe folgado em SQLite. Um único escritor elimina conflitos; o PWA cobre celular/tablet sem app nativo. É o mesmo padrão já validado em PDV-Nexus e Almoxarifado.

## Quando revisar

Se surgir cliente com muitas unidades e usuários simultâneos escrevendo em tempo real, migrar para PostgreSQL embarcado (padrão OficinaAgricola).
