// Comunicación de una sala a través de servidores MQTT públicos.
//
// Todos los jugadores publican y escuchan en los mismos servidores, así que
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
  // otros() son las claves de los demás jugadores que ya se conocen.
  // alMensaje(m) recibe el estado de otro jugador. alLatir() avisa que pudo cambiar la conexión.
  // alSuelto(m) recibe lo que otro envió con enviarSuelto: datos pequeños y frecuentes que se pueden perder.
  // alDirecto(m), opcional, recibe lo que otro envió con enviarA: a los demás dispositivos no les llega.
  function abrir({ juego, codigo, estado, otros, alMensaje, alLatir, alSuelto = () => {}, alDirecto = null }) {
    const inicio = Date.now(), vistos = {};
    let clientes = [], secreto = null, cerrada = false;

    const conexion = {
      hayServidor: () => clientes.some(c => c.connected),
      esperaLarga: () => Date.now() - inicio > ESPERA,
      ausentes: () => otros().filter(c => !(Date.now() - vistos[c] < SIN_SENAL)),
      enviar: () => publicar(!otros().length || conexion.ausentes().length > 0),
      enviarSuelto: m => transmitir({ suelto: { ...m, clave: estado().clave } }),
      enviarA: (clave, m) => transmitir({ directo: { ...m, clave: estado().clave } }, `${secreto?.tema}/${clave}`),
      cerrar,
    };

    // `responde` pide que los demás contesten enseguida. Una respuesta nunca lo pide,
    // para que dos jugadores no se contesten sin parar.
    const publicar = responde => transmitir({ responde, estado: estado() });
    async function transmitir(objeto, tema) {
      if (!secreto || cerrada) return;
      const datos = await cifrar(secreto.clave, objeto);
      if (!cerrada) for (const c of clientes) if (c.connected) c.publish(tema || secreto.tema, datos);
    }

    async function recibir(bytes) {
      let m;
      try { m = await descifrar(secreto.clave, bytes); } catch { return; }
      if (cerrada) return;
      if (m?.directo) return alDirecto?.(m.directo);
      if (m?.suelto && m.suelto.clave !== estado().clave) return alSuelto(m.suelto);
      if (!m?.estado || m.estado.clave === estado().clave) return;
      vistos[m.estado.clave] = Date.now();
      alMensaje(m.estado);
      if (cerrada) return;
      alLatir();
      if (m.responde) publicar(false);
    }

    async function iniciar() {
      try {
        const [{ canal, clave }] = await Promise.all([derivar(juego, codigo), cargarLibreria()]);
        if (cerrada) return;
        secreto = { clave, tema: `juegos-de-cuaderno/2/${canal}` };
        clientes = (window.SERVIDORES_SALA || SERVIDORES).map(url => {
          const c = mqtt.connect(url, { reconnectPeriod: 4000, connectTimeout: 10000, keepalive: 30 });
          c.on('connect', () => c.subscribe(alDirecto ? [secreto.tema, `${secreto.tema}/${estado().clave}`] : secreto.tema, () => { alLatir(); conexion.enviar(); }));
          c.on('message', (_, bytes) => recibir(bytes));
          c.on('close', () => { if (!cerrada) alLatir(); });
          c.on('error', () => {}); // reintenta solo; hayServidor() dice si alguno funciona
          return c;
        });
      } catch { if (!cerrada) setTimeout(iniciar, 4000); }
    }

    const latir = () => { alLatir(); conexion.enviar(); };
    const alVolver = () => { if (!document.hidden) latir(); };
    const reloj = setInterval(latir, LATIDO);
    document.addEventListener('visibilitychange', alVolver);

    function cerrar() {
      cerrada = true;
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      for (const c of clientes) c.end(true);
    }

    iniciar();
    return conexion;
  }

  return { abrir };
})();
