# Runbook operativo — CollabSpace local

## 1. Preflight y validación
Node 26.x, pnpm 10.28.2, Docker Desktop y entorno loopback. Confirmar `git status`, `node --version`, `pnpm --version`, `docker compose ps`, `docker compose port postgres 5432` (15432 local; CI 5433). Verificar la URL configurada de la DB sin imprimir credenciales. `pnpm install --frozen-lockfile`, `pnpm --filter @collabspace/api exec prisma validate`, `pnpm db:migrate`, `pnpm db:generate`, `pnpm --filter @collabspace/api exec prisma migrate status`. Detener app antes de migrar. No modificar migraciones aplicadas ni resetear volúmenes.

## 2. Health y diagnóstico
Con API iniciada:

```powershell
Invoke-RestMethod http://127.0.0.1:3001/api/health/live
Invoke-RestMethod http://127.0.0.1:3001/api/health
$m = Invoke-RestMethod http://127.0.0.1:3001/api/health/metrics
$m.routes | ConvertTo-Json -Depth 5
$m.memory
```

Liveness indica que el proceso HTTP responde, readiness verifica SELECT 1 y retorna 503 si no está disponible. Arranque inicial sin DB puede fallar antes de escuchar. En saturación, los probes también pueden recibir 429. Métricas desde el inicio del proceso; `started=active+completed+aborted` cuando no hay carreras de lectura (la consulta de métricas se cuenta a sí misma como activa). `latencyBuckets[i]` es el número de requests completadas en el intervalo anterior hasta `latencyBoundsMs[i]` inclusive, último bucket >10 s. No son buckets acumulados Prometheus. Latencia de abortos no incluida. `totalMs/completed` aproxima media; p95 exacto requiere muestras. `rateLimited` cuenta respuestas 429, incluso originadas fuera del limitador. No loggear resultados de búsqueda, IDs ni tokens. Usar `X-Request-Id` para correlacionar respuesta y log `http_request`. Por defecto se registran 5xx, abortos y >=1 s; para demo con datos ficticios:

```powershell
$env:COLLABSPACE_HTTP_LOG = '1'
pnpm dev
# tras detener dev:
Remove-Item Env:COLLABSPACE_HTTP_LOG -ErrorAction SilentlyContinue
```

## 3. Medir sin inventar rendimiento
`pnpm bench:http health 30 2` realiza 30 requests de readiness con dos workers a 127.0.0.1:3001. `pnpm bench:http search 30 2` usa una cuenta de DEMO existente con datos sintéticos. No crea usuarios/espacios; login temporal, logout al finalizar, métricas agregadas sin payload. Ejemplo PowerShell:

```powershell
$env:COLLABSPACE_BENCH_EMAIL = Read-Host 'Correo de cuenta demo'
$env:COLLABSPACE_BENCH_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Clave demo' -AsSecureString)).Password
$env:COLLABSPACE_BENCH_QUERY = 'roadmap'
try { pnpm bench:http search 30 2 } finally {
  Remove-Item Env:COLLABSPACE_BENCH_EMAIL,Env:COLLABSPACE_BENCH_PASSWORD,Env:COLLABSPACE_BENCH_QUERY -ErrorAction SilentlyContinue
}
```

