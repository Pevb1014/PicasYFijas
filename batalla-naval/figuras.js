// Dibujos de los barcos vistos desde arriba, con la proa a la derecha.
// Cada celda mide 40 × 40. El orden es el de Juego.LARGOS.
const Figuras = (() => {
  const torreta = (x, hacia = 1) => `<path class="linea" d="M${x} 17h${16 * hacia}M${x} 23h${16 * hacia}"/><circle class="detalle" cx="${x}" cy="20" r="6.5"/>`;
  const DIBUJOS = [
    // Portaaviones: pista de despegue, torre a un lado y aviones
    `<path class="casco" d="M8 7h150l14-3h12l12 9v14l-12 9H20L8 31z"/><path class="linea punteada" d="M18 24h166"/><path class="linea" d="M150 12l34 12"/>
     <rect class="detalle" x="92" y="8" width="30" height="8" rx="2"/><path class="detalle" d="M30 17l12-3-12-3 3 3zM54 17l12-3-12-3 3 3z"/>`,
    // Acorazado: tres torretas y puente
    `<path class="casco" d="M6 13q0-5 8-6h84q34 1 56 13-22 12-56 13H14q-8-1-8-6z"/><rect class="detalle" x="58" y="12" width="28" height="16" rx="4"/>
     <circle class="claro" cx="66" cy="20" r="3.5"/><circle class="claro" cx="77" cy="20" r="3.5"/>${torreta(38, -1)}${torreta(100)}${torreta(122)}`,
    // Crucero: una torreta, puente y chimenea
    `<path class="casco" d="M6 14q0-5 7-6h58q27 1 43 12-16 11-43 12H13q-7-1-7-6z"/><rect class="detalle" x="42" y="13" width="24" height="14" rx="3"/>
     <circle class="claro" cx="50" cy="20" r="3.5"/><circle class="linea" cx="24" cy="20" r="7"/>${torreta(80)}`,
    // Submarino: cuerpo redondo, torre y aletas de cola
    `<path class="casco" d="M12 8l8 6h66q28 0 28 6t-28 6H20l-8 6V22H5v-4h7z"/><path class="casco" d="M20 13h64q30 1 30 7t-30 7H20q-6-2-6-7t6-7z"/>
     <ellipse class="detalle" cx="62" cy="20" rx="15" ry="5"/><path class="linea" d="M62 20h9M90 14v12"/>`,
    // Lancha: cabina con parabrisas y motor
    `<path class="casco" d="M10 11q0-3 4-3h30q22 1 31 12-9 11-31 12H14q-4 0-4-3z"/><path class="detalle" d="M26 13h16q8 2 8 7t-8 7H26z"/>
     <path class="claro" d="M42 15q5 1 5 5t-5 5z"/><path class="linea" d="M5 16h5M5 24h5"/>`,
  ];

  // celdas: las del barco, de la primera a la última. clase: '', 'elegida' o 'hundida'.
  function crear({ tipo, celdas, clase = '' }) {
    const largo = celdas.length * 40, vertical = celdas[1] - celdas[0] > 1;
    const e = document.createElement('div');
    e.className = `figura ${clase}`;
    // La fila y la columna 1 de la cuadrícula son los rótulos.
    e.style.gridArea = `${Math.floor(celdas[0] / 10) + 2} / ${celdas[0] % 10 + 2} / span ${vertical ? celdas.length : 1} / span ${vertical ? 1 : celdas.length}`;
    e.innerHTML = `<svg viewBox="0 0 ${vertical ? `40 ${largo}` : `${largo} 40`}" aria-hidden="true"><g${vertical ? ' transform="translate(40 0) rotate(90)"' : ''}>${DIBUJOS[tipo]}</g></svg>`;
    return e;
  }
  return { crear };
})();
