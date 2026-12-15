# CollabSpace — v0.2.0 candidate

Identidad, sesiones, espacios de trabajo y persistencia PostgreSQL. El laboratorio CRDT de v0.1.0 se mantiene en `/` y la nueva aplicación está en `/workspaces`.

**Estado:** candidato local; no publicar en Internet. El laboratorio todavía no está autenticado. La validación integral de esta versión está pendiente hasta ejecutar los checks y CI.

## Inicio rápido (Windows / PowerShell)

```powershell
node --version # 24.x LTS; Prisma 7 no documenta Node 26 en su matriz
pnpm --version # 10.28.2
Copy-Item apps/api/.env.example apps/api/.env # solo si no existe
pnpm install
docker compose up -d --wait
pnpm db:migrate
pnpm check
pnpm test:api
pnpm dev
```

- Workspaces: `http://127.0.0.1:3000/workspaces`
- Laboratorio original: `http://127.0.0.1:3000/`
- API: `http://127.0.0.1:3001/api/health`
- Swagger: `http://127.0.0.1:3001/docs`
- PostgreSQL: 127.0.0.1:5433 (volumen durable).
- Hocuspocus: 127.0.0.1:1234 (estado del laboratorio no durable).

Usá siempre 127.0.0.1, no localhost, para mantener el origen/cookie exactos. Si ya existe `.env`, no lo sobrescribas. No uses datos reales. No ejecutes `docker compose down -v`: borra el volumen.

Leé [guía de v0.2.0](docs/v0.2.0.md) y [ADR 0004](docs/adr/0004-identity-sessions.md). El comando `pnpm dev:lab` conserva la ejecución anterior sin API; para E2E del laboratorio, detener servidores y ejecutar `pnpm build`, `pnpm exec playwright install chromium`, `pnpm test:e2e`.

## Antecedente: v0.1.0

Laboratorio de ingeniería colaborativa inspirado funcionalmente en espacios de trabajo compartidos. Este repositorio contiene un primer corte de código, no una release validada ni un producto listo para producción.

## Primer objetivo
Dos navegadores independientes agregan notas a un Y.Array compartido por Hocuspocus y convergen. La demo permite estudiar CRDT, updates binarios, state vectors y comunicación WebSocket antes de desarrollar el editor rico. Las notas son operaciones de inserción, no un editor de texto completo.

## Windows / inicio rápido
Requiere Node.js 24 LTS, npm y Git. Desde la raíz descomprimida:

```powershell
node --version
npm exec --yes --package=pnpm@10.28.2 -- pnpm --version
npm exec --yes --package=pnpm@10.28.2 -- pnpm install
npm exec --yes --package=pnpm@10.28.2 -- pnpm check
npm exec --yes --package=pnpm@10.28.2 -- pnpm dev
```

Si ya tenés pnpm 10.28.2 disponible, usá directamente `pnpm install`, `pnpm check` y `pnpm dev`. El primer install debe generar `pnpm-lock.yaml`; revisalo y versionalo. La CI exige ese lockfile. No se incluye uno inventado. Si hay conflictos de versiones, verificá engines, peer dependencies y avisos de seguridad antes de cambiar las versiones.

Abrí `http://127.0.0.1:3000` en dos ventanas. Agregá una nota en cada una y compará el orden y contenido. WebSocket: `ws://127.0.0.1:1234`. Detené el entorno con Ctrl+C. Para pruebas E2E, detené previamente los servidores:

```powershell
pnpm exec playwright install chromium
pnpm test:e2e
```

Si usás npm exec para pnpm, reemplazá cada `pnpm` con `npm exec --yes --package=pnpm@10.28.2 -- pnpm`.

## Seguridad y límites
Solo loopback, sala única, datos ficticios. No exponer en Vercel ni túneles: no hay identidad, permisos ni persistencia durable. Puede perderse contenido al cerrar todos los clientes o reiniciar el servidor. La interfaz indica sincronización inicial, no confirmación durable. La prueba de desconexión es un ensayo de CRDT en memoria, no offline-first de producto.

## Estado comprobado
La creación de archivos, JSON y sintaxis local fue revisada. El entorno de generación no resolvió registry.npmjs.org y no tenía pnpm instalado. No se ejecutaron install, lint, typecheck completo, build, pruebas Yjs ni Playwright. Antes de etiquetar v0.1.0, ejecutar los checks reales y guardar evidencias. No se creó ni publicó un repositorio remoto.

## Documentación
El contexto original se conserva como antecedente. Su instrucción de esperar autorización antes del spike queda superada por la solicitud actual de iniciar v0.1.0; las restricciones de seguridad y publicación siguen vigentes.

- [Contexto maestro](CONTEXT.md)
- [Sprint 0 y backlog](docs/sprint-0.md)
- [Arquitectura y decisiones](docs/architecture.md)
- [Pruebas y seguridad](docs/validation.md)
