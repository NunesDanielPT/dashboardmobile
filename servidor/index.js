// Backend do dashboardmobile:
//  - serve o dashboard (/) e o painel de admin (/admin)
//  - junta os dados de todas as fontes
//  - envia tudo ao telemóvel em tempo real por WebSocket (/ws)
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';

import * as config from './config.js';
import * as sistema from './fontes/sistema.js';
import * as docker from './fontes/docker.js';
import * as tempo from './fontes/tempo.js';
import * as sala from './fontes/sala.js';
import * as gaming from './fontes/gaming.js';
import * as calendario from './fontes/calendario.js';
import * as cameras from './fontes/cameras.js';

const PORTA = Number(process.env.PORTA || 3000);
const PUBLICO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'publico');

await config.carregar();

// ---------- estado partilhado ----------
const estado = {
  servidor: null, stacks: [], tempo: null, sala: null,
  gaming: { online: false }, agenda: { hoje: [], amanha: [], proximos: [] }
};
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

const atualizar = {
  servidor: agendar('servidor', () => I().servidor_s * 1000, async () => {
    estado.servidor = await sistema.recolher(config.obter());
    marcar('servidor', true, 'A ler /proc e /sys do anfitrião');
  }),
  stacks: agendar('stacks', () => I().stacks_s * 1000, async () => {
    const todas = await docker.recolher();
    estado.stacks = config.obter().servidor.mostrar_sem_stack ? todas : todas.filter((s) => s.nome !== '(sem stack)');
    marcar('stacks', true, `${estado.stacks.length} stacks encontradas`);
  }),
  tempo: agendar('tempo', () => I().tempo_min * 60000, async () => {
    estado.tempo = await tempo.recolher(config.obter());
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
      marcar('gaming', true, 'A receber dados do LibreHardwareMonitor');
    } catch (e) {
      estado.gaming = { online: false };
      throw new Error(`PC desligado ou sem LibreHardwareMonitor (${e.message})`);
    }
  }),
  agenda: agendar('agenda', () => I().agenda_min * 60000, async () => {
    estado.agenda = await calendario.recolher(config.obter());
    marcar('agenda', true, `${estado.agenda.proximos.length} eventos nos próximos dias`);
  }),
  cameras: agendar('cameras', () => 10 * 60000, async () => {
    marcar('cameras', true, await cameras.sincronizar(config.obter()));
  })
};

// Sensor da sala: em modo http vai buscar ao ESP32; em modo mqtt fica à escuta
atualizar.sala = agendar('sala', () => I().sala_s * 1000, async () => {
  if (config.obter().sala.modo !== 'http') return;
  estado.sala = await sala.lerHttp(config.obter());
  marcar('sala', true, `A ler o ESP32 em ${config.obter().sala.ip}`);
});
function ligarSala() {
  sala.ligarMqtt(
    config.obter(),
    (s, msg) => { estado.sala = s; marcar('sala', true, msg); },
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
    // Atualiza já as fontes que dependem da configuração
    atualizar.tempo(); atualizar.agenda(); atualizar.cameras(); atualizar.gaming(); atualizar.servidor(); atualizar.sala();
    ligarSala();
    enviarConfig();
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ ok: false, erro: e.message });
  }
});

app.get('/api/admin/ligacoes', (_req, res) => res.json(ligacoes));

app.get('/api/admin/procurar-local', async (req, res) => {
  try {
    res.json(await tempo.procurarLocal(String(req.query.q || '')));
  } catch (e) {
    res.status(502).json({ erro: e.message });
  }
});

app.use(express.static(PUBLICO, { extensions: ['html'] }));

const servidor = http.createServer(app);

// ---------- tempo real ----------
const wss = new WebSocketServer({ server: servidor, path: '/ws' });

function enviar(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}
function enviarConfig() {
  for (const ws of wss.clients) enviar(ws, { tipo: 'config', config: config.publica() });
}
wss.on('connection', (ws) => {
  enviar(ws, { tipo: 'config', config: config.publica() });
  enviar(ws, { tipo: 'estado', estado });
});
(function difundir() {
  for (const ws of wss.clients) enviar(ws, { tipo: 'estado', estado });
  setTimeout(difundir, Math.max(1000, I().envio_s * 1000));
})();

servidor.listen(PORTA, () => {
  console.log(`[dashboard] a correr na porta ${PORTA}`);
  console.log(`[dashboard] admin em /admin ${process.env.ADMIN_PASSWORD ? '(com password)' : '(SEM password — define ADMIN_PASSWORD)'}`);
});
