// Reglas de Tangram. No toca la página.
//
// clasico   una persona arma una figura, sin límite de tiempo.
// reloj     una persona arma todas las que pueda antes de que se acabe el tiempo.
// duelo     todos reciben la misma silueta y gana la ronda quien la complete primero.
// creativo  por turnos, cada jugador inventa la figura que arman los demás.
//
// En línea todos arman a la vez. En multijugador local se pasan el dispositivo y se
// comparan los tiempos. Quien dirige comprueba cada solución con Geometria.completa.
const Juego = (() => {
  const A = typeof Asientos !== 'undefined' ? Asientos : require('../comun/asientos.js');
  const G = typeof Geometria !== 'undefined' ? Geometria : require('./geometria.js');
  const F = typeof Figuras !== 'undefined' ? Figuras : require('./figuras.js');
  const PREVIA = 3000, RESULTADO = 9000, CREAR = 5 * 60000, ULTIMOS = 90000, MULTA = 15000;
  const ARMAR = [4 * 60000, 6 * 60000, 8 * 60000]; // según el nivel de la figura
  const ANCHO = 9.5, ALTO = 10.6, CENTRO = [4.75, 3.7], CABE = [9, 7]; // el tablero, en unidades de Geometria
  const TIPOS = { maquina: ['clasico', 'reloj'], linea: ['duelo', 'creativo'], local: ['duelo', 'creativo'] };
  const MINUTOS = [3, 5, 10], RONDAS = [1, 3, 5];

  function opcionesValidas(o) {
    if (!o || typeof o !== 'object') return false;
    if (o.tipo === 'clasico') return Boolean(F[o.figura]);
    if (o.tipo === 'reloj') return MINUTOS.includes(o.minutos);
    if (o.tipo === 'duelo') return RONDAS.includes(o.rondas) && [-1, 0, 1, 2].includes(o.nivel);
    return o.tipo === 'creativo';
  }

  const enTablero = piezas => G.centrar(piezas, ...CENTRO);
  // Por qué no sirve una figura inventada, o '' si sirve.
  function problema(piezas) {
    const caja = G.caja(G.todas(piezas));
    return G.problema(piezas) || (caja.ancho > CABE[0] || caja.alto > CABE[1] ? 'grande' : '');
  }

  function barajar(l) {
    const r = [...l];
    for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; }
    return r;
  }
  const deNivel = n => F.flatMap((f, i) => n < 0 || f.nivel === n ? [i] : []);

  function crearMesa({ opciones: o, jugadores, modo, anterior }, ahora) {
    const vacio = x => Array(jugadores).fill(x);
    const m = { fase: 'previa', limite: ahora + PREVIA, tipo: o.tipo, modo, serie: (anterior?.serie || 0) + 1,
      paso: anterior?.paso || 0, // cambia en cada figura y cada turno: descarta lo que llega tarde
      inicio: anterior ? (anterior.inicio + 1) % jugadores : modo === 'linea' ? A.sortear(jugadores) : 0, // el primero que inventa
      ronda: 0, rondas: o.tipo === 'duelo' ? o.rondas : o.tipo === 'creativo' ? jugadores : 1,
      figura: -1, nombre: '', silueta: null, solucion: null, autor: -1, turno: -1, orden: [], desde: 0,
      tiempos: vacio(null), gano: vacio(0), puntos: vacio(0), ganadores: [], victorias: anterior?.victorias || vacio(0) };
    if (o.tipo === 'clasico') {
      m.orden = [anterior ? (anterior.figura + 1) % F.length : o.figura];
      siguiente(m, ahora);
    } else if (o.tipo === 'reloj') {
      m.orden = [0, 1, 2].flatMap(n => barajar(deNivel(n)));
      m.minutos = o.minutos;
    } else if (o.tipo === 'duelo') {
      // En la revancha salen primero las que no se acaban de usar.
      const usadas = anterior?.orden.slice(0, anterior.rondas) || [];
      m.orden = barajar(deNivel(o.nivel)).sort((a, b) => usadas.includes(a) - usadas.includes(b));
    }
    return m;
  }

  function ponerFigura(m, i) {
    m.figura = i;
    m.nombre = F[i].nombre;
    m.solucion = enTablero(F[i].piezas);
    m.silueta = G.contorno(m.solucion);
  }
  const tiempoDe = m => ARMAR[m.figura < 0 ? 1 : F[m.figura].nivel];
  // Quiénes arman en esta ronda, en orden. En local empieza uno distinto cada vez.
  const arman = m => m.puntos.map((_, i) => (i + m.inicio + m.ronda - 1 + (m.autor >= 0 ? 1 : 0)) % m.puntos.length).filter(j => j !== m.autor);

  function siguiente(m, ahora) {
    m.ronda++;
    Object.assign(m, { tiempos: m.puntos.map(() => null), gano: m.puntos.map(() => 0), solucion: null, silueta: null, nombre: '', figura: -1, turno: -1 });
    if (m.tipo === 'creativo') {
      m.autor = (m.inicio + m.ronda - 1) % m.puntos.length;
      if (m.modo === 'local') return pasar(m, m.autor);
      return empezar(m, 'crear', ahora);
    }
    ponerFigura(m, m.orden[(m.ronda - 1) % m.orden.length]);
    if (m.modo === 'local') return pasar(m, arman(m)[0]);
    empezar(m, 'armar', ahora);
  }
  // En multijugador local: espera a que el dispositivo cambie de manos.
  function pasar(m, j) {
    Object.assign(m, { fase: 'pase', limite: 0, turno: j });
    m.paso++;
  }
  function empezar(m, fase, ahora) {
    const largo = fase === 'crear' ? CREAR : m.tipo === 'clasico' ? 0 : tiempoDe(m);
    m.fase = fase;
    m.desde = ahora;
    if (m.tipo !== 'reloj') m.limite = largo && ahora + largo;
    m.paso++;
  }
  function cerrar(m, ahora) {
    const orden = arman(m).filter(j => m.tiempos[j] !== null).sort((a, b) => m.tiempos[a] - m.tiempos[b]);
    orden.forEach((j, i) => { m.gano[j] = m.tipo === 'creativo' ? Math.max(1, 3 - i) : i ? 0 : 1; });
    if (m.autor >= 0 && orden.length) m.gano[m.autor] = 1; // premia inventar algo que se pueda resolver
    m.gano.forEach((x, j) => { m.puntos[j] += x; });
    Object.assign(m, { fase: 'resultado', limite: ahora + RESULTADO, turno: -1 });
  }
  function terminar(m) {
    const mayor = Math.max(...m.puntos);
    Object.assign(m, { fase: 'fin', limite: 0, turno: -1, ganadores: m.puntos.flatMap((x, j) => x === mayor ? [j] : []) });
    if (m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
  }
  // Sigue el próximo en el mismo dispositivo, o se cierra la ronda.
  function proximo(m, ahora) {
    const lista = arman(m), k = lista.indexOf(m.turno) + 1;
    if (k < lista.length) pasar(m, lista[k]); else cerrar(m, ahora);
  }

  // Si el jugador j puede mover las piezas.
  const activo = (m, j) => j >= 0 && (m.turno < 0 || m.turno === j)
    && (m.fase === 'crear' ? j === m.autor : m.fase === 'armar' && j !== m.autor && m.tiempos[j] === null);

  function accion(m, j, a, ahora) {
    if (a.paso !== m.paso) return false;
    if (a.t === 'listo') {
      if (m.fase !== 'pase' || j !== m.turno) return false;
      empezar(m, j === m.autor ? 'crear' : 'armar', ahora);
      return true;
    }
    if (!activo(m, j)) return false;
    if (a.t === 'figura') {
      if (m.fase !== 'crear' || !G.valida(a.piezas) || problema(a.piezas)) return false;
      m.solucion = enTablero(a.piezas);
      m.silueta = G.contorno(m.solucion);
      m.nombre = typeof a.nombre === 'string' ? a.nombre.trim().slice(0, 24) : '';
      if (m.modo === 'local') pasar(m, arman(m)[0]); else empezar(m, 'armar', ahora);
      return true;
    }
    if (m.fase !== 'armar') return false;
    if (m.tipo === 'reloj' && (a.t === 'pista' || a.t === 'saltar')) {
      if (a.t === 'pista') m.limite -= MULTA;
      else siguiente(m, ahora);
      return true;
    }
    if (a.t !== 'armada' || !G.valida(a.piezas) || !G.completa(a.piezas, m.silueta)) return false;
    m.tiempos[j] = Math.max(1, ahora - m.desde);
    if (m.tipo === 'clasico') terminar(m);
    else if (m.tipo === 'reloj') { m.puntos[0]++; siguiente(m, ahora); }
    else if (m.modo === 'local') proximo(m, ahora);
    else if (m.tipo === 'duelo' || arman(m).every(k => m.tiempos[k] !== null)) cerrar(m, ahora);
    else m.limite = Math.min(m.limite, ahora + ULTIMOS);
    return true;
  }

  function latir(m, ahora) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'previa') {
      if (m.tipo === 'reloj') m.limite = ahora + m.minutos * 60000;
      siguiente(m, ahora);
    } else if (m.fase === 'resultado') {
      if (m.ronda < m.rondas) siguiente(m, ahora); else terminar(m);
    } else if (m.tipo === 'reloj') terminar(m);
    else if (m.fase === 'armar' && m.modo === 'local') proximo(m, ahora);
    else cerrar(m, ahora);
    return true;
  }

  // La solución no viaja a los demás mientras arman, ni el nombre de la figura inventada.
  const visible = m => m.modo !== 'linea' || m.fase === 'resultado' || m.fase === 'fin' ? m
    : { ...m, solucion: null, orden: [], figura: -1, nombre: m.tipo === 'creativo' ? '' : m.nombre };

  return { ANCHO, ALTO, TIPOS, MULTA, opcionesValidas, problema, enTablero, activo, crearMesa, accion, latir, visible, ESPERA: {}, jugarMaquina: () => null };
})();
if (typeof module !== 'undefined') module.exports = Juego;
