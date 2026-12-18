// Liga ao servidor por WebSocket, monta as páginas do mosaico e atualiza os widgets.
// Com ?editor=1 corre dentro do editor do admin: recebe a configuração por mensagem,
// deixa arrastar e redimensionar os blocos e avisa o admin das alterações.
(() => {
  const $ = (id) => document.getElementById(id);
  const { esc } = window.UTIL;
  const EDITOR = new URLSearchParams(location.search).has('editor');
  if (EDITOR) document.documentElement.classList.add('editor');

  let CONFIG = null;
  let ESTADO = {};
  let montados = []; // [{ el, def, w }]
  let paginaEditor = 0;
  let selecionado = -1;

  const L = () => CONFIG.layout || { colunas: 4, linhas: 2 };

  // ---------- aparência ----------
  function aplicarAparencia() {
    const A = CONFIG.aparencia;
    Object.assign(window.APARENCIA, A);
    const r = document.documentElement.style;
    r.setProperty('--espaco', (A.espaco ?? 8) + 'px');
    r.setProperty('--fundo', A.base || '#0a0a10');
    r.setProperty('--opac', (A.opacidade ?? 100) + '%');
    r.setProperty('--desfoque', (A.desfoque ?? 0) + 'px');
    // tema: letra e estilo dos blocos
    window.carregarFonte(A.fonte || 'Sora');
    r.setProperty('--fonte', `'${A.fonte || 'Sora'}'`);
    const html = document.documentElement;
    html.className = html.className.replace(/\bestilo-\S+/g, '').trim();
    html.classList.add('estilo-' + (A.estilo || 'solido'));
    r.setProperty('--cantos', (A.cantos ?? 16) + 'px');
    r.setProperty('--cols', L().colunas);
    r.setProperty('--linhas', L().linhas);
  }

  // Proteção contra marcas no ecrã OLED: mexe tudo uns píxeis a cada minuto
  setInterval(() => {
    const on = CONFIG?.aparencia?.protecao && !EDITOR;
    if (!CONFIG) return;
    $('deslocar').style.transform = on ? `translate(${Math.round(Math.random() * 6 - 3)}px,${Math.round(Math.random() * 6 - 3)}px)` : '';
  }, 60000);

  // ---------- páginas ----------
  const pag = $('paginas');
  const atual = () => Math.round(pag.scrollLeft / pag.clientWidth) || 0;
  const irPara = (i, suave = true) => {
    i = Math.max(0, Math.min(pag.children.length - 1, i));
    pag.scrollTo({ left: i * pag.clientWidth, behavior: suave ? 'smooth' : 'instant' });
  };

  function bloco(w, i, pi) {
    const def = window.WIDGETS[w.tipo];
    if (!def) return null;
    const c = w.conteudo || {};
    const el = document.createElement('div');
    const clicavel = def.clicavel && (!def.classe || !def.classe(w, CONFIG).includes('semCam'));
    el.className = `w ${def.classe ? def.classe(w, CONFIG) : ''} ${clicavel && !EDITOR ? 'clicavel' : ''}`;
    const cor = window.corDoBloco(w, def, CONFIG.aparencia, i + pi * 3);
    el.style.setProperty('--cor', cor);
    // texto branco ou escuro conforme a cor do bloco (nos estilos em que o bloco tem cor cheia)
    const estilo = CONFIG.aparencia.estilo || 'solido';
    if (['solido', 'gradiente', 'claro'].includes(estilo) && (CONFIG.aparencia.opacidade ?? 100) >= 60) {
      const escuro = window.textoParaFundo(cor) === 'escuro';
      el.style.setProperty('--tinta', escuro ? '#14161c' : '#fff');
      el.style.setProperty('--acento', escuro ? '#14161c' : '#fff');
      el.style.setProperty('--contra', escuro ? '#fff' : '#0a0a10');
    }
    // conteúdo do bloco: tamanho das letras, alinhamento e o que se mostra
    if (c.h && c.h !== 'esq') el.classList.add('h-' + c.h);
    if (c.v && c.v !== 'auto') el.classList.add('v-' + c.v);
    if (c.titulo === false) el.classList.add('sem-titulo');
    if (c.grafico === false) el.classList.add('sem-grafico');
    el.style.setProperty('--ww', w.w);
    el.style.setProperty('--wh', w.h);
    el.style.gridColumn = `${w.x + 1} / span ${w.w}`;
    el.style.gridRow = `${w.y + 1} / span ${w.h}`;
    el.innerHTML = def.html(w, CONFIG);
    el.dataset.i = i;
    el.dataset.p = pi;
    if (clicavel && !EDITOR) {
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.addEventListener('click', () => abrir(def.clicavel, w));
    }
    if (EDITOR) {
      if (i === selecionado) el.classList.add('selecionado');
      const pega = document.createElement('div');
      pega.className = 'pega';
      pega.title = 'Arrasta para mudar o tamanho';
      el.appendChild(pega);
    }
    return el;
  }

  function montar() {
    if (apresentando) pararApresentacao(true);
    const voltarA = EDITOR ? paginaEditor : atual();
    montados = [];
    pag.innerHTML = '';
    $('apresentacao').querySelectorAll('.pagina').forEach((x) => x.remove());
    const { colunas, linhas } = L();
    CONFIG.paginas.forEach((p, pi) => {
      window.GRELHA.normalizar(p, colunas);
      const sec = document.createElement('section');
      sec.className = 'pagina';
      sec.dataset.nome = p.nome;
      const grelha = document.createElement('div');
      grelha.className = 'grelha';
      p.widgets.forEach((w, i) => {
        const el = bloco(w, i, pi);
        if (!el) return;
        grelha.appendChild(el);
        montados.push({ el, def: window.WIDGETS[w.tipo], w });
      });
      if (EDITOR) {
        for (const c of window.GRELHA.vazias(p.widgets, colunas, linhas)) {
          const v = document.createElement('button');
          v.className = 'vazia';
          v.textContent = '+';
          v.title = 'Adicionar widget aqui';
          v.style.gridColumn = `${c.x + 1}`;
          v.style.gridRow = `${c.y + 1}`;
          v.addEventListener('click', () => parent.postMessage({ tipo: 'vazia', x: c.x, y: c.y }, location.origin));
          grelha.appendChild(v);
        }
      }
      sec.appendChild(grelha);
      // no editor só se mostra a página escolhida (assim nunca fica meia página desalinhada)
      if (EDITOR && pi !== paginaEditor) sec.hidden = true;
      sec.dataset.pi = pi;
      // páginas "só na apresentação" não aparecem ao passar o dedo: ficam à espera no modo apresentação
      if (!EDITOR && p.so_apresentacao) $('apresentacao').appendChild(sec);
      else pag.appendChild(sec);
    });
    $('pontos').innerHTML = [...pag.children].map((sec, i) => `<button data-i="${i}" aria-label="${esc(sec.dataset.nome)}"><i></i></button>`).join('');
    requestAnimationFrame(() => {
      pag.scrollLeft = Math.min(voltarA, pag.children.length - 1) * pag.clientWidth;
      marcarPonto();
    });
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
    if (EDITOR) return;
    if (e.key === 'ArrowRight') irPara(atual() + 1);
    if (e.key === 'ArrowLeft') irPara(atual() - 1);
    if (e.key === 'Escape') fecharTudo();
  });

  function atualizar() {
    if (!CONFIG) return;
    for (const m of montados) {
      try { m.def.atualizar(m.el, ESTADO, CONFIG, m.w); } catch (e) { console.warn(m.w.tipo, e); }
      ajustar(m);
      // Título personalizado (definido no admin)
      if (m.w.titulo) {
        const t = m.el.querySelector('.rot, .etiqueta');
        if (t && t.textContent !== m.w.titulo) t.textContent = m.w.titulo;
      }
    }
  }
  setInterval(atualizar, 1000); // o relógio mexe mesmo entre mensagens do servidor

  // ---------- encaixar o conteúdo ----------
  // Aplica o tamanho escolhido para cada parte e, se não couber no bloco,
  // encolhe todas as partes na mesma proporção até caber (nada desaparece).
  // Browsers antigos (Chrome/WebView antes da versão 128, comum em Huawei) devolvem as medidas
  // de um elemento com zoom já divididas pelo zoom. Aqui deteta-se isso e corrige-se.
  let zoomLegado = null;
  function eZoomLegado() {
    if (zoomLegado === null) {
      const d = document.createElement('div');
      d.style.cssText = 'zoom:2;width:10px;height:10px;position:absolute;left:0;top:0;visibility:hidden';
      document.body.appendChild(d);
      zoomLegado = d.getBoundingClientRect().width < 15;
      d.remove();
    }
    return zoomLegado;
  }
  function medir(x, ate) {
    const q = x.getBoundingClientRect();
    if (!eZoomLegado()) return q;
    let z = 1;
    for (let a = x; a && a !== ate.parentElement; a = a.parentElement) z *= parseFloat(a.style.zoom) || 1;
    return z === 1 ? q : { top: q.top * z, bottom: q.bottom * z, left: q.left * z, right: q.right * z, width: q.width * z, height: q.height * z };
  }
  function transborda(el, partes) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const baixo = r.bottom - parseFloat(cs.paddingBottom) * 0.5 + 1;
    const direita = r.right - parseFloat(cs.paddingRight) * 0.5 + 1;
    // cada parte tem de caber inteira (também dentro de listas que cortam o que sobra)
    for (const [, sel] of partes) {
      for (const x of el.querySelectorAll(sel)) {
        if (!x.offsetParent) continue;
        const s = getComputedStyle(x);
        if (s.position === 'absolute') continue;
        const xr = medir(x, el);
        if (xr.right > direita || (xr.bottom > baixo && !x.closest('.agendaLista, .chips'))) return true;
        // partes mudadas de sítio lá dentro aumentam o "scroll" sem nada sair do bloco: aí só contam as posições
        const temMovidas = !!x.querySelector('[data-movida]');
        if (temMovidas) continue;
        if (s.textOverflow !== 'ellipsis' && x.scrollWidth > x.clientWidth + 2) return true;
        // texto cortado em altura (ex.: título limitado a 3 linhas)
        if (s.overflow === 'hidden' && s.textOverflow !== 'ellipsis' && x.scrollHeight > x.clientHeight + 2) return true;
      }
    }
    for (const c of el.children) {
      const s = getComputedStyle(c);
      if (s.position === 'absolute' || s.display === 'none') continue;
      const cr = medir(c, el);
      if (cr.bottom > baixo || cr.right > direita) return true;
      if (c.matches('[data-movida]') || c.querySelector('[data-movida]')) continue;
      if (s.overflow === 'visible' && (c.scrollHeight > c.clientHeight + 2 || (s.textOverflow !== 'ellipsis' && c.scrollWidth > c.clientWidth + 2))) return true;
    }
    return false;
  }
  // ---------- partes de um bloco ----------
  // O elemento de cada parte: o próprio, ou (se o seletor apanha vários, como os cartões
  // da agenda) o "pai" comum a todos.
  function alvoDe(el, sel) {
    const xs = [...el.querySelectorAll(sel)];
    if (!xs.length) return null;
    if (xs.length === 1) return xs[0];
    let a = xs[0].parentElement;
    while (a && a !== el && !xs.every((x) => a.contains(x))) a = a.parentElement;
    return a && a !== el ? a : xs[0];
  }
  const ehLivre = (m) => !!m.w.conteudo?.caixas && Object.keys(m.w.conteudo.caixas).length > 0;

  function ajustar(m) {
    const partes = m.def.partes;
    if (!partes?.length || !m.el.isConnected) return;
    const tam = m.w.conteudo?.tam || {};
    // só recalcula quando o texto, o tamanho do bloco ou as escolhas mudam
    const assinatura = `${m.el.textContent.length}|${m.el.clientWidth}x${m.el.clientHeight}|${JSON.stringify(m.w.conteudo || {})}|${m.el.classList.contains('selecionado')}`;
    if (m.assinatura === assinatura) return;
    m.assinatura = assinatura;
    const c = m.w.conteudo || {};
    const oculto = c.oculto || {};
    const ordem = Array.isArray(c.ordem) ? c.ordem : null;
    const zDe = (i) => (ordem && ordem.includes(i) ? 50 - ordem.indexOf(i) : 0);
    if (ehLivre(m)) encaixarLivre(m, partes, c, oculto, zDe);
    else encaixarAuto(m, partes, tam, oculto, zDe);
    if (EDITOR) desenharMolduras(m, partes, zDe);
  }

  // Modo livre (camadas): cada parte tem a sua caixa dentro do bloco (posição e tamanho em
  // fração do bloco). O conteúdo cresce ou encolhe até encher a caixa. As caixas podem sobrepor-se.
  function encaixarLivre(m, partes, c, oculto, zDe) {
    const el = m.el;
    el.classList.add('livre');
    const W = el.clientWidth, H = el.clientHeight;
    const hAl = c.h === 'centro' ? 'center' : c.h === 'dir' ? 'right' : 'left';
    const vAl = c.v === 'topo' ? 0 : c.v === 'fundo' ? 1 : 0.5;
    partes.forEach(([, sel], i) => {
      const x = alvoDe(el, sel);
      if (!x) return;
      // quem a contém deixa de a prender: a posição passa a ser em relação ao bloco
      for (let a = x.parentElement; a && a !== el; a = a.parentElement) {
        Object.assign(a.style, { position: 'static', overflow: 'visible', containerType: 'normal', contain: 'none', transform: 'none', filter: a.classList.contains('capaFundo') ? '' : 'none' });
      }
      if (getComputedStyle(x).display === 'none') return;
      const b = c.caixas[i] || [0.05, 0.05, 0.9, 0.3];
      // pequena folga para o texto nunca tocar na borda da caixa
      const bw = Math.max(4, b[2] * W * 0.97), bh = Math.max(4, b[3] * H * 0.97);
      Object.assign(x.style, {
        position: 'absolute', left: b[0] * W + 'px', top: b[1] * H + 'px', margin: '0', zoom: '', translate: '',
        maxWidth: 'none', maxHeight: 'none', minWidth: '0', flex: 'none', boxSizing: 'border-box', transformOrigin: '0 0',
        textAlign: hAl, justifyContent: hAl === 'left' ? 'flex-start' : hAl === 'right' ? 'flex-end' : 'center',
        overflow: 'visible', textOverflow: 'clip', visibility: oculto[i] ? 'hidden' : '', zIndex: String(zDe(i) || 1)
      });
      // procura o maior aumento em que o conteúdo cabe na caixa (largura e altura)
      const cabe = (k) => {
        x.style.width = bw / k + 'px';
        x.style.height = 'auto';
        const h = x.offsetHeight;
        if (h * k > bh + 0.5) return false;
        for (const d of [x, ...x.querySelectorAll('*')]) {
          if (d.scrollWidth > d.clientWidth + 1 && d.clientWidth > 0 && getComputedStyle(d).overflowX !== 'visible') return false;
        }
        return x.scrollWidth <= x.clientWidth + 1;
      };
      x.style.transform = 'none';
      x.style.width = bw + 'px'; x.style.height = 'auto';
      const imagem = !x.textContent.trim() && (x.classList.contains('capa') || getComputedStyle(x).backgroundImage !== 'none');
      if (imagem || (x.offsetHeight < 2 && !x.textContent.trim())) {
        // parte sem texto (capa do álbum, imagem): ocupa a caixa toda
        Object.assign(x.style, { width: bw + 'px', height: bh + 'px', transform: 'none' });
        return;
      }
      let lo = 0.05, hi = 12;
      for (let k = 0; k < 16; k++) { const mid = (lo + hi) / 2; if (cabe(mid)) lo = mid; else hi = mid; }
      const k = lo;
      x.style.width = bw / k + 'px'; x.style.height = 'auto';
      const dy = (bh - x.offsetHeight * k) * vAl;
      x.style.transform = `translate(0px, ${dy}px) scale(${k})`;
    });
  }

  // Modo automático: as partes ficam pela ordem normal; aplica o tamanho escolhido para cada
  // uma e, se não couber, encolhe até caber (nada desaparece).
  function encaixarAuto(m, partes, tam, oculto, zDe) {
    let fOutras = 1, f = 1;
    const aplicar = () => partes.forEach(([, sel], i) => {
      const base = tam[i] || 1;
      const v = Math.round(base * (base <= 1 ? fOutras : 1) * f * 1000) / 1000;
      m.el.querySelectorAll(sel).forEach((x) => {
        x.style.zoom = v === 1 ? '' : String(v);
        // um elemento que ocupa a largura toda não pode ficar mais largo do que o bloco ao ser aumentado
        x.style.maxWidth = v > 1 && !getComputedStyle(x).display.startsWith('inline') ? `calc(100% / ${v})` : '';
        x.style.visibility = oculto[i] ? 'hidden' : '';
        const z = zDe(i);
        if (z && getComputedStyle(x).position === 'static') x.style.position = 'relative';
        x.style.zIndex = z ? String(z) : '';
      });
    });
    // reserva o espaço do ícone flutuante (tempo) com o tamanho que ele tem agora
    const icone = m.el.querySelector(':scope > .icone');
    const topo = m.el.querySelector(':scope > .topo');
    const reservar = () => {
      if (!icone || !topo) return;
      const lado = m.el.classList.contains('h-dir') ? 'paddingLeft' : 'paddingRight';
      topo.style.paddingLeft = topo.style.paddingRight = '';
      topo.style[lado] = Math.round(medir(icone, m.el).width * 0.85) + 'px';
    };
    const aplicarTudo = () => { aplicar(); reservar(); };
    aplicarTudo();
    const aumentou = Object.values(tam).some((v) => v > 1);
    // as partes onde não se mexeu encolhem no máximo até ~60%, para continuarem legíveis
    for (let k = 0; aumentou && k < 4 && transborda(m.el, partes); k++) { fOutras *= 0.88; aplicarTudo(); }
    for (let k = 0; k < 16 && transborda(m.el, partes); k++) { f *= 0.9; aplicarTudo(); }
  }

  // Editor: uma moldura por cima de cada parte do bloco selecionado, para a mover e
  // (pelo canto) mudar o tamanho
  function desenharMolduras(m, partes, zDe) {
    m.el.querySelector(':scope > .molduras')?.remove();
    if (!m.el.classList.contains('selecionado')) return;
    const caixa = document.createElement('div');
    caixa.className = 'molduras';
    const R = m.el.getBoundingClientRect();
    partes.forEach(([, sel], i) => {
      const x = alvoDe(m.el, sel);
      if (!x || !x.offsetParent && getComputedStyle(x).position !== 'fixed') return;
      if (getComputedStyle(x).display === 'none') return;
      const caixas = m.w.conteudo?.caixas;
      let b;
      if (caixas && caixas[i]) b = caixas[i];
      else {
        const q = medir(x, m.el);
        if (q.width < 1 || q.height < 1) return;
        b = [(q.left - R.left) / R.width, (q.top - R.top) / R.height, q.width / R.width, q.height / R.height];
      }
      const d = document.createElement('div');
      d.className = 'molduraParte';
      d.dataset.parte = i;
      d.title = partes[i][0];
      Object.assign(d.style, { left: b[0] * 100 + '%', top: b[1] * 100 + '%', width: b[2] * 100 + '%', height: b[3] * 100 + '%', zIndex: String((zDe(i) || 1) + 1) });
      d.dataset.nome = partes[i][0];
      d.innerHTML = '<span class="cantoParte"></span>';
      caixa.appendChild(d);
    });
    m.el.appendChild(caixa);
  }
  // as caixas de todas as partes tal como estão agora (para entrar no modo livre sem nada saltar)
  function caixasAtuais(m) {
    const R = m.el.getBoundingClientRect();
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const out = {};
    m.def.partes.forEach(([, sel], i) => {
      const x = alvoDe(m.el, sel);
      if (!x || getComputedStyle(x).display === 'none') return;
      const q = medir(x, m.el);
      if (q.width < 1 || q.height < 1) return;
      const l = Math.max(0, (q.left - R.left) / R.width), t = Math.max(0, (q.top - R.top) / R.height);
      out[i] = [r3(l), r3(t), r3(Math.min(1 - l, q.width / R.width)), r3(Math.min(1 - t, q.height / R.height))];
    });
    return out;
  }
  // quando a letra do tema acaba de carregar, as medidas mudam: volta a encaixar tudo
  document.fonts?.addEventListener?.('loadingdone', () => { for (const m of montados) { m.assinatura = ''; ajustar(m); } });
  addEventListener('resize', () => { for (const m of montados) m.assinatura = ''; if (EDITOR) pag.scrollLeft = 0; });

  // ---------- pop-ups ----------
  // ---------- modo apresentação (widget Play) ----------
  // As páginas escolhidas passam em loop, uma de cada vez, com uma transição suave.
  // Tocar no ecrã sai e volta à página onde se estava.
  let apresentando = false, apTimer = null, apIndice = 0, apVoltar = 0, apLista = [];
  const apCaixa = $('apresentacao');
  function iniciarApresentacao() {
    if (EDITOR || apresentando) return;
    const A = CONFIG.apresentacao || {};
    const escolhidas = CONFIG.paginas.map((p, pi) => (p.apresentacao || p.so_apresentacao ? pi : -1)).filter((pi) => pi >= 0);
    // sem nenhuma escolhida, passa por todas as páginas
    const pis = escolhidas.length ? escolhidas : CONFIG.paginas.map((_, pi) => pi);
    apLista = pis.map((pi) => document.querySelector(`.pagina[data-pi="${pi}"]`)).filter(Boolean);
    if (!apLista.length) return;
    apVoltar = atual();
    apresentando = true;
    // as páginas normais escolhidas vêm para a apresentação (voltam ao sair)
    for (const sec of apLista) if (sec.parentElement !== apCaixa) apCaixa.appendChild(sec);
    apCaixa.dataset.transicao = A.transicao || 'desvanecer';
    apCaixa.classList.toggle('semBarra', A.barra === false);
    apCaixa.style.setProperty('--ap-s', Math.max(4, A.segundos || 15) + 's');
    document.body.classList.add('emApresentacao');
    apCaixa.setAttribute('aria-hidden', 'false');
    apIndice = -1;
    proximaPagina();
    apTimer = setInterval(proximaPagina, Math.max(4, A.segundos || 15) * 1000);
  }
  function proximaPagina() {
    if (!apresentando) return;
    const antiga = apLista[apIndice];
    apIndice = (apIndice + 1) % apLista.length;
    const nova = apLista[apIndice];
    // a barra do tempo recomeça
    const barra = apCaixa.querySelector('.apBarra i');
    barra.style.animation = 'none'; void barra.offsetWidth; barra.style.animation = '';
    if (antiga === nova) { nova.classList.add('apAtiva'); return; }
    if (antiga) {
      antiga.classList.remove('apAtiva');
      antiga.classList.add('apSaida');
      setTimeout(() => antiga.classList.remove('apSaida'), 1600);
    }
    nova.classList.remove('apSaida');
    nova.classList.add('apAtiva');
    for (const m of montados) if (nova.contains(m.el)) { m.assinatura = ''; ajustar(m); }
  }
  function pararApresentacao(semVoltar) {
    if (!apresentando) return;
    apresentando = false;
    clearInterval(apTimer);
    document.body.classList.remove('emApresentacao');
    apCaixa.setAttribute('aria-hidden', 'true');
    // as páginas normais voltam para o sítio delas, pela ordem
    for (const sec of [...apCaixa.querySelectorAll('.pagina')]) {
      sec.classList.remove('apAtiva', 'apSaida');
      if (!CONFIG.paginas[+sec.dataset.pi]?.so_apresentacao) pag.appendChild(sec);
    }
    [...pag.children].sort((a, b) => a.dataset.pi - b.dataset.pi).forEach((sec) => pag.appendChild(sec));
    for (const m of montados) m.assinatura = '';
    if (!semVoltar) requestAnimationFrame(() => { irPara(apVoltar, false); marcarPonto(); });
  }
  // tocar em qualquer sítio sai (e o toque não chega aos blocos por baixo)
  for (const tipo of ['pointerdown', 'pointerup', 'click']) {
    apCaixa.addEventListener(tipo, (e) => {
      if (!apresentando && tipo !== 'click') return;
      e.preventDefault(); e.stopPropagation();
      if (tipo === 'pointerdown') { pararApresentacao(); bloquearCliqueAte = Date.now() + 600; }
    }, true);
  }
  // o mesmo toque que fecha a apresentação não pode carregar num bloco da página que aparece
  let bloquearCliqueAte = 0;
  addEventListener('click', (e) => { if (Date.now() < bloquearCliqueAte) { e.preventDefault(); e.stopPropagation(); } }, true);
  // começar sozinho depois de uns minutos sem ninguém tocar
  let ultimoToque = Date.now();
  for (const tipo of ['pointerdown', 'keydown']) addEventListener(tipo, () => { ultimoToque = Date.now(); }, true);
  setInterval(() => {
    const min = CONFIG?.apresentacao?.auto_min;
    if (!min || EDITOR || apresentando || $('descanso').classList.contains('ativo') || document.querySelector('.pop.aberto')) return;
    if (Date.now() - ultimoToque > min * 60000) iniciarApresentacao();
  }, 5000);

  function abrir(qual, w) {
    if (qual === 'apresentacao') { setTimeout(iniciarApresentacao, 0); return; }
    if (qual === 'tempo') {
      const T = ESTADO.tempo;
      if (!T) return;
      $('ptLocal').textContent = T.local;
      const a = T.atual;
      $('ptAgora').textContent = `Agora ${a.t}° · ${a.descricao} · sensação ${a.sensacao}° · vento ${a.vento} km/h · humidade ${a.humidade}%`;
      $('ptHoras').innerHTML = T.horas.slice(0, 12).map((h) => `<div><span>${h.hora}h</span>${iconeTempo(h.k)}<b>${h.t}°</b><span class="p">${h.p}%</span></div>`).join('');
      $('ptDias').innerHTML = T.dias.map((d, i) => {
        const data = new Date(d.data + 'T12:00:00');
        const nome = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : data.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric' });
        const mm = d.mm >= 0.5 ? ` · ${d.mm.toLocaleString('pt-PT', { maximumFractionDigits: 1 })} mm` : '';
        return `<div class="dia"><span>${nome}</span>${iconeTempo(d.k)}<span class="chuva">${d.p}%${mm}<span class="barra"><i style="width:${d.p}%"></i></span></span><span class="max">${d.max}°</span><span class="min">${d.min}°</span></div>`;
      }).join('');
      $('popTempo').classList.add('aberto');
    }
    if (qual === 'relogio') window.abrirGlobo(CONFIG, ESTADO);
    if (qual === 'agenda') window.abrirMes();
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
    window.fecharGlobo?.();
    $('pcVideo').src = 'about:blank';
  }
  document.querySelectorAll('.pop').forEach((p) => p.addEventListener('click', (e) => {
    if (e.target === p || e.target.closest('[data-fechar]')) fecharTudo();
  }));

  // ---------- descanso: apagar o ecrã quando o PC de jogos desliga ----------
  // Num browser normal fica tudo preto (num ecrã OLED é quase como desligado).
  // No Fully Kiosk (com a interface JavaScript ligada) desliga mesmo o ecrã.
  let pcEstavaLigado = null;
  let apagarEm = 0;
  function adormecer() {
    $('descanso').classList.add('ativo');
    try { window.DashApp?.turnScreenOff(); } catch { /* sem a app Android */ }
    try { window.fully?.turnScreenOff?.(); } catch { /* sem Fully Kiosk */ }
  }
  function acordar(irParaPc) {
    $('descanso').classList.remove('ativo');
    try { window.DashApp?.turnScreenOn(); } catch { /* sem a app Android */ }
    try { window.fully?.turnScreenOn?.(); } catch { /* sem Fully Kiosk */ }
    if (irParaPc) {
      // vai para a página que tem o botão "Ligar o PC"
      const pi = CONFIG.paginas.findIndex((p) => !p.so_apresentacao && p.widgets.some((w) => w.tipo === 'pc_ligar'));
      const i = [...pag.children].findIndex((sec) => +sec.dataset.pi === pi);
      if (i >= 0) irPara(i, false);
    }
  }
  $('descanso').addEventListener('click', () => acordar(true));
  function verDescanso() {
    const D = CONFIG?.descanso;
    if (!D?.ativo || EDITOR || !ESTADO.gaming) return;
    const on = !!ESTADO.gaming.online;
    if (pcEstavaLigado === true && !on) apagarEm = Date.now() + (Number(D.minutos) || 0) * 60000;
    if (on) {
      apagarEm = 0;
      if ($('descanso').classList.contains('ativo')) acordar(false);
    }
    if (apagarEm && Date.now() >= apagarEm) { apagarEm = 0; adormecer(); }
    pcEstavaLigado = on;
  }
  setInterval(verDescanso, 5000);

  // ---------- editor: arrastar e redimensionar ----------
  if (EDITOR) {
    let acao = null; // { modo: 'mover'|'tamanho', el, i, w, inicio, ... }

    const celula = (grelha, x, y) => {
      const r = grelha.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(grelha).columnGap) || 0;
      const { colunas, linhas } = L();
      const cw = (r.width - gap * (colunas - 1)) / colunas;
      const ch = (r.height - gap * (linhas - 1)) / linhas;
      return { cx: Math.floor((x - r.left) / (cw + gap)), cy: Math.floor((y - r.top) / (ch + gap)) };
    };

    pag.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.w');
      if (!el) return;
      e.preventDefault();
      const pi = +el.dataset.p, i = +el.dataset.i;
      const w = CONFIG.paginas[pi].widgets[i];
      const grelha = el.parentElement;
      // bloco selecionado: mover uma parte pela moldura ou mudar o tamanho pelo canto
      const moldura = e.target.closest('.molduraParte');
      if (moldura && el.classList.contains('selecionado')) {
        const k = +moldura.dataset.parte;
        const m = montados.find((x) => x.el === el);
        // primeira vez: passa o bloco para o modo livre com as caixas tal como estão agora
        if (!ehLivre(m)) m.w.conteudo = { ...(m.w.conteudo || {}), caixas: caixasAtuais(m) };
        const caixas = { ...m.w.conteudo.caixas };
        if (!caixas[k]) caixas[k] = [0.05, 0.05, 0.9, 0.3];
        m.w.conteudo = { ...m.w.conteudo, caixas };
        acao = { modo: e.target.closest('.cantoParte') ? 'parteTamanho' : 'parteMover', el, i, pi, m, k, x0: e.clientX, y0: e.clientY, b0: caixas[k], mexeu: false };
        el.setPointerCapture(e.pointerId);
        return;
      }
      const c = celula(grelha, e.clientX, e.clientY);
      acao = {
        modo: e.target.closest('.pega') ? 'tamanho' : 'mover',
        el, i, pi, grelha, x: w.x, y: w.y, w: w.w, h: w.h,
        dx: c.cx - w.x, dy: c.cy - w.y, mexeu: false
      };
      el.setPointerCapture(e.pointerId);
      el.classList.add('arrastar');
    });

    pag.addEventListener('pointermove', (e) => {
      if (!acao) return;
      if (acao.modo === 'parteMover' || acao.modo === 'parteTamanho') {
        const { el, m, k, b0 } = acao;
        const r3 = (v) => Math.round(v * 1000) / 1000;
        const dx = (e.clientX - acao.x0) / el.clientWidth, dy = (e.clientY - acao.y0) / el.clientHeight;
        if (Math.abs(e.clientX - acao.x0) + Math.abs(e.clientY - acao.y0) > 3) acao.mexeu = true;
        let [x, y, w, h] = b0;
        if (acao.modo === 'parteMover') {
          x = Math.max(0, Math.min(1 - w, x + dx));
          y = Math.max(0, Math.min(1 - h, y + dy));
        } else {
          w = Math.max(0.05, Math.min(1 - x, w + dx));
          h = Math.max(0.05, Math.min(1 - y, h + dy));
        }
        m.w.conteudo = { ...m.w.conteudo, caixas: { ...m.w.conteudo.caixas, [k]: [r3(x), r3(y), r3(w), r3(h)] } };
        m.assinatura = '';
        ajustar(m);
        return;
      }
      const { colunas, linhas } = L();
      const ws = CONFIG.paginas[acao.pi].widgets;
      const c = celula(acao.grelha, e.clientX, e.clientY);
      let { x, y, w, h } = acao;
      if (acao.modo === 'mover') {
        x = Math.max(0, Math.min(colunas - w, c.cx - acao.dx));
        y = Math.max(0, Math.min(linhas - h, c.cy - acao.dy));
      } else {
        w = Math.max(1, Math.min(colunas - x, c.cx - x + 1));
        h = Math.max(1, Math.min(linhas - y, c.cy - y + 1));
      }
      if ((x !== acao.x || y !== acao.y || w !== acao.w || h !== acao.h) && window.GRELHA.cabe(ws, acao.i, x, y, w, h, colunas)) {
        Object.assign(acao, { x, y, w, h, mexeu: true });
        acao.el.style.gridColumn = `${x + 1} / span ${w}`;
        acao.el.style.gridRow = `${y + 1} / span ${h}`;
      }
    });

    const largar = () => {
      if (!acao) return;
      if (acao.modo === 'parteMover' || acao.modo === 'parteTamanho') {
        const { i, k, mexeu, m } = acao;
        acao = null;
        if (mexeu) parent.postMessage({ tipo: 'caixas', i, parte: k, caixas: m.w.conteudo.caixas }, location.origin);
        else parent.postMessage({ tipo: 'camada', i, parte: k }, location.origin);
        return;
      }
      acao.el.classList.remove('arrastar');
      const { i, x, y, w, h, mexeu } = acao;
      acao = null;
      if (mexeu) parent.postMessage({ tipo: 'alterar', i, x, y, w, h }, location.origin);
      else parent.postMessage({ tipo: 'selecionar', i }, location.origin);
    };
    pag.addEventListener('pointerup', largar);
    pag.addEventListener('pointercancel', largar);

    addEventListener('message', (e) => {
      if (e.origin !== location.origin) return;
      const m = e.data;
      if (m?.tipo !== 'editor') return;
      CONFIG = m.config;
      paginaEditor = m.pagina ?? 0;
      selecionado = m.selecionado ?? -1;
      aplicarAparencia();
      montar();
      pag.scrollLeft = 0;
    });
    parent.postMessage({ tipo: 'pronto' }, location.origin);
  }

  // ---------- ligação ao servidor ----------
  // Diz ao servidor o tamanho do ecrã, para a pré-visualização do admin ficar igual ao telemóvel
  let ligacao = null;
  let versao = null;
  function enviarEcra(ws = ligacao) {
    if (ws?.readyState === 1) ws.send(JSON.stringify({ tipo: 'ecra', largura: innerWidth, altura: innerHeight, densidade: devicePixelRatio || 1, app: !!window.DashApp, versao, navegador: navigator.userAgent }));
  }
  let tEcra = 0;
  addEventListener('resize', () => { clearTimeout(tEcra); tEcra = setTimeout(() => enviarEcra(), 1500); });

  function ligar() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => {
      $('desligado').hidden = true;
      if (!EDITOR) enviarEcra(ws);
    };
    ligacao = ws;
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      // No editor a configuração vem do admin (com as alterações ainda por guardar)
      // Depois de uma atualização do servidor, recarrega para usar os ficheiros novos
      if (m.tipo === 'versao') {
        if (versao && versao !== m.versao) { location.reload(); return; }
        versao = m.versao;
        if (!EDITOR) enviarEcra(ws);
      }
      if (m.tipo === 'config' && !EDITOR) { CONFIG = m.config; aplicarAparencia(); montar(); }
      if (m.tipo === 'estado') { ESTADO = m.estado; atualizar(); verDescanso(); }
    };
    ws.onclose = () => { if (!EDITOR) $('desligado').hidden = false; setTimeout(ligar, 3000); };
  }
  ligar();

  if (EDITOR) return;

  // ---------- ecrã inteiro ----------
  // O browser só deixa depois de um toque, por isso pede-se no primeiro toque
  const btnEcra = $('ecraInteiro');
  const podeEcra = !!document.documentElement.requestFullscreen;
  const emApp = !!window.DashApp || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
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

  // Mantém o ecrã ligado (quando o browser deixa; na app Android e no Fully Kiosk já está tratado)
  async function manterAcordado() {
    try { await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) manterAcordado(); });
  manterAcordado();
})();
