{
  const $ = id => document.getElementById(id);
  const MARCA = 'juegos-de-cuaderno/marca-pinball', CARGA = 900; // milisegundos hasta la fuerza máxima
  const miles = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  let mesas = [], serie = 0, antes = 0, cargando = 0, avisado = 0, marcaAntes = 0;

  Menu.montar({ cantidades: [1, 2, 3, 4, 5, 6, 7, 8], porModo: { maquina: [1], linea: [2, 3, 4, 5, 6, 7, 8], local: [2, 3, 4] } });
  const mesa = () => Sala.ver(app.partida());
  const leerMarca = () => { try { return Number(localStorage.getItem(MARCA)) || 0; } catch { return 0; } };
  // De quién es la mesa que se ve aquí.
  const quien = m => m.turno >= 0 ? m.turno : app.yo();

  function preparar(m) {
    if (serie === m.serie && mesas.length) return;
    serie = m.serie;
    marcaAntes = leerMarca();
    mesas = m.puntos.map((puntos, j) => {
      const t = Pinball.crear();
      t.puntos = puntos; // si se recargó la página
      if (!m.bolas[j]) t.bola = null;
      return t;
    });
  }

  function pintar(m, p) {
    if (m) preparar(m);
    const solo = p.jugadores === 1, j = m ? quien(m) : -1;
    $('titulo').textContent = !m ? '' : m.fase === 'fin' ? 'Fin' : !m.bolas[j] ? 'Sin bolas' : `${m.turno >= 0 && app.nombreDe(j) !== `Jugador ${j + 1}` ? `${app.nombreDe(j)}: b` : m.turno >= 0 ? `Jugador ${j + 1}: b` : 'B'}ola ${Juego.BOLAS - m.bolas[j] + 1} de ${Juego.BOLAS}`;
    $('controles').hidden = m?.fase !== 'jugar' || !m.bolas[j];
    $('puntos').hidden = !m || solo;
    if (m && !solo) Menu.pintarTarjetas(m.puntos.map((x, k) => ({ nombre: app.nombreDe(k), puntos: miles(x), activa: m.fase === 'fin' ? m.ganadores.includes(k) : m.turno === k,
      detalle: m.fase === 'fin' ? '' : m.bolas[k] ? `${m.bolas[k]} ${m.bolas[k] === 1 ? 'bola' : 'bolas'}` : 'Terminó' })));
  }
  function estado(m, p) {
    if (m.fase === 'fin') {
      if (p.jugadores > 1) return app.ganador(m);
      const x = m.puntos[0];
      if (x > leerMarca()) try { localStorage.setItem(MARCA, x); } catch { /* no se recuerda */ }
      return x > marcaAntes ? `¡${miles(x)} puntos! Es tu mejor marca.` : `¡${miles(x)} puntos! Tu marca es ${miles(marcaAntes)}.`;
    }
    if (!m.bolas[quien(m)]) return 'Terminaste. Espera a los demás.';
    return `Mantén «Lanzar» para darle más fuerza. Luego, no dejes caer la bola.${p.jugadores === 1 && marcaAntes ? ` Tu marca: ${miles(marcaAntes)}.` : ''}`;
  }

  // ---- Controles ----
  const jugando = () => { const m = !$('partida').hidden && mesa(); return m && m.fase === 'jugar' && m.bolas[quien(m)] ? mesas[quien(m)] : null; };
  function paleta(lado, si) {
    for (const t of mesas) if (!si) Pinball.oprimir(t, lado, false);
    const t = jugando();
    if (t && si) Pinball.oprimir(t, lado, true);
    $(lado ? 'derecha' : 'izquierda').classList.toggle('hundido', si);
  }
  const enCarril = t => t?.bola && t.enCarril && t.bola.y > Pinball.SALIDA.y - 3;
  const fuerza = () => cargando ? Math.min(1, (performance.now() - cargando) / CARGA) : 0;
  function cargar(si) {
    const t = jugando();
    if (si) { if (enCarril(t) && !cargando) cargando = performance.now(); return; }
    if (cargando && t) Pinball.lanzar(t, fuerza());
    cargando = 0;
  }
  function boton(e, hacer) {
    e.onpointerdown = x => { x.preventDefault(); e.setPointerCapture(x.pointerId); hacer(true); };
    e.onpointerup = e.onpointercancel = e.onlostpointercapture = () => hacer(false);
    e.oncontextmenu = x => x.preventDefault();
  }
  boton($('izquierda'), si => paleta(0, si));
  boton($('derecha'), si => paleta(1, si));
  boton($('lanzar'), cargar);
  // También sirve tocar cada mitad de la mesa.
  const dedos = new Map();
  $('mesa').onpointerdown = e => {
    e.preventDefault();
    const c = $('mesa').getBoundingClientRect(), lado = e.clientX < c.left + c.width / 2 ? 0 : 1;
    $('mesa').setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, lado);
    paleta(lado, true);
  };
  $('mesa').onpointerup = $('mesa').onpointercancel = e => {
    const lado = dedos.get(e.pointerId);
    dedos.delete(e.pointerId);
    if (lado !== undefined && ![...dedos.values()].includes(lado)) paleta(lado, false);
  };
  const TECLAS = { z: 0, a: 0, arrowleft: 0, m: 1, l: 1, arrowright: 1, ' ': 2, arrowdown: 2 };
  const tecla = si => e => {
    const que = TECLAS[e.key.toLowerCase()];
    if (que === undefined || $('partida').hidden || e.ctrlKey || e.metaKey || e.altKey || (si && !jugando())) return;
    if (si) e.preventDefault();
    if (e.repeat) return;
    if (que === 2) cargar(si); else paleta(que, si);
  };
  document.addEventListener('keydown', tecla(true));
  document.addEventListener('keyup', tecla(false));
  // Al salir de la página no llega el "soltar".
  addEventListener('blur', () => { paleta(0, false); paleta(1, false); cargando = 0; });

  // ---- Dibujo ----
  function trazo(c, puntos, ancho, color) {
    c.beginPath();
    puntos.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.lineWidth = ancho; c.strokeStyle = color; c.stroke();
  }
  const circulo = (c, x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };
  const ESTRELLAS = Array.from({ length: 46 }, (_, i) => {
    const azar = n => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1; // siempre las mismas
    return [20 + azar(1) * 255, 50 + azar(2) * 480, 0.6 + (i % 3) * 0.45];
  });
  const COLORES = ['#ff7a1a', '#2fae5d', '#e0303f'];
  function dibujar(lienzo, t) {
    const { ANCHO, ALTO, PLANETAS, LUCES, BLANCOS, GUIA, REBOTE, PALETAS: P, arco, espejo, punta, GRUESO } = Pinball;
    const c = lienzo.getContext('2d'), k = lienzo.width / ANCHO, hace = que => t.tiempo - (t.brillo[que] ?? -9);
    c.setTransform(k, 0, 0, k, 0, 0);
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = '#0d1434';
    c.fillRect(0, 0, ANCHO, ALTO);
    c.beginPath();
    c.moveTo(12, 600);
    c.lineTo(12, 138);
    arco.forEach(p => c.lineTo(...p));
    c.lineTo(308, 600);
    c.fillStyle = '#1d2a6b';
    c.fill();
    for (const [x, y, r] of ESTRELLAS) circulo(c, x, y, r, '#ffffff66');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '400 58px "Patrick Hand",cursive';
    c.fillStyle = '#ffffff24';
    c.fillText(`×${t.multiplica}`, 148, 330);

    LUCES.forEach(({ x, y }, i) => { circulo(c, x, y, 9, t.luces[i] ? '#ffcb2e' : '#0d1434'); c.lineWidth = 2; c.strokeStyle = '#ffcb2e'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke(); });
    BLANCOS.forEach(({ x, y }, i) => trazo(c, [[x, y - 10], [x, y + 10]], 7, t.blancos[i] ? '#ffcb2e' : hace(`blanco${i}`) < 0.2 ? '#fff' : '#ff8b96'));
    PLANETAS.forEach(({ x, y, r }, i) => {
      const golpe = hace(`planeta${i}`) < 0.12;
      circulo(c, x, y, r + (golpe ? 3 : 0), golpe ? '#fff' : COLORES[i]);
      circulo(c, x - r * 0.3, y - r * 0.3, r * 0.3, '#ffffff70');
      c.save();
      c.translate(x, y);
      c.rotate(-0.35);
      c.beginPath();
      c.ellipse(0, 0, r * 1.35, r * 0.34, 0, 0, Math.PI);
      c.lineWidth = 3; c.strokeStyle = '#ffe9b0'; c.stroke();
      c.restore();
    });
    const BORDE = '#8fc4ff';
    trazo(c, [[12, 600], [12, 138], ...arco, [308, 138], [308, 600]], 5, BORDE);
    trazo(c, [[284, 600], [284, 176]], 5, BORDE);
    for (const l of [GUIA, espejo(GUIA)]) trazo(c, l, 5, BORDE);
    [REBOTE, espejo(REBOTE)].forEach((l, i) => {
      c.beginPath();
      l.forEach((p, n) => n ? c.lineTo(...p) : c.moveTo(...p));
      c.closePath();
      c.fillStyle = '#3b4fae';
      c.fill();
      trazo(c, [l[2], l[0]], 6, hace(`goma${i ? -1 : 1}`) < 0.12 ? '#fff' : '#ff8b96');
    });
    t.paletas.forEach((p, i) => { trazo(c, [[P[i].x, P[i].y], punta(i, p.angulo)], GRUESO * 2, '#ffcb2e'); circulo(c, P[i].x, P[i].y, 3, '#0d1434'); });
    if (Pinball.salvavidas(t) && t.tiempo % 0.6 < 0.4) { c.font = '700 13px Nunito,sans-serif'; c.fillStyle = '#7fe0a0'; c.fillText('Salvavidas', 148, 536); }
    // Resorte del lanzador.
    const baja = 521 + fuerza() * 24;
    trazo(c, [[290, baja], [302, baja]], 5, '#ff8b96');
    trazo(c, [[296, baja], [296, 560]], 4, '#ff8b96');
    if (t.bola) {
      const { x, y } = t.bola;
      circulo(c, x, t.enCarril && t.bola.y > 505 ? y + fuerza() * 24 : y, 7, '#dfe6f5');
      circulo(c, x - 2, (t.enCarril && t.bola.y > 505 ? y + fuerza() * 24 : y) - 2.5, 2.4, '#fff');
    }
    c.textAlign = 'center';
    for (const a of t.avisos) {
      const v = t.tiempo - a.nace, grande = Number.isNaN(Number(a.texto));
      c.globalAlpha = Math.max(0, 1 - v);
      c.font = `400 ${grande ? 27 : 19}px "Patrick Hand",cursive`;
      c.lineWidth = 4; c.strokeStyle = '#0d1434'; c.strokeText(a.texto, Math.max(70, Math.min(230, a.x)), a.y - v * 26);
      c.fillStyle = '#ffe48a'; c.fillText(a.texto, Math.max(70, Math.min(230, a.x)), a.y - v * 26);
    }
    c.globalAlpha = 1;
  }

  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const dt = (ahora - antes) / 1000;
    antes = ahora;
    const p = app.partida();
    if ($('partida').hidden || !p || !mesas.length) return;
    const m = mesa();
    if (!m) return;
    const j = quien(m), t = mesas[j];
    if (m.fase === 'jugar' && m.bolas[j]) {
      if (!t.bola && t.pidio !== m.bolas[j]) Pinball.poner(t); // ya se confirmó la pérdida
      if (Pinball.avanzar(t, dt)) {
        t.pidio = m.bolas[j];
        cargando = 0;
        app.hacer({ t: 'perdida', serie: m.serie, quedan: m.bolas[j] - 1, total: t.puntos }, j);
      } else if (t.bola && t.puntos > m.puntos[j] && ahora - avisado > (p.modo === 'linea' ? 1000 : 250)) {
        avisado = ahora;
        app.hacer({ t: 'puntos', serie: m.serie, total: t.puntos }, j);
      }
    }
    $('lanzar').hidden = !enCarril(t);
    $('cuenta').textContent = miles(t.puntos);
    dibujar($('mesa'), t);
  }

  const app = AppMesa({ juego: 'pinball', pintar, estado,
    alAbrir: () => { mesas = []; serie = 0; cargando = 0; },
    alSalir: () => { cargando = 0; },
    leerOpciones: () => ({}) });

  {
    const t = Pinball.crear();
    Object.assign(t, { enCarril: false, tiempo: 1, bola: { x: 168, y: 390, vx: 0, vy: 0 }, luces: [true, true, false], blancos: [true, false, true, true, false, false], multiplica: 2 });
    t.paletas[1].angulo = -0.5;
    dibujar($('muestra'), t);
    document.fonts?.ready.then(() => dibujar($('muestra'), t));
  }
  requestAnimationFrame(cuadro);
  app.iniciar();
}
