import 'dotenv/config';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API_BASE_URL = (process.env.API_BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');
let tokenCache;
let tokenExpira = 0;

async function obtenerTokenAdmin() {
  if (tokenCache && tokenExpira > Date.now() + 60_000) return tokenCache;
  const { MCP_ADMIN_EMAIL, MCP_ADMIN_PASSWORD } = process.env;
  if (!MCP_ADMIN_EMAIL || !MCP_ADMIN_PASSWORD) {
    throw new Error('Configura MCP_ADMIN_EMAIL y MCP_ADMIN_PASSWORD en services/mcp/.env');
  }

  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: MCP_ADMIN_EMAIL, password: MCP_ADMIN_PASSWORD }),
    signal: AbortSignal.timeout(5000)
  });
  const data = await response.json();
  if (!response.ok || typeof data.token !== 'string') {
    throw new Error(`No se pudo autenticar el MCP en la API (HTTP ${response.status})`);
  }

  tokenCache = data.token;
  const payload = JSON.parse(Buffer.from(data.token.split('.')[1], 'base64url').toString('utf8'));
  tokenExpira = Number(payload.exp) * 1000;
  return tokenCache;
}

async function llamarApi(ruta, opciones = {}) {
  const token = await obtenerTokenAdmin();
  const response = await fetch(`${API_BASE_URL}${ruta}`, {
    ...opciones,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(opciones.body ? { 'Content-Type': 'application/json' } : {}),
      ...opciones.headers
    },
    signal: AbortSignal.timeout(5000)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`La API respondió HTTP ${response.status}: ${data.error || 'error desconocido'}`);
  }
  return data;
}

function resultado(texto, isError = false) {
  return { content: [{ type: 'text', text: texto }], ...(isError ? { isError: true } : {}) };
}

async function herramienta(accion) {
  try {
    return resultado(JSON.stringify(await accion(), null, 2));
  } catch (error) {
    return resultado(error.message, true);
  }
}

const server = new McpServer({
  name: 'alquiler-equipos-medicos',
  version: '1.0.0'
});

server.registerTool(
  'listar_equipos',
  {
    description: 'Consulta el inventario de equipos médicos disponibles para alquiler.',
    inputSchema: {
      disponibles: z.boolean().optional().describe('Si es true, devuelve solo equipos con stock disponible.')
    }
  },
  ({ disponibles }) => herramienta(() => llamarApi(
    `/api/equipos${disponibles ? '?disponibles=true' : ''}`
  ))
);

server.registerTool(
  'consultar_alquileres',
  {
    description: 'Consulta alquileres usando el permiso de administrador configurado localmente.',
    inputSchema: {
      estado: z.enum(['PENDIENTE', 'ACTIVO', 'FINALIZADO', 'CANCELADO']).optional()
        .describe('Filtra por estado del alquiler.')
    }
  },
  ({ estado }) => herramienta(async () => {
    const alquileres = await llamarApi('/api/alquileres');
    return estado ? alquileres.filter((alquiler) => alquiler.estado === estado) : alquileres;
  })
);

server.registerTool(
  'crear_equipo',
  {
    description: 'Registra un equipo médico en el inventario. Requiere credenciales de administrador.',
    inputSchema: {
      nombre: z.string().min(1).describe('Nombre del equipo médico.'),
      descripcion: z.string().optional().describe('Descripción breve del equipo.'),
      precioDia: z.number().int().nonnegative().describe('Precio de alquiler por día en pesos colombianos.'),
      stock: z.number().int().nonnegative().describe('Unidades disponibles para alquiler.')
    }
  },
  (datos) => herramienta(() => llamarApi('/api/equipos', {
    method: 'POST',
    body: JSON.stringify(datos)
  }))
);

await server.connect(new StdioServerTransport());
