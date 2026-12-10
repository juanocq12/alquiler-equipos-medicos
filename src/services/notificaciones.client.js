import { logger } from '../utils/logger.js';

export async function notificarAlquilerCreado(alquiler) {
  try {
    const urlServicio = process.env.NOTIFICATIONS_URL || 'http://localhost:4002';
    const response = await fetch(`${urlServicio}/api/notificaciones/alquiler`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': process.env.TOKEN_INTERNO || ''
      },
      body: JSON.stringify({
        destinatario: alquiler.usuario.email,
        alquilerId: alquiler.id,
        total: alquiler.total
      }),
      signal: AbortSignal.timeout(3000)
    });

    if (!response.ok) {
      throw new Error(`servicio respondió HTTP ${response.status}`);
    }
    logger.info({ alquilerId: alquiler.id }, 'Notificación enviada');
  } catch (error) {
    logger.warn({ err: error, alquilerId: alquiler.id }, 'No se pudo enviar la notificación');
  }
}
