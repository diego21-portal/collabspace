# Despliegue HTTPS controlado de CollabSpace v1.0.0

**No ejecutar contra la base local de desarrollo.** Esto crea una base independiente y una demo de una instancia restringida a IPs autorizadas. No es una oferta SaaS pública. Requiere operador con acceso SSH a un VPS Linux, Docker Engine + Compose v2 actual, Git, dominio/subdominio y control del DNS/firewall. Recomendación inicial no medida: 2–4 vCPU, 4–8 GiB RAM y 40 GiB disco para build y servicios; comprobar espacio y recursos. VPS/dominio pueden generar costos. Usar datos ficticios. El laboratorio no se inicia.

## 1. Precondiciones

- Validar CI normal y `CollabSpace Deployment Smoke`, en PR y después del merge; revisar `pnpm audit:deps` y vulnerabilidades de las imágenes. Ninguna advertencia relevante debe quedar sin evaluar. No desactivar pruebas para publicar. Revisar el SHA del tag que se desplegará.
- Apuntar el registro A (y AAAA solo si la red IPv6 realmente está configurada) del dominio al VPS. No usar CDN o balanceador delante de la ACL `remote_ip`; usa el peer inmediato. Abrir TCP 80/443 para TLS, limitar SSH al operador. Configurar firewall del proveedor/Docker, no depender solo de UFW para puertos publicados. No abrir 3000/3001/1234/1235/5432/15432. Verificar ACL desde otra red y verificar qué IP ve Caddy; si se reescribe el origen por NAT/proxy, no ampliar la allowlist a redes privadas enteras.
- Descargar/clonar el repo en el VPS con las credenciales habituales, nunca pegarlas en un comando compartido. No reutilizar `.env` del equipo local. No guardar secretos en Git.

## 2. Instalar desde el commit validado (Linux/SSH)

```bash
git clone https://github.com/diego21-portal/collabspace.git
cd collabspace
git switch --detach v1.0.0  # después de crear tag validado
git rev-parse HEAD
umask 077
cp deploy/.env.example deploy/.env
openssl rand -hex 32  # copiar el resultado solo al archivo privado, no a logs/chat
chmod 600 deploy/.env
nano deploy/.env
```

Sustituir `POSTGRES_PASSWORD` por el secreto hexadecimal de 64 caracteres; `COLLABSPACE_SITE` por el nombre de dominio sin protocolo; `COLLABSPACE_PUBLIC_ORIGIN` por `https://tu.dominio` exactamente, sin slash final. `COLLABSPACE_ALLOWED_CIDRS` debe contener tus IPs públicas concretas `/32` (IPv4) o `/128` (IPv6), separadas por espacios si son varias. No usar `0.0.0.0/0`, `::/0`, rangos genéricos ni `Caddyfile.smoke` en el VPS. Por defecto la IP de documentación en el ejemplo no permite entrar. No cambiar la contraseña de PostgreSQL en un volumen existente simplemente editando el archivo: requiere rotación coordinada con la DB.

```bash
docker compose --env-file deploy/.env -f deploy/compose.yml config --quiet
docker compose --env-file deploy/.env -f deploy/compose.yml build api
docker compose --env-file deploy/.env -f deploy/compose.yml up -d --no-build --wait --wait-timeout 180
docker compose --env-file deploy/.env -f deploy/compose.yml ps
```

El job `migrate` debe terminar 0; los servicios postgres/api/web/proxy deben estar activos. El primer certificado público requiere DNS correcto y puertos disponibles; confirmar con navegador y curl sin `-k`. Si una descarga Docker falla, revisar registro y tag, no modificar la app por un fallo de infraestructura. Postgres y Node provienen del mirror ECR, Caddy de Docker Hub (tag verificado en documentación, no descarga comprobada aquí). Se puede fijar `CADDY_IMAGE` a un digest oficial verificado por el operador. No usar imágenes desconocidas.

## 3. Validar antes de compartir

Desde una red permitida: `curl -f https://TU_DOMINIO/api/health`, `curl -f https://TU_DOMINIO/api/health/live`. Probar `/` portada, registro con cuenta ficticia, login, creación de espacio, páginas, coedición con dos sesiones, guardado, offline y reconexión, revisión, Kanban, pizarra, búsqueda, archivos, descarga y logout. Verificar cookie Secure/HttpOnly/SameSite, REST bajo `/api`, WebSocket `wss://TU_DOMINIO/api/collaboration`. `/docs`, `/docs-json`, `/api/health/metrics` deben dar 404. Desde una red no autorizada, sitio y API deben dar 403. Confirmar con `docker compose ... ps` que solo proxy publica puertos. No compartir acceso hasta superar pruebas. Una IP autorizada no sustituye la autenticación del producto; los usuarios todavía registran su propia cuenta ficticia. Si no hay IP fija, usar VPN/solución de acceso aprobada en vez de abrir todos los rangos.

## 4. Operación y backup

Para los comandos siguientes usar siempre `--env-file deploy/.env -f deploy/compose.yml` y el nombre de proyecto del mismo VPS. No imprimir `docker compose config` completo: expande secretos. Métricas internas:

```bash
docker compose --env-file deploy/.env -f deploy/compose.yml exec -T api node -e "fetch('http://127.0.0.1:3001/api/health/metrics').then(r=>r.json()).then(console.log)"
docker compose --env-file deploy/.env -f deploy/compose.yml logs --tail 100 api proxy
mkdir -p backups
umask 077
docker compose --env-file deploy/.env -f deploy/compose.yml exec -T postgres pg_dump -U collabspace -d collabspace -Fc > "backups/collabspace-$(date +%F-%H%M%S).dump"
```

Comprobar salida exitosa y tamaño no vacío. Guardar backup protegido, cifrado y fuera del VPS. Probar restauración en instancia separada con las herramientas PostgreSQL (`pg_restore --list` y restauración a una DB vacía), verificar filas, permisos, documentos y archivos. No usar `--clean` sobre la base activa. Los backups pueden incluir información privada, no subirlos a Git. Para actualizar, hacer backup, registrar imagen/digest y SHA anterior, aplicar solo migraciones nuevas, construir imagen de versión nueva, ejecutar smoke y verificar rollback compatible. v1 no agrega migración. Para detener sin perder datos: `docker compose --env-file deploy/.env -f deploy/compose.yml down` (sin `-v`). Nunca `prisma migrate reset`, `down -v`, ni eliminar volumen activo. El rollback debe recuperar código y datos compatibles; no asumir que un downgrade de schema es seguro.

## 5. Smoke de despliegue local/CI

El workflow independiente crea una base descartable, construye la imagen, ejecuta migraciones y abre el proxy solo en loopback del runner, HTTPS con CA interna y puerto 8443. Usa datos sintéticos; Playwright verifica cookie, CORS/origin, WSS, persistencia y archivos; luego prueba la ACL denegada. Solo ese proyecto descartable de CI se destruye con volúmenes. La suite normal no depende de este proxy. `pnpm test:deploy` espera esa instancia y no debe apuntarse a datos reales. El certificado local no sirve como validación de TLS público.
