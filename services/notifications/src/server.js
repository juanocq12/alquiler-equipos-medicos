import 'dotenv/config';
import { timingSafeEqual } from 'node:crypto';
import express from 'express';
import pinoHttp from 'pino-http';
import nodemailer from 'nodemailer';
import { logger } from './logger.js';

const PORT = Number(process.env.PORT) || 4002;
const tokenInterno = process.env.TOKEN_INTERNO;
if (!tokenInterno) throw new Error('TOKEN_INTERNO no está configurado');

const app = express();
app.use(pinoHttp({
  logger,
  customLogLevel(req, res, error) {
    if (error || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  }
}));
app.use(express.json({ limit: '20kb' }));

function tokenValido(token) {
  if (typeof token !== 'string') return false;
  const recibido = Buffer.from(token);
  const esperado = Buffer.from(tokenInterno);
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

app.get('/salud', (req, res) => {
  const smtpConfigurado = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD && process.env.MAIL_FROM
  );
  return res.json({ ok: true, smtpConfigurado });
});

app.post('/api/notificaciones/alquiler', async (req, res, next) => {
  if (!tokenValido(req.get('X-Internal-Token'))) {
    return res.status(401).json({ error: 'Servicio no autorizado' });
  }

  const { destinatario, alquilerId, total } = req.body;
  if (typeof destinatario !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinatario) ||
      !Number.isInteger(alquilerId) || alquilerId < 1 ||
      !Number.isInteger(total) || total < 0) {
    return res.status(400).json({ error: 'Destinatario y datos del alquiler son obligatorios' });
  }

  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, MAIL_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !MAIL_FROM) {
    return res.status(503).json({ error: 'El servicio de correo no está configurado' });
  }

  try {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
      connectionTimeout: 3000,
      greetingTimeout: 3000,
      socketTimeout: 5000
    });
    await transporter.sendMail({
      from: MAIL_FROM,
      to: destinatario,
      subject: `Solicitud de alquiler #${alquilerId} recibida`,
      text: `Recibimos tu solicitud de alquiler #${alquilerId}. Total estimado: $${total.toLocaleString('es-CO')} COP.`
    });
    return res.status(202).json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.use((error, req, res, next) => {
  logger.error({ err: error, method: req.method, url: req.originalUrl }, 'Error de correo');
  return res.status(502).json({ error: 'No se pudo enviar el correo' });
});

app.listen(PORT, '0.0.0.0', () => {
  logger.info({ port: PORT }, 'Servicio de notificaciones escuchando');
});
