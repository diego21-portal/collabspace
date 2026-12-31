# ADR 0008 — Revisión documental y checkpoints explícitos

**Estado:** propuesto para v0.6.0.

## Contexto
Page.content JSONB es la fuente REST o la proyección persistida de Yjs BYTEA. La réplica local puede estar desactualizada u offline. Reemplazar Yjs con JSON histórico rompe su identidad causal. Crear un checkpoint por cada autosave puede multiplicar almacenamiento y generar ruido.

## Decisión
- Comentarios de página como datos relacionales, sin HTML arbitrario ni anclajes que puedan quedar desactualizados. Autorización REST dentro de transacción, atribuida por sesión; autor y OWNER moderan estado.
- Checkpoints de servidor explícitos, una copia JSONB inmutable por revisión, con metadatos de autor y fecha. Listados solo de metadatos; detalle bajo demanda. Límites por página. No se acepta contenido histórico del cliente ni se altera Page o yState. Eliminación de página elimina sus datos asociados.
- Usar transacción Serializable con reintento acotado de P2034 en creaciones que dependen de límites y en revisión. Repetir toda la lógica y no efectos externos. Conservar conflictos OCC y FK.
- No implementar restauración sobre documento colaborativo, hilos, notificaciones, anclajes relativos ni comentarios offline hasta abordar semántica CRDT, permisos y retención. La UI puede conservar información ya mostrada; la revocación impide nuevas lecturas y escrituras del servidor, no revoca datos descargados.

## Alternativas
Snapshots automáticos por cada persistencia: mayor granularidad a costa de volumen y revisiones intermedias. Restauración por sobrescritura de JSON: insegura para la historia Yjs. Comentarios dentro de Y.Doc: requieren identidad verificable, modelo de resolución y controles de tamaño adicionales. Se elige separar metadatos del cuerpo colaborativo.

## Referencias
- Prisma ORM 7: https://docs.prisma.io/docs/orm/v7/prisma-client/queries/transactions
- PostgreSQL 17: https://www.postgresql.org/docs/17/transaction-iso.html
