# ADR 0011 — Búsqueda transversal y archivos privados acotados

Estado: candidato, pendiente de aceptación integral.

## Contexto
El diseño inicial proponía PostgreSQL full-text search y almacenamiento S3 compatible. La aplicación v0.8.0 está validada en CI y opera exclusivamente en loopback. Se quiere completar la búsqueda y los archivos sin sumar servicios externos ni romper la infraestructura existente.

## Decisión
- Buscar mediante una sola consulta SQL parametrizada que parte de las membresías del usuario autenticado (100 más recientes, como el dashboard). Unión de páginas, tareas, nodos y archivos; FTS `simple` sobre título y campos de texto persistidos; coincidencia literal case-insensitive en título/nombre/etiqueta. Para documentos se extraen únicamente valores `text` del JSONB mediante JSONPath. Hasta 50 resultados, orden por tipo y título. No se usan consultas SQL inseguras ni se crea un índice de contenido derivado aún.
- Archivos independientes del documento: una tabla `WorkspaceFile` con bytes BYTEA, tamaño, nombre, hash SHA-256, uploader nullable y workspace. Multipart de un archivo, máximo 2 MiB, 20 archivos y 20 MiB por workspace. Cuotas verificadas dentro de Serializable con los reintentos de conflictos existentes. No se escribe en paths del sistema de archivos; el nombre es metadato ASCII, con extensiones de uso común permitidas. No se valida contenido real ni se analiza malware. El navegador recibe octet-stream/attachment, no HTML inline. Sin URLs públicas.
- Listar metadata sin leer bytes; descarga y exportación comprueban usuario esperado y membership en la consulta; uploader u OWNER pueden borrar. El hash es huella de integridad, no escaneo de seguridad. No hay reemplazos ni edición binaria: nueva carga es una fila nueva. La FK de espacio elimina recursos por cascada, la de uploader conserva el archivo con autor null.
- Exportar solo revisión persistida de documento (JSON Tiptap + metadatos) o pizarra (grafo + versión), sin Yjs, historial ni otros recursos. Enlaces de búsqueda a la página exacta o módulo correspondiente.

## Alternativas y consecuencias
S3/MinIO: adecuados para archivos grandes, multipart streaming, URLs firmadas y escalabilidad; exigirían configurar servicios, credenciales, lifecycle, consistencia entre DB y objetos y tests. BYTEA transaccional elimina esa dependencia en el laboratorio, a costa de crecimiento de backups/WAL y memoria. La búsqueda sin GIN recalcula vectores y recorre los espacios permitidos; es un baseline, no una arquitectura de búsqueda de producción. v0.10 debe medir carga, evaluar tsvector/GIN o tabla de proyección, rate limiting, streaming, escaneo y almacenamiento externo. Sin búsqueda semántica, stemming español, ranking de relevancia ni OCR; no es una copia de seguridad ni un formato importable.
