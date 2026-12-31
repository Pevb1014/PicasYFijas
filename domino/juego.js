// Reglas de Dominó y estrategia de la máquina. No toca la página.
//
// 28 fichas, 7 para cada uno. Quien no puede poner roba del pozo hasta poder y, si no
// quedan, pasa. La mano la gana quien se queda sin fichas o, si se tranca, quien tenga
// menos puntos en la mano; suma los puntos que les quedaron a los demás.
// Una ficha es su posición en FICHAS. En la cadena van orientadas: [izquierda, derecha].
const Juego = (() => {
  const FICHAS = Array.from({ length: 7 }, (_, a) => Array.from({ length: 7 - a }, (_, i) => [a, a + i])).flat();
  const METAS = [0, 50, 100]; // 0: una sola mano
  const POR_MANO = 7;
  // En milisegundos. `jugar` solo cuenta en línea; `ausente` es para quien dejó pasar su turno anterior.
  const TIEMPOS = { previa: 5000, jugar: 45000, ausente: 5000, mano: 12000 };

  const opcionesValidas = o => METAS.includes(o.meta);
  const suma = f => FICHAS[f][0] + FICHAS[f][1];
  const esDoble = f => FICHAS[f][0] === FICHAS[f][1];
  const enMano = mano => mano.reduce((s, f) => s + suma(f), 0);
  const extremos = m => m.cadena.length ? [m.cadena[0][0], m.cadena.at(-1)[1]] : [];

  function barajar(azar) {
    const l = FICHAS.map((_, i) => i);
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  }

  function crearMesa({ opciones, jugadores, modo, anterior }, ahora, azar = Math.random) {
    const m = { fase: 'previa', limite: 0, modo, meta: opciones.meta, ronda: 0, puntos: Array(jugadores).fill(0), ausentes: Array(jugadores).fill(false),
      ganadorMano: -1, ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0), numero: anterior?.numero || 0 };
    repartir(m, azar);
    if (modo === 'linea') m.limite = ahora + TIEMPOS.previa;
    else plazo(m, ahora);
    return m;
  }
  function repartir(m, azar) {
    const l = barajar(azar), n = m.puntos.length;
    Object.assign(m, { ronda: m.ronda + 1, manos: Array.from({ length: n }, () => l.splice(0, POR_MANO).sort((a, b) => a - b)), pozo: l,
      cadena: [], origen: 0, apertura: -1, pases: 0, faltan: Array.from({ length: n }, () => []), suceso: null, trancado: false, ganados: 0 });
    if (m.ganadorMano >= 0) m.turno = m.ganadorMano; // quien ganó la mano anterior sale con la que quiera
    else {
      // Sale el doble más alto y, si nadie tiene dobles, la ficha de más puntos.
      const valor = f => (esDoble(f) ? 100 : 0) + suma(f) + FICHAS[f][1] / 10;
      m.apertura = m.manos.flat().reduce((a, b) => valor(b) > valor(a) ? b : a);
      m.turno = m.manos.findIndex(x => x.includes(m.apertura));
    }
  }
  function plazo(m, ahora) {
    m.fase = 'jugar';
    m.limite = m.modo === 'linea' ? ahora + (m.ausentes[m.turno] ? TIEMPOS.ausente : TIEMPOS.jugar) : 0;
  }

  // Lados donde el jugador del turno puede poner la ficha: 'i', 'd' o los dos.
  function lados(m, ficha) {
    if (!m.cadena.length) return m.apertura < 0 || m.apertura === ficha ? ['d'] : [];
    const [i, d] = extremos(m), tiene = x => FICHAS[ficha].includes(x);
    return [...(tiene(i) ? ['i'] : []), ...(tiene(d) ? ['d'] : [])];
  }
  const jugables = m => m.manos[m.turno].filter(f => lados(m, f).length);

  const anotar = (m, suceso) => { m.suceso = { n: ++m.numero, j: m.turno, ...suceso }; };
  function terminarMano(m, ahora, azar) {
    const n = m.manos.length, quedan = m.manos.map(enMano), vacia = m.manos.findIndex(x => !x.length);
    let g = vacia;
    if (g < 0) {
      // Trancado: gana quien tenga menos puntos. Si hay empate, nadie suma y se vuelve a salir como al comienzo.
      const menos = Math.min(...quedan);
      m.trancado = true;
      g = quedan.filter(x => x === menos).length === 1 ? quedan.indexOf(menos) : -1;
    }
    m.ganadorMano = g;
    if (g >= 0) {
      m.ganados = quedan.reduce((a, b) => a + b) - quedan[g];
      m.puntos[g] += m.ganados;
    }
    if (g >= 0 && m.puntos[g] >= m.meta) {
      Object.assign(m, { fase: 'fin', limite: 0, ganadores: [g] });
      m.victorias[g]++;
    } else if (!m.meta) Object.assign(m, { fase: 'fin', limite: 0, ganadores: Array.from({ length: n }, (_, j) => j).filter(j => quedan[j] === Math.min(...quedan)) });
    else Object.assign(m, { fase: 'mano', limite: m.modo === 'linea' ? ahora + TIEMPOS.mano : 0 });
  }
  function siguiente(m, ahora) {
    m.turno = (m.turno + 1) % m.manos.length;
    plazo(m, ahora);
  }

  function poner(m, ficha, lado, ahora) {
    const [a, b] = FICHAS[ficha], [i, d] = extremos(m);
    if (!m.cadena.length) m.cadena.push([a, b]);
    else if (lado === 'i') { m.cadena.unshift(b === i ? [a, b] : [b, a]); m.origen++; }
    else m.cadena.push(a === d ? [a, b] : [b, a]);
    const mano = m.manos[m.turno];
    mano.splice(mano.indexOf(ficha), 1);
    m.apertura = -1;
    m.pases = 0;
    anotar(m, { tipo: 'pone', ficha, lado });
    if (mano.length) siguiente(m, ahora); else terminarMano(m, ahora);
  }
  function robar(m, ahora) {
    // Lo que se sabe de cada mano: los números que no tenía la última vez que no pudo poner.
    m.faltan[m.turno] = [...new Set(extremos(m))];
    const seguidas = m.suceso?.tipo === 'roba' && m.suceso.j === m.turno ? m.suceso.cuantas : 0;
    m.manos[m.turno].push(m.pozo.pop());
    anotar(m, { tipo: 'roba', cuantas: seguidas + 1 });
    plazo(m, ahora);
  }
  function pasar(m, ahora) {
    m.faltan[m.turno] = [...new Set([...m.faltan[m.turno], ...extremos(m)])];
    anotar(m, { tipo: 'pasa' });
    if (++m.pases === m.manos.length) terminarMano(m, ahora); else siguiente(m, ahora);
  }

  function accion(m, j, a, ahora, azar = Math.random) {
    if (a.t === 'seguir' && m.fase === 'mano' && m.modo !== 'linea') {
      repartir(m, azar);
      plazo(m, ahora);
      return true;
    }
    if (m.fase !== 'jugar' || j !== m.turno) return false;
    if (a.t === 'poner' && m.manos[j].includes(a.ficha) && lados(m, a.ficha).includes(a.lado)) poner(m, a.ficha, a.lado, ahora);
    else if (a.t === 'robar' && !jugables(m).length && m.pozo.length) robar(m, ahora);
    else if (a.t === 'pasar' && !jugables(m).length && !m.pozo.length) pasar(m, ahora);
    else return false;
    m.ausentes[j] = false;
    return true;
  }
  function latir(m, ahora, azar = Math.random) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'previa') plazo(m, ahora);
    else if (m.fase === 'mano') { repartir(m, azar); plazo(m, ahora); }
    else {
      // No jugó a tiempo: se juega por esa persona lo primero que se pueda.
      const j = m.turno, [ficha] = jugables(m);
      m.ausentes[j] = true;
      if (ficha !== undefined) poner(m, ficha, lados(m, ficha)[0], ahora);
      else if (m.pozo.length) robar(m, ahora); else pasar(m, ahora);
    }
    return true;
  }
  // Nadie sabe qué hay en el pozo, solo cuántas quedan. Cada pantalla muestra solo su mano.
  const visible = m => ({ ...m, pozo: [], quedan: m.pozo.length });

  // ---- Máquina: usa su mano, la mesa y lo que se sabe de quienes no pudieron poner ----
  const ESPERA = { facil: 1500, normal: 1500, dificil: 1500 };
  function jugarMaquina(m, j, nivel, azar = Math.random) {
    if (m.fase !== 'jugar' || j !== m.turno) return null;
    const mano = m.manos[j], opciones = jugables(m).flatMap(ficha => lados(m, ficha).map(lado => ({ t: 'poner', ficha, lado })));
    if (!opciones.length) return { t: m.pozo.length ? 'robar' : 'pasar' };
    if (nivel === 'facil') return opciones[Math.floor(azar() * opciones.length)];
    const [i, d] = extremos(m), rival = (j + 1) % m.manos.length;
    const valor = ({ ficha, lado }) => {
      const [a, b] = FICHAS[ficha];
      let v = suma(ficha) + (esDoble(ficha) ? 3 : 0) + azar() / 100; // suelta pronto lo que más pesa
      if (nivel === 'dificil') {
        const nuevo = !m.cadena.length ? [a, b] : lado === 'i' ? [a === i ? b : a, d] : [i, a === d ? b : a];
        const resto = mano.filter(x => x !== ficha);
        v += 2.5 * resto.filter(x => FICHAS[x].some(y => nuevo.includes(y))).length; // poder seguir
        v += 7 * nuevo.filter(x => m.faltan[rival].includes(x)).length;              // que el siguiente no pueda
      }
      return v;
    };
    return opciones.map(o => [valor(o), o]).reduce((x, y) => y[0] > x[0] ? y : x)[1];
  }

  return { FICHAS, METAS, POR_MANO, TIEMPOS, ESPERA, opcionesValidas, suma, enMano, extremos, crearMesa, lados, jugables, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
