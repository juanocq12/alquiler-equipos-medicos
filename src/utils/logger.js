import pino from 'pino';

if (process.env.LOG_PRETTY === 'true' && process.env.NODE_ENV === 'production') {
  throw new Error('LOG_PRETTY solo se puede activar en desarrollo');
}

const transport = process.env.LOG_PRETTY === 'true'
  ? {
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' }
    }
  : undefined;

export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers.x-internal-token',
      '*.password',
      '*.passwordHash',
      '*.token'
    ],
    censor: '[redacted]'
  },
  ...(transport ? { transport } : {})
});
