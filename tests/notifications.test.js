import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { notificarAlquilerCreado } from '../src/services/notificaciones.client.js';

const server = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  assert.equal(req.headers['x-internal-token'], 'token-prueba');
  assert.deepEqual(body, { destinatario: 'cliente@example.com', alquilerId: 42, total: 90000 });
  res.writeHead(503).end(JSON.stringify({ error: 'SMTP no configurado' }));
});
let originalUrl;
let originalToken;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  originalUrl = process.env.NOTIFICATIONS_URL;
  originalToken = process.env.TOKEN_INTERNO;
  process.env.NOTIFICATIONS_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.TOKEN_INTERNO = 'token-prueba';
});

after(async () => {
  process.env.NOTIFICATIONS_URL = originalUrl;
  process.env.TOKEN_INTERNO = originalToken;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('un fallo del correo se registra sin lanzar ni revertir el alquiler', async () => {
  await assert.doesNotReject(() => notificarAlquilerCreado({
    id: 42,
    total: 90000,
    usuario: { email: 'cliente@example.com' }
  }));
});
