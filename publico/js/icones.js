// Ícones do tempo em SVG (sem ficheiros externos)
(() => {
  const sol = '<circle cx="24" cy="24" r="8" fill="#ffd166"/><g stroke="#ffd166" stroke-width="2.5" stroke-linecap="round">' +
    [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const r = (a * Math.PI) / 180;
      return `<line x1="${24 + Math.cos(r) * 12}" y1="${24 + Math.sin(r) * 12}" x2="${24 + Math.cos(r) * 16}" y2="${24 + Math.sin(r) * 16}"/>`;
    }).join('') + '</g>';
  const nuvem = (x = 0, y = 0, c = '#dfe6ff') =>
    `<path transform="translate(${x} ${y})" fill="${c}" d="M15 36h20a7 7 0 0 0 0-14 10 10 0 0 0-19-2 8 8 0 0 0-1 16z"/>`;
  const gotas = '<g stroke="#7fc8ff" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="39" x2="16" y2="44"/><line x1="25" y1="39" x2="23" y2="44"/><line x1="32" y1="39" x2="30" y2="44"/></g>';
  const flocos = '<g fill="#ffffff"><circle cx="17" cy="42" r="1.8"/><circle cx="25" cy="44" r="1.8"/><circle cx="33" cy="42" r="1.8"/></g>';

  const ICONES = {
    sol,
    parcial: `<g transform="translate(-5 -6) scale(.9)">${sol}</g>` + nuvem(3, 4),
    nuvens: nuvem(-3, -6, '#aab4d8') + nuvem(2, 0),
    chuva: nuvem(0, -4, '#aab4d8') + gotas,
    neve: nuvem(0, -4, '#aab4d8') + flocos,
    trovoada: nuvem(0, -4, '#8f99c0') + '<path d="M24 36l-4 7h5l-3 6" stroke="#ffd166" stroke-width="2.5" fill="none" stroke-linejoin="round"/>'
  };

  window.iconeTempo = (k) => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONES[k] || ICONES.nuvens}</svg>`;
  // Ícones dos controlos (música e PC)
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  window.ICONES = {
    play: svg('<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/>'),
    pausa: svg('<rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/>'),
    seguinte: svg('<path d="M5 6.2v11.6a.8.8 0 0 0 1.2.7l8.6-5.8a.8.8 0 0 0 0-1.4L6.2 5.5A.8.8 0 0 0 5 6.2z"/><rect x="16.5" y="5.5" width="2.8" height="13" rx="1"/>'),
    anterior: svg('<path d="M19 6.2v11.6a.8.8 0 0 1-1.2.7L9.2 12.7a.8.8 0 0 1 0-1.4l8.6-5.8a.8.8 0 0 1 1.2.7z"/><rect x="4.7" y="5.5" width="2.8" height="13" rx="1"/>'),
    menos: svg('<rect x="5" y="11" width="14" height="2.4" rx="1.2"/>'),
    mais: svg('<rect x="5" y="11" width="14" height="2.4" rx="1.2"/><rect x="10.8" y="5" width="2.4" height="14" rx="1.2"/>'),
    ligar: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>',
    nota: svg('<path d="M9 17.5V6.2l10-2.2v11.3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.3" r="2.5"/>')
  };
  window.iconeCamara = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3z"/></svg>';
})();
