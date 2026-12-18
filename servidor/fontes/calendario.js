// Calendários por link ICS (Google Calendar, iCloud, Outlook...).
// Os calendários descarregados ficam guardados em memória uns minutos, para a vista do mês ser rápida.
// Eventos repetidos, exceções e eventos de dia inteiro são tratados pelo node-ical.
import ical from 'node-ical';

const FUSO = process.env.TZ || 'Europe/Lisbon';
const hora = (d) => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
const dia = (d) => d.toLocaleDateString('sv-SE', { timeZone: FUSO }); // AAAA-MM-DD

let cache = { chave: '', quando: 0, dados: [], erros: [] };

async function obterDados(config, forcar) {
  const lista = config.calendario.calendarios.filter((c) => c.url);
  const chave = lista.map((c) => c.url).join('|');
  if (!forcar && cache.chave === chave && Date.now() - cache.quando < 10 * 60000) return cache;
  const dados = [];
  const erros = [];
  for (const cal of lista) {
    try {
      const d = await ical.async.fromURL(cal.url.replace(/^webcal:/, 'https:'));
      dados.push({ nome: cal.nome || '', eventos: Object.values(d).filter((e) => e.type === 'VEVENT' && e.start) });
    } catch (e) {
      erros.push(`${cal.nome || 'calendário'}: ${e.message}`);
    }
  }
  cache = { chave, quando: Date.now(), dados, erros };
  return cache;
}

// Todos os eventos (incluindo repetições) entre duas datas
function expandir(dados, inicio, fim) {
  const out = [];
  for (const cal of dados) {
    for (const ev of cal.eventos) {
      for (const o of ical.expandRecurringEvent(ev, { from: inicio, to: fim })) {
        out.push({
          titulo: String(o.summary?.val ?? o.summary ?? '(sem título)'),
          calendario: cal.nome,
          dia: o.isFullDay ? o.start.toISOString().slice(0, 10) : dia(o.start),
          hora: o.isFullDay ? 'Dia' : hora(o.start),
          fimHora: o.isFullDay || !o.end ? null : hora(o.end),
          diaTodo: !!o.isFullDay,
          local: ev.location ? String(ev.location?.val ?? ev.location) : null,
          ts: +o.start,
          tsFim: o.end ? +o.end : +o.start
        });
      }
    }
  }
  return out.sort((a, b) => a.ts - b.ts);
}

export async function recolher(config) {
  if (!config.calendario.calendarios.some((c) => c.url)) return { hoje: [], amanha: [], proximos: [] };
  const { dados, erros } = await obterDados(config, true);
  if (erros.length && !dados.length) throw new Error(erros.join(' · '));

  const agora = new Date();
  const inicio = new Date(agora); inicio.setHours(0, 0, 0, 0);
  const fim = new Date(inicio); fim.setDate(fim.getDate() + 14);
  const hojeStr = dia(agora);
  const amanha = new Date(agora); amanha.setDate(amanha.getDate() + 1);
  const amanhaStr = dia(amanha);

  const eventos = expandir(dados, inicio, fim).filter((e) => e.diaTodo || e.tsFim >= +agora);
  return {
    hoje: eventos.filter((e) => e.dia === hojeStr),
    amanha: eventos.filter((e) => e.dia === amanhaStr),
    proximos: eventos.filter((e) => e.dia >= hojeStr).slice(0, 5)
  };
}

// Eventos de um mês inteiro (para a vista do mês no telemóvel)
export async function mes(config, ano, mesNum) {
  const { dados } = await obterDados(config, false);
  const inicio = new Date(ano, mesNum - 1, 1);
  const fim = new Date(ano, mesNum, 1);
  return expandir(dados, inicio, fim).filter((e) => e.dia >= dia(inicio) && e.dia < dia(fim));
}
