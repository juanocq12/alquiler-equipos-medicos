import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';

test('la API describe el proyecto y conserva respuestas HTTP JSON', async () => {
  const response = await request(app)
    .get('/')
    .expect(200)
    .expect('Content-Type', /application\/json/);

  assert.equal(response.body.nombre, 'Alquiler Equipos Médicos API');
  assert.equal(response.body.semana, '18');
});

test('las rutas protegidas rechazan solicitudes sin JWT', async () => {
  const response = await request(app)
    .get('/api/alquileres')
    .expect(401);

  assert.deepEqual(response.body, { error: 'Token no enviado' });
});

test('los ids inválidos se rechazan antes de consultar la base', async () => {
  await request(app).get('/api/equipos/no-es-un-id').expect(400);
});

test('la validación rechaza tipos inesperados antes de sanitizar', async () => {
  await request(app)
    .post('/api/auth/register')
    .send({ nombre: 42, email: 'cliente@example.com', password: 'StrongPass123!' })
    .expect(400);
});

test('la API no permite orígenes web no configurados', async () => {
  await request(app)
    .get('/')
    .set('Origin', 'https://sitio-no-autorizado.example')
    .expect(403);
});

test('Swagger UI publica la documentación OpenAPI', async () => {
  const response = await request(app)
    .get('/api-docs/')
    .expect(200)
    .expect('Content-Type', /text\/html/);

  assert.match(response.headers['content-security-policy'], /script-src 'self' 'unsafe-inline'/);
  assert.match(response.text, /swagger-ui/);
});
