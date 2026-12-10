# Cierre ABP — semanas 16 a 18

Adaptación de la profundización autónoma, la autoauditoría y la sustentación final al dominio de alquiler de equipos médicos.

## Evidencia técnica

| Semana | Requisito de la guía | Evidencia y estado |
| --- | --- | --- |
| 16 | Política de errores única y captura central de rechazos async | `asyncHandler` envuelve los controladores; `manejadorErrores` conserva respuestas seguras. |
| 16 | Logs estructurados con Pino | Core, gateway y notificaciones usan Pino/pino-http; se censuran credenciales y los contenedores escriben JSON. `LOG_PRETTY=true` es solo para desarrollo local. |
| 16 | Pruebas automáticas de endpoints | `npm test` usa `node:test` y Supertest para contratos HTTP, validación, autorización y Swagger. |
| 16 | Prueba del flujo principal | `npm run test:integration` valida con PostgreSQL el descuento de stock, el conflicto sin cambios parciales, la autorización por propietario y la devolución única al cancelar. CI ejecuta la suite tras aplicar migraciones. |
| 16 | OpenAPI/Swagger | Documentación navegable en `/api-docs/`, incluida en la imagen del core y accesible a través del gateway. |
| 17 | CRUD y comportamiento del dominio | Equipos y usuarios tienen operaciones administrativas CRUD. Un usuario con alquileres no se borra para conservar el historial; `DELETE /api/alquileres/:id` cancela el alquiler propio o administrativo sin borrar el registro. |
| 17 | Acceso por rol y propietario | El cliente solo consulta sus alquileres; las pruebas de integración confirman que otro usuario recibe `404`. Rutas administrativas requieren rol `ADMIN`. |
| 17 | Secretos y despliegue | `.env` está ignorado y no aparece en el historial Git revisado el 9-dic-2026. El despliegue público, sus secretos, SMTP y persistencia de imágenes requieren configuración externa manual. |
| 17 | README, Postman y diagramas | README de arranque, colección Postman, UML/BPMN y [diagrama de servicios](./arquitectura-servicios.md) están en `docs/`. La URL pública se agrega tras el despliegue. |
| 18 | Interfaz para la demostración | `/demo/cliente.html` ofrece login, catálogo, selección de fechas/cantidades, estimado, creación y cancelación de alquileres, y cambios en vivo por Socket.IO. Usa la API existente a través del gateway. |
| 18 | Sustentación final | Demo sugerida: iniciar sesión en `/demo/cliente.html` → explorar catálogo → crear y cancelar un alquiler → observar stock y Socket.IO → mostrar `/api-docs` y arquitectura. Complementar con conflicto de stock/rollback y tener video de respaldo. |

## Autoauditoría final

- [x] Hay migraciones versionadas, validación, autenticación, roles, stock transaccional y ciclo de estados.
- [x] La colección Postman incluye operaciones principales y el CRUD temporal de usuarios.
- [x] La CI ejecuta instalación limpia, generación/deploy de migraciones, pruebas unitarias, integración PostgreSQL, smoke test MCP y build de Compose.
- [x] La interfaz cliente demuestra login, catálogo, solicitud/cancelación y notificaciones en tiempo real.
- [x] No se encontró `.env` en seguimiento ni en el historial Git consultado; los secretos reales deben seguir fuera del repositorio.
- [x] Validar desde un clon limpio de `main`: `npm ci`, generación Prisma, Compose, seed, `/salud`, login y catálogo; pasaron 13 pruebas estándar y 2 de integración PostgreSQL.
- [ ] Vincular Railway con el repositorio y activar despliegue automático condicionado a CI; requiere acceso al proyecto y su token.
- [ ] Configurar Railway, base gestionada, dominio HTTPS, variables, seed de administrador y persistencia de imágenes.
- [ ] Configurar credenciales SMTP y demostrar el envío real. La tasa externa ya está implementada, con timeout y caché.
- [ ] Reemplazar en README la nota de despliegue pendiente por la URL pública cuando exista.
- [ ] Ensayar la demo y comprobar `/salud`, login y disponibilidad del servicio antes de sustentar.

La rúbrica de Semana 18 distribuye la nota así: funcionalidad 35%, arquitectura/código 25%, seguridad/despliegue 20% y sustentación/trabajo en equipo 20%. Los extras priorizan el MCP demostrado en vivo, las pruebas del flujo principal en CI, Swagger, hardening evidenciado y los servicios desplegados.

La guía pide etiquetar la entrega final; el commit de esta revisión se publicará con el tag `entrega-semana-18`. El despliegue público, las credenciales SMTP y la URL de producción aún requieren configuración en las cuentas correspondientes; no se guardan secretos en el repositorio.
