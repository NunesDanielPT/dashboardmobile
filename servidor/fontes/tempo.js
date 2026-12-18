// Previsão do tempo através do Open-Meteo (grátis, sem chave, usa vários modelos incluindo o da Europa).
// https://open-meteo.com

// Códigos WMO -> ícone usado no dashboard
function icone(codigo) {
  if (codigo === 0) return 'sol';
  if (codigo <= 2) return 'parcial';
  if (codigo <= 48) return 'nuvens';
  if (codigo <= 67 || (codigo >= 80 && codigo <= 82)) return 'chuva';
  if (codigo <= 77 || codigo === 85 || codigo === 86) return 'neve';
  return 'trovoada';
}

const DESCRICAO = {
  sol: 'Céu limpo', parcial: 'Pouco nublado', nuvens: 'Nublado',
  chuva: 'Chuva', neve: 'Neve', trovoada: 'Trovoada'
};

export async function recolher(config) {
  const { lat, lon, local } = config.tempo;
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 7,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,cloud_cover,precipitation,uv_index,is_day',
    hourly: 'temperature_2m,weather_code,precipitation_probability',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max'
  });
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Open-Meteo respondeu ${r.status}`);
  const d = await r.json();

  const agora = d.current;
  const k = icone(agora.weather_code);

  // Próximas 12 horas a partir da hora atual
  const inicio = d.hourly.time.findIndex((t) => t >= agora.time.slice(0, 13));
  const horas = [];
  for (let i = Math.max(0, inicio + 1); i < d.hourly.time.length && horas.length < 24; i++) {
    horas.push({
      hora: d.hourly.time[i].slice(11, 13),
      t: Math.round(d.hourly.temperature_2m[i]),
      k: icone(d.hourly.weather_code[i]),
      p: d.hourly.precipitation_probability[i] ?? 0
    });
  }

  const dias = d.daily.time.map((data, i) => ({
    data,
    k: icone(d.daily.weather_code[i]),
    max: Math.round(d.daily.temperature_2m_max[i]),
    min: Math.round(d.daily.temperature_2m_min[i]),
    p: d.daily.precipitation_probability_max[i] ?? 0,
    mm: d.daily.precipitation_sum[i] ?? 0,
    uv: Math.round(d.daily.uv_index_max?.[i] ?? 0),
    ventoMax: Math.round(d.daily.wind_speed_10m_max?.[i] ?? 0),
    nascer: d.daily.sunrise?.[i]?.slice(11, 16) || null,
    por: d.daily.sunset?.[i]?.slice(11, 16) || null
  }));

  return {
    local,
    atual: {
      t: Math.round(agora.temperature_2m),
      sensacao: Math.round(agora.apparent_temperature),
      humidade: agora.relative_humidity_2m,
      vento: Math.round(agora.wind_speed_10m),
      direcao: agora.wind_direction_10m ?? null,
      rajadas: agora.wind_gusts_10m != null ? Math.round(agora.wind_gusts_10m) : null,
      pressao: agora.pressure_msl != null ? Math.round(agora.pressure_msl) : null,
      nuvens: agora.cloud_cover ?? null,
      chuva: agora.precipitation ?? 0,
      uv: agora.uv_index != null ? Math.round(agora.uv_index * 10) / 10 : null,
      dia: agora.is_day !== 0,
      k,
      descricao: DESCRICAO[k]
    },
    horas,
    dias
  };
}

// Pesquisa de localidades para o painel de admin
export async function procurarLocal(texto) {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name: texto, count: 8, language: 'pt', format: 'json' });
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const d = await r.json();
  return (d.results || []).map((x) => ({
    nome: x.name,
    regiao: [x.admin2, x.admin1].filter(Boolean).join(', '),
    pais: x.country,
    lat: x.latitude,
    lon: x.longitude
  }));
}
