{
  const $ = id => document.getElementById(id);
  const CLAVE = 'super-triqui';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };
  const MARCAS = ['<path d="M18 18L82 82M82 18L18 82"/>', '<circle cx="50" cy="50" r="34"/>'];

  // Partida: { modo, nivel, jugadores: 2, nombres, libre, inicia, jugadas, fase: 'espera'|'juego'|'fin',
  //            ganadores, victorias, sala (solo en línea) }. El jugador 0 usa X y el 1 usa O.
  // Con `libre` se juega en cualquier tablerito; si no, en el que indica la última jugada.
  let partida = Menu.leer(CLAVE, p => ['espera', 'juego', 'fin'].includes(p.fase) && [0, 1].includes(p.inicia)
    && typeof p.libre === 'boolean' && Juego.jugadasValidas(p));
  let reloj = 0;
  const turno = () => Juego.estado(partida).turno;

  Menu.montar({ cantidades: [2] });
  const enlace = Menu.crearEnlace({ juego: 'super-triqui', partida: () => partida, Sala,
    alCambiar: () => { guardar(); pintar(); },
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  // Jugador de este dispositivo, o -1 si lo comparten.
  const yo = () => enLinea() ? Asientos.yo(partida.sala) : contraMaquina() ? 0 : -1;
  const meToca = () => partida.fase === 'juego' && (partida.modo === 'local' || turno() === yo());
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());

  function nueva({ modo, nivel, nombres, libre, inicia = 0, victorias = [0, 0] }) {
    partida = { modo, nivel, jugadores: 2, nombres, libre, inicia, victorias, jugadas: [], fase: 'juego', ganadores: [] };
    guardar();
    mostrarPartida();
  }
  function ajustarFormulario() {
    Menu.ajustarFormulario();
    $('reglas').hidden = $('modo-linea').checked && $('sala-unir').checked; // las decide quien crea la sala
    $('ayuda-reglas').textContent = $('libre-si').checked ? 'Cada quien juega en cualquier tablerito abierto.'
      : 'La casilla donde juegas decide el tablerito de tu rival: si juegas en la esquina de arriba a la derecha, le toca en el de esa esquina.';
  }
  function mostrarInicio() {
    clearTimeout(reloj);
    enlace.desconectar();
    $('partida').hidden = true;
    $('inicio').hidden = false;
    $('continuar').hidden = !partida || (partida.fase === 'fin' && !enLinea());
    ajustarFormulario();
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
    if (contraMaquina() && partida.fase === 'juego' && turno() === 1) {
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
    const { turno: t, destino } = Juego.estado(p);
    const quien = t === yo() ? `Te toca con ${'XO'[t]}` : `Le toca a ${nombreDe(t)}`;
    const donde = destino >= 0 ? `en el tablerito ${LUGARES[destino]}` : p.libre || !p.jugadas.length ? 'en cualquier tablerito' : 'donde quiera, porque ese tablerito ya está cerrado';
    return `${quien}, ${t === yo() ? donde.replace('quiera', 'quieras') : donde}.`;
  }

  const LUGARES = ['de arriba a la izquierda', 'de arriba al centro', 'de arriba a la derecha', 'del medio a la izquierda', 'del centro',
    'del medio a la derecha', 'de abajo a la izquierda', 'de abajo al centro', 'de abajo a la derecha'];
  const dibujo = x => `<svg viewBox="0 0 100 100" aria-hidden="true">${MARCAS[x]}</svg>`;

  // Los elementos se crean una sola vez, para no perder el foco al jugar.
  function pintarTablero(contenedor, e, etiqueta, activa, ultima) {
    if (!contenedor.children.length) contenedor.append(...LUGARES.map((lugar, t) => {
      const caja = document.createElement('div');
      caja.setAttribute('role', 'group');
      caja.append(...LUGARES.map((_, c) => {
        const casilla = document.createElement(etiqueta);
        casilla.dataset.jugada = t * 9 + c;
        return casilla;
      }));
      return caja;
    }));
    const linea = (MARCAS[e.ganador] && Juego.LINEAS.find(l => l.every(t => e.tableros[t] === e.ganador))) || [];
    [...contenedor.children].forEach((caja, t) => {
      const dueno = e.tableros[t], ganado = MARCAS[dueno] !== undefined;
      const abierto = e.ganador === -1 && dueno === Juego.LIBRE && (e.destino === -1 || e.destino === t);
      caja.className = `tablerito${abierto ? ' abierto' : ''}${dueno === Juego.EMPATE ? ' empate' : ''}${linea.includes(t) ? ' gana' : ''}`;
      caja.setAttribute('aria-label', `Tablerito ${LUGARES[t]}${ganado ? `, ganado por ${'XO'[dueno]}` : dueno === Juego.EMPATE ? ', empatado' : ''}`);
      let marca = caja.querySelector('.ganado');
      if (!ganado) marca?.remove();
      else if (!marca) {
        marca = document.createElement('div');
        marca.className = `ganado j${dueno}`;
        marca.innerHTML = dibujo(dueno);
        caja.append(marca);
      }
      caja.querySelectorAll('.casilla,[data-jugada]').forEach((casilla, c) => {
        const j = t * 9 + c, x = e.casillas[j], libre = activa && Juego.sePuede(e, j);
        casilla.className = `casilla${x === Juego.LIBRE ? '' : ` j${x}`}${libre ? ' libre' : ''}${j === ultima ? ' ultima' : ''}`;
        const nuevo = x === Juego.LIBRE ? '' : dibujo(x);
        if (Boolean(casilla.firstChild) !== Boolean(nuevo) || casilla.dataset.marca !== String(x)) casilla.innerHTML = nuevo;
        casilla.dataset.marca = x;
        if (etiqueta !== 'button') return;
        casilla.setAttribute('aria-label', `Casilla ${LUGARES[c]}: ${x === Juego.LIBRE ? 'libre' : 'XO'[x]}`);
        casilla.setAttribute('aria-disabled', !libre);
        casilla.tabIndex = libre ? 0 : -1;
      });
    });
  }

  function pintar() {
    const p = partida, fin = p.fase === 'fin', estado = textoEstado();
    pintarTablero($('tablero'), Juego.estado(p), 'button', meToca(), p.jugadas.at(-1));
    enlace.pintar();
    $('estado').textContent = estado;
    $('estado').hidden = !estado;
    $('marcador').textContent = contraMaquina() ? `Nivel ${NIVELES[p.nivel]}` : enLinea() ? `Sala ${p.sala.codigo}` : '';
    $('puntos').hidden = p.fase === 'espera';
    if (p.fase !== 'espera') Menu.pintarTarjetas([0, 1].map(j => ({ nombre: nombreDe(j), detalle: `Juega con ${'XO'[j]}`, puntos: p.victorias[j],
      activa: fin ? p.ganadores.includes(j) : turno() === j })));
    $('final').hidden = !fin;
  }

  $('tablero').onclick = e => {
    const casilla = e.target.closest('[data-jugada]');
    if (casilla && meToca()) marcar(Number(casilla.dataset.jugada));
  };
  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;
  $('revancha').onclick = () => {
    if (!enLinea()) return nueva({ ...partida, inicia: 1 - partida.inicia });
    Sala.nuevaRonda(partida);
    enlace.sincronizar();
  };
  const MUESTRA = [36, 1, 40, 4, 44, 20, 9, 29, 14];
  pintarTablero($('muestra'), Juego.estado({ inicia: 0, libre: false, jugadas: MUESTRA }), 'div', false, MUESTRA.at(-1));

  Menu.iniciar({
    alElegir: elegido => {
      const o = { ...elegido, libre: $('libre-si').checked };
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
  $('config').addEventListener('change', e => { if (e.target.type === 'radio') ajustarFormulario(); });
}
