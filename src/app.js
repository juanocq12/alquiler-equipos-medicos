import 'dotenv/config';
import express from 'express';
import pinoHttp from 'pino-http';
import helmet from 'helmet';
import path from 'node:path';
import swaggerUi from 'swagger-ui-express';
import prisma from './utils/prisma.js';
import { logger } from './utils/logger.js';
import { corsMiddleware } from './config/cors.js';
import authRoutes from './routes/auth.routes.js';
import equiposRoutes from './routes/equipos.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';
import alquileresRoutes from './routes/alquileres.routes.js';
import { manejadorErrores } from './middlewares/errores.js';
import { openapi } from './docs/openapi.js';

const app = express();

app.use(helmet());
app.use(corsMiddleware);
app.use(pinoHttp({
  logger,
  customLogLevel(req, res, error) {
    if (error || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  }
}));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(path.resolve(process.env.UPLOADS_DIR || 'uploads'), {
  fallthrough: true,
  index: false,
  maxAge: '1d'
}));

app.get('/', (req, res) => {
  res.json({
    nombre: 'Alquiler Equipos Médicos API',
    version: '0.4.0',
    semana: '18',
    estado: 'lista para despliegue'
  });
});

app.get('/salud', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.json({
      ok: true,
      db: 'ok',
      entorno: process.env.NODE_ENV || 'development'
    });
  } catch (error) {
    logger.error({ err: error }, 'Health check de PostgreSQL falló');
    return res.status(503).json({
      ok: false,
      db: 'unavailable',
      entorno: process.env.NODE_ENV || 'development'
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/equipos', equiposRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/alquileres', alquileresRoutes);

app.use('/api-docs', (req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
  );
  next();
}, swaggerUi.serve, swaggerUi.setup(openapi));

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.use(manejadorErrores);

export default app;
