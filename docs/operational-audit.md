# Auditoría técnica — base v0.9.0 y candidato v0.10.0

## Evidencia de base
Commit `f0bec448dd5abcfa2a64d7d202d63ffff0c52ad0`, PR #8 fusionado, release v0.9.0 publicada. CI PR 49949181346 y CI main 49949655808 exitosas. Logs job 153958053136: 4 unitarias CRDT, 13 unitarias API, 16 integración API, 1 E2E laboratorio y 8 Pages E2E (42 casos, 0 fallos). CI usa ECR Public PostgreSQL 17 Alpine, Node 26, pnpm 10.28.2, instalación congelada, migrate deploy, check, test:api y dos suites Playwright. Warning observado: acciones checkout/setup-node v4 apuntan a Node 20, runner las fuerza a 24. No es el Node 26 de la aplicación. Debe revisarse su actualización por separado; conservar pipeline verde en esta entrega.

## Inventario de superficies HTTP
Prefijo `/api`. En v0.9.0 hay 33 operaciones REST de negocio/salud; v0.10.0 añade dos operaciones de health, no cambia rutas de negocio. Swagger `/docs` y `/docs-json` son superficies operativas locales separadas. Las rutas privadas usan `SessionGuard` y la membresía en servicios; el rol OWNER no habilita acceso fuera de su workspace.

| Familia | Métodos y rutas relativas | Controles conservados / revisión |
|---|---|---|
| Health | GET `/health`, `/health/live`, `/health/metrics` | Readiness DB 503, liveness sin DB, métricas agregadas local-only |
| Identity | POST `/auth/register`, `/auth/login`, `/auth/logout`; GET `/auth/me` | scrypt N=2^17, máximo dos hashes simultáneos; token hash, expiración, logout; origen; parser único; rate de login/registro |
| Workspaces | GET/POST `/workspaces`; GET `/workspaces/:id` | propietario inicial atómico, lista <=100, membresía |
| Pages | GET/POST `/workspaces/:w/pages`; GET/PATCH/DELETE `/workspaces/:w/pages/:p`; GET/POST `/workspaces/:w/pages/:p/collaboration` | 500 páginas, 8 niveles, contenido 64 KiB/4000 nodos/32 niveles, OCC, bloqueos REST en colaborativas, scope y reintentos |
| Review | GET `.../pages/:p/review`; POST `.../comments`; PATCH `.../comments/:id`; POST `.../versions`; GET `.../versions/:id` | autor desde sesión, OWNER/autor resuelve, 200 comentarios y 100 versiones, checkpoints inmutables de persistencia |
| Kanban | GET `/workspaces/:w/kanban`; POST `.../tasks`; PATCH/DELETE `.../tasks/:id` | 300 tareas, estados fijos, asignación FK membresía, OCC, OWNER/creador elimina |
| Whiteboard | GET/PATCH `/workspaces/:w/whiteboard` | versión virtual 0, CAS, viewerId, grafo cerrado 60 nodos/120 aristas |
| Search | GET `/search?q=...` | FTS parametrizada, 100 workspaces/50 hits, no texto offline ni binario Yjs; admisión y timeout SQL |
| Files | GET/POST `/workspaces/:w/files`; GET `.../files/:id/content`; DELETE `.../files/:id` | cuota 20 archivos/20 MiB, archivo <=2 MiB, SHA-256, metadata sin bytes, descarga attachment; viewerId, membership, OWNER/uploader elimina |
| Export | GET `/workspaces/:w/export/pages/:p`, `/workspaces/:w/export/whiteboard` | scope, viewerId, JSON persistido sin yState ni credenciales |

## Aplicaciones y persistencia
- `apps/api`: DTO, servicios, Prisma7, PG17, origin check, cookies, Swagger, autenticación y servidor Hocuspocus privado. Las transacciones Serializable usan retryConflict (P2034, 40001, 40P01; máximo 5 intentos). El control de versión de negocio no se reintenta. Los cambios de esquema previos y sus FKs se preservan.
- `apps/web`: App Router Next 16, React 19, clientes fetch con credenciales/no-store, editor Tiptap, IndexedDB optativo, Kanban y Whiteboard por polling, búsqueda y archivos. Los formularios de texto son renderizados por React; no cargar HTML de archivos. La nueva configuración de cabeceras no modifica componentes ni SSR. Hay versiones históricas en rótulos de otros módulos y documentación inicial; no reescribir historia del proyecto.
- `apps/collaboration`: laboratorio CRDT separado, puerto 1234 local, sin sesión. No conectarlo a datos de producción. Servidor privado `apps/api/src/collaboration/server.ts`, puerto 1235, autorización de documento y cookie, payload máximo, validación en copia de Y.Doc y persistencia atómica de BYTEA/JSONB. Comprobación cada 2 s de accesos revocados. El nuevo cap TCP no limita todos los canales internos.
- `compose.yaml`: PostgreSQL en 127.0.0.1:15432, volumen persistente, healthcheck. CI: PostgreSQL 5433 desde ECR Public. No tocar esos puertos ni `.env`. Índices nuevos son aditivos y no alteran datos ni migraciones previas.

