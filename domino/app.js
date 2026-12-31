{
  const $ = id => document.getElementById(id);
  const { FICHAS } = Juego;
  let elegida = -1;    // ficha que cabe en los dos lados y espera que se elija uno
  let destapada = '';  // turno en el que se pidió ver la mano, en multijugador local
  let manoPintada = '';

  Menu.montar({ cantidades: [2, 3, 4] });
  const crear = (etiqueta, texto, clase = '') => Object.assign(document.createElement(etiqueta), { textContent: texto, className: clase });
  const decir = f => FICHAS[f][0] === FICHAS[f][1] ? `doble ${FICHAS[f][0]}` : `${FICHAS[f][0]}-${FICHAS[f][1]}`;
  const cuantas = n => `${n} ${n === 1 ? 'ficha' : 'fichas'}`;
  const local = () => app.yo() < 0;
  // Identifica el turno de una persona: robar no lo cambia, así que la mano sigue a la vista.
  const turnoActual = m => `${m.ronda}-${m.cadena.length}-${m.pases}-${m.turno}`;

  function pintar(m, p) {
    const jugando = m?.fase === 'jugar', acabada = m?.fase === 'mano' || m?.fase === 'fin';
    $('titulo').textContent = !m ? '' : m.meta ? `Mano ${m.ronda} · a ${m.meta} puntos` : 'Una sola mano';
    const s = m?.suceso, nueva = s?.tipo === 'pone' ? (s.lado === 'i' ? 0 : m.cadena.length - 1) : -1;
    const dibujo = Fichas.cadena(m?.cadena || [], m?.origen || 0, nueva);
    if ($('cadena').dataset.d !== dibujo) { $('cadena').dataset.d = dibujo; $('cadena').innerHTML = dibujo; }
    $('cadena').setAttribute('aria-label', m?.cadena.length ? `En la mesa: ${m.cadena.map(f => f.join('-')).join(', ')}` : 'Mesa vacía');
    $('pozo').textContent = m ? (m.quedan ? `Quedan ${m.quedan} en el pozo` : 'No hay pozo') : '';

    // En multijugador local la mano se ve solo cuando su dueño lo pide.
    const quien = !m ? -1 : local() ? m.turno : app.yo(), tapada = local() && jugando && destapada !== turnoActual(m);
    const toca = jugando && !tapada && m.turno === quien, puedo = toca ? Juego.jugables(m) : [];
    if (!puedo.includes(elegida)) elegida = -1;
    $('destapar').hidden = !tapada;
    if (tapada) $('destapar').textContent = `Soy ${app.nombreDe(m.turno)}: ver mis fichas`;
    $('mano').hidden = !jugando || tapada || quien < 0;
    if (!$('mano').hidden) pintarMano(m.manos[quien], puedo, toca);
    $('lados').hidden = elegida < 0;
    if (elegida >= 0) {
      const [i, d] = Juego.extremos(m);
      $('lado-i').textContent = `Junto al ${i} de la izquierda`;
      $('lado-d').textContent = `Junto al ${d} de la derecha`;
    }
    $('robar').hidden = !(toca && !puedo.length);
    $('robar').textContent = m?.quedan ? 'Robar del pozo' : 'Pasar';

    $('manos').hidden = !acabada;
    if (acabada) $('manos').replaceChildren(...m.manos.map((mano, j) => {
      const fila = crear('div', '', `resto j${j}`), fichas = crear('span', '', 'fichas');
      fichas.innerHTML = mano.map(f => Fichas.suelta(FICHAS[f])).join('');
      fila.append(crear('strong', `${app.nombreDe(j)}: ${mano.length ? `${Juego.enMano(mano)} puntos` : 'sin fichas'}`), fichas);
      return fila;
    }));
    $('seguir').hidden = m?.fase !== 'mano' || p.modo === 'linea';

    $('puntos').hidden = !m;
    if (m) Menu.pintarTarjetas(m.puntos.map((puntos, j) => ({ nombre: app.nombreDe(j), puntos,
      detalle: jugando || m.fase === 'previa' ? cuantas(m.manos[j].length) : '', activa: jugando ? m.turno === j : (m.fase === 'fin' ? m.ganadores.includes(j) : m.ganadorMano === j) })));
  }
  function pintarMano(mano, puedo, toca) {
    const id = JSON.stringify([mano, puedo, toca, elegida]);
    if (manoPintada === id) return;
    manoPintada = id;
    $('mano').replaceChildren(...mano.map(f => {
      const b = crear('button', '', elegida === f ? 'elegida' : '');
      b.type = 'button';
      b.innerHTML = Fichas.suelta(FICHAS[f]);
      b.dataset.ficha = f;
      b.setAttribute('aria-label', `Ficha ${decir(f)}`);
      b.setAttribute('aria-disabled', !puedo.includes(f));
      return b;
    }));
    $('mano').classList.toggle('espera', !toca);
  }

  function contar(m) {
    const s = m.suceso;
    if (!s) return '';
    const tu = s.j === app.yo(), quien = tu ? '' : `${app.nombreDe(s.j)} `, v = (a, b) => tu ? a : b;
    const texto = s.tipo === 'pone' ? `${quien}${v('Pusiste', 'puso')} ${decir(s.ficha)}.` : s.tipo === 'pasa' ? `${quien}${v('Pasaste', 'pasó')}.` : `${quien}${v('Robaste', 'robó')} ${cuantas(s.cuantas)}.`;
    return `${texto} `;
  }
  function estado(m) {
    if (m.fase === 'fin' || m.fase === 'mano') {
      const g = m.ganadorMano, tu = g === app.yo(), quien = tu ? 'Ganaste' : `${app.nombreDe(g)} ganó`;
      const mano = g < 0 ? 'Se trancó con empate: nadie suma.' : `${m.trancado ? 'Se trancó. ' : ''}${quien} la mano${m.trancado ? ' por tener menos puntos' : ''} y ${tu ? 'sumas' : 'suma'} ${m.ganados}.`;
      return m.fase === 'fin' ? `${m.meta ? `${mano} ` : m.trancado ? 'Se trancó y gana quien tenga menos puntos. ' : ''}${app.ganador(m)}` : `${mano}${m.modo === 'linea' ? ' Ya viene la siguiente.' : ''}`;
    }
    const nombre = app.nombreDe(m.turno), mio = m.turno === app.yo();
    if (!mio) return `${contar(m)}Le toca a ${nombre}.`;
    const pide = m.apertura >= 0 ? `Sales tú con ${decir(m.apertura)}.` : !m.cadena.length ? 'Sales tú con la ficha que quieras.'
      : elegida >= 0 ? '¿En cuál lado la pones?' : Juego.jugables(m).length ? 'Te toca: toca una ficha.' : m.quedan ? 'No tienes con qué poner: roba.' : 'No tienes con qué poner y no hay pozo.';
    return contar(m) + pide;
  }

  const app = AppMesa({ juego: 'domino', pintar, estado,
    alAbrir: () => { elegida = -1; destapada = manoPintada = ''; },
    leerOpciones: () => ({ meta: Number(document.querySelector('[name=meta]:checked').value) }) });
  const mesa = () => Sala.ver(app.partida());
  const jugar = accion => app.hacer(accion, local() ? mesa().turno : undefined);
  function poner(ficha, lado) {
    elegida = -1;
    jugar({ t: 'poner', ficha, lado });
  }

  $('mano').onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    const ficha = Number(b.dataset.ficha), m = mesa(), lados = Juego.lados(m, ficha), [i, d] = Juego.extremos(m);
    // Si los dos extremos son iguales, da lo mismo el lado.
    if (lados.length === 1 || i === d) return poner(ficha, lados.at(-1));
    elegida = elegida === ficha ? -1 : ficha;
    app.pintar();
  };
  $('lado-i').onclick = () => poner(elegida, 'i');
  $('lado-d').onclick = () => poner(elegida, 'd');
  $('robar').onclick = () => jugar({ t: mesa().quedan ? 'robar' : 'pasar' });
  $('destapar').onclick = () => { destapada = turnoActual(mesa()); app.pintar(); };
  $('seguir').onclick = () => jugar({ t: 'seguir' });
  $('muestra').innerHTML = Fichas.cadena([[2, 6], [6, 6], [6, 3], [3, 1]], 1, -1);
  app.iniciar();
}
