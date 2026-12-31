// Reglas de Culebrita y estrategia de la máquina. No toca la página.
//
// Todas las culebras andan en el mismo tablero de N × N, y las celdas van por filas.
// Una persona sola juega hasta chocar. Entre varias, quien choca pierde 3 puntos y
// vuelve a salir chiquita; gana quien haya comido más al acabarse el tiempo.
const Juego = (() => {
  const N = 20, LARGO = 3, CASTIGO = 3, AUSENTE = 2000; // AUSENTE: milisegundos fuera tras chocar
  const VELOCIDADES = { lenta: 230, normal: 160, rapida: 105 }, TIEMPOS = [60, 120, 180], NIVELES = ['facil', 'normal', 'dificil'];
  const PREVIA = 4000, VUELTA = 3000;
  const LADOS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // arriba, derecha, abajo, izquierda

  const opcionesValidas = o => Object.hasOwn(VELOCIDADES, o.velocidad) && typeof o.paredes === 'boolean' && TIEMPOS.includes(o.tiempo) && NIVELES.includes(o.nivel);

  // Celda de al lado, o -1 si hay pared.
  function vecina(celda, d, paredes) {
    const f = Math.floor(celda / N) + LADOS[d][0], c = celda % N + LADOS[d][1];
    if (f >= 0 && f < N && c >= 0 && c < N) return f * N + c;
    return paredes ? -1 : ((f + N) % N) * N + (c + N) % N;
  }
  const ocupadas = m => new Set(m.culebras.flatMap(x => x.cuerpo));

  function crearMesa({ opciones, jugadores, modo, anterior }, ahora, azar = Math.random) {
    const m = { fase: 'previa', limite: ahora + PREVIA, queda: jugadores > 1 ? opciones.tiempo * 1000 : 0, modo, ...opciones, paso: 0,
      culebras: Array.from({ length: jugadores }, () => ({ cuerpo: [], d: 0, giros: [], vuelve: 0 })), comida: [],
      puntos: Array(jugadores).fill(0), ganadores: [], victorias: anterior?.victorias || Array(jugadores).fill(0) };
    // Salen repartidas, mirando hacia el centro.
    const salidas = [[15, 4, 0], [4, 15, 2], [15, 15, 0], [4, 4, 2]];
    m.culebras.forEach((x, j) => {
      const [f, c, d] = salidas[j];
      x.d = d;
      x.cuerpo = Array.from({ length: LARGO }, (_, i) => (f - LADOS[d][0] * i) * N + c);
    });
    servir(m, azar);
    return m;
  }
  // Una comida por culebra.
  function servir(m, azar) {
    while (m.comida.length < m.culebras.length) {
      const no = ocupadas(m);
      m.comida.forEach(x => no.add(x));
      const libres = Array.from({ length: N * N }, (_, i) => i).filter(i => !no.has(i));
      if (!libres.length) return;
      m.comida.push(libres[Math.floor(azar() * libres.length)]);
    }
  }
  // Vuelve a salir donde tenga espacio por delante.
  function renacer(m, x, azar) {
    const no = ocupadas(m);
    for (let k = 0; k < 200; k++) {
      const d = Math.floor(azar() * 4), f = 6 + Math.floor(azar() * (N - 12)), c = 6 + Math.floor(azar() * (N - 12));
      const celda = i => (f + LADOS[d][0] * i) * N + c + LADOS[d][1] * i;
      if ([-2, -1, 0, 1, 2, 3, 4].some(i => no.has(celda(i)))) continue;
      Object.assign(x, { cuerpo: [celda(0), celda(-1), celda(-2)], d, giros: [], vuelve: 0 });
      return;
    }
  }

  function terminar(m) {
    const mayor = Math.max(...m.puntos);
    Object.assign(m, { fase: 'fin', limite: 0, ganadores: m.puntos.flatMap((x, j) => x === mayor ? [j] : []) });
    if (m.ganadores.length === 1) m.victorias[m.ganadores[0]]++;
  }

  // Todas avanzan a la vez una celda.
  function mover(m, ahora, azar) {
    m.culebras.forEach((x, j) => {
      if (!x.cuerpo.length && ahora >= x.vuelve) renacer(m, x, azar);
      if (x.cuerpo.length && m.modo === 'maquina' && j) x.d = pensar(m, j, azar);
      else if (x.giros.length) x.d = x.giros.shift();
    });
    const vivas = m.culebras.map((x, j) => ({ x, j })).filter(({ x }) => x.cuerpo.length);
    const cabezas = vivas.map(({ x }) => vecina(x.cuerpo[0], x.d, m.paredes)), comen = cabezas.map(c => m.comida.includes(c));
    vivas.forEach(({ x }, i) => { if (!comen[i]) x.cuerpo.pop(); });
    const cuerpos = ocupadas(m);
    const chocan = cabezas.map((c, i) => c < 0 || cuerpos.has(c) || cabezas.some((o, k) => k !== i && o === c));
    vivas.forEach(({ x, j }, i) => {
      if (!chocan[i]) {
        x.cuerpo.unshift(cabezas[i]);
        if (comen[i]) { m.puntos[j]++; m.comida.splice(m.comida.indexOf(cabezas[i]), 1); }
      } else if (m.culebras.length === 1) x.choco = true;
      else {
        Object.assign(x, { cuerpo: [], giros: [], vuelve: ahora + AUSENTE });
        m.puntos[j] = Math.max(0, m.puntos[j] - CASTIGO);
      }
    });
    if (m.culebras[0].choco) return terminar(m);
    servir(m, azar);
  }

  function accion(m, j, a, ahora) {
    if (a.t === 'pausa' && m.modo !== 'linea' && m.fase === 'jugar') {
      Object.assign(m, { fase: 'pausa', queda: m.limite ? Math.max(1, m.limite - ahora) : 0, limite: 0 });
      return true;
    }
    if (a.t === 'seguir' && m.fase === 'pausa') {
      Object.assign(m, { fase: 'previa', limite: ahora + VUELTA });
      return true;
    }
    const x = m.culebras[j];
    if (a.t !== 'girar' || !['jugar', 'previa'].includes(m.fase) || !x?.cuerpo.length || !LADOS[a.d] || x.giros.length > 2) return false;
    // Se guardan hasta tres giros, para dar la vuelta rápido. No se puede devolver sobre sí misma.
    const desde = x.giros.at(-1) ?? x.d;
    if (a.d % 2 === desde % 2) return false;
    x.giros.push(a.d);
    return true;
  }
  function latir(m, ahora, azar = Math.random) {
    if (m.fase === 'previa' && ahora >= m.limite) {
      Object.assign(m, { fase: 'jugar', limite: m.queda ? ahora + m.queda : 0, paso: ahora + VELOCIDADES[m.velocidad] });
      return true;
    }
    if (m.fase !== 'jugar') return false;
    if (m.limite && ahora >= m.limite) { terminar(m); return true; }
    if (ahora < m.paso) return false;
    mover(m, ahora, azar);
    // Si el reloj se atrasó, no recupera los pasos perdidos de golpe.
    m.paso = Math.max(m.paso + VELOCIDADES[m.velocidad], ahora + VELOCIDADES[m.velocidad] / 2);
    return true;
  }
  const visible = m => m;

  // ---- Máquina: decide dentro de mover(), en cada paso ----
  function pensar(m, j, azar) {
    const x = m.culebras[j], no = ocupadas(m);
    // La punta de la cola se va a mover; las celdas junto a otra cabeza son un riesgo.
    m.culebras.forEach(o => { if (o.cuerpo.length) no.delete(o.cuerpo.at(-1)); });
    const riesgo = new Set(m.culebras.flatMap((o, k) => k !== j && o.cuerpo.length ? LADOS.map((_, d) => vecina(o.cuerpo[0], d, m.paredes)) : []));
    const salidas = LADOS.map((_, d) => ({ d, celda: vecina(x.cuerpo[0], d, m.paredes) })).filter(({ d, celda }) => (d + 2) % 4 !== x.d && celda >= 0 && !no.has(celda));
    if (!salidas.length) return x.d;
    if (m.nivel === 'facil' && azar() < 0.2) return salidas[Math.floor(azar() * salidas.length)].d;
    // Recorre desde la celda: qué tan lejos está la comida y cuánto espacio hay.
    const explorar = inicio => {
      const vistas = new Set([inicio]);
      let borde = [inicio], lejos = 0, comida = Infinity;
      while (borde.length) {
        if (comida === Infinity && borde.some(c => m.comida.includes(c))) comida = lejos;
        lejos++;
        borde = borde.flatMap(c => LADOS.map((_, d) => vecina(c, d, m.paredes)).filter(v => v >= 0 && !no.has(v) && !vistas.has(v) && vistas.add(v)));
      }
      return { comida, espacio: vistas.size };
    };
    const valor = ({ celda }) => {
      const { comida, espacio } = explorar(celda);
      let v = -Math.min(comida, 500);
      if (m.nivel !== 'facil' && espacio < x.cuerpo.length + 4) v -= 2000 - espacio;
      if (m.nivel === 'dificil' && riesgo.has(celda)) v -= 1000;
      return v;
    };
    return salidas.map(s => [valor(s), s.d]).reduce((a, b) => b[0] > a[0] ? b : a)[1];
  }
  const ESPERA = {}, jugarMaquina = () => null;

  return { N, LADOS, VELOCIDADES, TIEMPOS, ESPERA, opcionesValidas, vecina, crearMesa, accion, latir, visible, jugarMaquina };
})();
if (typeof module !== 'undefined') module.exports = Juego;
