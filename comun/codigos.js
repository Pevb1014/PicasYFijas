// Códigos de sala y claves al azar para el modo en línea.
const Codigos = (() => {
  // Sin 0, O, 1, I ni L, que se confunden al dictarlos.
  const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const aleatorio = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => LETRAS[x % LETRAS.length]).join('');
  return {
    aleatorio,
    nuevo: () => aleatorio(6),
    limpiar: t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, ''),
    valido: c => c.length === 6 && [...c].every(l => LETRAS.includes(l)),
  };
})();
if (typeof module !== 'undefined') module.exports = Codigos;
