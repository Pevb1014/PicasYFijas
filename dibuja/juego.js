// Reglas de Dibuja y adivina. No toca la página.
//
// Por turnos, uno dibuja y los demás escriben qué es. De tres en adelante compiten;
// entre dos serían puntos iguales siempre, así que juegan en equipo.
// El dibujo no pasa por la mesa: lo publica quien dibuja (ver propioValido).
const Juego = (() => {
  const A = typeof Asientos !== 'undefined' ? Asientos : require('../comun/asientos.js');
  const P = typeof Palabras !== 'undefined' ? Palabras : require('../comun/palabras.js');
  const TIEMPOS = { previa: 5000, elegir: 25000, resultado: 8000 };
  const DURACIONES = [60, 90, 120], MENSAJES = 40;

  const opcionesValidas = o => [1, 2, 3].includes(o.vueltas) && DURACIONES.includes(o.tiempo);

  function crearMesa({ opciones, jugadores, anterior }, ahora) {
    return { fase: 'previa', limite: ahora + TIEMPOS.previa, equipo: jugadores === 2, tiempo: opciones.tiempo * 1000,
      total: jugadores * opciones.vueltas, ronda: 0, inicio: anterior ? (anterior.inicio + 1) % jugadores : A.sortear(jugadores),
      serie: anterior?.serie || 0, // no se repite ni en la revancha: identifica cada dibujo
      dibuja: -1, palabra: '', ayudas: [], aciertos: [], mensajes: [], numero: 0, logradas: 0,
      puntos: Array(jugadores).fill(0), ganados: Array(jugadores).fill(0), ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
  }
  function siguiente(m, ahora) {
    const n = m.puntos.length;
    if (m.ronda === m.total) {
      const mayor = Math.max(...m.puntos);
      Object.assign(m, { fase: 'fin', limite: 0, ganadores: m.puntos.flatMap((x, j) => x === mayor ? [j] : []) });
      if (!m.equipo && m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
      return;
    }
    m.ronda++;
    m.serie++;
    Object.assign(m, { fase: 'elegir', limite: ahora + TIEMPOS.elegir, dibuja: (m.inicio + m.ronda - 1) % n, palabra: '', ayudas: [], aciertos: [],
      mensajes: [], ganados: Array(n).fill(0) });
  }
  function terminarTurno(m, ahora) {
    // Quien dibuja gana hasta 80 puntos, según cuántos adivinaron. En equipo, ambos ganan lo mismo.
    const otros = m.puntos.length - 1;
    m.ganados[m.dibuja] = m.equipo ? Math.max(...m.ganados) : Math.round(80 * m.aciertos.length / otros);
    m.ganados.forEach((x, j) => { m.puntos[j] += x; });
    if (m.aciertos.length) m.logradas++;
    m.fase = 'resultado';
    m.limite = ahora + TIEMPOS.resultado;
  }

  // Tres opciones para quien dibuja: dos sencillas y un reto.
  const opciones = (azar = Math.random) => {
    const tres = [...P.frescas(P.DIBUJABLES.flatMap(P.lista), azar).slice(0, 2), P.frescas(P.RETOS, azar)[0]];
    P.usar(tres);
    return tres;
  };

  // Sin artículos ni plural, para no rechazar "el perro" o "perros".
  const raiz = x => P.clave(x).replace(/^(EL|LA|LOS|LAS|UN|UNA|UNOS|UNAS) (?=.)/, '').split(' ').map(w => w.length > 4 ? w.replace(/(?<=[AEIOU])S$/, '') : w).join(' ');
  function distancia(a, b) {
    let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const nueva = [i];
      for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] !== b[j - 1]));
      fila = nueva;
    }
    return fila[b.length];
  }

  function accion(m, j, a, ahora) {
    if (a.t === 'elegir' && m.fase === 'elegir' && j === m.dibuja && typeof a.palabra === 'string') {
      const clave = P.clave(a.palabra);
      if (clave.length < 2 || clave.length > 30) return false;
      Object.assign(m, { palabra: a.palabra.trim(), fase: 'dibujar', limite: ahora + m.tiempo });
      return true;
    }
    if (a.t !== 'decir' || m.fase !== 'dibujar' || j === m.dibuja || typeof a.texto !== 'string' || m.aciertos.includes(j)) return false;
    const texto = a.texto.trim().slice(0, 40);
    if (!P.clave(texto)) return false;
    const lejos = distancia(raiz(texto), raiz(m.palabra));
    m.mensajes.push({ n: ++m.numero, j, texto: lejos ? texto : '', acierto: !lejos, casi: lejos > 0 && lejos <= (raiz(m.palabra).length > 7 ? 2 : 1) });
    m.mensajes = m.mensajes.slice(-MENSAJES);
    if (lejos) return true;
    m.aciertos.push(j);
    m.ganados[j] = 50 + Math.round(50 * Math.max(0, m.limite - ahora) / m.tiempo);
    if (m.aciertos.length === m.puntos.length - 1) terminarTurno(m, ahora);
    return true;
  }
  function latir(m, ahora) {
    if (m.fase === 'dibujar' && ahora < m.limite) {
      // Muestra una letra a mitad de tiempo y otra cuando queda un cuarto.
      const clave = P.clave(m.palabra), quedan = (m.limite - ahora) / m.tiempo, tocan = (quedan < 0.5) + (quedan < 0.25);
      if (m.ayudas.length >= Math.min(tocan, Math.floor(clave.length / 4))) return false;
      m.ayudas.push(P.alAzar([...clave].flatMap((c, i) => c === ' ' || m.ayudas.includes(i) ? [] : [i])));
      return true;
    }
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'dibujar') terminarTurno(m, ahora);
    else siguiente(m, ahora); // si no eligió palabra, pierde el turno
    return true;
  }
  function visible(m) {
    const conocida = ['resultado', 'fin'].includes(m.fase);
    return { ...m, palabra: conocida ? m.palabra : '',
      vista: [...P.clave(m.palabra)].map((c, i) => c === ' ' || m.ayudas.includes(i) ? c : '_').join('') };
  }

  // ---- Dibujo ----
  // { serie, edicion, trazos: [{ c: color, g: grosor, p: puntos }] }. `edicion` cuenta las veces
  // que se deshizo o se borró. Cada punto son 4 caracteres, dos por coordenada (ver lienzo.js).
  const COLORES = 11, GROSORES = 3;
  const trazoValido = t => t && Number.isInteger(t.c) && t.c >= 0 && t.c < COLORES && Number.isInteger(t.g) && t.g >= 0 && t.g < GROSORES
    && typeof t.p === 'string' && t.p.length % 4 === 0 && t.p.length <= 8000 && /^[\w-]+$/.test(t.p);
  const propioValido = d => Number.isInteger(d.serie) && Number.isInteger(d.edicion) && Array.isArray(d.trazos) && d.trazos.length <= 600 && d.trazos.every(trazoValido);
  const largo = d => d.trazos.reduce((s, t) => s + t.p.length, 0);
  const masNuevo = (a, b) => a.serie !== b.serie ? a.serie > b.serie : a.edicion !== b.edicion ? a.edicion > b.edicion : largo(a) > largo(b);
  // Agrega a un dibujo el trazo que se está haciendo. Devuelve si cambió.
  function sumarTrazo(d, { serie, edicion, i, trazo }) {
    if (!d || d.serie !== serie || d.edicion !== edicion || !trazoValido(trazo) || !Number.isInteger(i) || i < 0 || i > d.trazos.length || i >= 600) return false;
    if (d.trazos[i]?.p.length >= trazo.p.length) return false; // llegó tarde
    d.trazos[i] = trazo;
    return true;
  }

  return { TIEMPOS, DURACIONES, COLORES, opcionesValidas, crearMesa, opciones, accion, latir, visible, propioValido, masNuevo, sumarTrazo };
})();
if (typeof module !== 'undefined') module.exports = Juego;
