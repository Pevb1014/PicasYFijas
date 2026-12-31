// Picas y Fijas en línea, para 2 o 3 jugadores: ver comun/sala-secretos.js.
const Sala = (() => {
  const J = typeof Juego !== 'undefined' ? Juego : require('./juego.js');
  const S = typeof SalaSecretos !== 'undefined' ? SalaSecretos : require('../comun/sala-secretos.js');
  const { propias, completa, registrar, responder } = J;
  return S({ propias, completa, registrar, responder,
    secretoValido: J.esValido,
    intentoValido: (_, x) => J.esValido(x),
    pistaValida: (_, __, r) => Number.isInteger(r.fijas) && Number.isInteger(r.picas)
      && r.fijas >= 0 && r.picas >= 0 && r.fijas + r.picas <= J.LARGO,
    honesto: (p, j, secreto) => p.jugadas.every(g => {
      if (g.autor === j) return true;
      const c = J.calificar(secreto, g.intento);
      return c.fijas === g.pistas[j].fijas && c.picas === g.pistas[j].picas;
    }),
  });
})();
if (typeof module !== 'undefined') module.exports = Sala;
