// Spotify: o que está a tocar em qualquer dispositivo (PC, telemóvel, coluna) e controlos.
// Usa a Web API do Spotify com autorização PKCE (não precisa de "client secret").
// Os tokens ficam em /dados/spotify.json, separados da configuração.
// Controlar a reprodução (tocar, pausar, mudar, volume) exige uma conta Spotify Premium.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const DIR = process.env.DADOS_DIR || path.resolve('dados');
const FICHEIRO = path.join(DIR, 'spotify.json');
const CONTAS = 'https://accounts.spotify.com';
const API = 'https://api.spotify.com/v1';
const ESCOPOS = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';

let t = { verificador: null, access_token: null, refresh_token: null, expira: 0, conta: null };

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function carregar() {
  try { t = { ...t, ...JSON.parse(await fs.readFile(FICHEIRO, 'utf8')) }; } catch { /* ainda não ligado */ }
}
async function guardar() {
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(FICHEIRO, JSON.stringify(t));
}

export const ligado = () => !!t.refresh_token;
export const conta = () => t.conta;

export async function linkAutorizacao(config) {
  const { client_id, redirect_uri } = config.spotify;
  if (!client_id) throw new Error('Falta o Client ID da app do Spotify');
  t.verificador = b64url(crypto.randomBytes(48));
  await guardar();
  const desafio = b64url(crypto.createHash('sha256').update(t.verificador).digest());
  const p = new URLSearchParams({
    client_id, response_type: 'code', redirect_uri, scope: ESCOPOS,
    code_challenge_method: 'S256', code_challenge: desafio
  });
  return `${CONTAS}/authorize?${p}`;
}

async function pedirToken(corpo) {
  const r = await fetch(`${CONTAS}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(corpo),
    signal: AbortSignal.timeout(10000)
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description || d.error || `Spotify respondeu ${r.status}`);
  t.access_token = d.access_token;
  if (d.refresh_token) t.refresh_token = d.refresh_token;
  t.expira = Date.now() + (d.expires_in - 60) * 1000;
  await guardar();
}

// Recebe o link para onde o Spotify mandou o browser (ou só o código) e troca-o por tokens
export async function concluir(config, colado) {
  let codigo = String(colado || '').trim();
  try { codigo = new URL(codigo).searchParams.get('code') || codigo; } catch { /* já é só o código */ }
  if (!codigo) throw new Error('Não encontrei o código no link colado');
  if (!t.verificador) throw new Error('Carrega primeiro em "Ligar ao Spotify"');
  await pedirToken({
    grant_type: 'authorization_code', code: codigo, redirect_uri: config.spotify.redirect_uri,
    client_id: config.spotify.client_id, code_verifier: t.verificador
  });
  t.verificador = null;
  const eu = await api(config, 'GET', '/me');
  t.conta = { nome: eu?.display_name || eu?.id, premium: eu?.product === 'premium' };
  await guardar();
  return t.conta;
}

export async function desligar() {
  t = { verificador: null, access_token: null, refresh_token: null, expira: 0, conta: null };
  await guardar();
}

// Quando o Spotify pede uma pausa (demasiados pedidos), respeita-se até esta hora
let pausaAte = 0;
let aRenovar = null;
let ultimoDispositivo = null;
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function renovar(config) {
  // só um pedido de token novo de cada vez
  aRenovar ??= pedirToken({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: config.spotify.client_id }).finally(() => { aRenovar = null; });
  return aRenovar;
}

async function api(config, metodo, caminho, corpo) {
  if (!t.refresh_token) throw new Error('Spotify não está ligado');
  const falta = pausaAte - Date.now();
  if (falta > 0) {
    // a consulta automática salta esta volta; um botão espera um bocadinho se for pouco tempo
    if (metodo === 'GET' || falta > 4000) throw new Error(`o Spotify pediu uma pausa de ${Math.ceil(falta / 1000)} s (demasiados pedidos)`);
    await esperar(falta);
  }
  if (!t.access_token || Date.now() > t.expira) await renovar(config);
  const r = await fetch(API + caminho, {
    method: metodo,
    headers: { Authorization: `Bearer ${t.access_token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(8000)
  });
  if (r.status === 204 || r.status === 202) return null;
  const texto = await r.text();
  let d = null;
  try { d = texto ? JSON.parse(texto) : null; } catch { /* resposta sem JSON */ }
  if (r.status === 401) { t.access_token = null; throw new Error('a sessão do Spotify expirou, tenta outra vez'); }
  if (r.status === 429) {
    const s = Math.min(120, Number(r.headers.get('retry-after')) || 10);
    pausaAte = Date.now() + s * 1000;
    throw new Error(`o Spotify pediu uma pausa de ${s} s (demasiados pedidos)`);
  }
  if (r.status === 403) {
    const motivo = d?.error?.reason || '';
    const erro = new Error(
      motivo === 'PREMIUM_REQUIRED' ? 'O Spotify só deixa controlar a música com uma conta Premium'
        : motivo === 'VOLUME_CONTROL_DISALLOW' ? 'este dispositivo não deixa mudar o volume pelo Spotify'
          : `o Spotify recusou (${d?.error?.message || motivo || 'sem motivo'})`);
    erro.motivo = motivo;
    // dispositivo que o Spotify não deixa controlar à distância (ex.: coluna Sonos/Symfonisk)
    erro.restrito = /restricted device/i.test(d?.error?.message || '') || motivo === 'DEVICE_RESTRICTED';
    if (erro.restrito) erro.message = 'O Spotify não deixa controlar este dispositivo à distância (restricted device)';
    erro.restricao = !erro.restrito && motivo !== 'PREMIUM_REQUIRED' && motivo !== 'VOLUME_CONTROL_DISALLOW';
    throw erro;
  }
  if (r.status === 404) { const e = new Error('Nenhum dispositivo do Spotify está ativo'); e.semDispositivo = true; throw e; }
  if (!r.ok) throw new Error(d?.error?.message || `Spotify respondeu ${r.status}`);
  return d;
}

