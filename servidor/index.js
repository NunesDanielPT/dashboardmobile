// Backend do dashboardmobile:
//  - serve o dashboard (/) e o painel de admin (/admin)
//  - junta os dados de todas as fontes
//  - envia tudo ao telemóvel em tempo real por WebSocket (/ws)
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';

import * as config from './config.js';
import * as sistema from './fontes/sistema.js';
import * as docker from './fontes/docker.js';
import * as tempo from './fontes/tempo.js';
import * as sala from './fontes/sala.js';
import * as gaming from './fontes/gaming.js';
import * as calendario from './fontes/calendario.js';
import * as cameras from './fontes/cameras.js';
import * as historico from './historico.js';
import * as sonos from './fontes/sonos.js';
import * as wol from './fontes/wol.js';
import * as spotify from './fontes/spotify.js';

const PORTA = Number(process.env.PORTA || 3000);
const PUBLICO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'publico');

// Versão dos ficheiros do dashboard: muda sempre que o código muda (o telemóvel recarrega sozinho)
function calcularVersao(dir) {
  const h = crypto.createHash('sha1');
  const andar = (d) => {
    for (const n of fs.readdirSync(d).sort()) {
      const p = path.join(d, n);
      const st = fs.statSync(p);
      if (st.isDirectory()) andar(p); else h.update(n + st.size + fs.readFileSync(p).length + fs.readFileSync(p, 'utf8').slice(0, 2000));
    }
  };
  andar(dir);
  return h.digest('hex').slice(0, 10);
}
const VERSAO = calcularVersao(PUBLICO);
console.log(`[dashboard] versão ${VERSAO}`);

await config.carregar();
await historico.carregar();
await spotify.carregar();
historico.definirDias(config.obter().historico.dias);

// ---------- estado partilhado ----------
// As últimas leituras guardadas aparecem logo, mesmo antes de as fontes responderem
const estado = {
  servidor: null,
  stacks: historico.ultimo('stacks') || [],
  tempo: historico.ultimo('tempo'),
  sala: historico.ultimo('sala'),
  gaming: { online: false },
  sonos: { online: false },
  musica: { online: false },
  agenda: historico.ultimo('agenda') || { hoje: [], amanha: [], proximos: [] }
};
sala.restaurar(estado.sala);

function novaLeituraSala(s) {
  estado.sala = s;
  historico.registar('sala_t', s.t);
  historico.registar('sala_h', s.h);
  historico.lembrar('sala', s);
}
const ligacoes = {}; // estado de cada fonte, para o painel de admin

function marcar(fonte, ok, mensagem) {
  ligacoes[fonte] = { ok, mensagem, quando: Date.now() };
}

// Corre uma fonte de tempo a tempo e guarda o resultado.
// O intervalo é lido da configuração a cada volta, por isso muda logo que se guarda no admin.
const I = () => config.obter().intervalos;
function agendar(fonte, intervaloMs, fn) {
  let timer;
  const correr = async () => {
    clearTimeout(timer);
    try {
      await fn();
    } catch (e) {
      marcar(fonte, false, e.message);
    }
    timer = setTimeout(correr, Math.max(1000, intervaloMs()));
  };
  correr();
  return correr; // permite forçar uma atualização
}

