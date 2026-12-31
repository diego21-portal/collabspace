# Validación y seguridad
## Pruebas incluidas (no ejecutadas en entorno de generación)
Node test: convergencia de réplicas con cambios concurrentes, actualización duplicada, entrega fuera de orden y reconstrucción Unicode. Playwright: dos contextos aislados, notas simultáneas, comparación de contenido. CI: instalación congelada, lint web, typecheck, tests y build, E2E.
## Pruebas manuales
Abrir dos ventanas, agregar notas, inspeccionar WebSocket en DevTools, comparar ambos estados. Probar tamaños 375 y 1440 px y tabulación. Desconectar red tras sincronización inicial, agregar nota, reconectar y verificar; no confundir con persistencia offline durable. Cerrar todas las pestañas y verificar explícitamente el comportamiento de pérdida de datos.
## Seguridad
No introducir datos sensibles. El servidor acepta únicamente origen local previsto y nombre de sala fijo; no son sustitutos de identidad. Antes de exposición externa: autenticación, autorización por documento en cada canal, revocación, límites de recursos, sanitización, TLS, persistencia, auditoría, backup y restore. La UI no ofrece garantía de guardado.
## Fuentes técnicas consultadas
- https://docs.yjs.dev/api/document-updates
- https://tiptap.dev/docs/hocuspocus/server/configuration
- https://tiptap.dev/docs/hocuspocus/server/hooks
- https://tiptap.dev/docs/hocuspocus/provider/install
- https://tiptap.dev/docs/hocuspocus/provider/events
- https://nextjs.org/docs/app/getting-started/installation
- https://pnpm.io/installation
Versiones directas seleccionadas según registros públicos consultados; resolución y compatibilidad local pendientes. No hay mediciones ni resultados de pruebas inventados.
