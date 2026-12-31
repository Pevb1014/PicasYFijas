// Súper Triqui en línea: ver comun/sala-turnos.js.
const Sala = (() => {
  const J = typeof Juego !== 'undefined' ? Juego : require('./juego.js');
  const T = typeof SalaTurnos !== 'undefined' ? SalaTurnos : require('../comun/sala-turnos.js');
  return T({
    campos: ['libre'],
    camposValidos: m => typeof m.libre === 'boolean',
    turno: p => J.estado(p).turno,
    registrar: J.registrar,
  });
})();
if (typeof module !== 'undefined') module.exports = Sala;
