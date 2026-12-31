// Voz comprimida que suena igual en todos los navegadores: ADPCM de 4 bits (IMA), un
// canal a 16.000 muestras por segundo. Son 8 KB por segundo de grabación.
//
// Cada navegador graba en un formato distinto (Opus, AAC…) y no todos abren los de los
// demás; por eso la grabación se convierte antes de enviarla.
const Codec = (() => {
  const FRECUENCIA = 16000;
  const PASOS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307,
    337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484,
    7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
  const AJUSTE = [-1, -1, -1, -1, 2, 4, 6, 8];
  const entre = (x, a, b) => Math.max(a, Math.min(b, x));

  // Quien comprime y quien descomprime avanzan con el mismo estado.
  function aplicar(e, codigo) {
    const paso = PASOS[e.i];
    let d = paso >> 3;
    if (codigo & 4) d += paso;
    if (codigo & 2) d += paso >> 1;
    if (codigo & 1) d += paso >> 2;
    e.valor = entre(e.valor + (codigo & 8 ? -d : d), -32768, 32767);
    e.i = entre(e.i + AJUSTE[codigo & 7], 0, 88);
  }
  function comprimir(muestras) {
    const datos = new Uint8Array(Math.ceil(muestras.length / 2)), e = { valor: 0, i: 0 };
    muestras.forEach((x, n) => {
      const d = Math.round(entre(x, -1, 1) * 32767) - e.valor;
      const codigo = Math.min(7, Math.floor(Math.abs(d) * 4 / PASOS[e.i])) | (d < 0 ? 8 : 0);
      aplicar(e, codigo);
      datos[n >> 1] |= n & 1 ? codigo << 4 : codigo;
    });
    return datos;
  }
  function descomprimir(datos) {
    const muestras = new Float32Array(datos.length * 2), e = { valor: 0, i: 0 };
    for (let n = 0; n < muestras.length; n++) {
      aplicar(e, n & 1 ? datos[n >> 1] >> 4 : datos[n >> 1] & 15);
      muestras[n] = e.valor / 32768;
    }
    return muestras;
  }

  function aTexto(datos) {
    let t = '';
    for (let i = 0; i < datos.length; i += 8192) t += String.fromCharCode(...datos.subarray(i, i + 8192));
    return btoa(t);
  }
  const deTexto = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

  // Deja lista una grabación: quita los silencios de los lados, empareja el volumen y la
  // corta en `tope` segundos. Devuelve null si no se oye nada.
  function preparar(muestras, frecuencia, tope) {
    const n = Math.floor(muestras.length * FRECUENCIA / frecuencia), razon = frecuencia / FRECUENCIA, voz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * razon), b = Math.max(a + 1, Math.floor((i + 1) * razon));
      let s = 0;
      for (let k = a; k < b; k++) s += muestras[k] || 0;
      voz[i] = s / (b - a);
    }
    const TRAMO = 320, fuerza = [];
    for (let i = 0; i < n; i += TRAMO) {
      let s = 0;
      for (let k = i; k < Math.min(n, i + TRAMO); k++) s += voz[k] ** 2;
      fuerza.push(Math.sqrt(s / TRAMO));
    }
    const mayor = Math.max(0, ...fuerza);
    if (mayor < 0.004) return null;
    const suena = x => x > mayor * 0.06, MARGEN = 8;
    const desde = Math.max(0, fuerza.findIndex(suena) - MARGEN) * TRAMO, hasta = Math.min(n, (fuerza.findLastIndex(suena) + 1 + MARGEN) * TRAMO, desde + tope * FRECUENCIA);
    const corte = voz.slice(desde, hasta), pico = corte.reduce((m, x) => Math.max(m, Math.abs(x)), 0), ganancia = Math.min(25, 0.85 / pico);
    // Entra y sale en 10 ms, para que no se oiga un golpe.
    return corte.map((x, i) => x * ganancia * Math.min(1, i / 160, (corte.length - 1 - i) / 160));
  }

  return { FRECUENCIA, comprimir, descomprimir, aTexto, deTexto, preparar };
})();
if (typeof module !== 'undefined') module.exports = Codec;
