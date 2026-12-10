# Arquitectura de servicios

```mermaid
flowchart LR
    Cliente[Cliente web / Postman]
    HostMCP[Host MCP local]
    Gateway[API Gateway<br/>único servicio público]
    Core[Core de alquileres<br/>REST + Socket.IO]
    DB[(PostgreSQL)]
    Images[(Volumen persistente<br/>uploads)]
    Exchange[Proveedor de tasa COP/USD]
    Notifications[Servicio privado<br/>notificaciones]
    SMTP[Proveedor SMTP]

    Cliente -->|HTTP y WebSocket| Gateway
    Gateway -->|HTTP y WebSocket| Core
    Core -->|Prisma| DB
    Core -->|lectura de imágenes| Images
    Core -->|consulta con timeout| Exchange
    Core -->|HTTP + X-Internal-Token| Notifications
    Notifications -->|SMTP| SMTP
    HostMCP -->|API autenticada| Gateway
```

En Docker Compose solo el gateway publica un puerto en el host. PostgreSQL, el core y notificaciones permanecen en la red privada de Compose; el volumen conserva las imágenes locales. En Railway, el gateway debe ser el único servicio con dominio público. El core necesita un volumen persistente para imágenes o un proveedor de objetos.

El gateway enruta HTTP y WebSocket al core. Las notificaciones se invocan desde el core con un secreto interno y no aceptan llamadas públicas. El host MCP es un cliente local `stdio`; no se despliega como parte de la API.
