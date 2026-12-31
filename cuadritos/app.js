{
  const $ = id => document.getElementById(id);
  const CLAVE = 'cuadritos';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };

  // Partida: { modo: 'maquina'|'dos'|'linea', nivel, nombres, n, inicia, jugadas,
  //            fase: 'espera'|'juego'|'fin', ganador, victorias, sala (solo en línea) }
  let partida = Menu.leer(CLAVE, p => ['espera', 'juego', 'fin'].includes(p.fase) && [0, 1].includes(p.inicia)
    && Cuadritos.jugadasValidas(p.n, p.jugadas));
  let previa = -1; // línea señalada antes de dibujarla
  let reloj = 0;

  const enlace = Menu.crearEnlace({ juego: CLAVE,
    estado: () => Sala.publico(partida),
    esRival: m => Sala.esRival(partida, m),
    alRecibir: () => sincronizar(),
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  const tablero = () => Cuadritos.tablero(partida.n, partida.inicia, partida.jugadas);
  // En este dispositivo se puede dibujar ahora.
  const meToca = () => partida.fase === 'juego' && (partida.modo === 'dos' || tablero().turno === 0);

  function nueva({ modo, nivel, nombres, n, inicia = 0, victorias = [0, 0] }) {
    partida = { modo, nivel, nombres, n, inicia, victorias, jugadas: [], fase: 'juego', ganador: null };
    guardar();
    mostrarPartida();
  }

  function mostrarInicio() {
    clearTimeout(reloj);
    enlace.desconectar();
    $('partida').hidden = true;
    $('inicio').hidden = false;
    $('continuar').hidden = !partida || (partida.fase === 'fin' && !enLinea());
    ajustarTamanos();
    Menu.ajustarFormulario();
  }
  function mostrarPartida() {
    previa = -1;
    $('inicio').hidden = true;
    $('partida').hidden = false;
    if (enLinea()) enlace.conectar(partida.sala);
    pintar();
    programarMaquina();
  }
  // Quien se une a una sala juega con el tamaño que eligió quien la creó.
  function ajustarTamanos() {
    $('tamanos').hidden = $('modo-linea').checked && Boolean(Codigos.limpiar($('codigo').value));
  }

  function sincronizar(cambioPropio = false) {
    const cambio = enlace.ultimo ? Sala.recibir(partida, enlace.ultimo) : false;
    if (!cambio && !cambioPropio) return;
    guardar();
    enlace.enviar();
    pintar();
  }

  function programarMaquina() {
    clearTimeout(reloj);
    if (contraMaquina() && partida.fase === 'juego' && tablero().turno === 1) reloj = setTimeout(() => {
      dibujar(Cuadritos.jugarMaquina(partida.n, partida.jugadas, partida.nivel));
    }, 600);
  }

  function dibujar(linea) {
    if (!Cuadritos.registrar(partida, linea)) return;
    previa = -1;
    if (enLinea()) return sincronizar(true);
    guardar();
    pintar();
    programarMaquina();
  }

  const cuadritos = n => `${n} ${n === 1 ? 'cuadrito' : 'cuadritos'}`;

  function textoEstado(t) {
    const p = partida, propio = p.modo !== 'dos';
    if (p.fase === 'espera') return p.sala.anfitrion ? 'La partida empieza cuando entre tu oponente.' : 'Entrando a la partida…';
    if (p.fase === 'fin') {
      const [a, b] = [...t.puntos].sort((x, y) => y - x);
      const quiere = enLinea() && p.sala.rivalRonda > p.sala.ronda ? ` ${p.nombres[1]} ya está en la revancha.` : '';
      const quien = p.ganador === 'empate' ? '¡Empate' : propio && p.ganador === 0 ? '¡Ganaste' : `¡Ganó ${p.nombres[p.ganador]}`;
      return `${quien} ${a} a ${b}!${quiere}`;
    }
    const mio = propio && t.turno === 0, nombre = p.nombres[t.turno];
    if (t.cerradas) return mio ? `Cerraste ${cuadritos(t.cerradas)}. Juegas otra vez.` : `${nombre} cerró ${cuadritos(t.cerradas)} y juega otra vez.`;
    return mio ? 'Te toca. Dibuja una línea.' : `Le toca a ${nombre}.`;
  }

  function iniciales() {
    const nombres = [enLinea() ? partida.sala.nombre : partida.nombres[0], partida.nombres[1]];
    const [a, b] = nombres.map(x => ([...x][0] || '?').toUpperCase());
    return a === b ? [a, '★'] : [a, b];
  }

  function pintarTablero(t = tablero()) {
    const p = partida;
    if (previa >= 0 && (t.lineas[previa] !== null || !meToca())) previa = -1;
    Dibujo.pintar($('tablero'), p.n, t, iniciales(), p.jugadas.at(-1), previa >= 0 ? { linea: previa, jugador: t.turno } : null);
    $('tablero').classList.toggle('espera', !meToca());
  }

  function pintar() {
    const p = partida, t = tablero(), fin = p.fase === 'fin';
    pintarTablero(t);
    enlace.pintar(p.sala);
    $('estado').textContent = textoEstado(t);
    $('marcador').textContent = `Partidas: ${p.nombres[0]} ${p.victorias[0]} – ${p.victorias[1]} ${p.nombres[1]}`
      + (contraMaquina() ? ` (${NIVELES[p.nivel]})` : '');
    [...$('puntos').children].forEach((e, j) => {
      e.children[0].textContent = p.nombres[j];
      e.children[1].textContent = t.puntos[j];
      e.classList.toggle('activa', fin ? p.ganador === j : p.fase === 'juego' && t.turno === j);
    });
    $('final').hidden = !fin;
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
    if (!enLinea()) return nueva({ ...partida, inicia: 1 - partida.inicia });
    Sala.nuevaRonda(partida);
    sincronizar(true);
  };
  $('config').addEventListener('input', ajustarTamanos);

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
