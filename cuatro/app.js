{
  const $ = id => document.getElementById(id);
  const CLAVE = 'cuatro';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };
  const { MARCAS } = Lineas, COLORES = ['azul', 'rojo', 'verde'];

  // Partida: { modo, nivel, jugadores: 2 o 3, nombres, inicia, jugadas, fase: 'espera'|'juego'|'fin',
  //            ganadores, victorias, sala (solo en línea) }. Las fichas llevan X, O o triángulo, además del color.
  let partida = Menu.leer(CLAVE, p => ['espera', 'juego', 'fin'].includes(p.fase) && [2, 3].includes(p.jugadores) && p.inicia < p.jugadores
    && Juego.jugadasValidas(p.jugadas, p.jugadores));
  let reloj = 0;

  Menu.montar({ cantidades: [2, 3] });
  const enlace = Menu.crearEnlace({ juego: 'cuatro', partida: () => partida, Sala,
    alCambiar: () => { guardar(); pintar(); },
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  // Jugador de este dispositivo, o -1 si lo comparten.
  const yo = () => enLinea() ? Asientos.yo(partida.sala) : contraMaquina() ? 0 : -1;
  const meToca = () => partida.fase === 'juego' && (partida.modo === 'local' || Juego.turno(partida) === yo());
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());

  function nueva({ modo, nivel, nombres, jugadores, inicia = 0, victorias = Array(jugadores).fill(0) }) {
    partida = { modo, nivel, jugadores, nombres, inicia, victorias, jugadas: [], fase: 'juego', ganadores: [] };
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
    if (contraMaquina() && partida.fase === 'juego' && Juego.turno(partida) > 0) {
      reloj = setTimeout(() => marcar(Juego.jugarMaquina(partida, partida.nivel)), 600);
    }
  }
  function marcar(columna) {
    if (!Juego.registrar(partida, columna)) return;
    if (enLinea()) return enlace.sincronizar();
    guardar();
    pintar();
    programarMaquina();
  }

  function textoEstado() {
    const p = partida;
    if (p.fase === 'espera') return Asientos.yo(p.sala) < 0 ? '' : `La partida empieza cuando ${p.jugadores > 2 ? 'entren todos' : 'entre tu rival'}.`;
    if (p.fase === 'fin') {
      const listos = enLinea() ? Asientos.adelantados(p.sala) : [], [g] = p.ganadores;
      const quien = p.ganadores.length > 1 ? '¡Empate!' : g === yo() ? '¡Ganaste!' : `¡Ganó ${nombreDe(g)}!`;
      return quien + (listos.length ? ` ${Menu.enumerar(listos)} ya está en la revancha.` : '');
    }
    const t = Juego.turno(p);
    return t === yo() ? `Te toca. Elige una columna. Tus fichas son las de color ${COLORES[t]}.` : `Le toca a ${nombreDe(t)}.`;
  }

  // jugadores define el tamaño. La última ficha cae desde arriba, una sola vez.
  function pintarTablero(contenedor, casillas, jugadores, etiqueta, activa, ultima = -1) {
    const { columnas, filas } = Juego.MEDIDAS[jugadores], ganadora = Juego.lineaGanadora(casillas, jugadores) || [];
    if (contenedor.children.length !== casillas.length) {
      contenedor.style.setProperty('--columnas', columnas);
      contenedor.replaceChildren(...casillas.map((_, i) => {
        const e = document.createElement(etiqueta);
        // Con el teclado basta un botón por columna.
        if (etiqueta === 'button' && i >= columnas) e.tabIndex = -1;
        return e;
      }));
    }
    const cae = casillas.map((_, i) => activa && i < columnas ? Juego.caida(casillas, i, { columnas, filas }) : -1);
    casillas.forEach((x, i) => {
      const e = contenedor.children[i], f = Math.floor(i / columnas), libre = activa && casillas[i % columnas] === null;
      e.className = `hueco${x === null ? '' : ` j${x}`}${libre ? ' libre' : ''}${ganadora.includes(i) ? ' gana' : ''}${i === ultima ? ' cae' : ''}${cae.includes(i) ? ' destino' : ''}`;
      e.style.setProperty('--fila', f + 1);
      const dibujo = x === null ? '' : `<svg viewBox="0 0 100 100" aria-hidden="true">${MARCAS[x]}</svg>`;
      if (e.innerHTML !== dibujo) e.innerHTML = dibujo;
      e.setAttribute('aria-label', `Columna ${i % columnas + 1}, fila ${filas - f}: ${x === null ? 'libre' : COLORES[x]}`);
      e.setAttribute('aria-disabled', !libre);
    });
  }

  function pintar() {
    const p = partida, fin = p.fase === 'fin', estado = textoEstado();
    const casillas = Juego.casillas(p), columna = p.jugadas.at(-1), { columnas } = Juego.MEDIDAS[p.jugadores];
    const ultima = p.jugadas.length ? casillas.findIndex((x, i) => i % columnas === columna && x !== null) : -1;
    pintarTablero($('tablero'), casillas, p.jugadores, 'button', meToca(), ultima);
    enlace.pintar();
    $('estado').textContent = estado;
    $('estado').hidden = !estado;
    $('marcador').textContent = contraMaquina() ? `Nivel ${NIVELES[p.nivel]}` : enLinea() ? `Sala ${p.sala.codigo}` : '';
    $('puntos').hidden = p.fase === 'espera';
    if (p.fase !== 'espera') Menu.pintarTarjetas(p.victorias.map((puntos, j) => ({ nombre: nombreDe(j), detalle: `Color ${COLORES[j]}`, puntos,
      activa: fin ? p.ganadores.includes(j) : Juego.turno(p) === j })));
    $('final').hidden = !fin;
  }

  $('tablero').onclick = e => {
    const hueco = [...$('tablero').children].indexOf(e.target.closest('.hueco'));
    if (hueco >= 0 && meToca()) marcar(hueco % Juego.MEDIDAS[partida.jugadores].columnas);
  };
  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;
  $('revancha').onclick = () => {
    if (!enLinea()) return nueva({ ...partida, inicia: (partida.inicia + 1) % partida.jugadores });
    Sala.nuevaRonda(partida);
    enlace.sincronizar();
  };
  pintarTablero($('muestra'), Juego.casillas({ jugadores: 2, inicia: 0, jugadas: [0, 1, 1, 2, 2, 3, 2, 3, 3, 4, 3] }), 2, 'div', false);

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
