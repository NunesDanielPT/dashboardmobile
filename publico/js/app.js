// Liga ao servidor por WebSocket, monta as páginas e atualiza os widgets.
(() => {
  const $ = (id) => document.getElementById(id);
  const { esc } = window.UTIL;
  let CONFIG = null;
  let ESTADO = {};
  let montados = []; // [{ el, def, w }]

  // ---------- aparência ----------
  function aplicarAparencia() {
    const A = CONFIG.aparencia;
    Object.assign(window.APARENCIA, A);
    const r = document.documentElement.style;
    r.setProperty('--ac', A.cor);
    r.setProperty('--desfoque', A.desfoque + 'px');
  }

  // Proteção contra marcas no ecrã OLED: mexe tudo uns píxeis a cada minuto
  setInterval(() => {
    const on = CONFIG?.aparencia?.protecao;
    $('deslocar').style.transform = on ? `translate(${Math.round(Math.random() * 6 - 3)}px,${Math.round(Math.random() * 6 - 3)}px)` : '';
  }, 60000);

  // ---------- páginas ----------
  const pag = $('paginas');
  const atual = () => Math.round(pag.scrollLeft / pag.clientWidth) || 0;
  const irPara = (i) => {
    const n = pag.children.length;
    i = Math.max(0, Math.min(n - 1, i));
    pag.scrollTo({ left: i * pag.clientWidth, behavior: 'smooth' });
  };

  function montar() {
    const voltarA = atual();
    montados = [];
    pag.innerHTML = '';
    CONFIG.paginas.forEach((p) => {
      const sec = document.createElement('section');
      sec.className = 'pagina';
      sec.dataset.nome = p.nome;
      const grelha = document.createElement('div');
      grelha.className = 'grelha';
      for (const w of p.widgets) {
        const def = window.WIDGETS[w.tipo];
        if (!def) continue;
        const el = document.createElement('div');
        el.className = `w t${w.tamanho || '1x1'} ${def.classe ? def.classe(w, CONFIG) : ''} ${def.clicavel && !def.classe ? 'clicavel' : ''}`;
        el.innerHTML = def.html(w, CONFIG);
        if (def.clicavel && el.classList.contains('clicavel')) {
          el.setAttribute('role', 'button');
          el.tabIndex = 0;
          el.addEventListener('click', () => abrir(def.clicavel, w));
        }
        grelha.appendChild(el);
        montados.push({ el, def, w });
      }
      sec.appendChild(grelha);
      pag.appendChild(sec);
    });
    $('pontos').innerHTML = CONFIG.paginas.map((p, i) => `<button data-i="${i}" aria-label="${esc(p.nome)}"><i></i></button>`).join('');
    requestAnimationFrame(() => { pag.scrollLeft = Math.min(voltarA, CONFIG.paginas.length - 1) * pag.clientWidth; marcarPonto(); });
    atualizar();
  }

  function marcarPonto() {
    const c = atual();
    [...$('pontos').children].forEach((b, i) => b.classList.toggle('ativo', i === c));
  }
  pag.addEventListener('scroll', marcarPonto, { passive: true });
  $('pontos').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) irPara(+b.dataset.i);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') irPara(atual() + 1);
    if (e.key === 'ArrowLeft') irPara(atual() - 1);
    if (e.key === 'Escape') fecharTudo();
  });

  function atualizar() {
    if (!CONFIG) return;
    for (const m of montados) {
      try { m.def.atualizar(m.el, ESTADO, CONFIG, m.w); } catch (e) { console.warn(m.w.tipo, e); }
      // Título personalizado (definido no admin)
      if (m.w.titulo) {
        const t = m.el.querySelector('h3, .etiqueta');
        if (t && t.textContent !== m.w.titulo) t.textContent = m.w.titulo;
      }
    }
  }
  setInterval(atualizar, 1000); // o relógio mexe mesmo entre mensagens do servidor

  // ---------- pop-ups ----------
  function abrir(qual, w) {
    if (qual === 'tempo') {
      const T = ESTADO.tempo;
      if (!T) return;
      $('ptLocal').textContent = T.local;
      const a = T.atual;
      $('ptAgora').textContent = `Agora ${a.t}° · ${a.descricao} · sensação ${a.sensacao}° · vento ${a.vento} km/h · humidade ${a.humidade}%`;
      $('ptHoras').innerHTML = T.horas.map((h) => `<div><span class="sub">${h.hora}h</span>${iconeTempo(h.k)}<b>${h.t}°</b><span class="p">${h.p}%</span></div>`).join('');
      $('ptDias').innerHTML = T.dias.map((d, i) => {
        const data = new Date(d.data + 'T12:00:00');
        const nome = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : data.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric' });
        const mm = d.mm >= 0.5 ? ` · ${d.mm.toLocaleString('pt-PT', { maximumFractionDigits: 1 })} mm` : '';
        return `<div class="dia"><span>${nome}</span>${iconeTempo(d.k)}<span class="chuva">${d.p}%${mm}<span class="barra"><i style="width:${d.p}%"></i></span></span><span class="max">${d.max}°</span><span class="min">${d.min}°</span></div>`;
      }).join('');
      $('popTempo').classList.add('aberto');
    }
    if (qual === 'camara') {
      const cam = CONFIG.cameras.lista[w.opcao ?? 0];
      if (!cam) return;
      $('pcNome').textContent = cam.nome;
      $('pcVideo').src = `${CONFIG.cameras.go2rtc_publico}/stream.html?src=${encodeURIComponent(cam.id)}&mode=mse,webrtc`;
      $('popCamara').classList.add('aberto');
    }
  }
  function fecharTudo() {
    document.querySelectorAll('.pop.aberto').forEach((p) => p.classList.remove('aberto'));
    $('pcVideo').src = 'about:blank';
  }
  document.querySelectorAll('.pop').forEach((p) => p.addEventListener('click', (e) => {
    if (e.target === p || e.target.closest('[data-fechar]')) fecharTudo();
  }));

  // ---------- ligação ao servidor ----------
  function ligar() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { $('desligado').hidden = true; };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.tipo === 'config') { CONFIG = m.config; aplicarAparencia(); montar(); }
      if (m.tipo === 'estado') { ESTADO = m.estado; atualizar(); }
    };
    ws.onclose = () => { $('desligado').hidden = false; setTimeout(ligar, 3000); };
  }
  ligar();

  // Ecrã inteiro: o browser só deixa depois de um toque, por isso pede-se no primeiro toque
  const btnEcra = $('ecraInteiro');
  const podeEcra = !!document.documentElement.requestFullscreen;
  const emApp = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const atualizarBotao = () => { btnEcra.hidden = !podeEcra || emApp || !!document.fullscreenElement; };
  async function pedirEcra() {
    if (!podeEcra || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape').catch(() => {});
    } catch { /* o browser recusou */ }
  }
  btnEcra.addEventListener('click', (e) => { e.stopPropagation(); pedirEcra(); });
  addEventListener('pointerup', () => { if (!emApp) pedirEcra(); }, { once: true });
  document.addEventListener('fullscreenchange', () => { atualizarBotao(); requestAnimationFrame(() => irPara(atual())); });
  addEventListener('resize', () => requestAnimationFrame(() => { pag.scrollLeft = atual() * pag.clientWidth; }));
  atualizarBotao();

  // Mantém o ecrã ligado (quando o browser deixa; no Fully Kiosk configura-se lá)
  async function manterAcordado() {
    try { await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) manterAcordado(); });
  manterAcordado();
})();
