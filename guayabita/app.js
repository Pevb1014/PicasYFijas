{
  const $ = id => document.getElementById(id);
  const GIRO = matchMedia('(prefers-reduced-motion:reduce)').matches ? 250 : 1350; // milisegundos que rueda el dado
  const CARAS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  let mostrada = null; // mesa que se ve: mientras rueda el dado es la anterior, para no contar el resultado
  // Dónde está cada cara en el cubo, y cómo girarlo [en X, en Y] para dejarla de frente.
  const LADOS = { 1: '', 6: 'rotateY(180deg)', 2: 'rotateY(90deg)', 5: 'rotateY(-90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)' };
  const FRENTE = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
  let girando = 0;
  let dibujados = ''; // los dados que ya están en pantalla
  let visto = 0; // último suceso que ya se animó
  let turnoApuesta = 0;
  let confirmar = 0; // hasta cuándo un segundo toque termina la partida

  Menu.montar({ cantidades: [2, 3, 4, 5, 6, 7, 8] });
  const crear = (etiqueta, texto, clase = '') => Object.assign(document.createElement(etiqueta), { textContent: texto, className: clase });
  const pesos = x => `$${String(x).replace(/\B(?=(\d{3})+$)/g, '.')}`;

  // Un campo por jugador; los que no se usan se desactivan para que no frenen el formulario.
  $('montos').append(...Array.from({ length: 8 }, (_, i) => {
    const caja = crear('label', ''), campo = document.createElement('input');
    Object.assign(campo, { type: 'number', inputMode: 'numeric', id: `monto-${i + 1}`, min: Juego.MONTO.min, max: Juego.MONTO.max, step: Juego.MONTO.paso });
    caja.append(crear('span', ''), campo);
    return caja;
  }));
  function ajustarDinero(modo) {
    const elegido = nombre => document.querySelector(`[name=${nombre}]:checked`).value;
    const local = modo === 'local', cuantos = local ? Number(elegido('jugadores')) : 1;
    $('titulo-dinero').textContent = local ? 'Dinero de cada jugador' : 'Tu dinero para apostar';
    $('nota-dinero').textContent = modo === 'maquina' ? 'Las máquinas empiezan con lo mismo. Puedes agregar más durante la partida.'
      : `${local ? 'Cada uno pone lo que quiera' : 'Cada jugador pone el suyo, no tiene que ser igual'}, de $100 en $100, y puede agregar más durante la partida. Al final salen las cuentas de quién le paga a quién: la página no cobra ni paga nada.`;
    [...$('montos').children].forEach((caja, i) => {
      const [nombre, campo] = caja.children;
      caja.hidden = campo.disabled = i >= cuantos;
      nombre.hidden = !local;
      nombre.textContent = $(`nombre-${i + 1}`).value.trim() || `Jugador ${i + 1}`;
      campo.required = modo !== 'maquina'; // cada quien decide cuánto pone
      campo.placeholder = campo.required ? 'Ejemplo: 20000' : pesos(Number(elegido('base')) * Juego.INICIAL);
      campo.setAttribute('aria-label', local ? `Dinero de ${nombre.textContent}` : 'Dinero para empezar');
    });
  }
  const montoDe = i => $(`monto-${i + 1}`).value ? Number($(`monto-${i + 1}`).value) : null;

  function dado(n, clase = '') {
    const e = crear('div', '', `dado ${n === 1 ? 'uno' : ''} ${clase}`);
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', `Dado: ${n}`);
    e.append(...CARAS[n].map(c => {
      const punto = document.createElement('i');
      punto.style.gridArea = `${Math.floor(c / 3) + 1} / ${c % 3 + 1}`;
      return punto;
    }));
    return e;
  }

  // Un cubo que entra saltando, rebota y se detiene mostrando n.
  function lanzado(n) {
    const caja = crear('div', '', 'tiro'), sombra = crear('i', '', 'sombra'), salto = crear('div', '', 'salto'), cubo = crear('div', '', 'cubo');
    caja.setAttribute('role', 'img');
    caja.setAttribute('aria-label', 'Dado rodando');
    cubo.append(...Object.entries(LADOS).map(([k, giro]) => {
      const lado = dado(Number(k));
      lado.removeAttribute('role');
      lado.removeAttribute('aria-label');
      lado.style.transform = `${giro} translateZ(38px)`;
      return lado;
    }));
    salto.append(cubo);
    caja.append(sombra, salto);
    const [x, y] = FRENTE[n], al = Math.random, vueltas = (a, b) => 360 * (a + Math.floor(al() * b)), cae = 'cubic-bezier(.5,0,.9,.6)', sube = 'cubic-bezier(.1,.4,.5,1)';
    const giro = (a, b, c) => `rotateZ(${c}deg) rotateX(${a}deg) rotateY(${b}deg)`;
    const opciones = { duration: GIRO, fill: 'both' };
    // Gira rápido en el aire y pierde impulso con cada rebote.
    const X = x + vueltas(2, 2), Y = y - vueltas(1, 2), Z = 120 + al() * 120, inclina = al() * 16 - 8;
    const va = (f, z) => giro(x + (X - x) * f, y + (Y - y) * f, inclina + z * f);
    cubo.animate([
      { offset: 0, transform: va(1, Z) }, { offset: 0.34, transform: va(0.46, Z) }, { offset: 0.6, transform: va(0.17, Z) },
      { offset: 0.78, transform: va(0.045, Z) }, { offset: 0.9, transform: va(0, Z) }, { offset: 1, transform: giro(x, y, 0) },
    ], opciones);
    const en = (dx, dy, offset, easing = 'linear') => ({ offset, easing, transform: `translate(${dx}px,${dy}px)` });
    salto.animate([en(-120, -95, 0, cae), en(-62, 0, 0.34, sube), en(-38, -48, 0.47, cae), en(-18, 0, 0.6, sube), en(-9, -17, 0.69, cae), en(-3, 0, 0.78, sube), en(-1, -4, 0.84, cae), en(0, 0, 0.9), en(0, 0, 1)], opciones);
    const piso = (dx, k, offset) => ({ offset, opacity: k, transform: `translateX(${dx}px) scale(${1.5 - k / 2})` });
    sombra.animate([piso(-120, 0.1, 0), piso(-62, 1, 0.34), piso(-38, 0.4, 0.47), piso(-18, 1, 0.6), piso(-9, 0.7, 0.69), piso(-3, 1, 0.78), piso(0, 1, 1)], opciones);
    return caja;
  }

  const numero = mesa => mesa?.historia.at(-1)?.n || 0;
  const lanzo = h => h && h.tipo !== 'pasa';
  function rodar() {
    clearTimeout(girando);
    girando = setTimeout(() => {
      girando = 0;
      app.pintar();
    }, GIRO);
  }

  function pintar(mesa) {
    // Un lanzamiento nuevo se anima; al abrir la partida se muestra directamente.
    if (mesa && !girando && visto !== numero(mesa)) {
      visto = numero(mesa);
      if (mostrada && lanzo(mesa.historia.at(-1))) rodar();
    }
    if (!girando) mostrada = mesa && structuredClone(mesa);
    const m = mostrada, jugando = ['lanzar', 'decidir', 'dado'].includes(m?.fase);
    $('titulo').textContent = m ? `Vuelta ${m.vuelta}${m.total ? ` de ${m.total}` : ''}` : '';
    $('pozo').textContent = pesos(m?.pozo || 0);
    pintarMonedas(m ? Math.min(30, Math.ceil(m.pozo / m.base)) : 0);
    pintarDados(mesa);
    $('tiempo').style.visibility = mesa?.fase === 'dado' ? 'hidden' : '';

    const mio = jugando && !girando && (app.yo() < 0 || m.turno === app.yo());
    $('lanzar').hidden = !(mio && m.fase === 'lanzar');
    $('apostar').hidden = !(mio && m.fase === 'decidir');
    if (!$('apostar').hidden) prepararApuesta(m);

    pintarAgregar(m);
    pintarParada(mesa);

    $('puntos').hidden = !m;
    if (m) Menu.pintarTarjetas(m.puntos.map((puntos, j) => ({ nombre: app.nombreDe(j), puntos: pesos(puntos),
      detalle: m.fase === 'fin' ? conSigno(Juego.neto(m, j)) : m.montos && (m.modo !== 'maquina' || distintos(m)) ? `Puso ${pesos(m.montos[j])}` : !puntos ? 'Sin dinero' : '', activa: jugando ? m.turno === j : m.ganadores.includes(j) })));
    pintarCuentas(m);
    pintarAlerta();
    // La jugada más reciente ya se cuenta en el estado.
    $('historia').replaceChildren(...(m?.historia || []).slice(0, -1).toReversed().slice(0, 5).map(h => crear('li', narrar(h), `j${h.j}`)));
  }
  const conSigno = x => x ? `${x > 0 ? '+' : '−'}${pesos(Math.abs(x))}` : 'Quedó igual';
  const distintos = m => Boolean(m.montos) && new Set(m.montos).size > 1;
  // Entre personas, quién le paga a quién. Con revanchas, lo de todas las partidas junto.
  function pintarCuentas(m) {
    $('cuentas').hidden = m?.fase !== 'fin' || !m.saldo || app.partida().modo === 'maquina';
    if ($('cuentas').hidden) return;
    const lista = crear('ul', ''), pagos = Juego.pagos(m.saldo);
    lista.append(...pagos.map(({ de, a, monto }) => {
      const e = crear('li', de === app.yo() ? `Le pagas a ${app.nombreDe(a)} ` : `${app.nombreDe(de)} ${a === app.yo() ? 'te paga' : `le paga a ${app.nombreDe(a)}`} `, `j${de}`);
      e.append(crear('b', pesos(monto)));
      return e;
    }));
    $('cuentas').replaceChildren(crear('h2', m.partidas > 1 ? `Cuentas de las ${m.partidas} partidas` : 'Cuentas'), pagos.length ? lista : crear('p', 'Quedaron a mano: nadie debe nada.'), crear('p', comprobacion(m), 'nota'));
  }
  // Lo que este dispositivo comprobó por su cuenta: ver revisar en juego.js.
  const ALERTAS = { dado: 'el dado no salió del sorteo entre todos', cuentas: 'las apuestas o las cuentas no coinciden' };
  function pintarAlerta() {
    const que = app.partida().privado?.sospecha, texto = que ? `Ojo: según tu dispositivo, ${ALERTAS[que]}. Revisen antes de pagar.` : '';
    if ($('alerta').textContent !== texto) $('alerta').textContent = texto;
    $('alerta').hidden = !texto;
  }
  function comprobacion(m) {
    const yo = app.partida().privado, faltas = (m.faltas || []).flatMap((x, j) => x ? [`${app.nombreDe(j)} (${x})`] : []);
    if (!m.cadenas || !yo || yo.sospecha) return '';
    return `Tu dispositivo comprobó ${yo.comprobados} de ${m.tiros} lanzamientos y todo coincide.${faltas.length ? ` Lanzamientos en los que no alcanzó a participar el dispositivo de alguien: ${Menu.enumerar(faltas)}.` : ''}`;
  }
  // Dinero que se suma durante la partida. En un solo dispositivo se dice de quién es.
  let agregando = false;
  const sinDinero = m => m.puntos.flatMap((x, j) => x ? [] : [j]);
  function pintarAgregar(m) {
    $('agregar').hidden = !m || !Juego.puedeAgregar(m);
    if ($('agregar').hidden) { agregando = false; return; }
    const local = app.yo() < 0, abierto = agregando || (m.fase === 'quiebra' && (local || !m.puntos[app.yo()]));
    $('campos-agregar').hidden = !abierto;
    $('abrir-agregar').hidden = abierto && !agregando;
    $('abrir-agregar').textContent = abierto ? 'No agregar' : 'Agregar dinero';
    $('abrir-agregar').setAttribute('aria-expanded', abierto);
    const lista = $('quien-agrega');
    lista.hidden = !local;
    if (local && lista.dataset.de !== `${m.serie}-${m.numero}-${m.fase}`) {
      lista.dataset.de = `${m.serie}-${m.numero}-${m.fase}`;
      lista.replaceChildren(...m.puntos.map((_, j) => Object.assign(crear('option', app.nombreDe(j)), { value: j })));
      lista.value = m.fase === 'quiebra' ? sinDinero(m)[0] : m.turno;
    }
    Object.assign($('cuanto-agrega'), { min: Juego.MONTO.min, step: Juego.MONTO.paso, max: Math.max(0, Juego.topeAgregar(m, local ? Number(lista.value) : app.yo())) });
  }
  // Solo sin límite de vueltas, o si alguien se quedó con todo. En línea deben querer todos; si no, basta con confirmarlo.
  function pintarParada(mesa) {
    $('parada').hidden = !mesa || !Juego.puedeParar(mesa) || (mesa.fase === 'quiebra' && Boolean(girando));
    if ($('parada').hidden) return;
    const quieren = mesa.quierenParar.flatMap((si, j) => si ? [j] : []), faltan = mesa.quierenParar.flatMap((si, j) => si || mesa.ausentes[j] ? [] : [j]);
    const texto = quieren.length ? `Para terminar ya: ${app.nombres(quieren)}. Falta: ${app.nombres(faltan)}.` : '';
    if ($('quieren').textContent !== texto) $('quieren').textContent = texto;
    $('quieren').hidden = !texto;
    $('parar').textContent = mesa.quierenParar[app.yo()] ? 'Mejor sigo jugando' : Date.now() < confirmar ? 'Toca otra vez para terminar' : quieren.length ? 'Yo también quiero terminar' : 'Terminar la partida';
  }
  function pintarMonedas(cuantas) {
    const caja = $('monedas');
    if (caja.children.length === cuantas) return;
    // Repartidas en espiral, siempre en el mismo lugar.
    caja.replaceChildren(...Array.from({ length: cuantas }, (_, i) => {
      const e = document.createElement('i'), r = 41 * Math.sqrt((i + 9) / 39), a = i * 2.4;
      e.style.left = `${50 + r * Math.cos(a)}%`;
      e.style.top = `${50 + r * Math.sin(a)}%`;
      return e;
    }));
  }
  function pintarDados(mesa) {
    const h = mesa?.historia.at(-1), sorteo = mesa?.fase === 'dado' && !girando, clave = `${Boolean(mesa)}-${h?.n}-${Boolean(girando)}-${sorteo}`;
    if (clave === dibujados) return; // repintar cortaría la animación
    dibujados = clave;
    if (sorteo) {
      const { previo } = mesa.tiro;
      return $('dados').replaceChildren(...(previo ? [dado(previo, 'previo'), crear('span', 'necesita más')] : []), dado(previo || 5, 'agita'));
    }
    if (!h) return $('dados').replaceChildren(crear('span', mesa ? 'El dado aparece aquí.' : ''));
    const partes = h.previo ? [dado(h.previo, 'previo'), crear('span', girando ? 'necesita más' : h.dado > h.previo ? 'es menor que' : h.dado === h.previo ? 'es igual a' : 'es mayor que')] : [];
    $('dados').replaceChildren(...partes, girando && GIRO > 300 ? lanzado(h.dado) : dado(h.dado));
  }

  function prepararApuesta(m) {
    const tope = Juego.maximo(m), paso = Juego.paso(m), ganan = [3, 4, 5, 6].filter(x => x > m.dado);
    if (turnoApuesta === `${numero(m)}-${tope}`) return pintarApuesta();
    turnoApuesta = `${numero(m)}-${tope}`;
    $('ayuda-apuesta').textContent = `Sacaste ${m.dado}. Si apuestas, ganas con ${ganan.length > 1 ? `${ganan.slice(0, -1).join(', ')} o ${ganan.at(-1)}` : ganan[0]}.`;
    Object.assign($('monto'), { min: paso, max: tope, step: paso });
    const mitad = Math.max(paso, Math.floor(tope / 2 / paso) * paso);
    const rapidas = [[tope === m.pozo ? 'Todo' : 'Lo que tengo', tope], ['La mitad', mitad], ['Una base', m.base]].filter(([, x], i, l) => x <= tope && l.findIndex(y => y[1] === x) === i);
    $('rapidas').replaceChildren(...rapidas.map(([texto, x]) => {
      const b = crear('button', texto);
      b.type = 'button';
      b.append(crear('small', pesos(x)));
      b.dataset.monto = x;
      b.onclick = () => { $('monto').value = x; pintarApuesta(); };
      return b;
    }));
    $('monto').value = Math.min(m.base, tope);
    pintarApuesta();
  }
  function pintarApuesta() {
    const x = Number($('monto').value);
    $('confirmar').textContent = `Apostar ${pesos(x)}`;
    $('monto').setAttribute('aria-valuetext', pesos(x));
    for (const b of $('rapidas').children) b.setAttribute('aria-pressed', Number(b.dataset.monto) === x);
  }

  function narrar({ j, tipo, dado: d, previo, monto, repuso }) {
    const tu = j === app.yo(), quien = tu ? '' : `${app.nombreDe(j)} `, v = (a, b) => tu ? a : b;
    const saco = `${quien}${v('Sacaste', 'sacó')}`;
    const texto = {
      pone: `${saco} 1 y ${monto ? `${v('pusiste', 'puso')} ${pesos(monto)} en el pozo` : `no ${v('tienes', 'tiene')} con qué pagar`}.`,
      toma: `${saco} 6 y ${v('tomaste', 'tomó')} ${pesos(monto)}.`,
      saca: `${saco} ${d}.`,
      sin: `${saco} ${d}, pero no ${v('tienes', 'tiene')} dinero para apostar.`,
      pasa: `${saco} ${d} y no ${v('apostaste', 'apostó')}.`,
      gana: `${saco} ${previo}, ${v('apostaste', 'apostó')} ${pesos(monto)} y luego ${v('sacaste', 'sacó')} ${d}: ¡${v('ganaste', 'ganó')}!`,
      pierde: `${saco} ${previo}, ${v('apostaste', 'apostó')} ${pesos(monto)} y luego ${v('sacaste', 'sacó')} ${d}: ${v('perdiste', 'perdió')}.`,
    }[tipo];
    return texto + (repuso ? ' El pozo quedó vacío y todos pusieron otra base.' : '');
  }
  function quiebra(m) {
    const sin = sinDinero(m);
    if (sin.includes(app.yo())) return 'Te quedaste sin dinero. Agrega más para seguir, o termina la partida.';
    return `${app.nombres(sin)} ${sin.length > 1 ? 'se quedaron' : 'se quedó'} sin dinero. Si ${sin.length > 1 ? 'alguien agrega' : 'agrega'} más, siguen jugando.`;
  }
  function estado() {
    const m = mostrada;
    if (girando) return 'Rueda el dado…';
    if (m.fase === 'dado') return 'Sorteando el dado entre todos los dispositivos…';
    if (m.fase === 'fin') {
      const todo = m.ganadores.length === 1 && !m.repartido && m.puntos.filter(Boolean).length === 1;
      return `${app.ganador(m)}${todo ? ' Se acabó: todo el dinero quedó en una sola mano.' : m.repartido ? ` Los ${pesos(m.repartido)} del pozo se repartieron por igual.` : ''}`;
    }
    const h = m.historia.at(-1), nombre = app.nombreDe(m.turno), mio = m.turno === app.yo();
    const sigue = m.fase === 'lanzar' ? (mio ? 'Te toca lanzar.' : `Le toca a ${nombre}.`) : m.fase === 'decidir' ? (mio ? '¿Apuestas?' : `${nombre} decide si apuesta.`) : 'Se acabó la partida.';
    return `${h ? `${narrar(h)} ` : ''}${m.fase === 'quiebra' ? quiebra(m) : sigue}`;
  }

  const app = AppMesa({ juego: 'guayabita', pintar, estado,
    alAbrir: () => { clearTimeout(girando); girando = 0; dibujados = ''; mostrada = null; turnoApuesta = confirmar = 0; agregando = false; $('cuanto-agrega').value = ''; },
    ajustar: modo => { $('sin-limite').hidden = !$('vueltas-0').checked; ajustarDinero(modo); },
    leerPropio: modo => modo === 'linea' && montoDe(0) ? { monto: montoDe(0) } : null,
    leerOpciones: modo => {
      const elegido = nombre => Number(document.querySelector(`[name=${nombre}]:checked`).value);
      const n = elegido('jugadores');
      return { base: elegido('base'), vueltas: elegido('vueltas'),
        // Las máquinas empiezan con lo mismo que la persona.
        ...(modo !== 'linea' && { montos: Array.from({ length: n }, (_, i) => montoDe(modo === 'local' ? i : 0)) }) };
    } });
  // Quien juega: en multijugador local, a quien le toca.
  const jugar = accion => {
    if (girando) return;
    document.activeElement.blur();
    app.hacer(accion, app.yo() < 0 ? mostrada.turno : undefined);
  };

  $('lanzar').onclick = () => jugar({ t: 'lanzar' });
  $('pasar').onclick = () => jugar({ t: 'pasar' });
  $('parar').onclick = () => {
    const mesa = Sala.ver(app.partida()), yo = app.yo();
    if (app.partida().modo === 'linea') return app.hacer({ t: 'parar', si: !mesa.quierenParar[yo] });
    if (Date.now() < confirmar) {
      confirmar = 0;
      return app.hacer({ t: 'parar', si: true }, 0);
    }
    confirmar = Date.now() + 4000;
    app.pintar();
    setTimeout(() => app.pintar(), 4050);
  };
  $('abrir-agregar').onclick = () => {
    agregando = !agregando;
    app.pintar();
    if (agregando) $('cuanto-agrega').focus();
  };
  $('quien-agrega').onchange = () => app.pintar();
  $('agregar').onsubmit = e => {
    e.preventDefault();
    const monto = Number($('cuanto-agrega').value), { serie } = Sala.ver(app.partida());
    agregando = false;
    $('cuanto-agrega').value = '';
    document.activeElement.blur();
    app.hacer({ t: 'agregar', monto, serie }, app.yo() < 0 ? Number($('quien-agrega').value) : undefined);
  };
  $('monto').oninput = pintarApuesta;
  $('apostar').onsubmit = e => {
    e.preventDefault();
    jugar({ t: 'apostar', monto: Number($('monto').value) });
  };
  $('nombres').addEventListener('input', () => ajustarDinero(document.querySelector('[name=modo]:checked').value));
  $('muestra').append(dado(1), dado(3), dado(6));
  app.iniciar();
}
