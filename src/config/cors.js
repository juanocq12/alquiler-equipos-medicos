import cors from 'cors';
import { ErrorHttp } from '../utils/errors.js';

export function origenesPermitidos() {
  return (process.env.ORIGENES_PERMITIDOS || 'http://localhost:4000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function origenPermitido(origin) {
  return !origin || origenesPermitidos().includes(origin);
}

export const corsOptions = {
  origin(origin, callback) {
    if (origenPermitido(origin)) return callback(null, true);
    return callback(new ErrorHttp(403, 'Origen no permitido'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type']
};

export const corsMiddleware = cors(corsOptions);
