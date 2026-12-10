import test from 'node:test';
import assert from 'node:assert/strict';
import { puedeCambiarEstadoAlquiler } from '../src/domain/estado-alquiler.js';
import { extensionImagen } from '../src/utils/imagen.js';
import { sanitizarTexto } from '../src/utils/sanitize.js';

test('el ciclo de alquiler permite activar y terminar o cancelar, pero no reabrir', () => {
  assert.equal(puedeCambiarEstadoAlquiler('PENDIENTE', 'ACTIVO'), true);
  assert.equal(puedeCambiarEstadoAlquiler('PENDIENTE', 'CANCELADO'), true);
  assert.equal(puedeCambiarEstadoAlquiler('ACTIVO', 'FINALIZADO'), true);
  assert.equal(puedeCambiarEstadoAlquiler('ACTIVO', 'CANCELADO'), true);
  assert.equal(puedeCambiarEstadoAlquiler('CANCELADO', 'ACTIVO'), false);
  assert.equal(puedeCambiarEstadoAlquiler('FINALIZADO', 'CANCELADO'), false);
});

test('la subida solo acepta firmas binarias de imágenes admitidas', () => {
  assert.equal(extensionImagen(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), '.png');
  assert.equal(extensionImagen(Buffer.from([255, 216, 255])), '.jpg');
  assert.equal(extensionImagen(Buffer.from('RIFF0000WEBP')), '.webp');
  assert.throws(() => extensionImagen(Buffer.from('<script>alert(1)</script>')), { status: 415 });
});

test('se eliminan etiquetas activas del texto guardado', () => {
  assert.equal(sanitizarTexto('<script>alert(1)</script> Concentrador'), 'Concentrador');
});
