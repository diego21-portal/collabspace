# ADR 0006 — Fuente de verdad CRDT y conversión explícita

**Estado:** propuesto para v0.4.0; sujeto a pruebas.

**Contexto:** v0.3.0 usa JSONB + control optimista. Una actualización REST completa y otra Yjs no deben competir por el mismo contenido. Una reimportación repetida desde JSON perdería IDs CRDT y podría duplicar bloques.

**Decisión:** agregar columnas colaborativas a Page; conversión atómica comparando versión, sin migración masiva de datos. Yjs es fuente de verdad solo en documentos convertidos. JSONB queda como proyección validada. El servidor privado reside en el proceso API para reutilizar Database y sesiones; el laboratorio de 1234 no se reutiliza. Cookie HttpOnly de host local y ruta `/api` para WebSocket, Origin fijo. Sin JWT ni almacenamiento de credenciales en JS. Comprobación por mensaje y revisión de sesiones de salas cada dos segundos. Persistencia diferida de snapshots binarios y proyección en un solo UPDATE. Comparación de snapshot persistido (vectores y borrados) con réplica y ACK local para UI. No se confunde ack de WebSocket con commit durable.

**Alternativas:** migración masiva (riesgo de pérdida de datos), JSON como fuente paralela (conflicto), JWT/tickets (nuevo ciclo de tokens), servidor independiente con API interna (mayor complejidad de autorización/persistencia), log de updates (más resistente, requiere compactación y recuperación), Redis (necesario cuando se escale, no en este MVP).

**Consecuencias:** no puede volver a modo REST sin un procedimiento de exportación y cierre de sala; título y borrado se bloquean en documentos convertidos. Un fallo de proceso antes de persistencia puede perder updates no confirmados; un fallo en la BD puede dejar datos en memoria, no debe afirmarse guardado. Hay un intervalo de revocación y una única instancia. La validación por copia y límites requiere benchmarks y fuzzing. La v0.5.0 incorporará IndexedDB con aislamiento de caché y estrategias de reconexión, no sustituirá las pruebas de esta etapa.
