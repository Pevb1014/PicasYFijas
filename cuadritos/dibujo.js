// Dibuja la hoja de Cuadritos en un <svg>.
const Dibujo = (() => {
  const LADO = 40, MARGEN = 12;

  // Extremos de una línea: 'h' va debajo de su caja y 'v' a su derecha.
  function extremos({ fila, col, dir }) {
    return dir === 'h'
      ? [col * LADO, (fila + 1) * LADO, (col + 1) * LADO, (fila + 1) * LADO]
      : [(col + 1) * LADO, fila * LADO, (col + 1) * LADO, (fila + 1) * LADO];
  }
  const trazo = (l, clase) => {
    const [x1, y1, x2, y2] = extremos(l);
    return `<line class="${clase}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  };
  const escapar = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  // previa = { linea, jugador } muestra dónde quedaría la próxima línea.
  function pintar(svg, n, { lineas, duenos }, iniciales, ultima = -1, previa = null) {
    const g = Cuadritos.geometria(n), total = n * LADO;
    const partes = duenos.map((d, c) => {
      if (d === null) return '';
      const x = (c % n) * LADO, y = Math.floor(c / n) * LADO;
      return `<g class="j${d}"><rect class="caja" x="${x}" y="${y}" width="${LADO}" height="${LADO}"/>`
        + `<text class="inicial" x="${x + LADO / 2}" y="${y + LADO / 2}">${escapar(iniciales[d])}</text></g>`;
    });
    g.lineas.forEach((l, i) => { if (lineas[i] === null) partes.push(trazo(l, 'libre')); });
    g.lineas.forEach((l, i) => { if (lineas[i] !== null) partes.push(trazo(l, `linea j${lineas[i]}${i === ultima ? ' ultima' : ''}`)); });
    if (previa) partes.push(trazo(g.lineas[previa.linea], `previa j${previa.jugador}`));
    partes.push(`<rect class="borde" width="${total}" height="${total}"/>`);
    for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) partes.push(`<circle class="punto" cx="${x * LADO}" cy="${y * LADO}" r="2.6"/>`);
    svg.setAttribute('viewBox', `${-MARGEN} ${-MARGEN} ${total + 2 * MARGEN} ${total + 2 * MARGEN}`);
    svg.innerHTML = partes.join('');
  }

  // Línea libre más cercana a un punto de la pantalla, o -1 si no hay una clara.
  function lineaEn(svg, n, lineas, clienteX, clienteY) {
    const p = new DOMPoint(clienteX, clienteY).matrixTransform(svg.getScreenCTM().inverse());
    let mejor = -1, menor = LADO * 0.5;
    Cuadritos.geometria(n).lineas.forEach((l, i) => {
      if (lineas[i] !== null) return;
      const [x1, y1, x2, y2] = extremos(l);
      const d = Math.hypot(p.x - Math.min(Math.max(p.x, x1), x2), p.y - Math.min(Math.max(p.y, y1), y2));
      if (d < menor) { menor = d; mejor = i; }
    });
    return mejor;
  }

  return { pintar, lineaEn };
})();
