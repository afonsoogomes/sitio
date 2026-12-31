// Servidor MCP (stdio) da Maquete do sítio. Sem dependências: usa o Chrome já instalado
// para abrir o maquete.html local, responder às consultas e tirar prints.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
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

// confere a resposta que a página deixou no DOM
function ler(dom) {
  const achado = dom.match(/<pre id="resposta" hidden="">([\s\S]*?)<\/pre>/);
  if (!achado) throw new Error('A maquete não respondeu (sem internet para carregar o Three.js?).');
  const texto = achado[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const r = JSON.parse(texto);
  if (r.erro) throw new Error(r.erro);
  return r.ok;
}

async function consultar(consulta, args) {
  return [{ type: 'text', text: JSON.stringify(ler(await chrome({ consulta, args }, ['--dump-dom'])), null, 1) }];
}

async function tirarPrint(args) {
  const pasta = await mkdtemp(join(tmpdir(), 'sitio-print-'));
  const arquivo = join(pasta, 'print.png');
  const tamanho = `--window-size=${args.camera ? '1280,720' : '1100,1000'}`;
  // uma passada para conferir o pedido (id errado vira erro), outra para a imagem
  ler(await chrome({ print: true, args }, [tamanho, '--dump-dom']));
  await chrome({ print: true, args }, [tamanho, `--screenshot=${arquivo}`]);
  const data = (await readFile(arquivo)).toString('base64');
  return [{ type: 'image', data, mimeType: 'image/png' }, { type: 'text', text: `Print salvo em ${arquivo}` }];
}

const texto = description => ({ type: 'string', description });
const FERRAMENTAS = [
  { name: 'resumo', description: 'Visão geral do sítio: cômodos e quantos pontos há de cada tipo.',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'listar_pontos', description: 'Lista tomadas, interruptores, lâmpadas, câmeras, torneiras etc., filtrando por tipo e/ou cômodo.',
    inputSchema: { type: 'object', properties: { tipo: texto('ex.: tomada, interruptor, lampada, camera'), comodo: texto('parte do nome do cômodo') } } },
  { name: 'detalhar_ponto', description: 'Cômodo, altura, observação, conduítes e fios de um ponto.',
    inputSchema: { type: 'object', properties: { id: texto('ex.: T6, I5, CAM1') }, required: ['id'] } },
  { name: 'cameras', description: 'Câmeras, alcances DORI (estimativas) e cobertura do terreno.',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'tirar_print', description: 'Imagem da maquete: planta, 3D ou passeio, com um ponto destacado, a visão de uma câmera ou a cobertura.',
    inputSchema: { type: 'object', properties: {
      modo: { type: 'string', enum: ['planta', '3d', 'passeio'] }, ponto: texto('destaca o ponto e seus conduítes'),
      camera: texto('mostra o que a câmera vê, ex.: CAM5'), lente: { type: 'string', enum: ['fixa', 'gira'] },
      cobertura: { type: 'boolean', description: 'pinta o terreno (use com modo planta)' },
      campo_de_visao: { type: 'boolean' }, x: { type: 'number' }, z: { type: 'number' },
      giro: { type: 'number', description: 'passeio: direção em radianos (0 = fundos, 1.57 = oeste)' },
      olhar: { type: 'number', description: 'passeio: para cima (+) ou para baixo (-), em radianos' } } } }
];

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
  if (m.method === 'tools/list') return responder({ tools: FERRAMENTAS });
  if (m.method === 'tools/call') {
    const { name, arguments: args = {} } = m.params || {};
    try {
      if (!FERRAMENTAS.some(f => f.name === name)) throw new Error(`Ferramenta desconhecida: ${name}`);
      responder({ content: name === 'tirar_print' ? await tirarPrint(args) : await consultar(name, args) });
    } catch (e) {
      responder({ content: [{ type: 'text', text: e.message }], isError: true });
    }
    return;
  }
  enviar({ id: m.id, error: { code: -32601, message: 'Método não suportado' } });
});
