// Reglas de Guayabita y estrategia de la máquina. No toca la página.
//
// Todos ponen una base en el pozo. En su turno, cada uno lanza el dado:
//   1        pone una base en el pozo
//   6        toma una base del pozo
//   2 a 5    puede apostar hasta todo el pozo y lanzar otra vez: si saca un número
//            mayor, gana lo apostado; si es igual o menor, lo pone en el pozo
// Si el pozo queda vacío, todos ponen otra base. `puntos` es lo que tiene cada jugador
// y `montos`, con lo que empezó: gana quien más haya ganado, no quien trajo más.
// Al terminar, lo que quede en el pozo se reparte por igual, para que las cuentas cuadren.
//
// Termina al completar las vueltas o cuando alguien se queda con todo. Sin límite de
// vueltas (0), también cuando todos quieren dejar de jugar; en línea no se espera a quien
// dejó pasar su turno.
const Juego = (() => {
  const A = typeof Asientos !== 'undefined' ? Asientos : require('../comun/asientos.js');
  const BASES = [100, 500, 1000], VUELTAS = [5, 10, 20, 0], INICIAL = 20; // bases con las que empieza cada uno
  // En milisegundos. Los de lanzar y decidir solo cuentan en línea; `ausente` es para
  // quien dejó pasar su turno anterior.
  const TIEMPOS = { previa: 5000, lanzar: 25000, decidir: 30000, ausente: 5000, cierre: 3500 };
  const HISTORIA = 12;

  // De a 100, para que siempre alcance justo para las apuestas de cualquier base.
  const MONTO = { min: 100, max: 10000000, paso: 100 };
  const montoValido = x => Number.isInteger(x) && x >= MONTO.min && x <= MONTO.max && x % MONTO.paso === 0;

  // En `montos` va lo de cada uno, o null para empezar con 20 bases. En línea lo envía cada jugador.
  const opcionesValidas = o => BASES.includes(o.base) && VUELTAS.includes(o.vueltas)
    && (o.montos === undefined || (Array.isArray(o.montos) && o.montos.every(x => x === null || montoValido(x))));
  const propioValido = x => Boolean(x) && montoValido(x.monto);
  const masNuevo = () => false; // el monto no se cambia después de entrar

  function crearMesa({ opciones, jugadores, modo, anterior, propios = [] }, ahora) {
    const montos = Array.from({ length: jugadores }, (_, j) => (propioValido(propios[j]) ? propios[j].monto : opciones.montos?.[j]) || opciones.base * INICIAL);
    const inicio = anterior ? (anterior.inicio + 1) % jugadores : modo === 'linea' ? A.sortear(jugadores) : 0;
    const m = { fase: 'previa', limite: 0, modo, base: opciones.base, total: opciones.vueltas, vuelta: 1, inicio, turno: inicio, pozo: 0, dado: 0,
      montos, puntos: [...montos], repartido: 0,
      saldo: anterior?.saldo || Array(jugadores).fill(0), partidas: anterior?.partidas || 0, // cuentas sumando las revanchas
      ausentes: Array(jugadores).fill(false), quierenParar: Array(jugadores).fill(false),
      numero: anterior?.numero || 0, historia: [], ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
    ponerBases(m);
    if (modo === 'linea') m.limite = ahora + TIEMPOS.previa;
    else plazo(m, 'lanzar', ahora);
    return m;
  }
  function plazo(m, fase, ahora) {
    m.fase = fase;
    m.limite = m.modo === 'linea' ? ahora + (m.ausentes[m.turno] ? TIEMPOS.ausente : TIEMPOS[fase]) : 0;
  }
  // Mueve dinero del jugador al pozo (o al revés, si es negativo), hasta donde alcance.
  function mover(m, j, monto) {
    const real = monto > 0 ? Math.min(monto, m.puntos[j]) : -Math.min(-monto, m.pozo);
    m.puntos[j] -= real;
    m.pozo += real;
    return Math.abs(real);
  }
  const ponerBases = m => m.puntos.forEach((_, j) => mover(m, j, m.base));

  const paso = m => m.base / 10;
  // Solo se puede apostar lo que hay en el pozo y lo que se alcanza a pagar.
  const maximo = m => Math.min(m.pozo, m.puntos[m.turno]);
  const apuestaValida = (m, x) => Number.isInteger(x) && x > 0 && x <= maximo(m) && x % paso(m) === 0;

  // Historia: { n, j, tipo, dado, previo, monto, repuso }. `n` crece con cada suceso.
  function anotar(m, suceso) {
    if (m.historia.at(-1)?.tipo === 'saca') m.historia.pop(); // era el primer lanzamiento de este turno
    m.historia.push({ n: ++m.numero, j: m.turno, previo: 0, monto: 0, repuso: false, ...suceso });
    m.historia = m.historia.slice(-HISTORIA);
  }
  function cerrar(m, ahora) {
    m.fase = 'cierre'; // da tiempo de ver el último dado
    m.limite = ahora + TIEMPOS.cierre;
  }
  // Contra la máquina y en un solo dispositivo basta con pedirlo una vez.
  function pararSiQuieren(m, ahora) {
    const l = m.quierenParar;
    if (m.total || !['previa', 'lanzar', 'decidir'].includes(m.fase) || !l.some(Boolean)) return;
    if (m.modo !== 'linea' || l.every((si, j) => si || m.ausentes[j])) cerrar(m, ahora);
  }
  function terminarTurno(m, ahora) {
    m.dado = 0;
    const ultimo = (m.turno + 1) % m.puntos.length === m.inicio && m.vuelta === m.total;
    if (ultimo || (!m.pozo && m.puntos.filter(Boolean).length < 2)) return cerrar(m, ahora);
    if (!m.pozo) {
      ponerBases(m);
      m.historia.at(-1).repuso = true;
    }
    m.turno = (m.turno + 1) % m.puntos.length;
    if (m.turno === m.inicio) m.vuelta++;
    plazo(m, 'lanzar', ahora);
  }

  const lanzarDado = azar => 1 + Math.floor(azar() * 6);
  function lanzar(m, ahora, azar) {
    const dado = lanzarDado(azar);
    if (dado === 1) anotar(m, { tipo: 'pone', dado, monto: mover(m, m.turno, m.base) });
    else if (dado === 6) anotar(m, { tipo: 'toma', dado, monto: mover(m, m.turno, -m.base) });
    else {
      if (maximo(m)) {
        anotar(m, { tipo: 'saca', dado });
        m.dado = dado;
        return plazo(m, 'decidir', ahora);
      }
      anotar(m, { tipo: 'sin', dado }); // sin dinero no puede apostar
    }
    terminarTurno(m, ahora);
  }
  function pasar(m, ahora) {
    anotar(m, { tipo: 'pasa', dado: m.dado });
    terminarTurno(m, ahora);
  }

  function accion(m, j, a, ahora, azar = Math.random) {
    if (a.t === 'parar') {
      if (m.total || !['previa', 'lanzar', 'decidir'].includes(m.fase) || typeof a.si !== 'boolean' || m.quierenParar[j] === a.si) return false;
      m.quierenParar[j] = a.si;
      pararSiQuieren(m, ahora);
      return true;
    }
    if (j !== m.turno) return false;
    if (a.t === 'lanzar' && m.fase === 'lanzar') {
      m.ausentes[j] = false;
      lanzar(m, ahora, azar);
      return true;
    }
    if (m.fase !== 'decidir') return false;
    if (a.t === 'pasar') pasar(m, ahora);
    else if (a.t === 'apostar' && apuestaValida(m, a.monto)) {
      const dado = lanzarDado(azar), gana = dado > m.dado;
      mover(m, j, gana ? -a.monto : a.monto);
      anotar(m, { tipo: gana ? 'gana' : 'pierde', previo: m.dado, dado, monto: a.monto });
      terminarTurno(m, ahora);
    } else return false;
    m.ausentes[j] = false;
    return true;
  }
  const neto = (m, j) => m.puntos[j] - (m.montos ? m.montos[j] : m.base * INICIAL);
  function terminar(m) {
    const netos = m.puntos.map((_, j) => neto(m, j)), mayor = Math.max(...netos), n = netos.length;
    Object.assign(m, { fase: 'fin', limite: 0, ganadores: netos.flatMap((x, j) => x === mayor ? [j] : []), repartido: m.pozo });
    if (m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
    // Si no da exacto, los pesos que sobran van de a uno.
    m.puntos.forEach((_, j) => { m.puntos[j] += Math.floor(m.pozo / n) + (j < m.pozo % n ? 1 : 0); });
    m.pozo = 0;
    m.saldo = m.puntos.map((_, j) => (m.saldo?.[j] || 0) + neto(m, j));
    m.partidas = (m.partidas || 0) + 1;
  }
  // Quién le paga a quién para quedar a mano: [{ de, a, monto }], con pocos pagos.
  function pagos(saldo) {
    const resto = [...saldo], lista = [];
    for (;;) {
      const de = resto.indexOf(Math.min(...resto)), a = resto.indexOf(Math.max(...resto)), monto = Math.min(-resto[de], resto[a]);
      if (!(monto > 0)) return lista;
      resto[de] += monto;
      resto[a] -= monto;
      lista.push({ de, a, monto });
    }
  }
  function latir(m, ahora, azar = Math.random) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'cierre') {
      terminar(m);
    } else if (m.fase === 'previa') plazo(m, 'lanzar', ahora);
    else {
      // No jugó a tiempo: se lanza por esa persona, o pasa sin apostar.
      m.ausentes[m.turno] = true;
      if (m.fase === 'lanzar') lanzar(m, ahora, azar); else pasar(m, ahora);
      pararSiQuieren(m, ahora);
    }
    return true;
  }
  const visible = m => m; // todo está a la vista

  // ---- Máquina ----
  const ESPERA = { facil: 2600, normal: 2600, dificil: 2600 };
  function jugarMaquina(m, j, nivel, azar = Math.random) {
    if (j !== m.turno) return null;
    if (m.fase === 'lanzar') return { t: 'lanzar' };
    if (m.fase !== 'decidir') return null;
    const tope = maximo(m), apostar = x => {
      const monto = Math.min(tope, Math.max(paso(m), Math.round(x / paso(m)) * paso(m)));
      return { t: 'apostar', monto };
    };
    if (nivel === 'facil') return azar() < 0.3 ? { t: 'pasar' } : apostar(tope * azar());
    if (nivel === 'normal') return m.dado === 2 ? apostar(tope * (0.3 + azar() * 0.7)) : m.dado === 3 && azar() < 0.5 ? apostar(m.base) : { t: 'pasar' };
    // Difícil: apuesta fuerte solo con ventaja. En la última vuelta, si va perdiendo, arriesga
    // lo que le falta para alcanzar al primero.
    const falta = Math.max(...m.puntos.filter((_, k) => k !== j)) - m.puntos[j];
    if (m.vuelta === m.total && falta >= 0 && tope > falta) return apostar(Math.max(falta + paso(m), m.dado === 2 ? tope / 2 : 0));
    return m.dado === 2 ? apostar(Math.max(m.base, m.puntos[j] / 3)) : { t: 'pasar' };
  }

  return { BASES, VUELTAS, INICIAL, MONTO, TIEMPOS, ESPERA, opcionesValidas, propioValido, masNuevo, neto, pagos, crearMesa, paso, maximo, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
