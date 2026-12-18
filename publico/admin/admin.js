// Painel de admin: lê a configuração, deixa editar e guarda no servidor.
(() => {
  const $ = (id) => document.getElementById(id);
  const { esc } = window.UTIL;
  let C = null;
  let METRICAS = {};
  const HORAS = [[1, '1 hora'], [6, '6 horas'], [12, '12 horas'], [24, '24 horas'], [48, '2 dias'], [168, '7 dias'], [720, '30 dias']];

  const FUNDOS = [['aurora', 'Aurora'], ['estrelas', 'Estrelas'], ['ondas', 'Ondas'], ['gradiente', 'Gradiente'], ['solido', 'Sólido']];
  const CORES = ['#7c9cff', '#3ddc97', '#ff7ab6', '#ffb347', '#5ee7ff', '#c39bff', '#ff6b6b', '#e8e8e8'];
  const TAMANHOS = ['1x1', '2x1', '1x2', '2x2'];
  const ROTULOS = { servidor: 'Servidor (/proc e /sys)', stacks: 'Stacks (Docker)', tempo: 'Tempo (Open-Meteo)', sala: 'Sensor da sala (ESP32)', gaming: 'PC de jogos', agenda: 'Calendário', cameras: 'Câmaras (go2rtc)' };

  // ---------- campos simples ligados por id "secção.campo" ----------
  const obter = (caminho) => caminho.split('.').reduce((o, k) => o?.[k], C);
  const definir = (caminho, v) => {
    const ks = caminho.split('.');
    const ult = ks.pop();
    ks.reduce((o, k) => o[k], C)[ult] = v;
  };
  function ligarCampos() {
    document.querySelectorAll('input[id*="."]').forEach((el) => {
      const v = obter(el.id);
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
      el.oninput = () => {
        definir(el.id, el.type === 'checkbox' ? el.checked : el.type === 'number' || el.type === 'range' ? Number(el.value) : el.value);
        mostrarValores();
      };
    });
    mostrarValores();
  }
  function mostrarValores() {
    $('velOut').textContent = `${C.aparencia.velocidade}×`;
    $('desOut').textContent = `${C.aparencia.desfoque} px`;
  }

  // ---------- aparência ----------
  function desenharAparencia() {
    $('fundos').innerHTML = FUNDOS.map(([k, n]) => `<button data-k="${k}" class="${C.aparencia.fundo === k ? 'ativo' : ''}">${n}</button>`).join('');
    $('cores').innerHTML = CORES.map((c) => `<button class="cor ${C.aparencia.cor === c ? 'ativo' : ''}" data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('');
  }
  $('fundos').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { C.aparencia.fundo = k; desenharAparencia(); } };
  $('cores').onclick = (e) => { const c = e.target.closest('button')?.dataset.c; if (c) { C.aparencia.cor = c; document.documentElement.style.setProperty('--ac', c); desenharAparencia(); } };

  // ---------- sensor da sala: modo ----------
  function desenharModoSala() {
    const m = C.sala.modo;
    $('modoSala').innerHTML = [['http', 'HTTP (pelo IP do ESP32)'], ['mqtt', 'MQTT (o ESP32 envia)']]
      .map(([k, n]) => `<button data-k="${k}" class="${m === k ? 'ativo' : ''}">${n}</button>`).join('');
    document.querySelectorAll('[data-modo]').forEach((g) => (g.hidden = g.dataset.modo !== m));
  }
  $('modoSala').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { C.sala.modo = k; desenharModoSala(); } };

  // ---------- páginas e widgets ----------
  const opcoesTipo = (sel) => Object.entries(window.WIDGETS).map(([k, w]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(w.nome)}</option>`).join('');
  const opcoesTam = (sel) => TAMANHOS.map((t) => `<option ${t === sel ? 'selected' : ''}>${t}</option>`).join('');
  const opcoesCam = (sel) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<option value="${i}" ${i === (sel ?? 0) ? 'selected' : ''}>${esc(C.cameras.lista[i]?.nome || `Câmara ${i + 1} (por configurar)`)}</option>`).join('');

  function desenharPaginas() {
    $('listaPaginas').innerHTML = C.paginas.map((p, pi) => `
      <div class="pagina" data-p="${pi}">
        <div class="linha">
          <input value="${esc(p.nome)}" data-acao="nomePag" aria-label="Nome da página">
          <button class="mini" data-acao="pagCima" aria-label="Mover página para a esquerda">←</button>
          <button class="mini" data-acao="pagBaixo" aria-label="Mover página para a direita">→</button>
          <button class="mini apagar" data-acao="pagApagar" aria-label="Apagar página">✕</button>
        </div>
        ${p.widgets.map((w, wi) => `
          <div class="widget" data-w="${wi}">
            <select data-acao="tipo" aria-label="Widget">${opcoesTipo(w.tipo)}</select>
            <select class="tam" data-acao="tam" aria-label="Tamanho">${opcoesTam(w.tamanho)}</select>
            <input class="titulo" data-acao="titulo" value="${esc(w.titulo || '')}" placeholder="Título (opcional)" aria-label="Título do widget">
            ${window.WIDGETS[w.tipo]?.opcao === 'camara' ? `<select data-acao="opcao" aria-label="Qual câmara">${opcoesCam(w.opcao)}</select>` : ''}
            ${window.WIDGETS[w.tipo]?.opcao === 'metrica' ? `<select data-acao="opcao" data-tipo="texto" aria-label="Métrica">${Object.entries(METRICAS).map(([k, m]) => `<option value="${k}" ${k === w.opcao ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select>
              <select data-acao="horas" class="tam" aria-label="Período">${HORAS.map(([h, n]) => `<option value="${h}" ${h === (w.horas || 24) ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}
            <button class="mini" data-acao="wCima" aria-label="Subir">↑</button>
            <button class="mini" data-acao="wBaixo" aria-label="Descer">↓</button>
            <button class="mini apagar" data-acao="wApagar" aria-label="Remover widget">✕</button>
          </div>`).join('')}
        <div><button class="botao sec" data-acao="wNovo">+ Widget</button></div>
      </div>`).join('');
  }
  const trocar = (a, i, j) => { if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; };
  $('listaPaginas').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-acao]');
    if (!b) return;
    const pi = +b.closest('[data-p]').dataset.p;
    const wi = +b.closest('[data-w]')?.dataset.w;
    const P = C.paginas, W = P[pi].widgets;
    switch (b.dataset.acao) {
      case 'pagCima': trocar(P, pi, pi - 1); break;
      case 'pagBaixo': trocar(P, pi, pi + 1); break;
      case 'pagApagar': if (P.length > 1) P.splice(pi, 1); break;
      case 'wCima': trocar(W, wi, wi - 1); break;
      case 'wBaixo': trocar(W, wi, wi + 1); break;
      case 'wApagar': W.splice(wi, 1); break;
      case 'wNovo': W.push({ tipo: 'relogio', tamanho: '1x1' }); break;
    }
    desenharPaginas();
  });
  $('listaPaginas').addEventListener('input', (e) => {
    const el = e.target;
    const pi = +el.closest('[data-p]').dataset.p;
    const w = C.paginas[pi].widgets[+el.closest('[data-w]')?.dataset.w];
    if (el.dataset.acao === 'nomePag') C.paginas[pi].nome = el.value;
    if (el.dataset.acao === 'tipo') {
      w.tipo = el.value;
      const op = window.WIDGETS[w.tipo].opcao;
      delete w.opcao; delete w.horas;
      if (op === 'camara') w.opcao = 0;
      if (op === 'metrica') { w.opcao = 'sala_t'; w.horas = 24; }
      desenharPaginas();
    }
    if (el.dataset.acao === 'horas') w.horas = Number(el.value);
    if (el.dataset.acao === 'tam') w.tamanho = el.value;
    if (el.dataset.acao === 'opcao') w.opcao = el.dataset.tipo === 'texto' ? el.value : Number(el.value);
    if (el.dataset.acao === 'titulo') { if (el.value.trim()) w.titulo = el.value; else delete w.titulo; }
  });
  $('novaPagina').onclick = () => { C.paginas.push({ nome: 'Nova página', widgets: [{ tipo: 'relogio', tamanho: '2x2' }] }); desenharPaginas(); };

  // ---------- listas (discos, calendários, câmaras) ----------
  function lista(contentor, arr, campos, aoMudar) {
    const desenhar = () => {
      $(contentor).innerHTML = arr.map((item, i) => `<div class="item" data-i="${i}">${campos.map(([k, ph, tipo]) =>
        `<input data-k="${k}" type="${tipo || 'text'}" placeholder="${esc(ph)}" value="${esc(item[k] ?? '')}" aria-label="${esc(ph)}">`).join('')}
        <button class="mini apagar" aria-label="Remover">✕</button></div>`).join('');
    };
    $(contentor).oninput = (e) => {
      const i = +e.target.closest('[data-i]').dataset.i;
      arr[i][e.target.dataset.k] = e.target.value;
      aoMudar?.();
    };
    $(contentor).onclick = (e) => {
      if (!e.target.closest('.apagar')) return;
      arr.splice(+e.target.closest('[data-i]').dataset.i, 1);
      desenhar(); aoMudar?.();
    };
    desenhar();
    return desenhar;
  }
  let redesenhar = {};
  function desenharListas() {
    redesenhar.discos = lista('discos', C.servidor.discos, [['nome', 'Nome (ex.: Dados)'], ['caminho', 'Caminho (ex.: /mnt/dados)']]);
    redesenhar.cal = lista('calendarios', C.calendario.calendarios, [['nome', 'Nome (ex.: Pessoal)'], ['url', 'Endereço iCal secreto (https://…/basic.ics)', 'password']]);
    redesenhar.cam = lista('listaCameras', C.cameras.lista, [['nome', 'Nome (ex.: Entrada)'], ['rtsp', 'rtsp://utilizador:password@IP:554/…', 'password']], desenharPaginas);
  }
  $('novoDisco').onclick = () => { C.servidor.discos.push({ nome: '', caminho: '' }); redesenhar.discos(); };
  $('novoCal').onclick = () => { C.calendario.calendarios.push({ nome: '', url: '' }); redesenhar.cal(); };
  $('novaCam').onclick = () => { C.cameras.lista.push({ nome: '', rtsp: '' }); redesenhar.cam(); desenharPaginas(); };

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
      $('ligacoes').innerHTML = Object.entries(ROTULOS).map(([k, n]) => {
        const l = L[k];
        return `<div class="lig"><span class="ponto ${l?.ok ? '' : 'mal'}"></span><div><b>${n}</b><span class="msg">${esc(l?.mensagem || 'Ainda sem dados')}</span></div></div>`;
      }).join('');
    } catch { /* tenta outra vez */ }
  }
  setInterval(verLigacoes, 5000);

  // ---------- guardar ----------
  function aviso(txt, erro) {
    $('aviso').textContent = txt;
    $('aviso').className = 'ver' + (erro ? ' erro' : '');
    setTimeout(() => ($('aviso').className = ''), 2500);
  }
  $('guardar').onclick = async () => {
    try {
      const r = await fetch('/api/admin/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(C) });
      if (!r.ok) throw new Error((await r.json()).erro);
      aviso('Guardado. O telemóvel já atualizou.');
      setTimeout(verLigacoes, 1500);
    } catch (e) {
      aviso('Não foi possível guardar: ' + e.message, true);
    }
  };

  // ---------- arranque ----------
  (async () => {
    C = await (await fetch('/api/admin/config')).json();
    METRICAS = await (await fetch('/api/historico/metricas')).json().catch(() => ({}));
    document.documentElement.style.setProperty('--ac', C.aparencia.cor);
    ligarCampos();
    desenharAparencia();
    desenharModoSala();
    desenharPaginas();
    desenharListas();
    $('localAtual').textContent = C.tempo.local;
    verLigacoes();
  })();
})();
