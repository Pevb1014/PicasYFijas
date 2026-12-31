{
  const $ = id => document.getElementById(id);
  const CLAVE = 'batalla-naval';
  const NIVELES = { facil: 'fácil', normal: 'normal', dificil: 'difícil' };
  const { N, LARGOS, NOMBRES } = Juego;

  // Partida: { modo, nivel, jugadores: 2 o 3, nombres, inicia, turno, fase: 'secreto'|'espera'|'juego'|'fin',
  //            secretos (flotas), jugadas (ver juego.js), ganadores, victorias, sala (solo en línea) }
  let partida = Menu.leer(CLAVE, p => ['secreto', 'espera', 'juego', 'fin'].includes(p.fase) && p.turno < p.jugadores
    && p.secretos.length === p.jugadores && p.jugadas.every(g => g.pistas.length === p.jugadores && Array.isArray(g.contra))
    && (p.modo === 'linea' || p.fase === 'secreto' || p.secretos.every(Juego.flotaValida)));
  let flota = Juego.flotaAlAzar(); // la que se está colocando
  let elegido = 0;                 // barco que se está moviendo
  let mira = -1;                   // celda apuntada
  let grande = -1;                 // jugador cuyo mar se ve en grande
  let aviso = '';
  let reloj = 0;

  Menu.montar({ cantidades: [2, 3] });
  const enlace = Menu.crearEnlace({ juego: 'batalla-naval', partida: () => partida, Sala,
    alCambiar: () => { guardar(); pintar(); verificar(); },
    pintar: () => pintar() });
  const guardar = () => Menu.guardar(CLAVE, partida);

  const contraMaquina = () => partida.modo === 'maquina';
  const enLinea = () => partida.modo === 'linea';
  // Jugador de este dispositivo, o -1 si lo comparten.
  const yo = () => enLinea() ? Asientos.yo(partida.sala) : contraMaquina() ? 0 : -1;
  const nombreDe = j => Menu.nombreDe(partida.nombres, j, yo());
  const enCurso = () => partida.jugadas.length > 0 && !Juego.completa(partida.jugadas.at(-1));
  const puedoDisparar = () => partida.fase === 'juego' && !enCurso() && (yo() < 0 || partida.turno === yo());

  function prepararFlota() { flota = Juego.flotaAlAzar(); elegido = 0; mira = -1; aviso = ''; }

  function nueva({ modo, nivel, nombres, jugadores, inicia = 0, victorias = Array(jugadores).fill(0) }) {
    prepararFlota();
    partida = { modo, nivel, jugadores, nombres, inicia, victorias, turno: 0, fase: 'secreto',
      secretos: Array.from({ length: jugadores }, (_, j) => j && modo === 'maquina' ? Juego.flotaAlAzar() : ''), jugadas: [], ganadores: [] };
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
    mira = -1;
    $('inicio').hidden = true;
    $('partida').hidden = false;
    if (enLinea()) { enlace.conectar(); verificar(); }
    pintar();
    programarMaquina();
    scrollTo(0, 0);
  }
  // Al terminar en línea, comprueba la flota que reveló el rival.
  async function verificar() {
    const p = partida;
    if (enLinea() && await Sala.verificar(p) && p === partida) { guardar(); pintar(); }
  }
  function programarMaquina() {
    clearTimeout(reloj);
    if (contraMaquina() && partida.fase === 'juego' && partida.turno > 0) {
      // Si ya hundieron a la persona, las máquinas terminan más rápido.
      reloj = setTimeout(() => disparar(Juego.jugarMaquina(Juego.maresDe(partida, partida.turno), partida.nivel)), Juego.aFlote(partida, 0) ? 900 : 300);
    }
  }
  function disparar(celda) {
    if (!Juego.intentoValido(partida, celda)) return;
    Juego.registrar(partida, celda);
    mira = -1;
    if (enLinea()) return enlace.sincronizar();
    guardar();
    pintar();
    programarMaquina();
  }

  // ---- Colocar la flota ----
  function mover(fila, col, dir) {
    const lista = Juego.barcos(flota), { largo } = lista[elegido];
    // Si no cabe, se corre hasta el borde.
    if (dir === 'h') col = Math.min(col, N - largo); else fila = Math.min(fila, N - largo);
    lista[elegido] = { fila, col, dir };
    const nuevaFlota = Juego.comoTexto(lista);
    if (Juego.flotaValida(nuevaFlota)) { flota = nuevaFlota; aviso = ''; }
    else aviso = 'Ahí queda encima de otro barco. Prueba en otro lugar.';
    pintar();
  }
  function tocarFlota(celda) {
    const i = Juego.barcos(flota).findIndex(b => b.celdas.includes(celda));
    if (i >= 0) { elegido = i; aviso = ''; return pintar(); }
    mover(Math.floor(celda / N), celda % N, Juego.barcos(flota)[elegido].dir);
  }
  async function confirmarFlota() {
    const p = partida;
    if (p.fase !== 'secreto') return;
    if (enLinea()) {
      await Sala.elegirSecreto(p, flota);
      if (p === partida) enlace.sincronizar();
      return;
    }
    p.secretos[p.turno] = flota;
    prepararFlota();
    if (!contraMaquina() && p.turno < p.jugadores - 1) p.turno++;
    else { p.fase = 'juego'; p.turno = p.inicia; }
    guardar();
    pintar();
    programarMaquina();
  }

  // ---- Pantalla ----
  const coordenada = c => `${'ABCDEFGHIJ'[Math.floor(c / N)]}${c % N + 1}`;

  function textoDisparo(g) {
    const mio = g.autor === yo(), quien = mio ? 'Disparaste' : `${nombreDe(g.autor)} disparó`, donde = `${quien} a ${coordenada(g.intento)}`;
    if (partida.jugadores > 2) {
      const quedoFuera = j => !Juego.aFlote(partida, j) && Juego.recibidos(partida, j).at(-1).celda === g.intento;
      return `${donde}. ${g.contra.map(j => {
        const { r, barco } = g.pistas[j];
        return `${nombreDe(j)}: ${r === 'agua' ? 'agua' : r === 'tocado' ? '¡tocado!' : `¡hundido un barco de ${barco.length}!${quedoFuera(j) ? ' Toda su flota se hundió.' : ''}`}`;
      }).join('. ')}`;
    }
    const { r, barco } = g.pistas[1 - g.autor];
    const que = r === 'agua' ? 'agua' : r === 'tocado' ? '¡tocado!' : `¡hundió un barco de ${barco.length}!`;
    return `${donde}: ${mio && r === 'hundido' ? `¡hundiste un barco de ${barco.length}!` : que}`;
  }
  function textoEstado() {
    const p = partida, nombre = nombreDe(p.turno);
    if (p.fase === 'secreto') {
      if (aviso) return aviso;
      const quien = p.modo === 'local' ? `${nombre}, acomoda tu flota sin que nadie mire. ` : '';
      return `${quien}Toca un barco y luego la celda donde lo quieres. Elegido: ${NOMBRES[elegido]}, de ${LARGOS[elegido]}.`;
    }
    if (p.fase === 'espera') return Asientos.completa(p.sala)
      ? `Tu flota está lista. Falta la de ${Menu.enumerar(p.sala.asientos.flatMap((a, j) => j === yo() || p.sala.compromisos[a.clave] ? [] : [nombreDe(j)]))}.`
      : `Tu flota está lista. ${p.jugadores > 2 ? 'Faltan rivales por' : 'Falta que tu rival'} ${p.jugadores > 2 ? 'entrar' : 'entre'} a la sala.`;
    if (p.fase === 'fin') {
      const [g] = p.ganadores, disparos = Juego.propias(p, g).length;
      let extra = '';
      if (enLinea()) {
        const listos = Asientos.adelantados(p.sala);
        if (Sala.tramposos(p).length) extra += ` Atención: la flota de ${Menu.enumerar(Sala.tramposos(p))} no coincide con sus respuestas o con la que registró al empezar.`;
        if (listos.length) extra += ` ${Menu.enumerar(listos)} ya está en la revancha.`;
      }
      return `${g === yo() ? '¡Ganaste' : `¡Ganó ${nombreDe(g)}`} con ${disparos} disparos!${extra}`;
    }
    if (enCurso()) return `Disparo a ${coordenada(p.jugadas.at(-1).intento)}. Esperando la respuesta…`;
    const ultima = p.jugadas.at(-1), otra = ultima?.autor === p.turno ? ' otra vez' : '';
    const turno = p.turno === yo() ? `Te toca${otra}: elige una celda y dispara.` : contraMaquina() ? `${nombre} está apuntando…` : `Le toca${otra} a ${nombre}.`;
    const fuera = p.jugadores > 2 && yo() >= 0 && !Juego.aFlote(p, yo()) ? `Hundieron toda tu flota.${enLinea() ? ' No cierres la página: hace falta para terminar la partida.' : ''} ` : '';
    return `${ultima ? `${textoDisparo(ultima)}. ` : ''}${fuera}${turno}`.replace(/([!.])\./g, '$1');
  }

  // celdas[c] = clases de cada celda. `tocable` usa botones; si no, solo dibuja.
  // figuras: los barcos que se dibujan encima (ver figuras.js).
  function pintarMar(contenedor, celdas, tocable, figuras = []) {
    if (!contenedor.children.length) {
      const rotulo = t => Object.assign(document.createElement('span'), { textContent: t });
      contenedor.append(rotulo(''), ...Array.from({ length: N }, (_, i) => rotulo(i + 1)));
      celdas.forEach((_, c) => {
        if (c % N === 0) contenedor.append(rotulo('ABCDEFGHIJ'[c / N]));
        const e = document.createElement(tocable ? 'button' : 'div');
        e.dataset.celda = c;
        contenedor.append(e);
      });
    }
    const id = JSON.stringify(figuras);
    if (contenedor.dataset.figuras !== id) {
      contenedor.dataset.figuras = id;
      contenedor.querySelectorAll('.figura').forEach(e => e.remove());
      contenedor.append(...figuras.map(Figuras.crear));
    }
    for (const e of contenedor.querySelectorAll('[data-celda]')) {
      const clases = celdas[e.dataset.celda];
      e.className = `celda ${clases.join(' ')}`;
      const que = ['hundido', 'tocado', 'agua', 'barco'].find(x => clases.includes(x)) || 'sin disparar';
      e.setAttribute('aria-label', `${coordenada(Number(e.dataset.celda))}: ${que}`);
    }
  }
  // Mar del jugador j, con los disparos que recibió y, si se puede ver, su flota.
  function marDe(j, visible) {
    const p = partida, celdas = Array.from({ length: N * N }, () => []);
    if (visible && p.secretos[j]) for (const b of Juego.barcos(p.secretos[j])) b.celdas.forEach(c => celdas[c].push('barco'));
    const lista = Juego.recibidos(p, j), hundidas = lista.flatMap(d => d.barco || []);
    for (const d of lista) celdas[d.celda].push(hundidas.includes(d.celda) ? 'hundido' : d.r);
    if (lista.length) celdas[lista.at(-1).celda].push('ultima');
    return celdas;
  }

  // Barcos a la vista en el mar del jugador j: todos si se puede ver su flota, o solo los hundidos.
  function barcosDe(j, visible) {
    const hundidos = Juego.recibidos(partida, j).flatMap(d => d.barco ? [d.barco] : []);
    if (visible && partida.secretos[j]) return Juego.barcos(partida.secretos[j]).map(({ celdas }, tipo) => ({ tipo, celdas,
      clase: hundidos.some(b => b.includes(celdas[0])) ? 'hundida' : '' }));
    // Hay dos barcos de 3: el primero que se hunde se dibuja como crucero y el otro, como submarino.
    return hundidos.map((celdas, i) => ({ celdas, clase: 'hundida',
      tipo: LARGOS.indexOf(celdas.length) + hundidos.slice(0, i).filter(b => b.length === celdas.length).length }));
  }

  function pintar() {
    const p = partida, colocando = p.fase === 'secreto', espera = p.fase === 'espera', fin = p.fase === 'fin';
    enlace.pintar();
    $('estado').textContent = textoEstado();
    $('marcador').textContent = p.victorias.some(Boolean) ? `Ganadas: ${p.victorias.map((v, j) => `${nombreDe(j)} ${v}`).join(', ')}`
      : contraMaquina() ? `Nivel ${NIVELES[p.nivel]}` : enLinea() ? `Sala ${p.sala.codigo}` : '';
    $('colocar').hidden = !colocando;
    $('final').hidden = !fin;
    $('revancha').setAttribute('aria-disabled', enLinea() && !Sala.verificada(p));
    if (!puedoDisparar()) mira = -1;
    $('disparar').hidden = p.fase !== 'juego';
    $('disparar').textContent = mira < 0 ? 'Disparar' : `Disparar a ${coordenada(mira)}`;
    $('disparar').setAttribute('aria-disabled', mira < 0);
    $('principal').classList.toggle('activo', colocando || puedoDisparar());
    $('secundaria').hidden = colocando || espera;

    if (colocando || espera) {
      const celdas = Array.from({ length: N * N }, () => []), figuras = [];
      Juego.barcos(espera ? p.sala.secreto : flota).forEach((b, i) => {
        b.celdas.forEach(c => celdas[c].push('barco'));
        figuras.push({ tipo: i, celdas: b.celdas, clase: colocando && i === elegido ? 'elegida' : '' });
      });
      $('titulo-principal').textContent = p.modo === 'local' ? `Flota de ${nombreDe(p.turno)}` : 'Tu flota';
      return pintarMar($('mar-principal'), celdas, true, figuras);
    }
    // Primero, el mar al que se dispara desde este dispositivo; después, los otros.
    const quien = yo() < 0 ? p.turno : yo(), todos = p.secretos.map((_, j) => j);
    const objetivos = fin ? todos.filter(j => j !== quien) : Juego.rivales(p, quien);
    if (!objetivos.includes(grande)) [grande] = objetivos;
    const alcanzados = mira >= 0 ? Juego.alcanza(p, quien, mira) : [];
    const mar = (caja, j, tocable) => {
      const visible = fin || j === yo(), celdas = marDe(j, visible);
      if (alcanzados.includes(j)) celdas[mira].push('mira');
      pintarMar(caja, celdas, tocable, barcosDe(j, visible));
    };
    const titulo = j => `${j === yo() ? 'Tu mar' : `Mar de ${nombreDe(j)}`}: ${Juego.aFlote(p, j) ? `${Juego.hundidos(p, j)} de ${LARGOS.length} hundidos` : 'toda la flota hundida'}`;
    $('titulo-principal').textContent = titulo(grande);
    mar($('mar-principal'), grande, true);

    const caja = $('secundaria'), otros = todos.filter(j => j !== grande);
    if (caja.children.length !== otros.length) caja.replaceChildren(...otros.map(() => {
      const e = document.createElement('div'), m = document.createElement('div');
      m.className = 'hoja mar';
      e.append(document.createElement('h2'), m, Object.assign(document.createElement('button'), { className: 'suave', textContent: 'Ver en grande' }));
      return e;
    }));
    otros.forEach((j, i) => {
      const [h, m, b] = caja.children[i].children;
      h.textContent = titulo(j);
      mar(m, j, false);
      b.hidden = !objetivos.includes(j);
      caja.children[i].onclick = b.hidden ? null : () => { grande = j; pintar(); };
    });
  }

  $('mar-principal').onclick = e => {
    const celda = Number(e.target.closest('[data-celda]')?.dataset.celda ?? -1);
    if (celda < 0) return;
    if (partida.fase === 'secreto') return tocarFlota(celda);
    if (!puedoDisparar() || !Juego.intentoValido(partida, celda)) return;
    // El primer toque apunta y el segundo dispara, para no fallar con el dedo.
    if (celda === mira) return disparar(celda);
    mira = celda;
    pintar();
  };
  $('disparar').onclick = () => { if (mira >= 0) disparar(mira); };
  $('girar').onclick = () => {
    const b = Juego.barcos(flota)[elegido];
    mover(b.fila, b.col, b.dir === 'h' ? 'v' : 'h');
  };
  $('azar').onclick = () => { flota = Juego.flotaAlAzar(); aviso = ''; pintar(); };
  $('listo').onclick = confirmarFlota;
  $('salir').onclick = $('otra').onclick = mostrarInicio;
  $('continuar').onclick = mostrarPartida;
  $('revancha').onclick = () => {
    if (!enLinea()) return nueva({ ...partida, inicia: (partida.inicia + 1) % partida.jugadores });
    if (!Sala.verificada(partida)) return;
    prepararFlota();
    Sala.nuevaRonda(partida);
    enlace.sincronizar();
  };

  {
    const celdas = Array.from({ length: N * N }, () => []);
    for (const c of [22, 23, 24]) celdas[c].push('tocado');
    for (const c of [57, 67]) celdas[c].push('hundido');
    for (const c of [8, 12, 34, 45, 51, 76, 83, 98]) celdas[c].push('agua');
    pintarMar($('muestra'), celdas, false, [{ tipo: 4, celdas: [57, 67], clase: 'hundida' }]);
  }

  Menu.iniciar({
    alElegir: o => {
      if (o.modo !== 'linea') return nueva(o);
      prepararFlota();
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
