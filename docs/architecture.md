# Arquitectura inicial y ADR
## C4 contexto y contenedores
```mermaid
flowchart LR
  A[Cliente A] --> W[Next.js local]
  B[Cliente B] --> W
  A <-->|WebSocket| H[Hocuspocus local]
  B <-->|WebSocket| H
```
El navegador mantiene un Y.Doc por sesión. Un Y.Array contiene las notas. Hocuspocus transmite updates entre clientes; el servidor de laboratorio no utiliza almacenamiento durable.
## ADR-001 — CRDT
Se adopta Yjs en lugar de implementar OT propio. Ventaja: permite explorar convergencia mediante updates; costo: metadatos, tamaño de estado y semántica de operaciones deben medirse. No garantiza intención humana ni autorización.
## ADR-002 — Monorepo
pnpm permite compartir tooling y versionar web y colaboración juntas. Se crean paquetes solo cuando haya código real.
## ADR-003 — Separación de responsabilidades
Next.js para interfaz; Hocuspocus para transporte colaborativo. NestJS se incorpora en v0.2 para identidad y metadatos. PostgreSQL será persistencia canónica del cuerpo binario y de ACL; Redis no será almacenamiento durable.
## Riesgos y decisiones abiertas
- Acceso sin identidad: laboratorio local únicamente; luego auth en REST y WebSocket.
- Pérdida de datos: implementar recuperación y persistencia antes de MVP público.
- Compatibilidad: verificar lockfile, engines y licencias en entorno con registro npm.
- Escala: medir antes de distribuir conexiones.
- UI: edición rica, cursores y undo colaborativo requieren integración especializada en v0.3/v0.4.
