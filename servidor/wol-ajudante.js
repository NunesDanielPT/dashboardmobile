// Ajudante de Wake-on-LAN. Corre na rede do próprio servidor (network_mode: host)
// para conseguir enviar o pacote mágico em broadcast para a rede de casa.
// Só sabe fazer uma coisa: POST /acordar {"mac": "...", "broadcast": "192.168.0.255"}
import http from 'node:http';
import { enviarDireto } from './fontes/wol.js';

const PORTA = Number(process.env.WOL_PORTA || 9099);
const TOKEN = process.env.WOL_TOKEN || '';

http.createServer((req, res) => {
  // verificação de saúde do Docker
  if (req.method === 'GET' && req.url === '/saude') { res.writeHead(200).end('ok'); return; }
  if (req.method !== 'POST' || req.url !== '/acordar') { res.writeHead(404).end(); return; }
  if (TOKEN && req.headers['x-token'] !== TOKEN) { res.writeHead(403).end('Token errado'); return; }
  let corpo = '';
  req.on('data', (c) => { corpo += c; if (corpo.length > 1000) req.destroy(); });
  req.on('end', async () => {
    try {
      const { mac, broadcast } = JSON.parse(corpo || '{}');
      await enviarDireto(mac, broadcast || '255.255.255.255');
      console.log(`[wol] pacote enviado para ${mac} via ${broadcast || '255.255.255.255'}`);
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}');
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ erro: e.message }));
    }
  });
}).listen(PORTA, () => console.log(`[wol] ajudante à escuta na porta ${PORTA}`));
