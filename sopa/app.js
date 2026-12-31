{
  const $ = id => document.getElementById(id);
  let inicio = -1, final = -1; // selección en curso
  let arrastra = false;
  let cursor = 0;              // celda para jugar con el teclado
  let pintada = '';

  Menu.montar({ cantidades: [2, 3, 4, 5, 6, 7, 8], modos: ['linea', 'maquina'] });
  $('tema').append(new Option('Al azar', 'azar'), ...Palabras.temas.map(t => new Option(Palabras.nombre(t), t)));

  const linea = (n, celdas, clase) => {
    const [a, b] = [celdas[0], celdas.at(-1)], x = c => c % n + 0.5, y = c => Math.floor(c / n) + 0.5;
    // Con longitud cero, algunos navegadores no dibujan el extremo redondo.
    return `<line class="${clase}" x1="${x(a)}" y1="${y(a)}" x2="${x(b) + (a === b ? 0.01 : 0)}" y2="${y(b)}"/>`;
  };
  function pintarSopa(caja, n, letras, lineas) {
    if (caja.dataset.letras !== letras) {
      caja.dataset.letras = letras;
      caja.style.setProperty('--n', n);
      caja.innerHTML = `<svg viewBox="0 0 ${n} ${n}" aria-hidden="true"></svg>`;
      caja.append(...Array.from({ length: n * n }, (_, i) => Object.assign(document.createElement('span'), { textContent: letras[i] || '' })));
    }
    caja.firstChild.innerHTML = lineas;
  }

  function pintar(mesa, p) {
    const jugando = mesa?.fase === 'buscar', fin = mesa?.fase === 'fin';
    const n = Number(mesa?.n || p.opciones.n);
    $('titulo').textContent = mesa ? Palabras.nombre(mesa.tema) : '';
    if (!jugando) inicio = final = -1;
    // Una selección solo vale en la sopa donde se empezó.
    if (pintada !== (mesa?.letras || '')) { pintada = mesa?.letras || ''; inicio = final = -1; arrastra = false; }
    pintarLineas(mesa, n);
    $('lista').hidden = !jugando && !fin;
    $('lista').replaceChildren(...(mesa?.palabras || []).map(({ texto, de }) => {
      const e = document.createElement('li');
      e.textContent = texto;
      e.className = de >= 0 ? `hallada j${de}` : fin ? 'perdida' : '';
      return e;
    }));
    $('puntos').hidden = !jugando && !fin;
    if (mesa) Menu.pintarTarjetas(mesa.puntos.map((puntos, j) => {
      const halladas = mesa.palabras.filter(x => x.de === j).length;
      return { nombre: app.nombreDe(j), puntos, detalle: `${halladas} ${halladas === 1 ? 'palabra' : 'palabras'}`, activa: mesa.ganadores.includes(j) };
    }));
  }
  function pintarLineas(mesa, n) {
    const halladas = (mesa?.palabras || []).filter(x => x.celdas).map(x => linea(n, x.celdas, x.de >= 0 ? `j${x.de}` : 'faltante')).join('');
    const eleccion = inicio >= 0 ? linea(n, Juego.recta(n, inicio, final) || [inicio], 'eleccion') : '';
    pintarSopa($('sopa'), n, mesa?.letras || '', halladas + eleccion);
    [...$('sopa').querySelectorAll('span')].forEach((e, i) => e.classList.toggle('cursor', i === cursor));
  }

  function estado(mesa) {
    const faltan = mesa.palabras.filter(x => x.de < 0).length;
    if (mesa.fase === 'fin') return `${app.ganador(mesa)}${faltan ? ` Se acabó el tiempo y ${faltan > 1 ? `faltaron ${faltan} palabras` : 'faltó una palabra'}.` : ''}`;
    return `${faltan > 1 ? `Faltan ${faltan} palabras` : 'Falta una palabra'}.`;
  }

  const app = AppMesa({ juego: 'sopa', pintar, estado,
    leerOpciones: () => ({ n: Number(document.querySelector('[name=n]:checked').value), tema: $('tema').value }) });
  const mesa = () => Sala.ver(app.partida());

  // Lleva el final a la línea recta más cercana, para no exigir precisión con el dedo.
  function enderezar(n, a, b) {
    const f = Math.floor(b / n) - Math.floor(a / n), c = b % n - a % n, paso = Math.round(Math.atan2(f, c) / (Math.PI / 4)) * Math.PI / 4;
    const df = Math.round(Math.sin(paso)), dc = Math.round(Math.cos(paso));
    let largo = Math.max(Math.abs(f), Math.abs(c)), fila, col;
    do {
      fila = Math.floor(a / n) + df * largo;
      col = a % n + dc * largo;
    } while ((fila < 0 || fila >= n || col < 0 || col >= n) && largo--);
    return fila * n + col;
  }
  function celdaEn(e, n) {
    const r = $('sopa').getBoundingClientRect(), dentro = v => Math.min(n - 1, Math.max(0, Math.floor(v * n)));
    return dentro((e.clientY - r.top) / r.height) * n + dentro((e.clientX - r.left) / r.width);
  }
  function intentar(m) {
    const hallada = Juego.palabraEntre(m, inicio, final), a = { t: 'hallar', desde: inicio, hasta: final };
    inicio = final = -1;
    if (hallada) app.hacer(a); else pintarLineas(m, m.n);
  }

  $('sopa').onpointerdown = e => {
    const m = mesa();
    if (m?.fase !== 'buscar') return;
    e.preventDefault();
    $('sopa').setPointerCapture(e.pointerId);
    const celda = celdaEn(e, m.n);
    cursor = celda;
    arrastra = true;
    if (inicio >= 0) final = enderezar(m.n, inicio, celda); // segundo toque
    else inicio = final = celda;
    pintarLineas(m, m.n);
  };
  $('sopa').onpointermove = e => {
    const m = mesa();
    if (!arrastra || m?.fase !== 'buscar' || inicio < 0) return;
    const nuevo = enderezar(m.n, inicio, celdaEn(e, m.n));
    if (nuevo === final) return;
    final = nuevo;
    pintarLineas(m, m.n);
  };
  $('sopa').onpointerup = () => {
    arrastra = false;
    const m = mesa();
    if (m?.fase === 'buscar' && inicio >= 0 && final !== inicio) intentar(m);
  };
  $('sopa').onpointercancel = () => {
    arrastra = false;
    inicio = final = -1;
    pintar(mesa(), app.partida());
  };
  $('sopa').onkeydown = e => {
    const m = mesa(), paso = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (m?.fase !== 'buscar' || (!paso && !['Enter', ' ', 'Escape'].includes(e.key))) return;
    e.preventDefault();
    if (paso) {
      const f = Math.floor(cursor / m.n) + paso[0], c = cursor % m.n + paso[1];
      if (f >= 0 && f < m.n && c >= 0 && c < m.n) cursor = f * m.n + c;
      if (inicio >= 0) final = enderezar(m.n, inicio, cursor);
    } else if (e.key === 'Escape') inicio = final = -1;
    else if (inicio < 0) inicio = final = cursor;
    else if (final !== inicio) return intentar(m);
    pintarLineas(m, m.n);
  };

  pintarSopa($('muestra'), 6, 'GATOSRLEMIPAUONAROTIRSEDALOONBECIMAS', linea(6, [0, 3], 'j0') + linea(6, [6, 27], 'j1'));
  app.iniciar();
}
