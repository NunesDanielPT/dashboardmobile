// Pop-up da agenda: o mês inteiro, com setas (ou swipe) para andar pelos meses e os eventos do dia escolhido.
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => window.UTIL.esc(s);
  const CORES = ['#0a84ff', '#ff9f0a', '#30d158', '#ff375f', '#bf5af2', '#64d2ff', '#ffd60a'];
  const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const cache = new Map();
  let ano, mes, escolhido, eventos = [];
  const coresCal = new Map();

  const iso = (d) => d.toLocaleDateString('sv-SE');
  const corDe = (cal) => {
    if (!coresCal.has(cal)) coresCal.set(cal, CORES[coresCal.size % CORES.length]);
    return coresCal.get(cal);
  };

  async function buscar(a, m) {
    const k = `${a}-${m}`;
    if (cache.has(k) && Date.now() - cache.get(k).quando < 5 * 60000) return cache.get(k).eventos;
    const r = await fetch(`/api/agenda?ano=${a}&mes=${m}`);
    const d = await r.json();
    if (d.erro && !d.eventos.length) throw new Error(d.erro);
    cache.set(k, { quando: Date.now(), eventos: d.eventos });
    return d.eventos;
  }

  async function mostrar() {
    const titulo = new Date(ano, mes - 1, 1).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });
    $('mTitulo').textContent = titulo.charAt(0).toUpperCase() + titulo.slice(1);
    $('mAviso').textContent = 'A carregar…';
    desenharGrelha();
    try {
      eventos = await buscar(ano, mes);
      $('mAviso').textContent = eventos.length ? '' : 'Sem eventos neste mês';
    } catch (e) {
      eventos = [];
      $('mAviso').textContent = 'Não foi possível ler o calendário: ' + e.message;
    }
    desenharGrelha();
    desenharDia();
  }

  function desenharGrelha() {
    const primeiro = new Date(ano, mes - 1, 1);
    const desvio = (primeiro.getDay() + 6) % 7; // segunda = 0
    const hoje = iso(new Date());
    const celulas = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(ano, mes - 1, 1 - desvio + i);
      const k = iso(d);
      const doMes = d.getMonth() === mes - 1;
      const doDia = doMes ? eventos.filter((e) => e.dia === k) : [];
      celulas.push(`<button class="mDia ${doMes ? '' : 'fora'} ${k === hoje ? 'hoje' : ''} ${k === escolhido ? 'escolhido' : ''}" data-dia="${k}" ${doMes ? '' : 'tabindex="-1"'}>
        <span class="n">${d.getDate()}</span>
        ${doDia.slice(0, 2).map((e) => `<span class="ev" style="--c:${corDe(e.calendario)}">${e.diaTodo ? '' : `<b>${esc(e.hora)}</b> `}${esc(e.titulo)}</span>`).join('')}
        ${doDia.length > 2 ? `<span class="mais">+${doDia.length - 2}</span>` : ''}
      </button>`);
    }
    // última linha vazia escondida quando o mês cabe em 5 semanas
    const linhas = Math.ceil((desvio + new Date(ano, mes, 0).getDate()) / 7);
    $('mGrelha').style.gridTemplateRows = `auto repeat(${linhas},minmax(0,1fr))`;
    $('mGrelha').innerHTML = DIAS.map((d) => `<span class="semana">${d}</span>`).join('') + celulas.slice(0, linhas * 7).join('');
  }

  function desenharDia() {
    const d = new Date(escolhido + 'T12:00:00');
    const t = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
    $('mDiaTitulo').textContent = t.charAt(0).toUpperCase() + t.slice(1);
    const lista = eventos.filter((e) => e.dia === escolhido);
    $('mDiaLista').innerHTML = lista.length ? lista.map((e) => `<li style="--c:${corDe(e.calendario)}">
        <time>${e.diaTodo ? 'Dia todo' : esc(e.hora) + (e.fimHora ? '–' + esc(e.fimHora) : '')}</time>
        <b>${esc(e.titulo)}</b>
        <small>${esc(e.calendario)}${e.local ? ' · ' + esc(e.local) : ''}</small></li>`).join('')
      : '<li class="vazio">Nada marcado</li>';
  }

  function mudarMes(d) {
    mes += d;
    if (mes < 1) { mes = 12; ano--; }
    if (mes > 12) { mes = 1; ano++; }
    const hoje = new Date();
    escolhido = (ano === hoje.getFullYear() && mes === hoje.getMonth() + 1) ? iso(hoje) : iso(new Date(ano, mes - 1, 1));
    mostrar();
  }

  addEventListener('DOMContentLoaded', () => {
    $('mAntes').onclick = () => mudarMes(-1);
    $('mDepois').onclick = () => mudarMes(1);
    $('mHoje').onclick = () => { const h = new Date(); ano = h.getFullYear(); mes = h.getMonth() + 1; escolhido = iso(h); mostrar(); };
    $('mGrelha').addEventListener('click', (e) => {
      const b = e.target.closest('.mDia');
      if (!b) return;
      const [a, m] = b.dataset.dia.split('-').map(Number);
      escolhido = b.dataset.dia;
      if (a !== ano || m !== mes) { ano = a; mes = m; mostrar(); return; }
      desenharGrelha(); desenharDia();
    });
    // swipe para o lado muda de mês
    let x0 = null;
    $('mGrelha').addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    $('mGrelha').addEventListener('pointerup', (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 60) mudarMes(dx < 0 ? 1 : -1);
    });
  });

  window.abrirMes = () => {
    const h = new Date();
    ano = h.getFullYear(); mes = h.getMonth() + 1; escolhido = iso(h);
    $('popMes').classList.add('aberto');
    mostrar();
  };
})();