// última leitura do Spotify (para não lhe fazer pedidos a mais)
const spUltimo = { quando: 0, dados: null, erro: null };
const atualizar = {
  servidor: agendar('servidor', () => I().servidor_s * 1000, async () => {
    const S = (estado.servidor = await sistema.recolher(config.obter()));
    historico.registar('srv_cpu', S.cpu);
    historico.registar('srv_ram', S.ram.pct);
    historico.registar('srv_temp', S.temperatura);
    historico.registar('srv_watts', S.watts);
    historico.registar('rede_desce', S.rede.desce);
    historico.registar('rede_sobe', S.rede.sobe);
    marcar('servidor', true, 'A ler /proc e /sys do anfitrião');
  }),
  stacks: agendar('stacks', () => I().stacks_s * 1000, async () => {
    const todas = await docker.recolher();
    estado.stacks = config.obter().servidor.mostrar_sem_stack ? todas : todas.filter((s) => s.nome !== '(sem stack)');
    historico.lembrar('stacks', estado.stacks);
    marcar('stacks', true, `${estado.stacks.length} stacks encontradas`);
  }),
  tempo: agendar('tempo', () => I().tempo_min * 60000, async () => {
    estado.tempo = await tempo.recolher(config.obter());
    historico.registar('exterior_t', estado.tempo.atual.t);
    historico.lembrar('tempo', estado.tempo);
    marcar('tempo', true, `Previsão de ${estado.tempo.local} atualizada`);
  }),
  gaming: agendar('gaming', () => I().gaming_s * 1000, async () => {
    const c = config.obter();
    if (!c.gaming.ativo) {
      estado.gaming = { online: false, desativado: true };
      marcar('gaming', true, 'Desativado no painel de admin');
      return;
    }
    try {
      estado.gaming = await gaming.recolher(c);
      historico.registar('gpu_carga', estado.gaming.gpu_carga);
      historico.registar('gpu_temp', estado.gaming.gpu_temp);
      historico.registar('pc_cpu_temp', estado.gaming.cpu_temp);
      marcar('gaming', true, 'A receber dados do LibreHardwareMonitor');
    } catch (e) {
      estado.gaming = { online: false };
      throw new Error(`PC desligado ou sem LibreHardwareMonitor (${e.message})`);
    }
  }),
  agenda: agendar('agenda', () => I().agenda_min * 60000, async () => {
    estado.agenda = await calendario.recolher(config.obter());
    historico.lembrar('agenda', estado.agenda);
    marcar('agenda', true, `${estado.agenda.proximos.length} eventos nos próximos dias`);
  }),
  // Música: Spotify (qualquer dispositivo) e/ou coluna Sonos
  musica: agendar('musica', () => I().sonos_s * 1000, async () => {
    const c = config.obter();
    const fonte = c.musica?.fonte || 'auto';
    const querSpotify = (fonte === 'spotify' || fonte === 'auto') && spotify.ligado();
    const querSonos = (fonte === 'sonos' || fonte === 'auto') && c.sonos.ativo && !!c.sonos.ip;
    const erros = [];
    let sp = null, so = null;
    if (querSpotify) {
      // o Spotify não gosta de muitos pedidos: no máximo a cada 4 s a tocar e 8 s em pausa
      const cada = Math.max(3, I().spotify_s || 4) * 1000 * (spUltimo.dados?.a_tocar === false ? 2 : 1);
      if (Date.now() - spUltimo.quando >= cada) {
        spUltimo.quando = Date.now();
        try { spUltimo.dados = await spotify.recolher(c); spUltimo.erro = null; } catch (e) { spUltimo.erro = e.message; }
      }
      sp = spUltimo.dados;
      if (spUltimo.erro) erros.push(`Spotify: ${spUltimo.erro}`);
    }
    if (querSonos && !sp?.a_tocar) { try { so = { ...(await sonos.recolher(c)), fonte: 'sonos' }; } catch (e) { erros.push(`Sonos: ${e.message}`); } }
    const res = sp?.a_tocar ? sp : so?.a_tocar ? so : sp || so;
    if (!res) {
      estado.musica = { online: false, desativado: !querSpotify && !querSonos };
      if (erros.length) throw new Error(erros.join(' · '));
      marcar('musica', true, 'Nenhuma fonte de música configurada');
      return;
    }
    estado.musica = res;
    if (so) estado.sonos = so;
    marcar('musica', true, `${res.fonte === 'spotify' ? 'Spotify' : 'Sonos'}: ${res.titulo || 'parado'}${res.dispositivo ? ' em ' + res.dispositivo : ''}${erros.length ? ' (' + erros.join(' · ') + ')' : ''}`);
  }),
  // Estado do botão "Ligar o PC": MAC configurado e ajudante a responder
  wol: agendar('wol', () => 60000, async () => {
    const c = config.obter();
    if (!c.gaming.mac) { marcar('wol', false, 'Falta o endereço MAC em Admin → PC de jogos'); return; }
    const ultimo = historico.ultimo('wol_ultimo');
    const quando = ultimo ? ` · último pedido ${new Date(ultimo).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}` : '';
    try {
      await wol.verificarAjudante();
      marcar('wol', true, `Pronto a ligar ${c.gaming.mac}${quando}`);
    } catch (e) {
      throw new Error(`O ajudante (dashboardmobile-wol) não responde: ${e.message}${quando}`);
    }
  }),
  cameras: agendar('cameras', () => 10 * 60000, async () => {
    marcar('cameras', true, await cameras.sincronizar(config.obter()));
  })
};

