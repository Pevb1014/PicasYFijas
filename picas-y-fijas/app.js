{
  const $ = id => document.getElementById(id);
  const CLAVE = 'picas-y-fijas';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };

  // Partida: { modo: 'maquina'|'dos'|'linea', nivel, nombres, inicia, turno,
  //            fase: 'secreto'|'espera'|'juego'|'fin', secretos: [mio, suyo],
  //            historiales: [[], []], victorias, notas, sala (solo en línea) }
  // historiales[j] son los intentos que hizo el jugador j.
  let partida = Menu.leer(CLAVE, p => ['secreto', 'espera', 'juego', 'fin'].includes(p.fase)
    && [0, 1].includes(p.turno) && p.historiales.length === 2
    && p.historiales.every(h => Array.isArray(h) && h.every(x => Juego.esValido(x.intento)))
    && p.secretos.length === 2 && (p.modo === 'linea' || p.fase === 'secreto' || p.secretos.every(Juego.esValido))
    && p.notas);
  let escrito = '';
  let aviso = '';
  let notando = false;
  let reloj = 0;

  const enlace = Menu.crearEnlace({ juego: CLAVE,
    estado: () => Sala.publico(partida),
    esRival: m => Sala.esRival(partida, m),
    alRecibir: () => sincronizar(),
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  const privada = () => partida.modo !== 'dos'; // cada pantalla la ve un solo jugador
  const juegaMaquina = () => partida.fase === 'juego' && contraMaquina() && partida.turno === 1;
  const bloqueado = () => juegaMaquina() || partida.fase === 'espera'
    || (enLinea() && partida.fase === 'juego' && (partida.turno === 1 || Boolean(partida.sala.pendiente)));
  const plural = (n, palabra) => `${n} ${palabra}${n === 1 ? '' : 's'}`;

  function limpiarEntrada() {
    clearTimeout(reloj);
    escrito = ''; aviso = ''; notando = false;
  }

  function nueva({ modo, nivel, nombres, inicia = 0, victorias = [0, 0] }) {
    limpiarEntrada();
    partida = { modo, nivel, nombres, inicia, victorias, turno: 0, fase: 'secreto',
      secretos: ['', modo === 'maquina' ? Juego.alAzar() : ''], historiales: [[], []], notas: {} };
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
    if (enLinea()) enlace.conectar(partida.sala);
    pintar();
    programarMaquina();
  }
  // Aplica lo último que envió el rival y, si algo cambió, lo guarda y responde.
  async function sincronizar(cambioPropio = false) {
    const p = partida;
    const jugadas = () => p.historiales[0].length + p.historiales[1].length;
    const previas = jugadas();
    const cambio = enlace.ultimo ? Sala.recibir(p, enlace.ultimo) : false;
    if (jugadas() > previas) {
      // La última jugada es de quien no tiene el turno, salvo al terminar.
      const autor = p.fase === 'fin' ? 1 - p.inicia : 1 - p.turno;
      anunciar(autor);
    }
    if (cambio || cambioPropio) {
      guardar();
      enlace.enviar();
      pintar();
    }
    if (await Sala.verificar(p) && p === partida) { guardar(); pintar(); }
  }

  function anunciar(autor) {
    const p = partida, { intento, fijas, picas } = p.historiales[autor].at(-1);
    aviso = `${privada() && autor === 0 ? 'Tu intento' : p.nombres[autor]}: ${intento}, ${plural(fijas, 'fija')} y ${plural(picas, 'pica')}.`;
    if (p.fase === 'juego' && fijas === Juego.LARGO) aviso += ' ¡Acertó! Falta el último turno de la ronda.';
  }

  function programarMaquina() {
    clearTimeout(reloj);
    if (juegaMaquina()) reloj = setTimeout(() => {
      jugar(Juego.jugarMaquina(partida.historiales[1], partida.nivel));
    }, 900);
  }

  function jugar(intento) {
    const autor = partida.turno;
    Juego.registrar(partida, intento, Juego.calificar(partida.secretos[1 - autor], intento));
    anunciar(autor);
    escrito = '';
    notando = false;
    guardar();
    pintar();
    programarMaquina();
  }

  async function enviar() {
    if (escrito.length < Juego.LARGO || partida.fase === 'fin' || bloqueado()) return;
    if (partida.fase === 'secreto' && enLinea()) {
      const p = partida, secreto = escrito;
      escrito = '';
      await Sala.elegirSecreto(p, secreto);
      if (p === partida) sincronizar(true);
      return;
    }
    if (partida.fase === 'secreto') {
      partida.secretos[partida.turno] = escrito;
      escrito = '';
      if (!contraMaquina() && partida.turno === 0) partida.turno = 1;
      else { partida.fase = 'juego'; partida.turno = partida.inicia; }
      guardar();
      pintar();
      programarMaquina();
      return;
    }
    if (partida.historiales[partida.turno].some(h => h.intento === escrito)) {
      aviso = `Ya probaste el ${escrito}. Intenta con otro.`;
      return pintar();
    }
    if (enLinea()) {
      partida.sala.pendiente = escrito;
      escrito = ''; notando = false;
      return sincronizar(true);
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

  function textoEstado() {
    const p = partida, nombre = p.nombres[p.turno];
    if (p.fase === 'secreto') {
      if (privada()) return 'Elige tu número secreto: cuatro dígitos diferentes.';
      return `${nombre}, elige tu número secreto sin que ${p.nombres[1 - p.turno]} mire la pantalla.`;
    }
    if (p.fase === 'espera') return `Tu número es ${p.secretos[0]}. ${p.sala.rival ? `Falta que ${p.nombres[1]} elija el suyo.` : 'Falta que tu oponente entre a la sala.'}`;
    if (p.fase === 'fin') {
      const n = p.historiales[0].length;
      if (enLinea()) {
        const s = p.sala, suyo = s.verificacion ? ` El número de ${p.nombres[1]} era ${p.secretos[1] || 'inválido'}.` : '';
        const trampa = s.verificacion === 'trampa' ? ' Atención: ese número no coincide con las pistas o con el que registró al empezar.' : '';
        const otra = s.rivalRonda > s.ronda ? ` ${p.nombres[1]} quiere la revancha.` : '';
        const quien = p.ganador === 'empate' ? '¡Empate' : p.ganador === 0 ? '¡Ganaste' : `Ganó ${p.nombres[1]}`;
        return `${quien} en ${plural(n, 'intento')}${p.ganador === 1 ? '.' : '!'}${suyo}${trampa}${otra}`;
      }
      if (p.ganador === 'empate') return `¡Empate! Los dos acertaron en ${plural(n, 'intento')}.`;
      if (!contraMaquina()) return `¡Ganó ${p.nombres[p.ganador]} en ${plural(n, 'intento')}!`;
      return p.ganador === 0 ? `¡Ganaste! Descubriste el ${p.secretos[1]} en ${plural(n, 'intento')}.`
        : `Ganó la máquina en ${plural(n, 'intento')}. Su número era ${p.secretos[1]}.`;
    }
    const turno = enLinea() ? (p.sala.pendiente ? `Enviaste ${p.sala.pendiente}. Esperando la pista…` : p.turno ? `Le toca a ${nombre}.` : 'Te toca.')
      : juegaMaquina() ? 'La máquina está pensando…' : contraMaquina() ? 'Te toca.' : `Le toca a ${nombre}.`;
    return `${aviso} ${turno}`.trim();
  }

  function pintar() {
    const p = partida, secreto = p.fase === 'secreto' || p.fase === 'espera', fin = p.fase === 'fin';
    $('partida').classList.toggle('sin-cuaderno', secreto);
    $('cuaderno').hidden = secreto;
    $('estado').textContent = textoEstado();
    $('marcador').textContent = `${p.nombres[0]} ${p.victorias[0]} – ${p.victorias[1]} ${p.nombres[1]}`
      + (contraMaquina() ? ` (${NIVELES[p.nivel]})` : '');
    enlace.pintar(p.sala);
    $('entrada').hidden = fin || p.fase === 'espera';
    // La revancha espera a que llegue el número del rival, para poder verificarlo.
    $('revancha').setAttribute('aria-disabled', enLinea() && !p.sala.verificacion);
    $('final').hidden = !fin;

    for (const j of [0, 1]) {
      $(`titulo-${j}`).textContent = privada() && j === 0 ? 'Tus intentos' : `Intentos de ${j && contraMaquina() ? 'la máquina' : p.nombres[j]}`;
      $(`titulo-${j}`).parentElement.classList.toggle('activa', !fin && p.turno === j);
      // Cada página muestra el número que ese jugador intenta descubrir.
      const visible = (fin && p.secretos[1 - j]) || (privada() && j === 1);
      $(`secreto-${j}`).textContent = (privada() && j === 1 ? 'Tu número: ' : 'Buscado: ') + (visible ? p.secretos[1 - j] : '????');
      const lista = $(`lista-${j}`);
      lista.replaceChildren(...p.historiales[j].map(h => {
        const li = document.createElement('li');
        li.className = 'jugada' + (h.fijas === Juego.LARGO ? ' gana' : '');
        const num = document.createElement('span');
        num.textContent = h.intento;
        const pista = document.createElement('em');
        const f = document.createElement('i'), c = document.createElement('i');
        f.className = 'f'; f.textContent = `${h.fijas}F`; f.title = plural(h.fijas, 'fija');
        c.className = 'p'; c.textContent = `${h.picas}P`; c.title = plural(h.picas, 'pica');
        f.style.fontStyle = c.style.fontStyle = 'normal';
        pista.append(f, ' ', c);
        li.append(num, pista);
        return li;
      }));
      lista.scrollTop = lista.scrollHeight;
    }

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
    // Entre dos personas las notas quedarían a la vista del rival.
    $('notas').hidden = secreto || !privada();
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
    if (!enLinea()) return nueva({ ...partida, inicia: 1 - partida.inicia });
    if (!partida.sala.verificacion) return;
    limpiarEntrada();
    Sala.nuevaRonda(partida);
    sincronizar(true);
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
