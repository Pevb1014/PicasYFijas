{
  const $ = id => document.getElementById(id);
  const CLAVE = 'triqui';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };
  const MARCAS = ['<path d="M18 18L82 82M82 18L18 82"/>', '<circle cx="50" cy="50" r="34"/>'];

  // Partida: { modo, nivel, jugadores: 2, nombres, inicia, jugadas, fase: 'espera'|'juego'|'fin',
  //            ganadores, victorias, sala (solo en línea) }. El jugador 0 usa X y el 1 usa O.
  let partida = Menu.leer(CLAVE, p => ['espera', 'juego', 'fin'].includes(p.fase) && [0, 1].includes(p.inicia)
    && Juego.jugadasValidas(p.jugadas));
  let reloj = 0;

  Menu.montar({ cantidades: [2] });
  const enlace = Menu.crearEnlace({ juego: 'triqui', partida: () => partida, Sala,
    alCambiar: () => { guardar(); pintar(); },
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  // Jugador de este dispositivo, o -1 si lo comparten.
  const yo = () => enLinea() ? Asientos.yo(partida.sala) : contraMaquina() ? 0 : -1;
  const meToca = () => partida.fase === 'juego' && (partida.modo === 'local' || Juego.turno(partida) === yo());
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());

  function nueva({ modo, nivel, nombres, inicia = 0, victorias = [0, 0] }) {
    partida = { modo, nivel, jugadores: 2, nombres, inicia, victorias, jugadas: [], fase: 'juego', ganadores: [] };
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
  }
  function mostrarPartida() {
    $('inicio').hidden = true;
    $('partida').hidden = false;
    if (enLinea()) enlace.conectar();
    pintar();
    programarMaquina();
  }
  function programarMaquina() {
    clearTimeout(reloj);
    if (contraMaquina() && partida.fase === 'juego' && Juego.turno(partida) === 1) {
      reloj = setTimeout(() => marcar(Juego.jugarMaquina(partida, partida.nivel)), 600);
    }
  }
  function marcar(casilla) {
    if (!Juego.registrar(partida, casilla)) return;
    if (enLinea()) return enlace.sincronizar();
    guardar();
    pintar();
    programarMaquina();
  }

  function textoEstado() {
    const p = partida;
    if (p.fase === 'espera') return Asientos.yo(p.sala) < 0 ? '' : 'La partida empieza cuando entre tu rival.';
    if (p.fase === 'fin') {
      const listos = enLinea() ? Asientos.adelantados(p.sala) : [], [g] = p.ganadores;
      const quien = p.ganadores.length > 1 ? '¡Empate!' : g === yo() ? '¡Ganaste!' : `¡Ganó ${nombreDe(g)}!`;
      return quien + (listos.length ? ` ${Menu.enumerar(listos)} ya está en la revancha.` : '');
    }
    const t = Juego.turno(p);
    return t === yo() ? `Te toca. Juegas con ${'XO'[t]}.` : `Le toca a ${nombreDe(t)}.`;
  }

  const FILAS = ['arriba', 'en el centro', 'abajo'], COLUMNAS = ['izquierda', 'centro', 'derecha'];
  function pintarTablero(contenedor, casillas, etiqueta, activa) {
    const ganadora = Juego.lineaGanadora(casillas) || [];
    if (!contenedor.children.length) {
      contenedor.append(...casillas.map(() => document.createElement(etiqueta)));
    }
    casillas.forEach((x, i) => {
      const e = contenedor.children[i], libre = activa && x === null;
      e.className = `casilla${x === null ? '' : ` j${x}`}${libre ? ' libre' : ''}${ganadora.includes(i) ? ' gana' : ''}`;
      const dibujo = x === null ? '' : `<svg viewBox="0 0 100 100" aria-hidden="true">${MARCAS[x]}</svg>`;
      if (e.innerHTML !== dibujo) e.innerHTML = dibujo;
      e.setAttribute('aria-label', `${FILAS[Math.floor(i / 3)]}, ${COLUMNAS[i % 3]}: ${x === null ? 'libre' : 'XO'[x]}`);
      e.setAttribute('aria-disabled', !libre);
    });
  }

  function pintar() {
    const p = partida, fin = p.fase === 'fin', estado = textoEstado();
    pintarTablero($('tablero'), Juego.casillas(p), 'button', meToca());
    enlace.pintar();
    $('estado').textContent = estado;
    $('estado').hidden = !estado;
    $('marcador').textContent = contraMaquina() ? `Nivel ${NIVELES[p.nivel]}` : enLinea() ? `Sala ${p.sala.codigo}` : '';
    $('puntos').hidden = p.fase === 'espera';
    if (p.fase !== 'espera') Menu.pintarTarjetas([0, 1].map(j => ({ nombre: nombreDe(j), detalle: `Juega con ${'XO'[j]}`, puntos: p.victorias[j],
      activa: fin ? p.ganadores.includes(j) : Juego.turno(p) === j })));
    $('final').hidden = !fin;
  }

  $('tablero').onclick = e => {
    const casilla = [...$('tablero').children].indexOf(e.target.closest('.casilla'));
    if (casilla >= 0 && meToca()) marcar(casilla);
  };
  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;
  $('revancha').onclick = () => {
    if (!enLinea()) return nueva({ ...partida, inicia: 1 - partida.inicia });
    Sala.nuevaRonda(partida);
    enlace.sincronizar();
  };
  pintarTablero($('muestra'), [0, 1, null, 1, 0, null, null, 1, 0], 'div', false);

  Menu.iniciar({
    alElegir: o => {
      if (o.modo !== 'linea') return nueva(o);
      partida = Sala.crear(o);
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
