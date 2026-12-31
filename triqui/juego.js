// Reglas de Triqui y estrategia de la máquina. No toca la página.
// Las casillas van de 0 a 8 y la partida se deduce de la lista de jugadas.
const Juego = (() => {
  const LINEAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

  const turno = p => (p.inicia + p.jugadas.length) % 2;
  function casillas({ inicia, jugadas }) {
    const c = Array(9).fill(null);
    jugadas.forEach((j, i) => { c[j] = (inicia + i) % 2; });
    return c;
  }
  const lineaGanadora = c => LINEAS.find(([a, b, d]) => c[a] !== null && c[a] === c[b] && c[a] === c[d]) || null;

  const jugadaValida = (jugadas, j) => Number.isInteger(j) && j >= 0 && j < 9 && !jugadas.includes(j);
  const jugadasValidas = jugadas => Array.isArray(jugadas) && jugadas.every((j, i) => jugadaValida(jugadas.slice(0, i), j));

  // Anota la marca de quien tiene el turno. Devuelve false si no se puede.
  function registrar(p, j) {
    if (p.fase !== 'juego' || !jugadaValida(p.jugadas, j)) return false;
    const autor = turno(p);
    p.jugadas.push(j);
    if (lineaGanadora(casillas(p))) {
      p.fase = 'fin';
      p.ganadores = [autor];
      p.victorias[autor]++;
    } else if (p.jugadas.length === 9) {
      p.fase = 'fin';
      p.ganadores = [0, 1];
    }
    return true;
  }

  // Resultado con el mejor juego de ambos, para quien tiene el turno. Ganar pronto vale más.
  function valor(c, yo) {
    if (lineaGanadora(c)) return -10;
    const libres = c.flatMap((x, i) => x === null ? [i] : []);
    if (!libres.length) return 0;
    return Math.max(...libres.map(i => valorDe(c, i, yo)));
  }
  function valorDe(c, i, yo) {
    c[i] = yo;
    const v = -valor(c, 1 - yo);
    c[i] = null;
    return v - Math.sign(v);
  }

  function jugarMaquina(p, nivel, azar = Math.random) {
    const c = casillas(p), yo = turno(p), libres = c.flatMap((x, i) => x === null ? [i] : []);
    const alAzar = lista => lista[Math.floor(azar() * lista.length)];
    const completa = quien => libres.find(i => { c[i] = quien; const g = lineaGanadora(c); c[i] = null; return g; });
    if (nivel === 'facil') return alAzar(libres);
    if (nivel === 'normal') return completa(yo) ?? completa(1 - yo) ?? alAzar(libres);
    if (libres.length === 9) return alAzar([0, 2, 4, 6, 8]);
    const valores = libres.map(i => valorDe(c, i, yo)), mejor = Math.max(...valores);
    return alAzar(libres.filter((_, i) => valores[i] === mejor));
  }

  return { turno, casillas, lineaGanadora, jugadasValidas, registrar, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
