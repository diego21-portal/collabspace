# ADR 0010 — Pizarra independiente con SVG y control optimista

Estado: propuesta implementada, pendiente de aceptación integral.

## Contexto
`CONTEXT.md` proponía React Flow para diagramas y evaluar Canvas. La base v0.7.0 ya tiene PostgreSQL, REST autenticado, reintento de transacciones Serializable, Next/React y Yjs para documentos. No se necesita un nuevo motor de renderizado para un grafo acotado.

## Decisión
Un Whiteboard por workspace, clave primaria workspaceId, JSONB de nodos y conexiones y revisión monotónica. Un GET sin fila devuelve versión 0; la primera escritura usa inserción con conflicto ignorado dentro de Serializable, verificando que haya insertado. Las siguientes usan CAS `workspaceId + version`. Reintentar únicamente conflictos transaccionales reconocidos, nunca un conflicto de revisión de negocio. La cuenta esperada se compara con la sesión real para evitar guardar un borrador de otra cuenta; no es una credencial.

Usar SVG nativo con rectángulos coloreados, etiquetas React de texto y flechas; coordenadas enteras, 60 nodos, 120 conexiones, identificadores únicos, extremos existentes y sin conexiones duplicadas ni autorreferencia. Se admiten ciclos y aristas inversas. No aceptar estilos, código, URL, imágenes ni HTML arbitrarios. El cliente guarda explícitamente un snapshot completo; consulta periódicamente y conserva la revisión del borrador, muestra conflicto y permite descartarlo.

## Alternativas
React Flow: buena opción futura para puertos, zoom, selección múltiple y routing. Requiere dependencia nueva y comprobar compatibilidad con React 19.3.1 y Next 16.5.1. Canvas: útil para dibujo libre pero requiere hit testing y accesibilidad adicional. CRDT por pizarra: mejora edición concurrente de nodos independientes, pero requiere autorización de nuevas salas, persistencia y validación de invariantes de grafo después de fusión. Se posponen esas capacidades.

## Consecuencias
No hay pérdida silenciosa por revisión obsoleta, pero cambios independientes también entran en conflicto. No es coedición en tiempo real, no hay zoom/pan libre, historial, exportación ni dibujo a mano. Borrador solo en memoria; revocación en siguiente GET exitoso o error de autorización, no instantánea durante corte de red. El servidor controla acceso y estado persistido, no revocación retroactiva de datos ya recibidos. Eliminar workspace elimina pizarra. Diagramas no son backups.
