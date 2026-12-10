import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma.js';
import { conflict, notFound } from '../utils/errors.js';

const usuarioPublicoSelect = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  createdAt: true
};

export async function listarUsuarios() {
  return prisma.usuario.findMany({
    orderBy: { createdAt: 'desc' },
    select: usuarioPublicoSelect
  });
}

export async function obtenerUsuario(id) {
  return prisma.usuario.findUnique({
    where: { id },
    select: usuarioPublicoSelect
  });
}

export async function crearUsuario({ nombre, email, password, rol = 'CLIENTE' }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.usuario.create({
    data: {
      nombre: nombre.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      rol
    },
    select: usuarioPublicoSelect
  });
}

export async function actualizarUsuario(id, cambios, actorId) {
  const data = { ...cambios };
  if (data.nombre !== undefined) data.nombre = data.nombre.trim();
  if (data.email !== undefined) data.email = data.email.trim().toLowerCase();
  return prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({ where: { id }, select: { id: true, rol: true } });
    if (!usuario) throw notFound('Usuario no encontrado');
    if (data.rol !== undefined && id === actorId && data.rol !== usuario.rol) {
      throw conflict('No puedes cambiar tu propio rol');
    }
    if (usuario.rol === 'ADMIN' && data.rol === 'CLIENTE' &&
        await tx.usuario.count({ where: { rol: 'ADMIN' } }) <= 1) {
      throw conflict('Debe permanecer al menos un administrador');
    }
    return tx.usuario.update({
      where: { id },
      data,
      select: usuarioPublicoSelect
    });
  });
}

export async function eliminarUsuario(id, actorId) {
  return prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        rol: true,
        _count: { select: { alquileres: true } }
      }
    });
    if (!usuario) throw notFound('Usuario no encontrado');
    if (id === actorId) throw conflict('No puedes eliminar tu propia cuenta');
    if (usuario._count.alquileres > 0) {
      throw conflict('No se puede eliminar un usuario con alquileres asociados');
    }
    if (usuario.rol === 'ADMIN' && await tx.usuario.count({ where: { rol: 'ADMIN' } }) <= 1) {
      throw conflict('Debe permanecer al menos un administrador');
    }
    await tx.usuario.delete({ where: { id } });
  });
}
