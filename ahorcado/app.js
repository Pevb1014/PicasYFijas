{
  const $ = id => document.getElementById(id);
  const ABC = [...Juego.ABC];
  const PARTES = ['<circle cx="118" cy="50" r="14"/>', '<path d="M118 64v42"/>', '<path d="M118 76L98 90"/>', '<path d="M118 76l20 14"/>',
    '<path d="M118 106l-17 26"/>', '<path d="M118 106l17 26"/>'];
  const muneco = fallos => `<svg class="muneco" viewBox="0 0 170 160" role="img" aria-label="${fallos} de ${Juego.FALLOS} fallos">
    <path d="M15 152h70M45 152V12h73v24M45 42l28-30"/><g class="cuerpo">${PARTES.slice(0, fallos).join('')}</g></svg>`;

  // vista: letras, espacios y _ por descubrir. Al terminar, `completa` muestra en rojo las que faltaron.
  function letras(vista, completa = '') {
    const caja = document.createElement('div'), clave = Palabras.clave(completa);
    caja.className = 'letras';
    caja.setAttribute('role', 'img');
    caja.setAttribute('aria-label', [...(clave || vista)].map(c => c === '_' ? 'falta' : c).join(' '));
    let i = 0;
    for (const palabra of vista.split(' ')) {
      const grupo = document.createElement('span');
      for (const c of palabra) {
        const b = document.createElement('b');
        b.textContent = c !== '_' ? c : clave[i] || '';
        b.className = c === '_' && clave ? 'falto' : '';
        grupo.append(b);
        i++;
      }
      i++;
      caja.append(grupo);
    }
    return caja;
  }
  const crear = (etiqueta, texto, clase = '') => Object.assign(document.createElement(etiqueta), { textContent: texto, className: clase });
  const dibujar = fallos => document.createRange().createContextualFragment(muneco(fallos));

  Menu.montar({ cantidades: [2, 3, 4, 5, 6, 7, 8] });
  $('teclado').append(...ABC.map(l => {
    const b = crear('button', l);
    b.onclick = () => probar(l);
    return b;
  }));

  const local = () => app.partida().modo === 'local';
  // Tablero propio. En multijugador local es el de todos los que adivinan, que van iguales.
  const mio = mesa => local() ? mesa.tableros.find(Boolean) : mesa.tableros[app.yo()];
  const pongo = mesa => mesa.autor >= 0 && (local() || mesa.autor === app.yo());

  function pintar(mesa, p) {
    const { fase } = mesa || {}, conTableros = ['adivinar', 'resultado', 'fin'].includes(fase), acabo = conTableros && fase !== 'adivinar';
    $('titulo').textContent = mesa?.ronda ? `Palabra ${mesa.ronda} de ${mesa.total}` : '';
    const poner = fase === 'poner' && pongo(mesa);
    if ($('poner').hidden && poner) { $('palabra').value = $('pista').value = ''; $('problema').hidden = true; }
    $('poner').hidden = !poner;

    const tablero = conTableros && mio(mesa), aviso = !mesa || fase === 'previa' ? 'La palabra aparece aquí.'
      : fase === 'poner' ? (poner ? `${local() ? `${app.nombreDe(mesa.autor)}, que` : 'Que'} nadie más mire la pantalla.` : `${app.nombreDe(mesa.autor)} está pensando una palabra…`)
        : conTableros && !tablero ? `Tu palabra: ${mesa.palabra || p.privado || ''}` : '';
    $('aviso').textContent = aviso;
    $('aviso').hidden = !aviso;

    $('mio').hidden = !tablero;
    if (tablero) {
      $('mio').replaceChildren(dibujar(tablero.fallos), letras(tablero.vista, mesa.palabra), crear('p', mesa.pista ? `Pista: ${mesa.pista}` : '', 'pista'));
    }
    $('teclado').hidden = fase !== 'adivinar' || tablero?.estado !== 'juega';
    if (!$('teclado').hidden) [...$('teclado').children].forEach((b, i) => {
      const usada = tablero.letras.includes(ABC[i]);
      b.className = !usada ? '' : tablero.vista.includes(ABC[i]) ? 'bien' : 'mal';
      b.setAttribute('aria-disabled', usada);
    });

    // Quien todavía adivina no ve las letras de los demás.
    const puedeVer = acabo || (conTableros && tablero?.estado !== 'juega');
    $('otros').replaceChildren(...(!conTableros || local() ? [] : mesa.tableros.flatMap((t, j) => {
      if (!t || j === app.yo()) return [];
      const caja = crear('article', '', `j${j}`), faltan = [...t.vista].filter(c => c === '_').length;
      caja.append(crear('h2', app.nombreDe(j)), dibujar(t.fallos));
      if (puedeVer) caja.append(letras(t.vista));
      caja.append(crear('p', t.estado === 'salvo' ? '¡La adivinó!' : t.estado === 'colgado' ? 'Se quedó sin intentos' : acabo ? 'No alcanzó' : `Le ${faltan > 1 ? 'faltan' : 'falta'} ${faltan}`));
      return [caja];
    })));

    $('seguir').hidden = fase !== 'resultado' || p.modo === 'linea';
    $('seguir').textContent = mesa?.ronda === mesa?.total ? 'Ver resultado' : 'Siguiente palabra';
    $('puntos').hidden = !mesa?.ronda;
    if (mesa) Menu.pintarTarjetas(mesa.puntos.map((puntos, j) => ({ nombre: app.nombreDe(j), puntos, activa: mesa.ganadores.includes(j),
      detalle: acabo ? `+${mesa.ganados[j]}` : j === mesa.autor ? 'Pone la palabra' : '' })));
  }

  function estado(mesa) {
    const t = mio(mesa);
    if (mesa.fase === 'poner') return pongo(mesa) ? 'Escribe una palabra para que los demás la adivinen.' : '';
    if (mesa.fase === 'adivinar') {
      if (!t) return 'Mira cómo van los demás.';
      return t.estado === 'salvo' ? '¡La adivinaste! Faltan los demás.' : t.estado === 'colgado' ? 'Te quedaste sin intentos. Espera a los demás.'
        : t.fallos === Juego.FALLOS - 1 ? 'Cuidado: te queda un solo fallo.' : `Te quedan ${Juego.FALLOS - t.fallos} fallos.`;
    }
    const era = `La palabra era ${mesa.palabra}.`;
    return mesa.fase === 'fin' ? `${app.ganador(mesa)} ${era}` : `${era}${mesa.ronda < mesa.total && app.partida().modo === 'linea' ? ' Ya viene la siguiente.' : ''}`;
  }

  const app = AppMesa({ juego: 'ahorcado', pintar, estado,
    ajustar: modo => { $('quien-pone').hidden = modo !== 'linea'; },
    leerOpciones: modo => ({ vueltas: Number(document.querySelector('[name=vueltas]:checked').value),
      pone: modo === 'maquina' ? 'juego' : modo === 'local' ? 'turnos' : document.querySelector('[name=pone]:checked').value }) });

  function probar(letra) {
    const mesa = Sala.ver(app.partida()), t = mesa && mio(mesa);
    if (mesa?.fase !== 'adivinar' || t?.estado !== 'juega' || t.letras.includes(letra)) return;
    app.hacer({ t: 'letra', letra });
  }
  document.addEventListener('keydown', e => {
    if ($('partida').hidden || $('teclado').hidden || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input')) return;
    const letra = e.key.length === 1 && Palabras.clave(e.key);
    if (letra && ABC.includes(letra)) probar(letra);
  });
  $('poner').onsubmit = e => {
    e.preventDefault();
    const palabra = $('palabra').value, problema = Juego.problema(palabra), mesa = Sala.ver(app.partida());
    $('problema').textContent = problema;
    $('problema').hidden = !problema;
    if (problema || mesa.fase !== 'poner') return;
    app.partida().privado = palabra.trim();
    document.activeElement.blur();
    app.hacer({ t: 'poner', palabra, pista: $('pista').value }, mesa.autor);
  };
  $('seguir').onclick = () => app.hacer({ t: 'seguir' });
  $('muestra').append(dibujar(2), letras('C_NE__'));
  app.iniciar();
}
