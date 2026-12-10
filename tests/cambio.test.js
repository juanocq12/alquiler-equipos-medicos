import test from 'node:test';
import assert from 'node:assert/strict';

process.env.EXCHANGE_RATE_URL = 'https://rates.example/v6/latest/USD';
const { convertirCopAUsd, obtenerTasaUsd } = await import('../src/services/cambio.service.js');

test('obtiene la tasa COP por USD y convierte el precio con las unidades correctas', async () => {
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, process.env.EXCHANGE_RATE_URL);
    assert.ok(options.signal instanceof AbortSignal);
    return {
      ok: true,
      json: async () => ({ rates: { USD: 1, COP: 4000 } })
    };
  };

  try {
    const cambio = await obtenerTasaUsd();
    assert.equal(cambio.tasa, 4000);
    assert.equal(convertirCopAUsd(50000, cambio.tasa), 12.5);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
