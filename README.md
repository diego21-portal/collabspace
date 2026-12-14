# CollabSpace — v0.1.0 starter

Laboratorio de ingeniería colaborativa inspirado funcionalmente en espacios de trabajo compartidos. Este repositorio contiene un primer corte de código, no una release validada ni un producto listo para producción.

## Primer objetivo
Dos navegadores independientes agregan notas a un Y.Array compartido por Hocuspocus y convergen. La demo permite estudiar CRDT, updates binarios, state vectors y comunicación WebSocket antes de desarrollar el editor rico. Las notas son operaciones de inserción, no un editor de texto completo.

## Windows / inicio rápido
Requiere Node.js 24 LTS, npm y Git. Desde la raíz descomprimida:

```powershell
node --version
npm exec --yes --package=pnpm@10.28.2 -- pnpm --version
npm exec --yes --package=pnpm@10.28.2 -- pnpm install
npm exec --yes --package=pnpm@10.28.2 -- pnpm check
npm exec --yes --package=pnpm@10.28.2 -- pnpm dev
```

Si ya tenés pnpm 10.28.2 disponible, usá directamente `pnpm install`, `pnpm check` y `pnpm dev`. El primer install debe generar `pnpm-lock.yaml`; revisalo y versionalo. La CI exige ese lockfile. No se incluye uno inventado. Si hay conflictos de versiones, verificá engines, peer dependencies y avisos de seguridad antes de cambiar las versiones.

Abrí `http://127.0.0.1:3000` en dos ventanas. Agregá una nota en cada una y compará el orden y contenido. WebSocket: `ws://127.0.0.1:1234`. Detené el entorno con Ctrl+C. Para pruebas E2E, detené previamente los servidores:

```powershell
pnpm exec playwright install chromium
pnpm test:e2e
```

Si usás npm exec para pnpm, reemplazá cada `pnpm` con `npm exec --yes --package=pnpm@10.28.2 -- pnpm`.

## Seguridad y límites
Solo loopback, sala única, datos ficticios. No exponer en Vercel ni túneles: no hay identidad, permisos ni persistencia durable. Puede perderse contenido al cerrar todos los clientes o reiniciar el servidor. La interfaz indica sincronización inicial, no confirmación durable. La prueba de desconexión es un ensayo de CRDT en memoria, no offline-first de producto.

## Estado comprobado
La creación de archivos, JSON y sintaxis local fue revisada. El entorno de generación no resolvió registry.npmjs.org y no tenía pnpm instalado. No se ejecutaron install, lint, typecheck completo, build, pruebas Yjs ni Playwright. Antes de etiquetar v0.1.0, ejecutar los checks reales y guardar evidencias. No se creó ni publicó un repositorio remoto.

## Documentación
El contexto original se conserva como antecedente. Su instrucción de esperar autorización antes del spike queda superada por la solicitud actual de iniciar v0.1.0; las restricciones de seguridad y publicación siguen vigentes.

- [Contexto maestro](CONTEXT.md)
- [Sprint 0 y backlog](docs/sprint-0.md)
- [Arquitectura y decisiones](docs/architecture.md)
- [Pruebas y seguridad](docs/validation.md)