// Sensor da sala: em modo http vai buscar ao ESP32; em modo mqtt fica à escuta
atualizar.sala = agendar('sala', () => I().sala_s * 1000, async () => {
  if (config.obter().sala.modo !== 'http') return;
  novaLeituraSala(await sala.lerHttp(config.obter()));
  marcar('sala', true, `A ler o ESP32 em ${config.obter().sala.ip}`);
});
function ligarSala() {
  sala.ligarMqtt(
    config.obter(),
    (s, msg) => { if (s.quando) novaLeituraSala(s); marcar('sala', true, msg); },
    (msg) => marcar('sala', false, msg)
  );
}
ligarSala();

// ---------- web ----------
const app = express();
app.use(express.json({ limit: '1mb' }));

// Proteção do painel de admin com password (variável ADMIN_PASSWORD)
function autenticar(req, res, next) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return next();
  const [, b64 = ''] = (req.headers.authorization || '').split(' ');
  const [, pass] = Buffer.from(b64, 'base64').toString().split(/:(.*)/s);
  if (pass === pw) return next();
  res.set('WWW-Authenticate', 'Basic realm="Dashboard - admin", charset="UTF-8"').status(401).send('Precisas da password do admin.');
}
app.use('/admin', autenticar);
app.use('/api/admin', autenticar);

app.get('/api/estado', (_req, res) => res.json(estado));

app.get('/api/admin/config', (_req, res) => res.json(config.obter()));

app.put('/api/admin/config', async (req, res) => {
  try {
    await config.guardar(req.body);
    historico.definirDias(config.obter().historico.dias);
    // Atualiza já as fontes que dependem da configuração
    atualizar.tempo(); atualizar.agenda(); atualizar.cameras(); atualizar.gaming(); atualizar.servidor(); atualizar.sala(); atualizar.musica(); atualizar.wol();
    ligarSala();
    enviarConfig();
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ ok: false, erro: e.message });
  }
});

// Histórico de uma métrica: /api/historico?m=sala_t&horas=24
app.get('/api/historico/metricas', (_req, res) => res.json(historico.METRICAS));
app.get('/api/historico', (req, res) => {
  const m = String(req.query.m || '');
  if (!historico.METRICAS[m]) return res.status(404).json({ erro: 'Métrica desconhecida' });
  const horas = Math.max(1, Math.min(24 * 90, Number(req.query.horas) || 24));
  res.json({ metrica: m, ...historico.METRICAS[m], pontos: historico.serie(m, horas) });
});

// ---------- ações vindas do telemóvel ----------
// Ligar o PC de jogos (só liga, nunca desliga). Limitado a um pedido a cada 15 s.
let ultimoWol = 0;
app.post('/api/acoes/ligar-pc', async (_req, res) => {
  if (Date.now() - ultimoWol < 15000) return res.json({ ok: true, mensagem: 'Já foi pedido há pouco' });
  ultimoWol = Date.now();
  try {
    const msg = await wol.ligar(config.obter());
    historico.lembrar('wol_ultimo', Date.now());
    marcar('wol', true, `${msg} · agora mesmo`);
    res.json({ ok: true, mensagem: msg });
  } catch (e) {
    marcar('wol', false, e.message);
    res.status(400).json({ ok: false, erro: e.message });
  }
});

