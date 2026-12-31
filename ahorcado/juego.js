// Reglas de Ahorcado y estrategia de la máquina. No toca la página.
//
// Todos adivinan la misma palabra al mismo tiempo, cada uno con su muñeco. La pone un
// jugador por turnos o el juego. En multijugador local adivinan juntos: cada letra vale
// para todos.
const Juego = (() => {
  const A = typeof Asientos !== 'undefined' ? Asientos : require('../comun/asientos.js');
  const P = typeof Palabras !== 'undefined' ? Palabras : require('../comun/palabras.js');
  const FALLOS = 6, ABC = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
  // En milisegundos, y solo en línea.
  const TIEMPOS = { previa: 5000, poner: 75000, adivinar: 120000, resultado: 9000 };

  const opcionesValidas = o => ['turnos', 'juego'].includes(o.pone) && [1, 2, 3].includes(o.vueltas);

  function crearMesa({ opciones, jugadores, modo, anterior }, ahora) {
    const m = { fase: 'previa', limite: 0, modo, pone: opciones.pone, total: jugadores * opciones.vueltas, ronda: 0,
      inicio: anterior ? (anterior.inicio + 1) % jugadores : modo === 'linea' ? A.sortear(jugadores) : 0, autor: -1, palabra: '', pista: '', tableros: [], usadas: anterior?.usadas || [],
      puntos: Array(jugadores).fill(0), ganados: Array(jugadores).fill(0), ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
    if (modo === 'linea') m.limite = ahora + TIEMPOS.previa;
    else siguiente(m, ahora);
    return m;
  }
  const plazo = (m, fase, ahora) => { m.fase = fase; m.limite = m.modo === 'linea' ? ahora + TIEMPOS[fase] : 0; };

  function siguiente(m, ahora) {
    const n = m.puntos.length;
    if (m.ronda === m.total) {
      const mayor = Math.max(...m.puntos);
      Object.assign(m, { fase: 'fin', limite: 0, ganadores: m.puntos.flatMap((x, j) => x === mayor ? [j] : []) });
      if (m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
      return;
    }
    m.ronda++;
    m.ganados = Array(n).fill(0);
    m.tableros = [];
    m.autor = m.pone === 'turnos' ? (m.inicio + m.ronda - 1) % n : -1;
    if (m.autor < 0) return sacarPalabra(m, ahora);
    plazo(m, 'poner', ahora);
  }
  function sacarPalabra(m, ahora) {
    // Primero el tema, para que los de listas largas no salgan más.
    const tema = P.alAzar(P.temas), [palabra] = P.frescas(P.lista(tema).filter(x => P.clave(x).length > 3 && !m.usadas.includes(x)));
    P.usar([palabra]);
    empezar(m, palabra, P.nombre(tema), ahora);
  }
  function empezar(m, palabra, pista, ahora) {
    m.palabra = palabra;
    m.pista = pista;
    m.usadas.push(palabra);
    m.tableros = m.puntos.map((_, j) => j === m.autor ? null : { letras: '', fallos: 0, estado: 'juega' });
    plazo(m, 'adivinar', ahora);
  }

  // Motivo por el que una palabra no sirve, o ''.
  function problema(palabra) {
    const texto = String(palabra ?? '').trim(), clave = P.clave(texto);
    if (/[^\p{L}\p{M} ]/u.test(texto) || /[^A-ZÑ ]/.test(clave)) return 'Usa solo letras y espacios.';
    if (clave.replace(/ /g, '').length < 3) return 'Debe tener al menos 3 letras.';
    if (clave.length > 24) return 'Es muy larga: máximo 24 letras.';
    return '';
  }

  const vista = (palabra, letras) => [...P.clave(palabra)].map(c => c === ' ' || letras.includes(c) ? c : '_').join('');

  function probar(m, j, letra) {
    const t = m.tableros[j];
    if (!t || t.estado !== 'juega' || t.letras.includes(letra)) return false;
    t.letras += letra;
    if (!P.clave(m.palabra).includes(letra) && ++t.fallos === FALLOS) t.estado = 'colgado';
    else if (!vista(m.palabra, t.letras).includes('_')) {
      const primero = m.modo !== 'local' && m.tableros.filter(Boolean).length > 1 && !m.tableros.some(x => x?.estado === 'salvo');
      t.estado = 'salvo';
      m.ganados[j] = 100 - 10 * t.fallos + (primero ? 20 : 0);
    }
    return true;
  }
  function terminarRonda(m, ahora) {
    const adivinan = m.tableros.filter(Boolean);
    // Quien puso la palabra gana hasta 60 puntos, según cuántos no la descubrieron.
    if (m.autor >= 0) m.ganados[m.autor] = Math.round(60 * adivinan.filter(t => t.estado !== 'salvo').length / adivinan.length);
    m.ganados.forEach((x, j) => { m.puntos[j] += x; });
    plazo(m, 'resultado', ahora);
  }

  function accion(m, j, a, ahora) {
    if (a.t === 'poner' && m.fase === 'poner' && j === m.autor && typeof a.palabra === 'string' && !problema(a.palabra)) {
      empezar(m, a.palabra.trim().replace(/ +/g, ' '), String(a.pista ?? '').trim().slice(0, 40), ahora);
      return true;
    }
    if (a.t === 'letra' && m.fase === 'adivinar' && typeof a.letra === 'string' && a.letra.length === 1 && ABC.includes(a.letra)) {
      const quienes = m.modo === 'local' ? m.tableros.keys() : [j];
      const cambio = [...quienes].map(k => probar(m, k, a.letra)).some(Boolean);
      if (cambio && !m.tableros.some(t => t?.estado === 'juega')) terminarRonda(m, ahora);
      return cambio;
    }
    if (a.t === 'seguir' && m.fase === 'resultado' && m.modo !== 'linea') {
      siguiente(m, ahora);
      return true;
    }
    return false;
  }
  function latir(m, ahora) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'poner') { m.autor = -1; sacarPalabra(m, ahora); } // no la puso a tiempo
    else if (m.fase === 'adivinar') terminarRonda(m, ahora);
    else siguiente(m, ahora);
    return true;
  }

  function visible(m) {
    const { palabra, usadas, ...resto } = m;
    return { ...resto, palabra: ['resultado', 'fin'].includes(m.fase) ? palabra : '',
      tableros: m.tableros.map(t => t && { ...t, vista: vista(palabra, t.letras) }) };
  }

  // ---- Máquina: solo usa su propia vista de la palabra ----
  const COMUNES = 'EAOSRNIDLCTUMPBGVYQHFZJÑXKW';
  const ESPERA = { facil: 6500, normal: 5000, dificil: 3800 };
  function jugarMaquina(m, j, nivel, azar = Math.random) {
    const t = visible(m).tableros[j];
    if (m.fase !== 'adivinar' || t?.estado !== 'juega') return null;
    const libres = [...COMUNES].filter(l => !t.letras.includes(l));
    let letra;
    // Según el nivel, a veces razona y a veces solo prueba letras comunes.
    if (azar() < { facil: 0.2, normal: 0.42, dificil: 0.75 }[nivel]) {
      // Descarta las palabras conocidas que no encajan y pide la letra más frecuente en el resto.
      const encaja = c => c.length === t.vista.length && [...c].every((x, i) => t.vista[i] === '_' ? !t.letras.includes(x) : t.vista[i] === x);
      const posibles = P.temas.flatMap(P.lista).map(P.clave).filter(encaja);
      const veces = l => posibles.filter(c => c.includes(l)).length;
      letra = libres.reduce((a, b) => veces(b) > veces(a) ? b : a);
    } else letra = P.alAzar(libres.slice(0, 6), azar);
    return { t: 'letra', letra };
  }

  return { FALLOS, ABC, TIEMPOS, ESPERA, opcionesValidas, crearMesa, problema, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
