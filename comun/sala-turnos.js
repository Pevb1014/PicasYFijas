// Protocolo en línea para juegos por turnos donde todo está a la vista.
// No toca la página ni la red.
// Cada jugador envía siempre la lista completa de jugadas, así que un mensaje
// perdido o repetido no daña la partida. De cada jugador solo se aceptan jugadas
// válidas que continúen las conocidas y en su turno.
//
// El juego aporta: campos (opciones que elige el anfitrión, como el tamaño),
// camposValidos(m), turno(p) y registrar(p, jugada) → si se pudo.
const SalaTurnos = (() => {
  const A = typeof Asientos !== 'undefined' ? Asientos : require('./asientos.js');

  return ({ campos = [], camposValidos = () => true, turno, registrar }) => {
    const elegidos = de => Object.fromEntries(campos.map(c => [c, de[c]]));

    function crear(opciones) {
      const sala = { ...A.crear(opciones), anteriores: [] };
      return { modo: 'linea', nivel: '', jugadores: sala.jugadores, nombres: A.nombres(sala), victorias: [],
        ...elegidos(opciones), inicia: A.inicia(sala), jugadas: [], fase: 'espera', ganadores: [], sala };
    }

    function nuevaRonda(p) {
      const s = p.sala;
      s.anteriores = p.jugadas;
      s.ronda++;
      return Object.assign(p, { inicia: A.inicia(s), jugadas: [], fase: 'juego', ganadores: [] });
    }

    const publico = p => ({ ...A.publico(p.sala), ...elegidos(p), jugadas: p.jugadas, anteriores: p.sala.anteriores });

    // Incorpora a quien escribe. Devuelve si pertenece a la sala.
    function presentar(p, m) {
      if (!m || !camposValidos(m) || !Array.isArray(m.jugadas) || !Array.isArray(m.anteriores)) return false;
      if (!A.recibir(p.sala, m)) return false;
      if (p.fase === 'espera') {
        if (m.asientos) Object.assign(p, elegidos(m));
        p.jugadores = p.sala.jugadores;
        p.nombres = A.nombres(p.sala);
        p.inicia = A.inicia(p.sala);
        p.victorias = Array(p.jugadores).fill(0);
        if (A.completa(p.sala)) p.fase = 'juego';
      }
      return true;
    }

    // Aplica las jugadas que ya enviaron los demás. ultimos[clave] = último estado de cada uno.
    function avanzar(p, ultimos) {
      const s = p.sala;
      while (p.fase === 'juego') {
        const t = turno(p), m = t !== A.yo(s) && ultimos[s.asientos[t].clave];
        if (!m) return;
        // Si ya pidió la revancha, su última jugada viene en `anteriores`.
        const suyas = m.ronda === s.ronda ? m.jugadas : m.ronda === s.ronda + 1 ? m.anteriores : [];
        if (!p.jugadas.every((j, i) => suyas[i] === j) || !registrar(p, suyas[p.jugadas.length])) return;
      }
    }

    return { crear, nuevaRonda, publico, presentar, avanzar };
  };
})();
if (typeof module !== 'undefined') module.exports = SalaTurnos;
