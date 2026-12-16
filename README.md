# CollabSpace — v0.4.0 candidate

Plataforma de documentación colaborativa. v0.4.0 incorpora coedición autenticada Tiptap/Yjs, persistencia de snapshots en PostgreSQL y presencia. Mantiene modo REST de páginas no convertidas y laboratorio CRDT de v0.1.0.

## Windows / PowerShell

Node.js 26.x, pnpm 10.28.2; Docker Desktop activo. No sobrescribir `.env`. El puerto Compose local es 15432 (CI 5433); comprobar `docker compose port postgres 5432` y URL de la base antes de migrar.

```powershell
node --version
pnpm --version
if (!(Test-Path 'apps/api/.env')) { Copy-Item apps/api/.env.example apps/api/.env }
pnpm install --no-frozen-lockfile
docker compose up -d --wait
pnpm db:migrate
pnpm db:generate
pnpm check
pnpm test:api
pnpm dev
```

- `http://127.0.0.1:3000/workspaces`: espacios, árbol, editor, activar colaboración tras guardar.
- `http://127.0.0.1:3000/`: laboratorio separado.
- `http://127.0.0.1:3001/api/health`: API. Swagger `/docs`.
- `ws://127.0.0.1:1235/api/collaboration`: sala privada. `ws://127.0.0.1:1234`: laboratorio.

Usar 127.0.0.1 (no localhost), datos ficticios, una instancia. No ejecutar `docker compose down -v` o `prisma migrate reset`. La nueva migración no convierte páginas por sí sola. El título y el borrado de páginas convertidas quedan bloqueados en este corte; conservar el modo REST si se requiere esa operación.

## Validación
Con base de pruebas activa y servidores detenidos:

```powershell
pnpm check
pnpm test:api
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:e2e:pages
pnpm audit
```

Generar lockfile real antes de PR; CI usa `--frozen-lockfile` y Node 26. Los E2E dejan fixtures. Probar reinicio de API, dos sesiones y revocación de acceso. No considerar release validada hasta completar checks locales y CI. No habilitar despliegue público: faltan hardening, TLS, pruebas de carga y persistencia offline.

## Documentación
- [v0.4.0: contrato y aceptación](docs/v0.4.0.md)
- [ADR 0006: estado colaborativo](docs/adr/0006-collaborative-state.md)
- [v0.3.0: páginas y editor](docs/v0.3.0.md) · [ADR 0005](docs/adr/0005-page-storage.md)
- [v0.2.0: identidad](docs/v0.2.0.md) · [ADR 0004](docs/adr/0004-identity-sessions.md)
- [Contexto](CONTEXT.md) · [Arquitectura original](docs/architecture.md)
