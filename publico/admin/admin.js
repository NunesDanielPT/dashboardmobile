// Painel de admin: menu lateral, editor visual do ecrã e formulários de configuração.
// Nada é gravado até carregar em "Guardar".
(() => {
  const $ = (id) => document.getElementById(id);
  const { esc } = window.UTIL;
  let C = null;
  let METRICAS = {};
  let sujo = false;

  const HORAS = [[1, '1 hora'], [6, '6 horas'], [12, '12 horas'], [24, '24 horas'], [48, '2 dias'], [168, '7 dias'], [720, '30 dias']];
  const ROTULOS = { servidor: 'Servidor (/proc e /sys)', stacks: 'Stacks (Docker)', tempo: 'Tempo (Open-Meteo)', sala: 'Sensor da sala (ESP32)', gaming: 'PC de jogos', musica: 'Música (Spotify / Sonos)', agenda: 'Calendário', cameras: 'Câmaras (go2rtc)', wol: 'Ligar o PC (Wake-on-LAN)' };
  const TITULOS = {};
  document.querySelectorAll('#menu a').forEach((a) => (TITULOS[a.hash.slice(1)] = a.firstChild.textContent.trim()));

  function alterado() {
    sujo = true;
    $('porGuardar').hidden = false;
  }
  addEventListener('beforeunload', (e) => { if (sujo) e.preventDefault(); });

  // ---------- navegação ----------
  function mostrarSecao() {
    const id = location.hash.slice(1) || 'ecra';
    const sec = document.getElementById(id) ? id : 'ecra';
    document.querySelectorAll('main>section').forEach((s) => s.classList.toggle('visivel', s.id === sec));
    document.querySelectorAll('#menu a').forEach((a) => a.classList.toggle('ativo', a.hash === '#' + sec));
    $('titulo').textContent = TITULOS[sec] || '';
    if (sec === 'ecra') requestAnimationFrame(escalarPrevia);
    scrollTo(0, 0);
  }
  addEventListener('hashchange', mostrarSecao);

  // ---------- campos simples ligados por id "secção.campo" ----------
  const obter = (caminho) => caminho.split('.').reduce((o, k) => o?.[k], C);
  const definir = (caminho, v) => {
    const ks = caminho.split('.');
    const ult = ks.pop();
    ks.reduce((o, k) => (o[k] ??= {}), C)[ult] = v;
  };
  function ligarCampos() {
    document.querySelectorAll('input[id*="."]').forEach((el) => {
      const v = obter(el.id);
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
      el.oninput = () => {
        definir(el.id, el.type === 'checkbox' ? el.checked : el.type === 'number' || el.type === 'range' ? Number(el.value) : el.value);
        mostrarValores();
        alterado();
        if (el.id === 'layout.previa_auto') verEcra();
        if (el.id.startsWith('aparencia.') || el.id.startsWith('layout.') || el.id === 'geral.nome') { escalarPrevia(); enviarPrevia(); }
      };
    });
    mostrarValores();
  }
  function mostrarValores() {
    $('velOut').textContent = `${C.aparencia.velocidade}×`;
    $('espOut').textContent = `${C.aparencia.espaco ?? 8} px`;
    $('canOut').textContent = `${C.aparencia.cantos ?? 16} px`;
    $('opaOut').textContent = `${C.aparencia.opacidade ?? 100}%`;
    $('desOut').textContent = `${C.aparencia.desfoque ?? 0} px`;
  }

  // ---------- aparência ----------
  // Pré-visualização em miniatura de cada tema
  function estiloMini(t, cor) {
    if (t.estilo === 'contorno') return `background:transparent;border:2px solid ${cor};box-shadow:0 0 8px ${cor}`;
    if (t.estilo === 'vidro') return `background:${cor}44;border:1px solid #ffffff33`;
    if (t.estilo === 'vidro-claro') return `background:#f5f5f7cc;border-top:3px solid ${cor}`;
    if (t.estilo === 'vidro-escuro') return `background:#16182acc;border:1px solid #ffffff22;border-top:3px solid ${cor}`;
    if (t.estilo === 'minimal') return `background:#141418;border-left:3px solid ${cor}`;
    if (t.estilo === 'gradiente') return `background:linear-gradient(140deg,${cor},#00000088)`;
    return `background:${cor}`;
  }
  function desenharTemas() {
    for (const t of Object.values(window.TEMAS)) window.carregarFonte(t.fonte);
    $('temas').innerHTML = Object.entries(window.TEMAS).map(([k, t]) => {
      const p = t.paleta.length ? t.paleta : ['#2563eb', '#ea580c', '#16a34a'];
      const fundoCartao = t.fundo === 'macos' ? 'linear-gradient(135deg,#1e3a8a,#6d28d9,#be185d)' : t.fundo === 'aurora' ? 'radial-gradient(circle at 30% 30%,#3b4cca,#05060f 70%)' : t.base;
      return `<button class="tema ${C.aparencia.tema === k ? 'ativo' : ''}" data-tema="${k}" style="--base:${fundoCartao};${t.estilo === 'claro' && t.base > '#8' ? 'color:#17171c' : ''}">
        <span class="mini3">${[0, 1, 2].map((i) => `<i style="${estiloMini(t, p[i % p.length])}"></i>`).join('')}</span>
        <b style="font-family:'${t.fonte}'">${esc(t.nome)}</b></button>`;
    }).join('');
  }
  // ---------- os meus temas ----------
  // Guarda a aparência e, de cada bloco, a cor e o conteúdo (tamanhos, alinhamento)
  function retratoAtual(nome, id) {
    return {
      id: id || 't' + Date.now().toString(36),
      nome,
      quando: Date.now(),
      aparencia: structuredClone(C.aparencia),
      blocos: C.paginas.map((p) => p.widgets.map((w) => ({ tipo: w.tipo, cor: w.cor ?? null, conteudo: w.conteudo ?? null })))
    };
  }
  function aplicarRetrato(t) {
    C.aparencia = { ...C.aparencia, ...structuredClone(t.aparencia) };
    // cor e conteúdo voltam para os blocos que ainda estão no mesmo sítio e são do mesmo tipo
    (t.blocos || []).forEach((lista, pi) => lista.forEach((b, wi) => {
      const w = C.paginas[pi]?.widgets[wi];
      if (!w || w.tipo !== b.tipo) return;
      if (b.cor) w.cor = b.cor; else delete w.cor;
      if (b.conteudo) w.conteudo = structuredClone(b.conteudo); else delete w.conteudo;
    }));
  }
  function guardarAutomatico() {
    C.temas_meus = (C.temas_meus || []).filter((t) => t.id !== 'auto');
    C.temas_meus.unshift(retratoAtual('Antes da última mudança (automático)', 'auto'));
  }
  function desenharTemasMeus() {
    const L = C.temas_meus || [];
    $('temasMeus').innerHTML = L.length ? L.map((t) => {
      const p = t.aparencia.paleta?.length ? t.aparencia.paleta : ['#2563eb', '#ea580c', '#16a34a', '#7c3aed'];
      return `<div class="temaMeu" data-id="${esc(t.id)}">
        <div class="cab"><span class="amostra" style="--base:${esc(t.aparencia.base || '#0a0a10')}">${p.slice(0, 5).map((c) => `<i style="background:${esc(c)}"></i>`).join('')}</span>
          <div><b>${esc(t.nome)}</b><small>${esc(window.TEMAS[t.aparencia.tema]?.nome || 'Personalizado')} · ${new Date(t.quando).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}</small></div></div>
        <div class="botoes"><button class="mini" data-acao="aplicar">Usar</button>${t.id === 'auto' ? '' : '<button class="mini" data-acao="atualizar">Substituir pelo atual</button>'}<button class="mini perigo" data-acao="apagar">Apagar</button></div>
      </div>`;
    }).join('') : '<p class="semTemas">Ainda não guardaste nenhum tema.</p>';
  }
  $('guardarTemaMeu').onclick = () => {
    const nome = $('nomeTemaMeu').value.trim() || `${window.TEMAS[C.aparencia.tema]?.nome || 'Tema'} (meu)`;
    C.temas_meus = [...(C.temas_meus || []), retratoAtual(nome)];
    $('nomeTemaMeu').value = '';
    desenharTemasMeus(); alterado();
    aviso(`Tema “${nome}” guardado. Carrega em Guardar.`);
  };
  $('temasMeus').onclick = (e) => {
    const b = e.target.closest('button[data-acao]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const t = (C.temas_meus || []).find((x) => x.id === id);
    if (!t) return;
    if (b.dataset.acao === 'aplicar') {
      const copia = structuredClone(t);
      if (id !== 'auto') guardarAutomatico();
      aplicarRetrato(copia);
      ligarCampos(); desenharAparencia(); desenharPainel(); enviarPrevia();
      aviso(`A usar “${t.nome}”. Carrega em Guardar.`);
    }
    if (b.dataset.acao === 'atualizar') Object.assign(t, retratoAtual(t.nome, t.id));
    if (b.dataset.acao === 'apagar') C.temas_meus = C.temas_meus.filter((x) => x.id !== id);
    desenharTemasMeus(); alterado();
  };

  $('temas').onclick = (e) => {
    const k = e.target.closest('[data-tema]')?.dataset.tema;
    if (!k) return;
    guardarAutomatico();
    desenharTemasMeus();
    const t = window.TEMAS[k];
    Object.assign(C.aparencia, { tema: k, fonte: t.fonte, estilo: t.estilo, fundo: t.fundo, base: t.base, paleta: [...t.paleta], cantos: t.cantos, espaco: t.espaco, cor: t.cor, opacidade: t.opacidade ?? 100, desfoque: t.desfoque ?? 0 });
    if ($('temaTirarCores').checked) for (const p of C.paginas) for (const w of p.widgets) delete w.cor;
    ligarCampos(); desenharAparencia(); desenharPainel(); alterado(); enviarPrevia();
    aviso(`Tema “${t.nome}” aplicado. Vê no Ecrã e carrega em Guardar.`);
  };

  function desenharAparencia() {
    desenharTemas();
    desenharTemasMeus();
    $('selFonte').innerHTML = Object.keys(window.FONTES).map((f) => `<option ${f === (C.aparencia.fonte || 'Sora') ? 'selected' : ''}>${f}</option>`).join('');
    $('selEstilo').innerHTML = window.ESTILOS.map(([k, n]) => `<option value="${k}" ${k === (C.aparencia.estilo || 'solido') ? 'selected' : ''}>${n}</option>`).join('');
    $('fundos').innerHTML = window.FUNDOS.map(([k, n]) => `<button data-k="${k}" class="${C.aparencia.fundo === k ? 'ativo' : ''}">${n}</button>`).join('');
    const opc = (max, sel) => Array.from({ length: max }, (_, i) => `<option ${i + 1 === sel ? 'selected' : ''}>${i + 1}</option>`).join('');
    $('layoutCols').innerHTML = opc(8, C.layout.colunas);
    $('layoutLinhas').innerHTML = opc(5, C.layout.linhas);
  }
  $('selFonte').onchange = (e) => { C.aparencia.fonte = e.target.value; alterado(); enviarPrevia(); };
  $('selEstilo').onchange = (e) => { C.aparencia.estilo = e.target.value; alterado(); enviarPrevia(); };
  $('fundos').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { C.aparencia.fundo = k; desenharAparencia(); alterado(); enviarPrevia(); } };
  $('layoutCols').onchange = (e) => { C.layout.colunas = +e.target.value; normalizarTudo(); alterado(); enviarPrevia(); desenharPainel(); };
  $('layoutLinhas').onchange = (e) => { C.layout.linhas = +e.target.value; alterado(); enviarPrevia(); };

  // ---------- editor visual ----------
  let pagina = 0;
  let sel = -1;
  let celulaLivre = null; // célula escolhida ao tocar num "+"
  const previa = $('previa');
  const W = () => C.paginas[pagina].widgets;

  const idCamera = (nome) => String(nome || 'camara').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'camara';

  function normalizarTudo() {
    for (const p of C.paginas) window.GRELHA.normalizar(p, C.layout.colunas);
  }

  // Tamanho do ecrã que o telemóvel enviou ao servidor
  let ecra = null;
  const chromeVersao = (e) => (e?.navegador || '').match(/Chrome\/(\d+)/)?.[1] || '';
  async function verEcra() {
    try { ecra = await (await fetch('/api/admin/ecra')).json(); } catch { ecra = null; }
    const auto = C?.layout.previa_auto !== false;
    $('ecraDetetado').innerHTML = ecra
      ? `Telemóvel detetado: <b>${ecra.largura} × ${ecra.altura}</b> píxeis do browser${ecra.densidade > 1 ? ` (ecrã real ≈ ${Math.round(ecra.largura * ecra.densidade)} × ${Math.round(ecra.altura * ecra.densidade)}, densidade ${String(Math.round(ecra.densidade * 100) / 100).replace('.', ',')})` : ''}${ecra.app ? ' · app Android' : ''}${chromeVersao(ecra) ? ` · Chrome/WebView ${chromeVersao(ecra)}` : ''} · ${ecra.ip || ''}${ecra.atual === false ? '<br><span style="color:#fbbf24">O telemóvel está com uma versão antiga do dashboard: recarrega a página no telemóvel (ou fecha e abre a app).</span>' : ''}`
      : 'Ainda não detetado: abre o dashboard no telemóvel e volta aqui.';
    $('previaManual').hidden = auto;
    $('avisoVersao').hidden = !(ecra && ecra.atual === false);
    $('avisoVersao').textContent = 'O telemóvel está com uma versão antiga do dashboard, por isso pode ficar diferente desta pré-visualização. Recarrega a página no telemóvel (ou fecha e abre a app).';
    escalarPrevia();
  }
  setInterval(verEcra, 15000);

  // A pré-visualização tem o tamanho real do ecrã do telemóvel e é encolhida para caber
  function escalarPrevia() {
    const caixa = $('telemovel');
    const auto = C?.layout.previa_auto !== false && ecra;
    const l = auto ? ecra.largura : C?.layout.previa_l || 780;
    const a = auto ? ecra.altura : C?.layout.previa_a || 360;
    const disponivel = caixa.clientWidth - 28;
    if (disponivel <= 0) return;
    const k = Math.min(1.6, disponivel / l);
    previa.style.width = l + 'px';
    previa.style.height = a + 'px';
    previa.style.transform = `scale(${k})`;
    caixa.style.height = a * k + 28 + 'px';
  }
  new ResizeObserver(escalarPrevia).observe($('telemovel'));

  function enviarPrevia() {
    if (!C || !previa.contentWindow) return;
    const config = structuredClone(C);
    config.cameras = { go2rtc_publico: C.cameras.go2rtc_publico, lista: C.cameras.lista.map((c) => ({ nome: c.nome, id: idCamera(c.nome) })) };
    delete config.calendario;
    previa.contentWindow.postMessage({ tipo: 'editor', config, pagina, selecionado: sel }, location.origin);
  }

  addEventListener('message', (e) => {
    if (e.origin !== location.origin || !C) return;
    const m = e.data;
    if (m.tipo === 'pronto') enviarPrevia();
    if (m.tipo === 'selecionar') { if (sel !== m.i) parteFoco = -1; sel = m.i; celulaLivre = null; desenharPainel(); enviarPrevia(); }
    if (m.tipo === 'alterar') {
      Object.assign(W()[m.i], { x: m.x, y: m.y, w: m.w, h: m.h });
      sel = m.i; celulaLivre = null; alterado(); desenharPainel(); enviarPrevia();
    }
    if (m.tipo === 'parte' && W()[m.i]) {
      sel = m.i; parteFoco = m.parte;
      mudarConteudo(W()[m.i], (c) => { c.pos = { ...(c.pos || {}), [m.parte]: m.pos }; });
    }
    if (m.tipo === 'camada' && W()[m.i]) {
      sel = m.i; parteFoco = m.parte; desenharPainel();
      document.querySelector(`[data-camada="${m.parte}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    if (m.tipo === 'vazia') { sel = -1; celulaLivre = { x: m.x, y: m.y }; desenharPainel(); enviarPrevia(); }
  });

  function desenharSeparadores() {
    $('separadores').innerHTML = C.paginas.map((p, i) => `<button data-i="${i}" class="${i === pagina ? 'ativo' : ''}">${esc(p.nome || 'Sem nome')}</button>`).join('') +
      '<button class="nova" data-nova>+ Página</button>';
    $('nomePagina').value = C.paginas[pagina].nome;
  }
  $('separadores').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-nova')) {
      C.paginas.push({ nome: 'Nova página', widgets: [] });
      pagina = C.paginas.length - 1;
      alterado();
    } else {
      pagina = +b.dataset.i;
    }
    sel = -1; celulaLivre = null;
    desenharSeparadores(); desenharPainel(); enviarPrevia();
  };
  $('nomePagina').oninput = (e) => { C.paginas[pagina].nome = e.target.value; alterado(); desenharSeparadores(); enviarPrevia(); };
  const moverPagina = (d) => {
    const j = pagina + d;
    if (j < 0 || j >= C.paginas.length) return;
    [C.paginas[pagina], C.paginas[j]] = [C.paginas[j], C.paginas[pagina]];
    pagina = j; alterado(); desenharSeparadores(); enviarPrevia();
  };
  $('pagEsq').onclick = () => moverPagina(-1);
  $('pagDir').onclick = () => moverPagina(1);
  $('pagApagar').onclick = () => {
    if (C.paginas.length <= 1) return aviso('Tem de haver pelo menos uma página', true);
    if ($('pagApagar').dataset.confirmar !== '1') {
      $('pagApagar').dataset.confirmar = '1';
      $('pagApagar').textContent = 'Carrega outra vez para apagar';
      setTimeout(() => { $('pagApagar').dataset.confirmar = ''; $('pagApagar').textContent = 'Apagar página'; }, 3000);
      return;
    }
    C.paginas.splice(pagina, 1);
    pagina = Math.max(0, pagina - 1); sel = -1;
    $('pagApagar').dataset.confirmar = ''; $('pagApagar').textContent = 'Apagar página';
    alterado(); desenharSeparadores(); desenharPainel(); enviarPrevia();
  };

  // Painel da direita: catálogo (nada selecionado) ou propriedades do bloco selecionado
  // ---------- camadas (partes de um bloco) ----------
  let parteFoco = -1;
  const partesDe = (def) => def.partes || [['Título', '.rot'], ['Número principal', '.valor'], ['Texto', '.sec']];
  function ordemCamadas(w) {
    const n = partesDe(window.WIDGETS[w.tipo]).length;
    const o = (w.conteudo?.ordem || []).filter((i) => Number.isInteger(i) && i >= 0 && i < n);
    for (let i = 0; i < n; i++) if (!o.includes(i)) o.push(i);
    return o;
  }
  function mudarConteudo(w, mudar) {
    const c = structuredClone(w.conteudo || {});
    mudar(c);
    w.conteudo = c;
    alterado(); desenharPainel(); enviarPrevia();
  }

  function desenharPainel() {
    const p = $('painel');
    const w = W()[sel];
    if (!w) {
      p.innerHTML = `<div class="cab"><h2>Adicionar widget</h2></div>
        <p class="sub">${celulaLivre ? 'Vai ser colocado no espaço que escolheste.' : 'Toca num “+” da pré-visualização para escolher o sítio, ou adiciona no primeiro espaço livre.'}</p>
        <div class="catalogo">${Object.entries(window.WIDGETS).map(([k, d]) =>
          `<button data-tipo="${k}" style="--c:${d.cor}">${esc(d.nome)}<small>${d.w}×${d.h}</small></button>`).join('')}</div>`;
      return;
    }
    const def = window.WIDGETS[w.tipo];
    const cor = window.corDoBloco(w, def, C.aparencia, sel + pagina * 3);
    const c = w.conteudo || {};
    const seg = (campo, opcoes, atual) => `<div class="opcoes" data-seg="${campo}">${opcoes.map(([v, n]) => `<button data-v="${v}" class="${String(atual) === String(v) ? 'ativo' : ''}">${n}</button>`).join('')}</div>`;
    const pct = (v) => Math.round((v || 1) * 100);
    const { colunas, linhas } = C.layout;
    let opcao = '';
    if (def.opcao === 'camara') {
      opcao = `<label>Câmara<select data-campo="opcao">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
        `<option value="${i}" ${i === (w.opcao ?? 0) ? 'selected' : ''}>${esc(C.cameras.lista[i]?.nome || `Câmara ${i + 1} (por configurar)`)}</option>`).join('')}</select></label>`;
    }
    if (def.opcao === 'metrica') {
      opcao = `<label>O que mostrar<select data-campo="metrica">${Object.entries(METRICAS).map(([k, m]) =>
        `<option value="${k}" ${k === w.opcao ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select></label>
        <label>Período<select data-campo="horas">${HORAS.map(([h, n]) => `<option value="${h}" ${h === (w.horas || 24) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    }
    p.innerHTML = `<div class="cab"><h2>${esc(def.nome)}</h2><button class="mini" data-acao="fechar" aria-label="Fechar">✕</button></div>
      <label>Tipo<select data-campo="tipo">${Object.entries(window.WIDGETS).map(([k, d]) => `<option value="${k}" ${k === w.tipo ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}</select></label>
      <label>Título (vazio = automático)<input data-campo="titulo" value="${esc(w.titulo || '')}" placeholder="Automático"></label>
      ${opcao}
      <div><span class="rot">Cor</span><div class="cores">${window.CORES_MOSAICO.map((c) =>
        `<button data-cor="${c}" class="${c === cor ? 'ativo' : ''}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}
        <button class="padrao" data-cor="">Cor do tema</button><input type="color" data-campo="corLivre" value="${cor}" aria-label="Outra cor" style="grid-column:span 4;width:100%"></div></div>
      <div class="conteudo3"><span class="rot" style="margin:0">Conteúdo do bloco</span>
        <p class="dica">Camadas: a de cima fica à frente. Arrasta-as na lista para mudar a ordem. Na pré-visualização, arrasta cada parte para onde quiseres dentro do bloco (podem ficar umas por cima das outras).</p>
        <div class="camadas" data-camadas>${ordemCamadas(w).map((i) => {
          const nome = partesDe(def)[i][0];
          const mexida = !!c.pos?.[i];
          const olho = c.oculto?.[i]
            ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18M10.6 6.2A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.5 7.6C4 9.3 2.5 12 2.5 12S6 18 12 18c1.6 0 3-.4 4.2-1"/></svg>'
            : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/></svg>';
          return `<div class="camada${c.oculto?.[i] ? ' escondida' : ''}${parteFoco === i ? ' foco' : ''}" draggable="true" data-camada="${i}">
            <div class="camadaTopo"><span class="pegaCamada" aria-hidden="true">⋮⋮</span><b title="${esc(nome)}">${esc(nome)}</b>
              <button class="mini" data-acao="subir" data-i="${i}" title="Para a frente" aria-label="Para a frente">↑</button>
              <button class="mini" data-acao="descer" data-i="${i}" title="Para trás" aria-label="Para trás">↓</button>
              <button class="mini" data-acao="ver" data-i="${i}" title="${c.oculto?.[i] ? 'Mostrar' : 'Esconder'}" aria-label="${c.oculto?.[i] ? 'Mostrar' : 'Esconder'}">${olho}</button>
              ${mexida ? `<button class="mini" data-acao="sitio" data-i="${i}" title="Voltar ao sítio normal" aria-label="Voltar ao sítio normal">↺</button>` : ''}</div>
            <div class="tamLinha"><input type="range" min="0.3" max="2.5" step="0.05" value="${c.tam?.[i] || 1}" data-tam="${i}" aria-label="Tamanho: ${esc(nome)}"><output>${pct(c.tam?.[i])}%</output></div>
          </div>`;
        }).join('')}</div>
        <div><span class="rot">Alinhar na horizontal</span>${seg('h', [['esq', 'Esquerda'], ['centro', 'Centro'], ['dir', 'Direita']], c.h || 'esq')}</div>
        <div><span class="rot">Alinhar na vertical</span>${seg('v', [['auto', 'Normal'], ['topo', 'Cima'], ['meio', 'Meio'], ['fundo', 'Baixo']], c.v || 'auto')}</div>
        <label class="check"><input type="checkbox" data-conteudo="titulo" ${c.titulo === false ? '' : 'checked'}> Mostrar o título</label>
        <label class="check"><input type="checkbox" data-conteudo="grafico" ${c.grafico === false ? '' : 'checked'}> Mostrar o gráfico (quando há)</label>
        <button class="mini" data-acao="reporConteudo">Repor como estava</button>
      </div>
      <div><span class="rot">Tamanho (colunas × linhas)</span><div class="tamanho">
        <select data-campo="w" aria-label="Largura">${Array.from({ length: colunas }, (_, i) => `<option ${i + 1 === w.w ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
        <select data-campo="h" aria-label="Altura">${Array.from({ length: linhas }, (_, i) => `<option ${i + 1 === w.h ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div></div>
      <div class="acoesW"><button class="mini" data-acao="duplicar">Duplicar</button><button class="mini perigo" data-acao="remover">Remover</button></div>`;
  }

  function adicionar(tipo) {
    const def = window.WIDGETS[tipo];
    const ws = W();
    const { colunas, linhas } = C.layout;
    let pos = null, w = def.w, h = def.h;
    if (celulaLivre) {
      // tenta o tamanho padrão no sítio escolhido, depois tamanhos mais pequenos
      for (const [a, b] of [[w, h], [w, 1], [1, h], [1, 1]]) {
        if (window.GRELHA.cabe(ws, -1, celulaLivre.x, celulaLivre.y, a, b, colunas) && celulaLivre.y + b <= linhas) { pos = celulaLivre; w = a; h = b; break; }
      }
    }
    if (!pos) {
      for (const [a, b] of [[w, h], [w, 1], [1, 1]]) {
        const l = window.GRELHA.primeiroLivre(ws, a, b, colunas);
        if (l.y + b <= linhas) { pos = l; w = a; h = b; break; }
      }
    }
    if (!pos) return aviso('Esta página está cheia: remove ou encolhe um bloco, ou cria outra página', true);
    const novo = { tipo, x: pos.x, y: pos.y, w, h };
    if (def.opcao === 'camara') novo.opcao = 0;
    if (def.opcao === 'metrica') { novo.opcao = 'sala_t'; novo.horas = 24; }
    ws.push(novo);
    sel = ws.length - 1; celulaLivre = null;
    alterado(); desenharPainel(); enviarPrevia();
  }

  $('painel').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tipo) return adicionar(b.dataset.tipo);
    const w = W()[sel];
    if (b.dataset.cor !== undefined && w) {
      if (b.dataset.cor) w.cor = b.dataset.cor; else delete w.cor;
      alterado(); desenharPainel(); enviarPrevia();
    }
    if (b.dataset.acao === 'fechar') { sel = -1; desenharPainel(); enviarPrevia(); }
    const seg = b.closest('[data-seg]');
    if (seg && w) {
      w.conteudo = { ...(w.conteudo || {}), [seg.dataset.seg]: b.dataset.v };
      alterado(); desenharPainel(); enviarPrevia();
    }
    if (w && ['subir', 'descer'].includes(b.dataset.acao)) {
      const k = +b.dataset.i;
      mudarConteudo(w, (c) => {
        const o = ordemCamadas(w), j = o.indexOf(k), n = j + (b.dataset.acao === 'subir' ? -1 : 1);
        if (n < 0 || n >= o.length) return;
        [o[j], o[n]] = [o[n], o[j]];
        c.ordem = o;
      });
      return;
    }
    if (w && b.dataset.acao === 'ver') {
      const k = +b.dataset.i;
      mudarConteudo(w, (c) => { c.oculto = { ...(c.oculto || {}) }; if (c.oculto[k]) delete c.oculto[k]; else c.oculto[k] = true; });
      return;
    }
    if (w && b.dataset.acao === 'sitio') {
      const k = +b.dataset.i;
      mudarConteudo(w, (c) => { if (c.pos) delete c.pos[k]; });
      return;
    }
    if (b.dataset.acao === 'reporConteudo' && w) { delete w.conteudo; alterado(); desenharPainel(); enviarPrevia(); }
    if (b.dataset.acao === 'remover') { W().splice(sel, 1); sel = -1; alterado(); desenharPainel(); enviarPrevia(); }
    if (b.dataset.acao === 'duplicar' && w) {
      const l = window.GRELHA.primeiroLivre(W(), w.w, w.h, C.layout.colunas);
      if (l.y + w.h > C.layout.linhas) return aviso('Não há espaço nesta página para duplicar', true);
      W().push({ ...structuredClone(w), ...l });
      sel = W().length - 1; alterado(); desenharPainel(); enviarPrevia();
    }
  });
  // arrastar as camadas na lista para mudar a ordem
  let camadaArrastada = null;
  $('painel').addEventListener('dragstart', (e) => {
    const r = e.target.closest?.('[data-camada]');
    if (!r) return;
    camadaArrastada = +r.dataset.camada;
    r.classList.add('aArrastar');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(camadaArrastada));
  });
  $('painel').addEventListener('dragover', (e) => {
    const r = e.target.closest?.('[data-camada]');
    if (!r || camadaArrastada === null) return;
    e.preventDefault();
    document.querySelectorAll('.camada.alvoCima, .camada.alvoBaixo').forEach((x) => x.classList.remove('alvoCima', 'alvoBaixo'));
    const q = r.getBoundingClientRect();
    r.classList.add(e.clientY < q.top + q.height / 2 ? 'alvoCima' : 'alvoBaixo');
  });
  $('painel').addEventListener('drop', (e) => {
    const r = e.target.closest?.('[data-camada]');
    const w = W()[sel];
    if (!r || camadaArrastada === null || !w) return;
    e.preventDefault();
    const destino = +r.dataset.camada, antes = r.classList.contains('alvoCima');
    const k = camadaArrastada;
    camadaArrastada = null;
    if (destino === k) return desenharPainel();
    mudarConteudo(w, (c) => {
      const o = ordemCamadas(w).filter((x) => x !== k);
      o.splice(o.indexOf(destino) + (antes ? 0 : 1), 0, k);
      c.ordem = o;
    });
  });
  $('painel').addEventListener('dragend', () => {
    camadaArrastada = null;
    document.querySelectorAll('.camada.aArrastar, .camada.alvoCima, .camada.alvoBaixo').forEach((x) => x.classList.remove('aArrastar', 'alvoCima', 'alvoBaixo'));
  });

  $('painel').addEventListener('change', (e) => {
    const el = e.target, w = W()[sel];
    if (!w || !el.dataset.campo) return; // os campos de conteúdo são tratados no 'input'
    const c = el.dataset.campo;
    if (c === 'tipo') {
      const def = window.WIDGETS[el.value];
      w.tipo = el.value;
      delete w.opcao; delete w.horas;
      if (def.opcao === 'camara') w.opcao = 0;
      if (def.opcao === 'metrica') { w.opcao = 'sala_t'; w.horas = 24; }
    }
    if (c === 'opcao') w.opcao = Number(el.value);
    if (c === 'metrica') w.opcao = el.value;
    if (c === 'horas') w.horas = Number(el.value);
    if (c === 'corLivre') w.cor = el.value;
    if (c === 'w' || c === 'h') {
      const nw = c === 'w' ? +el.value : w.w, nh = c === 'h' ? +el.value : w.h;
      if (window.GRELHA.cabe(W(), sel, w.x, w.y, nw, nh, C.layout.colunas)) { w.w = nw; w.h = nh; }
      else aviso('Não cabe: há outro bloco no caminho. Arrasta-o primeiro.', true);
    }
    alterado(); desenharPainel(); enviarPrevia();
  });
  $('painel').addEventListener('input', (e) => {
    const w = W()[sel];
    const ti = e.target.dataset.tam;
    if (w && ti !== undefined) {
      const v = Number(e.target.value);
      w.conteudo = { ...(w.conteudo || {}), tam: { ...(w.conteudo?.tam || {}), [ti]: v } };
      e.target.parentElement.querySelector('output').textContent = Math.round(v * 100) + '%';
      alterado(); enviarPrevia();
      return;
    }
    const k = e.target.dataset.conteudo;
    if (w && k) {
      const v = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
      w.conteudo = { ...(w.conteudo || {}), [k]: v };
      if (e.target.type === 'range') e.target.previousElementSibling.textContent = Math.round(v * 100) + '%';
      alterado(); enviarPrevia();
      return;
    }
    if (!w || e.target.dataset.campo !== 'titulo') return;
    if (e.target.value.trim()) w.titulo = e.target.value; else delete w.titulo;
    alterado(); enviarPrevia();
  });

  // ---------- sensor da sala: modo ----------
  function desenharModoSala() {
    const m = C.sala.modo;
    $('modoSala').innerHTML = [['http', 'HTTP (pelo IP do ESP32)'], ['mqtt', 'MQTT (o ESP32 envia)']]
      .map(([k, n]) => `<button data-k="${k}" class="${m === k ? 'ativo' : ''}">${n}</button>`).join('');
    document.querySelectorAll('[data-modo]').forEach((g) => (g.hidden = g.dataset.modo !== m));
  }
  $('modoSala').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { C.sala.modo = k; desenharModoSala(); alterado(); } };

  // ---------- listas (discos, calendários, câmaras) ----------
  function lista(contentor, arr, campos, aoMudar) {
    const desenhar = () => {
      $(contentor).innerHTML = arr.map((item, i) => `<div class="item" data-i="${i}">${campos.map(([k, ph, tipo]) =>
        `<input data-k="${k}" type="${tipo || 'text'}" placeholder="${esc(ph)}" value="${esc(item[k] ?? '')}" aria-label="${esc(ph)}">`).join('')}
        <button class="mini perigo apagar" aria-label="Remover">✕</button></div>`).join('');
    };
    $(contentor).oninput = (e) => {
      const i = +e.target.closest('[data-i]').dataset.i;
      arr[i][e.target.dataset.k] = e.target.value;
      alterado(); aoMudar?.();
    };
    $(contentor).onclick = (e) => {
      if (!e.target.closest('.apagar')) return;
      arr.splice(+e.target.closest('[data-i]').dataset.i, 1);
      desenhar(); alterado(); aoMudar?.();
    };
    desenhar();
    return desenhar;
  }
  const redesenhar = {};
  function desenharListas() {
    redesenhar.discos = lista('discos', C.servidor.discos, [['nome', 'Nome (ex.: Dados)'], ['caminho', 'Caminho (ex.: /mnt/dados)']]);
    redesenhar.cal = lista('calendarios', C.calendario.calendarios, [['nome', 'Nome (ex.: Pessoal)'], ['url', 'Endereço iCal secreto (https://…/basic.ics)', 'password']]);
    redesenhar.cam = lista('listaCameras', C.cameras.lista, [['nome', 'Nome (ex.: Entrada)'], ['rtsp', 'rtsp://utilizador:password@IP:554/…', 'password']], () => { desenharPainel(); enviarPrevia(); });
  }
  $('novoDisco').onclick = () => { C.servidor.discos.push({ nome: '', caminho: '' }); redesenhar.discos(); alterado(); };
  $('novoCal').onclick = () => { C.calendario.calendarios.push({ nome: '', url: '' }); redesenhar.cal(); alterado(); };
  $('novaCam').onclick = () => { C.cameras.lista.push({ nome: '', rtsp: '' }); redesenhar.cam(); alterado(); };

  // ---------- música: fonte e Spotify ----------
  function desenharMusica() {
    const f = C.musica?.fonte || 'auto';
    $('fonteMusica').innerHTML = [['auto', 'Automático (Spotify se estiver a tocar, senão a coluna)'], ['spotify', 'Só Spotify'], ['sonos', 'Só a coluna Sonos']]
      .map(([k, n]) => `<button data-k="${k}" class="${f === k ? 'ativo' : ''}">${n}</button>`).join('');
    $('spRedirectTexto').textContent = C.spotify?.redirect_uri || 'http://127.0.0.1:8090/callback';
  }
  $('fonteMusica').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { C.musica = { ...(C.musica || {}), fonte: k }; desenharMusica(); alterado(); } };
  async function verSpotify() {
    try {
      const s = await (await fetch('/api/admin/spotify')).json();
      $('spotifyEstado').innerHTML = s.ligado
        ? `<span><span class="ponto" style="display:inline-block;margin-right:8px"></span>Ligado à conta <b>${esc(s.conta?.nome || '')}</b>${s.conta && !s.conta.premium ? ' · <span style="color:#fbbf24">sem Premium: só dá para ver o que toca, não para controlar</span>' : ''}</span>`
        : '<span><span class="ponto mal" style="display:inline-block;margin-right:8px"></span>Spotify ainda não está ligado</span>';
    } catch { /* tenta depois */ }
  }
  $('spLigar').onclick = async () => {
    if (sujo) return aviso('Carrega primeiro em Guardar', true);
    try {
      const r = await fetch('/api/admin/spotify/link', { method: 'POST' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      window.open(d.url, '_blank');
    } catch (e) { aviso(e.message, true); }
  };
  $('spConcluir').onclick = async () => {
    try {
      const r = await fetch('/api/admin/spotify/concluir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ colado: $('spColado').value }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      $('spColado').value = '';
      aviso(`Spotify ligado: ${d.conta?.nome || ''}`);
      verSpotify();
    } catch (e) { aviso('Erro: ' + e.message, true); }
  };
  $('spDesligar').onclick = async () => { await fetch('/api/admin/spotify/desligar', { method: 'POST' }); verSpotify(); };

  // ---------- tempo: procurar localidade ----------
  async function procurar() {
    const q = $('procLocal').value.trim();
    if (!q) return;
    $('resultados').innerHTML = '<span class="sub">A procurar…</span>';
    try {
      const r = await (await fetch(`/api/admin/procurar-local?q=${encodeURIComponent(q)}`)).json();
      $('resultados').innerHTML = r.length ? r.map((l, i) => `<button data-i="${i}">${esc(l.nome)} <span class="sub">${esc(l.regiao)} · ${esc(l.pais)}</span></button>`).join('') : '<span class="sub">Nada encontrado</span>';
      $('resultados').onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const l = r[+b.dataset.i];
        C.tempo = { local: l.nome, lat: l.lat, lon: l.lon };
        $('localAtual').textContent = l.nome;
        $('resultados').innerHTML = '<span class="sub">Escolhido. Carrega em Guardar.</span>';
        alterado();
      };
    } catch {
      $('resultados').innerHTML = '<span class="sub">Erro ao procurar. O servidor tem internet?</span>';
    }
  }
  $('procurar').onclick = procurar;
  $('procLocal').onkeydown = (e) => { if (e.key === 'Enter') procurar(); };

  // ---------- estado das ligações ----------
  async function verLigacoes() {
    try {
      const L = await (await fetch('/api/admin/ligacoes')).json();
      let mal = 0;
      $('ligacoes').innerHTML = Object.entries(ROTULOS).map(([k, n]) => {
        const l = L[k];
        if (!l?.ok) mal++;
        return `<div class="lig"><span class="ponto ${l?.ok ? '' : 'mal'}"></span><div><b>${n}</b><span class="msg">${esc(l?.mensagem || 'Ainda sem dados')}</span></div></div>`;
      }).join('');
      $('estadoGeral').classList.toggle('mal', mal > 0);
    } catch { /* tenta outra vez */ }
  }
  setInterval(verLigacoes, 5000);

  // ---------- guardar ----------
  function aviso(txt, erro) {
    $('aviso').textContent = txt;
    $('aviso').className = 'ver' + (erro ? ' erro' : '');
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => ($('aviso').className = ''), 3000);
  }
  async function guardar() {
    try {
      const r = await fetch('/api/admin/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(C) });
      if (!r.ok) throw new Error((await r.json()).erro);
      sujo = false;
      $('porGuardar').hidden = true;
      aviso('Guardado. O telemóvel já atualizou.');
      setTimeout(verLigacoes, 1500);
    } catch (e) {
      aviso('Não foi possível guardar: ' + e.message, true);
    }
  }
  $('guardar').onclick = guardar;
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); guardar(); }
  });

  // ---------- arranque ----------
  (async () => {
    C = await (await fetch('/api/admin/config')).json();
    METRICAS = await (await fetch('/api/historico/metricas')).json().catch(() => ({}));
    C.layout ||= { colunas: 4, linhas: 2, previa_l: 780, previa_a: 360 };
    normalizarTudo();
    ligarCampos();
    desenharAparencia();
    desenharModoSala();
    desenharMusica();
    verSpotify();
    desenharSeparadores();
    desenharPainel();
    desenharListas();
    $('localAtual').textContent = C.tempo.local;
    mostrarSecao();
    await verEcra();
    enviarPrevia();
    verLigacoes();
  })();
})();
