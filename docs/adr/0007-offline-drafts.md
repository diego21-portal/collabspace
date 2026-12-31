# ADR 0007 — Borradores CRDT en IndexedDB
Estado: propuesto para v0.5.0.

## Contexto
v0.4.0 sincroniza Yjs mediante Hocuspocus y confirma la persistencia en PostgreSQL, pero pausa edición cuando se pierde conectividad. Una copia JSON independiente perdería identidad de operaciones, deletions y convergencia. Añadir un segundo proveedor o una PWA completa aumentaría alcance y dependencias.

## Decisión
Utilizar IndexedDB nativo, con opt-in posterior a autenticación y sincronización, para conservar snapshots binarios de Yjs. Cada réplica escribe una clave distinta. La compacción elimina únicamente las revisiones que se fusionaron y no cambiaron; todas las operaciones de compacción ocurren en la misma transacción. La recuperación fusiona snapshots sobre la historia Yjs existente, nunca reinicializa desde JSON. La fuente durable compartida sigue siendo PostgreSQL, y la copia local se informa por separado.

Autorizar en línea antes de recuperar. El token de protocolo Hocuspocus contiene solo el identificador público de la cuenta esperada, que el servidor compara con la identidad derivada de la cookie HttpOnly; la cookie y las consultas de sesión/membresía continúan siendo las credenciales y la autorización. Revocar bloquea la réplica. No se puede garantizar revocación durante pérdida total de red, ni borrar remotamente información que el usuario ya descargó.

## Consecuencias
- Sin dependencias nuevas, sin cambios al esquema Prisma, sin migración destructiva.
- Guardado local acotado (512 KiB por registro; 16 por documento; 128 total). La copia se puede conservar tras cerrar sesión y eliminar explícitamente. No representa cifrado ni una frontera de seguridad de dispositivo compartido.
- La actualización requiere compilar frontend y backend juntos: clientes v0.4.0 no envían el identificador obligatorio y son rechazados por el servidor v0.5.0.
- No se admite arranque completo offline ni navegación a páginas no cargadas, PWA/service worker, login offline, reintento en background o sincronización de múltiples dispositivos sin red. Se mantiene el modelo de una sola instancia local.
- Se conserva validación remota. Límites, corrupción local, cuota o restricciones del navegador pueden impedir un guardado o una recuperación; se informa el error sin declarar una confirmación ficticia.

## Alternativas
`y-indexeddb` es una alternativa válida para sincronización local Yjs, pero exigiría otra dependencia y decisiones de identidad/retención/limpieza. LocalStorage no es adecuado para snapshots binarios grandes y operaciones transaccionales. Se aplaza una PWA completa hasta contar con modelo de seguridad y cacheado de rutas bien definido.
