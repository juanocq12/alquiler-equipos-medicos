import sanitizeHtml from 'sanitize-html';

export function sanitizarTexto(valor) {
  if (typeof valor !== 'string') return valor;
  return sanitizeHtml(valor, { allowedTags: [], allowedAttributes: {} }).trim();
}
