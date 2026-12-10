import { Router } from 'express';
import { body, param } from 'express-validator';
import * as ctrl from '../controllers/usuarios.controller.js';
import { validar } from '../middlewares/validar.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { sanitizarTexto } from '../utils/sanitize.js';
import { asyncHandler } from '../utils/async-handler.js';

const router = Router();

router.get('/', requireAuth, requireRole('ADMIN'), asyncHandler(ctrl.listar));
router.get('/:id', requireAuth, requireRole('ADMIN'), [param('id').isInt({ min: 1 })], validar, asyncHandler(ctrl.obtener));

router.post('/', requireAuth, requireRole('ADMIN'), [
  body('nombre').isString().customSanitizer(sanitizarTexto).notEmpty(),
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 8 }),
  body('rol').optional().isIn(['CLIENTE', 'ADMIN'])
], validar, asyncHandler(ctrl.crear));

router.patch('/:id', requireAuth, requireRole('ADMIN'), [
  param('id').isInt({ min: 1 }),
  body().custom((cambios) => {
    const permitidos = ['nombre', 'email', 'rol'];
    const campos = Object.keys(cambios ?? {});
    return campos.length > 0 && campos.every((campo) => permitidos.includes(campo));
  }),
  body('nombre').optional().isString().customSanitizer(sanitizarTexto).notEmpty(),
  body('email').optional().isEmail().normalizeEmail(),
  body('rol').optional().isIn(['CLIENTE', 'ADMIN'])
], validar, asyncHandler(ctrl.actualizar));

router.delete('/:id', requireAuth, requireRole('ADMIN'), [
  param('id').isInt({ min: 1 })
], validar, asyncHandler(ctrl.eliminar));

export default router;
