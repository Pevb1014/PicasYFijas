// El tablero de Tangram: dibuja la silueta y las piezas, y deja arrastrarlas, girarlas y
// voltearlas con el dedo, el ratón o el teclado. No sabe de modos ni de jugadores.
const Tablero = (() => {
  const G = Geometria, NS = 'http://www.w3.org/2000/svg', IMAN = 0.28;
  const PARALELOGRAMO = 6;
  // Dónde esperan las piezas, debajo de la silueta.
  const BANDEJA = [[0.95, 8.4, 0], [2.95, 8.95, 4], [4.8, 8, 0], [4.75, 9.75, 0], [5.95, 9.75, 0], [7.35, 9.6, 0], [7.35, 8.2, 0]]
    .map(([x, y, r]) => ({ x, y, r, e: false }));
  const nuevo = (tipo, padre, atributos = {}) => {
    const e = document.createElementNS(NS, tipo);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    padre.append(e);
    return e;
  };
  const camino = lazos => lazos.map(l => `M${l.map(p => p.map(n => +n.toFixed(4)).join(' ')).join('L')}Z`).join('');
  const enCero = G.PIEZAS.map((_, i) => G.vertices(i, { x: 0, y: 0, r: 0, e: false }));
  const copia = l => l.map(p => ({ ...p }));

  // Miniatura de una figura, sin divisiones.
  function miniatura(piezas) {
    const c = G.caja(G.todas(piezas)), lado = Math.max(c.ancho, c.alto) + 0.3;
    return `<svg viewBox="${c.x + c.ancho / 2 - lado / 2} ${c.y + c.alto / 2 - lado / 2} ${lado} ${lado}" aria-hidden="true"><path class="silueta" d="${camino(G.contorno(piezas))}"/></svg>`;
  }

  // alCambiar() avisa después de cada cambio que hace la persona.
  function crear(svg, { ancho, alto, alCambiar, alElegir }) {
    svg.setAttribute('viewBox', `0 0 ${ancho} ${alto}`);
    const silueta = nuevo('path', svg, { class: 'silueta', 'fill-rule': 'evenodd' }), capa = nuevo('g', svg);
    const grupos = enCero.map((l, i) => {
      const g = nuevo('g', capa, { class: `pieza c${i}`, 'data-pieza': i });
      nuevo('path', g, { d: camino([l]) });
      return g;
    });
    const fantasma = nuevo('path', svg, { class: 'fantasma' }), fiesta = nuevo('g', svg, { class: 'fiesta' });
    let piezas = copia(BANDEJA), historia = [], lazos = [], elegida = -1, libre = false, arrastre = null;

    function pintar() {
      const l = G.todas(piezas);
      grupos.forEach((g, i) => {
        const p = piezas[i];
        g.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.r * 45}deg) scale(${p.e ? -1 : 1},1)`;
        g.classList.toggle('elegida', libre && i === elegida);
        g.classList.toggle('pisa', libre && !arrastre && l.some((o, k) => k !== i && G.comun(l[i], o) > 0.03));
      });
    }
    function elegir(i) {
      elegida = i;
      if (i >= 0) capa.append(grupos[i]); // queda encima
      pintar();
      alElegir(i);
    }
    // Hace un cambio que se puede deshacer.
    function cambiar(hacer) {
      if (!libre) return;
      historia.push(copia(piezas));
      if (historia.length > 100) historia.shift();
      hacer();
      fantasma.removeAttribute('d');
      pintar();
      alCambiar();
    }
    const dentro = p => { p.x = Math.max(0.3, Math.min(ancho - 0.3, p.x)); p.y = Math.max(0.3, Math.min(alto - 0.3, p.y)); };
    function encajar(i) {
      const d = G.iman(piezas, i, lazos, IMAN);
      if (d) { piezas[i].x += d[0]; piezas[i].y += d[1]; }
    }

    const punto = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
    // La pieza bajo el dedo, o la más cercana: las pequeñas son difíciles de atinar.
    function cual(e) {
      const directa = e.target.closest?.('[data-pieza]');
      if (directa) return Number(directa.dataset.pieza);
      const [x, y] = punto(e);
      const d = piezas.map(p => Math.hypot(p.x - x, p.y - y)), i = d.indexOf(Math.min(...d));
      return d[i] < 0.9 ? i : -1;
    }
    svg.onpointerdown = e => {
      if (!libre || arrastre || e.button) return;
      e.preventDefault();
      svg.focus({ preventScroll: true });
      const i = cual(e), estaba = i === elegida;
      elegir(i);
      if (i < 0) return;
      svg.setPointerCapture(e.pointerId);
      arrastre = { i, estaba, id: e.pointerId, x: e.clientX, y: e.clientY, desde: punto(e), pieza: { ...piezas[i] }, antes: copia(piezas), movida: false };
    };
    svg.onpointermove = e => {
      const a = arrastre;
      if (!a || e.pointerId !== a.id) return;
      if (!a.movida && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 6) return; // aún es un toque
      a.movida = true;
      grupos[a.i].classList.add('movida');
      const [x, y] = punto(e), p = piezas[a.i];
      p.x = a.pieza.x + x - a.desde[0];
      p.y = a.pieza.y + y - a.desde[1];
      dentro(p);
      pintar();
    };
    svg.onpointerup = e => {
      const a = arrastre;
      if (!a || e.pointerId !== a.id) return;
      soltar();
      if (!a.movida) { if (a.estaba) girar(1); else pintar(); return; }
      const queda = piezas;
      piezas = a.antes;
      cambiar(() => { piezas = queda; encajar(a.i); });
    };
    svg.onpointercancel = e => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      piezas = arrastre.antes;
      soltar();
      pintar();
    };
    function soltar() {
      if (arrastre) grupos[arrastre.i].classList.remove('movida');
      arrastre = null;
    }

    const girar = s => { if (elegida >= 0) cambiar(() => { piezas[elegida].r += s; }); };
    const voltear = () => { if (elegida === PARALELOGRAMO) cambiar(() => { piezas[elegida].e = !piezas[elegida].e; }); };
    function deshacer() {
      if (!libre || !historia.length) return;
      soltar();
      piezas = historia.pop();
      fantasma.removeAttribute('d');
      pintar();
      alCambiar();
    }
    svg.onkeydown = e => {
      if (!libre) return;
      const k = e.key.toLowerCase(), mover = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if ((e.ctrlKey || e.metaKey) && k === 'z') deshacer();
      else if (e.ctrlKey || e.metaKey || e.altKey) return;
      else if (/^[1-7]$/.test(k)) elegir(k - 1);
      else if (elegida < 0) return;
      else if (mover) cambiar(() => {
        const p = piezas[elegida], paso = e.shiftKey ? 0.05 : 0.25;
        p.x += mover[0] * paso; p.y += mover[1] * paso;
        dentro(p);
      });
      else if (k === 'enter') cambiar(() => encajar(elegida));
      else if (k === 'r' || k === ' ') girar(e.shiftKey ? -1 : 1);
      else if (k === 'f') voltear();
      else return;
      e.preventDefault();
    };

    return {
      // Empieza de nuevo. `guardadas` son las piezas de antes de recargar la página.
      preparar({ silueta: s = [], guardadas = null }) {
        soltar();
        lazos = s || [];
        silueta.setAttribute('d', camino(lazos));
        piezas = copia(guardadas && G.valida(guardadas) ? guardadas : BANDEJA);
        historia = [];
        fantasma.removeAttribute('d');
        fiesta.replaceChildren();
        svg.classList.remove('lista');
        elegir(-1);
      },
      permitir(si) { if (libre === si) return; libre = si; if (!si) soltar(); svg.classList.toggle('libre', si); pintar(); },
      verPiezas(si) { capa.style.display = si ? '' : 'none'; },
      poner(l) { soltar(); piezas = copia(l); fantasma.removeAttribute('d'); pintar(); },
      piezas: () => piezas.map(p => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4), r: ((p.r % 8) + 8) % 8, e: p.e })),
      hayHistoria: () => historia.length > 0,
      girar, voltear, deshacer,
      reiniciar: () => cambiar(() => { piezas = copia(BANDEJA); }),
      // Señala dónde va una pieza que no esté en su lugar. Devuelve cuál, o -1.
      pista(solucion) {
        const iguales = (a, b) => a.every(p => b.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.12));
        const mias = G.todas(piezas), meta = G.todas(solucion);
        const lugar = meta.findIndex((m, i) => !mias.some((l, k) => G.PIEZAS[k] === G.PIEZAS[i] && iguales(m, l)));
        if (lugar < 0) return -1;
        // De dos piezas iguales, la que todavía no esté en un lugar bueno.
        const cualFalta = G.PIEZAS.findIndex((t, k) => t === G.PIEZAS[lugar] && !meta.some((m, i) => G.PIEZAS[i] === t && iguales(m, mias[k])));
        elegir(cualFalta);
        fantasma.setAttribute('d', camino([meta[lugar]]));
        return cualFalta;
      },
      celebrar([dx, dy] = [0, 0]) {
        piezas.forEach(p => { p.x += dx; p.y += dy; });
        elegida = -1;
        svg.classList.add('lista');
        pintar();
        fiesta.replaceChildren();
        if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
        for (let i = 0; i < 28; i++) {
          const t = nuevo('path', fiesta, { d: 'M-.14 -.1L.14 -.1L0 .16Z', class: `c${i % 7}` }), a = Math.PI * 2 * i / 28, lejos = 2.5 + (i * 7 % 5) * 0.6;
          t.style.cssText = `--x:${Math.cos(a) * lejos}px;--y:${Math.sin(a) * lejos}px;--g:${i * 97 % 500 - 250}deg;--x0:${ancho / 2}px;--y0:3.7px`;
        }
      },
    };
  }
  return { crear, miniatura };
})();
