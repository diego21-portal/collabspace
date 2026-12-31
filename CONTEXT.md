# CollabSpace — contexto maestro para Codex

**Responsable del proyecto:** Diego Alessandro Portal  
**Repositorio propuesto:** `diego21-portal/collabspace`  
**Estado:** iniciativa nueva; no se ha confirmado la existencia del repositorio, carpeta ni dependencias.  
**Propósito:** proyecto de portafolio y aprendizaje avanzado de ingeniería Full Stack, complementario a Nexus Industrial ERP, AgroNexus, AdoptMe y Pagila Retail Analytics.

## 1. Visión y alcance

Construir un espacio de trabajo colaborativo original, inspirado funcionalmente en Notion, Google Docs, Trello y Miro, sin copiar sus marcas ni interfaces. Equipos pequeños podrán organizar documentos, tareas y diagramas, colaborar en tiempo real, trabajar sin conexión cuando corresponda y recuperar versiones. Priorizar una experiencia pulida y un motor de colaboración demostrable, no una colección de CRUD.

El desarrollador debe comprender y poder defender cada decisión. Codex actúa como Tech Lead, mentor, especialista en frontend, backend, seguridad, bases de datos, QA y DevOps. Explica conceptos, alternativas, compromisos y pruebas; evita ocultar fallos o generar módulos gigantes sin revisión.

### Usuarios y reglas iniciales

- Un usuario puede pertenecer a varios workspaces. Cada workspace tiene un propietario y miembros con roles `owner`, `admin`, `editor` o `viewer`.
- Owner/admin gestionan miembros según reglas explícitas; el último owner no puede desaparecer sin transferencia de propiedad.
- Editor puede crear y editar contenido autorizado; viewer solo lee. La autorización se verifica en el backend y en el servidor de colaboración, no solo en la interfaz.
- Una página pertenece a un workspace; la jerarquía de páginas debe impedir ciclos y relaciones entre workspaces.
- Las invitaciones tienen expiración y uso controlado. No se incluye compartición pública en el MVP.
- Todos los datos de demostración son ficticios. No utilizar secretos ni datos privados de otros proyectos.

## 2. Arquitectura propuesta

Monorepo pnpm con TypeScript estricto. Separar la aplicación web, la API de negocio y el transporte de colaboración por responsabilidades; mantener inicialmente una única base de datos y evitar microservicios adicionales.

```text
 Navegador (Next.js + React + Tiptap + Yjs)
      |                        |
      | HTTPS / REST           | WebSocket autenticado
      v                        v
 API NestJS              Hocuspocus + Yjs
 identidad, permisos,     sincronización, presencia,
 páginas, invitaciones    persistencia de documentos
      |                        |
      +----------+-------------+
                 v
             PostgreSQL
      metadatos, ACL, estado binario Yjs

 IndexedDB en navegador: copias locales por usuario/documento
 Redis: solo cuando se justifique distribuir instancias
 S3 compatible: solo cuando se implementen adjuntos
```

La API es la autoridad de permisos y metadatos. El servicio de colaboración obtiene decisiones de autorización a través de una interfaz explícita, no de datos declarados por el cliente. Debe existir una estrategia para revocar acceso activo. El estado binario de Yjs es la fuente canónica del cuerpo del documento; una representación de texto para búsqueda o exportación será derivada. Evitar que REST y WebSocket sobrescriban independientemente el mismo contenido.

## 3. Stack objetivo y adopción progresiva

| Capa | Herramientas | Momento |
| --- | --- | --- |
| Base | Node.js LTS compatible, TypeScript, pnpm workspaces | v0.1 |
| Web | Next.js App Router, React, Tailwind CSS, shadcn/ui, Lucide | v0.1–0.2 |
| Estado y formularios | TanStack Query, Zustand donde aporte valor, React Hook Form, Zod | según necesidad |
| API | NestJS, REST, OpenAPI, validación de DTO | v0.1–0.2 |
| Persistencia | PostgreSQL, Prisma y migraciones SQL revisadas | v0.1–0.2 |
| Editor | Tiptap / ProseMirror, extensiones open source | v0.3 |
| Colaboración | Yjs CRDT, Hocuspocus Server y Provider, WebSocket, Awareness | prototipo v0.1; producto v0.4 |
| Offline | y-indexeddb, IndexedDB, reconciliación al reconectar | v0.5 |
| Tableros | dnd-kit, estrategia accesible para teclado | v0.7 |
| Pizarra | React Flow para diagramas de nodos; evaluar Canvas para dibujo libre | v0.8 |
| Búsqueda | PostgreSQL full-text search, proyección derivada | v0.9 |
| Archivos | S3 compatible, URLs firmadas, límites y validación | v0.9 o posterior |
| Escalabilidad | Redis pub/sub, workers si se justifican | posterior a medición |
| QA | Vitest, React Testing Library, Jest/Supertest, Playwright, Testcontainers | progresivo |
| DevOps | Docker Compose, GitHub Actions, GHCR, proxy TLS | progresivo |
| Observabilidad | logs estructurados, OpenTelemetry, métricas | v0.10 o posterior |

