// Reglas de Batalla naval y estrategia de la máquina. No toca la página.
//
// Las celdas van de 0 a 99 (fila × 10 + columna). Una flota se guarda como texto:
// tres caracteres por barco, en el orden de LARGOS: fila, columna y dirección (h o v).
const Juego = (() => {
  const N = 10, LARGOS = [5, 4, 3, 3, 2];
  const NOMBRES = ['portaaviones', 'acorazado', 'crucero', 'submarino', 'lancha'];

  const celdasDe = (fila, col, dir, largo) => Array.from({ length: largo }, (_, i) => dir === 'h' ? fila * N + col + i : (fila + i) * N + col);
  const cabe = (fila, col, dir, largo) => dir === 'h' ? col + largo <= N && fila < N : fila + largo <= N && col < N;

  const barcos = flota => LARGOS.map((largo, i) => {
    const fila = Number(flota[i * 3]), col = Number(flota[i * 3 + 1]), dir = flota[i * 3 + 2];
    return { fila, col, dir, largo, celdas: celdasDe(fila, col, dir, largo) };
  });
  const comoTexto = lista => lista.map(b => `${b.fila}${b.col}${b.dir}`).join('');
  function flotaValida(flota) {
    if (typeof flota !== 'string' || !/^(\d\d[hv]){5}$/.test(flota)) return false;
    const lista = barcos(flota), celdas = lista.flatMap(b => b.celdas);
    return lista.every(b => cabe(b.fila, b.col, b.dir, b.largo)) && new Set(celdas).size === celdas.length;
  }

  function flotaAlAzar(azar = Math.random) {
    for (;;) {
      const flota = LARGOS.map(largo => {
        const dir = azar() < 0.5 ? 'h' : 'v', a = Math.floor(azar() * N), b = Math.floor(azar() * (N - largo + 1));
        return dir === 'h' ? `${a}${b}h` : `${b}${a}v`;
      }).join('');
      if (flotaValida(flota)) return flota;
    }
  }

  // ---- Partida ----
  // jugadas[i] = { autor, intento: celda, pistas }, y la pista del rival es
  // { r: 'agua'|'tocado'|'hundido', barco: celdas (solo si se hundió) }.
  const rivalDe = j => 1 - j;
  const propias = (p, autor) => p.jugadas.filter(g => g.autor === autor);
  const completa = g => Boolean(g.pistas[rivalDe(g.autor)]);
  // Lo que un jugador sabe del mar rival, con los disparos ya respondidos.
  const disparos = (p, autor) => propias(p, autor).filter(completa).map(g => ({ celda: g.intento, ...g.pistas[rivalDe(autor)] }));
  const hundidos = (p, autor) => disparos(p, autor).filter(d => d.r === 'hundido').length;

  function responderDisparo(flota, previas, celda) {
    const barco = barcos(flota).find(b => b.celdas.includes(celda));
    if (!barco) return { r: 'agua' };
    return barco.celdas.every(c => c === celda || previas.includes(c)) ? { r: 'hundido', barco: barco.celdas } : { r: 'tocado' };
  }

  const intentoValido = (p, celda) => Number.isInteger(celda) && celda >= 0 && celda < N * N
    && !propias(p, p.turno).some(g => g.intento === celda);

  function avanzarTurno(p) {
    const { autor, pistas } = p.jugadas.at(-1);
    if (hundidos(p, autor) === LARGOS.length) {
      p.fase = 'fin';
      p.ganadores = [autor];
      p.victorias[autor]++;
    } else if (pistas[rivalDe(autor)].r === 'agua') p.turno = rivalDe(autor); // quien acierta sigue
  }
  function registrar(p, celda) {
    const rival = rivalDe(p.turno), previas = propias(p, p.turno).map(g => g.intento), pistas = [null, null];
    if (p.secretos[rival]) pistas[rival] = responderDisparo(p.secretos[rival], previas, celda);
    p.jugadas.push({ autor: p.turno, intento: celda, pistas });
    if (pistas[rival]) avanzarTurno(p);
  }
  function responder(p, rival, { r, barco }) {
    p.jugadas.at(-1).pistas[rival] = r === 'hundido' ? { r, barco } : { r };
    avanzarTurno(p);
  }
  // Una respuesta creíble: si hunde, el barco debe estar formado por aciertos previos.
  function pistaValida(p, g, x) {
    if (x.r === 'agua' || x.r === 'tocado') return true;
    if (x.r !== 'hundido' || !Array.isArray(x.barco)) return false;
    const tocadas = disparos(p, g.autor).filter(d => d.r === 'tocado').map(d => d.celda);
    return LARGOS.includes(x.barco.length) && new Set(x.barco).size === x.barco.length && x.barco.includes(g.intento)
      && x.barco.every(c => c === g.intento || tocadas.includes(c));
  }
  // Repite los disparos contra la flota revelada y compara las respuestas que dio.
  function honesto(p, j, flota) {
    const previas = [];
    return propias(p, rivalDe(j)).every(g => {
      const real = responderDisparo(flota, previas, g.intento);
      previas.push(g.intento);
      return JSON.stringify(real) === JSON.stringify(g.pistas[j]);
    });
  }

  // ---- Máquina: solo recibe sus propios disparos y sus respuestas ----
  function jugarMaquina(lista, nivel, azar = Math.random) {
    const mar = Array(N * N).fill(''), quedan = [...LARGOS];
    for (const d of lista) mar[d.celda] = d.r;
    for (const d of lista) if (d.r === 'hundido') {
      d.barco.forEach(c => { mar[c] = 'hundido'; });
      quedan.splice(quedan.indexOf(d.barco.length), 1);
    }
    const alAzar = l => l[Math.floor(azar() * l.length)];
    const libres = mar.flatMap((x, c) => x ? [] : [c]);
    const tocadas = mar.flatMap((x, c) => x === 'tocado' ? [c] : []);
    const vecinas = c => [c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1, c - N, c + N].filter(v => v >= 0 && v < N * N);
    const cerca = libres.filter(c => vecinas(c).some(v => mar[v] === 'tocado'));

    if (nivel === 'facil') return alAzar(cerca.length && azar() < 0.25 ? cerca : libres);
    if (nivel === 'normal') {
      // Si ya hay dos tocadas seguidas, continúa esa línea.
      const enLinea = cerca.filter(c => vecinas(c).some(v => mar[v] === 'tocado' && tocadas.includes(2 * v - c) && vecinas(v).includes(2 * v - c)));
      return alAzar(enLinea.length ? enLinea : cerca.length ? cerca : libres);
    }
    // Difícil: cuenta en cuántas posiciones posibles de los barcos que quedan cae cada
    // celda, y pesa mucho más las que explican lo ya tocado.
    const peso = Array(N * N).fill(0);
    for (const largo of quedan) for (const dir of ['h', 'v']) for (let f = 0; f < N; f++) for (let c = 0; c < N; c++) {
      if (!cabe(f, c, dir, largo)) continue;
      const celdas = celdasDe(f, c, dir, largo);
      if (celdas.some(x => mar[x] === 'agua' || mar[x] === 'hundido')) continue;
      const valor = 40 ** celdas.filter(x => mar[x] === 'tocado').length;
      for (const x of celdas) if (!mar[x]) peso[x] += valor;
    }
    const maximo = Math.max(...libres.map(c => peso[c]));
    return alAzar(libres.filter(c => peso[c] === maximo));
  }

  return { N, LARGOS, NOMBRES, barcos, comoTexto, cabe, flotaValida, flotaAlAzar, propias, completa, disparos, hundidos,
    responderDisparo, intentoValido, registrar, responder, pistaValida, honesto, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
