// Reglas de Pinball. No toca la página.
//
// Cada jugador tiene su mesa en su dispositivo (ver mesa.js) y tres bolas; aquí solo
// llegan los puntos y las bolas perdidas. En línea juegan todos a la vez. En
// multijugador local se turnan, una bola cada uno. Una persona sola juega por su marca.
const Juego = (() => {
  const BOLAS = 3, PREVIA = 3000, TOPE = 8 * 60000; // en línea, por si alguien se va

  const opcionesValidas = o => Boolean(o) && typeof o === 'object';
  function crearMesa({ jugadores, modo, anterior }, ahora) {
    return { fase: 'previa', limite: ahora + PREVIA, modo, serie: (anterior?.serie || 0) + 1, turno: modo === 'local' ? 0 : -1,
      bolas: Array(jugadores).fill(BOLAS), puntos: Array(jugadores).fill(0), ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
  }
  function terminar(m) {
    const mayor = Math.max(...m.puntos);
    Object.assign(m, { fase: 'fin', limite: 0, ganadores: m.puntos.flatMap((x, j) => x === mayor ? [j] : []) });
    if (m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
  }
  function accion(m, j, a) {
    // `serie` evita que un aviso atrasado cuente en la revancha.
    if (m.fase !== 'jugar' || a.serie !== m.serie || !(m.bolas[j] > 0) || (m.turno >= 0 && m.turno !== j)) return false;
    if (!Number.isInteger(a.total) || a.total < m.puntos[j] || a.total > 1e8) return false;
    if (a.t === 'puntos') {
      if (a.total === m.puntos[j]) return false;
      m.puntos[j] = a.total;
      return true;
    }
    if (a.t !== 'perdida' || a.quedan !== m.bolas[j] - 1) return false;
    m.puntos[j] = a.total;
    m.bolas[j]--;
    if (m.bolas.every(b => !b)) terminar(m);
    else if (m.turno >= 0) do m.turno = (m.turno + 1) % m.bolas.length; while (!m.bolas[m.turno]);
    return true;
  }
  function latir(m, ahora) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'previa') Object.assign(m, { fase: 'jugar', limite: m.modo === 'linea' ? ahora + TOPE : 0 });
    else terminar(m);
    return true;
  }
  const visible = m => m;

  return { BOLAS, opcionesValidas, crearMesa, accion, latir, visible, ESPERA: {}, jugarMaquina: () => null };
})();
if (typeof module !== 'undefined') module.exports = Juego;
