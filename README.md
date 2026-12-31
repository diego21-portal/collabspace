# CollabSpace

## Project Components

| Component | Version | Status |
|-----------|---------|--------|
| Platform | v1.0.0 | Released - restricted deployment |
| Mobile | v0.1.0 | Foundations - development paused |
| Cloud | v0.6.0 | Kubernetes and Helm |

### Releases

- [Cloud v0.6.0](https://github.com/diego21-portal/collabspace/releases/tag/cloud-v0.6.0)

- [Cloud v0.5.0](https://github.com/diego21-portal/collabspace/releases/tag/cloud-v0.5.0)

- [Cloud v0.4.0](https://github.com/diego21-portal/collabspace/releases/tag/cloud-v0.4.0)

- [Cloud v0.3.0](https://github.com/diego21-portal/collabspace/releases/tag/cloud-v0.3.0)

- [Platform v1.0.0](https://github.com/diego21-portal/collabspace/releases/tag/v1.0.0)
- [Mobile v0.1.0](https://github.com/diego21-portal/collabspace/releases/tag/mobile-v0.1.0)
- [Cloud v0.2.0](https://github.com/diego21-portal/collabspace/releases/tag/cloud-v0.2.0)
- [Cloud v0.1.0](https://github.com/diego21-portal/collabspace/releases/tag/cloud-v0.1.0)

### Continuous Integration

[![Kubernetes CI](https://github.com/diego21-portal/collabspace/actions/workflows/kubernetes-ci.yml/badge.svg)](https://github.com/diego21-portal/collabspace/actions/workflows/kubernetes-ci.yml)

[![Infrastructure CI](https://github.com/diego21-portal/collabspace/actions/workflows/infrastructure-ci.yml/badge.svg)](https://github.com/diego21-portal/collabspace/actions/workflows/infrastructure-ci.yml)

### Cloud Engineering

CollabSpace Cloud provides provider-independent infrastructure
contracts and AWS and Oracle OCI foundations using Terraform.

- [Infrastructure](infrastructure/README.md)
- [Cloud Architecture](docs/cloud/architecture.md)
- [Cloud Roadmap](docs/cloud/roadmap.md)
- [Infrastructure Security](infrastructure/SECURITY.md)

Cloud foundations are validated without provisioning real
cloud resources. Production cloud deployment remains unverified.



Plataforma de documentación colaborativa. v0.4.0 incorpora coedición autenticada Tiptap/Yjs, persistencia de snapshots en PostgreSQL y presencia. Mantiene modo REST de páginas no convertidas y laboratorio CRDT de v0.1.0. v0.5.0 añade copias locales optativas en IndexedDB, edición offline de documentos colaborativos ya abiertos y recuperación tras volver a autenticarte. v0.6.0 incorpora comentarios de página y versiones persistidas con nombre, accesibles desde Abrir revisión. v0.7.0 incorpora un tablero Kanban privado por workspace, accesible desde el árbol de páginas. v0.8.0 añade una pizarra privada con nodos, conexiones y guardado explícito de revisiones. v0.9.0 incorpora búsqueda global de recursos persistidos, archivos privados y exportación JSON. v0.10.0 endurece HTTP/WS, validación de texto, límites, métricas y operación local.

## Producto integrado

Documentos Tiptap/Yjs, tareas Kanban, pizarra SVG, búsqueda textual, archivos privados, comentarios, versiones y herramientas operativas. La nueva portada `/welcome` y el dashboard ofrecen acceso directo a las herramientas. El laboratorio original sigue disponible en `/` en desarrollo local; en el build HTTPS, `/` muestra la portada de producto.

**Despliegue:** demo restringida de una instancia mediante Caddy, HTTPS, cookie Secure y WebSocket privado de mismo origen. PostgreSQL, API y Next no exponen puertos directos. No es SaaS abierto al público; exige allowlist de IP y firewall, datos ficticios y validación de seguridad. [Guía de despliegue](docs/deployment.md) · [Contrato y aceptación v1.0.0](docs/v1.0.0.md).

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

Usar 127.0.0.1 (no localhost), datos ficticios, una instancia. No ejecutar `docker compose down -v` o `prisma migrate reset`. v0.6.0 añadió comentarios y versiones; v0.7.0 añade KanbanTask mediante otra migración aditiva, sin nuevas dependencias. El título y el borrado de páginas convertidas quedan bloqueados en este corte; conservar el modo REST si se requiere esa operación.

## Validación
Con base de pruebas activa y servidores detenidos:

```powershell
pnpm clean:build
pnpm check
pnpm test:api
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:e2e:pages:compiled # después de pnpm check, sin modificar código
pnpm audit
```

El lockfile de v0.4.0 se conserva. CI usa `--frozen-lockfile` y Node 26. Para evitar compilaciones antiguas en local, `pnpm test:e2e:pages` limpia y recompila antes de correr; usar `:compiled` solo si ya se compiló el código actual. Los E2E dejan fixtures. Probar reinicio de API, dos sesiones y revocación de acceso. No considerar release validada hasta completar checks locales y CI. Para una demo HTTPS restringida, seguir [despliegue](docs/deployment.md) y validar el nuevo workflow de smoke. No habilitar acceso irrestricto: faltan controles y validaciones de producción.

## Borradores locales (v0.5.0)
1. Abrir en línea una página colaborativa con sesión válida. Esperar la sincronización y seleccionar **Habilitar y recuperar borrador local**.
2. Esperar **Copia local guardada**. Usar **Trabajar sin conexión**, o seguir editando si el navegador pierde conectividad. El estado local no equivale a un guardado en PostgreSQL.
3. Restablecer la red y, si la pausa fue manual, pulsar **Volver a conectar**. Esperar **Persistencia confirmada**. Yjs integra las operaciones concurrentes; no se sobrescribe el documento por JSON.
4. Para recuperar una copia tras cerrar una pestaña, abrir nuevamente la página en línea con la misma cuenta y habilitar la recuperación. No se admite iniciar la aplicación desde cero completamente offline.
5. Las copias son optativas, no cifradas y se conservan incluso al cerrar sesión. No usar en equipos compartidos. Desde Mis espacios se pueden borrar explícitamente las copias de la cuenta tras cerrar sus otras pestañas; esta acción puede eliminar cambios aún no sincronizados. La revocación se comprueba al volver a tener conexión.

## Comentarios e historial (v0.6.0)
Abrí una página REST o colaborativa y seleccioná **Abrir revisión**. Publicá comentarios, resolvé o reabrí los propios (OWNER puede moderar todos), y creá una versión de la última revisión persistida. Las versiones son checkpoints explícitos: no copian borradores locales ni sobrescriben la historia Yjs. Para ver cambios de otros participantes usá **Actualizar revisión**. Comentarios e historial requieren API disponible; no se almacenan en IndexedDB. Al eliminar una página REST, se eliminan sus comentarios y versiones por cascada. No hay restauración destructiva, anclajes en texto ni menciones en este corte.

La CI del merge de v0.5.0 falló en `test:api` por un conflicto de serialización. v0.6.0 reintenta P2034 y conflictos PostgreSQL 40001/40P01 (incluido el driver adapter) hasta cinco intentos totales; conserva Serializable y el límite de páginas. Las suites HTTP se ejecutan secuencialmente por compartir una base y recursos de hashing; las pruebas de concurrencia explícita se mantienen y se amplían. El PR #5 y la CI del merge c479282f pasaron tras corregir la clasificación de errores y usar PostgreSQL desde ECR Public.

## Kanban (v0.7.0)
Desde un workspace, abrí **Tablero Kanban**. Creá tareas, asigná responsables que ya sean miembros, elegí prioridad y mové tarjetas por arrastre o botones. Las columnas Pendiente, En curso y Terminada son fijas; el orden dentro de cada columna es por creación. La edición y eliminación requieren la revisión actual; ante HTTP 409 conservá tu borrador y abrí la tarjeta actualizada. El tablero consulta al servidor cada cuatro segundos y ofrece actualización manual. No usa CRDT ni IndexedDB; requiere conexión. El creador o OWNER puede eliminar tareas. No hay invitaciones nuevas, tableros múltiples ni columnas personalizadas en este corte.

## Pizarra interactiva (v0.8.0)
Abrí **Pizarra interactiva** desde un espacio. Agregá notas, procesos o decisiones, conectá pares de nodos, movelos por arrastre o botones y guardá el grafo. El lienzo SVG es de 1000 × 600 unidades. La API valida 60 nodos y 120 conexiones como máximo. El tablero consulta cada cinco segundos sin reemplazar un borrador; si otra sesión guarda primero, el servidor responde 409. Descartá el borrador explícitamente para abrir la última revisión; no hay fusión automática. Los cambios solo están en memoria hasta guardar; no hay almacenamiento offline. Se utiliza una tabla nueva con migración aditiva, sin dependencias adicionales. No se reutilizan las salas Yjs de documentos.

## Búsqueda, archivos y exportaciones (v0.9.0)
Desde **Mis espacios** o el menú de páginas, abrí **Búsqueda global**. Busca por título y texto persistido de documentos, descripción de tareas, etiquetas de nodos y nombres de archivos en tus 100 espacios más recientes (máximo 50 resultados). Los resultados de documentos abren la página exacta; tareas, nodos y archivos abren su herramienta. Exportá JSON de una página o pizarra persistida desde un resultado. No incluye borradores, binarios Yjs, comentarios, historial ni contenido de archivos.

Desde **Archivos del espacio**, subí un archivo de 1 byte a 2 MiB con nombre ASCII y extensión permitida, descargalo o eliminalo si sos su autor u OWNER. Máximo 20 archivos y 20 MiB por workspace. Binarios privados e inmutables en BYTEA; descarga `attachment` sin vista previa, hash SHA-256, sin enlaces públicos ni antivirus. Los nombres no son únicos. Actualizá manualmente si otros participantes modifican la lista. Si se pierde la respuesta de una carga, revisá la lista antes de reintentar. Usar datos ficticios y archivos de confianza; no es almacenamiento de producción ni un backup.

La CI de main v0.8.0 (49943201348) y la del PR #7 (49942740488) pasaron. v0.9.0 requiere aplicar la migración aditiva 202612170002_files y validar la nueva integración HTTP y E2E; no cambia lockfile, Compose ni ECR.

## Operación y hardening (v0.10.0)
Base v0.9.0, PR #8 y CI de main 49949655808 verdes (42 pruebas). Aplicar migración aditiva `202612170003_operational_indexes` con servidores detenidos. Se preservan las dependencias, lockfile, workflow ECR, `.env` y datos. Health readiness en `/api/health`, liveness en `/api/health/live`, métricas en `/api/health/metrics`; X-Request-Id y Retry-After expuestos a la web. El límite local es por proceso y no implica seguridad de producción. Para medir, `pnpm bench:http health 30 2`; para auditar, `pnpm audit:deps`; para contar sesiones vencidas, `pnpm ops:sessions` después de compilar API. Solo `--apply` autoriza su poda. Ver runbook para backup, restore aislado y riesgos. No usar datos reales; en despliegue v1 las métricas y Swagger permanecen internos/no montados.

## Documentación
- [v1.0.0: integración y criterios de aceptación](docs/v1.0.0.md)
- [Despliegue HTTPS restringido, backup y rollback](docs/deployment.md)
- [Arquitectura y contratos de la plataforma](docs/platform.md)
- [v0.10.0: contrato y aceptación](docs/v0.10.0.md)
- [ADR 0012: hardening y observabilidad](docs/adr/0012-operational-hardening.md)
- [Auditoría técnica](docs/operational-audit.md)
- [Runbook operativo](docs/operations.md)
- [v0.9.0: contrato y aceptación](docs/v0.9.0.md)
- [ADR 0011: búsqueda y archivos](docs/adr/0011-search-files.md)
- [v0.8.0: contrato y validación](docs/v0.8.0.md)
- [ADR 0010: pizarra SVG, REST y OCC](docs/adr/0010-whiteboard.md)
- [v0.7.0: contrato y validación](docs/v0.7.0.md)
- [ADR 0009: Kanban REST y OCC](docs/adr/0009-kanban.md)
- [v0.6.0: alcance, pruebas y límites](docs/v0.6.0.md)
- [ADR 0008: comentarios y checkpoints](docs/adr/0008-review-history.md)
- [v0.5.0: alcance, pruebas y límites](docs/v0.5.0.md)
- [ADR 0007: borradores offline](docs/adr/0007-offline-drafts.md)
- [v0.4.0: contrato y aceptación](docs/v0.4.0.md)
- [ADR 0006: estado colaborativo](docs/adr/0006-collaborative-state.md)
- [v0.3.0: páginas y editor](docs/v0.3.0.md) · [ADR 0005](docs/adr/0005-page-storage.md)
- [v0.2.0: identidad](docs/v0.2.0.md) · [ADR 0004](docs/adr/0004-identity-sessions.md)
- [Contexto](CONTEXT.md) · [Arquitectura original](docs/architecture.md)
