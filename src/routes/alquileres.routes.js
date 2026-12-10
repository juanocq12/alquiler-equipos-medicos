import { Router } from 'express';
import { body, param } from 'express-validator';
import * as ctrl from '../controllers/alquileres.controller.js';
import { validar } from '../middlewares/validar.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/async-handler.js';

const router = Router();

router.get('/', requireAuth, asyncHandler(ctrl.listar));
router.get('/:id', requireAuth, [param('id').isInt({ min: 1 })], validar, asyncHandler(ctrl.obtener));
router.delete('/:id', requireAuth, [
  param('id').isInt({ min: 1 })
], validar, asyncHandler(ctrl.cancelar));
router.patch('/:id/estado', requireAuth, requireRole('ADMIN'), [
  param('id').isInt({ min: 1 }),
  body('estado').isIn(['ACTIVO', 'FINALIZADO', 'CANCELADO'])
], validar, asyncHandler(ctrl.actualizarEstado));

router.post('/', requireAuth, [
  body('fechaInicio').isISO8601(),
  body('fechaFin').isISO8601(),
  body('items').isArray({ min: 1 }),
  body('items.*.equipoId').isInt({ min: 1 }),
  body('items.*.cantidad').isInt({ min: 1 })
], validar, asyncHandler(ctrl.crear));

export default router;
