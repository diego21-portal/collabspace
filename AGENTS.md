# CollabSpace — instrucciones de ingeniería
- Leer CONTEXT.md, README.md y docs/sprint-0.md antes de cambiar arquitectura. El código de este starter es experimental hasta que pase CI.
- Trabajar en el repositorio local, respetar cambios existentes. TypeScript estricto, módulos con responsabilidad explícita, evitar dependencias sin justificación.
- Priorizar pruebas de convergencia, idempotencia, autorización y persistencia; no confundir conectividad con guardado.
- No publicar, hacer merge, cambiar otros proyectos o instalar herramientas globales sin autorización. Nunca exponer secretos ni datos reales.
- Mantener el laboratorio en loopback; no habilitar despliegue público hasta implementar autenticación, aislamiento, límites y persistencia.
- Explicar cada cambio a Diego, incluyendo alternativas y limitaciones. Ejecutar check y E2E; reportar solamente resultados reales.
- Antes del primer commit: verificar versiones y peer dependencies, generar pnpm-lock.yaml, ejecutar pnpm audit y pruebas; documentar fallos.

## v0.2.0
- Leer docs/v0.2.0.md y docs/adr/0004-identity-sessions.md. API y PostgreSQL deben permanecer locales. Node 26.x en v0.4.0, pnpm 10.28.2.
- No ampliar el laboratorio CRDT a documentos de usuarios hasta autorización por documento y persistencia durable.
- Ejecutar pnpm check, pnpm test:api y pnpm test:e2e; generar y versionar lockfile real. No borrar volúmenes ni sobrescribir .env.

## v0.3.0 — Pages & Editor
- Leer docs/v0.3.0.md y docs/adr/0005-page-storage.md. Conservar auth, sesiones, membresías y laboratorio v0.1.0 sin cambios de seguridad.
- Las páginas privadas usan REST, JSONB y control optimista por versión; no conectar su contenido al WebSocket anónimo. OWNER y MEMBER pueden leer y editar dentro de su propio espacio.
- No cambiar padres existentes ni permitir eliminaciones recursivas; validar ámbito de workspace, esquema ProseMirror, tamaño y profundidad. Mantener extensiones Tiptap alineadas entre API y web.
- Validar Node 26.x y pnpm 10.28.2 antes de instalar; no desactivar engine-strict. Generar lockfile real y aplicar solo migraciones nuevas; preservar .env y volúmenes.
- Ejecutar pnpm check, pnpm test:api, pnpm test:e2e y pnpm test:e2e:pages en una base de pruebas. Documentar resultados reales y revisar diff antes de abrir PR. No crear tag/release hasta CI y merge autorizado.

## v0.4.0 — Real-time collaboration
- Leer docs/v0.4.0.md y docs/adr/0006-collaborative-state.md. Node 26.x, CI en 26, pnpm 10.28.2; no relajar engines.
- El laboratorio anónimo permanece separado. Para páginas convertidas Yjs BYTEA es la fuente de verdad y JSONB es proyección. No habilitar REST PATCH/DELETE de contenido colaborativo.
- Conservar documentos existentes y .env; no reiniciar destructivamente la base. Validar migración, snapshots, aislamiento, revocación, reconexión y guardado durable.
- Ejecutar check, test:api, test:e2e, test:e2e:pages, audit y prueba manual de reinicio. Reportar resultados reales antes del PR/tag. No desplegar a Internet.

