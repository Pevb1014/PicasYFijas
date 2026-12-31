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

  // La máquina solo recibe su historial de pistas, nunca el número secreto.
  function jugarMaquina(historial, nivel, azar = Math.random) {
    if (!historial.length) return alAzar(TODOS, azar);
    if (nivel === 'facil') {
      // Solo recuerda las dos últimas pistas, pero no repite intentos.
      const usados = historial.map(h => h.intento);
      return alAzar(candidatos(historial.slice(-2)).filter(n => !usados.includes(n)), azar);
    }
    const posibles = candidatos(historial);
    if (nivel !== 'dificil' || posibles.length < 3) return alAzar(posibles, azar);

    // Difícil: elige el intento que, en promedio, deja menos números posibles.
    // Se mezclan antes, para no preferir siempre los números más bajos en los empates.
    for (let i = posibles.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [posibles[i], posibles[j]] = [posibles[j], posibles[i]];
    }
    const paso = Math.max(1, Math.ceil(posibles.length / 300));
    let mejor = posibles[0], menor = Infinity;
    for (let i = 0; i < posibles.length; i += paso) {
      const grupos = new Array(25).fill(0);
      for (const n of posibles) {
        const r = calificar(n, posibles[i]);
        grupos[r.fijas * 5 + r.picas]++;
      }
      const costo = grupos.reduce((t, g) => t + g * g, 0);
      if (costo < menor) { menor = costo; mejor = posibles[i]; }
    }
    return mejor;
  }

  // Ambos juegan la misma cantidad de turnos, así empezar no da ventaja.
  // Devuelve null (sigue), 0 o 1 (ganador) o 'empate'.
  function resultado(historiales) {
    const [a, b] = historiales;
    if (a.length !== b.length) return null;
    const acerto = h => h.length > 0 && h[h.length - 1].fijas === LARGO;
    if (acerto(a) && acerto(b)) return 'empate';
    return acerto(a) ? 0 : acerto(b) ? 1 : null;
  }

  // Anota el intento de quien tiene el turno y avanza la partida.
  function registrar(p, intento, { fijas, picas }) {
    p.historiales[p.turno].push({ intento, fijas, picas });
    const r = resultado(p.historiales);
    if (r === null) { p.turno = 1 - p.turno; return; }
    p.fase = 'fin';
    p.ganador = r;
    if (r !== 'empate') p.victorias[r]++;
  }

  return { LARGO, TODOS, esValido, calificar, candidatos, alAzar, jugarMaquina, resultado, registrar };
})();
if (typeof module !== 'undefined') module.exports = Juego;
