// Reglas de Triqui y estrategia de la máquina. No toca la página.
// Entre dos se juega en 3 × 3 y entre tres, en 5 × 5; siempre gana quien alinee tres.
// Las casillas se numeran por filas y la partida se deduce de la lista de jugadas.
const Juego = (() => {
  const L = typeof Lineas !== 'undefined' ? Lineas : require('../comun/lineas.js');
  const TRES = 3, trazos = { 3: L.trazar(3, 3, TRES), 5: L.trazar(5, 5, TRES) };

  const ladoDe = jugadores => jugadores === 3 ? 5 : 3;
  const lado = p => ladoDe(p.jugadores);
  const turno = p => (p.inicia + p.jugadas.length) % p.jugadores;
  function casillas(p) {
    const c = Array(lado(p) ** 2).fill(null);
    p.jugadas.forEach((j, i) => { c[j] = (p.inicia + i) % p.jugadores; });
    return c;
  }
  const lineaGanadora = c => L.ganadora(trazos[Math.sqrt(c.length)], c);

  const jugadaValida = (jugadas, j, jugadores) => Number.isInteger(j) && j >= 0 && j < ladoDe(jugadores) ** 2 && !jugadas.includes(j);
  const jugadasValidas = (jugadas, jugadores) => Array.isArray(jugadas) && jugadas.every((j, i) => jugadaValida(jugadas.slice(0, i), j, jugadores));

  // Anota la marca de quien tiene el turno. Devuelve false si no se puede.
  function registrar(p, j) {
    if (p.fase !== 'juego' || !jugadaValida(p.jugadas, j, p.jugadores)) return false;
    const autor = turno(p);
    p.jugadas.push(j);
    if (lineaGanadora(casillas(p))) {
      p.fase = 'fin';
      p.ganadores = [autor];
      p.victorias[autor]++;
    } else if (p.jugadas.length === lado(p) ** 2) {
      p.fase = 'fin';
      p.ganadores = p.victorias.map((_, k) => k);
    }
    return true;
  }

  const vacias = c => c.flatMap((x, i) => x === null ? [i] : []);
  // Entre dos: resultado con el mejor juego de ambos, para quien tiene el turno. Ganar pronto vale más.
  function valor(c, yo) {
    if (lineaGanadora(c)) return -10;
    const libres = vacias(c);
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
    const c = casillas(p), yo = turno(p), libres = vacias(c), lineas = trazos[lado(p)];
    const alAzar = lista => lista[Math.floor(azar() * lista.length)];
    if (nivel === 'facil') return alAzar(libres);
    if (nivel === 'normal') {
      // Gana si puede; si no, tapa a quien ganaría antes.
      for (let k = 0; k < p.jugadores; k++) {
        const i = libres.find(x => L.completa(lineas, c, x, (yo + k) % p.jugadores));
        if (i !== undefined) return i;
      }
      return alAzar(libres);
    }
    if (p.jugadores === 3) return L.simular({ lineas, casillas: c, libres: vacias, turno: yo, jugadores: 3, veces: 40 }, azar);
    if (libres.length === 9) return alAzar([0, 2, 4, 6, 8]);
    const valores = libres.map(i => valorDe(c, i, yo)), mejor = Math.max(...valores);
    return alAzar(libres.filter((_, i) => valores[i] === mejor));
  }

  return { ladoDe, turno, casillas, lineaGanadora, jugadasValidas, registrar, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
