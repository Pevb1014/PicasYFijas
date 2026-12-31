// Dibuja y adivina en línea y en este dispositivo: ver comun/sala-anfitrion.js.
const Sala = (() => {
  const J = typeof Juego !== 'undefined' ? Juego : require('./juego.js');
  const S = typeof SalaAnfitrion !== 'undefined' ? SalaAnfitrion : require('../comun/sala-anfitrion.js');
  return S(J);
})();
if (typeof module !== 'undefined') module.exports = Sala;