// Capa do álbum servida pelo próprio dashboard: assim o telemóvel pode ler as cores
// da imagem e escolher a cor do texto. Só serve a capa que está a tocar agora.
let capaGuardada = { url: null, tipo: '', dados: null };
app.get('/api/musica/capa', async (_req, res) => {
  const url = estado.musica?.capa || estado.sonos?.capa;
  if (!url || !/^https?:\/\//.test(url)) return res.sendStatus(404);
  try {
    if (capaGuardada.url !== url) {
      const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) return res.sendStatus(502);
      const dados = Buffer.from(await r.arrayBuffer());
      if (dados.length > 5e6) return res.sendStatus(413);
      capaGuardada = { url, tipo: r.headers.get('content-type') || 'image/jpeg', dados };
    }
    res.set('Content-Type', capaGuardada.tipo).set('Cache-Control', 'no-store').send(capaGuardada.dados);
  } catch {
    res.sendStatus(502);
  }
});

// Controlo da música: play, pausa, alternar, seguinte, anterior, volume, mais, menos
app.post(['/api/musica/:acao', '/api/sonos/:acao'], async (req, res) => {
  try {
    const c = config.obter();
    const acao = req.params.acao, M = estado.musica || {};
    const temColuna = c.sonos.ativo && !!c.sonos.ip;
    if (M.fonte === 'spotify' && !(M.restrito && temColuna)) {
      try {
        await spotify.acao(c, acao, req.body?.valor, M);
      } catch (e) {
        // a música está num dispositivo que o Spotify não deixa controlar (a coluna): controla a coluna pela rede
        if (!e.restrito) throw e;
        if (!temColuna) throw new Error('A música está num dispositivo que o Spotify não deixa controlar (por exemplo a coluna Symfonisk). Em Admin → Música, ativa a coluna e mete o IP dela: o dashboard passa a controlá-la diretamente.');
        await sonos.acao(c, acao, req.body?.valor);
      }
    } else {
      await sonos.acao(c, acao, req.body?.valor);
    }
    // mostra logo o resultado esperado (o Spotify demora uns instantes a atualizar o estado dele)
    const novo = { ...M };
    if (acao === 'alternar') novo.a_tocar = !M.a_tocar;
    if (acao === 'play') novo.a_tocar = true;
    if (acao === 'pausa') novo.a_tocar = false;
    if (acao === 'volume') novo.volume = Math.round(Number(req.body?.valor) || 0);
    if (acao === 'mais') novo.volume = Math.min(100, (M.volume ?? 50) + 5);
    if (acao === 'menos') novo.volume = Math.max(0, (M.volume ?? 50) - 5);
    estado.musica = novo;
    if (M.fonte === 'spotify') spUltimo.dados = { ...novo };
    for (const ws of wss.clients) enviar(ws, { tipo: 'estado', estado });
    res.json({ ok: true });
    // e confirma com o Spotify/coluna pouco depois (música nova, etc.)
    setTimeout(() => { spUltimo.quando = 0; atualizar.musica().then(() => { for (const ws of wss.clients) enviar(ws, { tipo: 'estado', estado }); }).catch(() => {}); }, 1500);
    return;
  } catch (e) {
    res.status(400).json({ ok: false, erro: e.message });
  }
});

// Calendário de um mês: /api/agenda?ano=2026&mes=12
app.get('/api/agenda', async (req, res) => {
  const agora = new Date();
  const ano = Number(req.query.ano) || agora.getFullYear();
  const mes = Math.max(1, Math.min(12, Number(req.query.mes) || agora.getMonth() + 1));
  try {
    res.json({ ano, mes, eventos: await calendario.mes(config.obter(), ano, mes) });
  } catch (e) {
    res.status(502).json({ ano, mes, eventos: [], erro: e.message });
  }
});

// ---------- Spotify (ligar a conta) ----------
app.get('/api/admin/spotify', (_req, res) => res.json({ ligado: spotify.ligado(), conta: spotify.conta() }));
app.post('/api/admin/spotify/link', async (_req, res) => {
  try { res.json({ url: await spotify.linkAutorizacao(config.obter()) }); }
  catch (e) { res.status(400).json({ erro: e.message }); }
});
app.post('/api/admin/spotify/concluir', async (req, res) => {
  try { const conta = await spotify.concluir(config.obter(), req.body?.colado); atualizar.musica(); res.json({ ok: true, conta }); }
  catch (e) { res.status(400).json({ erro: e.message }); }
});
app.post('/api/admin/spotify/desligar', async (_req, res) => { await spotify.desligar(); atualizar.musica(); res.json({ ok: true }); });
// Se o browser voltar diretamente ao dashboard (redirect para este servidor), conclui sozinho
app.get('/callback', async (req, res) => {
  try { await spotify.concluir(config.obter(), req.originalUrl.includes('code=') ? `http://x${req.originalUrl}` : ''); res.redirect('/admin/#musica'); }
  catch (e) { res.status(400).send('Erro ao ligar o Spotify: ' + e.message); }
});

