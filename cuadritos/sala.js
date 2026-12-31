// Cuadritos en línea: ver comun/sala-turnos.js.
const Sala = (() => {
  const J = typeof Cuadritos !== 'undefined' ? Cuadritos : require('./juego.js');
  const T = typeof SalaTurnos !== 'undefined' ? SalaTurnos : require('../comun/sala-turnos.js');
  return T({
    campos: ['n'],
    camposValidos: m => J.TAMANOS.includes(m.n),
    turno: p => J.tablero(p.n, p.inicia, p.jugadas, p.jugadores).turno,
    registrar: J.registrar,
  });
})();
if (typeof module !== 'undefined') module.exports = Sala;
