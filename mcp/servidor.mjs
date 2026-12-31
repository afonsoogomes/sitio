// Servidor MCP (stdio) da Maquete do sítio. Sem dependências.
// As consultas leem os cadastros e os cálculos do maquete.html direto no Node;
// o Chrome só é usado para tirar prints.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PAGINA = fileURLToPath(new URL('../maquete.html', import.meta.url));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function chrome(pedido, extras) {
  const perfil = await mkdtemp(join(tmpdir(), 'sitio-mcp-'));
  const url = `${pathToFileURL(PAGINA)}#pedido=${encodeURIComponent(JSON.stringify(pedido))}`;
  try {
    return await new Promise((ok, falhou) => execFile(CHROME, [
      '--headless=new', `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars',
      '--enable-unsafe-swiftshader', '--virtual-time-budget=10000', ...extras, url
    ], { timeout: 90000, maxBuffer: 32 * 1024 * 1024 }, (erro, saida) => erro ? falhou(erro) : ok(saida)));
  } finally {
    await rm(perfil, { recursive: true, force: true, maxRetries: 3 });
  }
}

// roda no Node os cadastros (JSON) e os trechos de cálculo marcados com //#consulta na página
async function carregar() {
  const html = await readFile(PAGINA, 'utf8');
  const cadastros = id => html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`))[1];
  const codigo = [...html.matchAll(/^\/\/#consulta\n([\s\S]*?)^\/\/#\/consulta$/gm)].map(t => t[1]).join('\n');
  return vm.runInNewContext(`${codigo}\n({ CONSULTAS, acharPonto })`,
    { document: { getElementById: id => ({ textContent: cadastros(id) }) } });
}

async function consultar(nome, args) {
  const { CONSULTAS } = await carregar();
  return [{ type: 'text', text: JSON.stringify(CONSULTAS[nome].fazer(args), null, 1) }];
}

async function tirarPrint(args) {
  const pasta = await mkdtemp(join(tmpdir(), 'sitio-print-'));
  const arquivo = join(pasta, 'print.png');
  const tamanho = `--window-size=${args.camera ? '1280,720' : '1100,1000'}`;
  const { acharPonto } = await carregar();
  for (const id of [args.ponto, args.camera]) if (id) acharPonto(id); // id errado vira erro antes de abrir o Chrome
  await chrome({ print: true, args }, [tamanho, `--screenshot=${arquivo}`]);
  const data = (await readFile(arquivo)).toString('base64');
  return [{ type: 'image', data, mimeType: 'image/png' }, { type: 'text', text: `Print salvo em ${arquivo}` }];
}

const texto = description => ({ type: 'string', description });
const PRINT = [
  { name: 'tirar_print', description: 'Imagem da maquete: planta, 3D ou passeio, com um ponto destacado, a visão de uma câmera ou a cobertura.',
    inputSchema: { type: 'object', properties: {
      modo: { type: 'string', enum: ['planta', '3d', 'passeio'] }, ponto: texto('destaca o ponto e seus conduítes'),
      camera: texto('mostra o que a câmera vê, ex.: CAM5'), lente: { type: 'string', enum: ['fixa', 'gira'] },
      cobertura: { type: 'boolean', description: 'pinta o terreno (use com modo planta)' },
      campo_de_visao: { type: 'boolean' }, x: { type: 'number' }, z: { type: 'number' },
      giro: { type: 'number', description: 'passeio: direção em radianos (0 = fundos, 1.57 = oeste)' },
      olhar: { type: 'number', description: 'passeio: para cima (+) ou para baixo (-), em radianos' } } } }
];
// nomes e descrições das consultas vêm da própria página, as mesmas do WebMCP
const ferramentas = async () => [...Object.entries((await carregar()).CONSULTAS)
  .map(([name, { description, inputSchema }]) => ({ name, description, inputSchema })), ...PRINT];

const enviar = msg => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');

createInterface({ input: process.stdin }).on('line', async linha => {
  let m;
  try { m = JSON.parse(linha); } catch { return; }
  if (m.id === undefined) return; // notificação
  const responder = result => enviar({ id: m.id, result });
  if (m.method === 'initialize') return responder({
    protocolVersion: m.params?.protocolVersion || '2025-06-18',
    capabilities: { tools: {} }, serverInfo: { name: 'maquete-do-sitio', version: '1.0.0' }
  });
  if (m.method === 'ping') return responder({});
  if (m.method === 'tools/list') return responder({ tools: await ferramentas() });
  if (m.method === 'tools/call') {
    const { name, arguments: args = {} } = m.params || {};
    try {
      if (!(await ferramentas()).some(f => f.name === name)) throw new Error(`Ferramenta desconhecida: ${name}`);
      responder({ content: name === 'tirar_print' ? await tirarPrint(args) : await consultar(name, args) });
    } catch (e) {
      responder({ content: [{ type: 'text', text: e.message }], isError: true });
    }
    return;
  }
  enviar({ id: m.id, error: { code: -32601, message: 'Método não suportado' } });
});