No fijar versiones sin verificar documentación, Node engines y dependencias compatibles. No duplicar clientes de caché ni añadir Kafka/Kubernetes por defecto. Verificar licencias de editor, extensiones, iconos y dependencias; no asumir que funcionalidades comerciales son gratuitas. Evitar servicios pagos obligatorios para la demo local.

## 4. Diseño de producto y frontend

Identidad visual original, sobria, consistente y accesible. Proponer un design system con tokens, tema claro/oscuro, componentes reutilizables, iconografía, navegación por teclado, responsive design y estados de carga, error, vacío, desconectado y sincronizando.

Pantallas objetivo: acceso, selector de workspace, dashboard, árbol lateral de páginas, editor de texto enriquecido con toolbar y comandos `/`, panel de miembros y presencia, comentarios en hilo, historial y comparación de versiones, búsqueda global/command palette, Kanban, pizarra de diagramas, ajustes y permisos. En móvil priorizar lectura y edición básica; no prometer que diagramas complejos funcionen idénticamente a desktop.

### Motor de colaboración: conceptos de aprendizaje

- CRDT (Conflict-free Replicated Data Type): las réplicas pueden converger aun cuando reciban actualizaciones en distinto orden, con las condiciones del protocolo. No garantiza que se preserve toda intención humana ni resuelve reglas de negocio por sí solo.
- Y.Doc, tipos compartidos, actualizaciones binarias y state vectors.
- WebSocket: transporte bidireccional; no sustituye el algoritmo de concurrencia.
- Awareness: presencia y cursores efímeros; no guardarlos como historial del documento.
- Undo/redo colaborativo: usar el historial del editor compatible con Yjs, no dos mecanismos simultáneos.
- Offline: sincronización de cambios locales después de reconexión; separar edición local de autorización del servidor. No persistir contenido sensible en dispositivos compartidos por defecto. Limpiar caché en logout según política; revocar acceso no puede recuperar datos ya descargados.
- Persistencia: guardar estado binario completo o updates con compactación segura, definir recuperación y evitar reinicializar un documento existente desde HTML. Confirmar semántica de guardado y mostrar estados de conexión y persistencia sin falsas garantías.
- Versionado: checkpoints explícitos e inmutables, política de retención y restauración autorizada mediante un flujo que no destruya silenciosamente ediciones concurrentes. Diferenciar snapshots, undo y auditoría.

## 5. Modelo conceptual de datos

| Entidad | Responsabilidad |
| --- | --- |
| users | identidad |
| sessions | sesiones y revocación |
| workspaces | límite de tenencia |
| workspace_members | usuario, rol y workspace |
| workspace_invitations | invitación, expiración, aceptación |
| pages | título, parent_id, orden, workspace, estado |
| document_states | estado binario Yjs y metadatos de persistencia |
| document_versions | checkpoints explícitos, autor, fecha |
| comments / comment_threads | discusión, anclaje relativo Yjs si aplica |
| boards / columns / cards | Kanban, orden, responsables |
| attachments | metadatos de objetos, permisos |
| audit_events | acciones relevantes de negocio y seguridad |
| notifications | eventos para el usuario |

Es un modelo conceptual, no un esquema definitivo. Diseñar PK/FK compuestas o restricciones equivalentes para impedir referencias cruzadas de tenant, unicidad de miembros, índices de workspace y parent, límites de tamaño y políticas de borrado. Considerar RLS como defensa adicional con pruebas de roles y pooling; no asumir que el ORM la aplica automáticamente. La jerarquía debe impedir ciclos incluso con operaciones concurrentes. No almacenar HTML arbitrario sin sanitización y no indexar texto sin controles de acceso.

