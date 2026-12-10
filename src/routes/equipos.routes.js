import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as ctrl from '../controllers/equipos.controller.js';
import { validar } from '../middlewares/validar.js';
import { recibirImagenEquipo } from '../middlewares/imagen.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { sanitizarTexto } from '../utils/sanitize.js';
import { asyncHandler } from '../utils/async-handler.js';

const router = Router();

router.get('/', requireAuth, [
  query('disponibles').optional().isBoolean().toBoolean()
], validar, ctrl.listar);

router.get('/:id/precio-usd', [param('id').isInt({ min: 1 })], validar, asyncHandler(ctrl.precioUsd));
router.get('/:id', [param('id').isInt({ min: 1 })], validar, asyncHandler(ctrl.obtener));

router.post('/:id/imagen', requireAuth, requireRole('ADMIN'), [
  param('id').isInt({ min: 1 })
], validar, recibirImagenEquipo, asyncHandler(ctrl.subirImagen));

router.post('/', requireAuth, requireRole('ADMIN'), [
  body('nombre').isString().customSanitizer(sanitizarTexto).notEmpty(),
  body('descripcion').optional({ nullable: true }).isString().customSanitizer(sanitizarTexto),
  body('precioDia').isInt({ min: 0 }),
  body('stock').optional().isInt({ min: 0 })
], validar, asyncHandler(ctrl.crear));

const validacionesActualizar = [
  param('id').isInt({ min: 1 }),
  body().custom((cambios) => {
    const permitidos = ['nombre', 'descripcion', 'precioDia', 'stock'];
    const campos = Object.keys(cambios ?? {});
    return campos.length > 0 && campos.every((campo) => permitidos.includes(campo));
  }),
  body('nombre').optional().isString().customSanitizer(sanitizarTexto).notEmpty(),
  body('descripcion').optional({ nullable: true }).isString().customSanitizer(sanitizarTexto),
  body('precioDia').optional().isInt({ min: 0 }),
  body('stock').optional().isInt({ min: 0 })
];

router.patch('/:id', requireAuth, requireRole('ADMIN'), validacionesActualizar, validar, asyncHandler(ctrl.actualizar));
router.put('/:id', requireAuth, requireRole('ADMIN'), validacionesActualizar, validar, asyncHandler(ctrl.actualizar));

router.delete('/:id', requireAuth, requireRole('ADMIN'), [
  param('id').isInt({ min: 1 })
], validar, asyncHandler(ctrl.eliminar));

export default router;
