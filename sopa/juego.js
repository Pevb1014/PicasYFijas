// Reglas de Sopa de letras y estrategia de la máquina. No toca la página.
//
// Todos buscan en la misma sopa al mismo tiempo y cada palabra es de quien la encuentre
// primero. Vale un punto por letra. Las celdas van de 0 a n × n - 1.
const Juego = (() => {
  const P = typeof Palabras !== 'undefined' ? Palabras : require('../comun/palabras.js');
  const TAMANOS = { 10: { palabras: 8, tiempo: 180000 }, 12: { palabras: 12, tiempo: 300000 }, 14: { palabras: 16, tiempo: 420000 } };
  const TIEMPOS = { previa: 5000 };
  const FACILES = [[0, 1], [1, 0], [1, 1], [-1, 1]]; // [fila, columna]
  const TODAS = [...FACILES, ...FACILES.map(([f, c]) => [-f, -c])];
  const RELLENO = 'EEEAAAAOOOSSRRNNIIDLLCCTTUUMMPPBGVYQHFJZÑ';

  const opcionesValidas = o => Object.hasOwn(TAMANOS, o.n) && (o.tema === 'azar' || P.temas.includes(o.tema));

  // Celdas en línea recta entre dos, o null si no están alineadas.
  function recta(n, a, b) {
    const fa = Math.floor(a / n), ca = a % n, df = Math.floor(b / n) - fa, dc = b % n - ca, pasos = Math.max(Math.abs(df), Math.abs(dc));
    if (df && dc && Math.abs(df) !== Math.abs(dc)) return null;
    return Array.from({ length: pasos + 1 }, (_, i) => (fa + Math.sign(df) * i) * n + ca + Math.sign(dc) * i);
  }

  function armar(n, tema, azar = Math.random) {
    const direcciones = n === 10 ? FACILES : TODAS; // en las grandes también van al revés
    for (;;) {
      const celdas = Array(n * n).fill(''), puestas = [];
      for (const texto of P.frescas(P.lista(tema), azar)) {
        const clave = P.clave(texto);
        // Una palabra no puede estar dentro de otra.
        if (puestas.length === TAMANOS[n].palabras) break;
        if (!/^[A-ZÑ]+$/.test(clave) || clave.length < 4 || clave.length > n || puestas.some(x => x.clave.includes(clave) || clave.includes(x.clave))) continue;
        for (let intento = 0; intento < 150; intento++) {
          const [df, dc] = P.alAzar(direcciones, azar), f = Math.floor(azar() * n), c = Math.floor(azar() * n);
          const ff = f + df * (clave.length - 1), fc = c + dc * (clave.length - 1);
          if (ff < 0 || ff >= n || fc < 0 || fc >= n) continue;
          const lugar = recta(n, f * n + c, ff * n + fc);
          if (!lugar.every((x, i) => !celdas[x] || celdas[x] === clave[i])) continue;
          lugar.forEach((x, i) => { celdas[x] = clave[i]; });
          puestas.push({ texto, clave, celdas: lugar, de: -1 });
          break;
        }
      }
      if (puestas.length < TAMANOS[n].palabras) continue;
      P.usar(puestas.map(x => x.texto));
      return { letras: celdas.map(x => x || P.alAzar([...RELLENO], azar)).join(''), palabras: puestas.sort((a, b) => a.clave < b.clave ? -1 : 1) };
    }
  }

  function crearMesa({ opciones, jugadores, modo, anterior }, ahora) {
    const n = Number(opciones.n), otros = P.temas.filter(t => t !== anterior?.tema);
    const tema = opciones.tema === 'azar' ? P.alAzar(otros) : opciones.tema;
    const m = { fase: 'previa', limite: 0, modo, n, tema, ...armar(n, tema), puntos: Array(jugadores).fill(0), ganadores: [],
      victorias: anterior?.victorias || Array(jugadores).fill(0) };
    if (modo === 'linea') m.limite = ahora + TIEMPOS.previa;
    else empezar(m, ahora);
    return m;
  }
  function empezar(m, ahora) {
    m.fase = 'buscar';
    m.limite = ahora + TAMANOS[m.n].tiempo;
  }
  function terminar(m) {
    const mayor = Math.max(...m.puntos);
    Object.assign(m, { fase: 'fin', limite: 0, ganadores: m.puntos.flatMap((x, j) => x === mayor ? [j] : []) });
    if (m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
  }

  // Palabra sin encontrar que hay entre dos celdas, leída en cualquier sentido.
  function palabraEntre({ n, letras, palabras }, a, b) {
    const dentro = x => Number.isInteger(x) && x >= 0 && x < n * n;
    const celdas = dentro(a) && dentro(b) && recta(n, a, b);
    if (!celdas) return null;
    const leido = celdas.map(c => letras[c]).join(''), alReves = [...leido].reverse().join('');
    const palabra = palabras.find(x => x.de < 0 && (x.clave === leido || x.clave === alReves));
    return palabra ? { palabra, celdas } : null;
  }
  function accion(m, j, a) {
    if (a.t !== 'hallar' || m.fase !== 'buscar') return false;
    const hallada = palabraEntre(m, a.desde, a.hasta);
    if (!hallada) return false;
    Object.assign(hallada.palabra, { de: j, celdas: hallada.celdas });
    m.puntos[j] += hallada.palabra.clave.length;
    if (m.palabras.every(x => x.de >= 0)) terminar(m);
    return true;
  }
  function latir(m, ahora) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'previa') empezar(m, ahora); else terminar(m);
    return true;
  }
  // Durante la partida no se dice dónde están las que faltan.
  const visible = m => ({ ...m, letras: m.fase === 'previa' ? '' : m.letras,
    palabras: m.palabras.map(x => ({ ...x, celdas: x.de >= 0 || m.fase === 'fin' ? x.celdas : null })) });

  // La máquina encuentra una palabra al azar cada cierto tiempo.
  const ESPERA = { facil: 24000, normal: 15000, dificil: 9000 };
  function jugarMaquina(m, j, nivel, azar = Math.random) {
    const faltan = m.fase === 'buscar' ? m.palabras.filter(x => x.de < 0) : [];
    if (!faltan.length) return null;
    const { celdas } = P.alAzar(faltan, azar);
    return { t: 'hallar', desde: celdas[0], hasta: celdas.at(-1) };
  }

  return { TAMANOS, TIEMPOS, ESPERA, opcionesValidas, recta, armar, crearMesa, palabraEntre, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
