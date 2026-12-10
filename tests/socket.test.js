import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { io as conectarSocket } from 'socket.io-client';
import { configurarSockets } from '../src/realtime/socket.js';

const server = createServer();
const ioServer = configurarSockets(server);
let baseUrl;
let cliente;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  cliente?.disconnect();
  await new Promise((resolve) => ioServer.close(resolve));
});

test('Socket.IO valida el JWT y el servidor asigna la sala del usuario', async () => {
  const token = jwt.sign({ userId: 7, role: 'CLIENTE' }, process.env.JWT_SECRET);
  cliente = conectarSocket(baseUrl, {
    auth: { token, room: 'usuario:99' },
    transports: ['websocket'],
    reconnection: false
  });
  await new Promise((resolve, reject) => {
    cliente.once('connect', resolve);
    cliente.once('connect_error', reject);
  });

  const socketServidor = ioServer.sockets.sockets.get(cliente.id);
  assert.equal(socketServidor.rooms.has('usuario:7'), true);
  assert.equal(socketServidor.rooms.has('usuario:99'), false);
  assert.equal(socketServidor.rooms.has('rol:ADMIN'), false);
});

test('Socket.IO rechaza un token inválido', async () => {
  const socketInvalido = conectarSocket(baseUrl, {
    auth: { token: 'no-es-un-jwt' },
    transports: ['websocket'],
    reconnection: false
  });
  const error = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('El socket no fue rechazado')), 3000);
    socketInvalido.once('connect_error', (err) => {
      clearTimeout(timer);
      resolve(err);
    });
    socketInvalido.once('connect', () => {
      clearTimeout(timer);
      reject(new Error('El socket aceptó un token inválido'));
    });
  });
  assert.match(error.message, /Token inválido/);
  socketInvalido.disconnect();
});
