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
  window.iconeCamara = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3z"/></svg>';
})();
