// Reglas de Buscaminas y generador de tableros. No toca la página.
//
// Es una carrera: todos reciben el mismo tablero, con el mismo comienzo abierto, y cada
// uno lo despeja en su dispositivo. A la mesa solo llega cuántas celdas lleva cada uno.
// Entre varios, una mina deja quieto unos segundos; en solitario, termina la partida.
const Juego = (() => {
  const TABLEROS = {
    pequeno: { columnas: 9, filas: 9, minas: 10, minutos: 5 },
    mediano: { columnas: 9, filas: 14, minas: 21, minutos: 10 },
    grande: { columnas: 10, filas: 18, minas: 34, minutos: 15 },
  };
  const PREVIA = 4000, CASTIGO = 8000;

  const opcionesValidas = o => Object.hasOwn(TABLEROS, o.tablero);
  const seguras = t => t.columnas * t.filas - t.minas;

  // Celdas que tocan a cada celda. Se calcula una vez por tamaño.
  const guardadas = {};
  function vecinas({ columnas, filas }) {
    return guardadas[`${columnas}x${filas}`] ||= Array.from({ length: columnas * filas }, (_, i) => {
      const f = Math.floor(i / columnas), c = i % columnas, lista = [];
      for (let y = f - 1; y <= f + 1; y++) for (let x = c - 1; x <= c + 1; x++) {
        if ((y !== f || x !== c) && y >= 0 && y < filas && x >= 0 && x < columnas) lista.push(y * columnas + x);
      }
      return lista;
    });
  }
  // Número de cada celda, o -1 si es mina.
  function numeros(t, minas) {
    const hay = new Set(minas);
    return vecinas(t).map((v, i) => hay.has(i) ? -1 : v.filter(x => hay.has(x)).length);
  }

  // Abre una celda y, si es un cero, todo lo que se abre con ella. Modifica `abiertas` (un Set).
  function abrir(t, nums, abiertas, celda, marcas = new Set()) {
    const pila = [celda];
    while (pila.length) {
      const i = pila.pop();
      if (abiertas.has(i) || nums[i] < 0 || marcas.has(i)) continue;
      abiertas.add(i);
      if (!nums[i]) pila.push(...vecinas(t)[i]);
    }
  }

  // Si se puede despejar sin adivinar, comparando de a uno y de a dos números.
  function tieneLogica(t, nums, inicio) {
    const v = vecinas(t), abiertas = new Set(), minas = new Set();
    abrir(t, nums, abiertas, inicio);
    for (let cambio = true; cambio;) {
      cambio = false;
      const pistas = [];
      for (const i of abiertas) {
        const tapadas = v[i].filter(x => !abiertas.has(x) && !minas.has(x));
        if (tapadas.length) pistas.push({ tapadas, faltan: nums[i] - v[i].filter(x => minas.has(x)).length });
      }
      const concluir = (celdas, son) => {
        for (const c of celdas) if (son) minas.add(c); else abrir(t, nums, abiertas, c);
        cambio = true;
      };
      for (const { tapadas, faltan } of pistas) {
        if (!faltan) concluir(tapadas, false);
        else if (faltan === tapadas.length) concluir(tapadas, true);
      }
      if (cambio) continue;
      buscar: for (const a of pistas) for (const b of pistas) {
        if (a === b || a.tapadas.length >= b.tapadas.length || !a.tapadas.every(x => b.tapadas.includes(x))) continue;
        const resto = b.tapadas.filter(x => !a.tapadas.includes(x)), faltan = b.faltan - a.faltan;
        if (!faltan || faltan === resto.length) { concluir(resto, faltan > 0); break buscar; }
      }
    }
    return abiertas.size === seguras(t);
  }

  function crearTablero(nombre, azar = Math.random) {
    const t = TABLEROS[nombre], total = t.columnas * t.filas, inicio = Math.floor(t.filas / 2) * t.columnas + Math.floor(t.columnas / 2);
    const libres = Array.from({ length: total }, (_, i) => i).filter(i => i !== inicio && !vecinas(t)[inicio].includes(i));
    let minas;
    for (let intento = 0; intento < 3000; intento++) {
      const bolsa = [...libres];
      minas = Array.from({ length: t.minas }, () => bolsa.splice(Math.floor(azar() * bolsa.length), 1)[0]).sort((a, b) => a - b);
      if (tieneLogica(t, numeros(t, minas), inicio)) break;
    }
    return { minas, inicio };
  }

  function crearMesa({ opciones, jugadores, anterior }, ahora) {
    return { fase: 'previa', limite: ahora + PREVIA, tablero: opciones.tablero, ...crearTablero(opciones.tablero), serie: (anterior?.serie || 0) + 1, empezo: 0, duro: 0,
      puntos: Array(jugadores).fill(0), minasPisadas: Array(jugadores).fill(0), ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
  }
  function terminar(m, ahora, ganadores) {
    Object.assign(m, { fase: 'fin', limite: 0, ganadores, duro: ahora - m.empezo });
    if (ganadores.length === 1) m.victorias[ganadores[0]]++;
  }
  const primeros = m => m.puntos.flatMap((x, j) => x === Math.max(...m.puntos) ? [j] : []);

  function accion(m, j, a, ahora) {
    const total = seguras(TABLEROS[m.tablero]);
    // `serie` evita que un aviso atrasado cuente en la revancha.
    if (m.fase !== 'jugar' || a.serie !== m.serie || !(j in m.puntos)) return false;
    if (a.t === 'mina') {
      m.minasPisadas[j]++;
      if (m.puntos.length === 1) terminar(m, ahora, []);
      return true;
    }
    if (a.t !== 'avance' || !Number.isInteger(a.total) || a.total <= m.puntos[j] || a.total > total) return false;
    m.puntos[j] = a.total;
    if (a.total === total) terminar(m, ahora, [j]);
    return true;
  }
  function latir(m, ahora) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'previa') Object.assign(m, { fase: 'jugar', empezo: ahora, limite: m.puntos.length > 1 ? ahora + TABLEROS[m.tablero].minutos * 60000 : 0 });
    else terminar(m, ahora, primeros(m));
    return true;
  }
  const visible = m => m;

  // La máquina no mira el tablero: despeja una celda cada tanto.
  const ESPERA = { facil: 2600, normal: 1500, dificil: 900 };
  const jugarMaquina = (m, j) => m.fase === 'jugar' ? { t: 'avance', serie: m.serie, total: m.puntos[j] + 1 } : null;

  return { TABLEROS, CASTIGO, ESPERA, opcionesValidas, seguras, vecinas, numeros, abrir, tieneLogica, crearTablero, crearMesa, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
