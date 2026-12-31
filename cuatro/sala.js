// Cuatro en línea en línea: ver comun/sala-turnos.js.
const Sala = (() => {
  const J = typeof Juego !== 'undefined' ? Juego : require('./juego.js');
  const T = typeof SalaTurnos !== 'undefined' ? SalaTurnos : require('../comun/sala-turnos.js');
  return T({ turno: J.turno, registrar: J.registrar });
})();
if (typeof module !== 'undefined') module.exports = Sala;
