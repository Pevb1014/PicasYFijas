// Conexión directa entre los dos navegadores (WebRTC) mediante PeerJS.
// El servidor público de PeerJS solo presenta a los jugadores; si no hay ruta
// directa, los datos cifrados pueden pasar por sus servidores de retransmisión.
const Conexion = (() => {
  const PREFIJO = 'picas-y-fijas-';
  const LATIDO = 5000, SIN_SENAL = 70000, REINTENTO = 12000;

  // alMensaje(m) devuelve false si quien escribe no pertenece a la sala.
  function abrir({ codigo, anfitrion, estado, alMensaje, alCambiar }) {
    let peer = null, canal = null, situacion = '', ultimo = 0, intento = 0, cerrada = false;

    const cambiar = s => { if (!cerrada && s !== situacion) { situacion = s; alCambiar(s); } };
    const activo = () => Boolean(canal && canal.open);
    const enviar = () => { if (activo()) try { canal.send(estado()); } catch { /* el próximo latido lo repite */ } };

    function perder(c) {
      if (canal !== c) return;
      canal = null;
      intento = 0;
      cambiar('perdido');
    }

    function atender(c) {
      c.on('data', m => {
        if (cerrada) return;
        if (!anfitrion && m && m.tipo === 'llena') { cambiar('llena'); return cerrar(); }
        const nuevo = canal !== c;
        if (alMensaje(m) === false) {
          if (anfitrion) { c.send({ tipo: 'llena' }); setTimeout(() => c.close(), 1000); }
          return;
        }
        ultimo = Date.now();
        if (nuevo) {
          const viejo = canal;
          canal = c;
          if (viejo) viejo.close();
          enviar();
        }
        cambiar('conectado');
      });
      c.on('close', () => perder(c));
      c.on('error', () => perder(c));
    }

    function buscar() {
      if (anfitrion || activo() || !peer || !peer.open || Date.now() - intento < REINTENTO) return;
      intento = Date.now();
      const c = peer.connect(PREFIJO + codigo, { reliable: true, serialization: 'json' });
      if (!c) return;
      c.on('open', () => c.send(estado()));
      atender(c);
    }

    function iniciar() {
      const opciones = window.PICAS_PEER || {};
      const este = peer = anfitrion ? new Peer(PREFIJO + codigo, opciones) : new Peer(opciones);
      este.on('open', () => {
        if (este !== peer) return;
        if (!activo()) cambiar(anfitrion ? 'esperando' : 'buscando');
        buscar();
      });
      este.on('connection', c => { if (anfitrion) atender(c); });
      este.on('error', e => {
        if (este !== peer || activo()) return;
        if (e.type === 'peer-unavailable') { intento = Date.now() - REINTENTO + 3000; cambiar('noexiste'); }
        else if (e.type === 'browser-incompatible') cambiar('incompatible');
        else if (e.type !== 'unavailable-id') cambiar('sinservidor');
      });
    }

    function latir() {
      if (cerrada) return;
      if (canal && Date.now() - ultimo > SIN_SENAL) { const c = canal; perder(c); c.close(); }
      enviar();
      if (!peer || peer.destroyed) iniciar();
      else if (peer.disconnected) peer.reconnect();
      else buscar();
    }

    const alVolver = () => { if (!document.hidden) latir(); };
    const alSalir = () => { if (peer) peer.destroy(); };
    const reloj = setInterval(latir, LATIDO);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('pagehide', alSalir);

    function cerrar() {
      cerrada = true;
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('pagehide', alSalir);
      if (peer) peer.destroy();
    }

    cambiar('conectando');
    iniciar();
    return { enviar, cerrar };
  }

  return { abrir };
})();
