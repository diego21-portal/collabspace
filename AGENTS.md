# CollabSpace — instrucciones de ingeniería
- Leer CONTEXT.md, README.md y docs/sprint-0.md antes de cambiar arquitectura. El código de este starter es experimental hasta que pase CI.
- Trabajar en el repositorio local, respetar cambios existentes. TypeScript estricto, módulos con responsabilidad explícita, evitar dependencias sin justificación.
- Priorizar pruebas de convergencia, idempotencia, autorización y persistencia; no confundir conectividad con guardado.
- No publicar, hacer merge, cambiar otros proyectos o instalar herramientas globales sin autorización. Nunca exponer secretos ni datos reales.
- Mantener el laboratorio en loopback; no habilitar despliegue público hasta implementar autenticación, aislamiento, límites y persistencia.
- Explicar cada cambio a Diego, incluyendo alternativas y limitaciones. Ejecutar check y E2E; reportar solamente resultados reales.
- Antes del primer commit: verificar versiones y peer dependencies, generar pnpm-lock.yaml, ejecutar pnpm audit y pruebas; documentar fallos.
