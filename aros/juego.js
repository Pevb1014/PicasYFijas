// Reglas de los Aros en el agua. No toca la página.
//
// Es una carrera: cada jugador tiene su tanque en su dispositivo (ver agua.js) y a la
// mesa solo llega cuántos aros lleva encholados. Gana quien enchole los ocho primero o
// quien lleve más al acabarse el tiempo. Una persona sola juega sin límite, por su marca.
const Juego = (() => {
  const AROS = 8, TIEMPOS = [60, 120, 180], PREVIA = 4000;

  const opcionesValidas = o => TIEMPOS.includes(o.tiempo);
  function crearMesa({ opciones, jugadores, modo, anterior }, ahora) {
    return { fase: 'previa', limite: ahora + PREVIA, modo, tiempo: opciones.tiempo, serie: (anterior?.serie || 0) + 1,
      puntos: Array(jugadores).fill(0), ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
  }
  function terminar(m) {
    const mayor = Math.max(...m.puntos);
    Object.assign(m, { fase: 'fin', limite: 0, ganadores: m.puntos.flatMap((x, j) => x === mayor ? [j] : []) });
    if (m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
  }
  function accion(m, j, a) {
    // `serie` evita que un aviso atrasado cuente en la revancha.
    if (a.t !== 'enchola' || m.fase !== 'jugar' || a.serie !== m.serie || !(j in m.puntos) || a.total !== m.puntos[j] + 1) return false;
    m.puntos[j]++;
    if (m.puntos[j] === AROS) terminar(m);
    return true;
  }
  function latir(m, ahora) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'previa') Object.assign(m, { fase: 'jugar', limite: m.puntos.length > 1 ? ahora + m.tiempo * 1000 : 0 });
    else terminar(m);
    return true;
  }
  const visible = m => m;

  // La máquina no simula el agua: enchola cada tanto. Los tiempos salen de medir la física.
  const ESPERA = { facil: 22000, normal: 13000, dificil: 8000 };
  const jugarMaquina = (m, j) => m.fase === 'jugar' ? { t: 'enchola', serie: m.serie, total: m.puntos[j] + 1 } : null;

  return { AROS, TIEMPOS, ESPERA, opcionesValidas, crearMesa, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
