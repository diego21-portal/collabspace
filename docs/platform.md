# Arquitectura y contratos de CollabSpace v1

## C4 — contexto y contenedores

```mermaid
flowchart LR
    U[Usuario autorizado] -->|HTTPS / WSS| C[Caddy: TLS y allowlist]
    C -->|páginas| W[Next.js / React]
    C -->|/api/*| A[NestJS HTTP]
    C -->|/api/collaboration| H[Hocuspocus privado]
    A --> P[(PostgreSQL 17)]
    H --> P
    M[Migración Prisma - job] --> P
    U -. borrador optativo .-> I[(IndexedDB en el navegador)]
```

El proceso API contiene también Hocuspocus, en otro puerto; no replicas múltiples. La red `data` está aislada y comparte PostgreSQL únicamente con API y migración; la red `edge` contiene proxy, API y web. Caddy publica solo 80/443. La versión de desarrollo local tiene puertos separados y laboratorio anónimo 1234. No reutilizar ese servidor en el despliegue.

## Componentes y fuentes de verdad

| Componente | Autoridad / modelo | Concurrencia y límites |
|---|---|---|
| Identidad | Session, User | Cookie hash, expiración 7 días, scrypt, admisión |
| Workspace | WorkspaceMember | OWNER/MEMBER; alcance por membresía, hasta 100 visibles |
| Páginas | Page.content JSONB | OCC, 500 páginas, 8 niveles, 64 KiB |
| Coedición | Page.yState BYTEA | Yjs, proyección JSONB, estado 512 KiB |
| Offline | IndexedDB | optativo, cuenta/espacio/página, fusión al recuperar |
| Revisión | PageComment/PageVersion | Comentarios de página; checkpoints persistidos inmutables |
| Kanban | KanbanTask | OCC por tarjeta, 300, FK compuesta asignación |
| Pizarra | Whiteboard.graph JSONB | OCC por grafo, 60 nodos/120 aristas |
| Recursos | WorkspaceFile BYTEA y hash | 2 MiB/archivo, 20/espacio, 20 MiB total |
| Búsqueda | Proyección de recursos persistidos | FTS parametrizado, hasta 100 espacios/50 hits |
| Operación | Métricas por proceso | Pool 8, statement timeout 10 s; límites locales |

## ER lógico

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ WORKSPACE_MEMBER : joins
    WORKSPACE ||--o{ WORKSPACE_MEMBER : contains
    WORKSPACE ||--o{ PAGE : owns
    PAGE o|--o{ PAGE : parent
    PAGE ||--o{ PAGE_COMMENT : has
    PAGE ||--o{ PAGE_VERSION : has
    USER o|--o{ PAGE_COMMENT : authors
    USER o|--o{ PAGE_VERSION : authors
    WORKSPACE ||--o{ KANBAN_TASK : owns
    WORKSPACE_MEMBER o|--o{ KANBAN_TASK : assigned
    USER o|--o{ KANBAN_TASK : creates
    WORKSPACE ||--o| WHITEBOARD : owns
    WORKSPACE ||--o{ WORKSPACE_FILE : owns
    USER o|--o{ WORKSPACE_FILE : uploads
```

La relación autor/resolutor se conserva en el esquema Prisma; el diagrama simplifica algunos campos y nombres. Las migraciones previas son fuente de verdad. No editar manualmente una migración aplicada.

## Inventario HTTP

Prefijo `/api`; `W=/workspaces/:workspaceId`, `P=W/pages/:pageId`.

| Grupo | Métodos y rutas |
|---|---|
| Identidad | POST `/auth/register`, POST `/auth/login`, GET `/auth/me`, POST `/auth/logout` |
| Espacios | GET/POST `/workspaces`, GET `/workspaces/:id` |
| Páginas | GET/POST `W/pages`, GET/PATCH/DELETE `P`, POST/GET `P/collaboration` |
| Revisión | GET `P/review`, POST `P/comments`, PATCH `P/comments/:commentId`, POST `P/versions`, GET `P/versions/:versionId` |
| Kanban | GET `W/kanban`, POST `W/kanban/tasks`, PATCH/DELETE `W/kanban/tasks/:taskId` |
| Pizarra | GET/PATCH `W/whiteboard` |
| Búsqueda | GET `/search?q=...` |
| Archivos | GET/POST `W/files`, GET `W/files/:fileId/content`, DELETE `W/files/:fileId` |
| Exportaciones | GET `W/export/pages/:pageId`, GET `W/export/whiteboard` |
| Salud | GET `/health`, GET `/health/live`, GET `/health/metrics` (solo operador interno en modo HTTPS) |

El inventario contiene 32 operaciones de producto y 3 de salud (35 en total). Swagger `/docs` y `/docs-json` disponibles solo en desarrollo; los DTO y esquemas se generan desde el código. El WebSocket es `/api/collaboration` y no se cuenta como REST. Auth register/login y salud son excepciones a SessionGuard; las demás operaciones privadas comprueban cookie y ámbito. Mutaciones exigen Origin. Las rutas concretas y cuerpos se documentan por versión; consultar los DTO y Swagger local para contrato exacto. El origen de frontend es único en modo HTTPS. No usar credenciales ni datos reales en ejemplos.

## QA y deuda técnica

La evidencia base es CI 49965615202 (52 pruebas) y PR #9. Las suites existentes cubren autenticación, aislamiento, autorización, concurrencia, convergencia, persistencia, validación, revocación, archivos y búsqueda. El nuevo flujo TLS requiere validación separada. No se garantiza que todos los cambios de sesión entre pestañas limpien retroactivamente datos ya entregados; cerrar pestañas al cambiar de cuenta, no usar perfiles compartidos. Faltan invitaciones, protección por IP/cuenta distribuida, pruebas de carga, CSP estricta compatible con Next, antivirus, restauración automatizada, multiinstancia, auditoría externa y validación de accesibilidad completa.
