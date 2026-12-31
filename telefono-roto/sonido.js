// Micrófono y parlante. Los errores salen con un mensaje listo para mostrar.
const Sonido = (() => {
  let contexto = null, sonando = null, grabacion = null;

  // Los navegadores solo dejan sonar después de un toque: se llama desde un botón.
  async function despertar() {
    contexto ||= new (window.AudioContext || window.webkitAudioContext)();
    if (contexto.state !== 'running') await Promise.race([contexto.resume(), new Promise(r => setTimeout(r, 1500))]);
    if (contexto.state !== 'running') throw new Error('No pude activar el sonido. Toca otra vez.');
    return contexto;
  }

  // Suena una vez, sin controles. Promete si llegó hasta el final.
  async function tocar({ muestras, frecuencia }) {
    const c = await despertar();
    callar();
    return new Promise(listo => {
      const fuente = c.createBufferSource(), datos = c.createBuffer(1, muestras.length, frecuencia);
      datos.copyToChannel(muestras, 0);
      fuente.buffer = datos;
      fuente.connect(c.destination);
      // Si el teléfono suspende el sonido, `onended` puede no llegar.
      const tope = setTimeout(() => acabar(true), muestras.length / frecuencia * 1000 + 1500);
      const acabar = completo => {
        if (sonando !== acabar) return;
        sonando = null;
        clearTimeout(tope);
        fuente.onended = null;
        try { fuente.stop(); } catch { /* ya había terminado */ }
        listo(completo);
      };
      sonando = acabar;
      fuente.onended = () => acabar(true);
      fuente.start();
    });
  }
  function callar() { if (sonando) sonando(false); }

  const MOTIVOS = {
    NotAllowedError: 'No hay permiso para usar el micrófono. Actívalo en los ajustes del navegador para esta página y toca otra vez.',
    NotFoundError: 'No encontré ningún micrófono en este dispositivo.',
    NotReadableError: 'Otra aplicación está usando el micrófono. Ciérrala y toca otra vez.',
  };

  // Graba hasta `tope` segundos. alEmpezar() avisa que ya está oyendo y alNivel(0 a 1), qué tan fuerte.
  // Promete las muestras listas para comprimir, o null si se canceló.
  async function grabar({ tope, alEmpezar, alNivel }) {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Este navegador no permite grabar. Prueba con Chrome, Safari o Firefox actualizado, desde una dirección https.');
    callar();
    const c = await despertar(), esta = grabacion = { cancelada: false, parar: () => { esta.cancelada = true; } };
    let entrada;
    try {
      entrada = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { throw new Error(MOTIVOS[e.name] || 'No pude abrir el micrófono. Toca otra vez.'); }
    const soltar = () => entrada.getTracks().forEach(t => t.stop());
    if (esta.cancelada) { soltar(); return null; }

    const trozos = [], grabadora = new MediaRecorder(entrada), oido = c.createAnalyser(), micro = c.createMediaStreamSource(entrada), onda = new Uint8Array(512);
    oido.fftSize = 512;
    micro.connect(oido);
    const parar = () => { if (grabadora.state !== 'inactive') grabadora.stop(); };
    esta.parar = parar;
    const medir = setInterval(() => {
      oido.getByteTimeDomainData(onda);
      alNivel(Math.min(1, Math.max(...onda.map(x => Math.abs(x - 128))) / 80));
    }, 60);
    const limite = setTimeout(parar, tope * 1000);
    try {
      await new Promise((listo, falla) => {
        grabadora.ondataavailable = e => { if (e.data.size) trozos.push(e.data); };
        grabadora.onstop = listo;
        grabadora.onerror = () => falla(new Error('Se interrumpió la grabación. Toca otra vez.'));
        entrada.getAudioTracks()[0].onended = parar; // desconectaron el micrófono
        grabadora.start();
        alEmpezar();
      });
    } finally {
      clearInterval(medir);
      clearTimeout(limite);
      micro.disconnect();
      soltar(); // apaga el aviso de "micrófono en uso"
      if (grabacion === esta) grabacion = null;
    }
    if (esta.cancelada) return null;
    let audio;
    try {
      const bytes = await new Blob(trozos, { type: grabadora.mimeType }).arrayBuffer();
      audio = await contexto.decodeAudioData(bytes);
    } catch { throw new Error('No pude leer la grabación. Graba otra vez.'); }
    const voz = Codec.preparar(audio.getChannelData(0), audio.sampleRate, tope);
    if (!voz || voz.length < Codec.FRECUENCIA * 0.4) throw new Error('No se oyó nada. Acércate al micrófono y graba otra vez.');
    return voz;
  }
  const dejarDeGrabar = () => grabacion?.parar();
  function cancelar() {
    callar();
    if (!grabacion) return;
    const g = grabacion;
    g.cancelada = true;
    g.parar();
  }

  return { despertar, tocar, callar, grabar, dejarDeGrabar, cancelar };
})();
