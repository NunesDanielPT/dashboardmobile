// Coluna Sonos (incluindo as IKEA Symfonisk) pela API local da coluna (porta 1400).
// Mostra o que está a tocar (Spotify Connect, rádio, etc.) e permite controlar a reprodução e o volume.
// Não precisa de conta nem de internet: fala diretamente com a coluna pela rede de casa.
import { Sonos } from 'sonos';

let coluna = null;
let ipAtual = '';

function obterColuna(config) {
  const ip = config.sonos.ip;
  if (!ip) throw new Error('Falta o IP da coluna no painel de admin');
  if (ip !== ipAtual) {
    coluna = new Sonos(ip);
    ipAtual = ip;
  }
  return coluna;
}

export async function recolher(config) {
  const c = obterColuna(config);
  const [faixa, estado, volume, mudo] = await Promise.all([
    c.currentTrack().catch(() => null),
    c.getCurrentState(),
    c.getVolume(),
    c.getMuted().catch(() => false)
  ]);
  // A capa pode vir com caminho relativo à coluna
  let capa = faixa?.albumArtURL || faixa?.albumArtURI || null;
  if (capa && capa.startsWith('/')) capa = `http://${config.sonos.ip}:1400${capa}`;
  return {
    online: true,
    estado, // playing | paused | stopped | transitioning
    a_tocar: estado === 'playing' || estado === 'transitioning',
    titulo: faixa?.title || null,
    artista: faixa?.artist || null,
    album: faixa?.album || null,
    capa,
    posicao: faixa?.position ?? null,
    duracao: faixa?.duration ?? null,
    volume,
    mudo
  };
}

export async function acao(config, nome, valor) {
  const c = obterColuna(config);
  switch (nome) {
    case 'play': return c.play();
    case 'pausa': return c.pause();
    case 'alternar': return (await c.getCurrentState()) === 'playing' ? c.pause() : c.play();
    case 'seguinte': return c.next();
    case 'anterior': return c.previous();
    case 'volume': return c.setVolume(Math.max(0, Math.min(100, Math.round(Number(valor) || 0))));
    case 'mais': return c.setVolume(Math.min(100, (await c.getVolume()) + 5));
    case 'menos': return c.setVolume(Math.max(0, (await c.getVolume()) - 5));
    case 'mudo': return c.setMuted(!(await c.getMuted()));
    default: throw new Error('Ação desconhecida');
  }
}
