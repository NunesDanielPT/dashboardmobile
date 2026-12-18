// Catálogo de widgets do mosaico. Cada widget tem:
//   nome       -> nome que aparece no admin
//   cor        -> cor padrão do mosaico (pode ser mudada no admin)
//   w, h       -> tamanho padrão em células quando é adicionado
//   html(w,C)  -> estrutura inicial (w = definição do widget na página, C = configuração pública)
//   atualizar(el, E, C, w) -> chamado a cada atualização com o estado (E) que vem do servidor
// Os tamanhos de letra usam unidades do próprio widget (cqh/cqw/cqmin), por isso crescem com ele.
// O título de qualquer widget pode ser trocado no admin (campo "Título").
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = (v, casas = 0) => (v == null || Number.isNaN(v) ? '—' : Number(v).toLocaleString('pt-PT', { maximumFractionDigits: casas, minimumFractionDigits: casas }));
  const $ = (el, sel) => el.querySelector(sel);
  const pos = (v) => Math.max(0, Math.min(100, v || 0));

  const anel = (pct, rotulo, texto) => {
    const C = 2 * Math.PI * 32, v = pos(pct);
    return `<div class="anel"><div class="circ"><svg viewBox="0 0 76 76"><circle class="pista" cx="38" cy="38" r="32"/><circle class="valorAnel" cx="38" cy="38" r="32" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - v / 100)}"/></svg><b>${texto ?? (pct == null ? '—' : Math.round(v) + '%')}</b></div><span>${rotulo}</span></div>`;
  };

  // Gráfico de fundo: ocupa a parte de baixo do mosaico
  const grafico = (svg, dados, max) => {
    if (!svg || !dados || dados.length < 2) return;
    const w = svg.clientWidth || 200, h = svg.clientHeight || 60;
    const mx = max ?? Math.max(...dados) * 1.1 + 0.01;
    const mn = max != null ? 0 : Math.min(...dados) - (Math.max(...dados) - Math.min(...dados)) * 0.15;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    const pts = dados.map((v, i) => `${((i / (dados.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - mn) / (mx - mn || 1)) * (h - 6)).toFixed(1)}`).join(' ');
    svg.innerHTML = `<polygon points="0,${h} ${pts} ${w},${h}"/><polyline points="${pts}"/>`;
  };

  const barra = (pct) => `<div class="barra"><i style="width:${pos(pct)}%"></i></div>`;
  // ---------- agenda ----------
  const CORES_CAL = ['#ffd60a', '#64d2ff', '#30d158', '#ff9f0a', '#ff375f', '#bf5af2'];
  const coresCal = new Map();
  const corCal = (nome) => { if (!coresCal.has(nome)) coresCal.set(nome, CORES_CAL[coresCal.size % CORES_CAL.length]); return coresCal.get(nome); };
  const hojeISO = () => new Date().toLocaleDateString('sv-SE');
  const amanhaISO = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('sv-SE'); };
  const nomeDia = (e) => {
    if (e.dia === hojeISO()) return 'Hoje';
    if (e.dia === amanhaISO()) return 'Amanhã';
    const n = new Date(e.dia + 'T12:00:00').toLocaleDateString('pt-PT', { weekday: 'long' });
    return n.charAt(0).toUpperCase() + n.slice(1);
  };
  const horaEv = (e) => (e.diaTodo || e.hora === 'Dia' ? 'Dia todo' : e.hora);

  // Lista de cartões (blocos largos) + destaque do próximo evento (blocos pequenos)
  const agenda = (lista, vazio, comData) => {
    if (!lista?.length) return `<div class="semNada agendaVazia">${vazio}</div>`;
    const p = lista[0];
    const destaque = `<div class="destaque">
        <div class="quando"><i style="--c:${corCal(p.calendario)}"></i>${comData ? nomeDia(p) + ' · ' : ''}${esc(horaEv(p))}</div>
        <div class="tit">${esc(p.titulo)}</div>
        <small>${esc(p.calendario || '')}${lista.length > 1 ? ` · +${lista.length - 1} ${lista.length > 2 ? 'eventos' : 'evento'}` : ''}</small>
      </div>`;
    const cartoes = lista.map((e) => {
      const d = new Date(e.dia + 'T12:00:00');
      const lado = comData
        ? `<b>${d.getDate()}</b><span>${d.toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '')}</span>`
        : `<b class="h">${esc(horaEv(e) === 'Dia todo' ? 'Dia' : e.hora)}</b>`;
      const info = [comData ? horaEv(e) : (e.fimHora ? 'até ' + e.fimHora : horaEv(e) === 'Dia todo' ? 'Dia todo' : ''), e.calendario].filter(Boolean).join(' · ');
      return `<li class="evC" style="--c:${corCal(e.calendario)}"><div class="data">${lado}</div><div class="txt"><strong>${esc(e.titulo)}</strong><small>${esc(info)}</small></div></li>`;
    }).join('');
    return destaque + `<ul class="agendaLista">${cartoes}</ul>`;
  };

  // Mostra "PC desligado" e devolve true se o PC não estiver a responder
  const pcDesligado = (el, G) => {
    const off = !G?.online;
    el.classList.toggle('apagado', off);
    if (off) $(el, '.corpo').innerHTML = `<div class="aviso">${G?.desativado ? 'PC de jogos desativado' : 'PC desligado'}</div>`;
    return off;
  };

  // ---------- Música: a cor do texto reage à capa do álbum ----------
  // Lê as cores da capa (desfocada, como aparece no fundo) só na zona onde está o texto.
  // Fundo escuro → texto branco; fundo claro → texto escuro; fundo misturado → escurece
  // o fundo até o texto se ler e, se não chegar, põe uma película por trás do texto.
  const lum = (r, g, b) => {
    const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  function limparCorMusica(el) {
    el.classList.remove('capaClara', 'capaEscura', 'capaMista');
    for (const v of ['--tinta', '--acento', '--contra', '--brilho', '--pelicula']) el.style.removeProperty(v);
    if (el._corBloco) for (const [k, v] of Object.entries(el._corBloco)) if (v) el.style.setProperty(k, v);
  }
  function corDoTextoNaCapa(el, capa) {
    if (!el._corBloco) el._corBloco = Object.fromEntries(['--tinta', '--acento', '--contra'].map((k) => [k, el.style.getPropertyValue(k)]));
    const pedido = (el._pedidoCapa = (el._pedidoCapa || 0) + 1);
    if (!capa) { limparCorMusica(el); return; }
    const img = new Image();
    img.onload = () => {
      if (pedido !== el._pedidoCapa) return;
      try {
        const corpo = el.querySelector('.musicaCorpo');
        const R = el.getBoundingClientRect(), B = corpo.getBoundingClientRect();
        if (!R.width || !R.height) { el._capa = undefined; return; } // página escondida: tenta outra vez depois
        const esc = 80 / R.width; // tela pequena, com as proporções do bloco
        const L = Math.max(8, Math.round(R.width * esc)), A = Math.max(4, Math.round(R.height * esc));
        // o fundo ocupa o bloco com 20% a mais de cada lado (como no CSS) e é recortado a cobrir
        const fx = -0.2 * L, fy = -0.2 * A, fl = 1.4 * L, fa = 1.4 * A;
        const k = Math.max(fl / img.width, fa / img.height);
        const dl = img.width * k, da = img.height * k;
        const zx = Math.max(0, Math.floor((B.left - R.left) * esc)), zy = Math.max(0, Math.floor((B.top - R.top) * esc));
        const zl = Math.max(1, Math.min(Math.ceil(B.width * esc), L - zx)), za = Math.max(1, Math.min(Math.ceil(B.height * esc), A - zy));
        const tela = document.createElement('canvas');
        tela.width = L; tela.height = A;
        const ctx = tela.getContext('2d', { willReadFrequently: true });
        const medir = (brilho) => {
          ctx.clearRect(0, 0, L, A);
          ctx.filter = `blur(${Math.max(1, 28 * esc)}px) brightness(${brilho}) saturate(1.3)`;
          ctx.drawImage(img, fx + (fl - dl) / 2, fy + (fa - da) / 2, dl, da);
          const d = ctx.getImageData(zx, zy, zl, za).data;
          let min = 1, max = 0, soma = 0, n = 0;
          for (let i = 0; i < d.length; i += 4) { const v = lum(d[i], d[i + 1], d[i + 2]); min = Math.min(min, v); max = Math.max(max, v); soma += v; n++; }
          return { min, max, media: soma / n };
        };
        const base = medir(1);
        let modo = 'capaEscura', brilho = 1, pelicula = 0;
        if (contraste(base.min, 0) >= 4.5 || (base.media > 0.45 && contraste(base.min, 0) >= 3)) {
          modo = 'capaClara'; // claro: texto escuro e cores vivas
        } else if (contraste(1, base.max) < 4.5) {
          // misturado ou claro demais para texto escuro: escurece o fundo até o branco se ler bem
          for (const b of [0.85, 0.72, 0.6, 0.5, 0.42]) {
            brilho = b;
            if (contraste(1, medir(b).max) >= 4.5) break;
          }
          if (contraste(1, medir(brilho).max) < 4.5) { modo = 'capaMista'; pelicula = 0.4; }
        }
        limparCorMusica(el);
        el.classList.add(modo);
        const escuro = modo === 'capaClara';
        el.style.setProperty('--tinta', escuro ? '#111318' : '#fff');
        el.style.setProperty('--acento', escuro ? '#111318' : '#fff');
        el.style.setProperty('--contra', escuro ? '#fff' : '#0a0a10');
        el.style.setProperty('--brilho', String(brilho));
        el.style.setProperty('--pelicula', String(pelicula));
      } catch { limparCorMusica(el); }
    };
    img.onerror = () => { if (pedido === el._pedidoCapa) limparCorMusica(el); };
    img.src = `/api/musica/capa?n=${Date.now()}`;
  }

  window.WIDGETS = {
    relogio: {
      partes: [['Data', '[data-c=data]'], ['Hora', '.relogio'], ['Saudação', '[data-c=ola]']],
      nome: 'Relógio e data (toca para o globo)', cor: '#2563eb', w: 2, h: 2, clicavel: 'relogio',
      html: () => `<div class="rot" data-c="data"></div><div class="relogio" data-c="hora">--:--</div><div class="sec" data-c="ola"></div>`,
      atualizar(el, _E, C) {
        const d = new Date(), h = d.getHours();
        $(el, '[data-c=hora]').textContent = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
        const data = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
        $(el, '[data-c=data]').textContent = data.charAt(0).toUpperCase() + data.slice(1);
        const nome = C.geral?.nome ? `, ${C.geral.nome}` : '';
        $(el, '[data-c=ola]').textContent = (h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite') + nome;
      }
    },

    tempo: {
      partes: [['Localidade', '.rot'], ['Ícone', '.icone'], ['Temperatura', '.valor'], ['Descrição', '.sec'], ['Previsão', '.previsao']],
      nome: 'Tempo (toca para a previsão)', cor: '#0284c7', w: 1, h: 1, clicavel: 'tempo',
      html: () => `<span class="icone" data-c="ic"></span><div class="topo"><span class="rot" data-c="local">Tempo</span></div>
        <div class="fundo"><div class="valor" data-c="t">—</div><div class="sec" data-c="txt">A carregar…</div></div>
        <div class="previsao" data-c="prev"></div>`,
      atualizar(el, E) {
        const T = E.tempo;
        if (!T) return;
        $(el, '[data-c=local]').textContent = T.local;
        $(el, '[data-c=ic]').innerHTML = iconeTempo(T.atual.k);
        $(el, '[data-c=t]').textContent = T.atual.t + '°';
        $(el, '[data-c=txt]').textContent = `${T.atual.descricao} · ${T.dias[0].max}° / ${T.dias[0].min}°`;
        $(el, '[data-c=prev]').innerHTML = T.dias.slice(1, 5).map((d) => {
          const nome = new Date(d.data + 'T12:00:00').toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '');
          return `<div><span>${nome}</span>${iconeTempo(d.k)}<b>${d.max}°</b><span>${d.p}%</span></div>`;
        }).join('');
      }
    },

    tempo_detalhe: {
      partes: [['Localidade', '.rot'], ['Ícone', '.tdIcone'], ['Temperatura', '.valor'], ['Descrição', '.sec'], ['Detalhes', '.tdDados'], ['Próximas horas', '.tdHoras'], ['Próximos dias', '.tdDias']],
      nome: 'Tempo detalhado (ideal em página inteira)', classe: () => 'tempoDet', cor: '#0369a1', w: 4, h: 2, clicavel: 'tempo',
      html: () => `<div class="tdTopo">
          <div class="tdAgora"><span class="tdIcone" data-c="ic"></span>
            <div class="tdTexto"><span class="rot" data-c="local">Tempo</span><div class="valor" data-c="t">—</div><div class="sec" data-c="txt">A carregar…</div></div></div>
          <div class="tdDados" data-c="dados"></div>
        </div>
        <div class="tdHoras" data-c="horas"></div>
        <div class="tdDias" data-c="dias"></div>`,
      atualizar(el, E) {
        const T = E.tempo;
        if (!T) return;
        const A = T.atual, hoje = T.dias[0] || {};
        const rumo = (g) => (g == null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(g / 45) % 8]);
        $(el, '[data-c=local]').textContent = T.local;
        $(el, '[data-c=ic]').innerHTML = iconeTempo(A.k);
        $(el, '[data-c=t]').textContent = A.t + '°';
        $(el, '[data-c=txt]').textContent = `${A.descricao} · sensação ${A.sensacao}° · ${hoje.max}° / ${hoje.min}°`;
        const dados = [
          ['Humidade', `${A.humidade}%`],
          ['Vento', `${A.vento} km/h ${rumo(A.direcao)}`],
          A.rajadas != null && ['Rajadas', `${A.rajadas} km/h`],
          ['Chuva hoje', `${hoje.p ?? 0}%${hoje.mm ? ` · ${num(hoje.mm, 1)} mm` : ''}`],
          ['Índice UV', `${A.uv ?? hoje.uv ?? '—'}${hoje.uv != null ? ` (máx. ${hoje.uv})` : ''}`],
          A.pressao != null && ['Pressão', `${A.pressao} hPa`],
          hoje.nascer && ['Sol', `${hoje.nascer} → ${hoje.por}`]
        ].filter(Boolean);
        $(el, '[data-c=dados]').innerHTML = dados.map(([n, v]) => `<div><span>${n}</span><b>${esc(v)}</b></div>`).join('');
        // próximas 12 horas, com a linha da temperatura por trás
        const H = (T.horas || []).slice(0, 12);
        if (H.length) {
          const ts = H.map((h) => h.t), mn = Math.min(...ts), mx = Math.max(...ts), amp = Math.max(1, mx - mn);
          const pts = H.map((h, i) => `${((i + 0.5) / H.length) * 100},${70 - ((h.t - mn) / amp) * 50}`).join(' ');
          $(el, '[data-c=horas]').innerHTML = `<svg class="tdCurva" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts}" vector-effect="non-scaling-stroke"/></svg>` +
            H.map((h) => `<div><span class="h">${h.hora}h</span>${iconeTempo(h.k)}<b>${h.t}°</b><span class="p">${h.p ? h.p + '%' : ''}</span></div>`).join('');
        }
        // próximos 7 dias, com a barra das temperaturas da semana
        const D = T.dias.slice(0, 7);
        const sMin = Math.min(...D.map((d) => d.min)), sMax = Math.max(...D.map((d) => d.max)), sAmp = Math.max(1, sMax - sMin);
        $(el, '[data-c=dias]').innerHTML = D.map((d, i) => {
          const nome = i === 0 ? 'Hoje' : new Date(d.data + 'T12:00:00').toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '');
          const l = ((d.min - sMin) / sAmp) * 100, w = Math.max(6, ((d.max - d.min) / sAmp) * 100);
          return `<div><span class="n">${nome}</span>${iconeTempo(d.k)}<span class="mm"><b>${d.max}°</b><i style="--l:${l}%;--w:${w}%"></i><span>${d.min}°</span></span><span class="p">${d.p ? d.p + '%' : ''}</span></div>`;
        }).join('');
      }
    },

    calendario_mes: {
      partes: [['Mês', '.rot'], ['Calendário', '.cmGrelha']],
      nome: 'Calendário do mês (ideal em página inteira)', classe: () => 'calMes', cor: '#6d28d9', w: 4, h: 2, clicavel: 'agenda',
      html: () => `<div class="cmTopo"><span class="rot" data-c="mes">Calendário</span><span class="cmHoje" data-c="hoje"></span></div><div class="cmGrelha" data-c="g"></div>`,
      atualizar(el) {
        const agora = new Date(), ano = agora.getFullYear(), mes = agora.getMonth() + 1;
        const hoje = agora.toLocaleDateString('sv-SE');
        const chave = `${ano}-${mes}`;
        // lê os eventos do mês no início, quando o mês muda e a cada 10 minutos
        if (el._cmChave !== chave || Date.now() - (el._cmQuando || 0) > 10 * 60000) {
          el._cmChave = chave; el._cmQuando = Date.now();
          fetch(`/api/agenda?ano=${ano}&mes=${mes}`).then((r) => r.json()).then((d) => { el._cmEventos = d.eventos || []; el._cmHtml = ''; }).catch(() => { el._cmQuando = 0; });
        }
        const eventos = el._cmEventos || [];
        const titulo = agora.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });
        $(el, '[data-c=mes]').textContent = titulo.charAt(0).toUpperCase() + titulo.slice(1);
        const hd = agora.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric' });
        $(el, '[data-c=hoje]').textContent = 'Hoje: ' + hd;
        const primeiro = new Date(ano, mes - 1, 1);
        const desvio = (primeiro.getDay() + 6) % 7;
        const linhas = Math.ceil((desvio + new Date(ano, mes, 0).getDate()) / 7);
        const html = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<span class="cmSem">${d}</span>`).join('') +
          Array.from({ length: linhas * 7 }, (_, i) => {
            const d = new Date(ano, mes - 1, 1 - desvio + i);
            const k = d.toLocaleDateString('sv-SE'), doMes = d.getMonth() === mes - 1;
            const evs = doMes ? eventos.filter((e) => e.dia === k) : [];
            const fds = d.getDay() === 0 || d.getDay() === 6;
            return `<div class="cmDia${doMes ? '' : ' fora'}${k === hoje ? ' hoje' : ''}${k < hoje ? ' passado' : ''}${fds ? ' fds' : ''}">
              <span class="cmN">${d.getDate()}</span>
              ${evs.slice(0, evs.length > 3 ? 2 : 3).map((e) => `<span class="cmEv" style="--c:${corCal(e.calendario)}">${e.diaTodo || !e.hora ? '' : `<b>${esc(e.hora)}</b> `}${esc(e.titulo)}</span>`).join('')}
              ${evs.length > 3 ? `<span class="cmMais">+${evs.length - 2} eventos</span>` : ''}</div>`;
          }).join('');
        const g = $(el, '[data-c=g]');
        if (el._cmHtml !== html) { el._cmHtml = html; g.innerHTML = html; g.style.gridTemplateRows = `auto repeat(${linhas}, minmax(0, 1fr))`; }
      }
    },

    apresentacao: {
      partes: [['Botão', '.playBotao'], ['Título', '.rot'], ['Texto', '.sec']],
      nome: 'Play: apresentação em loop', classe: () => 'play', cor: '#0f766e', w: 1, h: 1, clicavel: 'apresentacao',
      html: () => `<div class="playZona"><span class="playBotao" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
        <span class="rot">Apresentação</span><span class="sec" data-c="info"></span></div>`,
      atualizar(el, _E, C) {
        const n = (C.paginas || []).filter((p) => p.apresentacao || p.so_apresentacao).length;
        const s = C.apresentacao?.segundos || 15;
        $(el, '[data-c=info]').textContent = n ? `${n} ${n === 1 ? 'página' : 'páginas'} · ${s} s cada` : 'Escolhe as páginas no admin';
      }
    },

    sala: {
      partes: [['Título', '.rot'], ['Temperatura', '.valor'], ['Humidade', '.sec']],
      nome: 'Sala: temperatura e humidade', cor: '#ea580c', w: 1, h: 1,
      html: () => `<svg class="fundoGrafico" data-c="g"></svg><div class="rot">Sala</div><div class="fundo"><div class="valor" data-c="t">—</div><div class="sec" data-c="h">À espera do sensor…</div></div>`,
      atualizar(el, E, C) {
        const S = E.sala;
        if (!S || S.t == null) return;
        const seca = C.sala?.humidade_seca ?? 40, alta = C.sala?.humidade_alta ?? 65;
        const velho = S.quando && Date.now() - S.quando > 5 * 60000;
        $(el, '[data-c=t]').textContent = num(S.t, 1) + '°';
        $(el, '[data-c=h]').textContent = velho ? 'Sensor sem leituras há 5 min'
          : `${S.h == null ? '—' : Math.round(S.h) + '%'} · ${S.h < seca ? 'ar seco' : S.h > alta ? 'húmido' : 'confortável'}`;
        grafico($(el, '[data-c=g]'), S.historico);
      }
    },

    proximos: {
      partes: [['Título', '.rot'], ['Dia e hora', '.destaque .quando'], ['Nome do evento', '.destaque .tit'], ['Calendário', '.destaque small'], ['Cartões (blocos largos)', '.evC']],
      nome: 'Próximos eventos (toca para o mês)', cor: '#7c3aed', w: 2, h: 1, clicavel: 'agenda',
      html: () => `<div class="rot">Próximo na agenda</div><div class="agenda" data-c="l"></div>`,
      atualizar(el, E) {
        const html = agenda((E.agenda?.proximos || []).slice(0, 5), 'Nada marcado', true);
        if (el._agenda !== html) { el._agenda = html; $(el, '[data-c=l]').innerHTML = html; }
      }
    },

    agenda_hoje: {
      partes: [['Título', '.rot'], ['Hora', '.destaque .quando'], ['Nome do evento', '.destaque .tit'], ['Calendário', '.destaque small'], ['Cartões (blocos largos)', '.evC']],
      nome: 'Agenda de hoje', cor: '#7c3aed', w: 2, h: 2, clicavel: 'agenda',
      html: () => `<div class="rot">Hoje</div><div class="agenda" data-c="l"></div>`,
      atualizar(el, E) {
        const html = agenda(E.agenda?.hoje, 'Dia livre', false);
        if (el._agenda !== html) { el._agenda = html; $(el, '[data-c=l]').innerHTML = html; }
      }
    },

    agenda_amanha: {
      partes: [['Título', '.rot'], ['Hora', '.destaque .quando'], ['Nome do evento', '.destaque .tit'], ['Calendário', '.destaque small'], ['Cartões (blocos largos)', '.evC']],
      nome: 'Agenda de amanhã', cor: '#9333ea', w: 2, h: 2, clicavel: 'agenda',
      html: () => `<div class="rot">Amanhã</div><div class="agenda" data-c="l"></div>`,
      atualizar(el, E) {
        const html = agenda(E.agenda?.amanha, 'Nada marcado', false);
        if (el._agenda !== html) { el._agenda = html; $(el, '[data-c=l]').innerHTML = html; }
      }
    },

    servidor: {
      partes: [['Título', '.rot'], ['Anéis', '.anel']],
      nome: 'Servidor: CPU, RAM e temperatura', cor: '#16a34a', w: 2, h: 1,
      html: (_w, C) => `<div class="rot">${esc(C.servidor?.nome || 'Servidor')}</div><div class="aneis" data-c="a"></div>`,
      atualizar(el, E) {
        const S = E.servidor;
        if (!S) return;
        $(el, '[data-c=a]').innerHTML = anel(S.cpu, 'CPU') + anel(S.ram.pct, `RAM ${num(S.ram.usada, 1)} GB`) +
          anel(S.temperatura, 'Temp.', S.temperatura == null ? '—' : Math.round(S.temperatura) + '°');
      }
    },

    rede: {
      partes: [['Título', '.rot'], ['Velocidade', '.valor'], ['Texto', '.sec']],
      nome: 'Servidor: rede', cor: '#0d9488', w: 1, h: 1,
      html: () => `<svg class="fundoGrafico" data-c="g"></svg><div class="rot">Rede</div><div class="fundo"><div class="valor m" data-c="d">—</div><div class="sec" data-c="s"></div></div>`,
      atualizar(el, E) {
        const R = E.servidor?.rede;
        if (!R) return;
        $(el, '[data-c=d]').innerHTML = `${num(R.desce, 1)}<small>Mb/s</small>`;
        $(el, '[data-c=s]').textContent = `↓ download · ↑ ${num(R.sobe, 1)} Mb/s`;
        grafico($(el, '[data-c=g]'), R.historico);
      }
    },

    discos: {
      partes: [['Título', '.rot'], ['Discos', '.disco']],
      nome: 'Servidor: discos', cor: '#4f46e5', w: 1, h: 1,
      html: () => `<div class="rot">Discos</div><div class="discos" data-c="l"></div>`,
      atualizar(el, E) {
        const D = E.servidor?.discos;
        if (!D) return;
        $(el, '[data-c=l]').innerHTML = D.map((d) => d.erro
          ? `<div class="sec">${esc(d.nome)}: ${esc(d.erro)}</div>`
          : `<div class="disco"><div class="linha"><span>${esc(d.nome)}</span><b>${Math.round(d.pct)}%</b></div>${barra(d.pct)}<small>${num(d.total_gb)} GB</small></div>`).join('');
      }
    },

    stacks: {
      partes: [['Título', '.rot'], ['Stacks', '.chips li']],
      nome: 'Servidor: stacks do Portainer', cor: '#334155', w: 2, h: 1,
      html: () => `<div class="rot" data-c="r">Stacks</div><ul class="chips" data-c="l"></ul>`,
      atualizar(el, E) {
        const L = E.stacks || [];
        const ok = L.filter((s) => s.a_correr === s.total).length;
        $(el, '[data-c=r]').textContent = `Stacks · ${ok}/${L.length} a correr`;
        $(el, '[data-c=l]').innerHTML = L.map((s) =>
          `<li class="${s.a_correr === s.total ? '' : 'mal'}"><i></i>${esc(s.nome)}${s.total > 1 ? ` <small>${s.a_correr}/${s.total}</small>` : ''}</li>`).join('') || '<li class="semNada">Sem dados</li>';
      }
    },

    servidor_info: {
      partes: [['Título', '.rot'], ['Tempo ligado', '.valor'], ['Consumo e temperatura', '.sec']],
      nome: 'Servidor: uptime e consumo', cor: '#4d7c0f', w: 1, h: 1,
      html: () => `<div class="rot">Ligado há</div><div class="fundo"><div class="valor" data-c="u">—</div><div class="sec" data-c="x"></div></div>`,
      atualizar(el, E) {
        const S = E.servidor;
        if (!S) return;
        const d = Math.floor(S.uptime / 86400), h = Math.floor(S.uptime / 3600) % 24;
        $(el, '[data-c=u]').textContent = d ? `${d}d ${h}h` : `${h}h`;
        const partes = [];
        if (S.watts) partes.push(`${Math.round(S.watts)} W`);
        if (S.temperatura != null) partes.push(`${Math.round(S.temperatura)}° CPU`);
        $(el, '[data-c=x]').textContent = partes.join(' · ');
      }
    },

    pc_aneis: {
      partes: [['Título', '.rot'], ['Anéis', '.anel']],
      nome: 'PC de jogos: GPU, CPU e VRAM', cor: '#dc2626', w: 2, h: 1,
      html: (_w, C) => `<div class="rot" data-c="n">${esc(C.gaming?.nome || 'PC de jogos')}</div><div class="corpo aneis"></div>`,
      atualizar(el, E, C) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        $(el, '[data-c=n]').textContent = `${C.gaming?.nome || 'PC de jogos'}${G.gpu_nome ? ' · ' + G.gpu_nome.replace(/NVIDIA GeForce /i, '') : ''}`;
        const vram = G.vram_total_gb ? (G.vram_usada_gb / G.vram_total_gb) * 100 : null;
        $(el, '.corpo').innerHTML = anel(G.gpu_carga, 'GPU') + anel(G.cpu_carga, 'CPU') + anel(vram, 'VRAM');
      }
    },

    pc_carga: {
      partes: [['Título', '.rot'], ['Percentagem', '.valor']],
      nome: 'PC de jogos: carga da GPU (gráfico)', cor: '#e11d48', w: 1, h: 1,
      html: () => `<svg class="fundoGrafico" data-c="g"></svg><div class="rot">Carga da GPU</div><div class="corpo fundo"><div class="valor" data-c="v">—</div></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) { $(el, '[data-c=g]').innerHTML = ''; return; }
        if (!$(el, '[data-c=v]')) $(el, '.corpo').innerHTML = '<div class="valor" data-c="v"></div>';
        $(el, '[data-c=v]').textContent = num(G.gpu_carga) + '%';
        grafico($(el, '[data-c=g]'), G.historico_gpu, 100);
      }
    },

    pc_temperaturas: {
      partes: [['Título', '.rot'], ['Nomes', '.temps span'], ['Valores', '.temps b']],
      nome: 'PC de jogos: temperaturas', cor: '#c2410c', w: 1, h: 1,
      html: () => `<div class="rot">Temperaturas</div><div class="corpo temps"></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        const l = [['GPU', G.gpu_temp], ['CPU', G.cpu_temp], ['Hotspot', G.gpu_hotspot]].filter(([, v]) => v != null);
        $(el, '.corpo').innerHTML = l.map(([n, v]) => `<div><span>${n}</span><b>${Math.round(v)}°</b></div>`).join('');
      }
    },

    pc_vram: {
      partes: [['Título', '.rot'], ['Valor', '.valor'], ['Barra', '.barra'], ['Texto', '.sec']],
      nome: 'PC de jogos: VRAM', cor: '#9333ea', w: 1, h: 1,
      html: () => `<div class="rot">VRAM</div><div class="corpo fundo"></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        const pct = G.vram_total_gb ? (G.vram_usada_gb / G.vram_total_gb) * 100 : 0;
        $(el, '.corpo').innerHTML = `<div class="valor">${num(G.vram_usada_gb, 1)}<small>GB</small></div>${barra(pct)}<div class="sec">de ${num(G.vram_total_gb)} GB</div>`;
      }
    },

    pc_consumo: {
      partes: [['Título', '.rot'], ['Valor', '.valor']],
      nome: 'PC de jogos: consumo da GPU', cor: '#b45309', w: 1, h: 1,
      html: () => `<div class="rot">Consumo da GPU</div><div class="corpo fundo"></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        $(el, '.corpo').innerHTML = `<div class="valor">${num(G.gpu_watts)}<small>W</small></div>`;
      }
    },

    historico: {
      partes: [['Título', '.rot'], ['Valor atual', '.valor'], ['Mínimo e máximo', '.sec']],
      nome: 'Gráfico de histórico', cor: '#0369a1', w: 2, h: 1, opcao: 'metrica',
      html: () => `<svg class="fundoGrafico alto" data-c="g"></svg><div class="rot" data-c="tit">Histórico</div><div class="fundo"><div class="valor" data-c="v">—</div><div class="sec" data-c="mm"></div></div>`,
      atualizar(el, _E, _C, w) {
        // O histórico muda devagar: vai buscar ao servidor de minuto a minuto
        if (el._buscado && Date.now() - el._buscado < 60000) return;
        el._buscado = Date.now();
        const horas = w.horas || 24;
        fetch(`/api/historico?m=${encodeURIComponent(w.opcao || 'sala_t')}&horas=${horas}`)
          .then((r) => r.json())
          .then((d) => {
            if (!d.pontos) return;
            const fmt = (v) => num(v, d.casas) + d.unidade;
            const vals = d.pontos.map((p) => p[1]);
            $(el, '[data-c=tit]').textContent = w.titulo || `${d.nome} · ${horas >= 48 ? horas / 24 + ' dias' : horas + ' h'}`;
            if (!vals.length) { $(el, '[data-c=mm]').textContent = 'Ainda sem dados guardados'; return; }
            $(el, '[data-c=v]').textContent = fmt(vals.at(-1));
            $(el, '[data-c=mm]').textContent = `mín ${fmt(Math.min(...vals))} · máx ${fmt(Math.max(...vals))}`;
            grafico($(el, '[data-c=g]'), vals.length > 1 ? vals : [vals[0], vals[0]]);
          })
          .catch(() => { el._buscado = 0; });
      }
    },

    pc_ligar: {
      partes: [['Título', '.rot'], ['Botão', '.power'], ['Estado', '.powerEstado'], ['Texto', '.sec']],
      nome: 'PC de jogos: botão para ligar', cor: '#1e293b', w: 1, h: 1,
      html: (_w, C) => `<div class="rot">${esc(C.gaming?.nome || 'PC de jogos')}</div>
        <div class="powerZona"><button class="power" data-c="b" type="button" aria-label="Ligar o PC">${ICONES.ligar}</button></div>
        <div class="powerTexto"><div class="powerEstado" data-c="e">—</div><div class="sec" data-c="s"></div></div>`,
      atualizar(el, E, C) {
        const b = $(el, '[data-c=b]'), s = $(el, '[data-c=s]'), est = $(el, '[data-c=e]');
        if (!b._ligado) {
          b._ligado = true;
          b.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (el._online || el._aLigar) return;
            el._aLigar = Date.now();
            el._erro = '';
            el.classList.add('aLigar');
            est.textContent = 'A ligar…';
            s.textContent = 'Demora uns 30 segundos';
            try {
              const r = await fetch('/api/acoes/ligar-pc', { method: 'POST' });
              if (!r.ok) throw new Error((await r.json()).erro);
            } catch (err) {
              el._aLigar = 0;
              el._erro = err.message;
            }
          });
        }
        const online = !!E.gaming?.online;
        el._online = online;
        if (online) el._aLigar = 0;
        const aLigar = el._aLigar && Date.now() - el._aLigar < 180000;
        if (!aLigar) el._aLigar = 0;
        el.classList.toggle('ligado', online);
        el.classList.toggle('aLigar', !!aLigar);
        b.disabled = online || !!aLigar || !C.gaming?.pode_ligar;
        b.setAttribute('aria-label', online ? 'O PC está ligado' : 'Ligar o PC');
        est.textContent = online ? 'Ligado' : aLigar ? 'A ligar…' : 'Desligado';
        s.textContent = el._erro ? 'Erro: ' + el._erro
          : online ? 'Está a funcionar'
          : !C.gaming?.pode_ligar ? 'Falta o MAC no admin'
          : aLigar ? 'Demora uns 30 segundos' : 'Toca no botão para ligar';
      }
    },

    musica: {
      partes: [['Título', '.rot'], ['Capa', '.capa'], ['Nome da música', '.tituloFaixa'], ['Artista', '.faixa .sec'], ['Botões', '.controlos'], ['Volume', '.volume']],
      nome: 'Música (Spotify / coluna Sonos)', cor: '#15803d', w: 2, h: 1, classe: () => 'musica',
      html: (_w, C) => `<div class="capaFundo" data-c="bg"></div>
        <div class="capa" data-c="capa">${ICONES.nota}</div>
        <div class="musicaCorpo">
          <div class="rot" data-c="n">${esc(C.sonos?.nome || 'Música')}</div>
          <div class="faixa"><div class="tituloFaixa" data-c="t">—</div><div class="sec" data-c="a"></div></div>
          <div class="controlos">
            <button type="button" data-a="anterior" aria-label="Anterior">${ICONES.anterior}</button>
            <button type="button" data-a="alternar" class="principal" aria-label="Tocar ou pausar">${ICONES.play}</button>
            <button type="button" data-a="seguinte" aria-label="Seguinte">${ICONES.seguinte}</button>
          </div>
          <div class="volume">
            <button type="button" data-a="menos" aria-label="Baixar volume">${ICONES.menos}</button>
            <input type="range" min="0" max="100" step="1" data-c="vol" aria-label="Volume">
            <button type="button" data-a="mais" aria-label="Subir volume">${ICONES.mais}</button>
          </div>
        </div>
        <div class="musicaAviso" data-c="aviso" role="status" hidden></div>`,
      atualizar(el, E) {
        const M = E.musica || E.sonos || {};
        const vol = $(el, '[data-c=vol]');
        // se o comando falhar, diz porquê durante uns segundos (em vez de não acontecer nada)
        const avisar = (texto) => {
          const a = $(el, '[data-c=aviso]');
          a.textContent = texto;
          a.hidden = false;
          clearTimeout(el._tAviso);
          el._tAviso = setTimeout(() => { a.hidden = true; }, 6000);
        };
        const enviar = (a, valor) => fetch(`/api/musica/${a}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valor }) })
          .then(async (r) => {
            if (r.ok) { $(el, '[data-c=aviso]').hidden = true; return; }
            const d = await r.json().catch(() => ({}));
            avisar(d.erro ? d.erro.charAt(0).toUpperCase() + d.erro.slice(1) : 'Não foi possível controlar a música');
            el._mexer = 0;
            const alt = $(el, '[data-a=alternar]');
            alt.innerHTML = el._aTocar ? ICONES.pausa : ICONES.play;
          })
          .catch(() => avisar('Sem ligação ao servidor do dashboard'));
        if (!el._ligado) {
          el._ligado = true;
          el.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-a]');
            if (!b || document.documentElement.classList.contains('editor')) return;
            e.stopPropagation();
            if (b.dataset.a === 'alternar') b.innerHTML = el._aTocar ? ICONES.play : ICONES.pausa; // resposta imediata
            enviar(b.dataset.a);
          });
          vol.addEventListener('input', () => { el._mexer = Date.now(); });
          vol.addEventListener('change', () => { el._mexer = Date.now(); enviar('volume', vol.value); });
        }
        el.classList.toggle('apagado', !M.online);
        if (!M.online) {
          $(el, '[data-c=t]').textContent = M.desativado ? 'Música por configurar' : 'Sem ligação à música';
          $(el, '[data-c=a]').textContent = M.desativado ? 'Liga o Spotify ou a coluna no admin' : 'Spotify ou coluna sem resposta';
          return;
        }
        el._aTocar = M.a_tocar;
        $(el, '[data-c=t]').textContent = M.titulo || (M.a_tocar ? 'A tocar' : 'Nada a tocar');
        $(el, '[data-c=a]').textContent = [M.artista, M.dispositivo ? `em ${M.dispositivo}` : M.album].filter(Boolean).join(' · ');
        const alternar = $(el, '[data-a=alternar]');
        const icone = M.a_tocar ? ICONES.pausa : ICONES.play;
        if (alternar.innerHTML !== icone) alternar.innerHTML = icone;
        if (!el._mexer || Date.now() - el._mexer > 3000) vol.value = M.volume ?? 0;
        if (el._capa !== M.capa) {
          el._capa = M.capa;
          const url = M.capa ? `url("${M.capa.replace(/"/g, '%22')}")` : '';
          $(el, '[data-c=bg]').style.backgroundImage = url;
          $(el, '[data-c=capa]').style.backgroundImage = url;
          $(el, '[data-c=capa]').classList.toggle('comCapa', !!M.capa);
          corDoTextoNaCapa(el, M.capa);
        }
      }
    },

    camara: {
      partes: [['Nome da câmara', '.etiqueta, .rot']],
      nome: 'Câmara', cor: '#111827', w: 2, h: 1, opcao: 'camara', clicavel: 'camara',
      html: (w, C) => {
        const cam = C.cameras?.lista?.[w.opcao ?? 0];
        const base = C.cameras?.go2rtc_publico;
        if (!cam || !base) {
          return `<div class="rot">Câmara ${(w.opcao ?? 0) + 1}</div><div class="aviso">${iconeCamara}<span>Por configurar</span></div>`;
        }
        return `<iframe src="${esc(base)}/stream.html?src=${encodeURIComponent(cam.id)}&mode=mse,webrtc" title="${esc(cam.nome)}" allow="autoplay" loading="lazy"></iframe><span class="etiqueta">${esc(cam.nome)}</span>`;
      },
      classe: (w, C) => (C.cameras?.lista?.[w.opcao ?? 0] && C.cameras?.go2rtc_publico ? 'camara' : 'camara semCam'),
      atualizar() {}
    }
  };

  // Cores para escolher no admin
  window.CORES_MOSAICO = ['#2563eb', '#0284c7', '#0d9488', '#16a34a', '#4d7c0f', '#b45309', '#ea580c', '#dc2626', '#e11d48', '#db2777', '#9333ea', '#7c3aed', '#4f46e5', '#0369a1', '#334155', '#111827'];

  window.UTIL = { esc, num };
})();
