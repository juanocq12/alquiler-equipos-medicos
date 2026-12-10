# Alquiler de equipos médicos — proyecto ABP hasta Semana 18

API para que clientes consulten equipos médicos, soliciten alquileres y sigan sus estados. La solución usa Node.js, Express, PostgreSQL, Prisma, JWT, Socket.IO, un servicio privado de notificaciones y un API Gateway. Está preparada para ejecutarse completa con Docker Compose y para desplegarse en Railway.

## Relación con la guía del curso

El dominio, los casos de uso, las clases y el proceso BPMN están documentados en [`docs/abp/hito-1-modelado.md`](./docs/abp/hito-1-modelado.md). La aplicación de las primeras semanas se resume en [`docs/abp/alcance-semanas-1-8.md`](./docs/abp/alcance-semanas-1-8.md); las semanas 9–15, en [`docs/abp/alcance-semanas-9-15.md`](./docs/abp/alcance-semanas-9-15.md); y el cierre hasta la sustentación, en [`docs/abp/alcance-semanas-16-18.md`](./docs/abp/alcance-semanas-16-18.md). La arquitectura multiservicio está en [`docs/abp/arquitectura-servicios.md`](./docs/abp/arquitectura-servicios.md).

| Semana | Aplicación en este proyecto |
| --- | --- |
| 1 | Protocolo HTTP, API JSON, métodos y códigos de respuesta; colección Postman. |
| 2 | Dominio y proceso de alquiler modelados en UML y BPMN. |
| 3 | Node.js, módulos ESM, asincronía y operaciones de I/O. |
| 4 | Express y capas `routes → controllers → services`. |
| 5 | Diseño REST, validación con `express-validator` y manejo central de errores. |
| 6 | PostgreSQL, Prisma, migraciones y persistencia. |
| 7 | Relaciones, seed repetible y creación transaccional del alquiler con rollback si falta stock. |
| 8 | bcrypt, JWT, autenticación, roles y separación de alquileres por propietario. |
| 9 | Confirmación por correo después de guardar, carga segura de imágenes y conversión COP/USD con timeout y degradación controlada. |
| 10 | Socket.IO autenticado; eventos limitados a salas derivadas del JWT. |
| 11 | Core de alquileres, servicio privado de notificaciones y gateway como única entrada pública. No se agrega un microservicio de pagos porque el dominio no incluye cobros. |
| 12 | Dockerfiles y Compose para levantar la base y los tres servicios con un solo comando; volumen para imágenes. |
| 13 | Servidor MCP opcional con herramientas de inventario y alquileres, conectado a la API autenticada. |
| 14 | Helmet, CORS por lista permitida, límites de solicitudes en el gateway, sanitización y controles de acceso. |
| 15 | Variables por entorno, migraciones al arranque, health checks, logs y guía de despliegue. |
| 16 | Manejo central de errores, logs estructurados Pino, pruebas Supertest + PostgreSQL y documentación OpenAPI/Swagger. |
| 17 | Autoauditoría: CRUD administrativo, acceso por propietario/rol, secretos, instrucciones desde cero y pendientes manuales de despliegue. |
| 18 | Checklist y guion de sustentación; funcionalidad 35%, arquitectura 25%, seguridad/despliegue 20% y sustentación 20%. |

El Parcial 1 (API de biblioteca) y el Parcial 2 son evaluaciones distintas del ABP y no se mezclan con este dominio.

## Requisitos

- Node.js 20.19 o superior (Docker usa Node 24).
- Docker Desktop con Docker Compose.
- npm.

## Arranque completo desde cero

En PowerShell, desde la raíz del repositorio:

```powershell
Copy-Item .env.example .env
```

Antes de arrancar, reemplaza `JWT_SECRET` y `TOKEN_INTERNO` en `.env` por valores aleatorios. Luego:

```powershell
npm ci
docker compose up --build -d
docker compose exec core npx prisma db seed
Invoke-RestMethod http://localhost:4000/salud
```