## Dependencias (resolución real del lockfile)
| Paquete | Versión | Consideración |
|---|---|---|
| pnpm / TS | 10.28.2 / 5.9.3 | engines Node >=26 <27, lock v9 |
| Next / React / React DOM | 16.5.1 / 19.3.1 / 19.3.1 | mantener peers y verificar build |
| Nest common/core/platform-express | 11.2.12 | Express 5.2.1; middleware y DTO |
| Nest Swagger | 11.4.8 | sin DTO nuevo; evitar colisiones |
| Prisma CLI/client/adapter-pg | 7.10.1 | mismas versiones; conservar clasificación pg driver |
| pg | 8.23.1 | pool y statement_timeout nuevos |
| Multer (transitiva) | 2.5.0 | límite multipart; no declarar import directo |
| cookie-parser | 1.4.7 | conservada; identidad ya lee cookie canónica |
| class-validator / transformer | 0.14.4 / 0.5.1 | Matches sobre texto persistido |
| Tiptap | 3.31.3 | esquema editor/servidor alineado |
| @tiptap/y-tiptap / Yjs | 3.0.9 / 13.6.33 | no modificar lógica de convergencia |
| Hocuspocus server/provider | 4.10.0 | límite TCP, sin cambio protocolo |
| Playwright | 1.66.0 | conservar workers=1, traces de fallo |

Blob de lockfile: `83670b4e472025ce8f10847851a08602ef9a7915`. Workflow CI: `8f96b4cdac5adb80a5a721293247b51a8767cb7b`. No añadir ni actualizar dependencias. La revisión de versiones/importers no equivale a escaneo de CVEs: ejecutar `pnpm audit` y `pnpm audit:deps` en entorno con red, registrar fecha, severidad, ruta de dependencia y mitigación. No usar `audit --fix` a ciegas.

## Hallazgos y tratamiento
| Prioridad local | Hallazgo | Tratamiento v0.10.0 |
|---|---|---|
| Alta | HTTP y WS no aplicaban idéntica semántica de cookies duplicadas | parser único, 401/rechazo fail closed |
| Alta | Texto de DTO y ProseMirror podía contener U+0000 o surrogate aislado que PG no puede guardar | validación antes de persistir, 400; tests con emoji válido |
| Alta | Admisión limitada solo a auth, patrón sensible a case | buckets finitos de auth/search/upload y caps HTTP, 429 Retry-After |
| Media | Límite multipart 2 MiB + 1 podía producir respuesta de tamaño incoherente | 413 explícito para exceso, test de borde +1 |
| Media | No había IDs de correlación ni contadores/latencias | middleware y métricas locales con grupos estáticos |
| Media | Readiness mezclada con liveness; pool y tiempo SQL sin valores explícitos | readiness 503, liveness, pool/timeout y cap TCP |
| Media | Índices de listas no coincidían exactamente con todos los ORDER BY | tres índices B-tree aditivos; medir, no prometer aceleración |
| Media | SECURITY.md inicial desactualizado; faltaban procedimientos de mantenimiento | documentación vigente, backup/restore aislado, poda optativa dry-run y benchmark |

## Riesgos remanentes (no declararse production-ready)
TLS/cookies Secure, gestión de secretos, CSP específica, autenticación de operadores, limitador distribuido por cuenta/IP, protección contra flooding WS, métricas WS y persistencia de logs, escaneo binario/antivirus, object storage, backup cifrado automatizado, auditoría de eventos, invitación/roles avanzados, carga sostenida y pruebas de restore. El cambio de cuenta en pestañas antiguas de REST/Review/Kanban merece pruebas adicionales y una posible vinculación explícita de viewerId; el servidor siempre autoriza la cuenta real. La revocación no borra datos ya descargados. No todos los fallos del adaptador DB son normalizados a 503; no esconder errores. La aplicación de salud local no es admin público. La versión final debe conservar estos límites mientras no exista evidencia de despliegue seguro.

## Alcance de revisión
Se inventarió el árbol de GitHub y se contrastaron hashes de archivos originales del parche; se inspeccionaron rutas, módulos, esquema, migraciones, configuraciones, pruebas, lockfile y logs pertinentes. La copia local reconstruida no es un clon completo (archivos auxiliares de skills, archivos modificados en otras iteraciones y dependencias instaladas pueden faltar). No es un pentest ni una auditoría exhaustiva de todas las transitivas. No se afirma que todos los endpoints sean libres de vulnerabilidades. Las pruebas integrales del candidato se ejecutan en el entorno real de Node 26/pnpm/PostgreSQL/Chromium; no confundir con evidencia verde de v0.9.0.
