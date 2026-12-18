// Temas do dashboard: cada tema é um conjunto de letra, estilo dos blocos, cores e fundo animado.
// Escolher um tema no admin copia estes valores para a Aparência; depois pode-se afinar tudo à mão.
(() => {
  // Letras disponíveis (Google Fonts) e os pesos que cada uma tem
  window.FONTES = {
    'Sora': '300;400;500;700',
    'Inter': '300;400;500;700',
    'Manrope': '300;400;500;700',
    'Space Grotesk': '300;400;500;700',
    'Outfit': '300;400;500;700',
    'Poppins': '300;400;500;700',
    'Nunito': '300;400;600;800',
    'Quicksand': '300;400;500;700',
    'Exo 2': '300;400;500;700',
    'Rajdhani': '300;400;500;700',
    'Orbitron': '400;500;700',
    'JetBrains Mono': '300;400;500;700',
    'Righteous': '400',
    'Bebas Neue': '400',
    'VT323': '400'
  };

  window.ESTILOS = [
    ['solido', 'Sólido'],
    ['gradiente', 'Gradiente'],
    ['vidro', 'Vidro colorido'],
    ['vidro-escuro', 'Vidro escuro'],
    ['vidro-claro', 'Vidro claro (estilo macOS)'],
    ['contorno', 'Contorno néon'],
    ['minimal', 'Minimal escuro'],
    ['claro', 'Claro (texto escuro)']
  ];

  window.FUNDOS = [
    ['solido', 'Cor lisa'],
    ['estrelas', 'Estrelas'],
    ['aurora', 'Aurora'],
    ['ondas', 'Ondas'],
    ['gradiente', 'Gradiente'],
    ['grelha', 'Grelha retro'],
    ['matrix', 'Matrix'],
    ['macos', 'Wallpaper macOS']
  ];

  // opacidade: 0–100 (% de cor dos blocos); desfoque: px de desfoque do que está atrás dos blocos
  window.TEMAS = {
    original: { nome: 'Original', fonte: 'Sora', estilo: 'vidro-escuro', fundo: 'aurora', base: '#05060f', paleta: ['#7c9cff'], cantos: 22, espaco: 12, cor: '#7c9cff', opacidade: 45, desfoque: 14 },
    macosClaro: { nome: 'macOS claro', fonte: 'Inter', estilo: 'vidro-claro', fundo: 'macos', base: '#1b2a4a', paleta: ['#0a84ff', '#ff9f0a', '#30d158', '#ff375f', '#bf5af2', '#5ac8fa', '#ffd60a'], cantos: 22, espaco: 14, cor: '#0a84ff', opacidade: 62, desfoque: 28 },
    macosEscuro: { nome: 'macOS escuro', fonte: 'Inter', estilo: 'vidro-escuro', fundo: 'macos', base: '#0b1020', paleta: ['#0a84ff', '#ff9f0a', '#30d158', '#ff375f', '#bf5af2', '#64d2ff', '#ffd60a'], cantos: 22, espaco: 14, cor: '#bf5af2', opacidade: 55, desfoque: 28 },
    mosaico: { nome: 'Mosaico', fonte: 'Sora', estilo: 'solido', fundo: 'solido', base: '#0a0a10', paleta: [], cantos: 16, espaco: 8, cor: '#2563eb' , opacidade: 100, desfoque: 0 },
    vidro: { nome: 'Vidro aurora', fonte: 'Sora', estilo: 'vidro', fundo: 'aurora', base: '#05060f', paleta: ['#7c9cff', '#5ee7ff', '#c39bff', '#3ddc97', '#ff7ab6', '#ffb347'], cantos: 22, espaco: 12, cor: '#7c9cff' , opacidade: 100, desfoque: 16 },
    neon: { nome: 'Néon espacial', fonte: 'Orbitron', estilo: 'contorno', fundo: 'estrelas', base: '#03040b', paleta: ['#22d3ee', '#a78bfa', '#f472b6', '#34d399', '#facc15', '#60a5fa'], cantos: 14, espaco: 10, cor: '#22d3ee' , opacidade: 100, desfoque: 0 },
    standby: { nome: 'StandBy', fonte: 'Inter', estilo: 'minimal', fundo: 'solido', base: '#000000', paleta: ['#ff9f0a', '#30d158', '#0a84ff', '#ff375f', '#bf5af2', '#64d2ff'], cantos: 26, espaco: 10, cor: '#ff9f0a' , opacidade: 100, desfoque: 0 },
    pastel: { nome: 'Pastel', fonte: 'Nunito', estilo: 'claro', fundo: 'gradiente', base: '#1d1b2e', paleta: ['#fde68a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#ddd6fe', '#fed7aa'], cantos: 24, espaco: 10, cor: '#c4b5fd' , opacidade: 100, desfoque: 0 },
    terminal: { nome: 'Terminal retro', fonte: 'VT323', estilo: 'contorno', fundo: 'matrix', base: '#000000', paleta: ['#22c55e', '#4ade80', '#16a34a', '#86efac'], cantos: 4, espaco: 8, cor: '#22c55e' , opacidade: 100, desfoque: 0 },
    porDoSol: { nome: 'Pôr do sol', fonte: 'Poppins', estilo: 'gradiente', fundo: 'ondas', base: '#1a0b14', paleta: ['#f97316', '#ef4444', '#ec4899', '#f59e0b', '#d946ef', '#fb7185'], cantos: 20, espaco: 8, cor: '#f97316' , opacidade: 100, desfoque: 0 },
    oceano: { nome: 'Oceano', fonte: 'Outfit', estilo: 'gradiente', fundo: 'ondas', base: '#03121f', paleta: ['#0ea5e9', '#06b6d4', '#14b8a6', '#3b82f6', '#0284c7', '#2dd4bf'], cantos: 20, espaco: 8, cor: '#06b6d4' , opacidade: 100, desfoque: 0 },
    synthwave: { nome: 'Synthwave', fonte: 'Righteous', estilo: 'vidro', fundo: 'grelha', base: '#12021f', paleta: ['#f0abfc', '#e879f9', '#22d3ee', '#fb7185', '#a855f7', '#facc15'], cantos: 12, espaco: 10, cor: '#e879f9' , opacidade: 100, desfoque: 16 },
    claro: { nome: 'Claro', fonte: 'Manrope', estilo: 'claro', fundo: 'solido', base: '#e7e5e0', paleta: ['#ffffff', '#f1f5f9', '#fef3c7', '#dcfce7', '#e0f2fe', '#fce7f3'], cantos: 18, espaco: 10, cor: '#2563eb' , opacidade: 100, desfoque: 0 },
    cyberpunk: { nome: 'Cyberpunk', fonte: 'Rajdhani', estilo: 'contorno', fundo: 'gradiente', base: '#0b0213', paleta: ['#ff2a6d', '#05d9e8', '#f9f871', '#d300c5', '#00ff9f', '#ff7a00'], cantos: 2, espaco: 8, cor: '#ff2a6d' }
  };

  // Carrega uma letra do Google Fonts (só uma vez)
  const carregadas = new Set();
  window.carregarFonte = (nome) => {
    if (!nome || carregadas.has(nome) || !window.FONTES[nome]) return;
    carregadas.add(nome);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${nome.replace(/ /g, '+')}:wght@${window.FONTES[nome]}&display=swap`;
    document.head.appendChild(l);
  };

  // Escolhe texto branco ou escuro conforme a cor de fundo do bloco (para se ler sempre bem)
  const luz = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return 0.1;
    const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  window.textoParaFundo = (hex, escurecer = 1) => {
    const L = luz(hex) * escurecer;
    const contrasteBranco = 1.05 / (L + 0.05);
    return contrasteBranco >= 3 ? 'claro' : 'escuro';
  };

  // Cor de um bloco: a cor própria do bloco, senão a paleta do tema, senão a cor padrão do widget
  window.corDoBloco = (w, def, A, indice) => w.cor || (A?.paleta?.length ? A.paleta[indice % A.paleta.length] : def.cor);
})();