app.get('/api/admin/ecra', (_req, res) => res.json(ultimoEcra ? { ...ultimoEcra, atual: ultimoEcra.versao === VERSAO, versaoServidor: VERSAO } : null));

app.get('/api/admin/ligacoes', (_req, res) => res.json(ligacoes));

app.get('/api/admin/procurar-local', async (req, res) => {
  try {
    res.json(await tempo.procurarLocal(String(req.query.q || '')));
  } catch (e) {
    res.status(502).json({ erro: e.message });
  }
});

// Bibliotecas do globo (servidas localmente, sem depender de CDNs)
const NM = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules');
app.use('/lib/d3', express.static(path.join(NM, 'd3', 'dist'), { maxAge: '7d' }));
app.use('/lib/topojson', express.static(path.join(NM, 'topojson-client', 'dist'), { maxAge: '7d' }));
app.use('/lib/mundo', express.static(path.join(NM, 'world-atlas'), { maxAge: '7d' }));

// Sem cache "às cegas": o browser confirma sempre se o ficheiro mudou (rápido, com ETag)
app.use(express.static(PUBLICO, {
  extensions: ['html'],
  setHeaders: (res) => res.set('Cache-Control', 'no-cache')
}));

const servidor = http.createServer(app);

// ---------- tempo real ----------
const wss = new WebSocketServer({ server: servidor, path: '/ws' });

function enviar(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}
function enviarConfig() {
  for (const ws of wss.clients) enviar(ws, { tipo: 'config', config: config.publica() });
}
// O telemóvel diz o tamanho do ecrã (para a pré-visualização do admin ficar igual)
let ultimoEcra = null;
wss.on('connection', (ws, req) => {
  ws.on('message', (dados) => {
    try {
      const m = JSON.parse(dados);
      if (m.tipo === 'ecra' && m.largura > 100 && m.altura > 100) {
        ultimoEcra = {
          largura: Math.round(Math.max(m.largura, m.altura)), // guardado sempre deitado
          altura: Math.round(Math.min(m.largura, m.altura)),
          densidade: Number(m.densidade) || 1,
          versao: String(m.versao || ''),
          navegador: String(m.navegador || '').slice(0, 300),
          app: !!m.app, ip: req.socket.remoteAddress?.replace('::ffff:', ''), quando: Date.now()
        };
      }
    } catch { /* mensagem inválida */ }
  });
  enviar(ws, { tipo: 'versao', versao: VERSAO });
  enviar(ws, { tipo: 'config', config: config.publica() });
  enviar(ws, { tipo: 'estado', estado });
});
(function difundir() {
  for (const ws of wss.clients) enviar(ws, { tipo: 'estado', estado });
  setTimeout(difundir, Math.max(1000, I().envio_s * 1000));
})();

// ---------- gravar o histórico ----------
setInterval(() => historico.guardar().catch((e) => console.error('[histórico]', e.message)), 60000);
async function sair(sinal) {
  console.log(`[dashboard] ${sinal} recebido, a guardar o histórico…`);
  try { await historico.guardar(); } catch (e) { console.error('[histórico]', e.message); }
  process.exit(0);
}
process.on('SIGTERM', () => sair('SIGTERM'));
process.on('SIGINT', () => sair('SIGINT'));

servidor.listen(PORTA, () => {
  console.log(`[dashboard] a correr na porta ${PORTA}`);
  console.log(`[dashboard] admin em /admin ${process.env.ADMIN_PASSWORD ? '(com password)' : '(SEM password — define ADMIN_PASSWORD)'}`);
});
