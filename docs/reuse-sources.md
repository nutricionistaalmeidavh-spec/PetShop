# Reuso: módulos e open source

## Módulos `artisys-*` a consumir (conferir no repositório `utilidades`)

| Necessidade                            | Módulo                                                   |
| -------------------------------------- | -------------------------------------------------------- |
| Login, perfis                          | artisys-auth-rbac                                        |
| Auditoria                              | artisys-audit-log                                        |
| Backup/restauração                     | artisys-backup                                           |
| Configurações                          | artisys-settings                                         |
| Servidor local, PWA na LAN, pareamento | artisys-local-backend, artisys-pwa-runtime               |
| Outbox/sincronização                   | artisys-sync, artisys-eventbus                           |
| Importação/exportação                  | artisys-importer, artisys-exporter                       |
| Relatórios, dashboard, PDF             | artisys-reporting, artisys-dashboard, artisys-pdf        |
| Impressora térmica, balança            | artisys-printing, artisys-serialport                     |
| Fotos (câmera) e upload                | artisys-capture, artisys-upload, artisys-storage         |
| Casca Electron, segurança, release     | artisys-desktop-shell, artisys-security, artisys-release |
| Licença, feature flags                 | artisys-licensing, artisys-feature-flags                 |
| QA                                     | artisys-qa                                               |

Pendente: confirmar versões em `catalog/modules.json` e registrar em `artisys-modules.lock.json`.

## Open source

Nenhum candidato novo aprovado ainda. Candidatos seguem a triagem do kickoff (licença, modo de execução, uso concreto) antes de entrar aqui.

Catálogo verificado em `utilidades` commit 9414210529545fed1995a4dfc90efedf6a04918c. Versões e decisão de consumo em `artisys-modules.lock.json`. Verificador Ed25519 0.1.0 vendorizado com licença MIT; parser serial adaptado ao Web Serial e saída textual estável, sem pacote nativo. Demais módulos avaliados, mantendo implementações locais já existentes para evitar troca de banco/arquitetura e dependências redundantes. Lock registra a avaliação, não declara importação de todos os módulos.

### UI-1 — Nunito

`@fontsource-variable/nunito@5.2.7` (SIL Open Font License 1.1, copyright The Nunito Project Authors). Dependência fixa de build, importada pelo Vite e servida localmente; nenhuma requisição a CDN em runtime. A licença original do pacote é emitida em `dist/renderer/licenses/Nunito-OFL.txt`. Origem: https://fontsource.org/fonts/nunito/use.

### Nunito estática para PDFs

Fontes OFL 1.1 vendorizadas sem alteração da revisão `c7e2740188205a85323c7385547f6f59b4f2245a` do repositório Google Fonts (`ofl/nunito/Nunito-Regular.ttf` e `Nunito-Bold.ttf`, com `OFL.txt`). Incorporadas aos PDFs localmente; nenhuma requisição externa. A versão variável do renderer permanece separada.
