// Efectos de la llamada, con Web Audio y sin IA. No cambian palabras: solo ensucian el
// sonido para que cueste entenderlas.
//
// plan() sortea los efectos a partir de una semilla, así que con la misma semilla
// cualquier dispositivo obtiene la misma versión. aplicar() los convierte en sonido.
const Distorsion = (() => {
  const SALIDA = 44100, PICO = 0.8;

  // Números al azar repetibles (mulberry32).
  function sorteo(semilla) {
    let a = semilla >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // dura: segundos de la grabación original.
  //   trozo      la voz se parte en pedazos de estos segundos y cada uno suena al revés. Cuanto
  //              más largos, menos se reconocen las sílabas; el ritmo y la entonación quedan.
  //   murmullo   volumen de otras "personas" hablando encima, frente a la voz
  function plan(nivel, semilla, dura) {
    const azar = sorteo(semilla), de = (a, b) => a + azar() * (b - a), uno = l => l[Math.floor(azar() * l.length)];
    const p = { graves: 90, agudos: 7000, velocidad: 1, trozo: 0, murmullo: 0, ruido: 0, radio: 0, eco: 0, cortes: [], efectos: [] };
    const cortar = (cada, largo) => {
      for (let t = de(0.3, 0.6); t < dura / p.velocidad - 0.25; t += de(...cada)) p.cortes.push({ t, d: de(...largo) });
      p.efectos.push('cortes');
    };
    if (nivel === 'facil') {
      const cual = uno(['pared', 'telefono']);
      p.efectos.push(cual, 'trozos', 'murmullo');
      if (cual === 'pared') p.agudos = de(800, 1100); else Object.assign(p, { graves: de(450, 600), agudos: de(1700, 2200) });
      Object.assign(p, { trozo: de(0.03, 0.04), murmullo: de(0.2, 0.3) });
      return p;
    }
    if (nivel === 'normal') {
      Object.assign(p, { trozo: de(0.042, 0.054), murmullo: de(0.3, 0.42), graves: de(250, 400), agudos: de(1300, 1800) });
      p.efectos.push('filtro', 'trozos', 'murmullo');
      const extra = uno(['velocidad', 'cortes', 'eco']);
      if (extra === 'velocidad') { p.velocidad = azar() < 0.5 ? de(0.74, 0.82) : de(1.22, 1.35); p.efectos.push(extra); }
      if (extra === 'eco') { p.eco = de(0.2, 0.3); p.efectos.push(extra); }
      if (extra === 'cortes') cortar([0.8, 1.3], [0.12, 0.2]);
      return p;
    }
    Object.assign(p, { trozo: de(0.05, 0.062), murmullo: de(0.32, 0.42), graves: de(400, 550), agudos: de(1400, 1900), radio: de(2, 4), ruido: de(0.02, 0.035) });
    p.efectos.push('radio', 'trozos', 'murmullo');
    const extra = uno(['velocidad', 'eco']);
    if (extra === 'velocidad') p.velocidad = azar() < 0.5 ? de(0.72, 0.8) : de(1.25, 1.4); else p.eco = de(0.22, 0.32);
    p.efectos.push(extra);
    cortar([0.65, 1.05], [0.1, 0.19]);
    return p;
  }

  // Cada pedazo al revés, con las puntas suavizadas para que no suenen chasquidos.
  function alReves(voz, largo) {
    const r = new Float32Array(voz.length), borde = Math.min(48, largo >> 2);
    for (let a = 0; a < voz.length; a += largo) {
      const n = Math.min(largo, voz.length - a);
      for (let i = 0; i < n; i++) r[a + i] = voz[a + n - 1 - i] * Math.min(1, (i + 1) / borde, (n - i) / borde);
    }
    return r;
  }
  // Tres copias de la misma voz, enteras al revés y corridas: suenan a gente hablando.
  function gentio(voz, azar) {
    const n = voz.length, r = new Float32Array(n);
    for (const paso of [0.83, 1, 1.19]) {
      const desde = azar() * n;
      for (let i = 0; i < n; i++) r[i] += voz[n - 1 - Math.floor(desde + i * paso) % n];
    }
    const fuerza = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / n), iguala = fuerza(voz) / (fuerza(r) || 1);
    return r.map(v => v * iguala);
  }

  // Devuelve { muestras, frecuencia } con la versión distorsionada.
  async function aplicar(voz, frecuencia, nivel, semilla) {
    const p = plan(nivel, semilla, voz.length / frecuencia), azar = sorteo(semilla ^ 0x5bd1e995);
    const dura = voz.length / frecuencia / p.velocidad + (p.eco ? 0.4 : 0.1), total = Math.ceil(dura * SALIDA);
    const c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, total, SALIDA);
    const filtro = (tipo, hz) => { const f = c.createBiquadFilter(); f.type = tipo; f.frequency.value = hz; return f; };
    const nivelar = valor => { const g = c.createGain(); g.gain.value = valor; return g; };
    const cadena = (...nodos) => nodos.reduce((a, b) => (a.connect(b), b));

    const sonar = muestras => {
      const fuente = c.createBufferSource(), datos = c.createBuffer(1, muestras.length, frecuencia);
      datos.copyToChannel(muestras, 0);
      fuente.buffer = datos;
      fuente.playbackRate.value = p.velocidad;
      fuente.start();
      // Dos filtros seguidos por lado: uno solo casi no se nota.
      return cadena(fuente, filtro('highpass', p.graves), filtro('highpass', p.graves), filtro('lowpass', p.agudos), filtro('lowpass', p.agudos));
    };
    let voces = sonar(alReves(voz, Math.round(p.trozo * frecuencia)));
    if (p.radio) {
      const forma = c.createWaveShaper();
      forma.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * p.radio) / Math.tanh(p.radio));
      voces = cadena(voces, nivelar(1.6), forma, nivelar(0.6), filtro('lowpass', 3000));
    }
    const salida = nivelar(1), llave = c.createGain();
    // La voz se apaga en los cortes con rampas de 8 ms, sin chasquidos.
    llave.gain.setValueAtTime(1, 0);
    for (const { t, d } of p.cortes) {
      llave.gain.setValueAtTime(1, t);
      llave.gain.linearRampToValueAtTime(0.02, t + 0.008);
      llave.gain.setValueAtTime(0.02, t + d);
      llave.gain.linearRampToValueAtTime(1, t + d + 0.008);
    }
    cadena(voces, llave, salida);
    cadena(sonar(gentio(voz, azar)), nivelar(p.murmullo), salida); // sigue sonando en los cortes
    if (p.eco) {
      const demora = c.createDelay(1);
      demora.delayTime.value = p.eco * 0.7;
      cadena(llave, demora, nivelar(0.4), salida);
    }
    if (p.ruido) {
      const soplo = c.createBuffer(1, total, SALIDA), x = soplo.getChannelData(0), vaiven = de => 0.65 + 0.35 * Math.sin(de);
      const ritmo = 1 + azar() * 2, inicio = azar() * 6;
      for (let i = 0; i < total; i++) x[i] = (azar() * 2 - 1) * vaiven(inicio + ritmo * i / SALIDA) * Math.min(1, i / 2000, (total - i) / 2000);
      const viento = c.createBufferSource();
      viento.buffer = soplo;
      // La mayor parte del soplo queda fuera de esta banda; por eso se refuerza.
      cadena(viento, filtro('bandpass', 900), nivelar(p.ruido * 9), salida);
      viento.start();
    }
    const freno = c.createDynamicsCompressor();
    freno.threshold.value = -16;
    freno.ratio.value = 5;
    cadena(salida, freno, c.destination);
    const muestras = (await c.startRendering()).getChannelData(0);
    let pico = 0;
    for (const x of muestras) pico = Math.max(pico, Math.abs(x));
    // Todas quedan con el mismo pico, así ninguna sorprende con el volumen.
    if (pico) for (let i = 0; i < total; i++) muestras[i] *= PICO / pico;
    return { muestras, frecuencia: SALIDA };
  }

  return { plan, aplicar, PICO };
})();
if (typeof module !== 'undefined') module.exports = Distorsion;