## v0.5.0 — Offline drafts
- Base de esta iteración: main v0.4.0 validada; conservar las pruebas anteriores sin reducir sus aserciones. Leer docs/v0.5.0.md y docs/adr/0007-offline-drafts.md.
- Mantener Node 26.x, pnpm 10.28.2 y el lockfile existente: no se introducen dependencias. PostgreSQL y Prisma conservan su esquema; no ejecutar migraciones destructivas.
- Los borradores IndexedDB son optativos, limitados y separados por cuenta/workspace/página. No guardan cookies ni tokens de sesión. El ID público enviado al WebSocket se comprueba contra la cookie; no es un método de autenticación independiente.
- No cargar borradores privados ni sincronizarlos sin autenticación y membresía válidas. Conservarlos si falla la red; distinguir revocación de desconexión. No prometer revocación instantánea sin conectividad. No usar el almacenamiento local como frontera de seguridad.
- El estado `Copia local guardada` exige commit IndexedDB; `Persistencia confirmada` exige confirmación PostgreSQL y sincronización, no se deben confundir. No reemplazar un Y.Doc por JSON ni reinicializar la historia CRDT durante recuperación.
- Para pruebas locales, detener dev/start y ejecutar `pnpm test:e2e:pages`, que limpia y recompila; `pnpm test:e2e:pages:compiled` solo para una compilación comprobada. Conservar Node 26 y las pruebas anteriores; reportar fallos reales, sin forzar un resultado verde. CI sube traces de pruebas con datos ficticios si falla.
- No publicar datos privados, mergear o etiquetar sin autorización. La aplicación no es una PWA completa y sigue limitada a loopback; no desplegar públicamente.

## v0.6.0 — Comments & Version History
- Base: main 5d74c840 de v0.5.0, PR #4 verde pero CI posterior al merge falló en test:api. Leer logs de la ejecución 49729074772 y docs/v0.6.0.md; no asumir que main está en verde.
- Mantener Node 26.x, pnpm 10.28.2, lockfile y pruebas anteriores. Aplicar únicamente la migración aditiva 202612160001_review; conservar .env y datos.
- Reintentar la transacción completa ante P2034 con máximo cinco intentos, sin bajar Serializable ni repetir efectos externos. Mantener las pruebas de concurrencia explícitas aunque las suites HTTP se ejecuten secuencialmente.
- Comentarios e historial son operaciones REST autenticadas con scope de página/workspace; autor desde sesión, resolución por autor u OWNER. Checkpoints de JSON persistido, no de borradores ni contenido enviado por cliente; nunca sobrescribir el estado binario Yjs. Sin restauración destructiva ni comentarios offline.
- Ejecutar clean:build, check, test:api, test:e2e y test:e2e:pages:compiled, además de audit; inspeccionar traces ante fallos, no aumentar timeouts a ciegas. No publicar/mergear/etiquetar sin autorización y CI verde.

## v0.7.0 — Collaborative Kanban
- Base main c479282f, PR #5 y CI de merge 49907675899 exitosos. No revertir el registro ECR Public ni la corrección de conflictos del adaptador PostgreSQL.
- Kanban es REST autenticado y separado de Yjs; toda mutación comprueba membresía y revisión. Usar retrySerializable/isSerializableConflict existentes, sin reintentar errores de validación. FK de asignación restringida a la membresía del mismo workspace.
- Conservar Node 26, pnpm 10.28.2, lockfile, .env, datos, pruebas existentes. Migración aditiva 202612160002_kanban. No restablecer la base ni usar down -v.
- Ejecutar check, test:api, test:e2e y test:e2e:pages:compiled tras compilar. Validar CI de PR y de main antes del tag; reportar evidencia real. No desplegar ni publicar directamente sin autorización.

## v0.8.0 — Whiteboard
- Base main 1f366c22, PR #6 y CI 49938264688 verdes. Conservar ECR Public, lockfile, Node 26 y pnpm 10.28.2. No tocar migraciones anteriores.
- Pizarra privada independiente, grafo JSONB validado, revisión 0 virtual y CAS de snapshot completo. No reutilizar Yjs de documentos ni guardar borradores offline. Reutilizar retrySerializable y clasificador del adaptador pg.
- No habilitar HTML arbitrario, enlaces externos ni carga de archivos en el grafo. Verificar pertenencia y cuenta esperada; el ID del visor no sustituye la cookie. Mantener límites de nodos, aristas y coordenadas.
- Probar primera escritura concurrente, CAS, revocación, persistencia, errores del grafo y UI. No cambiar reglas ESLint ni ampliar timeouts para ocultar fallos. Usar selectores de alerta inequívocos y conservar las pruebas anteriores. No publicar ni mergear sin CI verde.

