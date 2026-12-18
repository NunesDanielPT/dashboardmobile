// Fundos animados em canvas. A aparência vem do painel de admin (window.APARENCIA).
(() => {
  const cv = document.getElementById('fundo');
  const cx = cv.getContext('2d');
  let W, H, DPR, estrelas = [];
  window.APARENCIA = { fundo: 'solido', cor: '#7c9cff', velocidade: 1, base: '#0a0a10' };
  let colunasMatrix = [];

  function medir() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = cv.width = innerWidth * DPR;
    H = cv.height = innerHeight * DPR;
    estrelas = Array.from({ length: 180 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 0.8 + 0.2, f: Math.random() * 6.28 }));
    colunasMatrix = Array.from({ length: Math.ceil(W / (16 * DPR)) }, () => Math.random() * H);
  }
  addEventListener('resize', medir);
  medir();

  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  let t = 0, antes = performance.now();

  function desenhar(agora) {
    const A = window.APARENCIA;
    const dt = Math.min(agora - antes, 50) / 1000;
    antes = agora;
    t += dt * A.velocidade * (reduzir.matches ? 0 : 1);
    const [r, g, b] = rgb(A.cor || '#7c9cff');
    cx.globalCompositeOperation = 'source-over';

    if (A.fundo === 'solido') {
      cx.fillStyle = A.base || '#0a0a10'; cx.fillRect(0, 0, W, H);
    } else if (A.fundo === 'grelha') {
      // grelha em perspetiva tipo synthwave, com um sol
      const hz = H * 0.52;
      const ceu = cx.createLinearGradient(0, 0, 0, hz);
      ceu.addColorStop(0, A.base || '#12021f'); ceu.addColorStop(1, `rgba(${r},${g},${b},.35)`);
      cx.fillStyle = ceu; cx.fillRect(0, 0, W, hz);
      cx.fillStyle = A.base || '#12021f'; cx.fillRect(0, hz, W, H - hz);
      const sol = cx.createLinearGradient(0, hz - H * 0.32, 0, hz);
      sol.addColorStop(0, '#facc15'); sol.addColorStop(1, `rgb(${r},${g},${b})`);
      cx.fillStyle = sol; cx.beginPath(); cx.arc(W / 2, hz, H * 0.26, Math.PI, 0); cx.fill();
      cx.strokeStyle = `rgba(${r},${g},${b},.75)`; cx.lineWidth = 1.5 * DPR;
      for (let i = -12; i <= 12; i++) { cx.beginPath(); cx.moveTo(W / 2 + i * W * 0.02, hz); cx.lineTo(W / 2 + i * W * 0.16, H); cx.stroke(); }
      const passo = (t * 0.35) % 1;
      for (let k = 0; k < 14; k++) {
        const d = (k + passo) / 14, y = hz + (H - hz) * d * d;
        cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke();
      }
    } else if (A.fundo === 'macos') {
      // wallpaper estilo macOS: manchas de cor suaves a mexer devagar, com colinas por baixo
      const fundo = cx.createLinearGradient(0, 0, W, H);
      fundo.addColorStop(0, '#1e3a8a'); fundo.addColorStop(0.5, '#6d28d9'); fundo.addColorStop(1, '#be185d');
      cx.fillStyle = fundo; cx.fillRect(0, 0, W, H);
      [['#ff9f0a', 0.2, 0.25], ['#ff375f', 0.75, 0.3], ['#0a84ff', 0.35, 0.8], ['#bf5af2', 0.85, 0.85], ['#5ac8fa', 0.55, 0.5]].forEach(([c, bx, by], i) => {
        const x = W * (bx + 0.12 * Math.sin(t * 0.07 + i * 1.9)), y = H * (by + 0.12 * Math.cos(t * 0.06 + i * 2.3));
        const R = Math.max(W, H) * 0.5;
        const gr = cx.createRadialGradient(x, y, 0, x, y, R);
        gr.addColorStop(0, c + 'cc'); gr.addColorStop(1, c + '00');
        cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
      });
      for (let k = 0; k < 3; k++) {
        cx.beginPath(); cx.moveTo(0, H);
        for (let x = 0; x <= W; x += 10 * DPR) {
          const y = H * (0.62 + k * 0.12) + Math.sin((x / W) * 3.2 + t * 0.08 + k * 1.7) * H * 0.07;
          cx.lineTo(x, y);
        }
        cx.lineTo(W, H); cx.closePath();
        cx.fillStyle = ['rgba(255,159,10,.28)', 'rgba(255,55,95,.30)', 'rgba(88,28,135,.45)'][k];
        cx.fill();
      }
    } else if (A.fundo === 'matrix') {
      // letras a cair, a apagar devagar o que ficou para trás
      cx.fillStyle = 'rgba(0,0,0,.08)'; cx.fillRect(0, 0, W, H);
      const tam = 16 * DPR;
      cx.font = `${tam}px monospace`;
      cx.fillStyle = `rgb(${r},${g},${b})`;
      colunasMatrix.forEach((y, i) => {
        cx.fillText(String.fromCharCode(0x30a0 + Math.random() * 96), i * tam, y);
        colunasMatrix[i] = y > H && Math.random() > 0.975 ? 0 : y + tam * dt * 6 * A.velocidade;
      });
    } else if (A.fundo === 'gradiente') {
      const h = (t * 8) % 360, gr = cx.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, `hsl(${h},70%,18%)`); gr.addColorStop(1, `hsl(${(h + 70) % 360},70%,10%)`);
      cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
    } else if (A.fundo === 'estrelas') {
      cx.fillStyle = '#03040b'; cx.fillRect(0, 0, W, H);
      const gr = cx.createRadialGradient(W * 0.8, H * 0.1, 0, W * 0.8, H * 0.1, W * 0.7);
      gr.addColorStop(0, `rgba(${r},${g},${b},.22)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
      for (const s of estrelas) {
        s.x -= s.z * dt * 14 * A.velocidade * DPR;
        if (s.x < 0) s.x += W;
        const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + s.f));
        cx.fillStyle = `rgba(255,255,255,${a * s.z})`;
        cx.beginPath(); cx.arc(s.x, s.y, s.z * 1.4 * DPR, 0, 6.28); cx.fill();
      }
    } else if (A.fundo === 'ondas') {
      const gr = cx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#06071a'); gr.addColorStop(1, '#0c0f2e');
      cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
      for (let k = 0; k < 5; k++) {
        cx.beginPath(); cx.moveTo(0, H);
        for (let x = 0; x <= W; x += 12 * DPR) {
          const y = H * (0.45 + k * 0.1) + Math.sin((x / W) * 6.28 * 1.3 + t * 0.5 + k) * H * 0.06 + Math.sin((x / W) * 6.28 * 0.6 - t * 0.3 + k * 2) * H * 0.04;
          cx.lineTo(x, y);
        }
        cx.lineTo(W, H); cx.closePath();
        cx.fillStyle = `rgba(${r},${g},${b},${0.07 + k * 0.03})`; cx.fill();
      }
    } else { // aurora
      cx.fillStyle = '#05060f'; cx.fillRect(0, 0, W, H);
      cx.globalCompositeOperation = 'lighter';
      [[r, g, b], [255 - r * 0.4, 90, 200], [40, 200, 190]].forEach((c, i) => {
        const x = W * (0.5 + 0.38 * Math.sin(t * 0.13 + i * 2.1));
        const y = H * (0.5 + 0.35 * Math.cos(t * 0.11 + i * 1.7));
        const R = Math.max(W, H) * 0.55;
        const gr = cx.createRadialGradient(x, y, 0, x, y, R);
        gr.addColorStop(0, `rgba(${c.map(Math.round)},.38)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
      });
    }
    requestAnimationFrame(desenhar);
  }
  requestAnimationFrame(desenhar);
})();
