{
  const $ = id => document.getElementById(id);
  const MARCA = 'juegos-de-cuaderno/marca-aros';
  const COLORES = ['#e0303f', '#ffcb2e', '#2fae5d', '#ff7a1a'];
  let tanques = []; // { j, agua, lienzo }: uno, o dos en multijugador local
  let serie = 0;
  let antes = 0;

  Menu.montar({ cantidades: [1, 2, 3, 4, 5, 6, 7, 8], porModo: { linea: [2, 3, 4, 5, 6, 7, 8], local: [2] } });
  const mesa = () => Sala.ver(app.partida());
  const segundos = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
  const leerMarca = () => { try { return Number(localStorage.getItem(MARCA)) || 0; } catch { return 0; } };

  function preparar(m) {
    if (tanques.length && serie === m.serie) return;
    serie = m.serie;
    const quienes = app.yo() < 0 ? [0, 1] : [app.yo()];
    $('tanques').replaceChildren(...quienes.map(j => {
      const caja = document.createElement('div'), lienzo = document.createElement('canvas'), botones = document.createElement('div');
      caja.className = `tanque j${j}`;
      lienzo.width = Agua.ANCHO * 2;
      lienzo.height = Agua.ALTO * 2;
      lienzo.setAttribute('role', 'img');
      lienzo.setAttribute('aria-label', `Tanque de ${app.nombreDe(j)}`);
      botones.className = 'botones';
      const agua = Agua.crear();
      // Si se recarga a mitad de partida, los que ya estaban contados vuelven a su palito.
      agua.aros.slice(0, m.puntos[j]).forEach((a, i) => Object.assign(a, { palito: i % 3, puesto: Math.floor(i / 3), x: Agua.PALITOS[i % 3].x }));
      agua.encholados = m.puntos[j];
      botones.append(...[0, 1].map(lado => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chorro';
        b.dataset.lado = lado;
        b.setAttribute('aria-label', `Chorro ${lado ? 'derecho' : 'izquierdo'}`);
        // Al bajar el dedo, no al soltarlo: aquí el ritmo importa.
        b.onpointerdown = e => { e.preventDefault(); pulsar(j, lado); };
        b.onclick = e => { if (!e.detail) pulsar(j, lado); }; // con el teclado
        return b;
      }));
      caja.append(...(quienes.length > 1 ? [Object.assign(document.createElement('strong'), { textContent: app.nombreDe(j) })] : []), lienzo, botones);
      return Object.assign(caja, { tanque: { j, agua, lienzo } });
    }));
    tanques = [...$('tanques').children].map(e => e.tanque);
  }
  function pulsar(j, lado) {
    const t = tanques.find(x => x.j === j);
    if (!t || mesa()?.fase !== 'jugar') return;
    Agua.pulsar(t.agua, lado);
    const b = t.lienzo.parentElement.querySelectorAll('.chorro')[lado];
    b.classList.add('hundido');
    setTimeout(() => b.classList.remove('hundido'), 90);
  }

  function dibujar({ agua, lienzo }) {
    const c = lienzo.getContext('2d'), { ANCHO, ALTO, FONDO, PALITOS, RADIO } = Agua;
    c.setTransform(2, 0, 0, 2, 0, 0);
    const fondo = c.createLinearGradient(0, 0, 0, ALTO);
    fondo.addColorStop(0, '#bfeaff');
    fondo.addColorStop(1, '#3fa4dc');
    c.fillStyle = fondo;
    c.fillRect(0, 0, ANCHO, ALTO);
    c.fillStyle = '#ffffff90';
    for (const b of agua.burbujas) { c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); }
    c.fillStyle = '#1b5f8f';
    c.fillRect(0, FONDO, ANCHO, ALTO - FONDO);
    c.fillStyle = '#0d3f63';
    for (const x of Agua.CHORROS) c.fillRect(x - 13, FONDO - 4, 26, 6);
    // Cada aro se dibuja en dos mitades para que el palito pase por dentro.
    const mitad = (a, i, desde) => {
      c.save();
      c.translate(a.x, a.y);
      c.rotate(a.giro);
      c.beginPath();
      c.ellipse(0, 0, RADIO - 3, 6.5, 0, desde, desde + Math.PI);
      c.lineWidth = 7.5; c.strokeStyle = '#0d3f63'; c.stroke();
      c.lineWidth = 5; c.strokeStyle = COLORES[i % 4]; c.stroke();
      c.restore();
    };
    const orden = agua.aros.map((a, i) => [a, i]).sort(([a], [b]) => a.puesto - b.puesto);
    orden.forEach(([a, i]) => mitad(a, i, Math.PI));
    c.lineCap = 'round';
    for (const p of PALITOS) {
      c.beginPath(); c.moveTo(p.x, FONDO); c.lineTo(p.x, p.punta + 4);
      c.lineWidth = 9; c.strokeStyle = '#0d3f63'; c.stroke();
      c.lineWidth = 6; c.strokeStyle = '#fff6da'; c.stroke();
    }
    orden.forEach(([a, i]) => mitad(a, i, 0));
  }

  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const dt = (ahora - antes) / 1000;
    antes = ahora;
    if ($('partida').hidden || !tanques.length) return;
    const m = mesa();
    for (const t of tanques) {
      if (m?.fase === 'jugar') for (let k = Agua.avanzar(t.agua, dt); k > 0; k--) {
        if (app.partida().jugadores === 1 && t.agua.encholados === Agua.AROS) guardarMarca(t.agua.tiempo);
        app.hacer({ t: 'enchola', serie: m.serie, total: t.agua.encholados - k + 1 }, t.j);
      }
      dibujar(t);
    }
    if (app.partida().jugadores === 1 && m?.fase === 'jugar') $('titulo').textContent = segundos(tanques[0].agua.tiempo);
  }
  function guardarMarca(tiempo) {
    const marca = leerMarca();
    if (marca && marca <= tiempo) return;
    try { localStorage.setItem(MARCA, tiempo.toFixed(1)); } catch { /* no se recuerda */ }
  }

  function pintar(m, p) {
    if (m) preparar(m);
    const solo = p.jugadores === 1;
    if (!solo || m?.fase === 'previa') $('titulo').textContent = m ? `${Juego.AROS} aros` : '';
    $('puntos').hidden = !m;
    if (m) Menu.pintarTarjetas(m.puntos.map((puntos, j) => ({ nombre: app.nombreDe(j), puntos: `${puntos}/${Juego.AROS}`, activa: m.ganadores.includes(j) })));
  }
  function estado(m, p) {
    if (p.jugadores === 1) {
      const marca = leerMarca(), tiempo = tanques[0]?.agua.tiempo || 0;
      if (m.fase !== 'fin') return `Un toque empuja un poco; varios seguidos, más.${marca ? ` Tu mejor tiempo: ${segundos(marca)}.` : ''}`;
      return tiempo && Math.abs(tiempo - marca) < 0.1 ? `¡Los ${Juego.AROS} en ${segundos(tiempo)}! Es tu mejor tiempo.` : `¡Encholaste los ${Juego.AROS}! Tu mejor tiempo: ${segundos(marca)}.`;
    }
    if (m.fase === 'fin') return app.ganador(m);
    return 'Un toque empuja un poco; varios seguidos, más. Cuando un aro caiga sobre un palito, déjalo bajar.';
  }

  const app = AppMesa({ juego: 'aros', pintar, estado,
    alAbrir: () => { tanques = []; serie = 0; },
    ajustar: modo => { $('reglas-tiempo').hidden = modo === 'maquina' && $('jugadores-1').checked; },
    leerOpciones: () => ({ tiempo: Number(document.querySelector('[name=tiempo]:checked').value) }) });

  // Teclado: A y L, o las flechas. En multijugador local, A y S contra K y L.
  document.addEventListener('keydown', e => {
    if (e.repeat || $('partida').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const tecla = e.key.toLowerCase(), local = app.yo() < 0;
    const [j, lado] = (local ? { a: [0, 0], s: [0, 1], k: [1, 0], l: [1, 1] } : { a: [app.yo(), 0], arrowleft: [app.yo(), 0], l: [app.yo(), 1], arrowright: [app.yo(), 1] })[tecla] || [];
    if (j === undefined) return;
    e.preventDefault();
    pulsar(j, lado);
  });

  {
    const agua = Agua.crear(() => 0.5), lienzo = $('muestra');
    [[0, 0], [0, 1], [1, 0], [2, 0]].forEach(([palito, puesto], i) => Object.assign(agua.aros[i], { palito, puesto, x: Agua.PALITOS[palito].x, y: Agua.FONDO - 5 - puesto * Agua.GRUESO }));
    [[150, 120, 0.2], [70, 170, -0.4], [235, 90, 0.5], [190, 160, -0.2]].forEach(([x, y, giro], i) => Object.assign(agua.aros[i + 4], { x, y, giro }));
    agua.burbujas = [[48, 300, 4], [56, 250, 3], [64, 210, 5], [80, 130, 3], [250, 280, 4], [244, 220, 3]].map(([x, y, r]) => ({ x, y, r }));
    dibujar({ agua, lienzo });
  }
  requestAnimationFrame(cuadro);
  app.iniciar();
}
