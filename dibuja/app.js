{
  const $ = id => document.getElementById(id);
  const PARTE = 300;         // puntos por trazo; los más largos se parten para enviarlos rápido
  const CADA = 130;          // milisegundos entre envíos mientras se dibuja
  let color = 0, grosor = 0, dibujando = false, ultimo = null, porEnviar = -1, envio = 0;
  let mensajesPintados = '';

  Menu.montar({ cantidades: [2, 3, 4, 5, 6, 7, 8], modos: ['linea'] });
  const crear = (etiqueta, texto, clase = '') => Object.assign(document.createElement(etiqueta), { textContent: texto, className: clase });

  const mesa = () => Sala.ver(app.partida());
  const dibujoYo = m => m?.dibuja >= 0 && m.dibuja === app.yo();
  // Dibujo del turno, si ya se conoce alguno.
  function dibujo(m) {
    const p = app.partida(), d = dibujoYo(m) ? p.propio : p.ajenos[m?.dibuja];
    return d?.serie === m?.serie ? d : null;
  }
  const pintarLienzo = m => Lienzo.pintar($('lienzo'), dibujo(m)?.trazos || []);

  function pintar(m, p) {
    const { fase } = m || {}, dibujo_ = dibujoYo(m), acabo = ['resultado', 'fin'].includes(fase);
    // Las opciones las saca quien dibuja, para que nadie más las reciba.
    if (fase === 'elegir' && dibujo_ && p.privado?.serie !== m.serie) {
      p.privado = { serie: m.serie, opciones: Juego.opciones(), palabra: '' };
      p.propio = { serie: m.serie, edicion: 0, trazos: [] };
      app.guardar();
    }
    const palabra = acabo ? m.palabra : dibujo_ && p.privado?.serie === m.serie ? p.privado.palabra : '';
    const conVista = fase === 'dibujar' && !dibujo_;
    $('titulo').textContent = conVista ? m.vista : palabra ? (dibujo_ && !acabo ? `Dibuja: ${palabra}` : `Era: ${palabra}`) : m?.ronda ? `Dibujo ${m.ronda} de ${m.total}` : '';
    $('titulo').classList.toggle('vista', conVista);
    $('titulo').setAttribute('aria-label', conVista ? `${m.vista.replace(/ /g, '').length} letras: ${[...m.vista].map(c => c === '_' ? 'falta' : c).join(' ')}` : $('titulo').textContent);

    pintarLienzo(m);
    const activo = fase === 'dibujar' && dibujo_, tapado = !(fase === 'dibujar' || (acabo && m.palabra));
    if (!activo) dibujando = false;
    $('lienzo').classList.toggle('activo', activo);
    $('herramientas').hidden = !activo;
    $('tapa').hidden = !tapado;
    $('aviso').textContent = fase === 'elegir' ? (dibujo_ ? 'Elige qué dibujar' : `${app.nombreDe(m.dibuja)} está eligiendo qué dibujar…`) : 'Aquí aparece el dibujo.';
    const opciones = fase === 'elegir' && dibujo_ ? p.privado.opciones : [];
    if ($('opciones-palabra').dataset.id !== opciones.join()) {
      $('opciones-palabra').dataset.id = opciones.join();
      $('opciones-palabra').replaceChildren(...opciones.map(x => {
        const b = crear('button', x);
        b.onclick = () => {
          if (mesa().fase !== 'elegir') return;
          p.privado.palabra = x;
          app.hacer({ t: 'elegir', palabra: x });
        };
        return b;
      }));
    }

    const adivino = fase === 'dibujar' && !dibujo_ && !m.aciertos.includes(app.yo());
    if (adivino && $('decir').hidden) $('texto').value = '';
    $('decir').hidden = !adivino;
    pintarMensajes(m?.mensajes || []);

    $('puntos').hidden = !m?.ronda;
    if (m) Menu.pintarTarjetas(m.puntos.map((puntos, j) => ({ nombre: app.nombreDe(j), puntos, activa: !m.equipo && m.ganadores.includes(j),
      detalle: acabo ? `+${m.ganados[j]}` : j === m.dibuja ? 'Dibuja' : m.aciertos.includes(j) ? '¡Adivinó!' : '' })));
  }
  function pintarMensajes(lista) {
    const id = JSON.stringify(lista);
    if (id === mensajesPintados) return;
    mensajesPintados = id;
    // El más reciente va arriba, junto al campo de texto.
    $('mensajes').replaceChildren(...lista.toReversed().map(({ j, texto, acierto, casi }) => {
      const li = crear('li', '', `j${j}${acierto ? ' acierto' : ''}`), mio = j === app.yo();
      if (acierto) li.textContent = mio ? '¡Adivinaste!' : `¡${app.nombreDe(j)} adivinó!`;
      else li.append(crear('b', app.nombreDe(j)), `: ${texto}`, casi && mio ? ' (¡casi!)' : '');
      return li;
    }));
  }

  function estado(m) {
    if (m.fase === 'fin') return m.equipo ? `Lograron ${m.logradas} de ${m.total} dibujos y sumaron ${m.puntos[0]} puntos juntos.` : app.ganador(m);
    if (m.fase === 'elegir') return dibujoYo(m) ? 'Te toca dibujar.' : '';
    if (m.fase === 'dibujar') return dibujoYo(m) ? 'Dibuja sin escribir letras ni números.' : m.aciertos.includes(app.yo()) ? '¡Muy bien! Faltan los demás.' : 'Escribe qué es, las veces que quieras.';
    if (!m.palabra) return `${app.nombreDe(m.dibuja)} no alcanzó a elegir.`;
    return !m.aciertos.length ? 'Nadie adivinó.' : m.equipo ? '¡Lo lograron!' : `${m.aciertos.length > 1 ? 'Adivinaron' : 'Adivinó'} ${app.nombres(m.aciertos)}.`;
  }

  const app = AppMesa({ juego: 'dibuja', pintar, estado,
    alSuelto: ({ clave, ...m }) => {
      // Trazo que otro jugador está haciendo. Si se pierde, llega después con su estado completo.
      const p = app.partida(), j = p.sala.asientos.findIndex(a => a.clave === clave);
      if (j < 0) return;
      if (!m.edicion && !m.i && !(p.ajenos[j]?.serie >= m.serie) && Number.isInteger(m.serie)) p.ajenos[j] = { serie: m.serie, edicion: 0, trazos: [] };
      if (Juego.sumarTrazo(p.ajenos[j], m) && mesa()?.dibuja === j) pintarLienzo(mesa());
    },
    leerOpciones: () => {
      const numero = nombre => Number(document.querySelector(`[name=${nombre}]:checked`).value);
      return { vueltas: numero('vueltas'), tiempo: numero('tiempo') };
    } });

  // ---- Dibujar ----
  function enviarTrazo() {
    clearTimeout(envio);
    envio = 0;
    const d = app.partida().propio, trazo = d?.trazos[porEnviar];
    if (trazo) app.enlace.enviarSuelto({ serie: d.serie, edicion: d.edicion, i: porEnviar, trazo });
    porEnviar = -1;
  }
  function empezarTrazo(d, puntos, sigue) {
    if (porEnviar >= 0) enviarTrazo();
    d.trazos.push({ c: color, g: grosor, p: puntos, ...(sigue && { sigue }) });
  }
  function agregarPunto(e) {
    const d = app.partida().propio, [x, y] = Lienzo.punto($('lienzo'), e), t = d.trazos.at(-1);
    if (Math.hypot(x - ultimo[0], y - ultimo[1]) < 4) return;
    const p = Lienzo.codificar(x, y);
    if (t.p.length >= PARTE * 4) empezarTrazo(d, t.p.slice(-4) + p, true); else t.p += p;
    ultimo = [x, y];
  }
  function programarEnvio() {
    porEnviar = app.partida().propio.trazos.length - 1;
    envio ||= setTimeout(enviarTrazo, CADA);
  }
  $('lienzo').onpointerdown = e => {
    const m = mesa(), d = dibujo(m);
    if (m?.fase !== 'dibujar' || !dibujoYo(m) || !d || d.trazos.length >= 590 || dibujando) return;
    e.preventDefault();
    $('lienzo').setPointerCapture(e.pointerId);
    dibujando = true;
    ultimo = Lienzo.punto($('lienzo'), e);
    empezarTrazo(d, Lienzo.codificar(...ultimo));
    programarEnvio();
    pintarLienzo(m);
  };
  $('lienzo').onpointermove = e => {
    if (!dibujando) return;
    for (const x of e.getCoalescedEvents?.() || [e]) agregarPunto(x);
    programarEnvio();
    pintarLienzo(mesa());
  };
  $('lienzo').onpointerup = $('lienzo').onpointercancel = () => {
    if (!dibujando) return;
    dibujando = false;
    enviarTrazo();
    app.guardar();
  };
  function editar(cambio) {
    const m = mesa(), d = dibujo(m);
    if (!dibujoYo(m) || !d?.trazos.length || dibujando) return;
    cambio(d.trazos);
    d.edicion++;
    porEnviar = -1;
    app.actualizar();
  }
  $('deshacer').onclick = () => editar(t => { while (t.pop()?.sigue); });
  $('limpiar').onclick = () => editar(t => { t.length = 0; });

  function botones(caja, lista, alElegir, vestir) {
    const pintarElegido = k => [...caja.children].forEach((b, i) => b.setAttribute('aria-pressed', i === k));
    caja.append(...lista.map(([nombre, valor], i) => {
      const b = crear('button', '');
      b.setAttribute('aria-label', nombre);
      b.title = nombre;
      vestir(b, valor);
      b.onclick = () => { alElegir(i); pintarElegido(i); };
      return b;
    }));
    pintarElegido(0);
  }
  botones($('colores'), Lienzo.COLORES, i => { color = i; }, (b, tono) => b.style.setProperty('--tono', tono));
  botones($('grosores'), Lienzo.GROSORES, i => { grosor = i; }, (b, ancho) => {
    const i = document.createElement('i');
    i.style.width = i.style.height = `${Math.round(5 + ancho / 2)}px`;
    b.append(i);
  });

  $('decir').onsubmit = e => {
    e.preventDefault();
    const texto = $('texto').value.trim();
    $('texto').value = '';
    $('texto').focus();
    if (Palabras.clave(texto)) app.hacer({ t: 'decir', texto });
  };
  app.iniciar();
}
