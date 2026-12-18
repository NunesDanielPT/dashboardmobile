// Catálogo de widgets. Cada widget tem:
//   nome       -> nome que aparece no painel de admin
//   html(w,C)  -> estrutura inicial (w = definição do widget, C = configuração pública)
//   atualizar(el, E, C, w) -> chamado a cada 2 s com o estado (E) que vem do servidor
// Em todos os widgets, o título (h3) pode ser trocado no admin (campo "Título").
// Para criar um widget novo basta acrescentar uma entrada aqui (e ele aparece logo no admin).
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = (v, casas = 0) => (v == null || Number.isNaN(v) ? '—' : Number(v).toLocaleString('pt-PT', { maximumFractionDigits: casas, minimumFractionDigits: casas }));
  const $ = (el, sel) => el.querySelector(sel);

  const anel = (pct, rotulo, texto) => {
    const C = 2 * Math.PI * 32, v = Math.max(0, Math.min(100, pct ?? 0));
    return `<div class="anel"><div><svg viewBox="0 0 76 76"><circle class="fundoAnel" cx="38" cy="38" r="32"/><circle class="valor" cx="38" cy="38" r="32" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - v / 100)}"/></svg><b>${texto ?? (pct == null ? '—' : Math.round(v) + '%')}</b></div><span class="sub">${rotulo}</span></div>`;
  };

  const grafico = (svg, dados, max) => {
    if (!svg || !dados || dados.length < 2) return;
    const w = svg.clientWidth || 200, h = svg.clientHeight || 40;
    const mx = max ?? Math.max(...dados) * 1.15 + 0.01, mn = max != null ? 0 : Math.min(...dados) * 0.9;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const pts = dados.map((v, i) => `${((i / (dados.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - mn) / (mx - mn || 1)) * (h - 4)).toFixed(1)}`).join(' ');
    svg.innerHTML = `<polygon points="0,${h} ${pts} ${w},${h}"/><polyline points="${pts}"/>`;
  };

  const barra = (pct) => `<div class="barra"><i style="width:${Math.max(0, Math.min(100, pct || 0))}%"></i></div>`;
  const eventos = (lista, vazio) => lista?.length
    ? lista.map((e) => `<li><time>${esc(e.hora)}</time><span>${esc(e.titulo)}<br><span class="cal">${esc(e.calendario)}</span></span></li>`).join('')
    : `<li class="sub">${vazio}</li>`;
  const pcDesligado = (el, G) => {
    const off = !G?.online;
    el.classList.toggle('desligadoPC', off);
    if (off) $(el, '.corpo').innerHTML = `<div class="vazio">${G?.desativado ? 'PC de jogos desativado no admin' : 'PC desligado'}</div>`;
    return off;
  };

  window.WIDGETS = {
    relogio: {
      nome: 'Relógio e data',
      html: () => `<div class="sub" data-c="data"></div><div class="relogio" data-c="hora">00:00</div><div class="sub" data-c="ola"></div>`,
      atualizar(el, _E, C) {
        const d = new Date(), h = d.getHours();
        $(el, '[data-c=hora]').textContent = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
        $(el, '[data-c=data]').textContent = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
        const nome = C.geral?.nome ? `, ${C.geral.nome}` : '';
        $(el, '[data-c=ola]').textContent = (h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite') + nome;
      }
    },

    tempo: {
      nome: 'Tempo (toca para a previsão)',
      clicavel: 'tempo',
      html: () => `<h3 data-c="local">Tempo</h3><div style="display:flex;align-items:center;gap:8px"><span class="icone" data-c="ic"></span><span class="grande" data-c="t">—</span></div><div class="sub" data-c="txt">A carregar…</div><div class="sub esconderBaixo">Toca para ver os próximos dias</div>`,
      atualizar(el, E) {
        const T = E.tempo;
        if (!T) return;
        $(el, '[data-c=local]').textContent = T.local;
        $(el, '[data-c=ic]').innerHTML = iconeTempo(T.atual.k);
        $(el, '[data-c=t]').textContent = T.atual.t + '°';
        $(el, '[data-c=txt]').textContent = `${T.atual.descricao} · máx ${T.dias[0].max}° mín ${T.dias[0].min}°`;
      }
    },

    sala: {
      nome: 'Sala: temperatura e humidade',
      html: () => `<h3>Sala</h3><div style="display:flex;gap:14px;align-items:baseline"><span class="grande" data-c="t">—</span><span class="medio" data-c="h">—</span></div><div data-c="barra">${barra(0)}</div><div class="sub" data-c="txt">À espera do sensor…</div><svg class="grafico" data-c="g"></svg>`,
      atualizar(el, E, C) {
        const S = E.sala;
        const seca = C.sala?.humidade_seca ?? 40, alta = C.sala?.humidade_alta ?? 65;
        if (!S || S.t == null) return;
        $(el, '[data-c=t]').textContent = num(S.t, 1) + '°';
        $(el, '[data-c=h]').textContent = S.h == null ? '—' : Math.round(S.h) + '%';
        $(el, '[data-c=barra] i').style.width = (S.h || 0) + '%';
        const velho = S.quando && Date.now() - S.quando > 5 * 60000;
        $(el, '[data-c=txt]').textContent = velho ? 'Sensor sem leituras há mais de 5 min'
          : S.h < seca ? 'Ar seco' : S.h > alta ? 'Humidade alta' : 'Confortável';
        grafico($(el, '[data-c=g]'), S.historico);
      }
    },

    proximos: {
      nome: 'Próximos eventos',
      html: () => `<h3>Próximo na agenda</h3><ul class="lista eventos" data-c="l"></ul>`,
      atualizar(el, E) {
        const hoje = new Date().toLocaleDateString('sv-SE');
        const l = (E.agenda?.proximos || []).slice(0, 3).map((e) => ({ ...e, hora: e.dia === hoje ? e.hora : new Date(e.ts).toLocaleDateString('pt-PT', { weekday: 'short' }) }));
        $(el, '[data-c=l]').innerHTML = eventos(l, 'Nada marcado');
      }
    },

    agenda_hoje: {
      nome: 'Agenda de hoje',
      html: () => `<h3>Hoje</h3><ul class="lista eventos" data-c="l"></ul>`,
      atualizar(el, E) { $(el, '[data-c=l]').innerHTML = eventos(E.agenda?.hoje, 'Dia livre'); }
    },

    agenda_amanha: {
      nome: 'Agenda de amanhã',
      html: () => `<h3>Amanhã</h3><ul class="lista eventos" data-c="l"></ul>`,
      atualizar(el, E) { $(el, '[data-c=l]').innerHTML = eventos(E.agenda?.amanha, 'Nada marcado'); }
    },

    servidor: {
      nome: 'Servidor: CPU, RAM e temperatura',
      html: (_w, C) => `<h3>${esc(C.servidor?.nome || 'Servidor')}</h3><div class="aneis" data-c="a"></div>`,
      atualizar(el, E) {
        const S = E.servidor;
        if (!S) return;
        $(el, '[data-c=a]').innerHTML = anel(S.cpu, 'CPU') + anel(S.ram.pct, `RAM ${num(S.ram.usada, 1)} GB`) +
          anel(S.temperatura, 'Temp.', S.temperatura == null ? '—' : Math.round(S.temperatura) + '°');
      }
    },

    rede: {
      nome: 'Servidor: rede',
      html: () => `<h3>Rede</h3><div class="medio" data-c="v">—</div><svg class="grafico" data-c="g"></svg>`,
      atualizar(el, E) {
        const R = E.servidor?.rede;
        if (!R) return;
        $(el, '[data-c=v]').textContent = `↓ ${num(R.desce, 1)} ↑ ${num(R.sobe, 1)} Mb/s`;
        grafico($(el, '[data-c=g]'), R.historico);
      }
    },

    discos: {
      nome: 'Servidor: discos',
      html: () => `<h3>Discos</h3><div data-c="l" style="display:grid;gap:9px"></div>`,
      atualizar(el, E) {
        const D = E.servidor?.discos;
        if (!D) return;
        $(el, '[data-c=l]').innerHTML = D.map((d) => d.erro
          ? `<div class="sub">${esc(d.nome)}: ${esc(d.erro)}</div>`
          : `<div><div class="kv"><span class="sub">${esc(d.nome)} · ${num(d.total_gb)} GB</span><b>${Math.round(d.pct)}%</b></div>${barra(d.pct)}</div>`).join('');
      }
    },

    stacks: {
      nome: 'Servidor: stacks do Portainer',
      html: () => `<h3>Stacks do Portainer</h3><ul class="lista stacks" data-c="l"></ul>`,
      atualizar(el, E) {
        $(el, '[data-c=l]').innerHTML = (E.stacks || []).map((s) =>
          `<li><span class="ponto ${s.a_correr === s.total ? '' : 'mal'}"></span>${esc(s.nome)}${s.total > 1 ? ` <span class="sub">${s.a_correr}/${s.total}</span>` : ''}</li>`).join('') || '<li class="sub">Sem dados</li>';
      }
    },

    servidor_info: {
      nome: 'Servidor: uptime e consumo',
      html: () => `<h3>Uptime</h3><div class="medio" data-c="u">—</div><div class="kv"><span class="sub">Consumo</span><b data-c="w">—</b></div><div class="kv"><span class="sub">Temp. CPU</span><b data-c="t">—</b></div>`,
      atualizar(el, E) {
        const S = E.servidor;
        if (!S) return;
        $(el, '[data-c=u]').textContent = `${Math.floor(S.uptime / 86400)} d ${Math.floor(S.uptime / 3600) % 24} h`;
        $(el, '[data-c=w]').textContent = S.watts == null ? '—' : Math.round(S.watts) + ' W';
        $(el, '[data-c=t]').textContent = S.temperatura == null ? '—' : Math.round(S.temperatura) + '°';
      }
    },

    pc_aneis: {
      nome: 'PC de jogos: GPU, CPU e VRAM',
      html: (_w, C) => `<h3 data-c="n">${esc(C.gaming?.nome || 'PC de jogos')}</h3><div class="corpo aneis" data-c="a"></div>`,
      atualizar(el, E, C) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        $(el, '[data-c=n]').textContent = `${C.gaming?.nome || 'PC de jogos'}${G.gpu_nome ? ' · ' + G.gpu_nome.replace(/NVIDIA GeForce /i, '') : ''}`;
        const vram = G.vram_total_gb ? (G.vram_usada_gb / G.vram_total_gb) * 100 : null;
        $(el, '.corpo').innerHTML = anel(G.gpu_carga, 'GPU') + anel(G.cpu_carga, 'CPU') + anel(vram, 'VRAM');
      }
    },

    pc_carga: {
      nome: 'PC de jogos: carga da GPU (gráfico)',
      html: () => `<h3>Carga da GPU</h3><div class="corpo" style="display:flex;flex-direction:column;flex:1"><div class="grande" data-c="v">—</div><svg class="grafico" data-c="g"></svg></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        if (!$(el, '[data-c=v]')) $(el, '.corpo').innerHTML = `<div class="grande" data-c="v"></div><svg class="grafico" data-c="g"></svg>`;
        $(el, '[data-c=v]').textContent = num(G.gpu_carga) + '%';
        grafico($(el, '[data-c=g]'), G.historico_gpu, 100);
      }
    },

    pc_temperaturas: {
      nome: 'PC de jogos: temperaturas',
      html: () => `<h3>Temperaturas</h3><div class="corpo" style="display:grid;gap:6px"></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        const l = [['GPU', G.gpu_temp], ['Hotspot GPU', G.gpu_hotspot], ['CPU', G.cpu_temp]].filter(([, v]) => v != null);
        $(el, '.corpo').innerHTML = l.map(([n, v]) => `<div class="kv"><span class="sub">${n}</span><b>${Math.round(v)}°</b></div>`).join('');
      }
    },

    pc_vram: {
      nome: 'PC de jogos: VRAM',
      html: () => `<h3>VRAM</h3><div class="corpo" style="display:grid;gap:6px"></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        const pct = G.vram_total_gb ? (G.vram_usada_gb / G.vram_total_gb) * 100 : 0;
        $(el, '.corpo').innerHTML = `<div class="medio">${num(G.vram_usada_gb, 1)} GB</div>${barra(pct)}<div class="sub">de ${num(G.vram_total_gb)} GB</div>`;
      }
    },

    pc_consumo: {
      nome: 'PC de jogos: consumo da GPU',
      html: () => `<h3>Consumo da GPU</h3><div class="corpo"></div>`,
      atualizar(el, E) {
        const G = E.gaming;
        if (pcDesligado(el, G)) return;
        $(el, '.corpo').innerHTML = `<div class="grande">${num(G.gpu_watts)} W</div>`;
      }
    },

    historico: {
      nome: 'Gráfico de histórico (ex.: sala nas últimas 24 h)',
      opcao: 'metrica', // o admin mostra a métrica e o número de horas
      html: () => `<h3 data-c="tit">Histórico</h3><div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><span class="medio" data-c="v">—</span><span class="sub" data-c="mm"></span></div><svg class="grafico" data-c="g"></svg>`,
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
            $(el, '[data-c=tit]').textContent = `${d.nome} · ${horas >= 48 ? horas / 24 + ' dias' : horas + ' h'}`;
            if (!vals.length) { $(el, '[data-c=mm]').textContent = 'Ainda sem dados guardados'; return; }
            $(el, '[data-c=v]').textContent = fmt(vals.at(-1));
            $(el, '[data-c=mm]').textContent = `mín ${fmt(Math.min(...vals))} · máx ${fmt(Math.max(...vals))}`;
            grafico($(el, '[data-c=g]'), vals.length > 1 ? vals : [vals[0], vals[0]]);
          })
          .catch(() => { el._buscado = 0; });
      }
    },

    camara: {
      nome: 'Câmara',
      opcao: 'camara', // o admin mostra uma lista para escolher qual câmara
      html: (w, C) => {
        const cam = C.cameras?.lista?.[w.opcao ?? 0];
        const base = C.cameras?.go2rtc_publico;
        if (!cam || !base) {
          return `<span class="etiqueta">Câmara ${(w.opcao ?? 0) + 1}</span>${iconeCamara}<div class="sub">Por configurar</div><div class="sub" style="font-size:12px;opacity:.7">Adiciona a câmara no painel de admin</div>`;
        }
        return `<span class="etiqueta">${esc(cam.nome)}</span><iframe src="${esc(base)}/stream.html?src=${encodeURIComponent(cam.id)}&mode=mse,webrtc" title="${esc(cam.nome)}" allow="autoplay" loading="lazy"></iframe>`;
      },
      classe: (w, C) => (C.cameras?.lista?.[w.opcao ?? 0] && C.cameras?.go2rtc_publico ? 'camara clicavel' : 'camara semCam'),
      clicavel: 'camara',
      atualizar() {}
    }
  };

  window.UTIL = { esc, num };
})();
