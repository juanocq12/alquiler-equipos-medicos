import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import prisma from '../utils/prisma.js';
import { notFound, unsupportedMediaType } from '../utils/errors.js';
import { extensionImagen } from '../utils/imagen.js';
import { logger } from '../utils/logger.js';

const directorioImagenes = path.resolve(process.env.UPLOADS_DIR || 'uploads');

export async function listarEquipos({ disponibles = false } = {}) {
  const where = disponibles ? { stock: { gt: 0 } } : {};
  return prisma.equipo.findMany({ where, orderBy: { nombre: 'asc' } });
}

export async function obtenerEquipo(id) {
  return prisma.equipo.findUnique({ where: { id } });
}

export async function crearEquipo(data) {
  return prisma.equipo.create({
    data: {
      nombre: data.nombre.trim(),
      descripcion: data.descripcion,
      precioDia: Number(data.precioDia),
      stock: data.stock === undefined ? 0 : Number(data.stock)
    }
  });
}

export async function actualizarEquipo(id, data) {
  const cambios = { ...data };
  if (cambios.nombre !== undefined) cambios.nombre = cambios.nombre.trim();
  if (cambios.precioDia !== undefined) cambios.precioDia = Number(cambios.precioDia);
  if (cambios.stock !== undefined) cambios.stock = Number(cambios.stock);
  return prisma.equipo.update({ where: { id }, data: cambios });
}

export async function eliminarEquipo(id) {
  return prisma.equipo.delete({ where: { id } });
}

export async function guardarImagenEquipo(id, archivo) {
  const equipo = await prisma.equipo.findUnique({ where: { id }, select: { id: true, imagenUrl: true } });
  if (!equipo) throw notFound('Equipo no encontrado');

  const extension = extensionImagen(archivo.buffer);
  const nombre = `${randomUUID()}${extension}`;
  const ruta = path.join(directorioImagenes, nombre);
  await mkdir(directorioImagenes, { recursive: true });
  await writeFile(ruta, archivo.buffer, { flag: 'wx' });

  let actualizado;
  try {
    actualizado = await prisma.equipo.update({
      where: { id },
      data: { imagenUrl: `/uploads/${nombre}` }
    });
  } catch (error) {
    await unlink(ruta).catch((cleanupError) => {
      if (cleanupError.code !== 'ENOENT') logger.error({ err: cleanupError, path: ruta }, 'No se pudo limpiar imagen');
    });
    throw error;
  }

  if (equipo.imagenUrl?.startsWith('/uploads/')) {
    await unlink(path.join(directorioImagenes, path.basename(equipo.imagenUrl))).catch((error) => {
      if (error.code !== 'ENOENT') {
        logger.error({ err: error, equipoId: id }, 'No se pudo limpiar la imagen anterior');
      }
    });
  }
  return actualizado;
}
