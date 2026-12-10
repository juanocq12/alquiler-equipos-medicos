# Alcance ABP aplicado — semanas 9 a 15

Esta guía relaciona los temas y el Hito 3 de la asignatura con el dominio de alquiler de equipos médicos. Se usa el material oficial del curso como referencia, pero no se incorporan pagos ni servicios que no correspondan a las reglas de este negocio.

| Semana | Aplicación en el proyecto | Evidencia |
| --- | --- | --- |
| 9 — Servicios externos | Confirmación por correo tras guardar el alquiler, carga autenticada de imágenes y consulta COP/USD con timeout y degradación controlada. | Servicio privado de notificaciones, `POST /api/equipos/:id/imagen`, `GET /api/equipos/:id/precio-usd`, configuración SMTP en `.env`. |
| 10 — Tiempo real | Eventos de alquiler enviados solo al propietario autenticado y al rol administrador. | Socket.IO valida JWT en el handshake; el servidor asigna las salas `usuario:<id>` y `rol:ADMIN`; demo en `/demo/cliente.html`. |
| 11 — Servicios | Separación del core, notificaciones y gateway. | Core en la raíz, `services/notifications` y `services/gateway`; las rutas REST y Socket.IO pasan por la puerta pública del gateway. |
| 12 — Docker | Arranque reproducible de la base, core, servicio privado y gateway. | Dockerfiles y `docker-compose.yml`; el gateway es el único servicio publicado y `uploads_data` conserva las imágenes localmente. |
| 13 — MCP (opcional) | Un cliente MCP local usa herramientas de dominio sin conexión directa a la base de datos. | `services/mcp`, herramientas `listar_equipos`, `consultar_alquileres` y `crear_equipo`; autenticación por la API existente. |
| 14 — Seguridad | Mitigaciones aplicadas a las entradas y límites de confianza del sistema. | Helmet, CORS allowlist, rate limits en el gateway, sanitización, validaciones, JWT HS256 y autorización por dueño/rol. Prisma evita interpolar entrada del usuario en SQL. |
| 15 — Despliegue | Variables por entorno, migraciones al arranque, health check, logs y servicios privados. | Dockerfiles compatibles con Railway, `/salud`, guía de Railway/Render en el README y CI de GitHub Actions. |

## Decisiones de adaptación

- El servicio principal del dominio es el core de alquileres con PostgreSQL. Un correo o un fallo de la conversión de moneda no debe revertir una reserva ya confirmada.
- El correo se envía de manera asíncrona después del commit. SMTP es opcional en desarrollo y debe configurarse para que el envío real funcione.
- La segunda integración externa es la carga de imágenes de equipos, restringida a administradores y a formatos/tamaños permitidos. En nube requiere un volumen persistente o almacenamiento de objetos.
- Se mantiene la transacción local como parte del core. No se inventa una pasarela de pago: cobrar no es un caso de uso del proyecto acordado.
- La existencia se reserva al crear el alquiler y se devuelve al cancelarlo o finalizarlo. El modelo no distribuye unidades automáticamente entre alquileres futuros no superpuestos.
- El servidor MCP es opcional para la rúbrica y no se inicia en Docker Compose; el host MCP lo lanza por `stdio`.
- Las cuentas, secretos y el despliegue real en Railway requieren configuración manual; no se guardan secretos en el repositorio.
