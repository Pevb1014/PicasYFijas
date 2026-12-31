{
  const $ = id => document.getElementById(id);
  const CADUCA = 15 * 60000, SIN_LLEGAR = 25000;
  const crear = (etiqueta, texto = '', clase = '') => Object.assign(document.createElement(etiqueta), { textContent: texto, className: clase });

  let etapa = '';     // lo que hace este dispositivo: '', cargando, oyendo, permiso, grabando, procesando o revisar
  let turno = '';     // turno al que corresponde `etapa`
  let clip = null;    // grabación hecha y sin enviar
  let aviso = '', desde = 0, empezo = 0, armada = '', repartida = '', sonando = '', lista = 0;
  const versiones = new Map(); // versiones distorsionadas ya calculadas

  Menu.montar({ cantidades: [3, 4, 5, 6, 7, 8], modos: ['linea', 'local'] });
  const mesa = () => Sala.ver(app.partida());
  const claveDe = j => app.partida().sala.asientos[j]?.clave;
  const enLinea = () => app.partida().modo === 'linea';
  const turnoDe = m => `${m.marca}-${m.turno}`;
  // Si este dispositivo es el del turno. En multijugador local, cuando la persona dice que ya lo tiene.
  const soy = m => enLinea() ? Juego.actor(m) === app.yo() : app.partida().privado?.soy === turnoDe(m);

  let almacen = null;
  try { almacen = sessionStorage; } catch { /* solo en memoria */ }
  const entregas = Entregas({ almacen,
    enviarA: (clave, m) => app.enlace.enviarA(clave, m),
    emitir: m => app.enlace.enviarSuelto(m),
    puedeDar: (id, clave) => { const m = mesa(), j = app.partida().sala.asientos.findIndex(a => a.clave === clave); return Boolean(m && j >= 0 && Juego.puedeOir(m, id, j)); } });
  const borrar = marca => { entregas.borrar(marca); versiones.clear(); };

  // ---- Pantalla ----
  function pintar(m) {
    $('puntos').hidden = true;
    $('escena').hidden = !m || m.fase === 'fin';
    $('revelacion').hidden = m?.fase !== 'fin';
    $('cadena').hidden = !m || m.fase === 'fin';
    $('titulo').textContent = !m ? '' : m.fase === 'fin' ? `Ronda ${m.ronda}` : `Turno ${Math.min(m.turno + 1, m.orden.length)} de ${m.orden.length}`;
    if (!m) return;
    if (turno !== turnoDe(m)) {
      if (turno && !turno.startsWith(`${m.marca}-`)) borrar(m.marca);
      if (!['', 'oyendo'].includes(etapa)) Sonido.cancelar();
      turno = turnoDe(m); etapa = ''; clip = null; aviso = ''; desde = Date.now();
    }
    if (m.fase === 'fin') return pintarFinal(m);

    $('cadena').replaceChildren(...m.orden.map((j, i) => {
      const li = crear('li', app.nombreDe(j), `j${j}`), grabo = m.tramos.some(t => t.j === j), paso = m.saltados.includes(j);
      li.classList.add(i === m.turno && m.fase !== 'previa' ? 'ahora' : grabo ? 'hecho' : paso ? 'paso' : 'falta');
      if (i === m.turno) li.setAttribute('aria-current', 'step');
      li.append(crear('small', grabo ? 'Grabó' : paso ? 'No grabó' : i !== m.turno || m.fase === 'previa' ? '' : etapa === 'oyendo' || ['escuchar', 'oyendo'].includes(m.fase) ? 'Escucha' : m.fase === 'pensar' ? 'Piensa' : 'Graba'));
      return li;
    }));

    const mio = soy(m), escucha = mio && m.fase === 'escuchar', graba = mio && m.fase === 'grabar', lee = graba && m.fuente < 0;
    const oyo = app.partida().privado?.oyo === turnoDe(m), frase = lee ? (Sala.manda(app.partida()) ? app.partida().mesa.frase : app.partida().privado?.leida === m.marca ? app.partida().privado.frase : 'Trayendo la frase…') : '';
    $('dibujo').dataset.que = etapa === 'oyendo' || (m.fase === 'oyendo' && !graba) ? 'suena' : etapa === 'grabando' ? 'graba' : '';
    $('frase').hidden = !lee;
    if ($('frase').textContent !== frase) $('frase').textContent = frase;
    $('medidor').hidden = etapa !== 'grabando';
    $('aviso').hidden = !aviso;
    if ($('aviso').textContent !== aviso) $('aviso').textContent = aviso;
    $('destapar').hidden = enLinea() || mio || !['escuchar', 'grabar'].includes(m.fase);
    $('destapar').textContent = `Soy ${app.nombreDe(Juego.actor(m))}: seguir`;
    const listo = escucha && entregas.leer(m.tramos[m.fuente].id);
    $('escuchar').hidden = !escucha || oyo;
    $('escuchar').setAttribute('aria-disabled', !listo || etapa !== '');
    $('escuchar').textContent = !listo ? 'Llegando la grabación…' : etapa === 'cargando' ? 'Preparando…' : 'Escuchar una sola vez';
    $('grabar').hidden = !graba || !['', 'permiso', 'procesando'].includes(etapa);
    $('grabar').setAttribute('aria-disabled', etapa !== '' || (lee && frase === 'Trayendo la frase…'));
    $('grabar').textContent = etapa === 'permiso' ? 'Abriendo el micrófono…' : etapa === 'procesando' ? 'Preparando…' : lee ? 'Grabar la frase' : 'Grabar lo que entendí';
    $('parar').hidden = etapa !== 'grabando';
    $('enviar').hidden = $('repetir').hidden = etapa !== 'revisar';
    $('saltar').hidden = !graba || etapa !== '';
  }

  function estado(m) {
    const quien = app.nombreDe(Juego.actor(m)), mio = soy(m);
    if (m.fase === 'fin') return m.tramos.length ? '¡Miren en qué terminó!' : 'Nadie alcanzó a grabar.';
    if (!enLinea() && !mio && ['escuchar', 'grabar'].includes(m.fase)) return `Pásale el dispositivo a ${quien}. Nadie más debe ver ni oír.`;
    if (!mio && enLinea()) return { escuchar: `${quien} va a escuchar.`, oyendo: `${quien} está escuchando…`, pensar: `${quien} trata de recordar…`, grabar: `${quien} está grabando…` }[m.fase] + (m.orden.indexOf(app.yo()) > m.turno ? ' Alista el oído, que ya vas tú.' : ' Al final oirás todo.');
    if (etapa === 'oyendo' || m.fase === 'oyendo') return 'Escucha bien, que no se repite.';
    if (m.fase === 'escuchar') return 'Oirás el mensaje una sola vez. Sube el volumen y, si usas iPhone, quita el modo silencio.';
    if (m.fase === 'pensar') return '¿Qué dijo? Recuérdalo, ya vas a grabar.';
    if (etapa === 'grabando') return 'Habla cerca del micrófono.';
    if (etapa === 'revisar') return 'Grabación lista.';
    return `${m.fuente < 0 ? (m.turno ? 'No hay ninguna grabación antes de ti: empieza tú. ' : '') + 'Lee la frase en voz alta, sin que nadie más la vea.' : 'Di lo que entendiste, aunque no tenga sentido.'} Tienes ${Juego.TOPE} segundos.`;
  }

  // ---- Escuchar y grabar ----
  async function version(tramo) {
    if (!versiones.has(tramo.id)) versiones.set(tramo.id, await Distorsion.aplicar(Codec.descomprimir(Codec.deTexto(entregas.leer(tramo.id))), Codec.FRECUENCIA, mesa().dificultad, tramo.semilla));
    return versiones.get(tramo.id);
  }
  const original = tramo => ({ muestras: Codec.descomprimir(Codec.deTexto(entregas.leer(tramo.id))), frecuencia: Codec.FRECUENCIA });
  const actuar = (m, a) => app.hacer({ ...a, marca: m.marca, turno: m.turno }, Juego.actor(m));
  const anotar = datos => { const p = app.partida(); p.privado = { ...p.privado, ...datos }; app.guardar(); };
  const cambiar = (e, texto = '') => { etapa = e; aviso = texto; app.pintar(); };

  $('destapar').onclick = () => { anotar({ soy: turnoDe(mesa()) }); app.pintar(); };
  $('escuchar').onclick = async () => {
    const m = mesa(), este = turnoDe(m), tramo = m.tramos[m.fuente];
    if (etapa || m.fase !== 'escuchar' || !soy(m) || !entregas.leer(tramo.id)) return;
    cambiar('cargando');
    let audio;
    try {
      await Sonido.despertar(); // dentro del toque
      audio = await version(tramo);
    } catch (e) { if (turno === este) cambiar('', e.message); return; }
    if (turno !== este || mesa().fase !== 'escuchar') return;
    // Queda anotado antes de sonar: recargar la página no da otra oportunidad.
    anotar({ oyo: este });
    etapa = 'oyendo'; aviso = '';
    actuar(m, { t: 'oyendo' });
    try { await Sonido.tocar(audio); } catch { /* sigue el turno igual */ }
    if (turno !== este) return;
    etapa = '';
    actuar(mesa(), { t: 'oido' });
  };

  async function grabar() {
    const m = mesa(), este = turnoDe(m);
    if (!['', 'revisar'].includes(etapa) || m.fase !== 'grabar' || !soy(m)) return;
    clip = null;
    cambiar('permiso');
    try {
      const voz = await Sonido.grabar({ tope: Juego.TOPE,
        alEmpezar: () => { empezo = Date.now(); cambiar('grabando'); contar(); },
        alNivel: x => { $('nivel').firstChild.style.transform = `scaleX(${x})`; } });
      if (turno !== este) return;
      if (!voz) return cambiar('');
      cambiar('procesando');
      clip = { texto: Codec.aTexto(Codec.comprimir(voz)), dura: voz.length / Codec.FRECUENCIA };
      cambiar('revisar');
    } catch (e) { if (turno === este) cambiar('', e.message); }
  }
  function contar() {
    const lleva = (Date.now() - empezo) / 1000;
    $('cuenta').textContent = `Quedan ${Math.max(0, Math.ceil(Juego.TOPE - lleva))} s`;
    $('avance').firstChild.style.transform = `scaleX(${Math.max(0, 1 - lleva / Juego.TOPE)})`;
  }
  function enviar() {
    const m = mesa();
    if (etapa !== 'revisar' || !clip || m.fase !== 'grabar') return;
    entregas.poner(turnoDe(m), clip.texto);
    const { texto, dura } = clip;
    etapa = ''; clip = null;
    actuar(m, { t: 'grabado', largo: texto.length, dura });
  }
  $('grabar').onclick = $('repetir').onclick = grabar;
  $('parar').onclick = () => Sonido.dejarDeGrabar();
  $('enviar').onclick = enviar;
  $('saltar').onclick = () => { if (!etapa) actuar(mesa(), { t: 'saltar' }); };

  // ---- Final ----
  function pintarFinal(m) {
    if (armada !== m.marca) {
      armada = m.marca;
      lista = Date.now();
      sonando = '';
      const boton = (id, texto) => { const b = crear('button', texto); b.type = 'button'; b.dataset.que = id; b.dataset.texto = texto; return b; };
      const filas = [crear('li', '', 'inicial')];
      filas[0].append(crear('strong', 'La frase era'), crear('q', m.frase));
      m.orden.forEach(j => {
        const li = crear('li', '', `j${j}`), k = m.tramos.findIndex(t => t.j === j), t = m.tramos[k];
        li.append(crear('strong', app.nombreDe(j)));
        if (!t) li.append(crear('span', 'No grabó'));
        else {
          li.dataset.id = t.id;
          li.append(boton(`a${k}`, 'Lo que dijo'));
          if (t.oyeron.length) li.append(boton(`b${k}`, `Lo que oyó ${app.nombres(t.oyeron)}`.replace('oyó Tú', 'oíste').replace(' (tú)', '')));
        }
        filas.push(li);
      });
      filas.forEach((li, i) => { li.style.animationDelay = `${i * 0.55}s`; });
      $('tramos').replaceChildren(...filas);
      if (enLinea() && repartida !== m.marca) {
        repartida = m.marca;
        for (const t of m.tramos) if (t.j === app.yo()) entregas.repartir(t.id); else entregas.esperar(t.id, t.largo);
      }
    }
    pintarBotones(m);
  }
  function pintarBotones(m) {
    const hay = m.tramos.filter(t => entregas.leer(t.id)), vencio = caduco(m);
    $('caduco').hidden = !vencio;
    $('todo').hidden = !hay.length;
    $('todo').textContent = sonando.startsWith('todo') ? 'Parar' : 'Oír toda la cadena';
    for (const b of $('tramos').querySelectorAll('button')) {
      const listo = Boolean(entregas.leer(m.tramos[b.dataset.que.slice(1)].id)), suena = sonando.endsWith(b.dataset.que) && sonando !== '';
      b.setAttribute('aria-disabled', !listo);
      b.setAttribute('aria-pressed', suena);
      const texto = listo ? b.dataset.texto : vencio || !enLinea() || Date.now() - lista > 40000 ? 'No disponible' : 'Llegando…';
      if (b.textContent !== texto) b.textContent = texto;
    }
  }
  async function oir(que) {
    const m = mesa(), t = m.tramos[que.slice(1)], esta = sonando;
    if (!entregas.leer(t.id)) return true;
    pintarBotones(m);
    try {
      const listo = await Sonido.despertar() && (que[0] === 'a' ? original(t) : await version(t));
      return sonando === esta && await Sonido.tocar(listo);
    } catch { return false; }
  }
  const terminar = esta => { if (sonando === esta) { sonando = ''; if (mesa()?.fase === 'fin') pintarBotones(mesa()); } };
  $('tramos').onclick = async e => {
    const que = e.target.closest('button')?.dataset.que;
    if (!que || e.target.getAttribute('aria-disabled') === 'true') return;
    const repetido = sonando === que;
    sonando = '';
    Sonido.callar();
    if (repetido) return pintarBotones(mesa());
    sonando = que;
    await oir(que);
    terminar(que);
  };
  $('todo').onclick = async () => {
    const seguia = sonando.startsWith('todo'), m = mesa();
    sonando = '';
    Sonido.callar();
    if (seguia) return pintarBotones(m);
    for (let k = 0; k < m.tramos.length; k++) {
      const esta = sonando = `todo a${k}`;
      $('tramos').querySelector(`[data-que=a${k}]`).scrollIntoView({ block: 'nearest' });
      if (!await oir(`a${k}`) || sonando !== esta) return terminar(esta);
      await new Promise(r => setTimeout(r, 500));
      if (sonando !== esta) return;
    }
    sonando = '';
    pintarBotones(m);
  };
  // Las grabaciones se borran un rato después del final, aunque la página siga abierta.
  function caduco(m) {
    const p = app.partida();
    if (p.privado?.termino !== m.marca) anotar({ termino: m.marca, hora: Date.now() });
    if (Date.now() - p.privado.hora < CADUCA) return false;
    borrar();
    return true;
  }

  // ---- Lo que pasa solo ----
  function recibir(m) {
    const p = app.partida(), t = mesa();
    if (m.t === 'frase') {
      if (m.clave === claveDe(0) && t && m.marca === t.marca && typeof m.texto === 'string') { anotar({ leida: m.marca, frase: m.texto.slice(0, 200) }); app.pintar(); }
    } else if (m.t === 'dame-frase') {
      const j = p.sala.asientos.findIndex(a => a.clave === m.clave);
      if (p.sala.anfitrion && t && j >= 0 && Juego.leeFrase(t, j)) app.enlace.enviarA(m.clave, { t: 'frase', marca: t.marca, texto: p.mesa.frase });
    } else if (entregas.recibir(m)) app.pintar();
  }
  function revisar() {
    if ($('partida').hidden || !app.partida()) return;
    const m = mesa();
    if (!m) return;
    if (m.fase === 'fin') {
      if (caduco(m)) return pintarBotones(m);
      if (enLinea()) for (const t of m.tramos) if (t.j !== app.yo()) entregas.querer(t.id, t.largo, [t.j, ...t.oyeron].filter(j => j !== app.yo()).map(claveDe));
      return pintarBotones(m);
    }
    if (etapa === 'grabando') contar();
    if (!soy(m)) return;
    const quedan = Sala.limite(app.partida()) ? Sala.limite(app.partida()) - Date.now() : Infinity;
    if (m.fase === 'escuchar' && !etapa) {
      const t = m.tramos[m.fuente];
      if (!entregas.leer(t.id)) {
        if (enLinea()) entregas.querer(t.id, t.largo, [t.j, ...t.oyeron].filter(j => j !== app.yo()).map(claveDe));
        if (!enLinea() || Date.now() - desde > SIN_LLEGAR) { desde = Date.now(); actuar(m, { t: 'perdido' }); }
      }
    }
    if (m.fase !== 'grabar') return;
    if (m.fuente < 0 && !Sala.manda(app.partida()) && app.partida().privado?.leida !== m.marca) app.enlace.enviarA(claveDe(0), { t: 'dame-frase' });
    // Si se acaba el tiempo del turno, se manda lo que haya.
    if (etapa === 'grabando' && quedan < 5000) Sonido.dejarDeGrabar();
    if (etapa === 'revisar' && quedan < 3000) enviar();
  }

  const app = AppMesa({ juego: 'telefono-roto', pintar, estado, alSuelto: recibir, alDirecto: recibir,
    alAbrir: () => {
      const m = mesa();
      borrar(m ? m.marca : null);
      turno = etapa = armada = sonando = aviso = '';
      clip = null;
    },
    alSalir: () => {
      Sonido.cancelar();
      sonando = turno = etapa = '';
      if (!app?.partida() || mesa()?.fase === 'fin') borrar();
    },
    leerOpciones: () => ({ dificultad: document.querySelector('[name=dificultad]:checked').value }) });

  setInterval(entregas.latir, 70);
  setInterval(revisar, 250);
  // Una llamada o cambiar de aplicación cortan el micrófono: se conserva lo grabado.
  document.addEventListener('visibilitychange', () => { if (document.hidden && etapa === 'grabando') Sonido.dejarDeGrabar(); });
  app.iniciar();
}
