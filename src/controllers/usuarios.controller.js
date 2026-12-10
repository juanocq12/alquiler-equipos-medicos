import * as usuariosService from '../services/usuarios.service.js';
import { notFound } from '../utils/errors.js';

export async function listar(req, res) {
  const usuarios = await usuariosService.listarUsuarios();
  return res.json(usuarios);
}

export async function obtener(req, res) {
  const usuario = await usuariosService.obtenerUsuario(Number(req.params.id));
  if (!usuario) throw notFound('Usuario no encontrado');
  return res.json(usuario);
}

export async function crear(req, res) {
  const usuario = await usuariosService.crearUsuario(req.body);
  return res.status(201).json(usuario);
}

export async function actualizar(req, res) {
  const usuario = await usuariosService.actualizarUsuario(
    Number(req.params.id),
    req.body,
    req.user.userId
  );
  return res.json(usuario);
}

export async function eliminar(req, res) {
  await usuariosService.eliminarUsuario(Number(req.params.id), req.user.userId);
  return res.status(204).end();
}
