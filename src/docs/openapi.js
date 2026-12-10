const respuesta = (description, schema) => ({
  description,
  ...(schema ? { content: { 'application/json': { schema } } } : {})
});

const errorSchema = {
  type: 'object',
  properties: { error: { type: 'string' } },
  required: ['error']
};

const errorResponse = (description) => respuesta(description, errorSchema);
const bearer = [{ bearerAuth: [] }];
const idParameter = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'integer', minimum: 1 }
};

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Alquiler de equipos médicos API',
    version: '0.4.0',
    description: 'API REST para catálogo, usuarios y ciclo de alquiler de equipos médicos.'
  },
  servers: [{ url: '/', description: 'Mismo origen (gateway local o desplegado)' }],
  tags: [
    { name: 'Autenticación' },
    { name: 'Equipos' },
    { name: 'Usuarios' },
    { name: 'Alquileres' },
    { name: 'Sistema' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    schemas: {
      Usuario: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          nombre: { type: 'string' },
          email: { type: 'string', format: 'email' },
          rol: { type: 'string', enum: ['CLIENTE', 'ADMIN'] },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      RespuestaAutenticacion: {
        type: 'object',
        required: ['token', 'usuario'],
        properties: {
          token: { type: 'string' },
          usuario: { $ref: '#/components/schemas/Usuario' }
        }
      },
      Equipo: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          nombre: { type: 'string' },
          descripcion: { type: 'string', nullable: true },
          precioDia: { type: 'integer', minimum: 0 },
          stock: { type: 'integer', minimum: 0 },
          imagenUrl: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      ActualizarEquipo: {
        type: 'object',
        minProperties: 1,
        additionalProperties: false,
        properties: {
          nombre: { type: 'string' },
          descripcion: { type: 'string', nullable: true },
          precioDia: { type: 'integer', minimum: 0 },
          stock: { type: 'integer', minimum: 0 }
        }
      },
      CrearAlquiler: {
        type: 'object',
        required: ['fechaInicio', 'fechaFin', 'items'],
        properties: {
          fechaInicio: { type: 'string', format: 'date-time' },
          fechaFin: { type: 'string', format: 'date-time' },
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              required: ['equipoId', 'cantidad'],
              properties: {
                equipoId: { type: 'integer', minimum: 1 },
                cantidad: { type: 'integer', minimum: 1 }
              }
            }
          }
        }
      },
      Alquiler: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          usuarioId: { type: 'integer' },
          estado: { type: 'string', enum: ['PENDIENTE', 'ACTIVO', 'FINALIZADO', 'CANCELADO'] },
          fechaInicio: { type: 'string', format: 'date-time' },
          fechaFin: { type: 'string', format: 'date-time' },
          total: { type: 'integer' },
          items: { type: 'array', items: { type: 'object' } }
        }
      },
      PrecioEquipoUSD: {
        type: 'object',
        properties: {
          equipoId: { type: 'integer' },
          nombre: { type: 'string' },
          precioDiaCOP: { type: 'integer' },
          precioDiaUSD: { type: 'number', nullable: true },
          tasaCOPporUSD: { type: 'number', nullable: true },
          tasaActualizadaEn: { type: 'string', format: 'date-time', nullable: true },
          tasaObsoleta: { type: 'boolean' }
        }
      }
    }
  },
  paths: {
    '/salud': {
      get: {
        tags: ['Sistema'],
        summary: 'Comprueba la API y su conexión con PostgreSQL',
        responses: {
          200: respuesta('API y base de datos disponibles'),
          503: respuesta('Base de datos no disponible')
        }
      }
    },
    '/api/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Registra un cliente',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'email', 'password'],
                properties: {
                  nombre: { type: 'string', example: 'Ana Pérez' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8, writeOnly: true }
                }
              }
            }
          }
        },
        responses: {
          201: respuesta('Cliente registrado', { $ref: '#/components/schemas/RespuestaAutenticacion' }),
          400: errorResponse('Datos inválidos'),
          409: errorResponse('El email ya está registrado')
        }
      }
    },
    '/api/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Inicia sesión y entrega un JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', writeOnly: true }
                }
              }
            }
          }
        },
        responses: {
          200: respuesta('JWT y usuario autenticado', { $ref: '#/components/schemas/RespuestaAutenticacion' }),
          401: errorResponse('Credenciales inválidas')
        }
      }
    },
    '/api/auth/me': {
      get: {
        tags: ['Autenticación'],
        summary: 'Consulta el usuario del JWT',
        security: bearer,
        responses: {
          200: respuesta('Usuario autenticado', { $ref: '#/components/schemas/Usuario' }),
          401: errorResponse('Token inválido o ausente')
        }
      }
    },
    '/api/equipos': {
      get: {
        tags: ['Equipos'],
        summary: 'Lista equipos',
        security: bearer,
        parameters: [{
          name: 'disponibles',
          in: 'query',
          schema: { type: 'boolean' }
        }],
        responses: {
          200: respuesta('Lista de equipos', { type: 'array', items: { $ref: '#/components/schemas/Equipo' } }),
          401: errorResponse('Token inválido o ausente')
        }
      },
      post: {
        tags: ['Equipos'],
        summary: 'Crea un equipo (ADMIN)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'precioDia'],
                properties: {
                  nombre: { type: 'string' },
                  descripcion: { type: 'string', nullable: true },
                  precioDia: { type: 'integer', minimum: 0 },
                  stock: { type: 'integer', minimum: 0 }
                }
              }
            }
          }
        },
        responses: {
          201: respuesta('Equipo creado', { $ref: '#/components/schemas/Equipo' }),
          400: errorResponse('Datos inválidos'),
          403: errorResponse('Se requiere rol ADMIN')
        }
      }
    },
    '/api/equipos/{id}': {
      parameters: [idParameter],
      get: {
        tags: ['Equipos'],
        summary: 'Consulta un equipo',
        responses: {
          200: respuesta('Equipo', { $ref: '#/components/schemas/Equipo' }),
          404: errorResponse('Equipo no encontrado')
        }
      },
      patch: {
        tags: ['Equipos'],
        summary: 'Actualiza campos enviados (ADMIN)',
        security: bearer,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ActualizarEquipo' } } }
        },
        responses: {
          200: respuesta('Equipo actualizado', { $ref: '#/components/schemas/Equipo' }),
          400: errorResponse('Datos inválidos'),
          403: errorResponse('Se requiere rol ADMIN'),
          404: errorResponse('Equipo no encontrado')
        }
      },
      put: {
        tags: ['Equipos'],
        summary: 'Actualiza campos enviados (ADMIN)',
        security: bearer,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ActualizarEquipo' } } }
        },
        responses: {
          200: respuesta('Equipo actualizado', { $ref: '#/components/schemas/Equipo' }),
          400: errorResponse('Datos inválidos'),
          403: errorResponse('Se requiere rol ADMIN'),
          404: errorResponse('Equipo no encontrado')
        }
      },
      delete: {
        tags: ['Equipos'],
        summary: 'Elimina un equipo sin alquileres asociados (ADMIN)',
        security: bearer,
        responses: {
          204: respuesta('Equipo eliminado'),
          403: errorResponse('Se requiere rol ADMIN'),
          409: errorResponse('El equipo tiene alquileres asociados')
        }
      }
    },
    '/api/equipos/{id}/precio-usd': {
      get: {
        tags: ['Equipos'],
        summary: 'Consulta el precio diario convertido a USD',
        parameters: [idParameter],
        responses: {
          200: respuesta('Precio convertido; puede incluir precioDiaUSD nulo si el proveedor no está disponible', {
            $ref: '#/components/schemas/PrecioEquipoUSD'
          }),
          404: errorResponse('Equipo no encontrado')
        }
      }
    },
    '/api/equipos/{id}/imagen': {
      post: {
        tags: ['Equipos'],
        summary: 'Carga una imagen JPG, PNG o WebP (ADMIN, máximo 2 MB)',
        security: bearer,
        parameters: [idParameter],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['imagen'],
                properties: { imagen: { type: 'string', format: 'binary' } }
              }
            }
          }
        },
        responses: {
          200: respuesta('Imagen guardada', { $ref: '#/components/schemas/Equipo' }),
          400: errorResponse('Falta el archivo imagen'),
          413: errorResponse('Archivo mayor a 2 MB'),
          415: errorResponse('Formato de imagen no admitido')
        }
      }
    },
    '/api/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Lista usuarios sin hashes de contraseña (ADMIN)',
        security: bearer,
        responses: {
          200: respuesta('Lista de usuarios', { type: 'array', items: { $ref: '#/components/schemas/Usuario' } }),
          403: errorResponse('Se requiere rol ADMIN')
        }
      },
      post: {
        tags: ['Usuarios'],
        summary: 'Crea un usuario (ADMIN)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'email', 'password'],
                properties: {
                  nombre: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8, writeOnly: true },
                  rol: { type: 'string', enum: ['CLIENTE', 'ADMIN'] }
                }
              }
            }
          }
        },
        responses: {
          201: respuesta('Usuario creado', { $ref: '#/components/schemas/Usuario' }),
          400: errorResponse('Datos inválidos'),
          403: errorResponse('Se requiere rol ADMIN'),
          409: errorResponse('El email ya está registrado')
        }
      }
    },
    '/api/usuarios/{id}': {
      parameters: [idParameter],
      get: {
        tags: ['Usuarios'],
        summary: 'Consulta un usuario sin exponer el hash (ADMIN)',
        security: bearer,
        responses: {
          200: respuesta('Usuario', { $ref: '#/components/schemas/Usuario' }),
          403: errorResponse('Se requiere rol ADMIN'),
          404: errorResponse('Usuario no encontrado')
        }
      },
      patch: {
        tags: ['Usuarios'],
        summary: 'Actualiza nombre, email o rol (ADMIN)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                minProperties: 1,
                properties: {
                  nombre: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  rol: { type: 'string', enum: ['CLIENTE', 'ADMIN'] }
                },
                additionalProperties: false
              }
            }
          }
        },
        responses: {
          200: respuesta('Usuario actualizado', { $ref: '#/components/schemas/Usuario' }),
          400: errorResponse('Datos inválidos'),
          403: errorResponse('Se requiere rol ADMIN'),
          404: errorResponse('Usuario no encontrado')
        }
      },
      delete: {
        tags: ['Usuarios'],
        summary: 'Elimina un usuario solo si no tiene historial de alquileres (ADMIN)',
        security: bearer,
        responses: {
          204: respuesta('Usuario eliminado'),
          403: errorResponse('Se requiere rol ADMIN'),
          409: errorResponse('No se puede eliminar la cuenta o su historial debe conservarse')
        }
      }
    },
    '/api/alquileres': {
      get: {
        tags: ['Alquileres'],
        summary: 'Lista alquileres propios; ADMIN lista todos',
        security: bearer,
        responses: {
          200: respuesta('Lista de alquileres', { type: 'array', items: { $ref: '#/components/schemas/Alquiler' } }),
          401: errorResponse('Token inválido o ausente')
        }
      },
      post: {
        tags: ['Alquileres'],
        summary: 'Crea una reserva y descuenta stock en una transacción',
        security: bearer,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CrearAlquiler' } } }
        },
        responses: {
          201: respuesta('Alquiler creado', { $ref: '#/components/schemas/Alquiler' }),
          400: errorResponse('Fechas o datos inválidos'),
          404: errorResponse('Usuario o equipo no encontrado'),
          409: errorResponse('Stock insuficiente')
        }
      }
    },
    '/api/alquileres/{id}': {
      get: {
        tags: ['Alquileres'],
        summary: 'Consulta un alquiler propio; ADMIN puede consultar todos',
        security: bearer,
        parameters: [idParameter],
        responses: {
          200: respuesta('Alquiler', { $ref: '#/components/schemas/Alquiler' }),
          404: errorResponse('Alquiler no encontrado')
        }
      },
      delete: {
        tags: ['Alquileres'],
        summary: 'Cancela el alquiler propio o uno como administrador; conserva el historial',
        security: bearer,
        parameters: [idParameter],
        responses: {
          200: respuesta('Alquiler cancelado', { $ref: '#/components/schemas/Alquiler' }),
          404: errorResponse('Alquiler no encontrado o no pertenece al cliente'),
          409: errorResponse('El alquiler ya está cerrado o no puede cancelarse')
        }
      }
    },
    '/api/alquileres/{id}/estado': {
      patch: {
        tags: ['Alquileres'],
        summary: 'Cambia el estado y devuelve stock al cerrar (ADMIN)',
        security: bearer,
        parameters: [idParameter],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['estado'],
                properties: { estado: { type: 'string', enum: ['ACTIVO', 'FINALIZADO', 'CANCELADO'] } }
              }
            }
          }
        },
        responses: {
          200: respuesta('Estado actualizado', { $ref: '#/components/schemas/Alquiler' }),
          403: errorResponse('Se requiere rol ADMIN'),
          404: errorResponse('Alquiler no encontrado'),
          409: errorResponse('Transición de estado inválida')
        }
      }
    }
  }
};
