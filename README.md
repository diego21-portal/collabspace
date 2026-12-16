# CollabSpace — v0.5.0 candidate

Plataforma de documentación colaborativa. v0.4.0 incorpora coedición autenticada Tiptap/Yjs, persistencia de snapshots en PostgreSQL y presencia. Mantiene modo REST de páginas no convertidas y laboratorio CRDT de v0.1.0. v0.5.0 añade copias locales optativas en IndexedDB, edición offline de documentos colaborativos ya abiertos y recuperación tras volver a autenticarte.

## Windows / PowerShell

Node.js 26.x, pnpm 10.28.2; Docker Desktop activo. No sobrescribir `.env`. El puerto Compose local es 15432 (CI 5433); comprobar `docker compose port postgres 5432` y URL de la base antes de migrar.

```powershell
node --version
pnpm --version
if (!(Test-Path 'apps/api/.env')) { Copy-Item apps/api/.env.example apps/api/.env }
pnpm install --frozen-lockfile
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

Usar 127.0.0.1 (no localhost), datos ficticios, una instancia. No ejecutar `docker compose down -v` o `prisma migrate reset`. v0.5.0 no incorpora migraciones ni nuevas dependencias. El título y el borrado de páginas convertidas quedan bloqueados en este corte; conservar el modo REST si se requiere esa operación.

## Validación
Con base de pruebas activa y servidores detenidos:

```powershell
pnpm check
pnpm test:api
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:e2e:pages:compiled # después de pnpm check, sin modificar código
pnpm audit
```

El lockfile de v0.4.0 se conserva. CI usa `--frozen-lockfile` y Node 26. Para evitar compilaciones antiguas en local, `pnpm test:e2e:pages` limpia y recompila antes de correr; usar `:compiled` solo si ya se compiló el código actual. Los E2E dejan fixtures. Probar reinicio de API, dos sesiones y revocación de acceso. No considerar release validada hasta completar checks locales y CI. No habilitar despliegue público: faltan hardening, TLS, pruebas de carga y una PWA completa.

## Borradores locales (v0.5.0)
1. Abrir en línea una página colaborativa con sesión válida. Esperar la sincronización y seleccionar **Habilitar y recuperar borrador local**.
2. Esperar **Copia local guardada**. Usar **Trabajar sin conexión**, o seguir editando si el navegador pierde conectividad. El estado local no equivale a un guardado en PostgreSQL.
3. Restablecer la red y, si la pausa fue manual, pulsar **Volver a conectar**. Esperar **Persistencia confirmada**. Yjs integra las operaciones concurrentes; no se sobrescribe el documento por JSON.
4. Para recuperar una copia tras cerrar una pestaña, abrir nuevamente la página en línea con la misma cuenta y habilitar la recuperación. No se admite iniciar la aplicación desde cero completamente offline.
5. Las copias son optativas, no cifradas y se conservan incluso al cerrar sesión. No usar en equipos compartidos. Desde Mis espacios se pueden borrar explícitamente las copias de la cuenta tras cerrar sus otras pestañas; esta acción puede eliminar cambios aún no sincronizados. La revocación se comprueba al volver a tener conexión.

## Documentación
- [v0.5.0: alcance, pruebas y límites](docs/v0.5.0.md)
- [ADR 0007: borradores offline](docs/adr/0007-offline-drafts.md)
- [v0.4.0: contrato y aceptación](docs/v0.4.0.md)
- [ADR 0006: estado colaborativo](docs/adr/0006-collaborative-state.md)
- [v0.3.0: páginas y editor](docs/v0.3.0.md) · [ADR 0005](docs/adr/0005-page-storage.md)
- [v0.2.0: identidad](docs/v0.2.0.md) · [ADR 0004](docs/adr/0004-identity-sessions.md)
- [Contexto](CONTEXT.md) · [Arquitectura original](docs/architecture.md)
