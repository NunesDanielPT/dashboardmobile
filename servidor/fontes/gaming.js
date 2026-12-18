// PC de jogos: lê o servidor web do LibreHardwareMonitor (http://IP:8085/data.json).

const historicoGpu = [];

// Transforma a árvore do LibreHardwareMonitor numa lista de sensores com o caminho completo
function achatar(no, caminho = [], out = []) {
  const atual = [...caminho, no.Text];
  if (no.Children?.length) {
    for (const f of no.Children) achatar(f, atual, out);
  } else if (no.Value) {
    out.push({ caminho: atual, valor: no.Value });
  }
  return out;
}

// "45,0 °C" ou "45.0 %" -> 45
const numero = (v) => parseFloat(String(v).replace(',', '.').replace(/[^\d.-]/g, ''));

export async function recolher(config) {
  const { ip, porta } = config.gaming;
  if (!ip) throw new Error('Falta o IP do PC no painel de admin');
  const r = await fetch(`http://${ip}:${porta || 8085}/data.json`, { signal: AbortSignal.timeout(1500) });
  if (!r.ok) throw new Error(`LibreHardwareMonitor respondeu ${r.status}`);
  const sensores = achatar(await r.json());

  // Hardware = 3.º elemento do caminho (Sensor > NomeDoPC > Hardware > Grupo > Sensor)
  const eGpu = (s) => /nvidia|geforce|radeon|amd rx|intel arc/i.test(s.caminho[2] || '');
  const eCpu = (s) => !eGpu(s) && /intel|amd|ryzen|core/i.test(s.caminho[2] || '') && !/memory|storage|ssd|nvme/i.test(s.caminho[2] || '');
  const achar = (filtro, grupo, nomes) => {
    for (const n of nomes) {
      const s = sensores.find((x) => filtro(x) && x.caminho.at(-2) === grupo && x.caminho.at(-1) === n);
      if (s) return numero(s.valor);
    }
    return null;
  };

  const gpuCarga = achar(eGpu, 'Load', ['GPU Core', 'D3D 3D']);
  const vramUsada = achar(eGpu, 'Data', ['GPU Memory Used']) ?? achar(eGpu, 'SmallData', ['GPU Memory Used']);
  const vramTotal = achar(eGpu, 'Data', ['GPU Memory Total']) ?? achar(eGpu, 'SmallData', ['GPU Memory Total']);
  const nomeGpu = sensores.find(eGpu)?.caminho[2] || null;

  historicoGpu.push(gpuCarga ?? 0);
  if (historicoGpu.length > 40) historicoGpu.shift();

  return {
    online: true,
    gpu_nome: nomeGpu,
    gpu_carga: gpuCarga,
    gpu_temp: achar(eGpu, 'Temperatures', ['GPU Core']),
    gpu_hotspot: achar(eGpu, 'Temperatures', ['GPU Hot Spot']),
    gpu_watts: achar(eGpu, 'Powers', ['GPU Package', 'GPU Power']),
    // O LibreHardwareMonitor dá a VRAM em MB
    vram_usada_gb: vramUsada != null ? vramUsada / 1024 : null,
    vram_total_gb: vramTotal != null ? vramTotal / 1024 : null,
    cpu_carga: achar(eCpu, 'Load', ['CPU Total']),
    cpu_temp: achar(eCpu, 'Temperatures', ['CPU Package', 'Core (Tctl/Tdie)', 'Core Average']),
    historico_gpu: [...historicoGpu]
  };
}
