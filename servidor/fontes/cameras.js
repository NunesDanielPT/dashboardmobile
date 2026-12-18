// Câmaras: o go2rtc converte o RTSP das câmaras (ex.: Dahua) para algo que o browser do telemóvel mostra.
// O backend regista cada câmara no go2rtc através da API dele.
import { idCamera } from '../config.js';

export async function sincronizar(config) {
  const { go2rtc_interno, lista } = config.cameras;
  if (!lista.length) return 'Sem câmaras configuradas';
  for (const cam of lista) {
    if (!cam.rtsp) continue;
    const url = `${go2rtc_interno}/api/streams?name=${encodeURIComponent(idCamera(cam.nome))}&src=${encodeURIComponent(cam.rtsp)}`;
    const r = await fetch(url, { method: 'PUT', signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`go2rtc respondeu ${r.status} para "${cam.nome}"`);
  }
  return `${lista.length} câmara(s) registada(s) no go2rtc`;
}
