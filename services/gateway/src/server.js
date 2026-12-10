import 'dotenv/config';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pinoHttp from 'pino-http';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { logger } from './logger.js';

const PORT = Number(process.env.PORT) || 4000;
const CORE_URL = process.env.CORE_URL || 'http://localhost:4001';
const NOTIFICATIONS_URL = process.env.NOTIFICATIONS_URL || 'http://localhost:4002';
const TRUST_PROXY_HOPS = Number(process.env.TRUST_PROXY_HOPS ?? 1);
if (!Number.isInteger(TRUST_PROXY_HOPS) || TRUST_PROXY_HOPS < 0 || TRUST_PROXY_HOPS > 5) {
  throw new Error('TRUST_PROXY_HOPS debe ser un entero entre 0 y 5');
}

const app = express();
app.set('trust proxy', TRUST_PROXY_HOPS);
app.use(helmet());
app.use(pinoHttp({
  logger,
  customLogLevel(req, res, error) {
    if (error || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  }
}));

async function verificarServicio(url) {
  try {
    const response = await fetch(`${url}/salud`, { signal: AbortSignal.timeout(2000) });
    const body = await response.json();
    return {
      estado: response.ok && body.ok ? 'ok' : 'unavailable',
      smtpConfigurado: body.smtpConfigurado ?? null
    };
  } catch (error) {
    logger.warn({ err: error, serviceUrl: url }, 'Health check falló');
    return { estado: 'unavailable', smtpConfigurado: null };
  }
}

app.get('/salud', async (req, res) => {
  const [core, notificaciones] = await Promise.all([
    verificarServicio(CORE_URL),
    verificarServicio(NOTIFICATIONS_URL)
  ]);
  const ok = core.estado === 'ok' && notificaciones.estado === 'ok';
  return res.status(ok ? 200 : 503).json({
    gateway: ok ? 'ok' : 'degraded',
    servicios: {
      core: core.estado,
      notificaciones: notificaciones.estado,
      smtpConfigurado: notificaciones.smtpConfigurado
    }
  });
});

const limiteApi = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Demasiadas solicitudes; intenta de nuevo más tarde' })
});
const limiteAutenticacion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Demasiados intentos de autenticación; intenta de nuevo más tarde' })
});

app.use('/api', limiteApi);
app.use('/api/auth', limiteAutenticacion);

const directorio = path.dirname(fileURLToPath(import.meta.url));
app.use('/demo', express.static(path.resolve(directorio, '../public'), {
  index: false,
  maxAge: '1h'
}));

const proxy = createProxyMiddleware({
  target: CORE_URL,
  changeOrigin: true,
  ws: true,
  on: {
    error(error, req, res) {
      logger.error({ err: error, method: req.method, url: req.originalUrl }, 'Error del gateway hacia el core');
      if (res && typeof res.writeHead === 'function' && !res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Servicio principal no disponible' }));
      }
    }
  }
});
app.use(proxy);

const server = createServer(app);
server.on('upgrade', proxy.upgrade);
server.listen(PORT, '0.0.0.0', () => {
  logger.info({ port: PORT }, 'Gateway escuchando');
});