## 6. MVP y criterios verificables

Primera versión de producto: registro/inicio de sesión, workspaces y membresías, árbol básico de páginas, editor rico, dos usuarios editando simultáneamente con cursores y persistencia durable, viewer sin permiso de escritura, invitaciones básicas. Offline y snapshots quedan para versiones posteriores, aunque el spike puede explorarlos.

Criterios de aceptación:

- Dos usuarios autenticados en contextos independientes de Playwright editan la misma página y ambos convergen; recargar y reiniciar el servicio después de confirmar persistencia conserva el contenido.
- Un viewer y un usuario de otro workspace no pueden enviar modificaciones por REST ni por WebSocket; tampoco leer documentos no autorizados.
- La interfaz informa desconexión y errores. No muestra «guardado» únicamente por estar conectado.
- El editor mantiene formato, caracteres Unicode y undo/redo compatible con colaboración.
- El árbol de páginas y las invitaciones respetan aislamiento, ciclos y permisos.
- El entorno local se inicia con instrucciones reproducibles, migraciones y datos ficticios; CI ejecuta lint, typecheck, tests y build.

Pruebas posteriores: partición de red y reconexión con cambios concurrentes, duplicación y reordenamiento de updates, revocación de permisos en sockets activos, recuperación de backups, compactación sin pérdida, restauración de checkpoints, concurrencia de Kanban, límites de payload, XSS y adjuntos. Usar métricas de latencia de convergencia, duración de carga, memoria y tasa de errores bajo carga documentada; no publicar cifras inventadas.

## 7. Roadmap

| Versión | Entregable |
| --- | --- |
| v0.1.0 | Fase 0 documental; después monorepo, CI y spike reproducible de dos clientes Yjs |
| v0.2.0 | Identidad, sesiones, workspaces, miembros, permisos y páginas |
| v0.3.0 | Editor de texto enriquecido, árbol y UI base |
| v0.4.0 | Colaboración autenticada, presencia, persistencia, MVP |
| v0.5.0 | Offline-first acotado y reconexión |
| v0.6.0 | Comentarios, checkpoints, restauración y auditoría |
| v0.7.0 | Kanban y tareas colaborativas |
| v0.8.0 | Pizarra interactiva y diagramas compartidos |
| v0.9.0 | Búsqueda, archivos y exportaciones |
| v0.10.0 | Rendimiento, seguridad, observabilidad y pruebas de resiliencia |
| v1.0.0 | Demo publicada, documentación, evidencias, release estable |

Cada fase tiene issue, criterios de aceptación, PR y pruebas. No comenzar el siguiente módulo hasta que los requisitos esenciales de la fase previa estén verificados. Evitar que este proyecto interrumpa innecesariamente Nexus Industrial ERP: son iniciativas y repositorios independientes.

## 8. Estructura objetivo del repositorio

```text
collabspace/
  apps/
    web/
    api/
    collaboration/
  packages/
    contracts/
    ui/
    editor/
    config/
  database/                 # ubicación definitiva de Prisma/migraciones a decidir
  infrastructure/
  tests/
    e2e/
    integration/
    collaboration/
    security/
    performance/
  docs/
    requirements/
    architecture/
    adr/
    database/
    security/
    testing/
    deployment/
  .github/
    workflows/
  AGENTS.md
  README.md
  SECURITY.md
  CONTRIBUTING.md
  CHANGELOG.md
  .gitignore
  .env.example
  compose.yaml
  package.json
  pnpm-workspace.yaml
```

Crear carpetas y archivos cuando tengan contenido real. Mantener un único origen de migraciones y fijar dependencias/lockfile al comenzar la implementación.

## 9. Seguridad y calidad

- Autenticación segura, sesiones revocables, contraseñas Argon2id si se implementa identidad propia; evaluar alternativas maduras. HTTPS/WSS en producción.
- Autorización por workspace y documento en cada operación relevante y en conexión/sincronización WebSocket. Aplicar modos de solo lectura en servidor, no únicamente en UI.
- Validar esquemas, tamaño y frecuencia de mensajes, origen permitido de WebSocket y solicitudes; considerar CSRF si se usan cookies, XSS, enlaces y sanitización de exportaciones.
- No utilizar Redis como único almacenamiento durable de documentos. Backups y restauración verificables.
- Nunca subir .env, tokens ni datos privados; proporcionar .env.example sin credenciales reales. Logs sin contenido privado ni tokens.
- WCAG 2.2 AA como objetivo de diseño, comprobar teclado, contraste, foco y lectores de pantalla sin afirmar conformidad hasta auditar.
- Pruebas unitarias de permisos y reglas, integración con PostgreSQL real, pruebas de colaboración multiusuario y E2E en navegadores separados. CI con lint, typecheck, test y build; cobertura de ramas críticas y evidencias de pruebas.
- ADR para decisiones de CRDT vs OT, separación REST/WebSocket, persistencia y snapshots, auth, almacenamiento offline y escala.

