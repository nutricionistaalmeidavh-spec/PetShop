# Reuso: módulos e open source

## Módulos `artisys-*` a consumir (conferir no repositório `utilidades`)
| Necessidade | Módulo |
|---|---|
| Login, perfis | artisys-auth-rbac |
| Auditoria | artisys-audit-log |
| Backup/restauração | artisys-backup |
| Configurações | artisys-settings |
| Servidor local, PWA na LAN, pareamento | artisys-local-backend, artisys-pwa-runtime |
| Outbox/sincronização | artisys-sync, artisys-eventbus |
| Importação/exportação | artisys-importer, artisys-exporter |
| Relatórios, dashboard, PDF | artisys-reporting, artisys-dashboard, artisys-pdf |
| Impressora térmica, balança | artisys-printing, artisys-serialport |
| Fotos (câmera) e upload | artisys-capture, artisys-upload, artisys-storage |
| Casca Electron, segurança, release | artisys-desktop-shell, artisys-security, artisys-release |
| Licença, feature flags | artisys-licensing, artisys-feature-flags |
| QA | artisys-qa |

Pendente: confirmar versões em `catalog/modules.json` e registrar em `artisys-modules.lock.json`.

## Open source
Nenhum candidato novo aprovado ainda. Candidatos seguem a triagem do kickoff (licença, modo de execução, uso concreto) antes de entrar aqui.
