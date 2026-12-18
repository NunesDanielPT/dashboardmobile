// Sensor de temperatura e humidade da sala (ESP32).
// Dois modos, escolhidos no painel de admin:
//   http -> o servidor vai buscar http://IP_DO_ESP32/dados de X em X segundos (mais simples)
//   mqtt -> o ESP32 publica no Mosquitto e o servidor fica à escuta
// Formato aceite: {"temperatura": 21.4, "humidade": 58}  (também aceita t/h ou temperature/humidity)
import mqtt from 'mqtt';

let cliente = null;
let ligadoA = '';
const estado = { t: null, h: null, historico: [], quando: null };

function registar(d) {
  const t = Number(d.temperatura ?? d.t ?? d.temperature);
  const h = Number(d.humidade ?? d.h ?? d.humidity);
  if (!Number.isFinite(t) && !Number.isFinite(h)) throw new Error('Resposta sem temperatura nem humidade');
  if (Number.isFinite(t)) {
    estado.t = t;
    estado.historico.push(t);
    if (estado.historico.length > 60) estado.historico.shift();
  }
  if (Number.isFinite(h)) estado.h = h;
  estado.quando = Date.now();
}

// Repõe a última leitura guardada (depois de um reinício)
export function restaurar(s) {
  if (!s) return;
  estado.t = s.t; estado.h = s.h; estado.quando = s.quando;
  estado.historico = Array.isArray(s.historico) ? s.historico.slice(-60) : [];
}

export async function lerHttp(config) {
  const { ip, porta, caminho } = config.sala;
  if (!ip) throw new Error('Falta o IP do ESP32 no painel de admin');
  const url = `http://${ip}:${porta || 80}${caminho || '/dados'}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`ESP32 respondeu ${r.status} em ${url}`);
  registar(await r.json());
  return { ...estado, historico: [...estado.historico] };
}

export function ligarMqtt(config, aoMudar, aoErro) {
  const { modo, mqtt_url, topico } = config.sala;
  const chave = modo === 'mqtt' ? `${mqtt_url}|${topico}` : '';
  if (chave === ligadoA) return;
  if (cliente) { cliente.end(true); cliente = null; }
  ligadoA = chave;
  if (!chave || !mqtt_url || !topico) return;

  cliente = mqtt.connect(mqtt_url, { reconnectPeriod: 5000, connectTimeout: 5000 });
  cliente.on('connect', () => {
    console.log(`[sala] ligado a ${mqtt_url}, à escuta em "${topico}"`);
    cliente.subscribe(topico);
    aoMudar({ ...estado, historico: [...estado.historico] }, 'Ligado ao MQTT, à espera de leituras');
  });
  cliente.on('error', (e) => aoErro(`MQTT: ${e.message}`));
  cliente.on('message', (_t, msg) => {
    try {
      registar(JSON.parse(msg.toString()));
      aoMudar({ ...estado, historico: [...estado.historico] }, 'A receber leituras por MQTT');
    } catch (e) {
      aoErro(`Mensagem MQTT inválida: ${e.message}`);
    }
  });
}
