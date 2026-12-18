// Calendários por link ICS (Google Calendar, iCloud, Outlook...).
// Eventos repetidos, exceções e eventos de dia inteiro são tratados pelo node-ical.
import ical from 'node-ical';

const FUSO = process.env.TZ || 'Europe/Lisbon';
const hora = (d) => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
const dia = (d) => d.toLocaleDateString('sv-SE', { timeZone: FUSO }); // AAAA-MM-DD

export async function recolher(config) {
  const lista = config.calendario.calendarios.filter((c) => c.url);
  if (!lista.length) return { hoje: [], amanha: [], proximos: [] };

  const agora = new Date();
  const inicio = new Date(agora); inicio.setHours(0, 0, 0, 0);
  const fim = new Date(inicio); fim.setDate(fim.getDate() + 14);
  const hojeStr = dia(agora);
  const amanha = new Date(agora); amanha.setDate(amanha.getDate() + 1);
  const amanhaStr = dia(amanha);

  const eventos = [];
  const erros = [];
  for (const cal of lista) {
    try {
      const dados = await ical.async.fromURL(cal.url.replace(/^webcal:/, 'https:'));
      for (const ev of Object.values(dados)) {
        if (ev.type !== 'VEVENT' || !ev.start) continue;
        for (const o of ical.expandRecurringEvent(ev, { from: inicio, to: fim })) {
          if (!o.isFullDay && o.end && o.end < agora) continue; // já acabou
          eventos.push({
            titulo: String(o.summary?.val ?? o.summary ?? '(sem título)'),
            calendario: cal.nome || '',
            dia: o.isFullDay ? o.start.toISOString().slice(0, 10) : dia(o.start),
            hora: o.isFullDay ? 'Dia' : hora(o.start),
            ts: +o.start
          });
        }
      }
    } catch (e) {
      erros.push(`${cal.nome || 'calendário'}: ${e.message}`);
    }
  }
  if (erros.length && !eventos.length) throw new Error(erros.join(' · '));

  eventos.sort((a, b) => a.ts - b.ts);
  return {
    hoje: eventos.filter((e) => e.dia === hojeStr),
    amanha: eventos.filter((e) => e.dia === amanhaStr),
    proximos: eventos.filter((e) => e.dia >= hojeStr).slice(0, 5)
  };
}
