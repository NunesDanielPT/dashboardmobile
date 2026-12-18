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

async function api(config, metodo, caminho, corpo) {
  if (!t.refresh_token) throw new Error('Spotify não está ligado');
  if (!t.access_token || Date.now() > t.expira) {
    await pedirToken({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: config.spotify.client_id });
  }
  const r = await fetch(API + caminho, {
    method: metodo,
    headers: { Authorization: `Bearer ${t.access_token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(8000)
  });
  if (r.status === 204) return null;
  const texto = await r.text();
  const d = texto ? JSON.parse(texto) : null;
  if (r.status === 403) throw new Error('O Spotify só deixa controlar a música com uma conta Premium');
  if (r.status === 404) throw new Error('Nenhum dispositivo do Spotify está ativo');
  if (!r.ok) throw new Error(d?.error?.message || `Spotify respondeu ${r.status}`);
  return d;
}

export async function recolher(config) {
  const p = await api(config, 'GET', '/me/player?additional_types=episode');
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
    posicao: p.progress_ms ?? null,
    duracao: item.duration_ms ?? null
  };
}

export async function acao(config, nome, valor, atual) {
  switch (nome) {
    case 'play': return api(config, 'PUT', '/me/player/play');
    case 'pausa': return api(config, 'PUT', '/me/player/pause');
    case 'alternar': return api(config, 'PUT', atual?.a_tocar ? '/me/player/pause' : '/me/player/play');
    case 'seguinte': return api(config, 'POST', '/me/player/next');
    case 'anterior': return api(config, 'POST', '/me/player/previous');
    case 'volume': return api(config, 'PUT', `/me/player/volume?volume_percent=${Math.max(0, Math.min(100, Math.round(Number(valor) || 0)))}`);
    case 'mais': return api(config, 'PUT', `/me/player/volume?volume_percent=${Math.min(100, (atual?.volume ?? 50) + 5)}`);
    case 'menos': return api(config, 'PUT', `/me/player/volume?volume_percent=${Math.max(0, (atual?.volume ?? 50) - 5)}`);
    default: throw new Error('Ação desconhecida');
  }
}
