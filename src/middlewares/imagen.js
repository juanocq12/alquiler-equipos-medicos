import multer from 'multer';
import { unsupportedMediaType } from '../utils/errors.js';

const tiposPermitidos = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const recibirImagenEquipo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!tiposPermitidos.has(file.mimetype)) {
      return callback(unsupportedMediaType('Solo se permiten imágenes JPG, PNG o WebP'));
    }
    return callback(null, true);
  }
}).single('imagen');
