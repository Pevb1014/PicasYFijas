// Reglas de Teléfono Roto. No toca la página, la red ni el sonido.
//
// La mesa dice a quién le toca y qué grabaciones hay, pero nunca lleva el audio: ese va
// aparte, solo a quien le toca oírlo (ver entregas.js). Cada tramo es una grabación:
//   { j, id, largo, dura, semilla, oyeron: [j…], perdido }
// Fases: previa → grabar → (escuchar → oyendo → pensar → grabar)… → fin
const Juego = (() => {
  const F = typeof Frases !== 'undefined' ? Frases : require('./frases.js');
  const DIFICULTADES = ['facil', 'normal', 'caotico'];
  const TOPE = 10;            // segundos que puede durar una grabación
  const PREVIA = 4000, ESCUCHAR = 45000, PENSAR = 4000, GRABAR = 60000;

  const opcionesValidas = o => DIFICULTADES.includes(o.dificultad);
  const entero = n => Math.floor(Math.random() * n);
  function mezclar(n) {
    const l = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const k = entero(i + 1); [l[i], l[k]] = [l[k], l[i]]; }
    return l;
  }

  function crearMesa({ opciones, jugadores, modo, anterior }, ahora) {
    let usadas = anterior?.usadas || [];
    if (usadas.length >= F.length) usadas = [];
    const libres = F.map((_, i) => i).filter(i => !usadas.includes(i)), cual = libres[entero(libres.length)];
    let orden = mezclar(jugadores);
    // Que no repita quien leyó la frase en la ronda anterior.
    if (orden[0] === anterior?.orden[0]) orden = [...orden.slice(1), orden[0]];
    return { fase: 'previa', limite: ahora + PREVIA, modo, dificultad: opciones.dificultad, marca: Array.from({ length: 8 }, () => entero(36).toString(36)).join(''),
      ronda: (anterior?.ronda || 0) + 1, orden, turno: 0, fuente: -1, tramos: [], saltados: [], frase: F[cual], usadas: [...usadas, cual],
      puntos: Array(jugadores).fill(0), ganadores: [] };
  }

  // Quien recibe el teléfono oye la última grabación que sirva. Si no hay ninguna, lee la frase.
  function recibir(m, ahora) {
    if (m.turno >= m.orden.length) return Object.assign(m, { fase: 'fin', limite: 0 });
    m.fuente = m.tramos.findLastIndex(t => !t.perdido);
    pasarA(m, m.fuente < 0 ? 'grabar' : 'escuchar', ahora);
  }
  // Al pasarse el dispositivo no hay afán: solo se cuenta lo que no depende de la persona.
  function pasarA(m, fase, ahora) {
    const dura = { escuchar: m.modo === 'linea' ? ESCUCHAR : 0, grabar: m.modo === 'linea' ? GRABAR : 0, pensar: PENSAR,
      oyendo: fase === 'oyendo' ? m.tramos[m.fuente].dura / 0.8 * 1000 + 6000 : 0 }[fase];
    Object.assign(m, { fase, limite: dura ? ahora + dura : 0 });
  }
  function siguiente(m, ahora) {
    m.turno++;
    recibir(m, ahora);
  }

  const actor = m => m.orden[m.turno];
  function accion(m, j, a, ahora) {
    if (j !== actor(m) || a.marca !== m.marca || a.turno !== m.turno) return false;
    if (a.t === 'oyendo' && m.fase === 'escuchar') {
      m.tramos[m.fuente].oyeron.push(j);
      pasarA(m, 'oyendo', ahora);
    } else if (a.t === 'oido' && m.fase === 'oyendo') pasarA(m, 'pensar', ahora);
    else if (a.t === 'perdido' && m.fase === 'escuchar') {
      m.tramos[m.fuente].perdido = true;
      recibir(m, ahora);
    } else if (a.t === 'saltar' && ['escuchar', 'grabar'].includes(m.fase)) {
      m.saltados.push(j);
      siguiente(m, ahora);
    } else if (a.t === 'grabado' && m.fase === 'grabar') {
      if (!Number.isInteger(a.largo) || a.largo < 1 || a.largo > 120000 || !(a.dura > 0 && a.dura <= TOPE + 1)) return false;
      m.tramos.push({ j, id: `${m.marca}-${m.turno}`, largo: a.largo, dura: a.dura, semilla: entero(2 ** 31), oyeron: [], perdido: false });
      siguiente(m, ahora);
    } else return false;
    return true;
  }
  function latir(m, ahora) {
    if (!m.limite || ahora < m.limite) return false;
    if (m.fase === 'previa') recibir(m, ahora);
    else if (m.fase === 'oyendo') pasarA(m, 'pensar', ahora);
    else if (m.fase === 'pensar') pasarA(m, 'grabar', ahora);
    else { // no escuchó o no grabó a tiempo: tal vez se fue
      m.saltados.push(actor(m));
      siguiente(m, ahora);
    }
    return true;
  }
  // La frase solo sale de quien creó la sala hacia quien debe leerla (ver app.js) y al final.
  const visible = m => ({ ...m, frase: m.fase === 'fin' ? m.frase : '', usadas: [] });
  const leeFrase = (m, j) => m.fase === 'grabar' && m.fuente < 0 && actor(m) === j;
  // Si el jugador j puede recibir ya una grabación.
  const puedeOir = (m, id, j) => m.fase === 'fin' ? m.tramos.some(t => t.id === id) : ['escuchar', 'oyendo'].includes(m.fase) && actor(m) === j && m.tramos[m.fuente].id === id;

  return { DIFICULTADES, TOPE, opcionesValidas, crearMesa, accion, latir, visible, actor, leeFrase, puedeOir };
})();
if (typeof module !== 'undefined') module.exports = Juego;
