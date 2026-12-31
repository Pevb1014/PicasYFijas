{
  const $ = id => document.getElementById(id);
  const HECHAS = 'juegos-de-cuaderno/tangram-hechas', MARCA = 'juegos-de-cuaderno/marca-tangram', PIEZAS = 'tangram/piezas';
  const reloj = ms => { const s = Math.max(1, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const cuantas = n => n === 1 ? '1 figura' : `${n} figuras`;
  const leer = (clave, si) => { try { return JSON.parse(localStorage.getItem(clave)) ?? si; } catch { return si; } };
  const guardar = (almacen, clave, x) => { try { window[almacen].setItem(clave, JSON.stringify(x)); } catch { /* se juega igual sin guardar */ } };
  let vista = '', enviada = -1, contada = -1, marcaAntes = 0, aviso = '', pausa = 0;

  Menu.montar({ cantidades: [1, 2, 3, 4, 5, 6, 7, 8], porModo: { maquina: [1], linea: [2, 3, 4, 5, 6, 7, 8], local: [2, 3, 4] } });
  const hechas = () => { const l = leer(HECHAS, []); return Array.isArray(l) ? l : []; };
  function pintarFiguras() {
    const ya = hechas(), falta = Figuras.findIndex(f => !ya.includes(f.nombre)), marcada = Math.max(0, falta);
    $('figuras').innerHTML = ['Fácil', 'Media', 'Difícil'].map((titulo, n) => `<p>${titulo}</p><div class="galeria">${Figuras.map((f, i) => f.nivel !== n ? '' :
      `<label class="${ya.includes(f.nombre) ? 'hecha' : ''}"><input type="radio" name="figura" value="${i}"${i === marcada ? ' checked' : ''} aria-label="${f.nombre}${ya.includes(f.nombre) ? ', ya la armaste' : ''}"><span>${Tablero.miniatura(f.piezas)}${f.nombre}</span></label>`).join('')}</div>`).join('');
  }
  pintarFiguras();
  const elegido = nombre => document.querySelector(`[name=${nombre}]:checked`).value;

  const tablero = Tablero.crear($('tablero'), { ancho: Juego.ANCHO, alto: Juego.ALTO, alElegir: () => pintarBotones(), alCambiar });
  const mesa = () => Sala.ver(app.partida());
  const quien = m => m.turno >= 0 ? m.turno : app.yo();
  const claveDe = m => `${app.partida().sala?.codigo || ''}-${m.desde}-${m.paso}`;
  const puede = m => m.paso !== enviada && Juego.activo(m, quien(m));

  function alCambiar() {
    const m = mesa();
    aviso = '';
    guardar('sessionStorage', PIEZAS, { clave: claveDe(m), piezas: tablero.piezas() });
    if (m.fase === 'armar') {
      const piezas = tablero.piezas(), corrida = Geometria.completa(piezas, m.silueta);
      if (corrida) return armada(m, piezas, corrida);
    }
    pintarBotones();
    app.pintar();
  }
  function armada(m, piezas, corrida) {
    enviada = m.paso;
    tablero.celebrar(corrida);
    tablero.permitir(false);
    // Si la siguiente aparece sola, deja ver un momento la que se completó.
    if (m.tipo === 'reloj' || m.turno >= 0) {
      pausa = Date.now() + 1100;
      setTimeout(() => app.pintar(), 1150);
    }
    app.hacer({ t: 'armada', paso: m.paso, piezas }, quien(m));
  }

  function pintarBotones() {
    const p = app?.partida(), m = p && Sala.ver(p);
    if (!m) return;
    const si = puede(m), i = si ? Number(document.querySelector('.pieza.elegida')?.dataset.pieza ?? -1) : -1;
    $('girar-izquierda').disabled = $('girar').disabled = i < 0;
    $('voltear').disabled = i !== 6;
    $('deshacer').disabled = !tablero.hayHistoria();
  }

  function pintar(m, p) {
    $('controles').hidden = $('inventar').hidden = $('pase').hidden = true;
    if (m && Date.now() < pausa) return;
    $('puntos').hidden = !m || p.jugadores === 1;
    $('titulo').textContent = '';
    $('lienzo').hidden = !m || m.fase === 'previa' || m.fase === 'pase';
    if (!m) return;
    const j = quien(m), acabo = m.fase === 'resultado' || m.fase === 'fin';
    const clave = `${claveDe(m)}-${m.fase === 'crear' || m.fase === 'pase' ? m.fase : 'armar'}`;
    if (clave !== vista && m.fase !== 'previa') {
      vista = clave;
      let guardadas = null;
      try { guardadas = JSON.parse(sessionStorage.getItem(PIEZAS)); } catch { /* empieza de cero */ }
      tablero.preparar({ silueta: m.silueta, guardadas: guardadas?.clave === claveDe(m) ? guardadas.piezas : null });
      aviso = '';
      if (m.fase === 'crear') $('nombre-figura').value = '';
    }
    const si = puede(m);
    tablero.permitir(si);
    // Al terminar la ronda se ve la solución, salvo que ya esté armada la propia.
    if (acabo && m.solucion && enviada !== m.paso) tablero.poner(m.solucion);
    tablero.verPiezas(si || (acabo && m.solucion) || enviada === m.paso);

    $('controles').hidden = !si;
    $('pista').hidden = !(m.tipo === 'clasico' || m.tipo === 'reloj');
    $('pista').textContent = m.tipo === 'reloj' ? `Pista (−${Juego.MULTA / 1000} s)` : 'Pista';
    $('saltar').hidden = m.tipo !== 'reloj';
    $('inventar').hidden = !(si && m.fase === 'crear');
    $('aviso').textContent = m.fase === 'crear' ? aviso : '';
    $('aviso').hidden = !$('aviso').textContent;
    $('pase').hidden = m.fase !== 'pase';
    if (m.fase === 'pase') $('soy').textContent = `Soy ${app.nombreDe(m.turno)}: ${m.turno === m.autor ? 'inventar' : 'empezar'}`;
    $('titulo').textContent = m.fase === 'previa' ? '' : m.tipo === 'clasico' ? m.nombre : m.tipo === 'reloj' ? cuantas(m.puntos[0])
      : `Ronda ${m.ronda} de ${m.rondas}${m.nombre && (m.tipo === 'duelo' || acabo) ? `: ${m.nombre}` : ''}`;
    if (p.jugadores > 1) Menu.pintarTarjetas(m.puntos.map((x, k) => ({ nombre: app.nombreDe(k), puntos: x,
      activa: m.fase === 'fin' ? m.ganadores.includes(k) : m.turno === k || (m.fase === 'crear' && m.autor === k),
      detalle: m.fase === 'fin' ? '' : m.tiempos[k] !== null ? `${reloj(m.tiempos[k])}${m.gano[k] ? ` (+${m.gano[k]})` : ''}`
        : k === m.autor ? `Inventa${m.gano[k] ? ` (+${m.gano[k]})` : ''}` : m.fase === 'resultado' && m.silueta ? 'Sin terminar' : '' })));
    pintarBotones();
  }

  function estado(m, p) {
    const j = quien(m), autor = m.autor >= 0 ? app.nombreDe(m.autor) : '';
    if (Date.now() < pausa) return '¡Completa!';
    if (m.fase === 'fin') return final(m, p);
    if (m.fase === 'pase') return `Pásale el dispositivo a ${app.nombreDe(m.turno)}. ${m.turno === m.autor ? 'Va a inventar una figura' : 'Va a armar la silueta'}: que nadie más mire.`;
    if (m.fase === 'crear') return j !== m.autor ? `${autor} está inventando una figura con las siete piezas.`
      : 'Inventa una figura con las siete piezas. Todas deben tocarse y ninguna puede quedar encima de otra.';
    if (m.fase === 'resultado') {
      const mejor = Math.min(...m.tiempos.filter(t => t !== null));
      if (!m.silueta) return `${autor} no alcanzó a inventar la figura.`;
      const inventada = m.tipo === 'creativo' && m.nombre ? ` Era: ${m.nombre}.` : '';
      if (mejor === Infinity) return `Nadie la completó. Así se armaba.${inventada}`;
      const k = m.tiempos.indexOf(mejor);
      return `${k === app.yo() ? '¡La completaste primero' : `¡${app.nombreDe(k)} la completó ${m.modo === 'local' ? 'más rápido' : 'primero'}`}, en ${reloj(mejor)}!${inventada}`;
    }
    if (enviada === m.paso) return m.tipo === 'creativo' && m.modo === 'linea' ? '¡La completaste! Espera a los demás.' : '¡Completa!';
    if (j === m.autor) return 'Así ven tu figura los demás. A ver cuánto se demoran.';
    return aviso || (m.tipo === 'creativo' ? `Arma la figura que inventó ${autor}.` : m.tipo === 'duelo' && m.modo === 'linea' ? 'Cubre la silueta antes que los demás.' : 'Cubre toda la silueta con las siete piezas.');
  }
  function final(m, p) {
    if (p.jugadores > 1) return app.ganador(m);
    const vez = `${m.serie}-${m.paso}`;
    if (m.tipo === 'clasico') {
      if (contada !== vez) { contada = vez; guardar('localStorage', HECHAS, [...new Set([...hechas(), m.nombre])]); }
      return `¡Completa! La armaste en ${reloj(m.tiempos[0])}. Llevas ${hechas().length} de ${Figuras.length}.`;
    }
    const clave = `${MARCA}-${m.minutos}`, x = m.puntos[0];
    if (contada !== vez) { contada = vez; marcaAntes = leer(clave, 0); if (x > marcaAntes) guardar('localStorage', clave, x); }
    return `Armaste ${cuantas(x)} en ${m.minutos} minutos. ${x > marcaAntes ? '¡Es tu mejor marca!' : `Tu marca es ${marcaAntes}.`}`;
  }

  const PROBLEMAS = { encima: 'Hay piezas encimadas: sepáralas.', sueltas: 'Hay piezas sueltas: todas deben tocarse.', grande: 'La figura es muy grande: júntala un poco.' };
  $('inventar').onsubmit = e => {
    e.preventDefault();
    const m = mesa(), piezas = tablero.piezas(), mal = Juego.problema(piezas);
    if (!puede(m)) return;
    aviso = PROBLEMAS[mal] || '';
    if (mal) return app.pintar();
    app.hacer({ t: 'figura', paso: m.paso, piezas, nombre: $('nombre-figura').value }, quien(m));
  };
  $('soy').onclick = () => { const m = mesa(); app.hacer({ t: 'listo', paso: m.paso }, m.turno); };
  $('girar').onclick = () => tablero.girar(1);
  $('girar-izquierda').onclick = () => tablero.girar(-1);
  $('voltear').onclick = () => tablero.voltear();
  $('deshacer').onclick = () => tablero.deshacer();
  $('reiniciar').onclick = () => tablero.reiniciar();
  $('saltar').onclick = () => app.hacer({ t: 'saltar', paso: mesa().paso }, 0);
  $('pista').onclick = () => {
    const m = mesa();
    if (!puede(m) || tablero.pista(m.solucion) < 0) return;
    aviso = 'La pieza marcada va en el contorno punteado. Es una de las formas de armarla.';
    if (m.tipo === 'reloj') app.hacer({ t: 'pista', paso: m.paso }, 0); else app.pintar();
  };

  const app = AppMesa({ juego: 'tangram', pintar, estado,
    alAbrir: () => { vista = ''; pausa = 0; enviada = contada = -1; },
    alSalir: pintarFiguras,
    textoRevancha: (m, p) => m.tipo === 'clasico' ? 'Siguiente figura' : p.jugadores === 1 ? 'Jugar otra vez' : 'Revancha',
    ajustar(modo) {
      const tipos = Juego.TIPOS[modo], botones = [...document.getElementsByName('tipo')];
      for (const b of botones) b.parentElement.hidden = !tipos.includes(b.value);
      if (!tipos.includes(elegido('tipo'))) botones.find(b => b.value === tipos[0]).checked = true;
      for (const e of document.querySelectorAll('[data-de]')) e.hidden = e.dataset.de !== elegido('tipo');
    },
    leerOpciones() {
      const tipo = elegido('tipo');
      return tipo === 'clasico' ? { tipo, figura: Number(elegido('figura')) } : tipo === 'reloj' ? { tipo, minutos: Number(elegido('minutos')) }
        : tipo === 'duelo' ? { tipo, rondas: Number(elegido('rondas')), nivel: Number(elegido('nivel-figura')) } : { tipo };
    } });
  $('muestra').innerHTML = Tablero.miniatura(Figuras.find(f => f.nombre === 'Gato').piezas);
  app.iniciar();
}
