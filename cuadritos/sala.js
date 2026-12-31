// Protocolo en línea de Cuadritos. No toca la página ni la red.
// Cada jugador envía siempre la lista completa de jugadas, así que un mensaje
// perdido o repetido no daña la partida. Solo se aceptan del rival jugadas
// válidas que continúen las propias y en su turno.
const Sala = (() => {
  const J = typeof Cuadritos !== 'undefined' ? Cuadritos : require('./juego.js');
  const { aleatorio } = typeof Codigos !== 'undefined' ? Codigos : require('../comun/codigos.js');

  // El anfitrión empieza las rondas impares y el invitado las pares.
  const quienInicia = s => s.anfitrion === (s.ronda % 2 === 1) ? 0 : 1;

  function crear({ codigo, anfitrion, nombre, n }) {
    const sala = { codigo, anfitrion, nombre, clave: aleatorio(20), ronda: 1, rival: null, rivalRonda: 0, anteriores: [] };
    return { modo: 'linea', nivel: '', nombres: ['Tú', 'Rival'], victorias: [0, 0], n, inicia: quienInicia(sala),
      jugadas: [], fase: 'espera', ganador: null, sala };
  }

  function nuevaRonda(p) {
    p.sala.anteriores = p.jugadas;
    p.sala.ronda++;
    return Object.assign(p, { inicia: quienInicia(p.sala), jugadas: [], fase: 'juego', ganador: null });
  }

  const publico = ({ n, jugadas, sala: s }) => ({ tipo: 'estado', clave: s.clave, nombre: s.nombre, n,
    ronda: s.ronda, jugadas, anteriores: s.anteriores });

  const mensajeValido = m => m && m.tipo === 'estado' && typeof m.clave === 'string' && m.clave.length === 20
    && Number.isInteger(m.ronda) && J.TAMANOS.includes(m.n) && Array.isArray(m.jugadas) && Array.isArray(m.anteriores);

  // Solo el primer rival que entra puede seguir en la sala.
  const esRival = (p, m) => Boolean(mensajeValido(m)) && m.clave !== p.sala.clave && (!p.sala.rival || p.sala.rival === m.clave);

  // Incorpora el estado del rival. Devuelve si algo cambió.
  function recibir(p, m) {
    if (!esRival(p, m)) return false;
    const s = p.sala, antes = JSON.stringify(p);
    if (!s.rival && !s.anfitrion) p.n = m.n; // el tamaño lo elige quien crea la sala
    s.rival = m.clave;
    s.rivalRonda = m.ronda;
    p.nombres[1] = String(m.nombre || '').trim().slice(0, 12) || 'Rival';
    if (p.fase === 'espera') p.fase = 'juego';
    // Si el rival ya pidió la revancha, su última jugada viene en `anteriores`.
    const suyas = m.ronda === s.ronda ? m.jugadas : m.ronda === s.ronda + 1 ? m.anteriores : [];
    if (p.jugadas.every((j, i) => suyas[i] === j)) {
      while (p.fase === 'juego' && p.jugadas.length < suyas.length
        && J.tablero(p.n, p.inicia, p.jugadas).turno === 1 && J.registrar(p, suyas[p.jugadas.length]));
    }
    return JSON.stringify(p) !== antes;
  }

  return { crear, nuevaRonda, publico, esRival, recibir };
})();
if (typeof module !== 'undefined') module.exports = Sala;
