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
  // Cada disparo cae en la misma celda del mar de todos los rivales a flote.
  // jugadas[i] = { autor, intento: celda, contra: rivales a los que les cayó, pistas }, y
  // pistas[j] es { r: 'agua'|'tocado'|'hundido', barco: celdas (solo si se hundió) }.
  // Un rival no recibe dos veces la misma celda, la haya disparado quien sea.
  const propias = (p, autor) => p.jugadas.filter(g => g.autor === autor);
  const completa = g => g.contra.every(j => g.pistas[j]);
  // Lo que se sabe del mar del jugador j, con los disparos ya respondidos.
  const recibidos = (p, j) => p.jugadas.filter(g => g.contra.includes(j) && g.pistas[j]).map(g => ({ celda: g.intento, ...g.pistas[j] }));
  const hundidos = (p, j) => recibidos(p, j).filter(d => d.r === 'hundido').length;
  const aFlote = (p, j) => hundidos(p, j) < LARGOS.length;
  const rivales = (p, autor) => p.secretos.flatMap((_, j) => j !== autor && aFlote(p, j) ? [j] : []);

  function responderDisparo(flota, previas, celda) {
    const barco = barcos(flota).find(b => b.celdas.includes(celda));
    if (!barco) return { r: 'agua' };
    return barco.celdas.every(c => c === celda || previas.includes(c)) ? { r: 'hundido', barco: barco.celdas } : { r: 'tocado' };
  }

  // Rivales a los que les caería un disparo en esa celda.
  const alcanza = (p, autor, celda) => rivales(p, autor).filter(j => !p.jugadas.some(g => g.intento === celda && g.contra.includes(j)));
  const intentoValido = (p, celda) => Number.isInteger(celda) && celda >= 0 && celda < N * N && alcanza(p, p.turno, celda).length > 0;

  function avanzarTurno(p) {
    const g = p.jugadas.at(-1), n = p.secretos.length;
    if (!rivales(p, g.autor).length) {
      p.fase = 'fin';
      p.ganadores = [g.autor];
      p.victorias[g.autor]++;
      return;
    }
    // Entre dos, quien acierta sigue. Entre tres se acierta mucho más, porque cada tiro
    // cae en dos mares, y quien empieza tendría ventaja: ahí es un disparo por turno.
    if (n === 2 && g.contra.some(j => g.pistas[j].r !== 'agua')) return;
    do p.turno = (p.turno + 1) % n; while (!aFlote(p, p.turno));
  }
  function registrar(p, celda) {
    const contra = alcanza(p, p.turno, celda), pistas = p.secretos.map(() => null);
    for (const j of contra) if (p.secretos[j]) pistas[j] = responderDisparo(p.secretos[j], recibidos(p, j).map(d => d.celda), celda);
    const g = { autor: p.turno, intento: celda, contra, pistas };
    p.jugadas.push(g);
    if (completa(g)) avanzarTurno(p);
  }
  function responder(p, rival, { r, barco }) {
    const g = p.jugadas.at(-1);
    g.pistas[rival] = r === 'hundido' ? { r, barco } : { r };
    if (completa(g)) avanzarTurno(p);
  }
  // Una respuesta creíble: si hunde, el barco debe estar formado por aciertos previos.
  function pistaValida(p, g, x, j) {
    if (!g.contra.includes(j)) return false;
    if (x.r === 'agua' || x.r === 'tocado') return true;
    if (x.r !== 'hundido' || !Array.isArray(x.barco)) return false;
    const tocadas = recibidos(p, j).filter(d => d.r === 'tocado').map(d => d.celda);
    return LARGOS.includes(x.barco.length) && new Set(x.barco).size === x.barco.length && x.barco.includes(g.intento)
      && x.barco.every(c => c === g.intento || tocadas.includes(c));
  }
  // Repite los disparos contra la flota revelada y compara las respuestas que dio.
  function honesto(p, j, flota) {
    const previas = [];
    return p.jugadas.filter(g => g.contra.includes(j)).every(g => {
      const real = responderDisparo(flota, previas, g.intento);
      previas.push(g.intento);
      return JSON.stringify(real) === JSON.stringify(g.pistas[j]);
    });
  }

  // ---- Máquina: solo recibe lo que se sabe del mar de cada rival a flote ----
  const maresDe = (p, autor) => rivales(p, autor).map(j => recibidos(p, j));
  function analizar(lista) {
    const mar = Array(N * N).fill(''), quedan = [...LARGOS];
    for (const d of lista) mar[d.celda] = d.r;
    for (const d of lista) if (d.r === 'hundido') {
      d.barco.forEach(c => { mar[c] = 'hundido'; });
      quedan.splice(quedan.indexOf(d.barco.length), 1);
    }
    const vecinas = c => [c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1, c - N, c + N].filter(v => v >= 0 && v < N * N);
    const libres = mar.flatMap((x, c) => x ? [] : [c]);
    const cerca = libres.filter(c => vecinas(c).some(v => mar[v] === 'tocado'));
    // Si ya hay dos tocadas seguidas, continúan esa línea.
    const enLinea = cerca.filter(c => vecinas(c).some(v => mar[v] === 'tocado' && mar[2 * v - c] === 'tocado' && vecinas(v).includes(2 * v - c)));
    return { mar, quedan, libres, cerca, enLinea };
  }
  function jugarMaquina(mares, nivel, azar = Math.random) {
    const vistos = mares.map(analizar), juntar = que => vistos.flatMap(v => v[que]); // una celda útil en dos mares pesa doble
    const alAzar = l => l[Math.floor(azar() * l.length)];
    const libres = juntar('libres'), cerca = juntar('cerca'), enLinea = juntar('enLinea');

    if (nivel === 'facil') return alAzar(cerca.length && azar() < 0.25 ? cerca : libres);
    if (nivel === 'normal') return alAzar(enLinea.length ? enLinea : cerca.length ? cerca : libres);
    // Difícil: cuenta en cuántas posiciones posibles de los barcos que quedan cae cada
    // celda, y pesa mucho más las que explican lo ya tocado.
    const peso = Array(N * N).fill(0);
    for (const { mar, quedan } of vistos) for (const largo of quedan) for (const dir of ['h', 'v']) for (let f = 0; f < N; f++) for (let c = 0; c < N; c++) {
      if (!cabe(f, c, dir, largo)) continue;
      const celdas = celdasDe(f, c, dir, largo);
      if (celdas.some(x => mar[x] === 'agua' || mar[x] === 'hundido')) continue;
      const valor = 40 ** celdas.filter(x => mar[x] === 'tocado').length;
      for (const x of celdas) if (!mar[x]) peso[x] += valor;
    }
    const maximo = Math.max(...libres.map(c => peso[c]));
    return alAzar(libres.filter(c => peso[c] === maximo));
  }

  return { N, LARGOS, NOMBRES, barcos, comoTexto, cabe, flotaValida, flotaAlAzar, propias, completa, recibidos, hundidos, aFlote, rivales, alcanza,
    responderDisparo, intentoValido, registrar, responder, pistaValida, honesto, maresDe, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
