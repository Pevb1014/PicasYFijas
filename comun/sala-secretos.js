// Protocolo en línea para juegos por turnos con un secreto por jugador.
// No toca la página ni la red.
//
// Cada jugador envía siempre su estado público completo, así que un mensaje
// perdido o repetido no daña la partida. El secreto no viaja mientras se juega:
// antes de empezar se envía un compromiso (su hash con una sal) y al terminar se
// revela, para comprobar que nadie lo cambió ni dio respuestas falsas.
//
// El juego aporta (secretos e intentos son textos o números):
//   secretoValido(s), intentoValido(p, x), pistaValida(p, jugada, pista, j),
//   honesto(p, j, secreto) → si las respuestas del jugador j fueron ciertas,
//   propias(p, j), completa(jugada), registrar(p, x) y responder(p, j, pista).
const SalaSecretos = (() => {
  const A = typeof Asientos !== 'undefined' ? Asientos : require('./asientos.js');
  const C = typeof Codigos !== 'undefined' ? Codigos : require('./codigos.js');

  async function compromiso(sala, clave, secreto, sal) {
    const texto = [sala.codigo, sala.ronda, clave, secreto, sal].join('|');
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  }

  return J => {
    // Lo que se reinicia en cada ronda. secreto es el propio: se elige aun sin tener asiento.
    // compromisos, revelados y verificados se guardan por la clave de cada rival.
    const ronda = () => ({ secreto: '', sal: C.aleatorio(24), compromiso: '', compromisos: {}, revelados: {}, verificados: {} });
    const partida = n => ({ turno: 0, fase: 'secreto', secretos: Array(n).fill(''), jugadas: [], notas: {}, ganadores: [] });

    function crear(opciones) {
      const sala = { ...A.crear(opciones), ...ronda(), anterior: null };
      return { modo: 'linea', nivel: '', jugadores: sala.jugadores, nombres: A.nombres(sala),
        victorias: Array(sala.jugadores).fill(0), inicia: A.inicia(sala), ...partida(sala.jugadores), sala };
    }

    const revelado = s => ({ ronda: s.ronda, secreto: s.secreto, sal: s.sal });

    function nuevaRonda(p) {
      const s = p.sala;
      s.anterior = revelado(s);
      s.ronda++;
      Object.assign(s, ronda());
      return Object.assign(p, partida(p.jugadores), { inicia: A.inicia(s) });
    }

    async function elegirSecreto(p, secreto) {
      const c = await compromiso(p.sala, p.sala.clave, secreto, p.sala.sal);
      p.sala.secreto = secreto;
      p.sala.compromiso = c;
      p.fase = 'espera';
    }

    function publico(p) {
      const s = p.sala, yo = A.yo(s);
      return { ...A.publico(s), compromiso: s.compromiso,
        intentos: J.propias(p, yo).map(g => g.intento),
        pistas: p.jugadas.map(g => g.pistas[yo] || null), // mis respuestas, en el orden de la mesa
        revelado: p.fase === 'fin' ? revelado(s) : s.anterior };
    }

    // Incorpora a quien escribe. Devuelve si pertenece a la sala.
    function presentar(p, m) {
      if (!m || typeof m.compromiso !== 'string' || !Array.isArray(m.intentos) || !Array.isArray(m.pistas)) return false;
      const s = p.sala;
      if (!A.recibir(s, m)) return false;
      p.nombres = A.nombres(s);
      p.inicia = A.inicia(s);
      if (p.jugadores !== s.jugadores) { // el invitado se entera aquí de cuántos juegan
        p.jugadores = s.jugadores;
        p.victorias = Array(p.jugadores).fill(0);
        p.secretos = Array(p.jugadores).fill('');
      }
      return true;
    }

    // Aplica lo que ya enviaron los demás. ultimos[clave] = último estado de cada uno.
    function avanzar(p, ultimos) {
      const s = p.sala, yo = A.yo(s);
      const rivales = s.asientos.flatMap((a, j) => j !== yo && ultimos[a.clave] ? [{ j, clave: a.clave, m: ultimos[a.clave] }] : []);

      for (const { clave, m } of rivales) {
        if (m.ronda === s.ronda && !s.compromisos[clave] && /^[0-9a-f]{64}$/.test(m.compromiso)) s.compromisos[clave] = m.compromiso;
      }
      if (p.fase === 'espera' && A.completa(s) && s.asientos.every((a, j) => j === yo || s.compromisos[a.clave])) {
        p.fase = 'juego';
        p.turno = p.inicia;
        p.secretos[yo] = s.secreto;
      }

      // Nadie puede pasar a la revancha sin que todos hayan terminado esta ronda.
      const actuales = rivales.filter(({ m }) => m.ronda === s.ronda);
      let avanza = true;
      while (p.fase === 'juego' && avanza) {
        avanza = false;
        const ultima = p.jugadas.at(-1), i = p.jugadas.length - 1;
        if (ultima && !J.completa(ultima)) {
          for (const { j, m } of actuales) {
            if (j === ultima.autor || ultima.pistas[j]) continue;
            if (!m.pistas[i] || !J.pistaValida(p, ultima, m.pistas[i], j)) continue;
            J.responder(p, j, m.pistas[i]);
            avanza = true;
          }
        } else if (p.turno !== yo) {
          const m = actuales.find(({ j }) => j === p.turno)?.m;
          const intento = m && m.intentos[J.propias(p, p.turno).length];
          if (J.intentoValido(p, intento)) { J.registrar(p, intento); avanza = true; }
        }
      }
      if (p.fase === 'fin') for (const { clave, m } of rivales) {
        const r = m.revelado;
        if (!s.revelados[clave] && r && r.ronda === s.ronda) s.revelados[clave] = { secreto: String(r.secreto), sal: String(r.sal) };
      }
    }

    // Al terminar, comprueba cada número revelado contra su compromiso y sus respuestas.
    async function verificar(p) {
      const s = p.sala;
      let cambio = false;
      for (const [j, { clave }] of s.asientos.entries()) {
        const r = s.revelados[clave];
        if (p.fase !== 'fin' || !r || s.verificados[clave]) continue;
        const hash = await compromiso(s, clave, r.secreto, r.sal);
        if (s.revelados[clave] !== r) return cambio; // empezó otra ronda mientras tanto
        const honesto = J.secretoValido(r.secreto) && hash === s.compromisos[clave] && J.honesto(p, j, r.secreto);
        s.verificados[clave] = honesto ? 'ok' : 'trampa';
        if (J.secretoValido(r.secreto)) p.secretos[j] = r.secreto;
        cambio = true;
      }
      return cambio;
    }
    const verificada = p => p.fase === 'fin' && Object.keys(p.sala.verificados).length === p.jugadores - 1;
    const tramposos = p => A.nombres(p.sala).filter((_, j) => p.sala.verificados[p.sala.asientos[j].clave] === 'trampa');

    return { crear, nuevaRonda, elegirSecreto, publico, presentar, avanzar, verificar, verificada, tramposos };
  };
})();
if (typeof module !== 'undefined') module.exports = SalaSecretos;