export async function recolher(config) {
  const p = await api(config, 'GET', '/me/player?additional_types=episode');
  if (p?.device?.id) ultimoDispositivo = p.device.id;
  if (!p) return { online: true, fonte: 'spotify', a_tocar: false, titulo: null, artista: null, nada: true };
  const item = p.item || {};
  const imagens = item.album?.images || item.images || [];
  return {
    online: true,
    fonte: 'spotify',
    a_tocar: !!p.is_playing,
    titulo: item.name || null,
    artista: (item.artists || []).map((a) => a.name).join(', ') || item.show?.name || null,
    album: item.album?.name || null,
    capa: imagens[0]?.url || null,
    volume: p.device?.volume_percent ?? null,
    dispositivo: p.device?.name || null,
    dispositivoId: p.device?.id || null,
    restrito: !!p.device?.is_restricted,
    tipoDispositivo: p.device?.type || null,
    posicao: p.progress_ms ?? null,
    duracao: item.duration_ms ?? null
  };
}

// Tocar também quando o dispositivo "adormeceu" (parado há algum tempo): acorda o último usado
async function tocar(config, atual) {
  try {
    return await api(config, 'PUT', '/me/player/play');
  } catch (e) {
    if (!e.semDispositivo && !e.restricao) throw e;
    let id = atual?.dispositivoId || ultimoDispositivo;
    if (!id) {
      const lista = (await api(config, 'GET', '/me/player/devices'))?.devices || [];
      id = (lista.find((d) => d.is_active) || lista[0])?.id;
    }
    if (!id) throw new Error('Abre o Spotify no PC, no telemóvel ou na coluna e volta a tentar');
    return api(config, 'PUT', '/me/player', { device_ids: [id], play: true });
  }
}

export async function acao(config, nome, valor, atual) {
  const vol = (v) => api(config, 'PUT', `/me/player/volume?volume_percent=${Math.max(0, Math.min(100, Math.round(Number(v) || 0)))}`);
  switch (nome) {
    case 'play': return tocar(config, atual);
    case 'pausa': return api(config, 'PUT', '/me/player/pause');
    case 'alternar':
      if (!atual?.a_tocar) return tocar(config, atual);
      try { return await api(config, 'PUT', '/me/player/pause'); } catch (e) {
        // o estado que tínhamos estava atrasado (já estava em pausa): então toca
        if (e.restricao) return tocar(config, atual);
        throw e;
      }
    case 'seguinte': return api(config, 'POST', '/me/player/next');
    case 'anterior': return api(config, 'POST', '/me/player/previous');
    case 'volume': return vol(valor);
    case 'mais': return vol((atual?.volume ?? 50) + 5);
    case 'menos': return vol((atual?.volume ?? 50) - 5);
    default: throw new Error('Ação desconhecida');
  }
}