## 10. GitHub y metodología

Repositorio independiente propuesto: `diego21-portal/collabspace`, público solo cuando el usuario autorice. Usar Conventional Commits, Semantic Versioning, ramas feat/fix/docs/chore/refactor y Pull Requests. No hacer force push, merge automático, despliegues pagos ni operaciones destructivas. Antes de publicar, revisar diff, git status y secretos. El portafolio se actualizará cuando haya una demo funcional verificable.

## 11. Primera tarea para Codex — Fase 0

Ejecutar operaciones locales autorizadas, no limitarse a describirlas.

1. Confirmar directorio de trabajo y entorno Windows. Crear, si no existe, una carpeta `C:\Users\Usuario\Desktop\Cosas de Diego\CollabSpace` o informar si la ubicación real no coincide. No modificar Nexus Industrial ERP ni otros repositorios.
2. Revisar Git, GitHub CLI, Node, npm, pnpm, Docker, Docker Compose, Python (opcional) y PostgreSQL; registrar versiones y disponibilidad sin leer secretos. Verificar compatibilidad con documentación oficial actual.
3. Inicializar Git solo si no hay repositorio y no se está dentro de otro repositorio; si existe, respetar cambios previos. Preparar rama `docs/engineering-foundations` cuando sea viable. No crear commits ni publicar sin autorización; si el repositorio no tiene commits, documentar esa limitación y proponer el primer commit.
4. Verificar si existe `diego21-portal/collabspace`; preparar creación/vinculación mediante gh, solicitando autorización antes de hacerlo público o publicar código.
5. Crear `AGENTS.md` con instrucciones permanentes concisas y referencias a docs. Crear README inicial y documentación en Markdown: Project Charter, PRD, SRS, MVP, requisitos funcionales y no funcionales, C4 (contexto, contenedores, componentes), modelo conceptual, roadmap, riesgos, estrategia de QA, estrategia de seguridad, convenciones, ADR iniciales y backlog priorizado.
6. Diseñar el spike siguiente: dos clientes editando un Y.Doc, desconexión y convergencia, servidor Hocuspocus, estrategia de persistencia y pruebas; no implementarlo hasta terminar Fase 0 y obtener autorización para la fase de código.
7. Proponer entorno reproducible con comandos exactos, versiones y lockfiles; no instalar masivamente dependencias ni cambiar configuraciones globales.
8. Presentar archivos creados, estado real de Git, resultados comprobados, decisiones y alternativas, riesgos y bloqueos, checklist de aprobación y conceptos que Diego debe aprender antes del spike.

Usar permisos de workspace y aprobación bajo demanda. Solicitar autorización para instalaciones globales, cambios fuera de CollabSpace, commits/push, publicación y operaciones destructivas. No exponer credenciales ni copiar datos personales o de otros proyectos. Si un paso no se puede realizar, documentar el motivo y continuar con los demás permitidos.

## 12. Fuentes oficiales iniciales

- Yjs: https://docs.yjs.dev/
- Tiptap Collaboration: https://tiptap.dev/docs/editor/extensions/functionality/collaboration
- Hocuspocus, edición colaborativa y offline: https://tiptap.dev/docs/hocuspocus/guides/collaborative-editing
- Hocuspocus, persistencia: https://tiptap.dev/docs/hocuspocus/guides/persistence
- Next.js: https://nextjs.org/docs
- NestJS: https://docs.nestjs.com/
- PostgreSQL: https://www.postgresql.org/docs/
- Prisma: https://www.prisma.io/docs
- Playwright: https://playwright.dev/docs/intro
- pnpm: https://pnpm.io/workspaces
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/

Consultar las versiones actuales y licencias antes de ejecutar instalaciones. Este archivo es un diseño propuesto, no evidencia de implementación o resultados medidos.
