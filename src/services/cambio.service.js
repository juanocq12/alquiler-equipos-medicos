import { logger } from '../utils/logger.js';

const urlTasas = process.env.EXCHANGE_RATE_URL || 'https://open.er-api.com/v6/latest/USD';
const vigenciaMs = 60 * 60 * 1000;
let tasaEnCache;
let cacheActualizadaEn = 0;

export async function obtenerTasaUsd() {
  if (tasaEnCache && Date.now() - cacheActualizadaEn < vigenciaMs) {
    return { tasa: tasaEnCache, actualizadaEn: new Date(cacheActualizadaEn).toISOString(), obsoleta: false };
  }

  try {
    const response = await fetch(urlTasas, { signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error(`proveedor respondió HTTP ${response.status}`);
    const data = await response.json();
    const tasa = Number(data?.rates?.COP);
    if (!Number.isFinite(tasa) || tasa <= 0) throw new Error('respuesta de tasa de cambio inválida');

    tasaEnCache = tasa;
    cacheActualizadaEn = Date.now();
    return { tasa, actualizadaEn: new Date(cacheActualizadaEn).toISOString(), obsoleta: false };
  } catch (error) {
    logger.warn({ err: error }, 'No se pudo consultar la tasa COP/USD');
    if (tasaEnCache) {
      return { tasa: tasaEnCache, actualizadaEn: new Date(cacheActualizadaEn).toISOString(), obsoleta: true };
    }
    return null;
  }
}

export function convertirCopAUsd(precioCop, tasaCopPorUsd) {
  return Number((precioCop / tasaCopPorUsd).toFixed(2));
}
