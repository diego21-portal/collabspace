# CollabSpace — v0.3.0 candidate

Plataforma de colaboración en tiempo real en desarrollo. La versión 0.3.0 agrega páginas privadas jerárquicas y un editor de texto enriquecido. La edición simultánea autenticada pertenece a v0.4.0; el laboratorio CRDT original permanece separado en `/`.

## Inicio rápido (Windows / PowerShell)

Node.js 24 LTS y pnpm 10.28.2. Si usás NVM para Windows, elegí una versión 24.x concreta instalada. Docker Desktop debe estar iniciado.

```powershell
node --version
pnpm --version
if (!(Test-Path 'apps/api/.env')) { Copy-Item apps/api/.env.example apps/api/.env }
pnpm install
docker compose up -d --wait
pnpm db:migrate
pnpm check
pnpm test:api
pnpm dev
```

- Workspaces y editor: `http://127.0.0.1:3000/workspaces` → abrir un espacio.
- Laboratorio CRDT original: `http://127.0.0.1:3000/`.
- API: `http://127.0.0.1:3001/api/health`; Swagger: `http://127.0.0.1:3001/docs`.
- PostgreSQL: 127.0.0.1:5433; Hocuspocus: 127.0.0.1:1234.

Usá 127.0.0.1, no localhost. No sobrescribas `.env` ni borres el volumen de PostgreSQL. El comando `pnpm db:migrate` aplica las migraciones ya versionadas, sin recrear las tablas anteriores. `pnpm db:studio` permite inspeccionar la base local.

## Pruebas

Con los servidores web/API/WS detenidos y la base local de pruebas activa:

```powershell
pnpm check
pnpm test:api
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:e2e:pages
pnpm audit
```

`pnpm check` ejecuta lint, typecheck, unit tests y build. La suite de páginas Playwright registra cuentas ficticias y deja fixtures en la base de pruebas; usar datos descartables, no producción. CI usa un PostgreSQL efímero y lockfile congelado. Actualizá y versioná `pnpm-lock.yaml` mediante `pnpm install` antes de crear el PR.

## Alcance y seguridad

- Páginas privadas por membresía del workspace; OWNER y MEMBER pueden editar. Árbol con hasta 500 páginas y ocho niveles; padre fijo al crear.
- Tiptap + ProseMirror, JSONB validado por esquema en servidor; guardado explícito o Ctrl+S, revisión optimista, 409 al intentar sobrescribir una revisión vieja, eliminación de hojas confirmada.
- No hay coedición privada, autosave, borrador offline, imágenes/links, historial de revisiones ni invitaciones en este corte. No conectar las páginas privadas al laboratorio WebSocket anónimo.
- Solo loopback y datos ficticios. No desplegar públicamente todavía. Nunca subir `.env` ni secretos.

## Documentación

- [v0.3.0: especificaciones y validación](docs/v0.3.0.md)
- [ADR 0005: almacenamiento de páginas](docs/adr/0005-page-storage.md)
- [v0.2.0: identidad y workspaces](docs/v0.2.0.md)
- [ADR 0004: sesiones](docs/adr/0004-identity-sessions.md)
- [Arquitectura original](docs/architecture.md) · [Contexto maestro](CONTEXT.md) · [Sprint 0](docs/sprint-0.md) · [Validación inicial](docs/validation.md)

El código de v0.3.0 es candidato a release: instalación, lockfile actualizado, generación Prisma, migración, checks, auditoría y CI deben validarse antes de publicar el tag.
