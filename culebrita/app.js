{
  const $ = id => document.getElementById(id);
  const { N } = Juego, MARCA = 'juegos-de-cuaderno/marca-culebrita';
  const FLECHAS = ['↑', '→', '↓', '←'], NOMBRES = ['arriba', 'derecha', 'abajo', 'izquierda'];
  let anotada = false; // si ya se guardó la marca de esta partida
  let toque = null;

  Menu.montar({ cantidades: [1, 2, 3, 4], porModo: { linea: [2, 3, 4], local: [2] } });
  const mesa = () => Sala.ver(app.partida());
  const leerMarca = () => { try { return Number(localStorage.getItem(MARCA)) || 0; } catch { return 0; } };

  // Cuerpo como líneas; al atravesar un borde se corta en dos.
  function dibujo({ culebras, comida }) {
    const x = c => c % N + 0.5, y = c => Math.floor(c / N) + 0.5;
    const manzanas = comida.map(c => `<g class="comida"><circle cx="${x(c)}" cy="${y(c) + 0.06}" r=".38"/><path d="M${x(c)} ${y(c) - 0.25}q.05-.25.25-.25"/></g>`);
    return manzanas.join('') + culebras.map(({ cuerpo, d }, j) => {
      if (!cuerpo.length) return '';
      const partes = [[]];
      cuerpo.forEach((c, i) => {
        if (i && Math.abs(x(c) - x(cuerpo[i - 1])) + Math.abs(y(c) - y(cuerpo[i - 1])) > 1) partes.push([]);
        partes.at(-1).push(c);
      });
      const lineas = partes.map(p => `<path class="cuerpo" d="M${p.map(c => `${x(c)} ${y(c)}`).join('L')}${p.length < 2 ? 'h.01' : ''}"/>`).join('');
      const [df, dc] = Juego.LADOS[d], cx = x(cuerpo[0]), cy = y(cuerpo[0]);
      const ojo = s => `<circle class="ojo" cx="${cx + dc * 0.12 + df * s}" cy="${cy + df * 0.12 + dc * s}" r=".15"/><circle class="pupila" cx="${cx + dc * 0.18 + df * s}" cy="${cy + df * 0.18 + dc * s}" r=".08"/>`;
      return `<g class="j${j}">${lineas}${ojo(0.2)}${ojo(-0.2)}</g>`;
    }).join('');
  }

  function pintar(m, p) {
    const solo = p.jugadores === 1, conControles = m && ['previa', 'jugar'].includes(m.fase);
    $('titulo').textContent = m ? (solo ? `${m.puntos[0]} ${m.puntos[0] === 1 ? 'manzana' : 'manzanas'}` : 'La que más coma gana') : '';
    $('tablero').innerHTML = m ? dibujo(m) : '';
    $('tablero').classList.toggle('abierto', Boolean(m && !m.paredes));
    pintarControles(m);
    $('controles').hidden = !conControles;
    $('pausa').hidden = p.modo === 'linea' || !['jugar', 'pausa'].includes(m?.fase);
    $('pausa').textContent = m?.fase === 'pausa' ? 'Seguir' : 'Pausa';
    $('puntos').hidden = !m || solo;
    if (m && !solo) Menu.pintarTarjetas(m.puntos.map((puntos, j) => ({ nombre: app.nombreDe(j), puntos, activa: m.ganadores.includes(j),
      detalle: m.fase === 'fin' ? '' : m.culebras[j].cuerpo.length ? `Mide ${m.culebras[j].cuerpo.length}` : 'Chocó. Ya vuelve.' })));
    if (m?.fase !== 'fin') anotada = false;
  }
  function pintarControles(m) {
    const quienes = !m ? [] : app.yo() < 0 ? [0, 1] : [app.yo()], id = quienes.join();
    if ($('controles').dataset.id === id) return;
    $('controles').dataset.id = id;
    $('controles').replaceChildren(...quienes.map(j => {
      const cruz = document.createElement('div');
      cruz.className = `cruz j${j}`;
      cruz.append(...FLECHAS.map((texto, d) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: texto, className: `d${d}` });
        b.setAttribute('aria-label', `${quienes.length > 1 ? `${app.nombreDe(j)}: ` : ''}${NOMBRES[d]}`);
        b.onpointerdown = e => { e.preventDefault(); girar(j, d); };
        b.onclick = e => { if (!e.detail) girar(j, d); };
        return b;
      }));
      return cruz;
    }));
  }

  function estado(m, p) {
    if (m.fase === 'pausa') return 'En pausa.';
    if (p.jugadores > 1) return m.fase === 'fin' ? app.ganador(m) : 'Desliza el dedo o usa las flechas. Si chocas, pierdes 3 puntos.';
    const marca = leerMarca(), logro = m.puntos[0];
    if (m.fase !== 'fin') return `Desliza el dedo o usa las flechas.${marca ? ` Tu marca: ${marca}.` : ''}`;
    if (!anotada && logro > marca) {
      anotada = true;
      try { localStorage.setItem(MARCA, logro); } catch { /* no se recuerda */ }
    }
    return anotada ? `¡Chocaste! Comiste ${logro} y es tu mejor marca.` : `¡Chocaste! Comiste ${logro}. Tu marca es ${marca}.`;
  }

  const app = AppMesa({ juego: 'culebrita', pintar, estado, cada: 25,
    alAbrir: () => {
      // Al volver a una partida empezada, espera a que la persona esté lista.
      anotada = false;
      const p = app.partida();
      if (p.modo !== 'linea' && p.mesa.fase === 'jugar') Sala.hacer(p, { t: 'pausa' });
    },
    ajustar: modo => {
      const solo = modo === 'maquina' && $('jugadores-1').checked;
      $('reglas-tiempo').hidden = solo;
      // En línea, los giros tardan en llegar: la rápida sería injusta.
      $('velocidad-rapida').parentElement.hidden = modo === 'linea';
      if (modo === 'linea' && $('velocidad-rapida').checked) $('velocidad-normal').checked = true;
    },
    leerOpciones: () => {
      const elegido = nombre => document.querySelector(`[name=${nombre}]:checked`).value;
      return { velocidad: elegido('velocidad'), paredes: elegido('paredes') === 'si', tiempo: Number(elegido('tiempo')), nivel: elegido('nivel') };
    } });

  function girar(j, d) {
    const m = mesa();
    if (!m || !['previa', 'jugar'].includes(m.fase) || !m.culebras[j]?.cuerpo.length) return;
    app.hacer({ t: 'girar', d }, j);
  }
  const pausar = () => { const m = mesa(); app.hacer({ t: m.fase === 'pausa' ? 'seguir' : 'pausa' }, 0); };
  $('pausa').onclick = () => { $('pausa').blur(); pausar(); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !$('partida').hidden && app.partida()?.modo !== 'linea' && mesa()?.fase === 'jugar') pausar();
  });

  // Flechas y WASD. En multijugador local, WASD es de quien juega primero y las flechas, de la otra persona.
  document.addEventListener('keydown', e => {
    if ($('partida').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const f = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key), w = 'wdsa'.indexOf(e.key.toLowerCase());
    if (f < 0 && (w < 0 || e.key.length > 1)) return;
    if (!['previa', 'jugar'].includes(mesa()?.fase)) return;
    e.preventDefault();
    if (!e.repeat) girar(app.yo() < 0 ? (f < 0 ? 0 : 1) : app.yo(), f < 0 ? w : f);
  });
  // Deslizar: gira apenas se nota la dirección, y sirve encadenar giros sin levantar el dedo.
  $('marco').onpointerdown = e => { if (app.yo() >= 0) { toque = [e.clientX, e.clientY]; $('marco').setPointerCapture(e.pointerId); } };
  $('marco').onpointermove = e => {
    if (!toque) return;
    const dx = e.clientX - toque[0], dy = e.clientY - toque[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    girar(app.yo(), Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
    toque = [e.clientX, e.clientY];
  };
  $('marco').onpointerup = $('marco').onpointercancel = () => { toque = null; };

  const celdas = l => l.map(([f, c]) => f * N + c);
  $('muestra').innerHTML = dibujo({ comida: celdas([[3, 12], [9, 4]]), culebras: [
    { d: 1, cuerpo: celdas([[3, 9], [3, 8], [3, 7], [3, 6], [4, 6], [5, 6], [6, 6], [6, 5], [6, 4], [6, 3]]) },
    { d: 3, cuerpo: celdas([[9, 7], [9, 8], [9, 9], [8, 9], [7, 9], [7, 10], [7, 11]]) }] });
  app.iniciar();
}
