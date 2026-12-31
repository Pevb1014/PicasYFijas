// Reglas de Cuatro en línea y estrategia de la máquina. No toca la página.
// Entre dos se juega en 7 columnas × 6 filas y entre tres, en 9 × 7. Una jugada es la
// columna donde cae la ficha, y la partida se deduce de la lista de jugadas.
const Juego = (() => {
  const L = typeof Lineas !== 'undefined' ? Lineas : require('../comun/lineas.js');
  const MEDIDAS = { 2: { columnas: 7, filas: 6 }, 3: { columnas: 9, filas: 7 } };
  const trazos = Object.fromEntries(Object.entries(MEDIDAS).map(([n, m]) => [n, L.trazar(m.filas, m.columnas, 4)]));

  const turno = p => (p.inicia + p.jugadas.length) % p.jugadores;
  // Casilla donde cae una ficha en esa columna, o -1 si está llena. La fila 0 es la de arriba.
  function caida(c, columna, { columnas, filas }) {
    for (let f = filas - 1; f >= 0; f--) if (c[f * columnas + columna] === null) return f * columnas + columna;
    return -1;
  }
  function casillas(p) {
    const m = MEDIDAS[p.jugadores], c = Array(m.columnas * m.filas).fill(null);
    p.jugadas.forEach((j, i) => { c[caida(c, j, m)] = (p.inicia + i) % p.jugadores; });
    return c;
  }
  const lineaGanadora = (c, jugadores) => L.ganadora(trazos[jugadores], c);

  const jugadaValida = (jugadas, j, jugadores) => {
    const m = MEDIDAS[jugadores];
    return Number.isInteger(j) && j >= 0 && j < m.columnas && jugadas.filter(x => x === j).length < m.filas;
  };
  const jugadasValidas = (jugadas, jugadores) => Array.isArray(jugadas) && jugadas.every((j, i) => jugadaValida(jugadas.slice(0, i), j, jugadores));

  // Suelta la ficha de quien tiene el turno. Devuelve false si no se puede.
  function registrar(p, j) {
    if (p.fase !== 'juego' || !jugadaValida(p.jugadas, j, p.jugadores)) return false;
    const autor = turno(p), m = MEDIDAS[p.jugadores];
    p.jugadas.push(j);
    if (lineaGanadora(casillas(p), p.jugadores)) {
      p.fase = 'fin';
      p.ganadores = [autor];
      p.victorias[autor]++;
    } else if (p.jugadas.length === m.columnas * m.filas) {
      p.fase = 'fin';
      p.ganadores = p.victorias.map((_, k) => k);
    }
    return true;
  }

  function jugarMaquina(p, nivel, azar = Math.random) {
    const m = MEDIDAS[p.jugadores], c = casillas(p), yo = turno(p), lineas = trazos[p.jugadores];
    const alAzar = lista => lista[Math.floor(azar() * lista.length)];
    const caidas = t => Array.from({ length: m.columnas }, (_, k) => caida(t, k, m)).filter(i => i >= 0);
    const libres = caidas(c), columna = i => i % m.columnas;
    if (nivel === 'dificil') return columna(L.simular({ lineas, casillas: c, libres: caidas, turno: yo, jugadores: p.jugadores, veces: 150 }, azar));
    // Gana si puede; si no, tapa a quien ganaría antes. La fácil no siempre se da cuenta.
    for (let k = 0; k < p.jugadores; k++) {
      const i = libres.find(x => L.completa(lineas, c, x, (yo + k) % p.jugadores));
      if (i !== undefined && (nivel === 'normal' || azar() < 0.4)) return columna(i);
    }
    if (nivel === 'facil') return columna(alAzar(libres));
    // Prefiere el centro.
    const medio = (m.columnas - 1) / 2;
    return columna(alAzar(libres.flatMap(i => Array(Math.ceil(medio + 1 - Math.abs(columna(i) - medio))).fill(i))));
  }

  return { MEDIDAS, turno, caida, casillas, lineaGanadora, jugadasValidas, registrar, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
