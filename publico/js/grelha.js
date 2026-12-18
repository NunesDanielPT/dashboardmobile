// Grelha do mosaico: cada widget tem posição (x, y) e tamanho (w, h) em células.
// Partilhado entre o dashboard e o editor do admin.
(() => {
  function ocupadas(lista) {
    const s = new Set();
    for (const w of lista) {
      for (let dx = 0; dx < w.w; dx++) for (let dy = 0; dy < w.h; dy++) s.add(`${w.x + dx},${w.y + dy}`);
    }
    return s;
  }

  // O retângulo (x, y, w, h) cabe na página sem tocar nos outros widgets?
  function cabe(widgets, ignorar, x, y, w, h, cols) {
    if (x < 0 || y < 0 || w < 1 || h < 1 || x + w > cols) return false;
    const s = ocupadas(widgets.filter((o, i) => i !== ignorar && o.x != null));
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) if (s.has(`${x + dx},${y + dy}`)) return false;
    return true;
  }

  function primeiroLivre(widgets, w, h, cols, ignorar = -1) {
    for (let y = 0; y < 50; y++) for (let x = 0; x <= cols - w; x++) if (cabe(widgets, ignorar, x, y, w, h, cols)) return { x, y };
    return { x: 0, y: 50 };
  }

  // Garante que todos os widgets têm x, y, w, h válidos (converte o formato antigo "tamanho": "2x1")
  function normalizar(pagina, cols) {
    const colocados = [];
    for (const w of pagina.widgets) {
      if (!w.w || !w.h) {
        const [a, b] = String(w.tamanho || '1x1').split('x').map(Number);
        w.w = w.w || a || 1;
        w.h = w.h || b || 1;
      }
      delete w.tamanho;
      w.w = Math.max(1, Math.min(w.w, cols));
      if (w.x == null || w.y == null || !cabe(colocados, -1, w.x, w.y, w.w, w.h, cols)) {
        Object.assign(w, primeiroLivre(colocados, w.w, w.h, cols));
      }
      colocados.push(w);
    }
    return pagina;
  }

  // Células que ficam vazias (para o editor mostrar "+")
  function vazias(widgets, cols, linhas) {
    const s = ocupadas(widgets.filter((w) => w.x != null));
    const out = [];
    for (let y = 0; y < linhas; y++) for (let x = 0; x < cols; x++) if (!s.has(`${x},${y}`)) out.push({ x, y });
    return out;
  }

  window.GRELHA = { cabe, primeiroLivre, normalizar, vazias };
})();
