// Configuração guardada em JSON no volume de dados.
// Tudo o que se muda no painel de admin fica aqui.
import fs from 'node:fs/promises';
import path from 'node:path';

const DIR = process.env.DADOS_DIR || path.resolve('dados');
const FICHEIRO = path.join(DIR, 'config.json');

export const PADRAO = {
  geral: { nome: 'Daniel' },
  aparencia: { tema: 'mosaico', fonte: 'Sora', estilo: 'solido', fundo: 'solido', base: '#0a0a10', paleta: [], cor: '#2563eb', velocidade: 1, espaco: 8, cantos: 16, opacidade: 100, desfoque: 0, protecao: true },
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
  gaming: {
    ativo: false, nome: 'PC de jogos', ip: '', porta: 8085,
    mac: '',                      // para o botão "Ligar o PC" (Wake-on-LAN)
    broadcast: '192.168.0.255'    // endereço de broadcast da rede de casa
  },
  // Apagar o ecrã do telemóvel quando o PC de jogos desliga
  descanso: { ativo: false, minutos: 1 },
  // modo apresentação (widget Play): páginas em loop com transições suaves
  apresentacao: { segundos: 15, transicao: 'desvanecer', auto_min: 0, barra: true },
  // Coluna Sonos / IKEA Symfonisk
  sonos: { ativo: false, nome: 'Música', ip: '' },
  // De onde vem a música do widget: 'auto' (Spotify se estiver ligado, senão a Sonos), 'spotify' ou 'sonos'
  musica: { fonte: 'auto' },
  // App do Spotify (developer.spotify.com). O redirect tem de ser igual ao registado na app.
  spotify: { client_id: '', redirect_uri: 'http://127.0.0.1:8090/callback' },
  // De quanto em quanto tempo cada fonte é atualizada
  historico: { dias: 7 },       // quantos dias de histórico guardar
  intervalos: { servidor_s: 2, stacks_s: 15, gaming_s: 2, sala_s: 30, tempo_min: 15, agenda_min: 10, envio_s: 2, sonos_s: 2, spotify_s: 4 },
  calendario: { calendarios: [] },          // [{ nome, url }]
  cameras: {
    go2rtc_interno: 'http://go2rtc:1984',   // como o backend chega ao go2rtc
    go2rtc_publico: '',                     // como o telemóvel chega ao go2rtc (ex.: http://192.168.0.221:8292)
    lista: []                               // [{ nome, rtsp }]
  },
  // Temas guardados pelo utilizador: aparência + cor e tamanhos de cada bloco
  temas_meus: [],
  // Grelha do mosaico: colunas × linhas de cada página
  // previa_auto: a pré-visualização do admin usa o tamanho que o telemóvel envia sozinho
  layout: { colunas: 4, linhas: 2, previa_auto: true, previa_l: 780, previa_a: 360 },
  // Cada widget: tipo, posição (x, y) e tamanho (w, h) em células; cor e título opcionais
  paginas: [
    { nome: 'Casa', widgets: [
      { tipo: 'relogio', x: 0, y: 0, w: 2, h: 2 },
      { tipo: 'tempo', x: 2, y: 0, w: 1, h: 1 },
      { tipo: 'sala', x: 3, y: 0, w: 1, h: 1 },
      { tipo: 'proximos', x: 2, y: 1, w: 2, h: 1 }
    ] },
    { nome: 'Servidor', widgets: [
      { tipo: 'servidor', x: 0, y: 0, w: 2, h: 1 },
      { tipo: 'rede', x: 2, y: 0, w: 1, h: 1 },
      { tipo: 'discos', x: 3, y: 0, w: 1, h: 1 },
      { tipo: 'stacks', x: 0, y: 1, w: 2, h: 1 },
      { tipo: 'servidor_info', x: 2, y: 1, w: 1, h: 1 },
      { tipo: 'historico', x: 3, y: 1, w: 1, h: 1, opcao: 'srv_cpu', horas: 24 }
    ] },
    { nome: 'Gaming', widgets: [
      { tipo: 'pc_aneis', x: 0, y: 0, w: 2, h: 1 },
      { tipo: 'pc_carga', x: 2, y: 0, w: 1, h: 1 },
      { tipo: 'pc_temperaturas', x: 3, y: 0, w: 1, h: 1 },
      { tipo: 'pc_vram', x: 0, y: 1, w: 1, h: 1 },
      { tipo: 'pc_consumo', x: 1, y: 1, w: 1, h: 1 },
      { tipo: 'pc_ligar', x: 2, y: 1, w: 1, h: 1 },
      { tipo: 'historico', x: 3, y: 1, w: 1, h: 1, opcao: 'gpu_temp', horas: 6 }
    ] },
    { nome: 'Música', widgets: [
      { tipo: 'musica', x: 0, y: 0, w: 2, h: 2 },
      { tipo: 'sala', x: 2, y: 0, w: 1, h: 1 },
      { tipo: 'tempo', x: 3, y: 0, w: 1, h: 1 },
      { tipo: 'historico', x: 2, y: 1, w: 2, h: 1, opcao: 'sala_t', horas: 24 }
    ] },
    { nome: 'Câmaras', widgets: [
      { tipo: 'camara', x: 0, y: 0, w: 2, h: 1, opcao: 0 },
      { tipo: 'camara', x: 2, y: 0, w: 2, h: 1, opcao: 1 },
      { tipo: 'camara', x: 0, y: 1, w: 2, h: 1, opcao: 2 },
      { tipo: 'camara', x: 2, y: 1, w: 2, h: 1, opcao: 3 }
    ] },
    { nome: 'Agenda', widgets: [
      { tipo: 'agenda_hoje', x: 0, y: 0, w: 2, h: 2 },
      { tipo: 'agenda_amanha', x: 2, y: 0, w: 2, h: 2 }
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
    layout: c.layout,
    sala: { humidade_seca: c.sala.humidade_seca, humidade_alta: c.sala.humidade_alta },
    tempo: { local: c.tempo.local, lat: c.tempo.lat, lon: c.tempo.lon },
    servidor: { nome: c.servidor.nome },
    gaming: { nome: c.gaming.nome, ativo: c.gaming.ativo, pode_ligar: !!c.gaming.mac },
    descanso: c.descanso,
    apresentacao: c.apresentacao,
    sonos: { nome: c.sonos.nome, ativo: c.sonos.ativo },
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
