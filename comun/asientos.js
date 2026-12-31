// Quién está en una sala en línea. No toca la página ni la red.
//
// El anfitrión ocupa el asiento 0, reparte los demás por orden de llegada y
// publica la lista; los invitados la copian. `clave` identifica a cada jugador.
// También sortea quién empieza; en cada revancha empieza el siguiente.
const Asientos = (() => {
  const { aleatorio } = typeof Codigos !== 'undefined' ? Codigos : require('./codigos.js');
  const MAXIMO = 8;

  // Un asiento al azar.
  const sortear = n => Math.floor(Math.random() * n);

  function crear({ codigo, anfitrion, nombre, jugadores }) {
    const clave = aleatorio(20);
    return { codigo, anfitrion, nombre, clave, jugadores, asientos: anfitrion ? [{ clave, nombre }] : [],
      llena: false, ronda: 1, rondas: {}, empieza: anfitrion ? api.sortear(jugadores) : 0 };
  }

  const yo = s => s.asientos.findIndex(a => a.clave === s.clave);
  const inicia = s => ((s.empieza || 0) + s.ronda - 1) % s.jugadores;
  const completa = s => s.asientos.length === s.jugadores && yo(s) >= 0;
  const nombres = s => s.asientos.map((a, i) => a.nombre || `Jugador ${i + 1}`);
  // Quienes ya pidieron la revancha mientras aquí sigue la ronda anterior.
  const adelantados = s => nombres(s).filter((_, i) => s.rondas[s.asientos[i].clave] > s.ronda);

  const publico = s => ({ tipo: 'estado', clave: s.clave, nombre: s.nombre, ronda: s.ronda,
    ...(s.anfitrion && { asientos: s.asientos, jugadores: s.jugadores, empieza: s.empieza || 0 }) });

  const claveValida = c => typeof c === 'string' && /^[A-Z0-9]{20}$/.test(c);
  const limpiarNombre = n => String(n ?? '').trim().slice(0, 12);
  const valido = m => Boolean(m) && m.tipo === 'estado' && claveValida(m.clave) && Number.isInteger(m.ronda);

  // Incorpora a quien escribe. Devuelve si pertenece a la sala.
  function recibir(s, m) {
    if (!valido(m) || m.clave === s.clave) return false;
    if (s.anfitrion) {
      if (!s.asientos.some(a => a.clave === m.clave)) {
        if (s.asientos.length >= s.jugadores) return false;
        s.asientos.push({ clave: m.clave, nombre: limpiarNombre(m.nombre) });
      }
    } else if (Array.isArray(m.asientos)) {
      const lista = m.asientos;
      if (s.asientos.length && s.asientos[0].clave !== m.clave) return false; // otro anfitrión
      if (!Number.isInteger(m.jugadores) || m.jugadores < 2 || m.jugadores > MAXIMO || lista.length > m.jugadores
        || !lista.every(a => a && claveValida(a.clave)) || new Set(lista.map(a => a.clave)).size !== lista.length
        || lista[0]?.clave !== m.clave) return false;
      if (!lista.some(a => a.clave === s.clave)) {
        s.llena = lista.length === m.jugadores;
        return false;
      }
      s.llena = false;
      s.jugadores = m.jugadores;
      s.empieza = Number.isInteger(m.empieza) && m.empieza >= 0 && m.empieza < m.jugadores ? m.empieza : 0;
      s.asientos = lista.map(a => ({ clave: a.clave, nombre: limpiarNombre(a.nombre) }));
    } else if (!s.asientos.some(a => a.clave === m.clave)) return false;
    s.rondas[m.clave] = m.ronda;
    return true;
  }

  const api = { sortear, crear, yo, inicia, completa, nombres, adelantados, publico, recibir };
  return api;
})();
if (typeof module !== 'undefined') module.exports = Asientos;
