// Reglas de Cuadritos y estrategia de la máquina. No toca la página.
//
// La hoja tiene n × n cuadritos y su borde ya cuenta como línea, así que solo se
// dibujan las líneas interiores, y cada una separa siempre dos cuadritos.
// La partida entera se deduce de la lista de jugadas (números de línea).
const Cuadritos = (() => {
  const TAMANOS = [5, 7, 10];

  // lineas[i] = { fila, col, dir, cajas: [a, b] }. dir 'h': debajo de la caja a; 'v': a su derecha.
  const guardadas = {};
  function geometria(n) {
    if (guardadas[n]) return guardadas[n];
    const lineas = [];
    for (let fila = 0; fila < n - 1; fila++) for (let col = 0; col < n; col++) {
      lineas.push({ fila, col, dir: 'h', cajas: [fila * n + col, (fila + 1) * n + col] });
    }
    for (let fila = 0; fila < n; fila++) for (let col = 0; col < n - 1; col++) {
      lineas.push({ fila, col, dir: 'v', cajas: [fila * n + col, fila * n + col + 1] });
    }
    const porCaja = Array.from({ length: n * n }, () => []);
    lineas.forEach((l, i) => l.cajas.forEach(c => porCaja[c].push(i)));
    return guardadas[n] = { n, lineas, porCaja };
  }

  // Reconstruye el tablero: quién puso cada línea, de quién es cada caja y a quién le toca.
  function tablero(n, inicia, jugadas, jugadores = 2) {
    const g = geometria(n);
    const lineas = Array(g.lineas.length).fill(null), duenos = Array(n * n).fill(null);
    const faltan = g.porCaja.map(l => l.length), puntos = Array(jugadores).fill(0);
    let turno = inicia, cerradas = 0;
    for (const j of jugadas) {
      lineas[j] = turno;
      cerradas = 0;
      for (const c of g.lineas[j].cajas) if (--faltan[c] === 0) { duenos[c] = turno; puntos[turno]++; cerradas++; }
      if (!cerradas) turno = (turno + 1) % jugadores; // quien cierra juega otra vez
    }
    return { lineas, duenos, puntos, turno, cerradas, fin: jugadas.length === lineas.length };
  }

  const jugadaValida = (n, jugadas, j) => Number.isInteger(j) && j >= 0 && j < geometria(n).lineas.length && !jugadas.includes(j);
  const jugadasValidas = (n, jugadas) => TAMANOS.includes(n) && Array.isArray(jugadas)
    && jugadas.every((j, i) => jugadaValida(n, jugadas.slice(0, i), j));

  // Anota la línea de quien tiene el turno. Devuelve false si no se puede.
  function registrar(p, j) {
    if (p.fase !== 'juego' || !jugadaValida(p.n, p.jugadas, j)) return false;
    p.jugadas.push(j);
    const t = tablero(p.n, p.inicia, p.jugadas, p.jugadores);
    if (t.fin) {
      const maximo = Math.max(...t.puntos);
      p.fase = 'fin';
      p.ganadores = t.puntos.flatMap((x, j) => x === maximo ? [j] : []);
      if (p.ganadores.length === 1) p.victorias[p.ganadores[0]]++;
    }
    return true;
  }

  // ---- Máquina ----
  // Se ve el tablero como un grafo: cajas unidas por las líneas libres.
  // grado = líneas que le faltan a la caja. Con grado 1 se puede cerrar ya; una
  // línea es segura si no deja ninguna caja a punto de cerrarse.

  const alAzar = (lista, azar) => lista[Math.floor(azar() * lista.length)];
  const copiar = e => ({ g: e.g, libre: e.libre.slice(), grado: e.grado.slice() });
  function quitar(e, l) {
    let cierra = 0;
    e.libre[l] = false;
    for (const c of e.g.lineas[l].cajas) if (--e.grado[c] === 0) cierra++;
    return cierra;
  }
  const vecina = (e, l, c) => { const [a, b] = e.g.lineas[l].cajas; return a === c ? b : a; };
  const libresDe = (e, c) => e.g.porCaja[c].filter(l => e.libre[l]);

  // Cierra todo lo que se pueda y devuelve cuántas cajas ganó.
  function cerrarTodo(e) {
    let total = 0;
    const pila = e.grado.flatMap((g, c) => g === 1 ? [c] : []);
    while (pila.length) {
      const c = pila.pop();
      if (e.grado[c] !== 1) continue;
      const l = libresDe(e, c)[0], v = vecina(e, l, c);
      total += quitar(e, l);
      if (e.grado[v] === 1) pila.push(v);
    }
    return total;
  }

  // Largos de las cadenas y ciclos de cajas a las que les faltan dos líneas.
  function estructuras(e) {
    const vista = new Set(), cadenas = [], ciclos = [];
    e.grado.forEach((g, inicio) => {
      if (g !== 2 || vista.has(inicio)) return;
      const grupo = [inicio];
      let uniones = 0;
      vista.add(inicio);
      for (let i = 0; i < grupo.length; i++) for (const l of libresDe(e, grupo[i])) {
        const v = vecina(e, l, grupo[i]);
        if (e.grado[v] !== 2) continue;
        uniones++;
        if (!vista.has(v)) { vista.add(v); grupo.push(v); }
      }
      (uniones / 2 === grupo.length ? ciclos : cadenas).push(grupo.length);
    });
    return { cadenas: cadenas.sort((a, b) => a - b), ciclos: ciclos.sort((a, b) => a - b) };
  }

  // Ventaja esperada de quien está obligado a abrir una estructura, si el otro
  // puede sacrificar 2 cajas (4 en un ciclo) para volver a obligarlo.
  function valorDeAbrir({ cadenas, ciclos }) {
    const memo = {};
    const valor = (i, j) => {
      if (i === cadenas.length && j === ciclos.length) return 0;
      const llave = `${i},${j}`;
      if (llave in memo) return memo[llave];
      const abrir = (largo, resto, sacrificio, minimo) =>
        -Math.max(largo + resto, largo >= minimo ? largo - 2 * sacrificio - resto : -Infinity);
      let mejor = -Infinity;
      if (i < cadenas.length) mejor = abrir(cadenas[i], valor(i + 1, j), 2, 3);
      if (j < ciclos.length) mejor = Math.max(mejor, abrir(ciclos[j], valor(i, j + 1), 4, 4));
      return memo[llave] = mejor;
    };
    return valor(0, 0);
  }

  // Tramos que ya se pueden cerrar, desde cada caja a la que le falta una línea.
  function tramos(e) {
    const lista = [], usadas = new Set();
    e.grado.forEach((g, c) => {
      if (g !== 1 || usadas.has(c)) return;
      const lineas = [];
      let caja = c, l = libresDe(e, c)[0], cerrado = false;
      for (;;) {
        lineas.push(l);
        const v = vecina(e, l, caja);
        if (e.grado[v] === 1) { usadas.add(v); cerrado = true; break; }
        if (e.grado[v] !== 2) break;
        caja = v;
        l = libresDe(e, v).find(x => x !== l);
      }
      const largo = lineas.length + (cerrado ? 1 : 0);
      // Línea que regala el final del tramo en vez de cerrarlo.
      const cede = !cerrado && largo === 2 ? { linea: lineas[1], cajas: 2 }
        : cerrado && largo === 4 ? { linea: lineas[1], cajas: 4 } : null;
      lista.push({ primera: lineas[0], largo, cede, puedeCeder: largo >= (cerrado ? 4 : 2) });
    });
    return lista.sort((a, b) => a.puedeCeder - b.puedeCeder || a.largo - b.largo);
  }

  function cerrarConControl(e) {
    const lista = tramos(e), [t] = lista;
    if (lista.length === 1 && t.cede) {
      const resto = copiar(e);
      cerrarTodo(resto);
      const r = estructuras(resto);
      if (r.cadenas.length + r.ciclos.length) {
        const v = valorDeAbrir(r);
        if (-t.cede.cajas - v > t.cede.cajas + v) return t.cede.linea;
      }
    }
    return t.primera;
  }

  // Análisis completo del final de la partida.
  function mejorFinal(e, libres) {
    const memo = new Map();
    const valor = mascara => {
      if (!mascara) return 0;
      if (memo.has(mascara)) return memo.get(mascara);
      let mejor = -Infinity;
      for (let i = 0; i < libres.length; i++) if (mascara & (1 << i)) mejor = Math.max(mejor, probar(i, mascara));
      memo.set(mascara, mejor);
      return mejor;
    };
    const probar = (i, mascara) => {
      const cierra = quitar(e, libres[i]), resto = valor(mascara & ~(1 << i));
      e.libre[libres[i]] = true;
      for (const c of e.g.lineas[libres[i]].cajas) e.grado[c]++;
      return cierra ? cierra + resto : -resto;
    };
    const todas = (1 << libres.length) - 1;
    let mejor = libres[0], maximo = -Infinity;
    libres.forEach((l, i) => { const v = probar(i, todas); if (v > maximo) { maximo = v; mejor = l; } });
    return mejor;
  }

  // Lo mismo entre tres o más: cada quien busca la mayor ventaja sobre su mejor rival.
  // Los puntos se cuentan desde quien juega: [propios, siguiente, …].
  function mejorFinalVarios(e, libres, jugadores) {
    const memo = new Map();
    const ventaja = v => v[0] - Math.max(...v.slice(1));
    const probar = (i, mascara) => {
      const cierra = quitar(e, libres[i]), v = valor(mascara & ~(1 << i));
      e.libre[libres[i]] = true;
      for (const c of e.g.lineas[libres[i]].cajas) e.grado[c]++;
      return cierra ? [v[0] + cierra, ...v.slice(1)] : [v.at(-1), ...v.slice(0, -1)];
    };
    const mejorDe = mascara => {
      let mejor = null;
      for (let i = 0; i < libres.length; i++) if (mascara & (1 << i)) {
        const v = probar(i, mascara);
        if (!mejor || ventaja(v) > ventaja(mejor.v)) mejor = { i, v };
      }
      return mejor;
    };
    function valor(mascara) {
      if (!mascara) return Array(jugadores).fill(0);
      if (!memo.has(mascara)) memo.set(mascara, mejorDe(mascara).v);
      return memo.get(mascara);
    }
    return libres[mejorDe((1 << libres.length) - 1).i];
  }

  // Entre tres o más no hay a quién obligar con certeza: se comparan las mejores
  // opciones jugando muchos finales posibles, durante un tiempo corto.
  const TIEMPO = 200;
  function simular(n, jugadas, e, libres, cierran, jugadores, azar) {
    const costo = l => { const c = copiar(e); quitar(c, l); return cerrarTodo(c); };
    const mezcla = libres.map(l => ({ l, orden: (cierran.includes(l) ? -1 : costo(l)) + azar() / 2 })).sort((a, b) => a.orden - b.orden);
    const opciones = mezcla.slice(0, 10).map(({ l }) => ({ l, total: 0 }));
    // Quién empezó solo cambia la numeración, así que se puede suponer que fue el 0.
    const { turno } = tablero(n, 0, jugadas, jugadores);
    const limite = Date.now() + TIEMPO;
    for (let vuelta = 0; vuelta < 60 && (vuelta < 2 || Date.now() < limite); vuelta++) for (const o of opciones) {
      const lista = [...jugadas, o.l];
      while (lista.length < e.libre.length) lista.push(jugarMaquina(n, lista, 'normal', jugadores, azar));
      const { puntos } = tablero(n, 0, lista, jugadores), mio = puntos[turno];
      const rival = Math.max(...puntos.filter((_, j) => j !== turno));
      o.total += (mio - rival) / 10 + (mio > rival ? 1 : 0);
    }
    return opciones.reduce((a, b) => b.total > a.total ? b : a).l;
  }
  function jugarMaquina(n, jugadas, nivel, jugadores = 2, azar = Math.random) {
    const g = geometria(n);
    const e = { g, libre: Array(g.lineas.length).fill(true), grado: g.porCaja.map(l => l.length) };
    jugadas.forEach(j => quitar(e, j));
    const libres = g.lineas.flatMap((_, i) => e.libre[i] ? [i] : []);
    const cierran = libres.filter(l => g.lineas[l].cajas.some(c => e.grado[c] === 1));

    // Fácil: a veces no ve los cuadritos por cerrar, y no cuida los que regala.
    if (nivel === 'facil') return alAzar(cierran.length && azar() < 0.7 ? cierran : libres, azar);

    const dificil = nivel === 'dificil';
    const duelo = jugadores === 2;
    if (dificil && libres.length <= (duelo ? 14 : 12)) return duelo ? mejorFinal(e, libres) : mejorFinalVarios(e, libres, jugadores);
    if (dificil && !duelo && libres.length <= 60) return simular(n, jugadas, e, libres, cierran, jugadores, azar);
    const seguras = libres.filter(l => g.lineas[l].cajas.every(c => e.grado[c] > 2));
    if (cierran.length) return dificil && duelo && !seguras.length ? cerrarConControl(e) : alAzar(cierran, azar);
    if (seguras.length) return alAzar(seguras, azar);

    // Hay que regalar algo: lo menos posible.
    const costos = libres.map(l => { const c = copiar(e); quitar(c, l); return cerrarTodo(c); });
    const minimo = Math.min(...costos);
    let opciones = libres.filter((_, i) => costos[i] === minimo);
    if (dificil && duelo && minimo === 2) {
      // Partir la pareja por la mitad impide que el rival la use para ceder el turno.
      const medias = opciones.filter(l => g.lineas[l].cajas.every(c => e.grado[c] === 2));
      if (medias.length) opciones = medias;
    }
    return alAzar(opciones, azar);
  }

  return { TAMANOS, geometria, tablero, jugadaValida, jugadasValidas, registrar, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Cuadritos;
