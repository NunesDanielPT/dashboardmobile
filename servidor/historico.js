// Histórico guardado em disco (/dados/historico.json).
// - Cada métrica guarda uma média por minuto, durante X dias (configurável no admin).
// - Também guarda as últimas leituras (sala, tempo, agenda, stacks) para aparecerem logo
//   depois de um reinício ou de uma atualização da stack.
// É gravado de minuto a minuto e quando o container é parado.
import fs from 'node:fs/promises';
import path from 'node:path';

const DIR = process.env.DADOS_DIR || path.resolve('dados');
const FICHEIRO = path.join(DIR, 'historico.json');

export const METRICAS = {
  sala_t: { nome: 'Sala: temperatura', unidade: '°', casas: 1 },
  sala_h: { nome: 'Sala: humidade', unidade: '%', casas: 0 },
  srv_cpu: { nome: 'Servidor: CPU', unidade: '%', casas: 0 },
  srv_ram: { nome: 'Servidor: RAM', unidade: '%', casas: 0 },
  srv_temp: { nome: 'Servidor: temperatura', unidade: '°', casas: 0 },
  srv_watts: { nome: 'Servidor: consumo', unidade: ' W', casas: 0 },
  rede_desce: { nome: 'Rede: download', unidade: ' Mb/s', casas: 1 },
  rede_sobe: { nome: 'Rede: upload', unidade: ' Mb/s', casas: 1 },
  gpu_carga: { nome: 'PC de jogos: carga da GPU', unidade: '%', casas: 0 },
  gpu_temp: { nome: 'PC de jogos: temperatura da GPU', unidade: '°', casas: 0 },
  pc_cpu_temp: { nome: 'PC de jogos: temperatura do CPU', unidade: '°', casas: 0 },
  exterior_t: { nome: 'Exterior: temperatura (tempo)', unidade: '°', casas: 0 }
};

let dados = { series: {}, ultimo: {} };
const acumulado = {}; // métrica -> { minuto, soma, n }
let diasGuardar = 7;
let alterado = false;

const minutoAtual = () => Math.floor(Date.now() / 60000);

function fecharMinuto(m) {
  const a = acumulado[m];
  if (!a || !a.n) return;
  const serie = (dados.series[m] ||= []);
  const valor = Math.round((a.soma / a.n) * 100) / 100;
  if (serie.length && serie.at(-1)[0] === a.minuto) serie[serie.length - 1][1] = valor;
  else serie.push([a.minuto, valor]);
  const limite = minutoAtual() - diasGuardar * 1440;
  while (serie.length && serie[0][0] < limite) serie.shift();
  alterado = true;
}

export function registar(m, v) {
  if (v == null || !Number.isFinite(v)) return;
  const min = minutoAtual();
  const a = acumulado[m];
  if (a && a.minuto !== min) fecharMinuto(m);
  if (!a || a.minuto !== min) acumulado[m] = { minuto: min, soma: 0, n: 0 };
  acumulado[m].soma += v;
  acumulado[m].n += 1;
}

// Pontos [timestampMs, valor] das últimas X horas (inclui o minuto em curso)
export function serie(m, horas = 24) {
  const desde = minutoAtual() - horas * 60;
  const pontos = (dados.series[m] || []).filter(([t]) => t >= desde).map(([t, v]) => [t * 60000, v]);
  const a = acumulado[m];
  if (a?.n && (!pontos.length || pontos.at(-1)[0] !== a.minuto * 60000)) pontos.push([a.minuto * 60000, a.soma / a.n]);
  return pontos;
}

export function lembrar(chave, valor) {
  if (valor == null) return;
  dados.ultimo[chave] = valor;
  alterado = true;
}
export function ultimo(chave) {
  return dados.ultimo[chave] ?? null;
}

export function definirDias(d) {
  diasGuardar = Math.max(1, Math.min(90, Number(d) || 7));
}

export async function carregar() {
  try {
    dados = JSON.parse(await fs.readFile(FICHEIRO, 'utf8'));
    dados.series ||= {};
    dados.ultimo ||= {};
    const n = Object.values(dados.series).reduce((s, x) => s + x.length, 0);
    console.log(`[histórico] carregado: ${n} pontos`);
  } catch {
    console.log('[histórico] sem ficheiro, a começar do zero');
  }
}

export async function guardar() {
  for (const m of Object.keys(acumulado)) fecharMinuto(m);
  if (!alterado) return;
  await fs.mkdir(DIR, { recursive: true });
  const tmp = FICHEIRO + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(dados));
  await fs.rename(tmp, FICHEIRO);
  alterado = false;
}
