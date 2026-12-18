// Configuração guardada em JSON no volume de dados.
// Tudo o que se muda no painel de admin fica aqui.
import fs from 'node:fs/promises';
import path from 'node:path';

const DIR = process.env.DADOS_DIR || path.resolve('dados');
const FICHEIRO = path.join(DIR, 'config.json');

export const PADRAO = {
  geral: { nome: 'Daniel' },
  aparencia: { fundo: 'aurora', cor: '#7c9cff', velocidade: 1, desfoque: 14, protecao: true },
  tempo: { local: 'Lisboa', lat: 38.7167, lon: -9.1333 },
  sala: {
    modo: 'http',                 // 'http' (o servidor pergunta ao ESP32) ou 'mqtt' (o ESP32 envia)
    ip: '192.168.0.80', porta: 80, caminho: '/dados',
    mqtt_url: 'mqtt://mosquitto:1883', topico: 'casa/sala/sensor',
    humidade_seca: 40, humidade_alta: 65
  },
  servidor: {
    nome: 'ubuntusv2026',
    interface: '',
    mostrar_sem_stack: false,     // mostrar containers soltos (sem stack) na lista                // vazio = soma todas as placas de rede físicas; ou ex.: 'enp3s0'
    discos: [{ nome: 'Sistema', caminho: '/' }]
  },
  gaming: { ativo: false, nome: 'PC de jogos', ip: '', porta: 8085 },
  // De quanto em quanto tempo cada fonte é atualizada
  historico: { dias: 7 },       // quantos dias de histórico guardar
  intervalos: { servidor_s: 2, stacks_s: 15, gaming_s: 2, sala_s: 30, tempo_min: 15, agenda_min: 10, envio_s: 2 },
  calendario: { calendarios: [] },          // [{ nome, url }]
  cameras: {
    go2rtc_interno: 'http://go2rtc:1984',   // como o backend chega ao go2rtc
    go2rtc_publico: '',                     // como o telemóvel chega ao go2rtc (ex.: http://192.168.1.50:1984)
    lista: []                               // [{ nome, rtsp }]
  },
  paginas: [
    { nome: 'Casa', widgets: [
      { tipo: 'relogio', tamanho: '2x2' },
      { tipo: 'tempo', tamanho: '1x1' },
      { tipo: 'sala', tamanho: '1x1' },
      { tipo: 'proximos', tamanho: '2x1' }
    ] },
    { nome: 'Servidor', widgets: [
      { tipo: 'servidor', tamanho: '2x1' },
      { tipo: 'rede', tamanho: '1x1' },
      { tipo: 'discos', tamanho: '1x1' },
      { tipo: 'stacks', tamanho: '2x1' },
      { tipo: 'servidor_info', tamanho: '1x1' }
    ] },
    { nome: 'Gaming', widgets: [
      { tipo: 'pc_aneis', tamanho: '2x1' },
      { tipo: 'pc_carga', tamanho: '1x1' },
      { tipo: 'pc_temperaturas', tamanho: '1x1' },
      { tipo: 'pc_vram', tamanho: '1x1' },
      { tipo: 'pc_consumo', tamanho: '1x1' }
    ] },
    { nome: 'Câmaras', widgets: [
      { tipo: 'camara', tamanho: '2x1', opcao: 0 },
      { tipo: 'camara', tamanho: '2x1', opcao: 1 },
      { tipo: 'camara', tamanho: '2x1', opcao: 2 },
      { tipo: 'camara', tamanho: '2x1', opcao: 3 }
    ] },
    { nome: 'Agenda', widgets: [
      { tipo: 'agenda_hoje', tamanho: '2x2' },
      { tipo: 'agenda_amanha', tamanho: '2x2' }
    ] }
  ]
};

// Junta o que está guardado com os valores padrão (para campos novos não ficarem vazios)
function juntar(base, extra) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return extra ?? base;
  const out = { ...base };
  for (const k of Object.keys(extra || {})) {
    out[k] = (k in base) ? juntar(base[k], extra[k]) : extra[k];
  }
  return out;
}

let config = structuredClone(PADRAO);

export async function carregar() {
  try {
    const txt = await fs.readFile(FICHEIRO, 'utf8');
    config = juntar(PADRAO, JSON.parse(txt));
    console.log(`[config] carregada de ${FICHEIRO}`);
  } catch {
    console.log('[config] sem ficheiro, a usar a configuração padrão');
    await guardar(config);
  }
  return config;
}

export function obter() {
  return config;
}

export async function guardar(nova) {
  config = juntar(PADRAO, nova);
  await fs.mkdir(DIR, { recursive: true });
  const tmp = FICHEIRO + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(config, null, 2));
  await fs.rename(tmp, FICHEIRO);
  return config;
}

// O que pode ir para o telemóvel: sem links RTSP (têm passwords) nem links de calendário (privados)
export function publica() {
  const c = config;
  return {
    geral: c.geral,
    aparencia: c.aparencia,
    sala: { humidade_seca: c.sala.humidade_seca, humidade_alta: c.sala.humidade_alta },
    tempo: { local: c.tempo.local },
    servidor: { nome: c.servidor.nome },
    gaming: { nome: c.gaming.nome, ativo: c.gaming.ativo },
    cameras: {
      go2rtc_publico: c.cameras.go2rtc_publico,
      lista: c.cameras.lista.map((cam) => ({ nome: cam.nome, id: idCamera(cam.nome) }))
    },
    paginas: c.paginas
  };
}

export function idCamera(nome) {
  return String(nome || 'camara')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'camara';
}
