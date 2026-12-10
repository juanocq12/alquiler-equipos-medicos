const transicionesPermitidas = {
  PENDIENTE: ['ACTIVO', 'CANCELADO'],
  ACTIVO: ['FINALIZADO', 'CANCELADO'],
  FINALIZADO: [],
  CANCELADO: []
};

export function puedeCambiarEstadoAlquiler(actual, siguiente) {
  return transicionesPermitidas[actual]?.includes(siguiente) ?? false;
}
