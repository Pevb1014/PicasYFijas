{
  const $ = id => document.getElementById(id);
  const MARCA = 'juegos-de-cuaderno/marca-buscaminas';
  const MINA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v16M2 10h16M4.5 4.5l11 11M15.5 4.5l-11 11"/><circle cx="10" cy="10" r="5.4"/></svg>';
  const BANDERA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path class="asta" d="M6 18V3"/><path class="tela" d="M6 3l10 4.5L6 12z"/></svg>';
  let marcando = false, espera = 0, larga = false, dibujado = '';

  Menu.montar({ cantidades: [1, 2, 3, 4, 5, 6, 7, 8], modos: ['linea', 'maquina'], porModo: { linea: [2, 3, 4, 5, 6, 7, 8], maquina: [1, 2, 3, 4] } });
  const mesa = () => Sala.ver(app.partida());
  const reloj = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  function leerMarcas() { try { return JSON.parse(localStorage.getItem(MARCA)) || {}; } catch { return {}; } }

  // Avance de este dispositivo: se guarda con la partida, pero no se envía.
  function mio(m) {
    const p = app.partida();
    if (p.privado?.serie !== m.serie) {
      const abiertas = new Set();
      Juego.abrir(Juego.TABLEROS[m.tablero], Juego.numeros(Juego.TABLEROS[m.tablero], m.minas), abiertas, m.inicio);
      p.privado = { serie: m.serie, abiertas: [...abiertas], marcas: [], pisadas: [], quieto: 0 };
      app.guardar();
    }
    return p.privado;
  }

  function montar(t) {
    const id = `${t.columnas}x${t.filas}`;
    if (dibujado === id) return;
    dibujado = id;
    $('campo').style.setProperty('--columnas', t.columnas);
    $('campo').replaceChildren(...Array.from({ length: t.columnas * t.filas }, (_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.celda = i;
      return b;
    }));
  }

  function pintar(m) {
    const t = m && Juego.TABLEROS[m.tablero], hay = m && m.fase !== 'previa';
    $('campo').hidden = !hay;
    $('acciones').hidden = m?.fase !== 'jugar';
    $('puntos').hidden = !m || m.puntos.length === 1;
    if (!m) { $('titulo').textContent = ''; return; }
    if (m.puntos.length > 1) Menu.pintarTarjetas(m.puntos.map((x, j) => ({ nombre: app.nombreDe(j), puntos: `${Math.floor(100 * x / Juego.seguras(t))}%`, activa: m.ganadores.includes(j),
      detalle: m.minasPisadas[j] ? `${m.minasPisadas[j]} ${m.minasPisadas[j] === 1 ? 'mina' : 'minas'}` : '' })));
    if (!hay) { $('titulo').textContent = `${t.minas} minas`; return; }
    montar(t);
    const yo = mio(m), nums = Juego.numeros(t, m.minas), abiertas = new Set(yo.abiertas), marcas = new Set(yo.marcas), pisadas = new Set(yo.pisadas), fin = m.fase === 'fin';
    $('titulo').textContent = `Quedan ${Math.max(0, t.minas - marcas.size - pisadas.size)} minas`;
    [...$('campo').children].forEach((b, i) => {
      const mina = nums[i] < 0, mostrar = mina && (pisadas.has(i) || (fin && !marcas.has(i)));
      const clase = pisadas.has(i) ? 'pisada' : mostrar ? 'mina' : abiertas.has(i) ? `abierta n${nums[i]}` : marcas.has(i) ? (fin && !mina ? 'marca mala' : 'marca') : 'tapada';
      if (b.className === clase) return;
      b.className = clase;
      b.innerHTML = mostrar ? MINA : abiertas.has(i) ? nums[i] || '' : marcas.has(i) ? BANDERA : '';
      const que = mostrar ? 'mina' : abiertas.has(i) ? nums[i] || 'vacía' : marcas.has(i) ? 'marcada' : 'tapada';
      b.setAttribute('aria-label', `Fila ${Math.floor(i / t.columnas) + 1}, columna ${i % t.columnas + 1}: ${que}`);
    });
    $('marcar').setAttribute('aria-pressed', marcando);
    $('abrir').setAttribute('aria-pressed', !marcando);
    quieto();
  }
  // Tras pisar una mina entre varios: tablero quieto y cuenta regresiva.
  function quieto() {
    const m = mesa(), faltan = m?.fase === 'jugar' ? Math.ceil(((app.partida().privado?.quieto || 0) - Date.now()) / 1000) : 0;
    $('campo').classList.toggle('quieto', faltan > 0);
    $('castigo').hidden = !(faltan > 0);
    $('castigo').textContent = `¡Pisaste una mina! Sigues en ${faltan}…`;
    if (m?.fase === 'jugar' && m.puntos.length === 1) $('marcador').textContent = reloj(Date.now() - m.empezo);
    return faltan > 0;
  }

  function tocar(i, marcar) {
    const m = mesa();
    if (m?.fase !== 'jugar' || quieto()) return;
    const t = Juego.TABLEROS[m.tablero], yo = mio(m), nums = Juego.numeros(t, m.minas);
    const abiertas = new Set(yo.abiertas), marcas = new Set(yo.marcas), pisadas = new Set(yo.pisadas), antes = abiertas.size;
    if (pisadas.has(i)) return;
    let abrir = [];
    if (abiertas.has(i)) {
      // Tocar un número con todas sus minas marcadas abre las demás celdas de alrededor.
      const v = Juego.vecinas(t)[i];
      if (nums[i] && v.filter(x => marcas.has(x) || pisadas.has(x)).length === nums[i]) abrir = v.filter(x => !marcas.has(x) && !pisadas.has(x) && !abiertas.has(x));
    } else if (marcar) { if (!marcas.delete(i)) marcas.add(i); }
    else if (!marcas.has(i)) abrir = [i];
    const minas = abrir.filter(x => nums[x] < 0);
    for (const x of abrir) Juego.abrir(t, nums, abiertas, x, marcas);
    minas.forEach(x => pisadas.add(x));
    Object.assign(yo, { abiertas: [...abiertas], marcas: [...marcas], pisadas: [...pisadas], quieto: minas.length ? Date.now() + Juego.CASTIGO : yo.quieto });
    // Lo abierto se avisa antes que la mina, que en solitario termina la partida.
    if (abiertas.size > antes) {
      if (m.puntos.length === 1 && abiertas.size === Juego.seguras(t)) guardarMarca(m.tablero, Date.now() - m.empezo);
      app.hacer({ t: 'avance', serie: m.serie, total: abiertas.size });
    }
    if (minas.length) {
      navigator.vibrate?.(120);
      app.hacer({ t: 'mina', serie: m.serie });
    }
    app.guardar();
    app.pintar();
  }
  function guardarMarca(tablero, ms) {
    const marcas = leerMarcas();
    if (marcas[tablero] <= ms) return;
    try { localStorage.setItem(MARCA, JSON.stringify({ ...marcas, [tablero]: ms })); } catch { /* no se recuerda */ }
  }

  function estado(m) {
    if (m.puntos.length > 1) return m.fase === 'fin' ? app.ganador(m) : 'Toca para abrir y deja presionado para marcar una mina.';
    const marca = leerMarcas()[m.tablero];
    if (m.fase !== 'fin') return `Toca para abrir y deja presionado para marcar una mina.${marca ? ` Tu mejor tiempo: ${reloj(marca)}.` : ''}`;
    if (!m.ganadores.length) return '¡Pisaste una mina!';
    return `¡Despejado en ${reloj(m.duro)}!${marca && marca < m.duro - 1000 ? ` Tu mejor tiempo: ${reloj(marca)}.` : ' Es tu mejor tiempo.'}`;
  }

  const app = AppMesa({ juego: 'buscaminas', pintar, estado,
    alAbrir: () => { dibujado = ''; marcando = false; },
    leerOpciones: () => ({ tablero: document.querySelector('[name=tablero]:checked').value }) });

  const celdaDe = e => { const b = e.target.closest('[data-celda]'); return b ? Number(b.dataset.celda) : -1; };
  $('campo').onpointerdown = e => {
    const i = celdaDe(e);
    larga = false;
    clearTimeout(espera);
    if (i < 0 || e.button) return;
    espera = setTimeout(() => { larga = true; navigator.vibrate?.(25); tocar(i, true); }, 380);
  };
  for (const que of ['pointerup', 'pointercancel', 'pointerleave']) $('campo').addEventListener(que, () => clearTimeout(espera));
  $('campo').onclick = e => {
    const i = celdaDe(e);
    if (i >= 0 && !larga) tocar(i, marcando);
    larga = false;
  };
  $('campo').oncontextmenu = e => {
    e.preventDefault();
    clearTimeout(espera);
    if (e.pointerType !== 'touch' && celdaDe(e) >= 0 && !larga) tocar(celdaDe(e), true);
  };
  $('campo').onkeydown = e => {
    const i = celdaDe(e), t = mesa() && Juego.TABLEROS[mesa().tablero];
    const paso = { ArrowUp: -t?.columnas, ArrowDown: t?.columnas, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (paso) { e.preventDefault(); $('campo').children[i + paso]?.focus(); }
    if (e.key.toLowerCase() === 'm') tocar(i, true);
  };
  $('abrir').onclick = () => { marcando = false; app.pintar(); };
  $('marcar').onclick = () => { marcando = true; app.pintar(); };
  setInterval(() => { if (!$('partida').hidden && app.partida()) quieto(); }, 250);

  $('muestra').innerHTML = ['1', '1', '2', 'b', '', '1', 't', 't', '1', '2', 't', 'm'].map(x =>
    `<span class="${x === 'b' ? 'marca' : x === 'm' ? 'mina' : x === 't' ? 'tapada' : `abierta n${x || 0}`}">${x === 'b' ? BANDERA : x === 'm' ? MINA : x === 't' ? '' : x}</span>`).join('');
  app.iniciar();
}
