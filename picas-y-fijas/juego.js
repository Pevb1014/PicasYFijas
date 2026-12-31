// Reglas de Picas y Fijas y estrategia de la máquina. No toca la página.
const Juego = (() => {
  const LARGO = 4;

  const TODOS = [];
  for (let n = 0; n < 10 ** LARGO; n++) {
    const s = String(n).padStart(LARGO, '0');
    if (new Set(s).size === LARGO) TODOS.push(s);
  }

  const esValido = s => typeof s === 'string' && /^\d{4}$/.test(s) && new Set(s).size === LARGO;

  // Fija: dígito correcto en su posición. Pica: dígito correcto en otra posición.
  function calificar(secreto, intento) {
    let fijas = 0, picas = 0;
    for (let i = 0; i < LARGO; i++) {
      if (secreto[i] === intento[i]) fijas++;
      else if (secreto.includes(intento[i])) picas++;
    }
    return { fijas, picas };
  }

  // Números que siguen siendo posibles según las pistas recibidas.
  const candidatos = historial => TODOS.filter(n => historial.every(h => {
    const r = calificar(n, h.intento);
    return r.fijas === h.fijas && r.picas === h.picas;
  }));

  const alAzar = (lista = TODOS, azar = Math.random) => lista[Math.floor(azar() * lista.length)];

  // ---- Partida de 2 o 3 jugadores ----
  // Cada intento se prueba a la vez contra los números de todos los rivales.
  // jugadas[i] = { autor, intento, pistas }, con pistas[j] = { fijas, picas } sobre el
  // número del jugador j (null si aún no responde, y siempre para el propio autor).

  const completa = g => g.pistas.every((x, j) => j === g.autor || x);
  const propias = (p, autor) => p.jugadas.filter(g => g.autor === autor);
  const descubrio = (p, autor, rival) => propias(p, autor).some(g => g.pistas[rival]?.fijas === LARGO);
  const descubrioTodos = (p, autor) => p.secretos.every((_, j) => j === autor || descubrio(p, autor, j));

  // Todos juegan la misma cantidad de turnos, así empezar no da ventaja. La partida
  // termina al cerrar la ronda en la que alguien ya descubrió a todos sus rivales.
  function avanzarTurno(p) {
    const n = p.secretos.length;
    if (p.jugadas.length % n === 0) {
      const ganadores = p.secretos.flatMap((_, j) => descubrioTodos(p, j) ? [j] : []);
      if (ganadores.length) {
        p.fase = 'fin';
        p.ganadores = ganadores;
        if (ganadores.length === 1) p.victorias[ganadores[0]]++;
        return;
      }
    }
    p.turno = (p.turno + 1) % n;
  }

  // Anota el intento de quien tiene el turno, con las respuestas de los secretos conocidos.
  function registrar(p, intento) {
    const g = { autor: p.turno, intento, pistas: p.secretos.map((s, j) => j !== p.turno && s ? calificar(s, intento) : null) };
    p.jugadas.push(g);
    if (completa(g)) avanzarTurno(p);
  }

  // Agrega la respuesta de un rival a la última jugada.
  function responder(p, rival, { fijas, picas }) {
    const g = p.jugadas.at(-1);
    g.pistas[rival] = { fijas, picas };
    if (completa(g)) avanzarTurno(p);
  }

  // ---- Máquina ----
  // Recibe solo lo que se oye en la mesa: por cada rival que le falta descubrir, la
  // lista de { intento, fijas, picas } sobre su número, dicha por cualquiera.
  function pistasPara(p, autor) {
    return p.secretos.flatMap((_, j) => j === autor || descubrio(p, autor, j) ? []
      : [p.jugadas.filter(g => g.autor !== j).map(g => ({ intento: g.intento, ...g.pistas[j] }))]);
  }

  function jugarMaquina(rivales, nivel, usados = [], azar = Math.random) {
    if (rivales.every(h => !h.length)) return alAzar(TODOS, azar);
    if (nivel === 'facil') {
      // Se concentra en un rival y solo recuerda sus dos últimas pistas, pero no repite intentos.
      return alAzar(candidatos(alAzar(rivales, azar).slice(-2)).filter(n => !usados.includes(n)), azar);
    }
    const listas = rivales.map(candidatos).sort((a, b) => a.length - b.length);
    if (nivel !== 'dificil' || listas[0].length < 3) return alAzar(listas[0], azar);

    // Difícil: elige el intento que, en promedio, deja menos números posibles entre todos los rivales.
    const mezclar = lista => {
      // Sin mezclar, en los empates preferiría siempre los números más bajos.
      for (let i = lista.length - 1; i > 0; i--) {
        const j = Math.floor(azar() * (i + 1));
        [lista[i], lista[j]] = [lista[j], lista[i]];
      }
      return lista;
    };
    const muestra = Math.ceil(300 / listas.length);
    const opciones = listas.flatMap(l => mezclar(l).slice(0, muestra));
    let mejor = opciones[0], menor = Infinity;
    for (const intento of opciones) {
      let costo = 0;
      for (const posibles of listas) {
        const grupos = new Array(25).fill(0);
        for (const n of posibles) {
          const r = calificar(n, intento);
          grupos[r.fijas * 5 + r.picas]++;
        }
        costo += Math.log(grupos.reduce((s, g) => s + g * g, 0) / posibles.length);
      }
      if (costo < menor) { menor = costo; mejor = intento; }
    }
    return mejor;
  }

  return { LARGO, TODOS, esValido, calificar, candidatos, alAzar, completa, propias, descubrio, descubrioTodos,
    registrar, responder, pistasPara, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
