import 'dotenv/config';
import { createServer } from 'node:http';
import app from './app.js';
import { logger } from './utils/logger.js';
import prisma from './utils/prisma.js';
import { configurarSockets } from './realtime/socket.js';

const PORT = Number(process.env.PORT) || 4001;
const JWT_SECRET = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && (!JWT_SECRET || JWT_SECRET.length < 32)) {
  throw new Error('En producción, JWT_SECRET debe tener al menos 32 caracteres');
}

const server = createServer(app);
const io = configurarSockets(server);

server.listen(PORT, '0.0.0.0', () => {
  logger.info({ port: PORT }, 'Core de alquileres escuchando');
});

async function cerrarServidor() {
  await new Promise((resolve) => io.close(resolve));
  await prisma.$disconnect();
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    cerrarServidor().catch((error) => {
      logger.error({ err: error }, 'Error al cerrar el servidor');
      process.exitCode = 1;
    });
  });
}
