# Changelog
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
