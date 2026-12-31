// Batalla naval en línea: ver comun/sala-secretos.js. El secreto es la flota.
const Sala = (() => {
  const J = typeof Juego !== 'undefined' ? Juego : require('./juego.js');
  const S = typeof SalaSecretos !== 'undefined' ? SalaSecretos : require('../comun/sala-secretos.js');
  return S({ ...J, secretoValido: J.flotaValida });
})();
if (typeof module !== 'undefined') module.exports = Sala;
