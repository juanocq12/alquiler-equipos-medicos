import { Router } from 'express';
import { body } from 'express-validator';
import * as authController from '../controllers/auth.controller.js';
import { validar } from '../middlewares/validar.js';
import { requireAuth } from '../middlewares/auth.js';
import { sanitizarTexto } from '../utils/sanitize.js';
import { asyncHandler } from '../utils/async-handler.js';

const router = Router();

router.post('/register', [
  body('nombre').isString().customSanitizer(sanitizarTexto).notEmpty(),
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 8 })
], validar, asyncHandler(authController.register));

router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().notEmpty()
], validar, asyncHandler(authController.login));

router.get('/me', requireAuth, asyncHandler(authController.me));

export default router;
