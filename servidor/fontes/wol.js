// Wake-on-LAN: envia o "pacote mágico" que liga o PC pela rede.
// O pacote tem de sair para a rede de casa em broadcast, o que um container numa rede
// Docker normal não consegue. Por isso há um pequeno ajudante (servidor/wol-ajudante.js)
// que corre na rede do próprio servidor e é ele que envia o pacote.
import dgram from 'node:dgram';

export function pacoteMagico(mac) {
  const limpo = String(mac || '').replace(/[^0-9a-f]/gi, '');
  if (limpo.length !== 12) throw new Error('Endereço MAC inválido (ex.: 04:7C:16:AB:CD:EF)');
  const bytes = Buffer.from(limpo, 'hex');
  const pacote = Buffer.alloc(6 + 16 * 6, 0xff);
  for (let i = 0; i < 16; i++) bytes.copy(pacote, 6 + i * 6);
  return pacote;
}

export function enviarDireto(mac, broadcast = '255.255.255.255', porta = 9) {
  const pacote = pacoteMagico(mac);
  return new Promise((resolve, reject) => {
    const s = dgram.createSocket('udp4');
    s.once('error', (e) => { s.close(); reject(e); });
    s.bind(() => {
      s.setBroadcast(true);
      // envia 3 vezes, para o caso de algum se perder
      let n = 0;
      const enviar = () => s.send(pacote, porta, broadcast, (e) => {
        if (e) { s.close(); return reject(e); }
        if (++n < 3) setTimeout(enviar, 100); else { s.close(); resolve(); }
      });
      enviar();
    });
  });
}

// Verifica se o ajudante está a responder (para o estado no admin)
export async function verificarAjudante() {
  const ajudante = process.env.WOL_AJUDANTE || 'http://host.docker.internal:9099';
  const r = await fetch(`${ajudante}/saude`, { signal: AbortSignal.timeout(3000) });
  if (!r.ok) throw new Error(`ajudante respondeu ${r.status}`);
}

// Pede ao ajudante (na rede do servidor) para enviar o pacote
export async function ligar(config) {
  const { mac, broadcast } = config.gaming;
  pacoteMagico(mac); // valida o MAC antes
  const ajudante = process.env.WOL_AJUDANTE || 'http://host.docker.internal:9099';
  try {
    const r = await fetch(`${ajudante}/acordar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Token': process.env.WOL_TOKEN || '' },
      body: JSON.stringify({ mac, broadcast }),
      signal: AbortSignal.timeout(4000)
    });
    if (!r.ok) throw new Error(`ajudante respondeu ${r.status}`);
    return 'Pacote enviado pelo ajudante';
  } catch (e) {
    // Sem ajudante: tenta enviar daqui (funciona se o container estiver na rede do anfitrião)
    await enviarDireto(mac, broadcast || '255.255.255.255');
    return `Pacote enviado diretamente (ajudante indisponível: ${e.message})`;
  }
}
