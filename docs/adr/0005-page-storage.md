# ADR 0005 — Páginas privadas, JSONB y guardado optimista

Estado: propuesto para v0.3.0; validar en CI antes de aceptar.

## Contexto
El laboratorio Yjs de v0.1.0 transporta notas públicas locales sin persistencia ni identidad. v0.2.0 agrega sesiones y membresías. Necesitamos documentos privados y una interfaz de edición real sin vincularlos todavía al servidor de colaboración anónimo.

## Decisión
- Almacenar un árbol de páginas relacionales (`Page.parentId`), una FK compuesta `(workspaceId,parentId)` que impide padre ajeno y JSONB para el árbol de contenido ProseMirror.
- Usar las mismas extensiones Tiptap StarterKit en la web y el validador backend, con enlaces desactivados. Validar nodos, marcas, atributos, gramática, profundidad, número de nodos y tamaño. No aceptar HTML crudo como contrato API.
- Crear páginas con padre inmutable; esto evita ciclos a través de la API sin algoritmos de movimiento. La base protege auto-parent, FK y profundidad local; no garantiza por sí sola ausencia de ciclos si se realizan escrituras SQL directas arbitrarias. No exponer edición manual de estas relaciones.
- Guardado explícito con versión entera y actualización atómica condicionada por membresía, ID y versión. 409 preserva borrador local. No hay historia ni merge automático. `updatedAt` no es el mecanismo de concurrencia.
- Limitar 500 páginas y ocho niveles mediante una transacción Serializable para creación; conflictos de serialización se devuelven como 409 para reintento. Solo borrar hojas con la revisión esperada. No borrar subárboles.
- OWNER y MEMBER pueden editar y borrar hojas. No existen permisos finos de documento ni invitaciones aún.

## Alternativas
HTML: cómodo para renderizar, pero peor para contratos estructurales y evolución segura del editor. Markdown: portable, pero no representa todas las capacidades del editor rico. Yjs binario desde el inicio: mejor para coedición, exige persistencia y autorización WebSocket que aún no existen. Guardado last-write-wins: simple, pero puede perder cambios. Se elige JSONB más OCC como paso intermedio.

## Consecuencias
Se puede desarrollar el editor, estudiar el modelo relacional y detectar conflictos reproduciblemente. v0.4.0 deberá decidir cómo migrar el JSON existente a Yjs sin dos fuentes de verdad, conservar el contenido previo y aplicar autorización por documento. La API sigue en HTTP local; no es apta para Internet. La persistencia durable es responsabilidad de PostgreSQL, no del estado del navegador.

## Fuentes
- https://tiptap.dev/docs/editor/getting-started/install/nextjs
- https://tiptap.dev/docs/editor/core-concepts/schema
- https://tiptap.dev/docs/guides/output-json-html
- https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions
- https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/relations
