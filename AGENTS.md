# CollabSpace — instrucciones de ingeniería
- Leer CONTEXT.md, README.md y docs/sprint-0.md antes de cambiar arquitectura. El código de este starter es experimental hasta que pase CI.
- Trabajar en el repositorio local, respetar cambios existentes. TypeScript estricto, módulos con responsabilidad explícita, evitar dependencias sin justificación.
- Priorizar pruebas de convergencia, idempotencia, autorización y persistencia; no confundir conectividad con guardado.
- No publicar, hacer merge, cambiar otros proyectos o instalar herramientas globales sin autorización. Nunca exponer secretos ni datos reales.
- Mantener el laboratorio en loopback; no habilitar despliegue público hasta implementar autenticación, aislamiento, límites y persistencia.
- Explicar cada cambio a Diego, incluyendo alternativas y limitaciones. Ejecutar check y E2E; reportar solamente resultados reales.
- Antes del primer commit: verificar versiones y peer dependencies, generar pnpm-lock.yaml, ejecutar pnpm audit y pruebas; documentar fallos.

## v0.2.0
- Leer docs/v0.2.0.md y docs/adr/0004-identity-sessions.md. API y PostgreSQL deben permanecer locales. Node 24 LTS, pnpm 10.28.2.
- No ampliar el laboratorio CRDT a documentos de usuarios hasta autorización por documento y persistencia durable.
- Ejecutar pnpm check, pnpm test:api y pnpm test:e2e; generar y versionar lockfile real. No borrar volúmenes ni sobrescribir .env.

## v0.3.0 — Pages & Editor
- Leer docs/v0.3.0.md y docs/adr/0005-page-storage.md. Conservar auth, sesiones, membresías y laboratorio v0.1.0 sin cambios de seguridad.
- Las páginas privadas usan REST, JSONB y control optimista por versión; no conectar su contenido al WebSocket anónimo. OWNER y MEMBER pueden leer y editar dentro de su propio espacio.
- No cambiar padres existentes ni permitir eliminaciones recursivas; validar ámbito de workspace, esquema ProseMirror, tamaño y profundidad. Mantener extensiones Tiptap alineadas entre API y web.
- Validar Node 24 LTS y pnpm 10.28.2 antes de instalar; no desactivar engine-strict. Generar lockfile real y aplicar solo migraciones nuevas; preservar .env y volúmenes.
- Ejecutar pnpm check, pnpm test:api, pnpm test:e2e y pnpm test:e2e:pages en una base de pruebas. Documentar resultados reales y revisar diff antes de abrir PR. No crear tag/release hasta CI y merge autorizado.
