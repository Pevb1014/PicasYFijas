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
  function plan(nivel, semilla, dura) {
    const azar = sorteo(semilla), de = (a, b) => a + azar() * (b - a), uno = l => l[Math.floor(azar() * l.length)];
    const p = { graves: 90, agudos: 7000, velocidad: 1, ruido: 0, radio: 0, eco: 0, cortes: [], efectos: [] };
    if (nivel === 'facil') {
      const cual = uno(['pared', 'telefono']);
      p.efectos.push(cual);
      if (cual === 'pared') p.agudos = de(1000, 1500); else Object.assign(p, { graves: de(380, 520), agudos: de(2300, 2900) });
      return p;
    }
    if (nivel === 'normal') {
      // Dos de los tres.
      const sin = uno(['ruido', 'velocidad', 'filtro']);
      if (sin !== 'ruido') { p.ruido = de(0.02, 0.035); p.efectos.push('ruido'); }
      if (sin !== 'velocidad') { p.velocidad = azar() < 0.5 ? de(0.84, 0.9) : de(1.12, 1.2); p.efectos.push('velocidad'); }
      if (sin !== 'filtro') { Object.assign(p, { graves: de(250, 450), agudos: de(1300, 1900) }); p.efectos.push('filtro'); }
      return p;
    }
    Object.assign(p, { graves: de(420, 600), agudos: de(1700, 2300), radio: de(1.5, 3), ruido: de(0.02, 0.035) });
    p.efectos.push('radio', 'cortes');
    const extra = uno(['velocidad', 'eco', 'ninguno']);
    if (extra === 'velocidad') p.velocidad = azar() < 0.5 ? de(0.85, 0.92) : de(1.08, 1.16);
    if (extra === 'eco') p.eco = de(0.2, 0.32);
    if (extra !== 'ninguno') p.efectos.push(extra);
    // Cortes de una o dos sílabas como mucho, separados.
    for (let t = de(0.35, 0.8); t < dura / p.velocidad - 0.25; t += de(0.75, 1.3)) p.cortes.push({ t, d: de(0.07, 0.15) });
    return p;
  }

  // Devuelve { muestras, frecuencia } con la versión distorsionada.
  async function aplicar(voz, frecuencia, nivel, semilla) {
    const p = plan(nivel, semilla, voz.length / frecuencia), azar = sorteo(semilla ^ 0x5bd1e995);
    const dura = voz.length / frecuencia / p.velocidad + (p.eco ? 0.4 : 0.1), total = Math.ceil(dura * SALIDA);
    const c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, total, SALIDA);
    const filtro = (tipo, hz) => { const f = c.createBiquadFilter(); f.type = tipo; f.frequency.value = hz; return f; };
    const nivelar = valor => { const g = c.createGain(); g.gain.value = valor; return g; };
    const cadena = (...nodos) => nodos.reduce((a, b) => (a.connect(b), b));

    const fuente = c.createBufferSource(), datos = c.createBuffer(1, voz.length, frecuencia);
    datos.copyToChannel(voz, 0);
    fuente.buffer = datos;
    fuente.playbackRate.value = p.velocidad;
    // Dos filtros seguidos por lado: uno solo casi no se nota.
    let voces = cadena(fuente, filtro('highpass', p.graves), filtro('highpass', p.graves), filtro('lowpass', p.agudos), filtro('lowpass', p.agudos));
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
    fuente.start();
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
