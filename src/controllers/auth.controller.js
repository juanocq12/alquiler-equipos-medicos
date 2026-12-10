import * as authService from '../services/auth.service.js';

export async function register(req, res) {
  const resultado = await authService.registerUser(req.body);
  return res.status(201).json(resultado);
}

export async function login(req, res) {
  const resultado = await authService.loginUser(req.body);
  return res.json(resultado);
}

export async function me(req, res) {
  const usuario = await authService.obtenerUsuarioAutenticado(req.user.userId);
  return res.json(usuario);
}
