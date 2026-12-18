// Estatísticas do servidor Ubuntu, lidas diretamente do /proc e /sys do anfitrião.
// O docker-compose monta /proc em /host/proc, /sys em /host/sys e / em /host/root (só leitura).
import fs from 'node:fs/promises';

const PROC = process.env.HOST_PROC ?? '/host/proc';
const SYS = process.env.HOST_SYS ?? '/host/sys';
const RAIZ = process.env.HOST_ROOT ?? '/host/root';

let cpuAntes = null;
let redeAntes = null;
const historicoRede = [];

const ler = (f) => fs.readFile(f, 'utf8');

async function cpu() {
  const campos = (await ler(`${PROC}/stat`)).split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
  const inativo = campos[3] + (campos[4] || 0);
  const total = campos.reduce((a, b) => a + b, 0);
  let pct = 0;
  if (cpuAntes) {
    const dt = total - cpuAntes.total;
    const di = inativo - cpuAntes.inativo;
    pct = dt > 0 ? (1 - di / dt) * 100 : 0;
  }
  cpuAntes = { total, inativo };
  return pct;
}

async function ram() {
  const m = {};
  for (const linha of (await ler(`${PROC}/meminfo`)).split('\n')) {
    const [k, v] = linha.split(':');
    if (v) m[k] = parseInt(v, 10);
  }
  const total = m.MemTotal / 1048576;
  const usada = (m.MemTotal - m.MemAvailable) / 1048576;
  return { total, usada, pct: (usada / total) * 100 };
}

async function temperatura() {
  try {
    for (const d of await fs.readdir(`${SYS}/class/hwmon`)) {
      const nome = (await ler(`${SYS}/class/hwmon/${d}/name`).catch(() => '')).trim();
      if (['coretemp', 'k10temp', 'zenpower', 'cpu_thermal'].includes(nome)) {
        return parseInt(await ler(`${SYS}/class/hwmon/${d}/temp1_input`), 10) / 1000;
      }
    }
  } catch { /* sem hwmon */ }
  try {
    return parseInt(await ler(`${SYS}/class/thermal/thermal_zone0/temp`), 10) / 1000;
  } catch {
    return null;
  }
}

// Usa o /proc/1/net/dev do anfitrião para ver a rede real (e não só a do container)
async function rede(soEsta) {
  const linhas = (await ler(`${PROC}/1/net/dev`)).split('\n').slice(2);
  let rx = 0, tx = 0;
  for (const l of linhas) {
    const [nome, resto] = l.split(':');
    if (!resto) continue;
    const n = nome.trim();
    if (soEsta ? n !== soEsta : (n === 'lo' || /^(docker|veth|br-|virbr|tun|wg|tailscale)/.test(n))) continue;
    const c = resto.trim().split(/\s+/).map(Number);
    rx += c[0];
    tx += c[8];
  }
  const agora = Date.now();
  let desce = 0, sobe = 0;
  if (redeAntes) {
    const s = (agora - redeAntes.t) / 1000;
    desce = ((rx - redeAntes.rx) * 8) / 1e6 / s;
    sobe = ((tx - redeAntes.tx) * 8) / 1e6 / s;
  }
  redeAntes = { rx, tx, t: agora };
  historicoRede.push(Math.max(0, desce));
  if (historicoRede.length > 40) historicoRede.shift();
  return { desce: Math.max(0, desce), sobe: Math.max(0, sobe), historico: [...historicoRede] };
}

async function uptime() {
  return parseFloat((await ler(`${PROC}/uptime`)).split(' ')[0]);
}

// Consumo em watts (funciona em portáteis como o MacBook, através da bateria)
async function watts() {
  try {
    for (const d of await fs.readdir(`${SYS}/class/power_supply`)) {
      const base = `${SYS}/class/power_supply/${d}`;
      const p = await ler(`${base}/power_now`).catch(() => null);
      if (p) return parseInt(p, 10) / 1e6;
      const i = await ler(`${base}/current_now`).catch(() => null);
      const v = await ler(`${base}/voltage_now`).catch(() => null);
      if (i && v) return (parseInt(i, 10) / 1e6) * (parseInt(v, 10) / 1e6);
    }
  } catch { /* sem power_supply */ }
  return null;
}

async function discos(lista) {
  const out = [];
  for (const d of lista || []) {
    try {
      const s = await fs.statfs((RAIZ + (d.caminho === '/' ? '' : d.caminho)) || '/');
      const total = s.blocks * s.bsize;
      const livre = s.bavail * s.bsize;
      out.push({ nome: d.nome, total_gb: total / 1e9, pct: ((total - livre) / total) * 100 });
    } catch {
      out.push({ nome: d.nome, erro: 'Caminho não encontrado' });
    }
  }
  return out;
}

export async function recolher(config) {
  const [c, r, t, n, u, w, d] = await Promise.all([
    cpu(), ram(), temperatura(), rede(config.servidor.interface), uptime(), watts(), discos(config.servidor.discos)
  ]);
  return { cpu: c, ram: r, temperatura: t, rede: n, uptime: u, watts: w, discos: d };
}
