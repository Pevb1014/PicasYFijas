// Dibujo de las fichas de Dominó y de la cadena sobre la mesa.
const Fichas = (() => {
  const PUNTOS = { 0: [], 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  // Media ficha de 1 × 1 con centro en (x, y). Acostada, los puntos giran.
  const mitad = (n, x, y, acostada) => PUNTOS[n].map(p => {
    const c = (p % 3 - 1) * 0.27, f = (Math.floor(p / 3) - 1) * 0.27;
    return `<circle cx="${(x + (acostada ? -f : c)).toFixed(2)}" cy="${(y + (acostada ? c : f)).toFixed(2)}" r=".105"/>`;
  }).join('');
  // Ficha con su esquina en (x, y). `a` es la mitad de la izquierda o de arriba.
  function ficha(a, b, x, y, acostada, clase = '') {
    const [w, h] = acostada ? [2, 1] : [1, 2];
    const raya = acostada ? `M${x + 1} ${y + 0.16}v.68` : `M${x + 0.16} ${y + 1}h.68`;
    return `<g class="ficha ${clase}"><rect x="${x + 0.03}" y="${y + 0.03}" width="${w - 0.06}" height="${h - 0.06}" rx=".16"/><path d="${raya}"/>`
      + `${mitad(a, x + 0.5, y + 0.5, acostada)}${mitad(b, acostada ? x + 1.5 : x + 0.5, acostada ? y + 0.5 : y + 1.5, acostada)}</g>`;
  }

  // La cadena crece hacia los dos lados desde la primera ficha: hacia la derecha da la
  // vuelta hacia abajo y hacia la izquierda, hacia arriba. Así las que ya están no se mueven.
  const MITAD = 8; // media mesa, en anchos de ficha
  function cadena(fichas, origen, nueva) {
    if (!fichas.length) return `<svg viewBox="${-MITAD} -2.5 ${MITAD * 2} 5" aria-hidden="true"></svg>`;
    const partes = [], caja = { arriba: -1, abajo: 1 };
    const poner = (cerca, lejos, x, y, acostada, alReves, i) => {
      partes.push(ficha(alReves ? lejos : cerca, alReves ? cerca : lejos, x, y, acostada, i === nueva ? 'nueva' : ''));
      caja.arriba = Math.min(caja.arriba, y);
      caja.abajo = Math.max(caja.abajo, y + (acostada ? 1 : 2));
    };
    // `y` es el eje de la fila; `sentido` es 1 hacia la derecha y `gira`, 1 hacia abajo.
    function brazo(lista, x, sentido, gira, medioAlto) {
      let y = 0, recienGira = false, alto = medioAlto;
      for (const { cerca, lejos, i } of lista) {
        const parada = cerca === lejos && !recienGira, ancho = parada ? 1 : 2;
        if (Math.abs(x + sentido * ancho) > MITAD) {
          const desde = y + gira * alto;
          poner(cerca, lejos, sentido > 0 ? x - 1 : x, gira > 0 ? desde : desde - 2, false, gira < 0, i);
          y = desde + gira * 2.5;
          sentido = -sentido;
          recienGira = true;
          alto = 0.5;
          continue;
        }
        poner(cerca, lejos, sentido > 0 ? x : x - ancho, parada ? y - 1 : y - 0.5, !parada, sentido < 0 && !parada, i);
        x += sentido * ancho;
        alto = parada ? 1 : 0.5;
        recienGira = false;
      }
    }
    const [a, b] = fichas[origen], doble = a === b, ancho = doble ? 1 : 2, alto = doble ? 1 : 0.5;
    poner(a, b, -ancho / 2, -alto, !doble, false, origen);
    brazo(fichas.slice(origen + 1).map(([c, l], k) => ({ cerca: c, lejos: l, i: origen + 1 + k })), ancho / 2, 1, 1, alto);
    brazo(fichas.slice(0, origen).map(([l, c], i) => ({ cerca: c, lejos: l, i })).reverse(), -ancho / 2, -1, -1, alto);
    const alturaMinima = 5, falta = Math.max(0, alturaMinima - (caja.abajo - caja.arriba)) / 2 + 0.25;
    return `<svg viewBox="${-MITAD - 0.1} ${caja.arriba - falta} ${MITAD * 2 + 0.2} ${caja.abajo - caja.arriba + falta * 2}" aria-hidden="true">${partes.join('')}</svg>`;
  }
  const suelta = ([a, b]) => `<svg viewBox="0 0 1 2" aria-hidden="true">${ficha(a, b, 0, 0, false)}</svg>`;
  return { cadena, suelta };
})();
if (typeof module !== 'undefined') module.exports = Fichas;
