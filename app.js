{
  const $ = id => document.getElementById(id);
  const CLAVE = 'picas-y-fijas';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };

  // Partida: { modo: 'maquina'|'dos'|'linea', nivel, nombres, inicia, turno,
  //            fase: 'secreto'|'espera'|'juego'|'fin', secretos: [mio, suyo],
  //            historiales: [[], []], victorias, notas, sala (solo en línea) }
  // historiales[j] son los intentos que hizo el jugador j.
  let partida = leer();
  let escrito = '';
  let aviso = '';
  let notando = false;
  let reloj = 0;
  let conexion = null;
  let situacion = '';
  let ultimo = null; // último estado recibido del rival

  // La partida en línea se guarda por pestaña, para poder abrir dos en un mismo navegador.
  function leer() {
    return leerDe('sessionStorage') || leerDe('localStorage');
  }
  function leerDe(almacen) {
    try {
      const p = JSON.parse(window[almacen].getItem(CLAVE));
      const historialSano = h => Array.isArray(h) && h.every(x => Juego.esValido(x.intento));
      const sana = p && ['maquina', 'dos', 'linea'].includes(p.modo) && ['secreto', 'espera', 'juego', 'fin'].includes(p.fase)
        && [0, 1].includes(p.turno) && p.historiales.length === 2 && p.historiales.every(historialSano)
        && p.secretos.length === 2 && (p.modo === 'linea' ? p.sala : p.fase === 'secreto' || p.secretos.every(Juego.esValido))
        && p.nombres.length === 2 && p.victorias.length === 2 && p.notas;
      return sana ? p : null;
    } catch { return null; }
  }
  function guardar() {
    try {
      if (enLinea()) return sessionStorage.setItem(CLAVE, JSON.stringify(partida));
      sessionStorage.removeItem(CLAVE);
      localStorage.setItem(CLAVE, JSON.stringify(partida));
    } catch { /* se juega igual sin guardar */ }
  }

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
    desconectar();
    $('partida').hidden = true;
    $('inicio').hidden = false;
    $('continuar').hidden = !partida || (partida.fase === 'fin' && !enLinea());
    ajustarFormulario();
  }
  function mostrarPartida() {
    $('inicio').hidden = true;
    $('partida').hidden = false;
    if (enLinea()) conectar();
    pintar();
    programarMaquina();
  }
  function ajustarFormulario() {
    const linea = $('modo-linea').checked, codigo = Sala.limpiarCodigo($('codigo').value);
    $('niveles').hidden = !$('modo-maquina').checked;
    $('nombres').hidden = !$('modo-dos').checked;
    $('en-linea').hidden = !linea;
    $('empezar').textContent = !linea ? 'Nueva partida' : codigo ? 'Unirme a la sala' : 'Crear sala';
    $('ayuda-linea').textContent = codigo && !Sala.codigoValido(codigo)
      ? 'El código tiene 6 letras y números. Revísalo.'
      : 'Sin código creas una sala nueva y recibes un enlace para invitar.';
  }

  const TEXTO_CONEXION = {
    conectando: 'Conectando…',
    esperando: 'Esperando a que entre tu oponente. Deja esta página abierta.',
    buscando: 'Entrando a la sala…',
    noexiste: 'No encuentro la sala. Quien la creó debe tener la página abierta. Sigo intentando…',
    perdido: 'Se perdió la conexión con tu oponente. Intento recuperarla…',
    sinservidor: 'No logro conectar. Revisa tu internet. Sigo intentando…',
    llena: 'Esta sala ya tiene dos jugadores. Vuelve al menú y crea otra.',
    incompatible: 'Este navegador no permite jugar en línea. Prueba con otro.',
  };

  function desconectar() {
    if (conexion) conexion.cerrar();
    conexion = null; ultimo = null; situacion = '';
  }
  function conectar() {
    desconectar();
    const { codigo, anfitrion } = partida.sala;
    conexion = Conexion.abrir({ codigo, anfitrion,
      estado: () => Sala.publico(partida),
      alCambiar: s => { situacion = s; pintar(); },
      alMensaje: m => {
        if (!Sala.esRival(partida, m)) return false;
        ultimo = m;
        sincronizar();
      } });
  }

  // Aplica lo último que envió el rival y, si algo cambió, lo guarda y responde.
  async function sincronizar(cambioPropio = false) {
    const p = partida;
    const jugadas = () => p.historiales[0].length + p.historiales[1].length;
    const previas = jugadas();
    const cambio = ultimo ? Sala.recibir(p, ultimo) : false;
    if (jugadas() > previas) {
      // La última jugada es de quien no tiene el turno, salvo al terminar.
      const autor = p.fase === 'fin' ? 1 - p.inicia : 1 - p.turno;
      anunciar(autor);
    }
    if (cambio || cambioPropio) {
      guardar();
      if (conexion) conexion.enviar();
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
    if (p.fase === 'espera') return `Tu número es ${p.secretos[0]}. Falta que ${p.sala.rival ? p.nombres[1] : 'tu oponente'} elija el suyo.`;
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
    const invitar = enLinea() && p.sala.anfitrion && !p.sala.rival;
    $('invitacion').hidden = !invitar;
    if (invitar) {
      $('codigo-sala').textContent = p.sala.codigo;
      $('enlace').value = enlaceSala(p.sala.codigo);
    }
    $('conexion').hidden = !enLinea() || situacion === 'conectado';
    $('conexion').textContent = situacion === 'esperando' && p.sala.rival ? TEXTO_CONEXION.perdido : TEXTO_CONEXION[situacion] || '';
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
  $('copiar').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('enlace').value);
      $('copiar').textContent = 'Enlace copiado';
      setTimeout(() => { $('copiar').textContent = 'Copiar enlace'; }, 2000);
    } catch { $('enlace').select(); }
  };
  $('enlace').onfocus = () => $('enlace').select();
  $('config').onchange = $('codigo').oninput = ajustarFormulario;
  $('config').onsubmit = e => {
    e.preventDefault();
    if ($('modo-linea').checked) return entrarEnLinea();
    history.replaceState(null, '', location.pathname + location.search);
    const modo = $('modo-dos').checked ? 'dos' : 'maquina';
    const nivel = document.querySelector('[name=nivel]:checked').value;
    const nombres = modo === 'maquina' ? ['Tú', 'Máquina']
      : [1, 2].map(n => $(`nombre-${n}`).value.trim() || `Jugador ${n}`);
    nueva({ modo, nivel, nombres });
  };
  document.addEventListener('keydown', e => {
    if ($('partida').hidden || partida.fase === 'fin' || e.target === $('enlace') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) tocar(e.key);
    else if (e.key === 'Backspace') { e.preventDefault(); borrar(); }
    else if (e.key === 'Enter' && !e.repeat && !e.target.closest('header, .acciones, #invitacion')) { e.preventDefault(); enviar(); }
  });

  const enlaceSala = codigo => `${location.href.split('#')[0]}#sala-${codigo}`;

  function entrarEnLinea() {
    const codigo = Sala.limpiarCodigo($('codigo').value);
    if (codigo && !Sala.codigoValido(codigo)) return $('codigo').focus();
    if (!window.Peer || !window.crypto?.subtle) {
      $('ayuda-linea').textContent = 'Para jugar en línea, abre el juego desde una dirección https.';
      return;
    }
    limpiarEntrada();
    const nombre = $('nombre-linea').value.trim() || (codigo ? 'Invitado' : 'Anfitrión');
    partida = Sala.crear({ codigo: codigo || Sala.nuevoCodigo(), anfitrion: !codigo, nombre });
    $('codigo').value = '';
    history.replaceState(null, '', location.pathname + location.search);
    guardar();
    mostrarPartida();
  }

  function arrancar() {
    const codigo = /^#sala-/.test(location.hash) ? Sala.limpiarCodigo(location.hash.slice(6)) : '';
    if (codigo && partida?.sala?.codigo !== codigo) {
      $('modo-linea').checked = true;
      $('codigo').value = codigo;
      mostrarInicio();
    } else if (partida && (partida.fase !== 'fin' || enLinea())) mostrarPartida();
    else mostrarInicio();
  }
  window.addEventListener('hashchange', arrancar);
  arrancar();
}
