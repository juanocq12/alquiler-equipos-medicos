import { spawn } from 'node:child_process';

const child = spawn(process.execPath, ['src/server.js'], {
  cwd: process.cwd(),
  env: process.env,
  stdio: ['pipe', 'pipe', 'pipe']
});
let buffer = '';
const messages = [];
let stderr = '';
child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
child.stdout.on('data', (chunk) => {
  buffer += chunk.toString();
  const lines = buffer.split('\n');
  buffer = lines.pop();
  for (const line of lines) {
    if (line.trim()) messages.push(JSON.parse(line));
  }
});

function enviar(message) {
  child.stdin.write(`${JSON.stringify(message)}\n`);
}

function esperarRespuesta(id) {
  return new Promise((resolve, reject) => {
    const inicio = Date.now();
    const timer = setInterval(() => {
      const index = messages.findIndex((message) => message.id === id);
      if (index >= 0) {
        const [message] = messages.splice(index, 1);
        clearInterval(timer);
        resolve(message);
      } else if (Date.now() - inicio > 8000) {
        clearInterval(timer);
        reject(new Error(`Tiempo de espera agotado esperando MCP ${id}: ${stderr}`));
      }
    }, 20);
  });
}

try {
  enviar({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'smoke-test', version: '1.0' }
    }
  });
  const inicializado = await esperarRespuesta(1);
  if (inicializado.error) throw new Error(JSON.stringify(inicializado.error));
  enviar({ jsonrpc: '2.0', method: 'notifications/initialized' });
  enviar({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });

  const respuesta = await esperarRespuesta(2);
  const herramientas = respuesta.result.tools.map((tool) => tool.name).sort();
  const esperadas = ['consultar_alquileres', 'crear_equipo', 'listar_equipos'];
  if (herramientas.join(',') !== esperadas.join(',')) {
    throw new Error(`Herramientas MCP inesperadas: ${herramientas.join(',')}`);
  }
  console.log(`MCP listo: ${herramientas.join(', ')}`);
} finally {
  child.kill();
}
