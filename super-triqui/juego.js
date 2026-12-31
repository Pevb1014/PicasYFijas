// Reglas de Súper Triqui y estrategia de la máquina. No toca la página.
//
// Son nueve tableritos de triqui dentro de uno grande. Una jugada es un número de
// 0 a 80: tablerito × 9 + casilla. La partida se deduce de la lista de jugadas.
const Juego = (() => {
  const LINEAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const LIBRE = -1, EMPATE = 2; // valores de una casilla o tablerito, además de los jugadores 0 y 1

  const hayLinea = (t, desde, quien) => LINEAS.some(([a, b, c]) => t[desde + a] === quien && t[desde + b] === quien && t[desde + c] === quien);

  // Estado: casillas[81], tableros[9], destino (tablerito obligado o -1), turno y
  // ganador (-1 si sigue, 0, 1 o EMPATE).
  const vacio = (inicia, libre) => ({ casillas: Array(81).fill(LIBRE), tableros: Array(9).fill(LIBRE), destino: -1, turno: inicia, ganador: -1, libre });
  const sePuede = (e, j) => Number.isInteger(j) && j >= 0 && j < 81 && e.ganador === -1 && e.casillas[j] === LIBRE
    && e.tableros[Math.floor(j / 9)] === LIBRE && (e.destino === -1 || e.destino === Math.floor(j / 9));

  // Aplica una jugada válida y devuelve cómo deshacerla.
  function poner(e, j) {
    const t = Math.floor(j / 9), casilla = j % 9, quien = e.turno, antes = e.destino;
    e.casillas[j] = quien;
    if (hayLinea(e.casillas, t * 9, quien)) e.tableros[t] = quien;
    else if (!e.casillas.slice(t * 9, t * 9 + 9).includes(LIBRE)) e.tableros[t] = EMPATE;
    if (e.tableros[t] === quien && hayLinea(e.tableros, 0, quien)) e.ganador = quien;
    else if (!e.tableros.includes(LIBRE)) e.ganador = EMPATE;
    // Si el tablerito de destino ya está cerrado, el rival juega donde quiera.
    e.destino = e.libre || e.tableros[casilla] !== LIBRE ? -1 : casilla;
    e.turno = 1 - quien;
    return () => {
      e.casillas[j] = LIBRE;
      e.tableros[t] = LIBRE;
      e.ganador = -1;
      e.destino = antes;
      e.turno = quien;
    };
  }

  function estado({ inicia, libre, jugadas }) {
    const e = vacio(inicia, libre);
    for (const j of jugadas) poner(e, j);
    return e;
  }
  function jugadasValidas({ inicia, libre, jugadas }) {
    if (!Array.isArray(jugadas)) return false;
    const e = vacio(inicia, libre);
    return jugadas.every(j => sePuede(e, j) && poner(e, j));
  }

  // Anota la marca de quien tiene el turno. Devuelve false si no se puede.
  function registrar(p, j) {
    const e = estado(p);
    if (p.fase !== 'juego' || !sePuede(e, j)) return false;
    poner(e, j);
    p.jugadas.push(j);
    if (e.ganador === -1) return true;
    p.fase = 'fin';
    p.ganadores = e.ganador === EMPATE ? [0, 1] : [e.ganador];
    if (e.ganador !== EMPATE) p.victorias[e.ganador]++;
    return true;
  }

  // ---- Máquina ----
  const posibles = e => {
    const lista = [], de = e.destino === -1 ? 0 : e.destino, a = e.destino === -1 ? 8 : e.destino;
    for (let t = de; t <= a; t++) if (e.tableros[t] === LIBRE) for (let j = t * 9; j < t * 9 + 9; j++) if (e.casillas[j] === LIBRE) lista.push(j);
    return lista;
  };

  // Ventaja del jugador 0 en las líneas que todavía puede completar solo uno.
  function lineas(t, desde, una, dos) {
    let total = 0;
    for (const linea of LINEAS) {
      let a = 0, b = 0;
      for (const i of linea) {
        const x = t[desde + i];
        if (x === 0) a++; else if (x === 1) b++; else if (x === EMPATE) { a = b = 1; break; }
      }
      if (a && !b) total += a === 1 ? una : dos;
      else if (b && !a) total -= b === 1 ? una : dos;
    }
    return total;
  }
  function valorar(e) {
    if (e.ganador === EMPATE) return 0;
    if (e.ganador !== -1) return e.ganador === e.turno ? 1e6 : -1e6;
    let total = lineas(e.tableros, 0, 25, 110);
    for (let t = 0; t < 9; t++) if (e.tableros[t] === LIBRE) total += lineas(e.casillas, t * 9, 1, 5);
    return e.turno === 0 ? total : -total;
  }
  function buscar(e, fondo, alfa, beta, limite) {
    if (Date.now() > limite) throw buscar;
    if (!fondo || e.ganador !== -1) return valorar(e) * (1 + fondo / 100); // ganar pronto vale más
    let mejor = -Infinity;
    for (const j of posibles(e)) {
      const deshacer = poner(e, j);
      let v;
      try { v = -buscar(e, fondo - 1, -beta, -alfa, limite); } finally { deshacer(); }
      if (v > mejor) mejor = v;
      if (v > alfa) alfa = v;
      if (alfa >= beta) break;
    }
    return mejor;
  }

  // Fácil juega casi al azar, normal mira 2 jugadas adelante y difícil, las que
  // alcance en `tiempo` milisegundos.
  function jugarMaquina(p, nivel, azar = Math.random, tiempo = 350) {
    const e = estado(p);
    let lista = posibles(e).map(j => [azar(), j]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    if (nivel === 'facil' && azar() < 0.6) return lista[0];
    const fondo = { facil: 1, normal: 2, dificil: 81 - p.jugadas.length }[nivel];
    const limite = nivel === 'dificil' ? Date.now() + tiempo : Infinity;
    for (let f = nivel === 'dificil' ? 1 : fondo; f <= fondo; f++) {
      const notas = new Map();
      let alfa = -Infinity;
      try {
        for (const j of lista) {
          const deshacer = poner(e, j);
          let v;
          try { v = -buscar(e, f - 1, -Infinity, -alfa, limite); } finally { deshacer(); }
          // Con la poda, un empate en nota puede ser peor: solo cuenta la primera.
          notas.set(j, v > alfa ? v : -Infinity);
          alfa = Math.max(alfa, v);
        }
      } catch (error) {
        if (error !== buscar) throw error;
        break; // se acabó el tiempo: vale la última vuelta completa
      }
      lista = lista.sort((a, b) => notas.get(b) === notas.get(a) ? 0 : notas.get(b) - notas.get(a));
      if (Math.abs(alfa) >= 1e6) break;
    }
    return lista[0];
  }

  return { LIBRE, EMPATE, LINEAS, estado, sePuede, jugadasValidas, registrar, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
