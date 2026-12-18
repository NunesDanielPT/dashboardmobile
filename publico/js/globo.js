// Pop-up do relógio: globo 3D (ou mapa plano) com o dia e a noite em tempo real e o sítio onde estamos.
// As bibliotecas (d3, topojson) e o mapa do mundo são servidos pelo próprio servidor e só carregam ao abrir.
(() => {
  const $ = (id) => document.getElementById(id);
  let pronto = null;
  let mundo = null;
  let anim = 0;
  let modo = 'globo';
  let rot = [0, -20, 0];
  let arrastar = null;
  let ultimoArrasto = 0;
  let C = null;
  let E = null;
  let relogioInfo = 0;

  const CIDADES = [
    ['Nova Iorque', 'America/New_York', -74.0, 40.7],
    ['São Paulo', 'America/Sao_Paulo', -46.6, -23.5],
    ['Londres', 'Europe/London', -0.1, 51.5],
    ['Dubai', 'Asia/Dubai', 55.3, 25.2],
    ['Tóquio', 'Asia/Tokyo', 139.7, 35.7],
    ['Sydney', 'Australia/Sydney', 151.2, -33.9]
  ];

  const carregarScript = (src) => new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = erro;
    document.head.appendChild(s);
  });

  function preparar() {
    pronto ||= (async () => {
      if (!window.d3) await carregarScript('/lib/d3/d3.min.js');
      if (!window.topojson) await carregarScript('/lib/topojson/topojson-client.min.js');
      const topo = await (await fetch('/lib/mundo/countries-110m.json')).json();
      mundo = {
        terra: topojson.feature(topo, topo.objects.land),
        fronteiras: topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b)
      };
    })();
    return pronto;
  }

  // Ponto da Terra onde o sol está a pique, agora (longitude, latitude em graus)
  function posicaoSol(data) {
    const rad = Math.PI / 180;
    const n = data / 86400000 + 2440587.5 - 2451545.0; // dias desde J2000
    const L = (280.46 + 0.9856474 * n) % 360;
    const g = ((357.528 + 0.9856003 * n) % 360) * rad;
    const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
    const eps = (23.439 - 0.0000004 * n) * rad;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / rad;
    const gmst = (280.46061837 + 360.98564736629 * n) % 360;
    let lon = (ra - gmst) % 360;
    if (lon > 180) lon -= 360;
    if (lon < -180) lon += 360;
    return [lon, dec / rad];
  }

  const local = () => [Number(C?.tempo?.lon ?? -9.14), Number(C?.tempo?.lat ?? 38.72)];

  function desenhar() {
    const cv = $('globo');
    const ctx = cv.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const sol = posicaoSol(new Date());
    const antiSol = [sol[0] + 180, -sol[1]];
    let proj;
    if (modo === 'globo') {
      const r = Math.min(w, h) / 2 - 10;
      if (!arrastar && Date.now() - ultimoArrasto > 5000) rot[0] += 0.06;
      proj = d3.geoOrthographic().scale(r).translate([w / 2, h / 2]).rotate(rot).clipAngle(90).precision(0.5);
      // atmosfera
      const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.92, w / 2, h / 2, r * 1.14);
      g.addColorStop(0, 'rgba(100,170,255,.5)'); g.addColorStop(1, 'rgba(100,170,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w / 2, h / 2, r * 1.14, 0, Math.PI * 2); ctx.fill();
    } else {
      proj = d3.geoEquirectangular().fitSize([w, h], { type: 'Sphere' });
    }
    const caminho = d3.geoPath(proj, ctx);
    const visivel = (p) => modo !== 'globo' || d3.geoDistance(p, [-rot[0], -rot[1]]) < Math.PI / 2;

    // mar, grelha, terra e fronteiras
    ctx.beginPath(); caminho({ type: 'Sphere' });
    const mar = ctx.createLinearGradient(0, 0, w, h);
    mar.addColorStop(0, '#13508f'); mar.addColorStop(1, '#0a2f5c');
    ctx.fillStyle = mar; ctx.fill();
    ctx.beginPath(); caminho(d3.geoGraticule10()); ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); caminho(mundo.terra); ctx.fillStyle = '#4c9a63'; ctx.fill();
    ctx.beginPath(); caminho(mundo.fronteiras); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 0.5; ctx.stroke();

    // noite: hemisfério oposto ao sol, com o crepúsculo mais suave na borda
    for (const [raio, a] of [[90, 0.3], [84, 0.2], [78, 0.18], [72, 0.18]]) {
      ctx.beginPath(); caminho(d3.geoCircle().center(antiSol).radius(raio)());
      ctx.fillStyle = `rgba(3,7,30,${a})`; ctx.fill();
    }

    // sol
    if (visivel(sol)) {
      const [x, y] = proj(sol);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 22);
      g.addColorStop(0, 'rgba(255,214,10,1)'); g.addColorStop(0.35, 'rgba(255,214,10,.7)'); g.addColorStop(1, 'rgba(255,214,10,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
    }

    // cidades
    for (const [nome, , lon, lat] of CIDADES) {
      if (!visivel([lon, lat])) continue;
      const [x, y] = proj([lon, lat]);
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
      if (modo === 'mapa') { ctx.font = '11px system-ui'; ctx.fillText(nome, x + 5, y + 4); }
    }

    // onde estamos (a pulsar)
    const aqui = local();
    if (visivel(aqui)) {
      const [x, y] = proj(aqui);
      const p = (Date.now() % 2000) / 2000;
      ctx.strokeStyle = `rgba(255,55,95,${1 - p})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 6 + p * 14, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff375f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '600 13px system-ui'; ctx.fillStyle = '#fff';
      ctx.fillText(C?.tempo?.local || 'Aqui', x + 10, y - 8);
    }

    anim = requestAnimationFrame(desenhar);
  }

  function atualizarInfo() {
    const agora = new Date();
    $('gHora').textContent = agora.toLocaleTimeString('pt-PT');
    const data = agora.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('gData').textContent = data.charAt(0).toUpperCase() + data.slice(1);
    if (window.d3) {
      const elevacao = 90 - d3.geoDistance(local(), posicaoSol(agora)) * 180 / Math.PI;
      $('gDiaNoite').textContent = `${elevacao > 0 ? 'Dia' : elevacao > -6 ? 'Crepúsculo' : 'Noite'} em ${C?.tempo?.local || 'casa'} · sol a ${Math.round(elevacao)}°`;
    }
    const hoje = E?.tempo?.dias?.[0];
    $('gSol').textContent = hoje?.nascer ? `Nascer do sol ${hoje.nascer} · Pôr do sol ${hoje.por}` : '';
    $('gCidades').innerHTML = CIDADES.map(([nome, fuso]) =>
      `<li><span>${nome}</span><b>${agora.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: fuso })}</b></li>`).join('');
  }

  // arrastar o globo
  const cv = () => $('globo');
  addEventListener('DOMContentLoaded', () => {
    const c = cv();
    c.addEventListener('pointerdown', (e) => {
      if (modo !== 'globo') return;
      arrastar = { x: e.clientX, y: e.clientY, rot: [...rot] };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (!arrastar) return;
      rot[0] = arrastar.rot[0] + (e.clientX - arrastar.x) * 0.4;
      rot[1] = Math.max(-85, Math.min(85, arrastar.rot[1] - (e.clientY - arrastar.y) * 0.4));
    });
    const largar = () => { arrastar = null; ultimoArrasto = Date.now(); };
    c.addEventListener('pointerup', largar);
    c.addEventListener('pointercancel', largar);
    $('gModo').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-modo]');
      if (!b) return;
      modo = b.dataset.modo;
      [...$('gModo').children].forEach((x) => x.classList.toggle('ativo', x === b));
    });
    $('gCentrar').addEventListener('click', () => { const [lon, lat] = local(); rot = [-lon, -lat * 0.7, 0]; ultimoArrasto = Date.now(); });
  });

  window.abrirGlobo = async (config, estado) => {
    C = config; E = estado;
    const [lon, lat] = local();
    rot = [-lon, -lat * 0.7, 0];
    $('popRelogio').classList.add('aberto');
    atualizarInfo();
    clearInterval(relogioInfo);
    relogioInfo = setInterval(atualizarInfo, 1000);
    try {
      $('gAviso').hidden = true;
      await preparar();
      cancelAnimationFrame(anim);
      desenhar();
    } catch {
      $('gAviso').hidden = false;
    }
  };
  window.fecharGlobo = () => { cancelAnimationFrame(anim); clearInterval(relogioInfo); };
})();
