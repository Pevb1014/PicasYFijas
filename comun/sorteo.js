// Azar entre varios dispositivos, sin que ninguno pueda escoger el resultado. No toca la red.
//
// Cada uno parte de una semilla secreta y le aplica SHA-256 muchas veces. El último
// resultado es su ancla, que se publica antes de empezar y lo compromete con todos sus
// números: en el sorteo n revela el que está n pasos antes, y cualquiera comprueba que
// al aplicarle SHA-256 se llega al anterior. El resultado sale de mezclar los de todos,
// así que basta con que uno sea honesto para que nadie lo sepa de antemano.
const Sorteo = (() => {
  const LARGO = 10000; // sorteos que alcanzan con una semilla

  // SHA-256 sin esperas (el del navegador es asíncrono). Solo para textos ASCII.
  const primos = (() => { const l = []; for (let n = 2; l.length < 64; n++) if (l.every(p => n % p)) l.push(n); return l; })();
  const fraccion = x => (x - Math.floor(x)) * 2 ** 32 | 0;
  const INICIO = primos.slice(0, 8).map(p => fraccion(Math.sqrt(p))), K = Int32Array.from(primos, p => fraccion(Math.cbrt(p)));
  const W = new Int32Array(64);
  function sha256(texto) {
    const n = texto.length, bloques = (n + 72) >> 6, m = new Int32Array(bloques * 16), h = Int32Array.from(INICIO);
    for (let i = 0; i < n; i++) m[i >> 2] |= texto.charCodeAt(i) << (24 - (i % 4) * 8);
    m[n >> 2] |= 0x80 << (24 - (n % 4) * 8);
    m[m.length - 1] = n * 8;
    for (let b = 0; b < m.length; b += 16) {
      let [a, c, d, e, f, g, i, j] = h;
      for (let t = 0; t < 64; t++) {
        if (t < 16) W[t] = m[b + t];
        else {
          const x = W[t - 15], y = W[t - 2];
          W[t] = W[t - 16] + W[t - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10);
        }
        const t1 = j + ((f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7)) + (f & g ^ ~f & i) + K[t] + W[t] | 0;
        const t2 = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & c ^ a & d ^ c & d) | 0;
        j = i; i = g; g = f; f = e + t1 | 0; e = d; d = c; c = a; a = t1 + t2 | 0;
      }
      [a, c, d, e, f, g, i, j].forEach((x, k) => { h[k] += x; });
    }
    return Array.from(h, x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  const cadenas = new Map(); // calcularla toma un momento: se guarda mientras la página esté abierta
  function cadena(semilla) {
    if (!cadenas.has(semilla)) {
      const l = Array(LARGO + 1);
      l[LARGO] = sha256(semilla);
      for (let n = LARGO; n > 0; n--) l[n - 1] = sha256(l[n]);
      cadenas.set(semilla, l);
    }
    return cadenas.get(semilla);
  }
  const nueva = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
  const valor = (semilla, n) => cadena(semilla)[n];
  const esValor = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
  // Si `x` es el número n de quien antes reveló `ultimo` = { n, valor }.
  function sigue(ultimo, n, x) {
    if (!esValor(x) || !(n > ultimo.n) || n > LARGO) return false;
    for (let i = ultimo.n; i < n; i++) x = sha256(x);
    return x === ultimo.valor;
  }
  // Del 1 al 6. En `valores` va null por quien no alcanzó a enviar el suyo.
  const cara = (n, valores) => parseInt(sha256(`${n}|${valores.map(v => v || '-').join('|')}`).slice(0, 13), 16) % 6 + 1;

  return { LARGO, sha256, nueva, valor, esValor, sigue, cara };
})();
if (typeof module !== 'undefined') module.exports = Sorteo;
