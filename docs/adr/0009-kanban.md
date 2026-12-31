# ADR 0009 — Kanban privado mediante REST y OCC

## Decisión
Usar una tabla KanbanTask por workspace y estados/priority enumerados. No introducir un modelo de tablero separado hasta necesitar tableros múltiples. La UI es una ruta independiente del editor. Cada mutación se ejecuta en una transacción Serializable reutilizando el clasificador de conflictos de v0.6.0. El límite de 300 tareas se valida dentro de la transacción. `version` es CAS para edición y borrado; no repetir automáticamente un 409 de negocio. Las tareas no se sincronizan mediante Yjs.

La asignación referencia `(workspaceId, userId)` de WorkspaceMember usando dos columnas opcionales y un CHECK que obliga a ambas a ser nulas o pertenecer al workspace de la tarea. ON DELETE SET NULL limpia asignaciones al retirar membresía sin borrar tarjetas. El creador se referencia a User con SET NULL; OWNER conserva permiso de eliminación. La FK de workspace elimina tareas al eliminar el espacio. La migración no altera tablas existentes.

## Alternativas
CRDT para tarjetas: añade complejidad de permisos, orden causal, conflictos y offline; no se necesita para un primer tablero compartido. Orden fraccionario y columnas personalizadas: pospuestos. Polling es suficiente para el entorno local y mantiene el contrato HTTP y las pruebas existentes. No se promete actualización instantánea ni edición offline.

## Consecuencias
Un usuario puede recibir 409 si edita una revisión antigua. Los formularios conservan la versión de apertura, no la reemplazan con datos nuevos silenciosamente. Arrastre se valida contra id y versión capturados al comenzar. No hay escrituras optimistas sin confirmación API. Mantener el límite de intentos y clasificación de errores de v0.6.0; no introducir nuevas dependencias.
