// Protocolo en línea de Cuadritos. No toca la página ni la red.
// Cada jugador envía siempre la lista completa de jugadas, así que un mensaje
// perdido o repetido no daña la partida. De cada jugador solo se aceptan jugadas
// válidas que continúen las conocidas y en su turno.
const Sala = (() => {
  const J = typeof Cuadritos !== 'undefined' ? Cuadritos : require('./juego.js');
  const A = typeof Asientos !== 'undefined' ? Asientos : require('../comun/asientos.js');

  function crear({ n, ...opciones }) {
    const sala = { ...A.crear(opciones), anteriores: [] };
    return { modo: 'linea', nivel: '', jugadores: sala.jugadores, nombres: A.nombres(sala), victorias: [],
      n, inicia: 0, jugadas: [], fase: 'espera', ganadores: [], sala };
  }

  function nuevaRonda(p) {
    const s = p.sala;
    s.anteriores = p.jugadas;
    s.ronda++;
    return Object.assign(p, { inicia: (s.ronda - 1) % p.jugadores, jugadas: [], fase: 'juego', ganadores: [] });
  }

  const publico = p => ({ ...A.publico(p.sala), n: p.n, jugadas: p.jugadas, anteriores: p.sala.anteriores });

  // Incorpora a quien escribe. Devuelve si pertenece a la sala.
  function presentar(p, m) {
    if (!m || !J.TAMANOS.includes(m.n) || !Array.isArray(m.jugadas) || !Array.isArray(m.anteriores)) return false;
    if (!A.recibir(p.sala, m)) return false;
    if (p.fase === 'espera') {
      if (m.asientos) p.n = m.n; // el tamaño lo elige quien crea la sala
      p.jugadores = p.sala.jugadores;
      p.nombres = A.nombres(p.sala);
      p.victorias = Array(p.jugadores).fill(0);
      if (A.completa(p.sala)) p.fase = 'juego';
    }
    return true;
  }

  // Aplica las jugadas que ya enviaron los demás. ultimos[clave] = último estado de cada uno.
  function avanzar(p, ultimos) {
    const s = p.sala;
    while (p.fase === 'juego') {
      const { turno } = J.tablero(p.n, p.inicia, p.jugadas, p.jugadores);
      const m = turno !== A.yo(s) && ultimos[s.asientos[turno].clave];
      if (!m) return;
      // Si ya pidió la revancha, su última jugada viene en `anteriores`.
      const suyas = m.ronda === s.ronda ? m.jugadas : m.ronda === s.ronda + 1 ? m.anteriores : [];
      if (!p.jugadas.every((j, i) => suyas[i] === j) || !J.registrar(p, suyas[p.jugadas.length])) return;
    }
  }

  return { crear, nuevaRonda, publico, presentar, avanzar };
})();
if (typeof module !== 'undefined') module.exports = Sala;
