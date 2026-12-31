{
  const $ = id => document.getElementById(id);
  const CLAVE = 'cuadritos/2';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };

  // Partida: { modo: 'maquina'|'local'|'linea', nivel, jugadores, nombres, n, inicia, jugadas,
  //            fase: 'espera'|'juego'|'fin', ganadores, victorias, sala (solo en línea) }
  // Los jugadores se numeran desde 0, y ese número da su color.
  let partida = Menu.leer(CLAVE, p => ['espera', 'juego', 'fin'].includes(p.fase) && p.inicia < p.jugadores
    && Cuadritos.jugadasValidas(p.n, p.jugadas));
  let previa = -1; // línea señalada antes de dibujarla
  let reloj = 0;

  Menu.montar(4);
  const enlace = Menu.crearEnlace({ juego: 'cuadritos', partida: () => partida, Sala,
    alCambiar: () => { guardar(); pintar(); },
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  const tablero = () => Cuadritos.tablero(partida.n, partida.inicia, partida.jugadas, partida.jugadores);
  // Jugador de este dispositivo, o -1 si lo comparten.
  const yo = () => enLinea() ? Asientos.yo(partida.sala) : contraMaquina() ? 0 : -1;
  const meToca = () => partida.fase === 'juego' && (partida.modo === 'local' || tablero().turno === yo());
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());

  function nueva({ modo, nivel, jugadores, nombres, n, inicia = 0, victorias = Array(jugadores).fill(0) }) {
    partida = { modo, nivel, jugadores, nombres, n, inicia, victorias, jugadas: [], fase: 'juego', ganadores: [] };
    guardar();
    mostrarPartida();
  }

  function mostrarInicio() {
    clearTimeout(reloj);
    enlace.desconectar();
    $('partida').hidden = true;
    $('inicio').hidden = false;
    $('continuar').hidden = !partida || (partida.fase === 'fin' && !enLinea());
    Menu.ajustarFormulario();
    ajustarTamanos();
  }
  function mostrarPartida() {
    previa = -1;
    $('inicio').hidden = true;
    $('partida').hidden = false;
    if (enLinea()) enlace.conectar();
    pintar();
    programarMaquina();
  }
  // Quien se une a una sala juega con el tamaño que eligió quien la creó.
  function ajustarTamanos() {
    $('tamanos').hidden = $('modo-linea').checked && $('sala-unir').checked;
  }

  function programarMaquina() {
    clearTimeout(reloj);
    if (contraMaquina() && partida.fase === 'juego' && tablero().turno !== 0) reloj = setTimeout(() => {
      dibujar(Cuadritos.jugarMaquina(partida.n, partida.jugadas, partida.nivel, partida.jugadores));
    }, 550);
  }

  function dibujar(linea) {
    if (!Cuadritos.registrar(partida, linea)) return;
    previa = -1;
    if (enLinea()) return enlace.sincronizar();
    guardar();
    pintar();
    programarMaquina();
  }

  const cuadritos = n => `${n} ${n === 1 ? 'cuadrito' : 'cuadritos'}`;

  function textoEstado(t) {
    const p = partida;
    if (p.fase === 'espera') return Asientos.yo(p.sala) < 0 ? '' : 'La partida empieza cuando estén todos.';
    if (p.fase === 'fin') {
      const maximo = Math.max(...t.puntos), listos = enLinea() ? Asientos.adelantados(p.sala) : [];
      const quien = p.ganadores.length > 1 ? `¡Empate entre ${Menu.enumerar(p.ganadores.map(nombreDe))}`
        : p.ganadores[0] === yo() ? '¡Ganaste' : `¡Ganó ${nombreDe(p.ganadores[0])}`;
      return `${quien} con ${cuadritos(maximo)}!${listos.length ? ` Ya en la revancha: ${Menu.enumerar(listos)}.` : ''}`;
    }
    const mio = t.turno === yo(), nombre = nombreDe(t.turno);
    if (t.cerradas) return mio ? `Cerraste ${cuadritos(t.cerradas)}. Juegas otra vez.` : `${nombre} cerró ${cuadritos(t.cerradas)} y juega otra vez.`;
    return mio ? 'Te toca. Dibuja una línea.' : `Le toca a ${nombre}.`;
  }

  // Letra de cada jugador; si dos coinciden, llevan también su número.
  function iniciales() {
    const letras = partida.nombres.map((n, j) => ([...(n || nombreDe(j))][0] || '?').toUpperCase());
    return letras.map((l, j) => letras.indexOf(l) === letras.lastIndexOf(l) ? l : l + (j + 1));
  }

  function pintarTablero(t = tablero()) {
    const p = partida;
    if (previa >= 0 && (t.lineas[previa] !== null || !meToca())) previa = -1;
    Dibujo.pintar($('tablero'), p.n, t, iniciales(), p.jugadas.at(-1), previa >= 0 ? { linea: previa, jugador: t.turno } : null);
    $('tablero').classList.toggle('espera', !meToca());
  }

  function pintar() {
    const p = partida, t = tablero();
    pintarTablero(t);
    enlace.pintar();
    const estado = textoEstado(t);
    $('estado').textContent = estado;
    $('estado').hidden = !estado;
    $('marcador').textContent = contraMaquina() ? `Nivel ${NIVELES[p.nivel]}` : enLinea() ? `Sala ${p.sala.codigo}` : '';
    $('puntos').hidden = p.fase === 'espera';
    $('puntos').replaceChildren(...t.puntos.map((x, j) => {
      const fila = document.createElement('p'), nombre = document.createElement('span'), ganadas = document.createElement('small'), puntos = document.createElement('b');
      nombre.textContent = nombreDe(j);
      ganadas.textContent = p.victorias[j] ? `${p.victorias[j]} ${p.victorias[j] === 1 ? 'partida ganada' : 'partidas ganadas'}` : '';
      nombre.append(ganadas);
      puntos.textContent = x;
      fila.className = `j${j}${(p.fase === 'fin' ? p.ganadores.includes(j) : t.turno === j) ? ' activa' : ''}`;
      fila.append(nombre, puntos);
      return fila;
    }));
    $('final').hidden = p.fase !== 'fin';
  }

  // Se señala al tocar y se dibuja al soltar, para poder corregir con el dedo.
  const hoja = $('tablero');
  let punteroActivo = null;
  const senalar = e => {
    const nuevaPrevia = meToca() ? Dibujo.lineaEn(hoja, partida.n, tablero().lineas, e.clientX, e.clientY) : -1;
    if (nuevaPrevia !== previa) { previa = nuevaPrevia; pintarTablero(); }
  };
  hoja.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    punteroActivo = e.pointerId;
    try { hoja.setPointerCapture(e.pointerId); } catch { /* el puntero ya no existe */ }
    senalar(e);
  });
  hoja.addEventListener('pointermove', e => {
    if (e.pointerId === punteroActivo || (punteroActivo === null && e.pointerType === 'mouse')) senalar(e);
  });
  hoja.addEventListener('pointerup', e => {
    if (e.pointerId !== punteroActivo) return;
    punteroActivo = null;
    senalar(e);
    if (previa >= 0) dibujar(previa);
  });
  const cancelar = () => {
    punteroActivo = null;
    if (previa >= 0) { previa = -1; pintarTablero(); }
  };
  hoja.addEventListener('pointercancel', cancelar);
  hoja.addEventListener('pointerleave', () => { if (punteroActivo === null) cancelar(); });

  hoja.addEventListener('keydown', e => {
    if (!meToca() || e.ctrlKey || e.metaKey || e.altKey) return;
    const { lineas } = Cuadritos.geometria(partida.n), puestas = tablero().lineas;
    if (e.key === 'Enter' && previa >= 0) { e.preventDefault(); return dibujar(previa); }
    const paso = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], ' ': [0, 0], Enter: [0, 0] }[e.key];
    if (!paso) return;
    e.preventDefault();
    if (previa < 0) previa = puestas.indexOf(null);
    else {
      let { fila, col, dir } = lineas[previa];
      const buscar = () => lineas.findIndex(l => l.fila === fila && l.col === col && l.dir === dir);
      if (e.key === ' ') {
        dir = dir === 'h' ? 'v' : 'h';
        fila = Math.min(fila, partida.n - (dir === 'h' ? 2 : 1));
        col = Math.min(col, partida.n - (dir === 'v' ? 2 : 1));
        const i = buscar();
        if (puestas[i] === null) previa = i;
      } else for (;;) {
        // Avanza saltando las líneas ya dibujadas.
        fila += paso[0]; col += paso[1];
        const i = buscar();
        if (i < 0) break;
        if (puestas[i] === null) { previa = i; break; }
      }
    }
    const l = lineas[previa];
    pintarTablero();
    $('estado').textContent = `Línea ${l.dir === 'h' ? 'debajo' : 'a la derecha'} del cuadrito de la fila ${l.fila + 1}, columna ${l.col + 1}. Espacio la gira, Enter la dibuja.`;
  });

  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;
  $('revancha').onclick = () => {
    if (!enLinea()) return nueva({ ...partida, inicia: (partida.inicia + 1) % partida.jugadores });
    Sala.nuevaRonda(partida);
    enlace.sincronizar();
  };
  $('config').addEventListener('change', ajustarTamanos);

  // Hoja de ejemplo del menú: A cerró una esquina y B, un cuadrito contra la pared.
  {
    const indice = (fila, col, dir) => Cuadritos.geometria(4).lineas.findIndex(l => l.fila === fila && l.col === col && l.dir === dir);
    const lineas = Cuadritos.geometria(4).lineas.map(() => null), duenos = Array(16).fill(null);
    for (const [f, c, d, j] of [[0, 0, 'h', 1], [0, 0, 'v', 0], [1, 3, 'h', 0], [2, 3, 'h', 0], [2, 2, 'v', 1], [2, 1, 'v', 0], [1, 1, 'h', 1]]) lineas[indice(f, c, d)] = j;
    duenos[0] = 0; duenos[11] = 1;
    Dibujo.pintar($('muestra'), 4, { lineas, duenos }, ['A', 'B']);
  }

  Menu.iniciar({
    alElegir: o => {
      const n = Number(document.querySelector('[name=tamano]:checked').value);
      if (o.modo !== 'linea') return nueva({ ...o, n });
      partida = Sala.crear({ ...o, n });
      guardar();
      mostrarPartida();
    },
    alEntrar: codigo => {
      if (codigo && partida?.sala?.codigo !== codigo) {
        Menu.proponerCodigo(codigo);
        mostrarInicio();
      } else if (partida && (partida.fase !== 'fin' || enLinea())) mostrarPartida();
      else mostrarInicio();
    },
  });
}