## v0.9.0 — Global Search, Files & Exports
- Base main 32746dae, PR #7 y CI main 49943201348 verdes. Conservar Node 26, pnpm 10.28.2, ECR, lockfile y migraciones anteriores. Leer docs/v0.9.0.md y ADR 0011.
- Toda búsqueda limita resultados a membresías comprobadas en SQL parametrizado. Consultar solo texto persistido; no indexar borradores, Yjs binario, secretos, historial o bytes de archivos. No interpolar SQL ni usar $queryRawUnsafe.
- Binarios privados inmutables de hasta 2 MiB, cuota de 20 archivos/20 MiB por espacio dentro de Serializable. Descarga autenticada como attachment octet-stream, sin inline ni rutas de filesystem. El nombre/extensión no certifican seguridad; no desplegar públicamente sin hardening y análisis de archivos.
- La cuenta esperada no sustituye la cookie; aplicar scope y rol en cada operación, exportación JSON sin estado binario. No repetir automáticamente mutaciones cuyo resultado sea desconocido. Conservar .env y volúmenes; migración aditiva 202612170002_files.
- Ejecutar validación Prisma, unitarias, integración con carrera de cuota, check y todas las E2E. No desactivar lint, bajar aislamiento, modificar pruebas previas ni etiquetar antes de CI de PR y main verdes. Reportar únicamente evidencias reales.

## v0.10.0 — Hardening y operación
- Base main f0bec448, PR #8 y CI 49949655808 verdes; leer docs/v0.10.0.md, docs/adr/0012-operational-hardening.md, docs/operational-audit.md y docs/operations.md.
- Mantener Node 26, pnpm 10.28.2, lockfile, ECR, .env y pruebas previas. Migración aditiva 202612170003_operational_indexes; detener servidores para migrar, nunca resetear base ni volúmenes.
- No confiar en IDs de correlación del cliente ni incluir URL, cookies, query, cuerpo, email, tokens o datos en métricas/logs. El limitador es local y finito, no distribuido. Conservar autorización real y cookie canónica común HTTP/WS.
- Health, Swagger, métricas y servicios siguen limitados a loopback. No presentar hardening como certificación pública. Auditar dependencias con resultados reales, medir antes de afirmar mejoras. Poda de sesiones dry-run salvo autorización explícita; backup/restore solo en base aislada, nunca sobre original.
- Ejecutar unitarias, check, integración, E2E y audit; conservar trazas reales de fallo. No publicar/mergear/etiquetar sin autorización y CI verde de PR y main.

## v1.0.0 — Integrated platform and controlled HTTPS deployment
- Base main d558ea53f6e087602ec2d47830fd8e4a5875904f; PR #9 and merge CI 49965615202 succeeded (52 tests). Keep all regressions, Node 26, pnpm 10.28.2, lockfile and migrations. No public lab or direct API/DB ports.
- Two modes: default loopback local lab; explicit canonical HTTPS origin plus build-time NEXT_PUBLIC_COLLABSPACE_PROXY=1 for the restricted single-host deployment. HTTP and private WS must use the same configured origin. Do not derive trusted origins from forwarded headers. Secure cookie in HTTPS mode.
- Caddy is the only ingress. Explicit client IP allowlist and firewall; never use a wildcard CIDR or CI certificate in a public deployment. Do not place a CDN before this policy. No public Swagger/metrics. Keep registration restricted by ingress, use fictitious data. No guarantee of unrestricted SaaS readiness.
- Run all local regressions, dependency audit, the independent deployment smoke workflow, real TLS/ACL checks and backup/restore drill before release. See docs/deployment.md and docs/v1.0.0.md. Do not publish on a VPS without operator authorization and verified DNS/firewall/backup. No destructive reset.
