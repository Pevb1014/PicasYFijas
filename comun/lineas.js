// Lo que comparten los juegos de alinear marcas para 2 o 3 (Triqui y Cuatro en línea).
// No toca la página.
const Lineas = (() => {
  // Todas las líneas rectas de `largo` casillas en un tablero, y las que pasan por cada casilla.
  function trazar(filas, columnas, largo) {
    const todas = [];
    for (let f = 0; f < filas; f++) for (let c = 0; c < columnas; c++) for (const [df, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const ff = f + df * (largo - 1), cc = c + dc * (largo - 1);
      if (ff < filas && cc >= 0 && cc < columnas) todas.push(Array.from({ length: largo }, (_, i) => (f + df * i) * columnas + c + dc * i));
    }
    return { todas, por: Array.from({ length: filas * columnas }, (_, i) => todas.filter(l => l.includes(i))) };
  }
  const ganadora = (lineas, casillas) => lineas.todas.find(l => casillas[l[0]] !== null && l.every(i => casillas[i] === casillas[l[0]])) || null;
  // Si la marca de j en la casilla i completa una línea.
  const completa = (lineas, casillas, i, j) => lineas.por[i].some(l => l.every(x => x === i || casillas[x] === j));

  // Prueba cada jugada con partidas simuladas en las que todos ganan si pueden y, si no,
  // tapan a otro. libres(casillas) da las casillas donde se puede marcar ahora.
  function simular({ lineas, casillas, libres, turno, jugadores, veces, tope = 350 }, azar = Math.random) {
    const alAzar = l => l[Math.floor(azar() * l.length)];
    const siguiente = j => (j + 1) % jugadores;
    const urgente = (c, j, l) => {
      for (let k = 0, q = j; k < jugadores; k++, q = siguiente(q)) {
        const i = l.find(x => completa(lineas, c, x, q));
        if (i !== undefined) return i;
      }
    };
    function terminar(inicial, j) {
      const c = [...inicial];
      for (let l = libres(c); l.length; l = libres(c), j = siguiente(j)) {
        const i = urgente(c, j, l) ?? alAzar(l);
        if (completa(lineas, c, i, j)) return j;
        c[i] = j;
      }
      return -1;
    }
    const l = libres(casillas), directa = l.find(i => completa(lineas, casillas, i, turno));
    if (directa !== undefined) return directa;
    // Lo que no evita que gane el siguiente, no sirve.
    const seguras = l.filter(i => {
      const c = [...casillas];
      c[i] = turno;
      return !libres(c).some(x => completa(lineas, c, x, siguiente(turno)));
    });
    const candidatas = (seguras.length ? seguras : l).map(i => {
      const c = [...casillas];
      c[i] = turno;
      return { i, c, valor: azar() / 1000 };
    });
    // Una partida por candidata en cada vuelta, para que en un dispositivo lento se corte sin favorecer a ninguna.
    const limite = Date.now() + tope;
    for (let k = 0; k < veces && Date.now() < limite; k++) for (const x of candidatas) {
      const g = terminar(x.c, siguiente(turno));
      x.valor += g === turno ? 1 : g < 0 ? 1 / jugadores : 0;
    }
    return candidatas.reduce((a, b) => b.valor > a.valor ? b : a).i;
  }
  // Marcas de cada jugador: X, O y triángulo.
  const MARCAS = ['<path d="M18 18L82 82M82 18L18 82"/>', '<circle cx="50" cy="50" r="34"/>', '<path d="M50 16L86 80H14Z"/>'];
  const NOMBRES = ['X', 'O', '△'];
  return { trazar, ganadora, completa, simular, MARCAS, NOMBRES };
})();
if (typeof module !== 'undefined') module.exports = Lineas;