El benchmark falla si alguna request falla; p50/p95/p99/max calculados sobre respuestas exitosas, throughput sobre todas las solicitudes. Ejecutar en base de pruebas, sin otras cargas, anotar commit, hardware, tamaño del corpus, modo, concurrencia y errores. Repetir tres corridas dejando expirar la ventana de búsqueda entre corridas (60/min compartido con la UI). No comparar una búsqueda sin datos con una que tiene corpus grande. El CLI limita a 100 probes o 50 búsquedas, <=4 concurrentes. No es un stress test ni garantía de rendimiento. Para índices, usar `EXPLAIN (ANALYZE, BUFFERS)` sobre SELECT en una DB desechable, con UUID de fixture; no extrapolar del corpus pequeño ni ejecutar ANALYZE de una escritura.

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, title FROM "Page"
WHERE "workspaceId" = 'UUID-DE-FIXTURE'
ORDER BY "createdAt", id LIMIT 500;
```

Repetir con `WorkspaceMember` por userId ORDER BY joinedAt DESC, workspaceId y con `KanbanTask` por workspaceId ORDER BY createdAt,id. El planner puede elegir scan secuencial en tablas pequeñas; no forzar índices ni atribuir mejoras sin medición.

## 4. Auditoría y mantenimiento de sesiones
`pnpm audit` (informe completo), `pnpm audit:deps` (umbral high), `pnpm list -r --depth 0`. Guardar informes fuera de Git, revisar CVEs e impacto real de dependencias directas/transitivas. No confundir errores de registro/red con un informe sin vulnerabilidades. No actualizar Node/paquetes o lock sin PR y pruebas. Verificar que `git ls-files apps/api/.env` no devuelve nada, no compartir `DATABASE_URL`.

`pnpm --filter @collabspace/api build` y `pnpm ops:sessions` muestran el número de sesiones ya expiradas. Solo tras confirmar base local y consentimiento, `pnpm ops:sessions --apply` elimina sesiones con expiresAt <= cutoff; no documentos ni cuentas, no tareas ni archivos. El script rechaza hosts no loopback. Es una operación manual, no se ejecuta en CI ni automáticamente; no imprimir tokens. La expiración ya se comprueba al autenticar incluso sin poda. El contador dry-run puede variar antes del apply por concurrencia.

## 5. Backup/restore local sin perder datos
Los siguientes comandos asumen Compose estándar, base `collabspace` y usuario local `collabspace`. Confirmar estos nombres si se personalizó `.env` o Compose. Usar datos de demo; detener servidores para un corte consistente desde la perspectiva del usuario (no eliminar el contenedor). PostgreSQL debe seguir iniciado. Crear un dump en el contenedor y copiarlo; **no** redirigir un dump binario con `>` de Windows PowerShell 5.

```powershell
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $HOME 'CollabSpace-backups'
New-Item -ItemType Directory -Force $backupDir | Out-Null
$inside = "/tmp/collabspace-$stamp.dump"
$backup = Join-Path $backupDir "collabspace-$stamp.dump"
docker compose exec -T postgres pg_dump -U collabspace -d collabspace -Fc -f $inside
if ($LASTEXITCODE -ne 0) { throw 'pg_dump falló' }
docker compose exec -T postgres pg_restore --list $inside
if ($LASTEXITCODE -ne 0) { throw 'El archivo no se puede listar' }
docker compose cp "postgres:$inside" $backup
if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el dump' }
Get-FileHash $backup -Algorithm SHA256
```

El hash y listado NO prueban restauración. Para un ensayo explícito, crear una DB nueva con nombre único, nunca restaurar sobre `collabspace`, no usar `--clean` y no borrar la original. Este paso requiere espacio y autorización del operador:

```powershell
$restoreDb = "collabspace_restore_$stamp" -replace '-', '_'
docker compose exec -T postgres createdb -U collabspace $restoreDb
if ($LASTEXITCODE -ne 0) { throw 'No se creó la base aislada' }
docker compose exec -T postgres pg_restore -U collabspace -d $restoreDb --exit-on-error --no-owner $inside
if ($LASTEXITCODE -ne 0) { throw 'Restauración incompleta; conservar original y revisar' }
'SELECT count(*) FROM "Page";' | docker compose exec -T postgres psql -U collabspace -d $restoreDb -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar Page en la copia' }
'SELECT count(*) FROM "WorkspaceFile";' | docker compose exec -T postgres psql -U collabspace -d $restoreDb -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar WorkspaceFile en la copia' }
```

Comparar conteos y revisar fixtures mediante una instancia aislada que apunte a esa DB (sin exponer credenciales y sin modificar `.env` original). Guardar evidencia del ensayo. Dump contiene hash de passwords, sesiones, textos y bytes de archivos; manejar como secreto, cifrar/proteger fuera del repositorio, limpiar temporales solo cuando se verificó la copia. No hacer restore ni poda en la base de otra persona. No borrar la DB de ensayo sin verificar su nombre. Un export JSON de página no sustituye el backup.

## 6. Incidentes y pruebas de resiliencia
- 401: sesión vencida/revocada; autenticar de nuevo y comprobar cuenta. 403: origen, cuenta esperada o permiso. 404: no asumir que existe un recurso externo. 409: conservar borrador y releer revisión; no reintentar escrituras de negocio a ciegas. 413: tamaño. 429: respetar Retry-After, no hacer bucle de reintentos. 503: DB o búsqueda temporalmente no disponible.
- Error de contenedor en CI antes de checkout: inspeccionar registro ECR, no cambiar código ni repetir sin diagnosticar. Error de lint/typecheck: revisar paso exacto. Error Playwright: revisar trace y selector; no bajar aserciones ni aumentar timeouts a ciegas.
- Ensayar pérdida de DB en un entorno desechable, no en un servidor con usuarios. Con app iniciada, detener únicamente su DB de prueba, verificar que readiness falla/no queda verde (503 si API sigue viva), liveness y comportamiento de UI; reiniciar DB de prueba, comprobar readiness y datos. Si el arranque requiere DB, reiniciar app. No confundir con cancelación del handler, ni prometer reconexión automática sin prueba. Conservar resultados reales.
- Para documentos, guardar y verificar persistencia antes de reiniciar. Probar las pruebas offline/WS anteriores; no desconectar con cambios sin confirmar sin conservar borrador.
