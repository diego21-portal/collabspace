# Sprint 0 — Foundations y spike
## Charter y alcance
Responsable: Diego Alessandro Portal. Producto: SaaS colaborativo para documentos, tareas y pizarras. Objetivo de aprendizaje: explicar operaciones CRDT, capas, límites de consistencia y cómo verificar un sistema distribuido. En este primer corte: laboratorio local de notas y pruebas de convergencia. No incluye usuarios reales, persistencia ni roles.
## Requisitos iniciales
- RF-01: dos clientes independientes pueden agregar notas al mismo documento.
- RF-02: ambas réplicas muestran igual orden y contenido tras entregar updates.
- RF-03: el usuario puede distinguir conexión inicial y desconexión; no indicar guardado durable.
- RNF-01: arranque reproducible con pnpm y Node 24, lockfile revisado, CI verde.
- RNF-02: solo loopback, datos de prueba, una sala, límite de payload.
- RNF-03: navegación por teclado y diseño adaptable; accesibilidad a auditar.
## Backlog priorizado
| ID | Tarea | Criterio | Estado inicial |
|---|---|---|---|
| CS-001 | Verificar dependencias y lockfile | install limpio y audit revisado | pendiente |
| CS-002 | Laboratorio CRDT | tests unitarios verdes | código inicial |
| CS-003 | Transporte Hocuspocus | E2E en dos contextos verde | código inicial |
| CS-004 | Calidad | lint, typecheck, build, CI verdes | pendiente |
| CS-005 | Revisión visual | desktop/móvil, teclado, errores | pendiente |
| CS-006 | ADR y modelo de identidad | tenant y roles definidos con pruebas diseñadas | preliminar |
## Siguiente versión
v0.2: NestJS y PostgreSQL/Prisma, migraciones, sesiones, workspaces, membresías y permisos. No añadir Redis, S3 o Kubernetes aún. v0.3 editor rico; v0.4 colaboración autenticada y persistente. Roadmap completo y modelo conceptual en CONTEXT.md.
## Gate para release
No etiquetar v0.1.0 hasta instalar, generar lockfile, pasar todas las comprobaciones, confirmar el funcionamiento en dos navegadores y revisar seguridad del laboratorio. Después, PR y release con evidencias.
