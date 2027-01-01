// Protocolo para juegos en los que todos actúan a la vez. No toca la página ni la red.
//
// El dispositivo de quien crea la sala dirige: guarda la mesa (el estado del juego),
// aplica las acciones en el orden en que llegan, lleva el tiempo y publica lo visible.
// Los demás envían sus acciones numeradas y las repiten hasta que el anfitrión las
// confirma, así que un mensaje perdido o repetido no daña la partida.
// Contra la máquina y en multijugador local es igual, pero sin enviar nada.
//
// El juego aporta:
//   opcionesValidas(o)
//   crearMesa({ opciones, jugadores, modo, anterior, propios }, ahora) → mesa con fase, limite y puntos[]
//   accion(mesa, j, a, ahora) → si cambió algo. Lo que llega puede ser cualquier cosa.
//   latir(mesa, ahora) → si cambió algo por el paso del tiempo
//   visible(mesa) → copia sin lo que todavía es secreto
//   propioValido(x) (opcional): dato que cada jugador publica por su cuenta, como un dibujo.
//     El que se conoce antes de empezar llega a crearMesa en `propios`, por asiento
//   masNuevo(a, b) (opcional): si el dato a debe reemplazar a b
//   alEntrar() (opcional) → { privado, propio }: lo que este dispositivo guarda para sí
//     (p.privado) y lo que le agrega a su dato propio al entrar a una sala
//   automatica(mesa, j, privado, propio) (opcional) → acción que este dispositivo envía
//     solo al ver la mesa, o null. Puede anotar en `privado`
//   alHacer(privado, a) (opcional): toma nota de lo que se pidió en este dispositivo
const SalaAnfitrion = (() => {
  const A = typeof Asientos !== 'undefined' ? Asientos : require('./asientos.js');

  return J => {
    const nuevaMesa = (p, anterior) => J.crearMesa({ opciones: p.opciones, jugadores: p.jugadores, modo: p.modo, anterior,
      propios: Array.from({ length: p.jugadores }, (_, j) => (j === yo(p) ? p.propio : p.ajenos[j]) || null) }, Date.now());

    function crear({ modo, nivel = '', jugadores, nombres = [], opciones, propio = null, ...datos }) {
      const p = { modo, nivel, jugadores, nombres, victorias: [], opciones, mesa: null, version: 0, limite: 0,
        acciones: [], contador: 0, propio, ajenos: {}, privado: null };
      if (modo === 'linea') {
        p.sala = { ...A.crear({ jugadores, ...datos }), oido: {} };
        p.nombres = A.nombres(p.sala);
        if (J.alEntrar) {
          const mio = J.alEntrar();
          p.privado = mio.privado;
          p.propio = { ...p.propio, ...mio.propio };
        }
      } else p.mesa = nuevaMesa(p, null);
      return p;
    }

    const manda = p => p.modo !== 'linea' || p.sala.anfitrion;
    const yo = p => p.modo === 'linea' ? A.yo(p.sala) : p.modo === 'maquina' ? 0 : -1;
    const ver = p => p.mesa && (manda(p) ? J.visible(p.mesa) : p.mesa);
    const limite = p => manda(p) ? p.mesa?.limite || 0 : p.limite;

    function publico(p) {
      const s = p.sala;
      return { ...A.publico(s), propio: p.propio, acciones: p.acciones,
        ...(s.anfitrion && { opciones: p.opciones, mesa: ver(p), version: p.version, oido: s.oido,
          quedan: p.mesa?.limite ? Math.max(0, p.mesa.limite - Date.now()) : 0 }) };
    }

    const accionesValidas = l => Array.isArray(l) && l.length <= 50 && l.every(x => x && Number.isInteger(x.n) && x.a && typeof x.a === 'object');

    // Incorpora a quien escribe. Devuelve si pertenece a la sala.
    function presentar(p, m) {
      const s = p.sala;
      if (!m || !accionesValidas(m.acciones)) return false;
      if (m.asientos && (!m.opciones || !J.opcionesValidas(m.opciones) || !m.oido || !Number.isInteger(m.version))) return false;
      if (!A.recibir(s, m)) return false;
      p.jugadores = s.jugadores;
      p.nombres = A.nombres(s);
      if (m.asientos) {
        p.opciones = m.opciones;
        if (m.version > p.version && m.mesa && m.mesa.puntos?.length === p.jugadores) {
          p.mesa = m.mesa;
          p.version = m.version;
          p.limite = m.quedan > 0 ? Date.now() + m.quedan : 0;
        }
        p.acciones = p.acciones.filter(x => !(x.n <= m.oido[s.clave]));
      }
      guardarAjeno(p, m.clave, m.propio);
      return true;
    }
    function guardarAjeno(p, clave, dato) {
      const j = p.sala.asientos.findIndex(a => a.clave === clave);
      if (j < 0 || !dato || !J.propioValido?.(dato) || (p.ajenos[j] && !J.masNuevo(dato, p.ajenos[j]))) return false;
      p.ajenos[j] = dato;
      return true;
    }

    function aplicar(p, j, a) {
      if (!p.mesa || !J.accion(p.mesa, j, a, Date.now())) return;
      p.version++;
    }
    function avanzar(p, ultimos) {
      dirigir(p, ultimos);
      const a = p.privado && J.automatica?.(ver(p), A.yo(p.sala), p.privado, p.propio);
      if (!a) return;
      hacer(p, a);
      p.avisar = true;
    }
    function dirigir(p, ultimos) {
      const s = p.sala;
      if (!s.anfitrion) return;
      if (!p.mesa && A.completa(s)) {
        p.mesa = nuevaMesa(p, null);
        p.version++;
      }
      s.asientos.forEach(({ clave }, j) => {
        for (const { n, a } of ultimos[clave]?.acciones || []) {
          if (n !== (s.oido[clave] || 0) + 1) continue;
          s.oido[clave] = n;
          aplicar(p, j, a);
        }
      });
    }
    // Los invitados solo hablan cuando hacen algo: no necesitan contestar cada mensaje.
    function callar(p) {
      const habla = p.sala.anfitrion || p.avisar;
      p.avisar = false;
      return !habla;
    }

    // Acción de este dispositivo. En multijugador local se indica por quién.
    function hacer(p, a, j = yo(p)) {
      if (p.privado) J.alHacer?.(p.privado, a);
      if (manda(p)) aplicar(p, j, a);
      else p.acciones.push({ n: ++p.contador, a });
    }
    // Avanza el reloj de la mesa. Devuelve si cambió algo.
    function latir(p) {
      if (!manda(p) || !p.mesa || !J.latir(p.mesa, Date.now())) return false;
      p.version++;
      return true;
    }
    function revancha(p) {
      if (!manda(p) || p.mesa?.fase !== 'fin') return;
      p.mesa = nuevaMesa(p, p.mesa);
      p.version++;
    }

    return { crear, manda, yo, ver, limite, publico, presentar, avanzar, callar, hacer, latir, revancha, guardarAjeno };
  };
})();
if (typeof module !== 'undefined') module.exports = SalaAnfitrion;
