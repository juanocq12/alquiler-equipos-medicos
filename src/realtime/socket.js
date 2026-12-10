import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { corsOptions } from '../config/cors.js';

let io;

export function configurarSockets(server) {
  io = new Server(server, { cors: corsOptions });
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || token.length === 0) {
      return next(new Error('Token requerido'));
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      if (!payload || typeof payload !== 'object' ||
          !Number.isInteger(payload.userId) ||
          !['CLIENTE', 'ADMIN'].includes(payload.role)) {
        return next(new Error('Token inválido o expirado'));
      }
      socket.data.user = { userId: payload.userId, role: payload.role };
      return next();
    } catch {
      return next(new Error('Token inválido o expirado'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, role } = socket.data.user;
    socket.join(`usuario:${userId}`);
    if (role === 'ADMIN') socket.join('rol:ADMIN');
  });

  return io;
}

export function notificarAlquilerCreado(alquiler) {
  io?.to('rol:ADMIN').emit('alquiler:creado', {
    id: alquiler.id,
    estado: alquiler.estado,
    usuarioId: alquiler.usuarioId,
    total: alquiler.total,
    createdAt: alquiler.createdAt
  });
}

export function notificarAlquilerActualizado(alquiler) {
  const evento = {
    id: alquiler.id,
    estado: alquiler.estado,
    usuarioId: alquiler.usuarioId
  };
  io?.to(`usuario:${alquiler.usuarioId}`).emit('alquiler:actualizado', evento);
  io?.to('rol:ADMIN').emit('alquiler:actualizado', evento);
}
