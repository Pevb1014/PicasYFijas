{
  const $ = id => document.getElementById(id);
  const CLAVE = 'picas-y-fijas/2';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };

  // Partida: { modo: 'maquina'|'local'|'linea', nivel, jugadores, nombres, inicia, turno,
  //            fase: 'secreto'|'espera'|'juego'|'fin', secretos, jugadas (ver juego.js),
  //            ganadores, victorias, notas, sala (solo en línea) }
  let partida = Menu.leer(CLAVE, p => ['secreto', 'espera', 'juego', 'fin'].includes(p.fase)
    && p.turno < p.jugadores && p.secretos.length === p.jugadores
    && p.jugadas.every(g => Juego.esValido(g.intento) && g.pistas.length === p.jugadores)
    && (p.modo === 'linea' || p.fase === 'secreto' || p.secretos.every(Juego.esValido)) && p.notas);
  let escrito = '';
  let aviso = '';
  let notando = false;
  let reloj = 0;

  Menu.montar({ cantidades: [2, 3] });
  const enlace = Menu.crearEnlace({ juego: 'picas-y-fijas', partida: () => partida, Sala,
    alCambiar: () => { guardar(); pintar(); verificar(); },
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  // Jugador de este dispositivo, o -1 si lo comparten.
  const yo = () => enLinea() ? Asientos.yo(partida.sala) : contraMaquina() ? 0 : -1;
  const privada = () => partida.modo !== 'local';
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());
  const enCurso = () => partida.jugadas.length > 0 && !Juego.completa(partida.jugadas.at(-1));
  const bloqueado = () => partida.fase === 'espera'
    || (partida.fase === 'juego' && ((privada() && partida.turno !== yo()) || enCurso()));
  const plural = (n, palabra) => `${n} ${palabra}${n === 1 ? '' : 's'}`;

  function limpiarEntrada() {
    clearTimeout(reloj);
    escrito = ''; aviso = ''; notando = false;
  }

  function nueva({ modo, nivel, jugadores, nombres, inicia = 0, victorias = Array(jugadores).fill(0) }) {
    limpiarEntrada();
    partida = { modo, nivel, jugadores, nombres, inicia, victorias, turno: 0, fase: 'secreto',
      secretos: nombres.map((_, j) => modo === 'maquina' && j ? Juego.alAzar() : ''), jugadas: [], ganadores: [], notas: {} };
    guardar();
    mostrarPartida();
  }

  function mostrarInicio() {
    limpiarEntrada();
    enlace.desconectar();
    $('partida').hidden = true;
    $('inicio').hidden = false;
    $('continuar').hidden = !partida || (partida.fase === 'fin' && !enLinea());
    Menu.ajustarFormulario();
  }
  function mostrarPartida() {
    $('inicio').hidden = true;
    $('partida').hidden = false;
    if (enLinea()) { enlace.conectar(); verificar(); }
    pintar();
    programarMaquina();
  }

  // Al terminar en línea, comprueba los números que revelaron los rivales.
  async function verificar() {
    const p = partida;
    if (enLinea() && await Sala.verificar(p) && p === partida) { guardar(); pintar(); }
  }

  function programarMaquina() {
    clearTimeout(reloj);
    if (contraMaquina() && partida.fase === 'juego' && partida.turno !== 0) reloj = setTimeout(() => {
      const { turno } = partida;
      jugar(Juego.jugarMaquina(Juego.pistasPara(partida, turno), partida.nivel, Juego.propias(partida, turno).map(g => g.intento)));
    }, 900);
  }

  function jugar(intento) {
    Juego.registrar(partida, intento);
    escrito = ''; aviso = ''; notando = false;
    if (enLinea()) return enlace.sincronizar();
    guardar();
    pintar();
    programarMaquina();
  }

  async function enviar() {
    const p = partida;
    if (escrito.length < Juego.LARGO || p.fase === 'fin' || bloqueado()) return;
    if (p.fase === 'secreto') {
      const secreto = escrito;
      escrito = '';
      if (enLinea()) {
        await Sala.elegirSecreto(p, secreto);
        if (p === partida) enlace.sincronizar();
        return;
      }
      p.secretos[p.turno] = secreto;
      if (!contraMaquina() && p.turno < p.jugadores - 1) p.turno++;
      else { p.fase = 'juego'; p.turno = p.inicia; }
      guardar();
      pintar();
      return programarMaquina();
    }
    if (Juego.propias(p, p.turno).some(g => g.intento === escrito)) {
      aviso = `Ya probaste el ${escrito}. Intenta con otro.`;
      return pintar();
    }
    jugar(escrito);
  }

  function tocar(d) {
    if (partida.fase === 'fin') return;
    if (notando) {
      // Sin marca → descartado → seguro → sin marca
      partida.notas[d] = { undefined: 'no', no: 'si' }[partida.notas[d]];
      guardar();
    } else {
      if (bloqueado() || escrito.length >= Juego.LARGO || escrito.includes(d)) return;
      escrito += d;
    }
    pintar();
  }
  function borrar() {
    escrito = escrito.slice(0, -1);
    pintar();
  }

  function textoJugada(g) {
    const quien = g.autor === yo() ? 'Dijiste' : `${nombreDe(g.autor)} dijo`;
    const pistas = g.pistas.flatMap((r, j) => !r ? []
      : partida.jugadores === 2 ? [`${plural(r.fijas, 'fija')} y ${plural(r.picas, 'pica')}`]
      : [`${j === yo() ? 'contra ti' : `contra ${nombreDe(j)}`} ${r.fijas}F ${r.picas}P`]);
    return `${quien} ${g.intento}: ${pistas.join('; ')}.`;
  }

  function textoEstado() {
    const p = partida, nombre = nombreDe(p.turno);
    if (p.fase === 'secreto') {
      if (privada()) return 'Elige tu número secreto: cuatro dígitos diferentes.';
      return `${nombre}, elige tu número secreto sin que nadie más mire la pantalla.`;
    }
    if (p.fase === 'espera') {
      const s = p.sala, faltan = Asientos.nombres(s).filter((_, j) => j !== yo() && !s.compromisos[s.asientos[j].clave]);
      return `Tu número es ${s.secreto}. ${Asientos.completa(s) ? `Falta que ${Menu.enumerar(faltan)} ${faltan.length > 1 ? 'elijan' : 'elija'} el suyo.` : 'Faltan jugadores por entrar a la sala.'}`;
    }
    if (p.fase === 'fin') {
      const [g] = p.ganadores, turnos = plural(p.jugadas.length / p.jugadores, 'intento');
      const quien = p.ganadores.length > 1 ? `¡Empate entre ${Menu.enumerar(p.ganadores.map(nombreDe))}` : g === yo() ? '¡Ganaste' : `¡Ganó ${nombreDe(g)}`;
      let extra = '';
      if (enLinea()) {
        const trampa = Sala.tramposos(p), listos = Asientos.adelantados(p.sala);
        if (trampa.length) extra += ` Atención: el número de ${Menu.enumerar(trampa)} no coincide con sus pistas o con el que registró al empezar.`;
        if (listos.length) extra += ` Ya en la revancha: ${Menu.enumerar(listos)}.`;
      }
      return `${quien} en ${turnos}!${extra}`;
    }
    if (aviso) return aviso;
    if (enCurso()) {
      const g = p.jugadas.at(-1);
      const faltan = g.pistas.flatMap((r, j) => r || j === g.autor ? [] : [nombreDe(j)]);
      return `${g.autor === yo() ? 'Dijiste' : `${nombre} dijo`} ${g.intento}. Esperando la respuesta de ${Menu.enumerar(faltan)}…`;
    }
    const partes = p.jugadas.length ? [textoJugada(p.jugadas.at(-1))] : [];
    const listo = p.secretos.findIndex((_, j) => Juego.descubrioTodos(p, j));
    if (listo >= 0) partes.push(`${listo === yo() ? '¡Ya descubriste todo!' : `¡${nombreDe(listo)} ya descubrió todo!`} Falta completar la ronda.`);
    partes.push(p.turno === yo() ? 'Te toca.' : contraMaquina() ? `${nombre} está pensando…` : `Le toca a ${nombre}.`);
    return partes.join(' ');
  }

  const crear = (etiqueta, clase = '', texto = '', ...hijos) => {
    const e = document.createElement(etiqueta);
    if (clase) e.className = clase;
    e.textContent = texto;
    e.append(...hijos);
    return e;
  };
  function pista(r) {
    if (!r) return crear('span', 'pista', '…');
    const f = crear('span', 'f', `${r.fijas}F`), c = crear('span', 'p', `${r.picas}P`);
    f.title = plural(r.fijas, 'fija');
    c.title = plural(r.picas, 'pica');
    return crear('span', 'pista', '', f, ' ', c);
  }
  // Un número secreto se ve si es el propio o si ya se reveló al final.
  const numeroDe = j => {
    const s = j === yo() || partida.fase === 'fin' ? partida.secretos[j] : '';
    return s || '????';
  };

  // Entre dos: una página por jugador, con sus intentos y el número que busca.
  function paginas() {
    const p = partida, orden = yo() === 1 ? [1, 0] : [0, 1];
    return orden.map(j => {
      const rival = 1 - j, lista = crear('div', 'lista', '', ...Juego.propias(p, j).map(g =>
        crear('div', `jugada${g.pistas[rival]?.fijas === Juego.LARGO ? ' gana' : ''}`, '', crear('span', 'numero', g.intento), pista(g.pistas[rival]))));
      lista.tabIndex = 0;
      return crear('div', `pagina${p.fase === 'juego' && p.turno === j ? ' activa' : ''}`, '',
        crear('h2', '', j === yo() ? 'Tus intentos' : `Intentos de ${nombreDe(j)}`),
        crear('p', 'buscado', `${rival === yo() ? 'Tu número' : 'Buscado'}: ${numeroDe(rival)}`), lista);
    });
  }
  // Entre tres: una fila por intento y una columna por número buscado.
  function tabla() {
    const p = partida;
    const cabeza = crear('tr', '', '', crear('th', '', 'Intento'), ...p.secretos.map((_, j) => crear('th', p.fase === 'juego' && p.turno === j ? 'activa' : '', '',
      crear('span', 'quien', nombreDe(j)), crear('b', '', numeroDe(j)))));
    const filas = p.jugadas.map(g => crear('tr', g.autor === yo() ? 'mia' : '', '',
      crear('td', '', '', crear('span', 'autor', nombreDe(g.autor)), crear('span', 'numero', g.intento)),
      ...g.pistas.map((r, j) => crear('td', r?.fijas === Juego.LARGO ? 'gana' : '', '', j === g.autor ? '' : pista(r)))));
    return crear('table', '', '', crear('thead', '', '', cabeza), crear('tbody', '', '', ...filas));
  }

  function pintarCuaderno() {
    const c = $('cuaderno'), dos = partida.jugadores === 2;
    c.className = `hoja ${dos ? 'dos' : 'tres'}`;
    c.replaceChildren(...(dos ? paginas() : [tabla()]));
    for (const e of dos ? c.querySelectorAll('.lista') : [c]) e.scrollTop = e.scrollHeight;
  }

  function pintar() {
    const p = partida, secreto = p.fase === 'secreto' || p.fase === 'espera', fin = p.fase === 'fin';
    $('partida').classList.toggle('sin-cuaderno', secreto);
    $('cuaderno').hidden = secreto;
    if (!secreto) pintarCuaderno();
    enlace.pintar();
    $('estado').textContent = textoEstado();
    $('marcador').textContent = p.victorias.some(Boolean) ? `Ganadas: ${p.victorias.map((v, j) => `${nombreDe(j)} ${v}`).join(', ')}`
      : contraMaquina() ? `Nivel ${NIVELES[p.nivel]}` : enLinea() ? `Sala ${p.sala.codigo}` : '';
    $('entrada').hidden = fin || p.fase === 'espera';
    $('final').hidden = !fin;
    // La revancha espera a que lleguen los números de los rivales, para poder verificarlos.
    $('revancha').setAttribute('aria-disabled', enLinea() && !Sala.verificada(p));

    const casillas = $('casillas');
    casillas.replaceChildren(...Array.from({ length: Juego.LARGO }, (_, i) => {
      const b = document.createElement('b');
      b.textContent = escrito[i] || '';
      if (i === escrito.length && !bloqueado()) b.className = 'sigue';
      return b;
    }));
    casillas.setAttribute('aria-label', escrito ? `Escribiste ${[...escrito].join(' ')}` : 'Sin dígitos todavía');

    for (const b of $('teclado').children) {
      const d = b.dataset.d, nota = secreto ? undefined : p.notas[d];
      b.className = nota || '';
      b.setAttribute('aria-label', d + (nota === 'no' ? ', descartado' : nota === 'si' ? ', seguro' : ''));
      b.setAttribute('aria-disabled', !notando && (escrito.includes(d) || escrito.length >= Juego.LARGO || bloqueado()));
    }
    $('borrar').setAttribute('aria-disabled', !escrito);
    $('azar').hidden = !secreto;
    // En un mismo equipo las verían los rivales, y entre tres no se sabría de qué número son.
    $('notas').hidden = secreto || !privada() || p.jugadores > 2;
    $('notas').setAttribute('aria-pressed', notando);
    $('notas').textContent = notando ? 'Listo' : 'Notas';
    if (notando) $('estado').textContent = 'Toca un dígito para tacharlo; otra vez para marcarlo como seguro.';
    $('enviar').textContent = secreto ? 'Guardar' : 'Probar';
    $('enviar').setAttribute('aria-disabled', escrito.length < Juego.LARGO || bloqueado());
  }

  $('teclado').append(...'1234567890'.split('').map(d => {
    const b = document.createElement('button');
    b.dataset.d = b.textContent = d;
    b.onclick = () => tocar(d);
    return b;
  }));
  $('borrar').onclick = borrar;
  $('enviar').onclick = enviar;
  $('azar').onclick = () => { escrito = Juego.alAzar(); pintar(); };
  $('notas').onclick = () => { notando = !notando; pintar(); };
  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;
  $('revancha').onclick = () => {
    if (!enLinea()) return nueva({ ...partida, inicia: (partida.inicia + 1) % partida.jugadores });
    if (!Sala.verificada(partida)) return;
    limpiarEntrada();
    Sala.nuevaRonda(partida);
    enlace.sincronizar();
  };
  document.addEventListener('keydown', e => {
    if ($('partida').hidden || partida.fase === 'fin' || e.target === $('enlace') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) tocar(e.key);
    else if (e.key === 'Backspace') { e.preventDefault(); borrar(); }
    else if (e.key === 'Enter' && !e.repeat && !e.target.closest('header, .acciones, #invitacion')) { e.preventDefault(); enviar(); }
  });

  Menu.iniciar({
    alElegir: o => {
      if (o.modo !== 'linea') return nueva(o);
      limpiarEntrada();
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