El contenedor del core aplica las migraciones versionadas antes de iniciar la API. Compose levanta PostgreSQL, el core, notificaciones y el gateway; solo el gateway se publica como API en `http://localhost:4000`. PostgreSQL se publica localmente en `localhost:5434`. La colección Postman usa `http://localhost:4000` como `base_url`.

El resultado saludable incluye el estado del core y del servicio de notificaciones. Abre [`http://localhost:4000/demo/cliente.html`](http://localhost:4000/demo/cliente.html) para usar la interfaz web: inicia sesión, consulta el catálogo, selecciona equipos y fechas para crear un alquiler, y revisa o cancela tus solicitudes. El panel también refleja cambios mediante Socket.IO. En el entorno local puedes iniciar sesión con las cuentas de demostración descritas en “Datos iniciales”.

Para ver logs:

```powershell
docker compose logs -f gateway core notifications
```

Detén los contenedores con `docker compose down`. Esto conserva los datos; `docker compose down -v` elimina también la base y las imágenes cargadas.

Si los puertos locales `4000` o `5434` ya están ocupados, ajusta `GATEWAY_HOST_PORT` o `POSTGRES_HOST_PORT` en `.env`; el puerto interno de los servicios no cambia. Si cambias el puerto del gateway, actualiza también `ORIGENES_PERMITIDOS` con el nuevo origen `http://localhost:<puerto>`.

### Datos iniciales

En desarrollo, el seed repetible crea un administrador, un cliente y cinco equipos:

- Admin: `admin@alquiler.local` / `Admin123!`
- Cliente: `cliente@alquiler.local` / `Cliente123!`

Son credenciales locales de demostración; no las uses en producción. El seed no sobrescribe contraseñas ni stock existente.

Para desarrollo sin Docker Compose, configura `DATABASE_URL` para una instancia PostgreSQL y ejecuta `npm run prisma:generate`, `npm run prisma:deploy`, `npm run prisma:seed` y `npm run dev`. El gateway y Socket.IO se prueban con Compose.

## API y reglas del dominio

| Método | Ruta | Acceso |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Público; solo crea clientes. |
| `POST` | `/api/auth/login` | Público, limitado por el gateway. |
| `GET` | `/api/auth/me` | Autenticado. |
| `GET` | `/api/equipos` | Autenticado; acepta `?disponibles=true`. |
| `GET` | `/api/equipos/:id` | Público. |
| `GET` | `/api/equipos/:id/precio-usd` | Público; conversión externa con degradación a COP si el proveedor no responde. |
| `POST` | `/api/equipos` | Solo `ADMIN`. |
| `POST` | `/api/equipos/:id/imagen` | Solo `ADMIN`; multipart `imagen`, JPG/PNG/WebP, máximo 2 MB. |
| `PATCH`, `PUT` | `/api/equipos/:id` | Solo `ADMIN`; actualiza los campos enviados (`PATCH` es el método recomendado). |
| `DELETE` | `/api/equipos/:id` | Solo `ADMIN`; si tiene alquileres relacionados devuelve `409`. |
| `GET` | `/api/usuarios` y `/api/usuarios/:id` | Solo `ADMIN`; nunca devuelve hashes. |
| `POST` | `/api/usuarios` | Solo `ADMIN`. |
| `PATCH` | `/api/usuarios/:id` | Solo `ADMIN`; actualiza nombre, email o rol. |
| `DELETE` | `/api/usuarios/:id` | Solo `ADMIN`; no borra cuentas con alquileres ni permite eliminarse a sí mismo o borrar al último administrador. |
| `GET` | `/api/alquileres` y `/api/alquileres/:id` | Autenticado; `CLIENTE` solo ve sus alquileres. |
| `POST` | `/api/alquileres` | Autenticado; el usuario se toma del JWT. |
| `DELETE` | `/api/alquileres/:id` | El propietario o un administrador cancela el alquiler; se conserva el historial y se restaura stock una sola vez. |
| `PATCH` | `/api/alquileres/:id/estado` | Solo `ADMIN`; permite cambios válidos del ciclo de alquiler. |
| `GET` | `/salud` | Health check del gateway y sus servicios privados. |
| `GET` | `/api-docs/` | Documentación interactiva OpenAPI/Swagger. |

El ciclo de estados es `PENDIENTE → ACTIVO → FINALIZADO`, con opción de cancelar desde `PENDIENTE` o `ACTIVO`. El propietario puede cancelar su alquiler con `DELETE`; la fila se conserva para auditoría. Una reserva descuenta stock en una transacción; cancelarla o finalizarla devuelve las unidades una sola vez. Un cliente no puede activar/finalizar ni consultar alquileres ajenos. El modelo actual reserva unidades desde la creación hasta su cierre; no calcula disponibilidad por intervalos de fechas no superpuestos.

`POST /api/alquileres` valida fechas, usuario, equipos y cantidades, calcula el total y descuenta stock con una actualización condicional dentro de una transacción. Si una verificación falla, devuelve `400`, `404` o `409` sin dejar cambios parciales. Los datos relacionales se devuelven sin `passwordHash`.

## Integraciones, tiempo real y seguridad

- **Correo:** tras confirmar la transacción, el core envía una solicitud al servicio privado de notificaciones. El fallo o timeout del correo se registra, pero no revierte ni bloquea el alquiler.
- **Imágenes:** `POST /api/equipos/:id/imagen` verifica tamaño, MIME y firma del archivo; usa nombre UUID y solo la ruta `/uploads` se sirve públicamente. El volumen `uploads_data` conserva archivos en Compose.
- **Tasa de cambio:** `/api/equipos/:id/precio-usd` consulta cuántos COP equivalen a 1 USD y convierte dividiendo el precio en COP por esa tasa; usa una tasa reciente en caché o devuelve `precioDiaUSD: null` si todavía no hay una tasa válida.
- **Socket.IO:** el JWT se valida durante el handshake. El servidor añade cada cliente a `usuario:<id>` y a usuarios administradores a `rol:ADMIN`; el cliente no puede escoger salas. Al crear un alquiler se notifica a admins, y al cambiar de estado al propietario y a admins.
- **Seguridad:** Helmet, CORS con `ORIGENES_PERMITIDOS`, limitación global y estricta de autenticación en el gateway, validaciones y sanitización de texto. Prisma ORM usa consultas parametrizadas; no se construye SQL con datos del usuario. Pino/pino-http producen logs estructurados en core, gateway y notificaciones; se censuran tokens y contraseñas y los errores internos no se exponen al cliente.
- **Calidad y documentación:** los controladores usan `asyncHandler` para enviar rechazos al middleware central. Swagger describe las rutas, esquemas y autenticación Bearer en `/api-docs/`.

Los contenedores escriben JSON a stdout/stderr para que Docker y Railway recopilen los logs. Para salida legible en una terminal local, instala dependencias con `npm ci` y activa `LOG_PRETTY=true` en `.env`; esa opción no se usa en producción.

### Configuración del correo

Configura `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` y `MAIL_FROM` en `.env`. Para las prácticas se puede usar una cuenta de prueba de Ethereal. No guardes credenciales SMTP en Git. Sin estas variables, el API informa en el health check que SMTP no está configurado; los alquileres siguen funcionando y el core registra el fallo de notificación.

### Probar con Postman y tests

Importa [`docs/postman/alquileres.postman_collection.json`](./docs/postman/alquileres.postman_collection.json). Ejecuta los logins, prueba accesos sin token y por rol, crea/actualiza/elimina un usuario temporal, crea un alquiler y verifica el conflicto por stock. El estado de la tasa COP/USD depende del proveedor externo.

Ejecuta `npm test` para las pruebas HTTP, de dominio y de servicios. Con PostgreSQL disponible en `DATABASE_URL` y las migraciones aplicadas, ejecuta `npm run test:integration`: valida el descuento de stock, el `409` sin cambios parciales, el aislamiento entre clientes y la devolución única al cancelar. GitHub Actions crea PostgreSQL temporal y ejecuta ambas suites, el smoke test MCP y el build de Compose en pushes y pull requests a `main`.

Swagger está disponible en local en [`http://localhost:4000/api-docs/`](http://localhost:4000/api-docs/) al levantar Compose. En producción quedará bajo el dominio público del gateway.

## Semana 13: herramientas MCP (opcional)

El servidor MCP es un cliente local por transporte `stdio`; no se publica ni se agrega al Compose. Solo ofrece herramientas que usan la API y las reglas de autorización existentes: `listar_equipos`, `consultar_alquileres` y `crear_equipo`.

```powershell
Copy-Item services/mcp/.env.example services/mcp/.env
```

En `services/mcp/.env`, configura `MCP_ADMIN_EMAIL` y `MCP_ADMIN_PASSWORD` con credenciales de administrador. Con Compose arriba:

```powershell
Push-Location services/mcp
npm ci
npm run inspector
Pop-Location
```

El servidor inicia sesión contra el gateway; nunca se conecta directamente a PostgreSQL. No compartas ni confirmes herramientas de escritura que no quieras ejecutar.

## Semana 15: despliegue en Railway

Para desplegar el sistema completo, crea PostgreSQL y tres servicios desde el mismo repositorio:

| Servicio | Root Directory | Acceso |
| --- | --- | --- |
| `core` | raíz del repositorio | Privado |
| `notifications` | `services/notifications` | Privado |
| `gateway` | `services/gateway` | Único servicio público |
| PostgreSQL | creado desde Railway | Privado |

Railway detecta el Dockerfile de cada carpeta. Configura:

- **Core:** `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `JWT_SECRET` aleatorio de al menos 32 caracteres, `JWT_EXPIRA=4h`, `NODE_ENV=production`, `NOTIFICATIONS_URL=http://${{notifications.RAILWAY_PRIVATE_DOMAIN}}:4002`, `TOKEN_INTERNO` y `ORIGENES_PERMITIDOS=https://<dominio-publico-del-gateway>`.
- **Notifications:** `PORT=4002`, el mismo `TOKEN_INTERNO`, y las variables `SMTP_*`/`MAIL_FROM` del proveedor de correo.
- **Gateway:** `CORE_URL=http://${{core.RAILWAY_PRIVATE_DOMAIN}}:${{core.PORT}}`, `NOTIFICATIONS_URL=http://${{notifications.RAILWAY_PRIVATE_DOMAIN}}:4002` y `TRUST_PROXY_HOPS=1`. No fijes el `PORT` público: Railway lo asigna.
- **Core, almacenamiento:** si se cargan imágenes, monta un volumen persistente en `/app/uploads` o utiliza almacenamiento de objetos. El sistema de archivos del contenedor por sí solo no garantiza conservarlas entre despliegues.

Genera secretos nuevos para producción; por ejemplo:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

En **Settings → Networking**, genera un dominio solo para el gateway. Configura el health check público `/salud`, despliega y revisa **Deploy Logs**. El core corre `prisma migrate deploy` al arrancar. Como CI valida los cambios, activa **Wait for CI** en Railway para que un despliegue no avance si falla GitHub Actions.

Después del primer despliegue, crea el administrador usando `DATABASE_PUBLIC_URL` de PostgreSQL desde una terminal local. Usa una dirección nueva y una contraseña única de al menos 12 caracteres:

```powershell
$env:DATABASE_URL="postgresql://..."
$env:NODE_ENV="production"
$env:ADMIN_EMAIL="admin@tu-dominio.com"
$env:ADMIN_PASSWORD="una-clave-larga-y-unica"
npx prisma db seed
Remove-Item Env:DATABASE_URL
Remove-Item Env:NODE_ENV
Remove-Item Env:ADMIN_EMAIL
Remove-Item Env:ADMIN_PASSWORD
```

La semilla de producción no usa las credenciales locales. Luego verifica `/salud`, login, consulta de equipos y creación/cierre de un alquiler en la URL pública. El despliegue en la nube y la configuración de cuentas/secretos son pasos manuales; este repositorio no contiene credenciales ni se ha desplegado automáticamente.

Render puede usarse como alternativa, pero habría que adaptar las URLs privadas y el almacenamiento persistente a sus servicios y condiciones de plan.
