import * as alquileresService from '../services/alquileres.service.js';
import { notificarAlquilerCreado, notificarAlquilerActualizado } from '../realtime/socket.js';
import * as notificaciones from '../services/notificaciones.client.js';

export async function listar(req, res) {
  const alquileres = await alquileresService.listarAlquileres({
    userId: req.user.userId,
    esAdmin: req.user.role === 'ADMIN'
  });
  return res.json(alquileres);
}

export async function obtener(req, res) {
  const alquiler = await alquileresService.obtenerAlquiler(Number(req.params.id), {
    userId: req.user.userId,
    esAdmin: req.user.role === 'ADMIN'
  });
  return res.json(alquiler);
}

export async function crear(req, res) {
  const alquiler = await alquileresService.crearAlquiler({
    ...req.body,
    usuarioId: req.user.userId
  });
  notificarAlquilerCreado(alquiler);
  void notificaciones.notificarAlquilerCreado(alquiler);
  return res.status(201).json(alquiler);
}

export async function actualizarEstado(req, res) {
  const alquiler = await alquileresService.actualizarEstadoAlquiler(
    Number(req.params.id),
    req.body.estado
  );
  notificarAlquilerActualizado(alquiler);
  return res.json(alquiler);
}

export async function cancelar(req, res) {
  const alquiler = await alquileresService.cancelarAlquiler(Number(req.params.id), {
    userId: req.user.userId,
    esAdmin: req.user.role === 'ADMIN'
  });
  notificarAlquilerActualizado(alquiler);
  return res.json(alquiler);
}
