// Reglas de Guayabita y estrategia de la máquina. No toca la página.
//
// Todos ponen una base en el pozo. En su turno, cada uno lanza el dado:
//   1        pone una base en el pozo
//   6        toma una base del pozo
//   2 a 5    puede apostar hasta todo el pozo y lanzar otra vez: si saca un número
//            mayor, gana lo apostado; si es igual o menor, lo pone en el pozo
// Si el pozo queda vacío, todos ponen otra base. `puntos` es lo que tiene cada jugador
// y `montos`, con lo que empezó: gana quien más haya ganado, no quien trajo más.
// Durante la partida cualquiera puede agregar más dinero: cuenta como puesto, no como ganado.
// Si alguien se queda con todo, la fase 'quiebra' da tiempo de que los demás agreguen.
// Al terminar, lo que quede en el pozo se reparte por igual, para que las cuentas cuadren.
//
// En línea el dado no lo lanza quien dirige: sale de un número que revela cada dispositivo
// (ver comun/sorteo.js). Mientras llegan, la fase es 'dado'. Cada uno comprueba por su
// cuenta el dado, lo apostado y el dinero de todos (ver revisar).
//
// Termina al completar las vueltas o cuando alguien se queda con todo. Sin límite de
// vueltas (0), también cuando todos quieren dejar de jugar; en línea no se espera a quien
// dejó pasar su turno.
const Juego = (() => {
  const D = typeof Sorteo !== 'undefined' ? Sorteo : require('../comun/sorteo.js');
  const A = typeof Asientos !== 'undefined' ? Asientos : require('../comun/asientos.js');
  const BASES = [100, 500, 1000], VUELTAS = [5, 10, 20, 0], INICIAL = 20; // bases con las que empieza cada uno
  // En milisegundos. Los de lanzar y decidir solo cuentan en línea; `ausente` es para
  // quien dejó pasar su turno anterior.
  const TIEMPOS = { previa: 5000, lanzar: 25000, decidir: 30000, ausente: 5000, cierre: 3500, quiebra: 30000,
    sorteo: 8000, lento: 1500 }; // espera del número de cada uno; `lento`, si no envió el anterior
  const HISTORIA = 12;

  // De a 100, para que siempre alcance justo para las apuestas de cualquier base.
  const MONTO = { min: 100, max: 10000000, paso: 100 };
  const montoValido = x => Number.isInteger(x) && x >= MONTO.min && x <= MONTO.max && x % MONTO.paso === 0;

  // En `montos` va lo de cada uno, o null para empezar con 20 bases. En línea lo envía cada jugador.
  const opcionesValidas = o => BASES.includes(o.base) && VUELTAS.includes(o.vueltas)
    && (o.montos === undefined || (Array.isArray(o.montos) && o.montos.every(x => x === null || montoValido(x))));
  const propioValido = x => Boolean(x) && (x.monto === undefined || montoValido(x.monto)) && (x.ancla === undefined || D.esValor(x.ancla));
  const masNuevo = () => false; // el monto no se cambia después de entrar

  function crearMesa({ opciones, jugadores, modo, anterior, propios = [] }, ahora) {
    const montos = Array.from({ length: jugadores }, (_, j) => (propioValido(propios[j]) && propios[j].monto) || opciones.montos?.[j] || opciones.base * INICIAL);
    const anclas = propios.map(x => (propioValido(x) && x.ancla) || null);
    const inicio = anterior ? (anterior.inicio + 1) % jugadores : modo === 'linea' ? A.sortear(jugadores) : 0;
    const m = { fase: 'previa', limite: 0, modo, base: opciones.base, total: opciones.vueltas, vuelta: 1, inicio, turno: inicio, pozo: 0, dado: 0,
      montos, puntos: [...montos], repartido: 0,
      // De `montos`, lo que se puso ya empezada la partida; lo que espera a que caiga el dado,
      // y cómo iba `agregado` al seguir después de una quiebra.
      agregado: Array(jugadores).fill(0), porAgregar: Array(jugadores).fill(0), seguido: null,
     
      saldo: anterior?.saldo || Array(jugadores).fill(0), partidas: anterior?.partidas || 0, // cuentas sumando las revanchas
      ausentes: Array(jugadores).fill(false), quierenParar: Array(jugadores).fill(false),
      numero: anterior?.numero || 0, historia: [],
      // Del sorteo: el último número revelado por cada uno, cuántos sorteos van, a quiénes no
      // se alcanzó a esperar, el que está en curso y la prueba del último.
      cadenas: anterior ? anterior.cadenas : modo === 'linea' && anclas.some(Boolean) ? anclas.map(valor => valor && { n: 0, valor }) : null,
      tiros: anterior?.tiros || 0, faltas: anterior?.faltas || Array(jugadores).fill(0), lentos: Array(jugadores).fill(false), tiro: null, prueba: null,
      serie: (anterior?.serie || 0) + 1,
      ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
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
  const puedeParar = m => m.fase === 'quiebra' || (!m.total && ['previa', 'lanzar', 'decidir', 'dado'].includes(m.fase));
  // Contra la máquina y en un solo dispositivo basta con pedirlo una vez.
  function pararSiQuieren(m, ahora) {
    const l = m.quierenParar;
    if (!puedeParar(m) || m.fase === 'dado' || !l.some(Boolean)) return;
    if (m.modo !== 'linea' || l.every((si, j) => si || m.ausentes[j])) cerrar(m, ahora);
  }
  function terminarTurno(m, ahora) {
    m.dado = 0;
    const ultimo = (m.turno + 1) % m.puntos.length === m.inicio && m.vuelta === m.total;
    if (ultimo || m.tiros > D.LARGO - 2) return cerrar(m, ahora);
    if (!alcanza(m)) {
      // Las máquinas no agregan dinero: contra ellas solo se espera a la persona.
      if (!m.agregado || (m.modo === 'maquina' && m.puntos[0])) return cerrar(m, ahora);
      m.fase = 'quiebra';
      m.limite = m.modo === 'linea' ? ahora + TIEMPOS.quiebra : 0;
      return;
    }
    seguir(m, ahora);
  }
  const alcanza = m => m.pozo > 0 || m.puntos.filter(Boolean).length > 1;
  function seguir(m, ahora) {
    if (!m.pozo) {
      ponerBases(m);
      m.historia.at(-1).repuso = true;
    }
    m.turno = (m.turno + 1) % m.puntos.length;
    if (m.turno === m.inicio) m.vuelta++;
    plazo(m, 'lanzar', ahora);
  }

  // ---- Dinero que se agrega durante la partida ----
  const puedeAgregar = m => Boolean(m.agregado) && ['previa', 'lanzar', 'decidir', 'dado', 'quiebra'].includes(m.fase);
  const topeAgregar = (m, j) => MONTO.max - m.montos[j] - m.porAgregar[j];
  function agregar(m, j, a, ahora) {
    if (!puedeAgregar(m) || a.serie !== m.serie || !montoValido(a.monto) || !(a.monto <= topeAgregar(m, j))) return false;
    m.porAgregar[j] += a.monto;
    if (m.fase !== 'dado') recibir(m, ahora); // si no, cuando caiga: así no cambia lo que se está jugando
    return true;
  }
  function sumar(m, agregado) {
    agregado.forEach((x, j) => {
      const mas = x - m.agregado[j];
      m.puntos[j] += mas;
      m.montos[j] += mas;
      m.agregado[j] = x;
    });
  }
  function recibir(m, ahora) {
    if (!m.agregado || !m.porAgregar.some(Boolean) || m.fase === 'cierre') return;
    sumar(m, m.agregado.map((x, j) => x + m.porAgregar[j]));
    m.porAgregar.fill(0);
    if (m.fase !== 'quiebra' || !alcanza(m)) return;
    m.seguido = { tiros: m.tiros, agregado: [...m.agregado] };
    if (m.total) m.quierenParar.fill(false);
    seguir(m, ahora);
  }

  const lanzarDado = azar => 1 + Math.floor(azar() * 6);
  // Lanza el dado: el primero del turno, o el segundo si trae lo apostado.
  function lanzar(m, ahora, azar, monto = 0) {
    const pedido = { j: m.turno, previo: monto ? m.dado : 0, monto };
    if (!m.cadenas) return caer(m, pedido, lanzarDado(azar), ahora);
    m.fase = 'dado';
    m.tiro = { n: ++m.tiros, ...pedido, valores: m.puntos.map(() => null) };
    m.limite = ahora + (faltan(m).every(j => m.lentos[j]) ? TIEMPOS.lento : TIEMPOS.sorteo);
  }
  const faltan = m => m.tiro.valores.flatMap((v, j) => m.cadenas[j] && !v ? [j] : []);
  function aportar(m, j, a, ahora) {
    if (m.fase !== 'dado' || a.n !== m.tiro.n || !m.cadenas[j] || m.tiro.valores[j] || !D.sigue(m.cadenas[j], a.n, a.valor)) return false;
    m.tiro.valores[j] = a.valor;
    m.lentos[j] = false;
    const quedan = faltan(m);
    if (!quedan.length) sortear(m, ahora);
    else if (quedan.every(k => m.lentos[k])) m.limite = Math.min(m.limite, ahora + TIEMPOS.lento);
    return true;
  }
  function sortear(m, ahora) {
    const { n, j, previo, monto, valores } = m.tiro, dado = D.cara(n, valores);
    for (const k of faltan(m)) { m.faltas[k]++; m.lentos[k] = true; }
    valores.forEach((valor, k) => { if (valor) m.cadenas[k] = { n, valor }; });
    m.prueba = { n, j, previo, monto, valores, dado };
    m.tiro = null;
    caer(m, { j, previo, monto }, dado, ahora);
    recibir(m, ahora);
    pararSiQuieren(m, ahora);
  }
  function caer(m, { j, previo, monto }, dado, ahora) {
    if (monto) {
      const gana = dado > previo;
      mover(m, j, gana ? -monto : monto);
      anotar(m, { tipo: gana ? 'gana' : 'pierde', previo, dado, monto });
      return terminarTurno(m, ahora);
    }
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
    if (a.t === 'aporte') return aportar(m, j, a, ahora);
    if (a.t === 'agregar') return agregar(m, j, a, ahora);
    if (a.t === 'parar') {
      if (!puedeParar(m) || typeof a.si !== 'boolean' || m.quierenParar[j] === a.si) return false;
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
      m.ausentes[j] = false;
      lanzar(m, ahora, azar, a.monto);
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
    else if (m.fase === 'dado') sortear(m, ahora);
    else if (m.fase === 'quiebra') cerrar(m, ahora);
    else {
      // No jugó a tiempo: se lanza por esa persona, o pasa sin apostar.
      m.ausentes[m.turno] = true;
      if (m.fase === 'lanzar') lanzar(m, ahora, azar); else pasar(m, ahora);
      pararSiQuieren(m, ahora);
    }
    return true;
  }
  // Todo está a la vista, menos los números que ya llegaron para el dado que se sortea.
  const visible = m => m.tiro ? { ...m, tiro: { ...m.tiro, valores: undefined, dio: m.tiro.valores.map(Boolean) } } : m;

  // ---- Lo que hace cada dispositivo en el sorteo ----
  function alEntrar() {
    const semilla = D.nueva();
    return { privado: { semilla, dado: 0, ultimo: 0, cuando: Date.now(), apuesta: 0, probado: 0, comprobados: 0, sospecha: '' }, propio: { ancla: D.valor(semilla, 0) } };
  }
  function alHacer(yo, a) {
    if (a.t === 'apostar') yo.apuesta = a.monto;
    if (a.t === 'agregar') yo.agregue = { serie: a.serie, monto: a.monto + (yo.agregue?.serie === a.serie ? yo.agregue.monto : 0) };
  }
  // Pone al día la cuenta de este dispositivo con lo que se ha agregado desde el último dado.
  function igualar(e, m) {
    if (e.fase === 'quiebra' && m.seguido?.tiros === m.prueba.n) { // puede que ya se esté sorteando otro
      sumar(e, m.seguido.agregado);
      if (alcanza(e)) seguir(e, 0);
    }
    sumar(e, m.agregado);
  }
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const pedidoDe = ({ n, j, previo, monto }) => ({ n, j, previo, monto });
  // Compara lo que publica quien dirige con lo que este dispositivo calcula. Lo primero
  // que no cuadre queda en yo.sospecha.
  function revisar(m, j, yo, propio) {
    const sospechar = (mal, que) => { if (mal && !yo.sospecha) yo.sospecha = que; };
    sospechar(!m.cadenas[j] || m.cadenas[j].valor !== D.valor(yo.semilla, m.cadenas[j].n), 'dado');
    const iniciales = m.montos.map((x, k) => x - m.agregado[k]);
    sospechar(propio?.monto && iniciales[j] !== propio.monto, 'cuentas');
    // Solo este dispositivo agrega su dinero, y lo de nadie se devuelve.
    sospechar(m.agregado[j] > (yo.agregue?.serie === m.serie ? yo.agregue.monto : 0), 'cuentas');
    sospechar(yo.agregado?.serie === m.serie && m.agregado.some((x, k) => x < yo.agregado.montos[k]), 'cuentas');
    yo.agregado = structuredClone({ serie: m.serie, montos: m.agregado });
    // Nadie puede cambiar de números a mitad de camino.
    if (yo.cadenas) yo.cadenas.forEach((c, k) => { const x = m.cadenas[k]; if (!igual(c, x)) sospechar(!c || !x || !D.sigue(c, x.n, x.valor), 'dado'); });
    yo.cadenas = structuredClone(m.cadenas);

    // Ni los montos ni lo acumulado de las partidas anteriores, y no puede aparecer ni perderse dinero.
    const total = l => l.reduce((a, b) => a + b, 0), fijo = { base: m.base, iniciales };
    sospechar(yo.fijo && !igual(yo.fijo, fijo), 'cuentas');
    yo.fijo = structuredClone(fijo);
    sospechar(total(m.puntos) + m.pozo !== total(m.montos), 'cuentas');
    if (m.serie === 1 || yo.final?.serie === m.serie - 1) {
      const antes = m.serie === 1 ? m.montos.map(() => 0) : yo.final.saldo;
      sospechar(!igual(m.saldo, m.fase === 'fin' ? antes.map((x, k) => x + neto(m, k)) : antes), 'cuentas');
    }
    if (m.fase === 'fin') yo.final = structuredClone({ serie: m.serie, saldo: m.saldo });

    const p = m.prueba;
    if (!p && m.fase !== 'fin') {
      const debe = { base: m.base, puntos: [...iniciales], montos: [...iniciales], agregado: m.montos.map(() => 0), pozo: 0 };
      ponerBases(debe);
      sumar(debe, m.agregado);
      sospechar(!igual([debe.puntos, debe.pozo], [m.puntos, m.pozo]), 'cuentas');
    }
    if (p && p.n > yo.probado) {
      yo.probado = p.n;
      sospechar(D.cara(p.n, p.valores) !== p.dado || p.valores.some((v, k) => v && !igual(m.cadenas[k], { n: p.n, valor: v })), 'dado');
      yo.espera = null;
      if (yo.pedido?.n === p.n) {
        sospechar(!igual(yo.pedido, pedidoDe(p)), 'cuentas');
        yo.comprobados++;
        yo.espera = yo.antes;
        caer(yo.espera, p, p.dado, 0);
      }
    }
    // El dinero de todos solo se mueve con el dado y al repartir el pozo del final.
    if (p && yo.espera && yo.espera.serie === m.serie) {
      igualar(yo.espera, m);
      const debe = structuredClone(yo.espera);
      if (m.fase === 'fin') terminar(debe);
      sospechar(!igual([debe.puntos, debe.pozo, debe.saldo], [m.puntos, m.pozo, m.saldo]), 'cuentas');
    }
    if (m.tiro) {
      const nuevo = pedidoDe(m.tiro);
      if (yo.pedido?.n === nuevo.n) sospechar(!igual(yo.pedido, nuevo), 'cuentas');
      else {
        // Lo apostado es lo que se pidió en este dispositivo, y contra el dado que había salido.
        if (nuevo.j === j && nuevo.monto) sospechar(yo.apuesta !== nuevo.monto, 'cuentas');
        if (nuevo.monto && yo.espera && yo.probado === nuevo.n - 1) sospechar(yo.espera.dado !== nuevo.previo, 'dado');
        yo.apuesta = 0;
        yo.pedido = nuevo;
        yo.antes = structuredClone({ ...m, tiro: null });
      }
    }
  }
  function automatica(m, j, yo, propio) {
    if (!m?.cadenas || !m.agregado || j < 0) return null;
    revisar(m, j, yo, propio);
    const n = m.tiro ? m.tiro.n : m.tiros, ahora = Date.now();
    // Revelar un número descubre los anteriores: no se aceptan saltos más rápidos que el juego.
    const salto = n - yo.ultimo > 2 + (ahora - yo.cuando) / 1000;
    if ((salto || n < yo.ultimo) && !yo.sospecha) yo.sospecha = 'dado';
    if (salto || n < yo.ultimo) return null;
    if (n !== yo.ultimo) Object.assign(yo, { ultimo: n, cuando: ahora });
    if (!m.tiro || yo.dado >= n || !m.cadenas[j]) return null;
    yo.dado = n;
    return { t: 'aporte', n, valor: D.valor(yo.semilla, n) };
  }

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

  return { BASES, VUELTAS, INICIAL, MONTO, TIEMPOS, ESPERA, opcionesValidas, propioValido, masNuevo, alEntrar, automatica, alHacer, puedeParar, puedeAgregar, topeAgregar, neto, pagos, crearMesa, paso, maximo, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
