// Protocolo en línea de Stop. No toca la página ni la red.
//
// Todos juegan a la vez, así que no hay turnos: cada ronda pasa por fases y cada
// jugador avanza cuando tiene lo que necesita de los demás.
//   espera     faltan jugadores en la sala
//   inicio     sala completa; falta tocar "Listo" por primera vez
//   lista      esperando a que todos estén listos; el anfitrión saca la letra
//   escribir   hasta que alguien diga ¡Stop! o se acabe el tiempo
//   cerrada    esperando las respuestas de los demás
//   votar      cada uno marca las palabras que no valen
//   resultado  puntos de la ronda (o fin, si era la última)
// Cada jugador envía siempre sus dos últimas hojas completas, de modo que un mensaje
// perdido o repetido no daña la partida. Una hoja enviada ya no cambia. Los puntos no
// se envían: cada uno los calcula con las mismas hojas.
const Sala = (() => {
  const J = typeof Juego !== 'undefined' ? Juego : require('./juego.js');
  const A = typeof Asientos !== 'undefined' ? Asientos : require('../comun/asientos.js');
  const RONDAS = [3, 5, 10], TIEMPOS = [60, 120, 180];

  const reglasValidas = m => RONDAS.includes(m.rondas) && TIEMPOS.includes(m.tiempo) && Array.isArray(m.categorias)
    && m.categorias.length >= 3 && new Set(m.categorias).size === m.categorias.length
    && m.categorias.every(c => Object.hasOwn(J.CATEGORIAS, c));

  // Partida: actas[ronda] = { letra, respuestas[j], votos[j], stop[j] }, con las hojas de cada jugador.
  // sala.fuera[j] = ronda desde la que ya no se cuenta con el jugador j.
  function crear({ rondas, tiempo, categorias, ...opciones }) {
    const sala = { ...A.crear(opciones), ronda: 0, fuera: {} };
    return { modo: 'linea', nivel: '', jugadores: sala.jugadores, nombres: A.nombres(sala), victorias: [],
      rondas, tiempo, categorias, letras: '', fase: 'espera', actas: {}, desde: 0, escrito: [], rechazo: [], ganadores: [], sala };
  }

  const yo = p => A.yo(p.sala);
  const activos = (p, ronda = p.sala.ronda) => p.sala.asientos.map((_, j) => j).filter(j => !(p.sala.fuera[j] <= ronda));
  const estoyFuera = p => p.sala.fuera[yo(p)] !== undefined;
  // Primera ronda de la partida en curso; las revanchas siguen la misma numeración.
  const primera = p => p.sala.ronda - (Math.max(p.sala.ronda, 1) - 1) % p.rondas;

  function publico(p) {
    const s = p.sala, j = yo(p);
    return { ...A.publico(s),
      hojas: [s.ronda, s.ronda - 1].filter(r => p.actas[r]?.respuestas[j]).map(ronda => {
        const a = p.actas[ronda];
        return { ronda, respuestas: a.respuestas[j], votos: a.votos[j], stop: a.stop[j] };
      }),
      ...(s.anfitrion && { rondas: p.rondas, tiempo: p.tiempo, categorias: p.categorias, letras: p.letras, fuera: s.fuera }) };
  }

  const textos = (lista, maximo) => Array.isArray(lista) && lista.length <= maximo && lista.every(x => typeof x === 'string' && x.length <= 60);
  const hojaValida = h => h && Number.isInteger(h.ronda) && textos(h.respuestas, 12) && (h.votos === null || textos(h.votos, 100));

  // Incorpora a quien escribe. Devuelve si pertenece a la sala.
  function presentar(p, m) {
    const s = p.sala;
    if (!m || !Array.isArray(m.hojas) || !m.hojas.every(hojaValida)) return false;
    if (m.asientos && (!reglasValidas(m) || typeof m.letras !== 'string' || !m.fuera || typeof m.fuera !== 'object')) return false;
    if (!A.recibir(s, m)) return false;
    if (m.asientos) {
      if (m.letras.startsWith(p.letras)) p.letras = m.letras;
      for (const j in m.fuera) if (Number.isInteger(m.fuera[j])) s.fuera[j] ??= m.fuera[j];
    }
    if (p.fase === 'espera') {
      if (m.asientos) Object.assign(p, { rondas: m.rondas, tiempo: m.tiempo, categorias: m.categorias });
      p.jugadores = s.jugadores;
      p.nombres = A.nombres(s);
      p.victorias = Array(p.jugadores).fill(0);
      if (A.completa(s)) p.fase = 'inicio';
    }
    return true;
  }

  // Quiénes faltan para pasar a la fase siguiente.
  function pendientes(p) {
    const s = p.sala, acta = p.actas[s.ronda];
    const falta = { lista: j => j !== yo(p) && !(s.rondas[s.asientos[j].clave] >= s.ronda),
      cerrada: j => !acta.respuestas[j], votar: j => !acta.votos[j] }[p.fase];
    return falta ? activos(p).filter(j => falta(j) && s.fuera[j] === undefined) : [];
  }

  function avanzar(p, ultimos) {
    const s = p.sala;
    if (p.fase === 'espera' || yo(p) < 0) return;
    // Guarda las hojas de los demás; la primera versión de cada una es la que vale.
    s.asientos.forEach((a, j) => {
      if (j === yo(p)) return;
      for (const h of ultimos[a.clave]?.hojas || []) {
        const acta = p.actas[h.ronda];
        if (!acta || h.respuestas.length !== p.categorias.length) continue;
        acta.respuestas[j] ||= h.respuestas.map(x => x.slice(0, J.LARGO));
        acta.stop[j] ||= Boolean(h.stop);
        acta.votos[j] ||= h.votos;
      }
    });
    if (estoyFuera(p)) return;
    if (p.fase === 'lista') {
      if (s.anfitrion && p.letras.length < s.ronda && !pendientes(p).length) p.letras += J.nuevaLetra(p.letras.slice(primera(p) - 1));
      if (p.letras.length >= s.ronda) {
        const vacio = () => Array(p.jugadores).fill(null);
        p.actas[s.ronda] = { letra: p.letras[s.ronda - 1], respuestas: vacio(), votos: vacio(), stop: vacio() };
        Object.assign(p, { fase: 'escribir', desde: Date.now(), escrito: p.categorias.map(() => ''), rechazo: [] });
        return avanzar(p, ultimos);
      }
    }
    if (p.fase === 'escribir' && p.actas[s.ronda].respuestas.some(Boolean)) cerrar(p, false);
    if (p.fase === 'cerrada' && !pendientes(p).length) p.fase = 'votar';
    if (p.fase === 'votar' && p.actas[s.ronda].votos[yo(p)] && !pendientes(p).length) {
      p.fase = s.ronda % p.rondas ? 'resultado' : 'fin';
      if (p.fase === 'fin') {
        const totales = puntos(p).total, mayor = Math.max(...activos(p).map(j => totales[j]));
        p.ganadores = activos(p).filter(j => totales[j] === mayor);
        if (p.ganadores.length === 1) p.victorias[p.ganadores[0]]++;
      }
    }
  }

  // ---- Acciones de este jugador ----
  // "Listo", "Siguiente letra" y "Revancha" son lo mismo: pasar a la ronda siguiente.
  function nuevaRonda(p) {
    if (!['inicio', 'resultado', 'fin'].includes(p.fase)) return;
    p.sala.ronda++;
    p.fase = 'lista';
    p.ganadores = [];
    const inicio = primera(p);
    for (const r in p.actas) if (r < Math.min(inicio, p.sala.ronda - 1)) delete p.actas[r];
  }
  function cerrar(p, dijoStop) {
    if (p.fase !== 'escribir') return;
    const a = p.actas[p.sala.ronda];
    a.respuestas[yo(p)] = p.escrito.map(x => x.trim().slice(0, J.LARGO));
    a.stop[yo(p)] = dijoStop;
    p.fase = 'cerrada';
  }
  function votar(p) {
    if (p.fase === 'votar') p.actas[p.sala.ronda].votos[yo(p)] ||= [...p.rechazo];
  }
  // Solo el anfitrión: continúa sin quien se fue.
  function seguirSin(p, j) {
    if (p.sala.anfitrion && j !== yo(p) && activos(p).length > 2) p.sala.fuera[j] ??= p.sala.ronda;
  }

  // ---- Puntos ----
  // Categorías calificadas de una ronda. Los votos llevan la categoría delante de la palabra.
  function revisar(p, ronda) {
    const { letra, respuestas, votos } = p.actas[ronda], cuentan = activos(p, ronda);
    return p.categorias.map((c, i) => J.calificar(letra,
      respuestas.map((r, j) => r && cuentan.includes(j) ? r[i] : null),
      votos.map(v => (v || []).filter(x => x.startsWith(`${c}:`)).map(x => x.slice(c.length + 1)))));
  }
  function puntos(p) {
    const total = Array(p.jugadores).fill(0), ronda = Array(p.jugadores).fill(0);
    for (let r = primera(p); r <= p.sala.ronda; r++) {
      if (!p.actas[r] || (r === p.sala.ronda && !['resultado', 'fin'].includes(p.fase))) continue;
      for (const { grupos } of revisar(p, r)) for (const g of grupos) for (const j of g.autores) {
        total[j] += g.puntos;
        if (r === p.sala.ronda) ronda[j] += g.puntos;
      }
    }
    return { total, ronda };
  }

  return { RONDAS, TIEMPOS, crear, publico, presentar, avanzar, activos, estoyFuera, primera, pendientes,
    nuevaRonda, cerrar, votar, seguirSin, revisar, puntos };
})();
if (typeof module !== 'undefined') module.exports = Sala;
