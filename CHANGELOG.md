# Changelog
## 1.0.0 — candidato Integrated Platform
- Portada de producto, sistema visual responsive y accesos directos por workspace. Se conservan los flujos y controles originales.
- Modo HTTPS explícito con transporte REST/WSS de mismo origen, cookie Secure, origen fijo y Swagger no publicado.
- Contenedores de aplicación, migración única, PostgreSQL privado y Caddy con allowlist; prueba de despliegue TLS independiente en CI.
- Sin nuevas dependencias JavaScript, sin cambios de schema ni migraciones anteriores. Pendiente de validación integral y piloto real.

## 0.10.0 — candidato Security, Performance & Observability
- Parser de sesión común HTTP/WS, rechazo de texto no representable en PostgreSQL y respuesta 413 en borde de carga.
- Cabeceras defensivas, admisión HTTP finita, límites de concurrencia y timeouts DB/HTTP, cap TCP privado.
- Readiness 503, liveness, métricas y logs estructurados sin payload; índices aditivos de listas.
- Runbook, benchmark, auditoría de dependencias y mantenimiento de sesiones optativo; nuevas pruebas unitarias, integración y navegador. Sin nuevas dependencias ni cambios a CI/lockfile. Aceptación integral pendiente.

## 0.9.0 — candidato Global Search, Files & Exports
- Búsqueda transversal a membresías mediante FTS PostgreSQL y coincidencia literal de títulos/nombres; texto de páginas persistidas, tareas, nodos y nombres de archivo.
- Archivos privados BYTEA, multipart limitado, cuotas transaccionales, SHA-256, descargas attachment y eliminación por autor u OWNER.
- Exportación JSON de páginas/pizarras persistidas y enlace directo a documentos.
- Migración aditiva, pruebas de política, API y E2E; sin nuevas dependencias ni cambios al workflow ECR. Validación integral pendiente.

## 0.8.0 — candidato Whiteboard & Interactive Diagrams
- Pizarra SVG privada por espacio con nodos, flechas dirigidas, arrastre, controles alternativos y etiquetas editables.
- Validación estricta del grafo, guardado explícito mediante revisión optimista, polling que conserva borradores y verificación de identidad de sesión.
- Una tabla y migración aditiva; pruebas unitarias, HTTP concurrentes y E2E. Sin nuevas dependencias ni cambios al workflow ECR, Yjs o Kanban. Validación integral pendiente.

## 0.7.0 — candidato Collaborative Kanban
- Tablero privado por workspace, tres estados, prioridades, descripción y asignación a membresías existentes.
- CRUD REST con control optimista por tarea, reintentos Serializable existentes y FK compuesta para limpiar asignaciones al revocar membresía.
- Arrastre entre columnas, botones accesibles, actualización manual y polling; pruebas de concurrencia, aislamiento y navegador.
- Migración aditiva, sin cambios en dependencias, CRDT, IndexedDB ni workflow CI; pendiente de validación integral.

## 0.6.0 — candidato Comments & Version History
- Comentarios privados de página, resolución/reapertura por autor u OWNER, límites y atribución de sesión.
- Checkpoints explícitos e inmutables de revisiones persistidas, vista histórica de solo lectura, dos tablas y migración aditiva.
- Reintento acotado de transacciones Serializable ante P2034; pruebas de concurrencia explícita y ejecución secuencial de suites de integración con base compartida.
- Panel de revisión optativo, pruebas de API y E2E nuevas, sin cambios de dependencias, lockfile ni arquitectura CRDT/offline. Pendiente de CI.

## 0.5.0 — candidato Offline Drafts & Recovery
- Copias CRDT optativas en IndexedDB, aislamiento lógico por cuenta/workspace/página, límites, commits y recuperación con fusión Yjs.
- Pausa manual, edición de páginas colaborativas ya abiertas sin red, reconexión y distinción entre copia local y persistencia PostgreSQL.
- Vinculación del identificador público de réplica a la sesión autenticada y rechazo de cambios de cuenta; eliminación explícita de copias.
- Nuevas pruebas de navegador y de recuperación, recompilación local obligatoria para E2E y artifacts de CI en caso de error. No se añaden dependencias ni migraciones.
- Candidato pendiente de validación integral en Node 26, PostgreSQL y Chromium.

## 0.4.0 — candidato Authenticated Real-Time Collaboration
- Migración aditiva BYTEA, conversión explícita con revisión, proyección JSONB y bloqueo de escrituras REST incompatibles.
- Servidor WebSocket privado en 1235, cookie HttpOnly, membresía, revocación periódica, Tiptap colaborativo y presencia.
- Estado de persistencia confirmado por snapshot y ACK; nuevas pruebas HTTP y Playwright, CI Node 26. Validación integral pendiente.

## 0.3.0 — candidato Pages & Rich Text Editor
- Modelo Page, migración aditiva PostgreSQL, jerarquía privada, editor Tiptap y persistencia JSONB.
- Guardado manual con revisión optimista, conflictos 409, validación de contenido y eliminación de hojas.
- UI de árbol, herramientas de formato y menú de bloques con `/`; pruebas de API y Playwright ampliadas.
- Corrección del rango Node.js a 24 LTS y documentación del flujo de publicación. El lockfile y la validación integral se deben completar localmente.

## 0.2.0 — candidato de identidad y workspaces
- API NestJS, Prisma 7 con PostgreSQL, migración inicial, registro y login, sesiones revocables y expiración, workspaces con membresía y aislamiento.
- Nueva pantalla /workspaces, Docker Compose, pruebas HTTP y CI con PostgreSQL.
- Laboratorio CRDT conservado; sigue siendo local y sin autenticación. Validación integral pendiente.

## 0.1.0 — candidato inicial (no publicado)
- Monorepo, interfaz local, servidor de colaboración, pruebas CRDT y E2E, documentación y workflow CI. Instalación y validación integral pendientes.
