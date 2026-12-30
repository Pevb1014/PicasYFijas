// Protocolo del modo en línea. No toca la página ni la red.
//
// Cada jugador envía siempre su estado público completo, así que un mensaje
// perdido o repetido no daña la partida. El número secreto no viaja mientras se
// juega: antes de empezar se envía un compromiso (su hash con una sal) y al
// terminar se revela, para comprobar que nadie lo cambió ni dio pistas falsas.
const Sala = (() => {
  const J = typeof Juego !== 'undefined' ? Juego : require('./juego.js');
  const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  const aleatorio = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => LETRAS[x % LETRAS.length]).join('');
  const nuevoCodigo = () => aleatorio(6);
  const limpiarCodigo = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const codigoValido = c => c.length === 6 && [...c].every(l => LETRAS.includes(l));

  async function compromiso(sala, esAnfitrion, secreto, sal) {
    const texto = [sala.codigo, sala.ronda, esAnfitrion ? 'anfitrion' : 'invitado', secreto, sal].join('|');
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  }

  function crear({ codigo, anfitrion, nombre }) {
    const p = { modo: 'linea', nivel: '', nombres: ['Tú', 'Rival'], victorias: [0, 0],
      sala: { codigo, anfitrion, nombre, clave: aleatorio(20), ronda: 0, rival: null, rivalRonda: 0, anterior: null } };
    return nuevaRonda(p);
  }

  function nuevaRonda(p) {
    const s = p.sala;
    s.anterior = p.fase === 'fin' ? revelado(p) : null;
    s.ronda++;
    Object.assign(s, { sal: aleatorio(24), compromiso: '', compromisoRival: '', pendiente: '', porVerificar: null, verificacion: '' });
    // El anfitrión empieza las rondas impares y el invitado las pares.
    p.inicia = s.anfitrion === (s.ronda % 2 === 1) ? 0 : 1;
    return Object.assign(p, { turno: 0, fase: 'secreto', secretos: ['', ''], historiales: [[], []], notas: {}, ganador: null });
  }

  async function elegirSecreto(p, secreto) {
    const c = await compromiso(p.sala, p.sala.anfitrion, secreto, p.sala.sal);
    p.secretos[0] = secreto;
    p.sala.compromiso = c;
    p.fase = 'espera';
  }

  const revelado = p => ({ ronda: p.sala.ronda, secreto: p.secretos[0], sal: p.sala.sal });

  function publico(p) {
    const s = p.sala, intentos = p.historiales[0].map(h => h.intento);
    if (s.pendiente) intentos.push(s.pendiente);
    return { tipo: 'estado', clave: s.clave, nombre: s.nombre, ronda: s.ronda, compromiso: s.compromiso, intentos,
      pistas: p.historiales[1].map(({ fijas, picas }) => ({ fijas, picas })),
      revelado: p.fase === 'fin' ? revelado(p) : s.anterior };
  }

  const pistaValida = r => r && Number.isInteger(r.fijas) && Number.isInteger(r.picas)
    && r.fijas >= 0 && r.picas >= 0 && r.fijas + r.picas <= J.LARGO;
  const mensajeValido = m => m && m.tipo === 'estado' && typeof m.clave === 'string' && m.clave.length === 20
    && Number.isInteger(m.ronda) && typeof m.compromiso === 'string' && Array.isArray(m.intentos) && Array.isArray(m.pistas);

  // Solo el primer rival que entra puede seguir en la sala.
  const esRival = (p, m) => Boolean(mensajeValido(m)) && m.clave !== p.sala.clave && (!p.sala.rival || p.sala.rival === m.clave);

  // Incorpora el estado del rival. Devuelve si algo cambió.
  function recibir(p, m) {
    if (!esRival(p, m)) return false;
    const s = p.sala, antes = JSON.stringify(p);
    s.rival = m.clave;
    p.nombres[1] = String(m.nombre || '').trim().slice(0, 12) || 'Rival';
    s.rivalRonda = m.ronda;
    if (m.ronda === s.ronda) {
      if (!s.compromisoRival && /^[0-9a-f]{64}$/.test(m.compromiso)) s.compromisoRival = m.compromiso;
      if (p.fase === 'espera' && s.compromisoRival) { p.fase = 'juego'; p.turno = p.inicia; }
      while (p.fase === 'juego') {
        const n = p.historiales[p.turno].length;
        if (p.turno === 0) {
          if (!s.pendiente || !pistaValida(m.pistas[n])) break;
          const intento = s.pendiente;
          s.pendiente = '';
          J.registrar(p, intento, { fijas: m.pistas[n].fijas, picas: m.pistas[n].picas });
        } else {
          if (!J.esValido(m.intentos[n])) break;
          J.registrar(p, m.intentos[n], J.calificar(p.secretos[0], m.intentos[n]));
        }
      }
    }
    const r = m.revelado;
    if (p.fase === 'fin' && !s.verificacion && r && r.ronda === s.ronda) {
      s.porVerificar = { secreto: String(r.secreto), sal: String(r.sal) };
    }
    return JSON.stringify(p) !== antes;
  }

  // Al terminar, comprueba el número revelado contra el compromiso y las pistas.
  async function verificar(p) {
    const s = p.sala, r = s.porVerificar;
    if (!r || s.verificacion) return false;
    const hash = await compromiso(s, !s.anfitrion, r.secreto, r.sal);
    const honesto = J.esValido(r.secreto) && hash === s.compromisoRival && p.historiales[0].every(h => {
      const c = J.calificar(r.secreto, h.intento);
      return c.fijas === h.fijas && c.picas === h.picas;
    });
    s.verificacion = honesto ? 'ok' : 'trampa';
    if (J.esValido(r.secreto)) p.secretos[1] = r.secreto;
    return true;
  }

  return { nuevoCodigo, limpiarCodigo, codigoValido, crear, nuevaRonda, elegirSecreto, publico, esRival, recibir, verificar };
})();
if (typeof module !== 'undefined') module.exports = Sala;
