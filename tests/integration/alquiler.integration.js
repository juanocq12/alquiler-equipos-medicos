import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../../src/app.js';
import prisma from '../../src/utils/prisma.js';

const password = 'IntegrationPass123!';
const alquilerIds = [];
const equipoIds = [];
const usuarioTemporalIds = [];
let cliente;
let otroCliente;
let admin;
let tokenCliente;
let tokenOtroCliente;
let tokenAdmin;

before(async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const passwordHash = await bcrypt.hash(password, 4);

  [cliente, otroCliente, admin] = await Promise.all([
    prisma.usuario.create({
      data: { nombre: 'Cliente de integración', email: `cliente-${suffix}@example.test`, passwordHash }
    }),
    prisma.usuario.create({
      data: { nombre: 'Otro cliente de integración', email: `otro-${suffix}@example.test`, passwordHash }
    }),
    prisma.usuario.create({
      data: { nombre: 'Admin de integración', email: `admin-${suffix}@example.test`, passwordHash, rol: 'ADMIN' }
    })
  ]);

  const equipos = await Promise.all([
    prisma.equipo.create({
      data: { nombre: `Equipo disponible ${suffix}`, precioDia: 25000, stock: 2 }
    }),
    prisma.equipo.create({
      data: { nombre: `Equipo agotado ${suffix}`, precioDia: 12000, stock: 0 }
    })
  ]);
  equipoIds.push(...equipos.map((equipo) => equipo.id));

  [tokenCliente, tokenOtroCliente, tokenAdmin] = await Promise.all([
    cliente, otroCliente, admin
  ].map(async (usuario) => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: usuario.email, password });
    assert.equal(response.status, 200);
    return response.body.token;
  }));
});

after(async () => {
  try {
    if (alquilerIds.length) {
      await prisma.alquilerItem.deleteMany({ where: { alquilerId: { in: alquilerIds } } });
      await prisma.alquiler.deleteMany({ where: { id: { in: alquilerIds } } });
    }
    if (equipoIds.length) {
      await prisma.equipo.deleteMany({ where: { id: { in: equipoIds } } });
    }
    const usuarioIds = [cliente?.id, otroCliente?.id, admin?.id, ...usuarioTemporalIds].filter(Boolean);
    if (usuarioIds.length) {
      await prisma.usuario.deleteMany({ where: { id: { in: usuarioIds } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test('la reserva es atómica, respeta el dueño y devuelve stock una sola vez', async () => {
  const [equipoDisponible, equipoAgotado] = equipoIds;
  const fechas = {
    fechaInicio: new Date(Date.now() + 86400000).toISOString(),
    fechaFin: new Date(Date.now() + 3 * 86400000).toISOString()
  };

  await request(app)
    .post('/api/equipos')
    .set('Authorization', `Bearer ${tokenCliente}`)
    .send({})
    .expect(403);

  const sinStock = await request(app)
    .post('/api/alquileres')
    .set('Authorization', `Bearer ${tokenCliente}`)
    .send({
      ...fechas,
      items: [
        { equipoId: equipoDisponible, cantidad: 1 },
        { equipoId: equipoAgotado, cantidad: 1 }
      ]
    })
    .expect(409);

  assert.match(sinStock.body.error, /Stock insuficiente/);
  assert.equal((await prisma.equipo.findUnique({ where: { id: equipoDisponible } })).stock, 2);
  assert.equal(await prisma.alquiler.count({ where: { usuarioId: cliente.id } }), 0);

  const creado = await request(app)
    .post('/api/alquileres')
    .set('Authorization', `Bearer ${tokenCliente}`)
    .send({ ...fechas, items: [{ equipoId: equipoDisponible, cantidad: 1 }] })
    .expect(201);
  alquilerIds.push(creado.body.id);
  assert.equal(creado.body.estado, 'PENDIENTE');
  assert.equal((await prisma.equipo.findUnique({ where: { id: equipoDisponible } })).stock, 1);

  await request(app)
    .get(`/api/alquileres/${creado.body.id}`)
    .set('Authorization', `Bearer ${tokenOtroCliente}`)
    .expect(404);

  await request(app)
    .delete(`/api/usuarios/${cliente.id}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(409);

  await request(app)
    .delete(`/api/alquileres/${creado.body.id}`)
    .set('Authorization', `Bearer ${tokenOtroCliente}`)
    .expect(404);

  const cancelado = await request(app)
    .delete(`/api/alquileres/${creado.body.id}`)
    .set('Authorization', `Bearer ${tokenCliente}`)
    .expect(200);
  assert.equal(cancelado.body.estado, 'CANCELADO');
  assert.equal((await prisma.equipo.findUnique({ where: { id: equipoDisponible } })).stock, 2);

  await request(app)
    .delete(`/api/alquileres/${creado.body.id}`)
    .set('Authorization', `Bearer ${tokenCliente}`)
    .expect(409);
  assert.equal((await prisma.equipo.findUnique({ where: { id: equipoDisponible } })).stock, 2);

  const segundo = await request(app)
    .post('/api/alquileres')
    .set('Authorization', `Bearer ${tokenCliente}`)
    .send({ ...fechas, items: [{ equipoId: equipoDisponible, cantidad: 1 }] })
    .expect(201);
  alquilerIds.push(segundo.body.id);

  await request(app)
    .patch(`/api/alquileres/${segundo.body.id}/estado`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ estado: 'ACTIVO' })
    .expect(200);
  await request(app)
    .patch(`/api/alquileres/${segundo.body.id}/estado`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ estado: 'FINALIZADO' })
    .expect(200);
  assert.equal((await prisma.equipo.findUnique({ where: { id: equipoDisponible } })).stock, 2);
});

test('un administrador puede actualizar y eliminar una cuenta sin historial', async () => {
  await request(app)
    .patch(`/api/usuarios/${admin.id}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ rol: 'CLIENTE' })
    .expect(409);

  const usuario = await request(app)
    .post('/api/usuarios')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({
      nombre: 'Usuario temporal',
      email: `temporal-${Date.now()}@example.test`,
      password
    })
    .expect(201);
  usuarioTemporalIds.push(usuario.body.id);

  await request(app)
    .patch(`/api/usuarios/${usuario.body.id}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ nombre: 'Usuario temporal actualizado' })
    .expect(200)
    .expect(({ body }) => assert.equal(body.nombre, 'Usuario temporal actualizado'));

  await request(app)
    .delete(`/api/usuarios/${usuario.body.id}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(204);
});
