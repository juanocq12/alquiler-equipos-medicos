import * as equiposService from '../services/equipos.service.js';
import { convertirCopAUsd, obtenerTasaUsd } from '../services/cambio.service.js';
import { notFound } from '../utils/errors.js';

export async function listar(req, res) {
  const equipos = await equiposService.listarEquipos({
    disponibles: req.query.disponibles === true
  });
  return res.json(equipos);
}

export async function obtener(req, res) {
  const equipo = await equiposService.obtenerEquipo(Number(req.params.id));
  if (!equipo) throw notFound('Equipo no encontrado');
  return res.json(equipo);
}

export async function precioUsd(req, res) {
  const equipo = await equiposService.obtenerEquipo(Number(req.params.id));
  if (!equipo) throw notFound('Equipo no encontrado');
  const cambio = await obtenerTasaUsd();
  return res.json({
    equipoId: equipo.id,
    nombre: equipo.nombre,
    precioDiaCOP: equipo.precioDia,
    precioDiaUSD: cambio ? convertirCopAUsd(equipo.precioDia, cambio.tasa) : null,
    tasaCOPporUSD: cambio?.tasa ?? null,
    tasaActualizadaEn: cambio?.actualizadaEn ?? null,
    tasaObsoleta: cambio?.obsoleta ?? false
  });
}

export async function crear(req, res) {
  const equipo = await equiposService.crearEquipo(req.body);
  return res.status(201).json(equipo);
}

export async function subirImagen(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'Debe adjuntar una imagen en el campo imagen' });
  }
  const equipo = await equiposService.guardarImagenEquipo(Number(req.params.id), req.file);
  return res.json(equipo);
}

export async function actualizar(req, res) {
  const equipo = await equiposService.actualizarEquipo(Number(req.params.id), req.body);
  return res.json(equipo);
}

export async function eliminar(req, res) {
  await equiposService.eliminarEquipo(Number(req.params.id));
  return res.status(204).end();
}
