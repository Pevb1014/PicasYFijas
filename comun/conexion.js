// Comunicación de una sala a través de servidores MQTT públicos.
//
// Los dos navegadores publican y escuchan en los mismos servidores, así que
// funciona aunque sus redes no puedan conectarse entre sí. Se usan todos los
// servidores a la vez: como cada mensaje lleva el estado completo, recibirlo
// repetido no importa y basta con que uno funcione.
// Del código de sala salen el nombre del canal y la clave de cifrado, de modo
// que los servidores solo ven datos cifrados.
const Conexion = (() => {
  const SERVIDORES = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const LATIDO = 5000, SIN_SENAL = 20000, ESPERA = 10000;
  const LIBRERIA = new URL('libs/mqtt-5.18.1.min.js', document.currentScript.src).href;

  let carga = null;
  function cargarLibreria() {
    return carga ||= new Promise((listo, falla) => {
      const s = document.createElement('script');
      s.src = LIBRERIA;
      s.onload = listo;
      s.onerror = () => { carga = null; s.remove(); falla(new Error('No se pudo cargar MQTT')); };
      document.head.append(s);
    });
  }

  async function derivar(juego, codigo) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(codigo), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(`juegos-de-cuaderno/${juego}`), iterations: 100000 }, base, 384));
    return {
      canal: Array.from(bits.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''),
      clave: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']),
    };
  }
  async function cifrar(clave, objeto) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const datos = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, new TextEncoder().encode(JSON.stringify(objeto))));
    const todo = new Uint8Array(12 + datos.length);
    todo.set(iv); todo.set(datos, 12);
    return todo;
  }
  async function descifrar(clave, bytes) {
    const b = new Uint8Array(bytes);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, clave, b.slice(12))));
  }

  // estado() es lo que se envía, y su `clave` identifica a este jugador.
  // rival() es la clave del rival, si ya se conoce.
  // alMensaje(m) devuelve false si quien escribe no pertenece a la sala.
  function abrir({ juego, codigo, anfitrion, estado, rival, alMensaje, alCambiar }) {
    const inicio = Date.now();
    let clientes = [], secreto = null, situacion = '', ultimo = 0, cerrada = false;

    const hayServidor = () => clientes.some(c => c.connected);
    const conectado = () => Date.now() - ultimo < SIN_SENAL;

    function revisar() {
      if (cerrada) return;
      const espera = Date.now() - inicio > ESPERA;
      const s = !hayServidor() ? (espera ? 'sinservidor' : 'conectando')
        : conectado() ? 'conectado'
        : ultimo || rival() ? 'perdido'
        : anfitrion ? 'esperando' : espera ? 'noexiste' : 'buscando';
      if (s !== situacion) { situacion = s; alCambiar(s); }
    }

    async function publicar(mensaje) {
      if (!secreto || cerrada) return;
      const datos = await cifrar(secreto.clave, mensaje);
      const tema = `juegos-de-cuaderno/${secreto.canal}/${anfitrion ? 'invitado' : 'anfitrion'}`;
      if (!cerrada) for (const c of clientes) if (c.connected) c.publish(tema, datos);
    }
    // El anfitrión no envía nada hasta saber a quién. `responde` pide respuesta inmediata.
    function enviar() {
      if (anfitrion && !rival()) return;
      publicar({ para: rival(), responde: !conectado(), estado: estado() });
    }

    async function recibir(bytes) {
      let m;
      try { m = await descifrar(secreto.clave, bytes); } catch { return; }
      if (cerrada || !m) return;
      // Todos los que intentan entrar escuchan el mismo canal: cada uno atiende lo suyo.
      if (!anfitrion && m.para !== estado().clave) return;
      if (m.llena) { situacion = 'llena'; alCambiar('llena'); return cerrar(); }
      if (alMensaje(m.estado) === false) {
        if (anfitrion && typeof m.estado?.clave === 'string') publicar({ para: m.estado.clave, llena: true });
        return;
      }
      ultimo = Date.now();
      revisar();
      if (m.responde) enviar();
    }

    async function iniciar() {
      try {
        const [d] = await Promise.all([derivar(juego, codigo), cargarLibreria()]);
        if (cerrada) return;
        secreto = d;
        clientes = (window.SERVIDORES_SALA || SERVIDORES).map(url => {
          const c = mqtt.connect(url, { reconnectPeriod: 4000, connectTimeout: 10000, keepalive: 30 });
          c.on('connect', () => {
            c.subscribe(`juegos-de-cuaderno/${d.canal}/${anfitrion ? 'anfitrion' : 'invitado'}`, () => { revisar(); enviar(); });
          });
          c.on('message', (_, bytes) => recibir(bytes));
          c.on('close', revisar);
          c.on('error', () => {}); // reintenta solo; revisar() informa si ninguno funciona
          return c;
        });
      } catch { if (!cerrada) setTimeout(iniciar, 4000); }
    }

    const latir = () => { revisar(); enviar(); };
    const alVolver = () => { if (!document.hidden) latir(); };
    const reloj = setInterval(latir, LATIDO);
    document.addEventListener('visibilitychange', alVolver);

    function cerrar() {
      cerrada = true;
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      for (const c of clientes) c.end(true);
    }

    revisar();
    iniciar();
    return { enviar, cerrar };
  }

  return { abrir };
})();
