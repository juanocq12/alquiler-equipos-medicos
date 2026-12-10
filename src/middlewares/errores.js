import { logger } from '../utils/logger.js';

export function manejadorErrores(err, req, res, next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'JSON inválido' });
  }

  if (err?.name === 'MulterError' && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'El archivo supera el máximo de 2 MB' });
  }
  if (err?.name === 'MulterError' && err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: 'Se esperaba un único archivo en el campo imagen' });
  }

  if (err?.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'El recurso ya existe' });
  }
  if (err?.code === 'P2025') {
    return res.status(404).json({ error: 'Recurso no encontrado' });
  }
  if (err?.code === 'P2003') {
    return res.status(409).json({ error: 'El recurso tiene relaciones asociadas' });
  }

  logger.error({ err, method: req.method, url: req.originalUrl }, 'Error no controlado');
  return res.status(500).json({ error: 'Error interno del servidor' });
}
